// PortaChaves3D — interface (pt-PT)
import * as THREE from '../vendor/three.module.js';
import { OrbitControls } from '../vendor/OrbitControls.js';
import { RoomEnvironment } from '../vendor/RoomEnvironment.js';
import Module from '../vendor/manifold.js';
import * as opentype from '../vendor/opentype.mjs';
import { runModel, folgas } from './build.js?v=4.3.13';
import { build3MF, buildSTL, partesParaExportar } from './export.js?v=4.3.13';
import { cilindroLimpeza } from './geom.js?v=2.1.0';
import { vetorizarFicheiro } from './vetorizar.js?v=2.1.0';
import { carregarPrecos, gravarPrecos, calcular, completar, euro, numero } from './precos.js?v=4.3.13';

const $ = (id) => document.getElementById(id);
const LS = 'pc3d.estado.v1';
// 1.3.0: versão online para clientes (html data-modo="cliente") e link de 1 clique «?pedido=…»
const CLIENTE = document.documentElement.dataset.modo === 'cliente';
function b64urlEnc(txt) { const u8 = new TextEncoder().encode(txt); let s = ''; for (let i = 0; i < u8.length; i++) s += String.fromCharCode(u8[i]); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
function b64urlDec(t) { t = t.replace(/-/g, '+').replace(/_/g, '/'); while (t.length % 4) t += '='; const bin = atob(t); return new TextDecoder().decode(Uint8Array.from(bin, c => c.charCodeAt(0))); }
function lerPedidoURL() { try { const p = new URLSearchParams(location.search).get('pedido'); if (!p) return null; const o = JSON.parse(b64urlDec(p)); return o && (o.m || (o.v === 2 && Array.isArray(o.itens) && o.itens.length)) ? o : null; } catch (e) { console.error('Pedido inválido', e); return 'erro'; } }
const PEDIDO = lerPedidoURL();
const st = { modelos: [], modelo: null, fontes: [], fontCache: {}, filamentos: [], maxCores: 4, versao: {}, imagem: null, res: null, params: {}, slots: [], partSlots: {}, fonte: null, produtosProntos: [], areaAtual: CLIENTE ? 'inicio' : 'personalizaveis', editandoItemId: null, textoInicializado: false };
let W, scene, camera, renderer, controls, grupo = null, grupoLimp = null, pivots = [], t0 = performance.now();
// 4.3.3: estado do enquadramento determinístico (ver agendarEnquadramento/vista)
let ultimaVista = 'iso', enquadramentoPendente = null, enquadramentoAgendado = false;
let ultimoTamanhoCanvas = { w: 0, h: 0 }, canvasIntersectava = false, ultimaRazaoCanvas = 0;

async function json(u) { const r = await fetch(u + '?t=' + Date.now()); if (!r.ok) throw new Error('Falta ' + u); return r.json(); }

async function init() {
  setEstado('A carregar modelos…');
  st.versao = await json('version.json');
  $('versao').textContent = 'v' + st.versao.versao; $('dlgVersao').textContent = st.versao.versao + ' (' + st.versao.data + ')'; $('dlgNotas').textContent = st.versao.notas || '';
  const [fil, fon, idx] = await Promise.all([json('config/filamentos.json'), json('config/fontes.json'), json('models/index.json')]);
  st.filamentos = [...fil.filamentos, ...(CLIENTE ? [] : JSON.parse(localStorage.getItem('pc3d.coresExtra') || '[]'))];
  st.fontes = fon.fontes; st.maxCores = idx.maxCores || 4; $('maxCores').textContent = st.maxCores;
  for (const f of idx.modelos) { try { const m = (await import('../models/' + f + '?v=' + st.versao.versao)).default; st.modelos.push(m); } catch (e) { console.error('Modelo com erro', f, e); } }
  if (CLIENTE) st.modelos = st.modelos.filter(m => (!m.produto || m.produto.online) && m.entrada !== 'imagem'); // online: sem litofano nem logótipo por imagem; spinner (produto.online) fica
  if (CLIENTE) { try { st.loja = await json('config/loja.json'); } catch (e) { st.loja = {}; } }
  try { const pp = await json('config/produtos-prontos.json'); st.produtosProntos = Array.isArray(pp.produtos) ? pp.produtos : []; } catch (e) { st.produtosProntos = []; }
  W = await Module(); W.setup();
  { // 1.2.9: giratório, coluna e elos passam a «Só o topo» por omissão (base escura + letras por cima).
    // 1.2.8: altura das letras, espessuras e «altura da cor de cima» passam a ser as da referência do Nelson.
    const g = JSON.parse(localStorage.getItem(LS) || '{}');
    if (g.fixosVersao !== '1.2.9' && g.fixosVersao !== '3.0.0') {
      for (const id of ['giratorio', 'articulado', 'elos', 'flexivel', 'contorno']) { const pm = (g.paramsPorModelo || {})[id]; if (pm) for (const k of ['altura', 'espessura', 'topoAlt']) delete pm[k]; }
      for (const id of ['giratorio', 'articulado', 'elos']) { const pm = (g.paramsPorModelo || {})[id]; if (pm) delete pm.modoCor; }
      g.fixosVersao = '1.2.9'; localStorage.setItem(LS, JSON.stringify(g));
    }
    // 3.0.0: letras 13 mm (escala fixa), peça 10 mm, folgas 0,5 mm e troca de cor única — repõe uma vez os valores gravados antigos
    if (g.fixosVersao !== '3.0.0') {
      for (const id of ['giratorio', 'articulado', 'elos', 'flexivel', 'contorno']) { const pm = (g.paramsPorModelo || {})[id]; if (pm) for (const k of ['altura', 'alturaMin', 'espessura', 'topoAlt', 'folga', 'espaco', 'modoCor', 'base', 'relevo']) delete pm[k]; }
      g.fixosVersao = '3.0.0'; localStorage.setItem(LS, JSON.stringify(g));
    }
  }
  { // 3.1.2: contorno — letras sempre com 16 mm de altura e contorno de 2,7 mm: repõe uma vez os valores gravados antigos
    const g = JSON.parse(localStorage.getItem(LS) || '{}');
    if (g.fixosVersao !== '3.1.2') {
      for (const id of ['contorno']) { const pm = (g.paramsPorModelo || {})[id]; if (pm) for (const k of ['altura', 'alturaMin', 'contorno']) delete pm[k]; }
      g.fixosVersao = '3.1.2'; localStorage.setItem(LS, JSON.stringify(g));
    }
  }
  let salvo = JSON.parse(localStorage.getItem(LS) || '{}');
  const PEDIDO2 = PEDIDO && PEDIDO.v === 2 && Array.isArray(PEDIDO.itens); // 2.0.0: encomenda com vários porta-chaves
  const pedidoOK = PEDIDO && !PEDIDO2 && PEDIDO !== 'erro' && st.modelos.some(m => m.id === PEDIDO.m);
  if (pedidoOK) { // aplica o pedido do cliente por cima do que estava gravado
    const id = PEDIDO.m, padrao = ['silk-dourado', 'preto', 'branco', 'vermelho-cereja', 'verde-relva', 'amarelo', 'chocolate', 'silk-prateado'], s = Array.isArray(PEDIDO.s) ? PEDIDO.s : [];
    salvo = { ...salvo, _pedido: true, modelo: id, slots: [...s, ...padrao.slice(s.length)], nCores: +PEDIDO.n || 1,
      paramsPorModelo: { ...(salvo.paramsPorModelo || {}), [id]: PEDIDO.p || {} }, partSlotsPorModelo: { ...(salvo.partSlotsPorModelo || {}), [id]: PEDIDO.ps || {} },
      textos: { ...(salvo.textos || {}), [id]: PEDIDO.t || '' }, fontes: { ...(salvo.fontes || {}), [id]: PEDIDO.f || '' } };
  }
  $('modelo').innerHTML = st.modelos.map(m => `<option value="${m.id}">${m.nome}</option>`).join('');
  $('fonte').innerHTML = st.fontes.map(f => `<option value="${f.nome}">${f.nome}${f.inteiras ? '' : ' (cursiva)'}</option>`).join('');
  $('nCores').innerHTML = Array.from({ length: st.maxCores }, (_, i) => `<option>${i + 1}</option>`).join('');
  st.slots = salvo.slots || ['silk-dourado', 'preto', 'branco', 'vermelho-cereja', 'verde-relva', 'amarelo', 'chocolate', 'silk-prateado'];
  $('nCores').value = String(Math.min(st.maxCores, salvo.nCores || 2));
  if ($('limpeza')) $('limpeza').checked = CLIENTE ? false : salvo.limpeza !== false;
  try { st.precos = await carregarPrecos(); } catch (e) { console.error('Preços', e); st.precos = null; }
  initThree();
  ligar(); ligarPrecos(); ligarCarrinho(); if (CLIENTE) ligarCliente(); else ligarProntosLocal();
  await escolherModelo(salvo.modelo && st.modelos.find(m => m.id === salvo.modelo) ? salvo.modelo : st.modelos[0].id, salvo);
  if (pedidoOK) {
    $('qtd').value = String(Math.max(1, parseInt(PEDIDO.q) || 1)); atualizarPreco();
    bannerPedido(`📩 Pedido${PEDIDO.c ? ' de ' + PEDIDO.c : ''} carregado! Confirma e exporta o 3MF.`, 'ok');
    barraPedidoSimples(PEDIDO);
    history.replaceState(null, '', location.pathname);
  } else if (PEDIDO2) {
    barraEncomenda(PEDIDO); await carregarItemPedido(0);
    history.replaceState(null, '', location.pathname);
  } else if (PEDIDO) bannerPedido('⚠️ Não consegui ler este pedido (link incompleto ou modelo que não existe nesta versão).', 'mau');
}
function bannerPedido(t, cls) {
  const d = document.createElement('div'); d.className = 'bannerPedido ' + cls; d.innerHTML = `<span></span><button class="leve" title="Fechar">✕</button>`;
  d.querySelector('span').textContent = t; d.querySelector('button').onclick = () => d.remove(); document.body.appendChild(d);
}

function setEstado(t, cls = '') { $('estado').textContent = t; $('estado').className = cls; }
const fil = (id) => st.filamentos.find(f => f.id === id) || st.filamentos[0];
const nCores = () => +$('nCores').value;

async function escolherModelo(id, salvo = {}) {
  st.modelo = st.modelos.find(m => m.id === id) || st.modelos[0]; const m = st.modelo; id = m.id;
  $('modelo').value = id; $('modeloDesc').textContent = m.descricao || '';
  { const sm = $('secTexto').querySelector('label small'); if (sm) sm.textContent = m.ajudaTexto || (CLIENTE ? '(um nome por linha = um porta-chaves por nome)' : '(um por linha = vários porta-chaves no mesmo 3MF)'); $('texto').rows = m.linhasJuntas ? 5 : 2;
    if ($('textoRotulo')) $('textoRotulo').textContent = m.rotuloTexto || 'Nome(s)';
    // 4.3.1: maxLength=-1 lança exceção (modelo por defeito sem letraUnica rebentava o arranque);
    // sem limite = remover o atributo maxlength
    if (m.letraUnica) $('texto').maxLength = 1; else $('texto').removeAttribute('maxlength');
    // fontes: modelos de letra inteira só mostram fontes display (sem cursivas)
    const fontesVis = st.fontes.filter(f => !m.fontesInteiras || f.inteiras);
    $('fonte').innerHTML = fontesVis.map(f => `<option value="${f.nome}">${f.nome}${f.inteiras ? '' : ' (cursiva)'}</option>`).join('');
    // n.º de cores: modelos com limite próprio (letra articulada = corpo + face)
    const maxM = Math.min(st.maxCores, m.maxCoresModelo || st.maxCores);
    const nAtual = Math.min(maxM, nCores() || 2);
    $('nCores').innerHTML = Array.from({ length: maxM }, (_, i) => `<option>${i + 1}</option>`).join('');
    $('nCores').value = String(nAtual);
  }
  $('secTexto').hidden = !!m.semTexto; $('secFonte').hidden = !!m.semFonte; $('secImagem').hidden = m.entrada !== 'imagem';
  const P = !!m.produto; // 1.2.6: artigo de preço fixo (litofano) — sem peças geradas
  $('secMedidas').hidden = P; $('secCores').hidden = P; if ($('grpExportar')) $('grpExportar').hidden = P; $('topoBotoes').hidden = P; $('secProduto').hidden = !P;
  const preview = !!(P && m.produto.preview3d); // 4.3.8: spinner mostra render 3D no cartão
  // 4.4.2: repor SEMPRE o canvas em casa antes de trocar de cartão. Ao passar de um
  // artigo com preview (spinner) para outro (Marco N2), o innerHTML da vitrine
  // destruía o #canvas3d que lá vivia e o mostrarProduto rebentava no appendChild,
  // deixando painel/preço do artigo anterior e a pré-visualização vazia.
  reporCanvas();
  if ($('canvas3d')) $('canvas3d').hidden = P && !preview; $('vitrine').hidden = !P; $('info').hidden = P;
  if (P) { st.partSlots = {}; st.params = {}; await mostrarProduto(m, salvo); guardar(); return; }
  window.dispatchEvent(new Event('resize')); // o canvas pode ter estado escondido (artigo de preço fixo)
  const pm = (salvo.paramsPorModelo || JSON.parse(localStorage.getItem(LS) || '{}').paramsPorModelo || {})[id] || {};
  st.params = {}; for (const p of m.parametros) st.params[p.id] = pm[p.id] ?? p.valor;
  st.partSlots = {}; for (const p of m.partes) st.partSlots[p.id] = Math.min(p.slot, nCores());
  const ps = (salvo.partSlotsPorModelo || {})[id];
  // 1.2.3: ignora cores por parte gravadas quando ficaram todas na Cor 1 (vinham de quando havia só 1 cor)
  if (ps && (salvo._pedido || !(nCores() > 1 && Object.values(ps).every(v => v === 1)))) Object.assign(st.partSlots, ps);
  const forcar = !!(salvo._pedido || salvo._editar || !st.textoInicializado);
  if (!m.semTexto) {
    if (forcar) {
      const t = (salvo.textos || {})[id];
      $('texto').value = t || m.textoPadrao || 'NELSON';
    } else if (!$('texto').value.trim()) {
      $('texto').value = m.textoPadrao || 'NELSON';
    }
  }
  if (forcar || !st.fonte) {
    const fonte = (salvo.fontes || {})[id] || m.fontePadrao || 'Luckiest Guy';
    $('fonte').value = fonte; st.fonte = fonte;
  } else {
    $('fonte').value = st.fonte;
  }
  if (m.fontesInteiras && !st.fontes.some(f => f.nome === st.fonte && f.inteiras)) { st.fonte = m.fontePadrao || 'Lilita One'; $('fonte').value = st.fonte; }
  if (m.letraUnica) { const l = [...$('texto').value.toUpperCase()].find(c => /[A-ZÇÁÀÂÃÄÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÑ]/.test(c)); $('texto').value = l || m.textoPadrao || 'N'; }
  st.textoInicializado = true;
  desenharParams(); desenharAcabamento(); desenharCores();
  await gerar();
}

// ---------- Artigo de preço fixo (1.2.6: litofano) ----------
const ehProduto = (it) => !!(it && (it.produto || st.modelos.find(m => m.id === it.modeloId)?.produto));
const imgCache = {};
async function imagemDataURL(src) {
  if (imgCache[src]) return imgCache[src];
  const b = await (await fetch(src)).blob();
  return (imgCache[src] = await new Promise((ok, erro) => { const fr = new FileReader(); fr.onload = () => ok(fr.result); fr.onerror = erro; fr.readAsDataURL(b); }));
}
// 4.3.7: personalização de artigo-produto (spinner): nome/palavra + 1/2 cores, lida do cartão
// 4.3.13: Marco N2 junta versão (porta-chaves/íman), nome opcional e cores fixas preto/branco
const versaoNomeDe = (m, versao) => (m?.produto?.versoes || []).find(([v]) => v === versao)?.[1] || versao || '';
const categoriaDe = (m, versao) => (m?.produto?.categorias || []).find(c => c.versoes.some(([v]) => v === versao)) || null;
function lerPersonalizacao(m) {
  const P = m?.produto;
  if (!P?.personalizavel || !$('vNome')) return null;
  const bruto = $('vNome').value.trim();
  const bruto2 = $('vNome2')?.value.trim() || '';
  const versaoSel = $('vVersao')?.value || P.versoes?.[0]?.[0] || '';
  const fixas = (P.coresDe ? P.coresDe(versaoSel) : P.coresFixas) || null;
  const nCores = fixas ? fixas.length : (P.soDuasCores ? 2 : Math.min(2, Math.max(1, +($('vNCores')?.value || 1))));
  const extra = {}; document.querySelectorAll('[data-extra]').forEach(el => { extra[el.dataset.extra] = el.value; });
  return { ...extra, extra, nome: P.nomeMaiusculas === false ? bruto : bruto.toUpperCase(), nome2: P.nomeMaiusculas === false ? bruto2 : bruto2.toUpperCase(), nCores,
    cor1: fixas ? fixas[0].id : ($('vCor1')?.value || st.slots[0]),
    cor2: fixas ? (fixas[1]?.id || fixas[0].id) : ($('vCor2')?.value || st.slots[1]),
    versao: versaoSel, categoria: categoriaDe(m, versaoSel)?.id || '', categoriaNome: categoriaDe(m, versaoSel)?.nome || '', variante: versaoSel, varianteNome: versaoNomeDe(m, versaoSel),
    acabamento: $('vAcabamento')?.value || 'liso', textura: $('vTextura')?.value || 'diagonal' };
}

// 4.7.0: campos extra do produto (ex.: estilo/divisas do busto), dependem da variante
const extraTextoDe = (m, pers) => (m?.produto?.extraTextoDe && pers) ? m.produto.extraTextoDe(pers) : [];
function desenharCamposExtra(m, valoresIni = {}) {
  const box = $('vExtra'); if (!box) return;
  const P = m.produto;
  const atuais = { ...valoresIni };
  box.querySelectorAll('[data-extra]').forEach(el => { atuais[el.dataset.extra] = el.value; });
  const campos = P.camposExtraDe ? P.camposExtraDe($('vVersao')?.value || '', atuais) : [];
  box.innerHTML = campos.map(c => `<label>${esc(c.nome)} <select data-extra="${esc(c.id)}">${c.opcoes.map(([v, t]) => `<option value="${esc(v)}" ${String(c.valor) === String(v) ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`).join('');
  box.querySelectorAll('[data-extra]').forEach(el => el.onchange = () => { desenharCamposExtra(m); atualizarPreco(); if (P.preview3d) atualizarPreviewJa(m); });
}

// 4.3.8: o canvas 3D muda-se para dentro do cartão do spinner (galeria) e volta
// ao sítio original nos outros modelos/artigos.
let canvasCasa = null;
function reporCanvas() {
  const el = $('canvas3d'); if (!el || !canvasCasa) return;
  if (el.parentElement !== canvasCasa.pai) canvasCasa.pai.insertBefore(el, canvasCasa.seguinte);
}
let timerPreview = null, seqPreview = 0;
function agendarPreview(m) { clearTimeout(timerPreview); timerPreview = setTimeout(() => atualizarPreview(m), 220); }
// 4.5.1: trocar de variante/categoria atualiza já, com aviso visível enquanto
// gera — sem isto via-se o preview antigo (ex.: Benfica com «BOMBEIROS» nas
// costas) durante os segundos de geração, e a vista saltava para a frente.
function atualizarPreviewJa(m) { clearTimeout(timerPreview); atualizarPreview(m); }
async function atualizarPreview(m) {
  if (!m?.produto?.preview3d || st.modelo !== m || !$('vNome')) return;
  const seq = ++seqPreview;
  try {
    const pers = lerPersonalizacao(m);
    const loader = $('loader3d');
    if (loader) { loader.querySelector('span').textContent = '⏳ A atualizar pré-visualização…'; loader.hidden = false; }
    const font = await carregarFonte(m.produto.fontePreview || 'Lilita One');
    await new Promise(r => setTimeout(r, 30)); // deixa o aviso pintar antes da geração pesada
    if (seq !== seqPreview || st.modelo !== m) return; // já há uma atualização mais nova
    const res = m.preview({ W, font }, pers?.nome || '', { acabamento: pers?.acabamento, textura: pers?.textura, versao: pers?.versao, categoria: pers?.categoria, variante: pers?.variante, nome: pers?.nome, nome2: pers?.nome2, ...(pers?.extra || {}) });
    if (seq !== seqPreview || st.modelo !== m) return;
    st.res = res;
    // cores do cartão: Cor 1 = corpo (disco+letras), Cor 2 = cubo central (1 cor = tudo na Cor 1);
    // slots temporários só para mostrar(), sem mexer nas cores guardadas
    const slotsAntes = st.slots;
    st.slots = [pers.cor1, pers.cor2, ...slotsAntes.slice(2)];
    // 4.3.10: ids reais das partes; 4.3.13: previewPartSlots do produto (Marco: preto/branco)
    st.partSlots = m.produto.previewPartSlots || { corpo: 1, cubo: pers.nCores >= 2 ? 2 : 1 };
    st.coresPartes = res.coresPartes || null;
    mostrar(res); // mantém a vista escolhida (Frente/Costas) — 4.5.1
    if (m.produto.vistaPreview && st.vistaInicialProduto !== m.id) { st.vistaInicialProduto = m.id; vista(m.produto.vistaPreview); } // só na 1.ª abertura do cartão
    st.slots = slotsAntes;
    $('medidas').textContent = (m.produto.medidasTextoPorVersao?.[pers?.versao] || `${res.size[0].toFixed(0)} × ${res.size[1].toFixed(0)} mm`) + ' · pré-visualização';
    const av = $('vAvisos'); if (av) { av.textContent = (res.avisos || []).join(' '); av.hidden = !(res.avisos || []).length; }
    if ($('loader3d')) $('loader3d').hidden = true;
  } catch (e) { console.error('Pré-visualização ' + m.id, e); if ($('loader3d')) $('loader3d').hidden = true; }
}
async function mostrarProduto(m, salvo = {}) {
  const P = m.produto; limparCena(); st.res = null; st.vistaInicialProduto = null; seqPreview++;
  $('medidas').textContent = P.medidasTexto || ''; $('avisos').textContent = '';
  const v = $('vitrine');
  const precosM = st.precos?.cfg?.modelos?.[m.id] || {};
  const opcoesCor = (sel) => st.filamentos.map(f => `<option value="${esc(f.id)}" ${f.id === sel ? 'selected' : ''}>${esc(nomeCurto(f.nome))}</option>`).join('');
  const doPedido = !!(salvo._pedido || salvo._editar);
  const nomeIni = doPedido ? ((salvo.textos || {})[m.id] || '') : '';
  const nCoresIni = doPedido ? Math.min(2, Math.max(1, nCores() || 1)) : 1;
  const cor1Ini = doPedido && st.slots[0] ? st.slots[0] : (st.filamentos.some(f => f.id === 'azul') ? 'azul' : st.slots[0]);
  const cor2Ini = doPedido && st.slots[1] ? st.slots[1] : (st.filamentos.some(f => f.id === 'amarelo') ? 'amarelo' : st.slots[1]);
  const paramsIni = doPedido ? ((salvo.paramsPorModelo || {})[m.id] || {}) : {};
  const versaoIni = paramsIni.versao || P.versoes?.[0]?.[0] || '';
  const catIni = categoriaDe(m, versaoIni) || P.categorias?.[0];
  const versoesHtml = P.categorias
    ? `<label>Categoria <select id="vCategoria">${P.categorias.map(c => `<option value="${c.id}" ${catIni && c.id === catIni.id ? 'selected' : ''}>${esc(c.nome)}</option>`).join('')}</select></label><label>${esc(P.versaoRotulo || 'Variante')} <select id="vVersao">${(catIni?.versoes || []).map(([v, t]) => `<option value="${v}" ${v === versaoIni ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`
    : (P.versoes ? `<label>Versão <select id="vVersao">${P.versoes.map(([v, t]) => `<option value="${v}" ${v === versaoIni ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>` : '');
  const persHtml = P.personalizavel ? `<div class="pers">
      ${P.notaDestacada ? `<div class="notaDestacada">${esc(P.notaDestacada)}</div>` : ''}
      ${versoesHtml}
      <div id="vExtra" style="display:contents"></div>
      <label>${esc(P.nomeRotulo || 'Nome ou palavra')} <input id="vNome" type="text" maxlength="${P.nomeMax || 20}" placeholder="${esc(P.nomePlaceholder || 'Ex.: MARTINA')}" autocomplete="off" value="${esc(nomeIni)}"></label>
      ${P.duasPalavras ? `<label>${esc(P.nome2Rotulo || 'Segunda palavra')} <input id="vNome2" type="text" maxlength="${P.nomeMax || 20}" placeholder="${esc(P.nome2Placeholder || '')}" autocomplete="off" value=""></label>` : ''}
      ${(P.coresFixas || P.coresDe) ? `<div class="desc" id="vCoresDesc">Cores: ${esc(P.coresTextoDe ? P.coresTextoDe(versaoIni) : P.coresFixas.map(c => c.nome).join(' e ') + ' (como o marco verdadeiro)')}</div>` : `${P.soDuasCores ? '' : `<label>N.º de cores <select id="vNCores"><option value="1" ${nCoresIni === 1 ? 'selected' : ''}>1 cor — ${euro(+precosM.umaCor || 0)}</option><option value="2" ${nCoresIni === 2 ? 'selected' : ''}>2 cores — ${euro(+precosM.duasCores || 0)}</option></select></label>`}
      <div class="persCores"><label>${esc(P.coresRotulos?.[0] || (P.preview3d ? 'Cor 1 · corpo' : 'Cor 1'))} <select id="vCor1">${opcoesCor(cor1Ini)}</select></label>
      <label>${esc(P.coresRotulos?.[1] || (P.preview3d ? 'Cor 2 · centro' : 'Cor 2'))} <select id="vCor2" ${!P.soDuasCores && nCoresIni === 1 ? 'disabled' : ''}>${opcoesCor(cor2Ini)}</select></label></div>`}
      ${P.textura ? `<div class="persCores"><label>Acabamento <select id="vAcabamento"><option value="liso">Liso</option><option value="texturado">Texturado (+0,50 €)</option></select></label>
      <label>Textura <select id="vTextura" disabled>${[['diagonal','Diagonal'],['diamante','Diamante'],['pontos','Pontos'],['ondas','Ondas'],['hexagonos','Hexágonos']].map(([v,t])=>`<option value="${v}">${t}</option>`).join('')}</select></label></div>` : ''}
      ${P.preview3d ? '<div id="vAvisos" class="avisos" hidden></div>' : ''}
    </div>` : '';
  const galeria = P.preview3d
    ? `<div class="preview3d" id="vPreview"></div>${P.vistasPreview ? `<div class="vistasPreview">${P.vistasPreview.map(([v, t]) => `<button type="button" data-vista="${v}">${esc(t)}</button>`).join('')}</div>` : ''}<p class="previewNota">${esc(P.previewNota || 'Pré-visualização 3D — escreve o nome, escolhe as cores e roda com o dedo/rato para veres o teu spinner.')}</p>`
    : `<img class="grande" src="${P.imagens[0].src}" alt="${esc(P.imagens[0].alt)}">
      <div class="mini">${P.imagens.map((im, i) => `<img src="${im.src}" alt="${esc(im.alt)}" title="${esc(im.alt)}" data-i="${i}" class="${i ? '' : 'sel'}">`).join('')}</div>`;
  reporCanvas(); // 4.4.2: o canvas sai da vitrine antes do innerHTML o destruir (spinner→Marco)
  v.innerHTML = `<div class="cartao"><div class="galeria">${galeria}</div>
    <div class="det"><h2>${esc(P.titulo)}</h2><div class="sub">${esc(P.subtitulo || '')}</div>
      <div class="preco" id="vPreco">—</div><div class="selo">${esc(P.selo || 'Preço fixo · vela LED incluída')}</div>
      <p>${esc(P.texto || '')}</p>
      <ul>${P.inclui.map(t => `<li>${esc(t)}</li>`).join('')}</ul>
      ${persHtml}
      <div class="comprar"><input id="vQtd" type="number" min="1" step="1" value="${Math.max(1, Math.floor(+$('qtd').value || 1))}" title="Quantidade"><button id="vAdd">🛒 Adicionar ao carrinho</button></div>
      <div class="tot" id="vTot"></div>${P.medidasTexto ? `<div class="med">Medidas: ${esc(P.medidasTexto)}</div>` : ''}${P.credito ? `<p class="credito">${esc(P.credito)}</p>` : ''}</div></div>`;
  v.querySelectorAll('.mini img').forEach(im => im.onclick = () => { v.querySelector('.grande').src = im.src; v.querySelector('.grande').alt = im.alt; v.querySelectorAll('.mini img').forEach(x => x.classList.toggle('sel', x === im)); });
  if (P.preview3d) { // canvas 3D passa a viver na galeria do cartão
    const el = $('canvas3d');
    if (el) { // 4.4.2: guarda — nunca rebentar o cartão por falta do canvas
      if (!canvasCasa) canvasCasa = { pai: el.parentElement, seguinte: el.nextSibling };
      $('vPreview').appendChild(el); el.hidden = false;
      window.dispatchEvent(new Event('resize'));
    }
  }
  $('vQtd').oninput = () => { $('qtd').value = String(Math.max(1, Math.floor(+$('vQtd').value || 1))); atualizarPreco(); };
  $('vAdd').onclick = () => adicionarAoCarrinho().catch(e => toast('Erro: ' + e.message));
  if (P.personalizavel) {
    if (paramsIni.acabamento && $('vAcabamento')) { $('vAcabamento').value = paramsIni.acabamento; if ($('vTextura')) $('vTextura').disabled = paramsIni.acabamento !== 'texturado'; }
    if (paramsIni.textura && $('vTextura')) $('vTextura').value = paramsIni.textura;
    $('vNome').oninput = () => { const v=$('vNome'); if (P.nomeMaiusculas !== false) { const u=v.value.toUpperCase(); if (v.value!==u) { const c=v.selectionStart; v.value=u; try{v.setSelectionRange(c,c);}catch(e){} } } atualizarPreco(); if (P.preview3d) agendarPreview(m); };
    if ($('vNome2')) $('vNome2').oninput = () => { const v=$('vNome2'); const u=v.value.toUpperCase(); if (v.value!==u) { const c=v.selectionStart; v.value=u; try{v.setSelectionRange(c,c);}catch(e){} } atualizarPreco(); if (P.preview3d) agendarPreview(m); };
    desenharCamposExtra(m, paramsIni);
    if ($('vVersao')) $('vVersao').onchange = () => { const d = $('vCoresDesc'); if (d && P.coresTextoDe) d.textContent = 'Cores: ' + P.coresTextoDe($('vVersao').value); desenharCamposExtra(m); atualizarPreco(); if (P.preview3d) atualizarPreviewJa(m); };
    if ($('vCategoria')) $('vCategoria').onchange = () => { const c = P.categorias.find(x => x.id === $('vCategoria').value); $('vVersao').innerHTML = c.versoes.map(([v, t]) => `<option value="${v}">${esc(t)}</option>`).join(''); $('vVersao').onchange(); };
    v.querySelectorAll('[data-vista]').forEach(b => b.onclick = () => vista(b.dataset.vista));
    if ($('vNCores')) $('vNCores').onchange = () => { $('vCor2').disabled = +$('vNCores').value < 2; atualizarPreco(); if (P.preview3d) agendarPreview(m); };
    if ($('vCor1')) $('vCor1').onchange = () => { atualizarPreco(); if (P.preview3d) agendarPreview(m); };
    if ($('vCor2')) $('vCor2').onchange = () => { atualizarPreco(); if (P.preview3d) agendarPreview(m); };
    if ($('vAcabamento')) $('vAcabamento').onchange = () => { $('vTextura').disabled = $('vAcabamento').value !== 'texturado'; atualizarPreco(); if (P.preview3d) agendarPreview(m); };
    if ($('vTextura')) $('vTextura').onchange = () => { atualizarPreco(); if (P.preview3d) agendarPreview(m); };
  }
  $('secProduto').innerHTML = `<label>Artigo</label><div class="desc"><b>${esc(P.titulo)}</b> — ${esc(P.subtitulo || '')}</div><ul>${P.inclui.map(t => `<li>${esc(t)}</li>`).join('')}</ul>${P.credito ? `<p class="credito">${esc(P.credito)}</p>` : ''}`;
  imagemDataURL(P.miniatura).catch(() => { }); imagemDataURL(P.imagemPDF).catch(() => { });
  setEstado(P.estadoTexto || 'Artigo de preço fixo', 'ok'); atualizarPreco();
  if (P.preview3d) await atualizarPreview(m);
}

function desenharParams() {
  const m = st.modelo; const box = $('params'); box.innerHTML = '';
  for (const p of m.parametros) {
    if (p.cliente) continue; // acabamento/textura vivem em #secAcabamento (visível também online)
    if (p.soSe && st.params[p.soSe[0]] !== p.soSe[1]) continue;
    const d = document.createElement('div'); d.className = 'param';
    if (p.tipo === 'bool') { d.innerHTML = `<label class="mini" style="grid-column:1/3"><input type="checkbox" ${st.params[p.id] ? 'checked' : ''}> ${p.nome}</label>`; d.querySelector('input').onchange = e => { st.params[p.id] = e.target.checked; agendar(); }; }
    else if (p.tipo === 'escolha') { d.innerHTML = `<span>${p.nome}</span><select>${p.opcoes.map(([v, t]) => `<option value="${v}" ${st.params[p.id] === v ? 'selected' : ''}>${t}</option>`).join('')}</select>`; d.querySelector('select').onchange = e => { st.params[p.id] = e.target.value; if (p.id === 'modoCor') corPorOmissao(); agendar(); }; }
    else if (p.tipo === 'texto') { d.innerHTML = `<span style="grid-column:1/3">${p.nome}</span><input style="grid-column:1/3" value="${st.params[p.id] || ''}" placeholder="ex.: 0, 1, -0.5">`; d.querySelector('input').oninput = e => { st.params[p.id] = e.target.value; agendar(); }; }
    else {
      d.innerHTML = `<span>${p.nome}</span><span class="val"></span><input type="range" min="${p.min}" max="${p.max}" step="${p.passo}" value="${st.params[p.id]}">`;
      const val = d.querySelector('.val'); const r = d.querySelector('input');
      const show = () => val.textContent = (+r.value).toLocaleString('pt-PT', { maximumFractionDigits: 2 }) + ' ' + (p.unidade || '');
      show(); r.oninput = () => { st.params[p.id] = +r.value; show(); agendar(); };
    }
    box.appendChild(d);
  }
}

// Acabamento/textura (parametros cliente:true): visível no configurador online e local
function desenharAcabamento() {
  const sec = $('secAcabamento'); if (!sec) return;
  const ps = (st.modelo?.parametros || []).filter(x => x.cliente);
  sec.hidden = !ps.length || !!st.modelo?.produto;
  const box = $('acabamento'); box.innerHTML = '';
  for (const p of ps) {
    if (p.soSe && st.params[p.soSe[0]] !== p.soSe[1]) continue;
    const d = document.createElement('div'); d.className = 'param';
    d.innerHTML = `<span>${p.nome}</span><select>${p.opcoes.map(([v, t]) => `<option value="${v}" ${st.params[p.id] === v ? 'selected' : ''}>${t}</option>`).join('')}</select>`;
    d.querySelector('select').onchange = e => { st.params[p.id] = e.target.value; desenharAcabamento(); agendar(); atualizarPreco(); guardar(); };
    box.appendChild(d);
  }
}
const acabamentoTexto = (params) => [params?.estilo === 'grosso' ? 'Contorno grosso' : '',
  !params?.acabamento ? '' : params.acabamento === 'texturado' ? `Texturado — ${{ diagonal: 'Diagonal', diamante: 'Diamante', pontos: 'Pontos', ondas: 'Ondas', hexagonos: 'Hexágonos' }[params.textura] || params.textura || ''}` : 'Liso'].filter(Boolean).join(' · ');

// 1.2.3: repõe a cor de cada parte como vem no modelo (ex.: letras Cor 1, base/elos/argola Cor 2)
function corPorOmissao() {
  const n = nCores(); for (const p of st.modelo.partes) st.partSlots[p.id] = Math.min(p.slot, n);
  desenharCores(); recolorir(); guardar();
}
function rotuloParte(nome) {
  if (!CLIENTE) return nome;
  return String(nome || '')
    .replace(/^Base das letras\s*\(.*?\)$/i, 'Cor da base das letras')
    .replace(/^Letras$/i, 'Cor das letras')
    .replace(/^Argola$/i, 'Cor da argola')
    .replace(/^Base \(contorno\)$/i, 'Cor da base')
    .replace(/^Elos$/i, 'Cor das ligações')
    .replace(/^Nome \(em relevo\)$/i, 'Cor do nome')
    .replace(/^Face da letra$/i, 'Cor da face')
    .replace(/^Corpo e articulações$/i, 'Cor do corpo');
}
function desenharCores() {
  const n = nCores(); const box = $('slots'); box.innerHTML = '';
  for (let s = 1; s <= n; s++) {
    const f = fil(st.slots[s - 1]);
    const d = document.createElement('div'); d.className = 'slot';
    d.innerHTML = `<span class="swatch" style="background:${f.cor}" title="${esc(f.nome)}">${s}</span><select aria-label="Cor ${s}">${st.filamentos.map(x => `<option value="${x.id}" ${x.id === f.id ? 'selected' : ''}>${CLIENTE ? nomeCurto(x.nome) : x.nome}</option>`).join('')}</select>`;
    d.querySelector('select').onchange = e => { st.slots[s - 1] = e.target.value; desenharCores(); recolorir(); guardar(); };
    box.appendChild(d);
  }
  const pb = $('partesCor'); pb.innerHTML = '<label>Cor de cada parte</label>';
  for (const p of (st.res?.partesDef || st.modelo.partes)) {
    if (st.partSlots[p.id] > n) st.partSlots[p.id] = n;
    const fParte = fil(st.slots[(st.partSlots[p.id] || 1) - 1]);
    const d = document.createElement('div'); d.className = 'parte';
    d.innerHTML = `<span class="parteNome"><i class="miniSwatch" style="background:${fParte.cor}"></i>${esc(rotuloParte(p.nome))}</span><select>${Array.from({ length: n }, (_, i) => { const fi = fil(st.slots[i]); return `<option value="${i + 1}" ${st.partSlots[p.id] === i + 1 ? 'selected' : ''}>Cor ${i + 1} · ${nomeCurto(fi.nome)}</option>`; }).join('')}</select>`;
    d.querySelector('select').onchange = e => { st.partSlots[p.id] = +e.target.value; desenharCores(); recolorir(); guardar(); };
    pb.appendChild(d);
  }
}

async function carregarFonte(nome) {
  if (st.fontCache[nome]) return st.fontCache[nome];
  const f = st.fontes.find(x => x.nome === nome); if (!f) throw new Error('Fonte não encontrada');
  const buf = await (await fetch('fonts/' + f.ficheiro)).arrayBuffer();
  return (st.fontCache[nome] = opentype.parse(buf));
}

const nomes = () => { const l = $('texto').value.split('\n').map(s => s.trim()).filter(Boolean); return st.modelo?.linhasJuntas ? (l.length ? [l.join(' / ')] : []) : l; };  // 1.2.7: árvore = várias linhas num só porta-chaves
let timer = null; function agendar() { clearTimeout(timer); timer = setTimeout(gerar, 220); }

async function gerar() {
  const m = st.modelo;
  try {
    setEstado('A gerar…');
    const font = m.semFonte ? null : await carregarFonte(st.fonte);
    const ctx = { W, font, imagem: st.imagem };
    const texto = m.semTexto ? '' : (nomes()[0] || '');
    if (m.entrada === 'imagem' && !st.imagem) { limparCena(); $('medidas').textContent = 'Carrega uma imagem'; setEstado(''); return; }
    st.res = runModel(ctx, m, texto, st.params);
    if (st.res.coresDetetadas) { const need = Math.min(st.maxCores, st.res.coresDetetadas.length + 1);
      if (nCores() < need) { $('nCores').value = String(need); }
      st.modelo.partes.forEach((p, i) => { st.partSlots[p.id] = Math.min(i + 1, nCores()); }); desenharCores(); }
    mostrar(st.res);
    const s = st.res.size; $('medidas').textContent = `${s[0].toFixed(1)} × ${s[1].toFixed(1)} × ${s[2].toFixed(1)} mm`;
    {
      const raw = st.res.avisos || [];
      const limpos = CLIENTE ? [...new Set(raw.map(a => {
        if (/bico 0\.4|engrossadas|furo\(s\)/i.test(a)) return 'Ajustámos ligeiramente o traço das letras para a peça sair bem definida.';
        if (/ligação|travessa|ponte|parte solta/i.test(a)) return 'Ajustámos automaticamente a ligação entre letras para a peça sair resistente.';
        if (/Acentos/i.test(a)) return 'Este modelo usa letras maiúsculas sem acentos para maior resistência.';
        return a;
      }))] : raw;
      $('avisos').textContent = limpos.join(' ');
      $('avisos').hidden = !limpos.length;
    }
    if ($('loader3d')) $('loader3d').hidden = true;
    infoPainel();
    setEstado(CLIENTE ? 'Pronto' : `Pronto (${st.res.ms} ms)`, 'ok'); guardar(); atualizarPreco();
  } catch (e) { console.error(e); setEstado('Erro: ' + e.message, 'mau'); }
}

function infoPainel() {
  const r = st.res; let vol = 0; for (const k in r.partes) if (r.partes[k]) vol += r.partes[k].volume();
  const linhas = [`<span><b>Peças:</b> ${r.pieces.length}</span>`, `<span><b>Volume:</b> ${(vol / 1000).toFixed(2)} cm³ (≈ ${(vol / 1000 * 1.24).toFixed(1)} g a 100%)</span>`];
  for (const k in (r.info || {})) linhas.push(`<span><b>${k}:</b> ${r.info[k]}</span>`);
  if (r.pieces.length > 1) {
    const fg = folgas({ W }, r); const min = Math.min(...fg.map(f => f.folga)); const inter = Math.max(...fg.map(f => f.interseccao));
    const soltas = r.ignorarSoltas ? [] : r.pieces.filter(pc => W.Manifold.union(Object.values(pc.partes).filter(Boolean)).decompose().filter(c => c.volume() > 0.5).length > 1).map(pc => pc.nome);
    if (soltas.length) linhas.push(`<span class="mau"><b>Atenção:</b> peça(s) com partes soltas: ${soltas.join(', ')} — experimenta outra fonte.</span>`);
    linhas.push(`<span class="${min > 0.25 && inter < 1e-6 ? 'ok' : 'mau'}"><b>Verificação das juntas:</b> folga mínima ${min.toFixed(2)} mm, ${inter < 1e-6 ? 'sem peças coladas ✔' : 'PEÇAS SOBREPOSTAS ✖'}</span>`);
  }
  $('info').innerHTML = linhas.join('');
}

// ---------- 3D ----------
// 4.3.3: o canvas só pode ser enquadrado quando está mesmo visível e com tamanho.
// Antes, gerar com a secção escondida enquadrava com aspeto/tamanho velhos (ou 0×0)
// e nada refazia o fit à entrada — a peça entrava gigante/deslocada e «Repor
// vista»/«Cima»/troca de fonte repetiam o estado cortado.
function canvasVisivel() {
  const el = $('canvas3d'); if (!el || el.hidden) return false;
  if (!(el.clientWidth > 0 && el.clientHeight > 0)) return false;
  const cs = getComputedStyle(el);
  return cs.display !== 'none' && cs.visibility !== 'hidden';
}
// 4.3.1: sincroniza renderer + aspeto com o tamanho real do contentor (ignora 0×0 escondido)
function sincronizarCanvas() {
  const el = $('canvas3d'); if (!el || !renderer || !camera || !canvasVisivel()) return false;
  const w = el.clientWidth, h = el.clientHeight;
  if (renderer.domElement.clientWidth !== w || renderer.domElement.clientHeight !== h) renderer.setSize(w, h);
  const asp = w / h;
  if (Math.abs(camera.aspect - asp) > 1e-4) { camera.aspect = asp; camera.updateProjectionMatrix(); }
  ultimoTamanhoCanvas = { w, h };
  return true;
}
// 4.3.3: agenda um reenquadramento completo para quando o layout assentar.
// Se o canvas estiver escondido/sem tamanho (ou a peça ainda não existir), o
// pedido fica pendente e é cumprido pelos observadores/irParaArea/mostrar —
// nunca se enquadra «às cegas» com tamanho velho.
function agendarEnquadramento(tipo = ultimaVista) {
  ultimaVista = tipo || ultimaVista;
  enquadramentoPendente = ultimaVista;
  if (enquadramentoAgendado) return;
  enquadramentoAgendado = true;
  let tentativas = 0, ultimaChave = null;
  const passo = () => {
    tentativas++;
    if (!canvasVisivel() || !st.res || !grupo) {
      // continua pendente; os observadores voltam a agendar quando aparecer
      if (tentativas < 180) { requestAnimationFrame(passo); return; }
      enquadramentoAgendado = false; return;
    }
    const r = $('canvas3d').getBoundingClientRect();
    const chave = [r.width, r.height, r.top, r.left].map(v => Math.round(v * 2) / 2).join('x');
    // espera 2 frames com tamanho/posição estáveis (layout assente), máx. ~30
    if (chave !== ultimaChave && tentativas < 30) { ultimaChave = chave; requestAnimationFrame(passo); return; }
    enquadramentoAgendado = false;
    const t = enquadramentoPendente || ultimaVista;
    enquadramentoPendente = null;
    vista(t);
  };
  requestAnimationFrame(() => requestAnimationFrame(passo));
}
function initThree() {
  const el = $('canvas3d');
  renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, alpha: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio)); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  el.appendChild(renderer.domElement);
  scene = new THREE.Scene(); scene.background = new THREE.Color(0xfaf2e8);
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  camera = new THREE.PerspectiveCamera(32, 1, 0.5, 3000);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8890a0, 0.65));
  const d = new THREE.DirectionalLight(0xffffff, 1.6); d.position.set(-60, -90, 160); scene.add(d);
  const grid = new THREE.GridHelper(400, 40, 0xdccbb4, 0xede2d3); grid.rotation.x = Math.PI / 2; grid.position.z = -0.01; grid.name = 'grelha'; scene.add(grid);
  camera.up.set(0, 0, 1); // 4.3.1: ANTES do OrbitControls (ele fixa o eixo «up» na construção;
  // com up=Y por omissão e câmara up=Z, orbitar/repor vista ficava desenquadrado)
  controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.rotateSpeed = 0.55;
  controls.zoomSpeed = 0.75;
  controls.panSpeed = 0.65;
  controls.minDistance = 25;
  controls.maxDistance = 600;
  controls.maxPolarAngle = Math.PI * 0.88;
  controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };
  renderer.domElement.style.touchAction = 'none';
  sincronizarCanvas();
  window.addEventListener('resize', () => { sincronizarCanvas(); if (st.res && grupo) agendarEnquadramento(); });
  // 4.3.3: o canvas muda de tamanho com o layout (área escondida/mostrada, secções
  // que aparecem, fontes que carregam) sem resize da janela. Não basta sincronizar
  // o aspeto: qualquer mudança de tamanho (incl. 0 → visível) refaz o fit completo.
  if (window.ResizeObserver) new ResizeObserver(() => {
    if (!canvasVisivel()) return;
    const mudou = Math.abs(el.clientWidth - ultimoTamanhoCanvas.w) > 1 || Math.abs(el.clientHeight - ultimoTamanhoCanvas.h) > 1;
    sincronizarCanvas();
    if ((mudou || enquadramentoPendente) && st.res && grupo) agendarEnquadramento();
  }).observe(el);
  // 4.3.3: quando o canvas entra (ou volta a caber todo) na janela, refaz o fit —
  // cobre geração terminada com a secção escondida e entrada por scroll/sticky.
  if (window.IntersectionObserver) new IntersectionObserver((entradas) => {
    for (const e of entradas) {
      const entrou = e.isIntersecting && !canvasIntersectava;
      const coubeTodo = e.intersectionRatio >= 0.99 && ultimaRazaoCanvas < 0.99;
      canvasIntersectava = e.isIntersecting; ultimaRazaoCanvas = e.intersectionRatio;
      if ((entrou || coubeTodo || enquadramentoPendente) && e.isIntersecting && st.res && grupo) agendarEnquadramento();
    }
  }, { threshold: [0, 0.01, 0.25, 0.5, 0.75, 0.99, 1] }).observe(el);
  const loop = () => { requestAnimationFrame(loop); animar(); controls.update(); renderer.render(scene, camera); }; loop();
}

function material(f) {
  return new THREE.MeshPhysicalMaterial({ color: new THREE.Color(f.cor), metalness: f.silk ? 0.55 : 0.0, roughness: f.silk ? 0.3 : 0.62, clearcoat: f.silk ? 0.5 : 0.05, clearcoatRoughness: 0.35, sheen: f.silk ? 0.4 : 0, envMapIntensity: f.silk ? 1.25 : 0.6 });
}
function geo(m) {
  const mesh = m.getMesh(); const g = new THREE.BufferGeometry(); const np = mesh.numProp; const V = mesh.vertProperties;
  const pos = new Float32Array(V.length / np * 3); for (let i = 0; i < V.length / np; i++) { pos[3 * i] = V[i * np]; pos[3 * i + 1] = V[i * np + 1]; pos[3 * i + 2] = V[i * np + 2]; }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(new THREE.BufferAttribute(mesh.triVerts, 1));
  const ng = g.toNonIndexed(); ng.computeVertexNormals(); g.dispose(); return ng;
}
// 1.2.8: cilindro de limpeza do bico (Ø11, uma parte por faixa de cor, 15 mm à esquerda do nome) — ver core/geom.js
const limpezaOn = () => !CLIENTE && !!$('limpeza')?.checked;
function limpezaDe(r, m, partSlots, nomesC) {
  if (!limpezaOn() || !r || m.produto) return null; // spinner: purga nas letras/raios, sem cilindro
  const ps = partesParaExportar({ partes: r.partesDef || m.partes }, r, partSlots, nomesC);
  return cilindroLimpeza(W, ps, nomesC);
}
function mostrarLimpeza() {
  if (grupoLimp) { scene.remove(grupoLimp); grupoLimp.traverse(o => { if (o.geometry) o.geometry.dispose(); }); grupoLimp = null; }
  if (!st.res || !st.modelo || st.modelo.produto) return;
  const c = limpezaDe(st.res, st.modelo, st.partSlots, nomesCores()); if (!c) return;
  grupoLimp = new THREE.Group(); grupoLimp.name = 'limpeza';
  for (const pt of c.partes) { const mesh = new THREE.Mesh(geo(pt.manifold), material(fil(st.slots[pt.slot - 1]))); mesh.userData.limpeza = true; grupoLimp.add(mesh); }
  scene.add(grupoLimp);
}
function limparCena() { if (grupoLimp) { scene.remove(grupoLimp); grupoLimp.traverse(o => { if (o.geometry) o.geometry.dispose(); }); grupoLimp = null; } if (grupo) { scene.remove(grupo); grupo.traverse(o => { if (o.geometry) o.geometry.dispose(); }); } grupo = null; pivots = []; }
function mostrar(res) {
  limparCena(); grupo = new THREE.Group(); scene.add(grupo);
  let parent = grupo;
  res.pieces.forEach((pc, i) => {
    let holder = parent;
    if (pc.junta) {
      const pv = new THREE.Group(); pv.position.set(...pc.junta.pivo); pv.userData = { eixo: new THREE.Vector3(...pc.junta.eixo), i };
      const inner = new THREE.Group(); inner.position.set(-pc.junta.pivo[0], -pc.junta.pivo[1], -pc.junta.pivo[2]);
      pv.add(inner); parent.add(pv); pivots.push(pv); holder = inner;
    } else { const inner = new THREE.Group(); parent.add(inner); holder = inner; }
    for (const k in pc.partes) { const m = pc.partes[k]; if (!m) continue; const hex = res.coresPartes?.[k]; const mesh = new THREE.Mesh(geo(m), material(hex ? { cor: hex } : fil(st.slots[(st.partSlots[k] || 1) - 1]))); mesh.userData.parte = k; mesh.userData.corHex = hex || null; holder.add(mesh); }
    parent = holder;
  });
  mostrarLimpeza();
  const articulado = res.pieces && res.pieces.length > 1;
  if ($('lblAnimar')) $('lblAnimar').hidden = !articulado;
  if (!articulado && $('animar')) $('animar').checked = false;
  // 4.3.3: reenquadra SEMPRE, sem cache por tamanho/modelo — troca de fonte,
  // letra, textura ou modelo tem muitas vezes o mesmo tamanho arredondado e
  // tem de reparar qualquer estado cortado. Imediato se visível; agendado
  // outra vez com o layout assente (ou pendente se a secção estiver escondida).
  vista(ultimaVista);
  agendarEnquadramento(ultimaVista);
}
function recolorir() { atualizarPreco(); if (!grupo) return; mostrarLimpeza(); grupo.traverse(o => { if (o.isMesh) { o.material.dispose(); o.material = material(o.userData.corHex ? { cor: o.userData.corHex } : fil(st.slots[(st.partSlots[o.userData.parte] || 1) - 1])); } }); }
function animar() {
  const on = $('animar').checked; const t = (performance.now() - t0) / 1000;
  for (const pv of pivots) { const ax = pv.userData.eixo; const amp = (ax.x || ax.y) ? 0.9 : 0.32;
    const a = st.pose != null ? (ax.x ? st.pose * (pv.userData.i % 2 ? 1 : -1) : st.pose * 0.35 * Math.sin(pv.userData.i * 1.3)) : (on ? amp * Math.sin(t * 1.6 + pv.userData.i * 0.9) : 0);
    pv.quaternion.setFromAxisAngle(ax, a); }
}
// 4.3.1: enquadramento pela caixa real da peça projetada no ecrã (antes: fórmula por
// size[] com aspeto que podia estar velho/errado → peça gigante e cortada, e «Repor
// vista»/«Cima» repetiam o mesmo erro). Devolve o centro para o alvo dos controlos.
function enquadrar(cam, tipo, aspect = cam.aspect) {
  const s = st.res ? st.res.size : [80, 20, 10];
  // 4.3.3: aspeto sempre do tamanho real atual do canvas (nunca um aspeto velho
  // de quando a secção estava escondida ou com outro tamanho)
  if (cam === camera && canvasVisivel()) aspect = $('canvas3d').clientWidth / $('canvas3d').clientHeight;
  let caixa = null;
  if (grupo) {
    // caixa na pose de repouso: a animação da articulação não pode encolher/
    // deslocar o fit conforme o instante em que calha gerar
    const quats = pivots.map(pv => pv.quaternion.clone());
    pivots.forEach(pv => pv.quaternion.identity());
    grupo.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(grupo);
    pivots.forEach((pv, i) => pv.quaternion.copy(quats[i]));
    grupo.updateMatrixWorld(true);
    if (!b.isEmpty() && isFinite(b.min.x + b.max.x)) caixa = b;
  }
  if (!caixa) caixa = new THREE.Box3(new THREE.Vector3(-s[0] / 2, -s[1] / 2, 0), new THREE.Vector3(s[0] / 2, s[1] / 2, s[2]));
  const centro = caixa.getCenter(new THREE.Vector3());
  const asp = (isFinite(aspect) && aspect > 0) ? aspect : 1;
  const dir = new THREE.Vector3(...(tipo === 'frente' ? [0, -1, 0.25] : tipo === 'tras' ? [0, 1, 0.25] : tipo === 'topo' ? [0, -0.02, 1] : [-0.25, -0.75, 0.62])).normalize();
  const upRef = tipo === 'topo' ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(0, 0, 1);
  const direita = new THREE.Vector3().crossVectors(upRef, dir).normalize();
  const cima = new THREE.Vector3().crossVectors(dir, direita).normalize();
  const tv = Math.tan(cam.fov * Math.PI / 360); // meia-altura visível por unidade de distância
  let dist = 10;
  for (const x of [caixa.min.x, caixa.max.x]) for (const y of [caixa.min.y, caixa.max.y]) for (const z of [caixa.min.z, caixa.max.z]) {
    const p = new THREE.Vector3(x, y, z).sub(centro);
    const prof = p.dot(dir); // quanto o canto avança para a câmara
    dist = Math.max(dist, Math.abs(p.dot(cima)) / tv + prof, Math.abs(p.dot(direita)) / (tv * asp) + prof);
  }
  dist *= 1.28; // margem confortável (antes 1.15 — peça encostada aos bordos)
  // 4.3.3: fit só para o canvas, determinístico e independente do scroll.
  // A compensação pela «área visível da janela» da 4.3.2 dependia da posição
  // transitória do canvas no instante do fit; quando o sticky/scroll mudava
  // essa posição, o alvo ficava deslocado e a peça entrava gigante/baixa.
  cam.up.set(0, 0, 1); cam.zoom = 1; cam.aspect = asp;
  cam.near = Math.max(0.1, dist / 200); cam.far = dist * 20 + 1000;
  cam.updateProjectionMatrix();
  cam.position.copy(centro).addScaledVector(dir, dist);
  cam.lookAt(centro);
  return centro;
}
// 4.3.3: «Repor vista»/«Cima»/«3/4»/«Frente» forçam SEMPRE o recálculo completo
// do fit (caixa real + aspeto real + distância nova), nunca só a direção com a
// distância/alvo velhos. Com o canvas escondido/sem tamanho, fica pendente.
function vista(t) {
  ultimaVista = t || ultimaVista;
  if (!camera || !controls || !canvasVisivel() || !sincronizarCanvas()) {
    enquadramentoPendente = ultimaVista;
    agendarEnquadramento(ultimaVista);
    return false;
  }
  enquadramentoPendente = null;
  const d = controls.enableDamping; controls.enableDamping = false;
  // limpa deltas/zoom/pan residuais do damping para o repor ser mesmo um repor
  if (controls._sphericalDelta) controls._sphericalDelta.set(0, 0, 0);
  if (controls._panOffset) controls._panOffset.set(0, 0, 0);
  controls._scale = 1;
  camera.zoom = 1;
  const centro = enquadrar(camera, ultimaVista);
  controls.target.copy(centro);
  // os limites de zoom não podem truncar a distância do fit
  const dist = camera.position.distanceTo(centro);
  controls.minDistance = Math.min(25, dist * 0.4);
  controls.maxDistance = Math.max(600, dist * 2.5);
  controls.update();
  controls.enableDamping = d;
  return true;
}

export function renderPNG(w = 2400, h = 1600, fundo = 'branco', fmt = 'image/png', vistaR = 'iso') {
  const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, alpha: true });
  r.setSize(w, h, false); r.setPixelRatio(1); r.toneMapping = renderer.toneMapping; r.toneMappingExposure = renderer.toneMappingExposure;
  const cam = new THREE.PerspectiveCamera(30, w / h, 0.5, 3000); enquadrar(cam, vistaR, w / h);
  const bg = scene.background, grid = scene.getObjectByName('grelha');
  scene.background = fundo === 'transparente' ? null : new THREE.Color(0xffffff); grid.visible = false; const limpVis = grupoLimp ? grupoLimp.visible : true; if (grupoLimp) grupoLimp.visible = false;   // o cilindro de limpeza não aparece nos renders/PDF do cliente
  const pm = new THREE.PMREMGenerator(r); const env = scene.environment; scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  r.setClearColor(0xffffff, fundo === 'transparente' ? 0 : 1);
  animar(); grupo && grupo.updateMatrixWorld(true); r.render(scene, cam); const url = r.domElement.toDataURL(fmt, 0.92);
  scene.background = bg; grid.visible = true; if (grupoLimp) grupoLimp.visible = limpVis; scene.environment = env; r.dispose(); pm.dispose();
  return url;
}

// ---------- exportar ----------
function baixar(nome, dados, tipo) { const b = dados instanceof Blob ? dados : new Blob([dados], { type: tipo }); const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = nome; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000); }
const nomeFicheiro = (t) => (t || 'portachaves').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9]+/g, '_').replace(/^_|_$/g, '');
async function resultados() {
  const m = st.modelo; const font = m.semFonte ? null : await carregarFonte(st.fonte);
  const lista = m.semTexto ? [''] : nomes(); const out = [];
  for (const t of lista) out.push(runModel({ W, font, imagem: st.imagem }, m, t, st.params));
  return out;
}
const nomesCores = () => Object.fromEntries(Array.from({ length: nCores() }, (_, i) => [i + 1, fil(st.slots[i]).nome]));
async function exportar3MF() { if (CLIENTE) return;
  const rs = await resultados(); const m = st.modelo;
  const itens = rs.map(r => ({ nome: `${r.texto} - ${m.nome}`, partes: partesParaExportar({ partes: r.partesDef || m.partes }, r, st.partSlots, nomesCores()), limpeza: limpezaDe(r, m, st.partSlots, nomesCores())?.partes }));
  const data = await build3MF(window.JSZip, itens, { titulo: rs.map(r => r.texto).join(', ') });
  const nome = `${nomeFicheiro(rs.length > 1 ? rs.length + '_nomes' : rs[0].texto)}_${m.id}.3mf`;
  baixar(nome, data, 'model/3mf'); setEstado('3MF exportado: ' + nome, 'ok'); return data;
}
async function exportarSTL(porParte) { if (CLIENTE) return;
  const rs = await resultados(); const m = st.modelo;
  if (!porParte) { const all = []; let dy = 0; for (const r of rs) { for (const k in r.partes) if (r.partes[k]) all.push(r.partes[k].translate([0, dy, 0])); for (const pt of limpezaDe(r, m, st.partSlots, nomesCores())?.partes || []) all.push(pt.manifold.translate([0, dy, 0])); dy -= r.size[1] + 5; }
    baixar(`${nomeFicheiro(rs[0].texto)}_${m.id}.stl`, buildSTL(all), 'model/stl'); return; }
  const zip = new window.JSZip();
  rs.forEach(r => { for (const p of [...partesParaExportar({ partes: r.partesDef || m.partes }, r, st.partSlots, nomesCores()), ...(limpezaDe(r, m, st.partSlots, nomesCores())?.partes || [])]) zip.file(`${nomeFicheiro(r.texto)}_${nomeFicheiro(p.nome)}.stl`, buildSTL([p.manifold])); });
  baixar(`${nomeFicheiro(rs[0].texto)}_${m.id}_partes.zip`, await zip.generateAsync({ type: 'blob' }));
}
const nomeCurto = (n) => n.replace(/\s+(GEEETECH|Smart Print|SUNLU|eSUN)$/i, '');
function coresUsadas() {
  const r = st.res; const m = st.modelo;
  const defs = (r?.partesDef || m.partes).filter(p => !r || r.partes[p.id]);
  const porFil = new Map();
  for (const p of defs) { const f = fil(st.slots[(st.partSlots[p.id] || 1) - 1]); if (!porFil.has(f.id)) porFil.set(f.id, { f, partes: [] }); porFil.get(f.id).partes.push(p.nome); }
  return { n: porFil.size, lista: [...porFil.values()], defs };
}
// Nome pin: nº de pinos de cada nome (pela largura gerada), com cache — o preço
// de nomes diferentes pode diferir (1/2/3 pinos). Sem fonte carregada, usa o
// resultado atual se for o mesmo nome; senão estima 1 pino até gerar.
const cachePinos = new Map();
function pinosDoNome(nome) {
  const chave = [nome, st.fonte, st.params.altura, st.params.contorno, st.params.espaco].join('|');
  if (cachePinos.has(chave)) return cachePinos.get(chave);
  const font = st.fontCache[st.fonte];
  if (!font || !W) return st.res?.texto === nome ? (st.res.pinos || 1) : 1;
  try {
    const r = runModel({ W, font }, st.modelo, nome, st.params);
    cachePinos.set(chave, r.pinos || 0);
    return r.pinos || 0;
  } catch (e) { return 1; }
}
function orcamento() {
  if (!st.precos || !st.modelo) return null;
  const m = st.modelo;
  if (m.produto) { const pers = lerPersonalizacao(m); const P = m.produto;
    const nomeItem = P.versoes
      ? `${P.titulo} — ${versaoNomeDe(m, pers?.versao)}${pers?.nome ? ` com nome «${pers.nome}»` : ' sem nome'}`
      : (P.duasPalavras && pers?.nome ? `${P.titulo} «${pers.nome} / ${pers.nome2 || ''}»` : (pers?.nome ? `${P.titulo} «${pers.nome}»` : P.titulo));
    return calcular(st.precos.cfg, { modeloId: m.id, modeloNome: m.nome, itens: [{ nome: nomeItem, letras: 0 }], cores: pers ? pers.nCores : 1, qtd: $('qtd').value, precoManual: $('precoManual').value, produto: true, precoPorCores: !!P.precoPorCores, precoPorNome: !!P.precoPorNome, comNome: !!pers?.nome, versaoNome: versaoNomeDe(m, pers?.versao).toLowerCase(), nomePersonalizado: pers?.nome || '', textura: pers?.acabamento === 'texturado' ? ({ diagonal: 'Diagonal', diamante: 'Diamante', pontos: 'Pontos', ondas: 'Ondas', hexagonos: 'Hexágonos' }[pers.textura] || pers.textura) : null }); }
  const itens = m.semTexto ? [{ nome: m.nome, letras: 0 }] : nomes().map(n => ({ nome: n, letras: m.linhasJuntas ? 0 : n.replace(/\s/g, '').length, pinos: m.id === 'nomepin' ? pinosDoNome(n) : 0 }));
  if (!itens.length) return null;
  return calcular(st.precos.cfg, { modeloId: m.id, modeloNome: m.nome, itens, cores: coresUsadas().n, qtd: $('qtd').value, precoManual: $('precoManual').value, textura: st.params?.acabamento === 'texturado' ? ({ diagonal: 'Diagonal', diamante: 'Diamante', pontos: 'Pontos', ondas: 'Ondas', hexagonos: 'Hexágonos' }[st.params.textura] || st.params.textura) : null });
}
function atualizarPreco() {
  const box = $('precoBox'); if (!box) return; const o = orcamento();
  $('qtdAjuda').textContent = st.modelo?.produto ? (st.modelo.produto.qtdAjuda || '(n.º de litofanos)') : nomes().length > 1 && !st.modelo?.semTexto ? `(cópias de cada um dos ${nomes().length} nomes)` : '(n.º de porta-chaves)';
  if (st.modelo?.produto && $('vPreco')) {
    if (!o || o.aCombinar) { $('vPreco').textContent = 'Preço a combinar'; $('vTot').textContent = o?.motivo || ''; }
    else { $('vPreco').innerHTML = `${euro(o.linhas[0].unit)}<small>por unidade</small>`; $('vTot').textContent = o.unidades > 1 ? `${o.unidades} × ${euro(o.linhas[0].unit)} = ${euro(o.total)}` : '';
      if (document.activeElement !== $('vQtd')) $('vQtd').value = String(o.qtd); }
  }
  if (!o) { box.innerHTML = '—'; return; }
  if (o.aCombinar) { box.innerHTML = `<div class="l"><b>Preço:</b><span class="tot">a combinar</span></div><div class="d">${o.motivo}</div>`; return; }
  const L = o.linhas.map(l => `<div class="l"><span>«${esc(l.nome)}» · ${euro(l.unit)} × ${l.qtd}</span><b>${euro(l.subtotal)}</b></div><div class="d">${l.detalhe}</div>`).join('');
  box.innerHTML = L + (o.desconto ? `<div class="l"><span>Desconto (${o.descontoTexto}) × ${o.grupos}</span><b>−${euro(o.desconto)}</b></div>` : '') +
    `<div class="l" style="margin-top:4px;border-top:1px solid #ecd3ab;padding-top:4px"><span><b>Total</b> (${o.unidades} un.)</span><span class="tot">${euro(o.total)}</span></div>`;
  if ($('mobPreco')) $('mobPreco').textContent = euro(o.total);
}
const esc = (t) => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function textoPropostaProduto() {
  const m = st.modelo; const P = m.produto; const o = orcamento();
  if (P.personalizavel && P.versoes) { // 4.3.13 Marco N2
    const pers = lerPersonalizacao(m) || { nome: '', versao: P.versoes[0][0] };
    const L = P.categorias
      ? ['Olá! 😊 Aqui fica a proposta do teu porta-canetas:', '', `${P.emoji || '🖊️'} Artigo: ${P.titulo} — ${P.subtitulo}`,
        `📂 Categoria: ${categoriaDe(m, pers.versao)?.nome || ''}`, `🔑 Variante: ${versaoNomeDe(m, pers.versao)}`, ...(extraTextoDe(m, pers).length ? [`👕 Estilo: ${extraTextoDe(m, pers).join(' · ')}`] : []), `✏️ Nome na base: ${pers.nome ? `«${pers.nome}»` : 'sem nome'}`, `🎨 Cores: ${P.coresTextoDe ? P.coresTextoDe(pers.versao) : ''}`]
      : ['Olá! 😊 Aqui fica a proposta do teu marco:', '', `${P.emoji || '🛣️'} Artigo: ${P.titulo} — ${P.subtitulo}`,
        `🔑 Versão: ${versaoNomeDe(m, pers.versao)}`, `✏️ Nome na base: ${pers.nome ? `«${pers.nome}»` : 'sem nome'}`, '🎨 Cores: Preto e branco'];
    if (o && !o.aCombinar) { L.push(`🔢 Quantidade: ${o.unidades}`); L.push(`💶 Total: ${euro(o.total)}` + (o.unidades > 1 ? ` (${o.unidades} × ${euro(o.linhas[0].unit)})` : '')); }
    else L.push(`🔢 Quantidade: ${o ? o.unidades : 1}`, '💶 Preço: a combinar');
    L.push('Feito por encomenda em Aljustrel, impresso em 3D em PLA.', 'Nelson Varela');
    return L.join('\n');
  }
  if (P.personalizavel) {
    const pers = lerPersonalizacao(m) || { nome: '', nCores: 1, cor1: st.slots[0], cor2: st.slots[1] };
    const cores = [fil(pers.cor1), ...(pers.nCores >= 2 ? [fil(pers.cor2)] : [])].map(f => nomeCurto(f.nome)).join(' + ');
    const L = ['Olá! 😊 Aqui fica a proposta do teu spinner:', '', `🌀 Artigo: ${P.titulo} — ${P.subtitulo}`, `✏️ Nome/palavra: ${pers.nome || '(a escolher)'}`, `🎨 Cores: ${cores} (${pers.nCores} ${pers.nCores === 1 ? 'cor' : 'cores'})`, ...(acabamentoTexto(pers) ? [`✨ Acabamento: ${acabamentoTexto(pers)}`] : [])];
    if (o && !o.aCombinar) { L.push(`🔢 Quantidade: ${o.unidades}`); L.push(`💶 Total: ${euro(o.total)}` + (o.unidades > 1 ? ` (${o.unidades} × ${euro(o.linhas[0].unit)})` : '')); }
    else L.push(`🔢 Quantidade: ${o ? o.unidades : 1}`, '💶 Preço: a combinar');
    if (P.credito) L.push('', P.credito);
    L.push('Feito por encomenda em Aljustrel, impresso em 3D em PLA.', 'Nelson Varela');
    return L.join('\n');
  }
  const L = ['Olá! 😊 Aqui fica a proposta do teu litofano:', '', `🖼️ Artigo: ${P.titulo} — ${P.subtitulo}`, `📦 Inclui: ${P.inclui.join('; ')}`];
  if (o && !o.aCombinar) { L.push(`🔢 Quantidade: ${o.unidades}`); L.push(`💶 Total: ${euro(o.total)}` + (o.unidades > 1 ? ` (${o.unidades} × ${euro(o.linhas[0].unit)})` : '')); }
  else L.push(`🔢 Quantidade: ${o ? o.unidades : 1}`, '💶 Preço: a combinar');
  L.push('', 'Envia-me a foto que queres no litofano.', 'Feito por encomenda em Aljustrel, impresso em 3D em PLA.', 'Nelson Varela');
  return L.join('\n');
}
function textoProposta() {
  if (st.modelo.produto) return textoPropostaProduto();
  const m = st.modelo; const o = orcamento(); const c = coresUsadas();
  const L = ['Olá! 😊 Aqui fica a proposta do teu porta-chaves:', '', `🔑 Modelo: ${m.nome}`];
  if (!m.semTexto) L.push(`✏️ ${nomes().length > 1 ? 'Nomes' : 'Nome'}: ${nomes().join(', ')}` + (m.semFonte ? '' : ` (letra ${st.fonte})`));
  L.push(`🎨 Cores: ${c.lista.map(x => `${nomeCurto(x.f.nome)} (${[...new Set(x.partes.map(t => t.replace(/\s*\(.*?\)/g, '').toLowerCase()))].join(', ')})`).join(' + ')}`);
  if (acabamentoTexto(st.params)) L.push(`✨ Acabamento: ${acabamentoTexto(st.params)}`);
  if (o && !o.aCombinar) {
    L.push(`📦 Quantidade: ${o.unidades}`);
    const units = [...new Set(o.linhas.map(l => l.unit))];
    L.push(`💶 Total: ${euro(o.total)}` + (units.length === 1 && o.unidades > 1 ? ` (${o.unidades} × ${euro(units[0])}${o.desconto ? ` − ${euro(o.desconto)} de desconto` : ''})` : (o.desconto ? ` (já com ${euro(o.desconto)} de desconto)` : '')));
  } else L.push(`📦 Quantidade: ${o ? o.unidades : 1}`, '💶 Preço: a combinar');
  L.push('', 'Feito por encomenda em Aljustrel, impresso em 3D em PLA.', 'Nelson Varela');
  return L.join('\n');
}
function toast(t) { const d = document.createElement('div'); d.className = 'toast'; d.textContent = t; document.body.appendChild(d); setTimeout(() => d.remove(), 2600); }
async function copiar(t) {
  try { await navigator.clipboard.writeText(t); return true; } catch (e) {
    const ta = document.createElement('textarea'); ta.value = t; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select();
    let ok = false; try { ok = document.execCommand('copy'); } catch (e2) { } ta.remove(); return ok;
  }
}
async function copiarProposta() { const t = textoProposta(); const ok = await copiar(t); toast(ok ? '📋 Texto copiado — cola no WhatsApp, Facebook ou email' : 'Não consegui copiar. Seleciona e copia à mão.'); if (!ok) prompt('Copia este texto:', t); return t; }
async function partilharProposta() {
  const t = textoProposta(); const titulo = st.modelo.produto ? (st.modelo.produto.pdfTitulo || 'Proposta de litofano') : 'Proposta de porta-chaves';
  if (navigator.share) {
    try {
      const doc = await exportarPDF({ baixar: false }); const file = new File([doc.output('blob')], nomePDF(), { type: 'application/pdf' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ title: titulo, text: t, files: [file] }); return 'ficheiro'; }
      await navigator.share({ title: titulo, text: t }); return 'texto';
    } catch (e) { if (e.name === 'AbortError') return 'cancelado'; console.warn('share', e); }
  }
  await copiarProposta(); return 'copiado';
}
const nomePDF = () => st.modelo.produto ? `Proposta_${$('pdfCliente').value.trim() ? nomeFicheiro($('pdfCliente').value) + '_' : ''}${st.modelo.id}.pdf` : `Proposta_${nomeFicheiro(nomes()[0] || 'logo')}_${st.modelo.id}.pdf`;

async function exportarPDFProduto({ baixar: descarregar = true } = {}) {
  const { jsPDF } = window.jspdf; const doc = new jsPDF({ unit: 'mm', format: 'a4' }); const m = st.modelo; const P = m.produto;
  const img = await imagemDataURL(P.imagemPDF);
  doc.setFillColor(20, 33, 61); doc.rect(0, 0, 210, 28, 'F'); doc.setTextColor(255, 255, 255); doc.setFontSize(20); doc.setFont(undefined, 'normal'); doc.text(P.pdfTitulo || 'Proposta de litofano personalizado', 14, 13);
  doc.setFontSize(11); doc.text('Nelson Varela · Impressão 3D · Aljustrel', 14, 21); doc.setTextColor(20, 20, 20);
  { const pr = doc.getImageProperties(img); const escI = Math.min(160 / pr.width, 100 / pr.height); const wI = pr.width * escI, hI = pr.height * escI; doc.addImage(img, 'JPEG', 105 - wI / 2, 32 + (100 - hI) / 2, wI, hI); }
  let y = 141; doc.setFontSize(16); doc.setFont(undefined, 'bold'); doc.text(P.titulo, 14, y); y += 6.5;
  doc.setFontSize(11); doc.setFont(undefined, 'normal'); doc.setTextColor(90); doc.text(P.subtitulo || '', 14, y); doc.setTextColor(20, 20, 20); y += 8;
  const linha = (k, v) => { doc.setFont(undefined, 'bold'); doc.text(k, 14, y); doc.setFont(undefined, 'normal'); const t = doc.splitTextToSize(String(v), 140); doc.text(t, 52, y); y += 6.5 * t.length; };
  if ($('pdfCliente').value) linha('Cliente:', $('pdfCliente').value);
  linha('Artigo:', m.nome); if (P.medidasTexto) linha('Medidas:', P.medidasTexto);
  if (P.personalizavel) { const pers = lerPersonalizacao(m); if (pers) {
    if (P.categorias) { linha('Categoria:', categoriaDe(m, pers.versao)?.nome || ''); linha('Variante:', versaoNomeDe(m, pers.versao)); if (extraTextoDe(m, pers).length) linha('Estilo:', extraTextoDe(m, pers).join(' · ')); linha('Nome na base:', pers.nome ? `«${pers.nome}»` : 'sem nome'); linha('Cores:', P.coresTextoDe ? P.coresTextoDe(pers.versao) : ''); }
    else if (P.versoes) { linha('Versão:', versaoNomeDe(m, pers.versao)); linha('Nome na base:', pers.nome ? `«${pers.nome}»` : 'sem nome'); linha('Cores:', 'Preto e branco'); }
    else { linha('Nome/palavra:', pers.nome || '(a escolher)'); linha('Cores:', [fil(pers.cor1), ...(pers.nCores >= 2 ? [fil(pers.cor2)] : [])].map(f => nomeCurto(f.nome)).join(' + ') + ` (${pers.nCores} ${pers.nCores === 1 ? 'cor' : 'cores'})`); }
  } }
  doc.setFont(undefined, 'bold'); doc.text('Inclui:', 14, y); doc.setFont(undefined, 'normal'); for (const t of P.inclui) { doc.text('• ' + t, 52, y); y += 6.5; }
  const o = orcamento(); y += 4; const topo = y;
  doc.setFillColor(255, 248, 234); doc.setDrawColor(252, 163, 17); doc.setLineWidth(0.6);
  doc.roundedRect(12, topo - 6, 186, o && !o.aCombinar ? 28.5 : 16, 3, 3, 'FD'); doc.setLineWidth(0.2);
  if (!o || o.aCombinar) { doc.setFontSize(16); doc.setFont(undefined, 'bold'); doc.text('Preço: a combinar', 16, y + 2); y += 14; }
  else {
    doc.setFontSize(10); doc.setFont(undefined, 'bold'); doc.setTextColor(80);
    doc.text('Artigo', 16, y); doc.text('Preço unit.', 128, y, { align: 'right' }); doc.text('Qtd.', 150, y, { align: 'right' }); doc.text('Valor', 194, y, { align: 'right' }); y += 6.5;
    doc.setTextColor(20, 20, 20); doc.setFontSize(11); doc.setFont(undefined, 'normal');
    for (const l of o.linhas) { doc.text(P.titulo, 16, y); doc.text(euro(l.unit), 128, y, { align: 'right' }); doc.text(String(l.qtd), 150, y, { align: 'right' }); doc.text(euro(l.subtotal), 194, y, { align: 'right' }); y += 6.5; }
    doc.setDrawColor(240, 208, 144); doc.line(16, y - 3.5, 194, y - 3.5); y += 3;
    doc.setFontSize(16); doc.setFont(undefined, 'bold'); doc.text(`Total (${o.unidades} ${o.unidades === 1 ? 'unidade' : 'unidades'})`, 16, y); doc.setTextColor(192, 38, 45); doc.text(euro(o.total), 194, y, { align: 'right' }); doc.setTextColor(20, 20, 20); y += 10;
  }
  doc.setFont(undefined, 'normal'); doc.setFontSize(11);
  if ($('pdfNotas').value) { const t = doc.splitTextToSize($('pdfNotas').value, 182); doc.text(t, 14, y); y += t.length * 5; }
  doc.setFontSize(9); doc.setTextColor(110);   doc.text(`${P.pdfRodape || 'Impresso em PLA. Imagem ilustrativa (litofano aceso com a vela LED): o resultado depende da foto.'}${P.credito ? ' ' + P.credito + '.' : ''} ${new Date().toLocaleDateString('pt-PT')}`, 14, 288); doc.setTextColor(20, 20, 20);
  if (descarregar) { doc.save(nomePDF()); setEstado('PDF gerado: ' + nomePDF(), 'ok'); }
  return doc;
}
async function exportarPDF({ baixar: descarregar = true } = {}) {
  if (st.modelo.produto) return exportarPDFProduto({ baixar: descarregar });
  const { jsPDF } = window.jspdf; const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const img = renderPNG(2000, 1250, 'branco', 'image/jpeg'); const r = st.res; const m = st.modelo;
  const cab = () => { doc.setFillColor(20, 33, 61); doc.rect(0, 0, 210, 28, 'F'); doc.setTextColor(255, 255, 255); doc.setFontSize(20); doc.setFont(undefined, 'normal'); doc.text('Proposta de porta-chaves personalizado', 14, 13);
    doc.setFontSize(11); doc.text('Nelson Varela · Impressão 3D · Aljustrel', 14, 21); doc.setTextColor(20, 20, 20); };
  const rodape = () => { doc.setFontSize(9); doc.setTextColor(110); doc.setFont(undefined, 'normal'); doc.text(`Impresso em PLA. Imagem ilustrativa: as cores reais podem variar ligeiramente. ${new Date().toLocaleDateString('pt-PT')}`, 14, 288); doc.setTextColor(20, 20, 20); };
  cab(); doc.addImage(img, 'JPEG', 25, 32, 160, 100);
  let y = 140; const espaco = (h) => { if (y + h > 280) { rodape(); doc.addPage(); cab(); y = 38; } };
  doc.setFontSize(16); doc.text(doc.splitTextToSize(m.semTexto ? 'Logótipo' : `«${nomes().join('», «')}»`, 182), 14, y); y += 8 + 6 * Math.max(0, doc.splitTextToSize(`«${nomes().join('», «')}»`, 182).length - 1);
  doc.setFontSize(11);
  const linha = (k, v) => { espaco(7); doc.setFont(undefined, 'bold'); doc.text(k, 14, y); doc.setFont(undefined, 'normal'); doc.text(String(v), 52, y); y += 6.5; };
  if ($('pdfCliente').value) linha('Cliente:', $('pdfCliente').value);
  linha('Modelo:', m.nome); if (!m.semFonte) linha('Tipo de letra:', st.fonte);
  linha('Medidas:', `${r.size[0].toFixed(1)} × ${r.size[1].toFixed(1)} × ${r.size[2].toFixed(1)} mm` + (nomes().length > 1 ? ' (1.º nome)' : ''));
  doc.setFont(undefined, 'bold'); doc.text('Cores:', 14, y); doc.setFont(undefined, 'normal');
  for (const p of coresUsadas().defs) { espaco(7); const f = fil(st.slots[(st.partSlots[p.id] || 1) - 1]); const hx = parseInt(String(f.cor).replace('#', ''), 16);
    doc.setFillColor((hx >> 16) & 255, (hx >> 8) & 255, hx & 255); doc.setDrawColor(120); doc.roundedRect(52, y - 4, 6, 5, 1, 1, 'FD'); doc.text(`${p.nome}: ${f.nome}`, 61, y); y += 6.5; }
  // --- Preço (sempre visível) ---
  const o = orcamento(); y += 3;
  const nL = o && !o.aCombinar ? o.linhas.length : 0; espaco(26 + nL * 6.5 + (o?.desconto ? 6.5 : 0));
  const topo = y; doc.setFillColor(255, 248, 234); doc.setDrawColor(252, 163, 17); doc.setLineWidth(0.6);
  const alt = o && !o.aCombinar ? 22 + nL * 6.5 + (o.desconto ? 6.5 : 0) : 16;
  doc.roundedRect(12, topo - 6, 186, alt, 3, 3, 'FD'); doc.setLineWidth(0.2);
  if (!o || o.aCombinar) { doc.setFontSize(16); doc.setFont(undefined, 'bold'); doc.text('Preço: a combinar', 16, y + 2); y += 14; }
  else {
    doc.setFontSize(10); doc.setFont(undefined, 'bold'); doc.setTextColor(80);
    doc.text('Porta-chaves', 16, y); doc.text('Preço unit.', 128, y, { align: 'right' }); doc.text('Qtd.', 150, y, { align: 'right' }); doc.text('Valor', 194, y, { align: 'right' }); y += 6.5;
    doc.setTextColor(20, 20, 20); doc.setFontSize(11);
    for (const l of o.linhas) { doc.setFont(undefined, 'normal'); doc.text(doc.splitTextToSize(`«${l.nome}» · ${l.detalhe}`, 92)[0], 16, y); doc.text(euro(l.unit), 128, y, { align: 'right' }); doc.text(String(l.qtd), 150, y, { align: 'right' }); doc.text(euro(l.subtotal), 194, y, { align: 'right' }); y += 6.5; }
    if (o.desconto) { doc.setTextColor(10, 125, 50); doc.text(`Desconto: ${o.descontoTexto} (× ${o.grupos})`, 16, y); doc.text('- ' + euro(o.desconto), 194, y, { align: 'right' }); doc.setTextColor(20, 20, 20); y += 6.5; }
    doc.setDrawColor(240, 208, 144); doc.line(16, y - 3.5, 194, y - 3.5); y += 3;
    doc.setFontSize(16); doc.setFont(undefined, 'bold'); doc.text(`Total (${o.unidades} ${o.unidades === 1 ? 'unidade' : 'unidades'})`, 16, y); doc.setTextColor(192, 38, 45); doc.text(euro(o.total), 194, y, { align: 'right' }); doc.setTextColor(20, 20, 20); y += 10;
  }
  doc.setFont(undefined, 'normal'); doc.setFontSize(11);
  if ($('pdfNotas').value) { const t = doc.splitTextToSize($('pdfNotas').value, 182); espaco(t.length * 5 + 2); doc.text(t, 14, y); y += t.length * 5; }
  rodape();
  if (descarregar) { doc.save(nomePDF()); setEstado('PDF gerado: ' + nomePDF(), 'ok'); }
  return doc;
}

// ---------- Tabela de preços (editável) ----------
function desenharTabelaPrecos() {
  const box = $('tabPrecos'); if (!st.precos) { box.innerHTML = '<p class="mau">Não consegui ler os preços.</p>'; return; }
  const c = st.precos.cfg; const ids = [...new Set([...st.modelos.map(m => m.id), ...Object.keys(c.modelos)])];
  const nomeDe = (id) => c.modelos[id]?.nome || st.modelos.find(m => m.id === id)?.nome || id;
  const v = (x) => (x ?? '') === '' ? '' : String(x).replace('.', ',');
  box.innerHTML = `<table class="tabp"><tr><th>Modelo</th><th>1 cor €</th><th>2 cores €</th><th class="c">Manual</th></tr>` +
    ids.map(id => { const d = c.modelos[id] || { umaCor: '', duasCores: '', manual: true };
      const porNome = st.modelos.find(m => m.id === id)?.produto?.precoPorNome; // 4.3.13 Marco N2
      if (porNome) return `<tr data-id="${id}"><td>${esc(nomeDe(id))}<br><small>sem nome / com nome</small></td><td><input data-k="semNome" title="Sem nome (€)" value="${v(d.semNome ?? d.umaCor)}"></td><td><input data-k="comNome" title="Com nome (€)" value="${v(d.comNome ?? d.duasCores)}"></td><td class="c"><input type="checkbox" data-k="manual" ${d.manual ? 'checked' : ''}></td></tr>`;
      return `<tr data-id="${id}"><td>${esc(nomeDe(id))}</td><td><input data-k="umaCor" value="${v(d.umaCor)}"></td><td><input data-k="duasCores" value="${v(d.duasCores)}"></td><td class="c"><input type="checkbox" data-k="manual" ${d.manual ? 'checked' : ''}></td></tr>`; }).join('') + '</table>' +
    `<div class="cfgp"><span>Extra por 3–4 cores (€)</span><input id="pExtra34" value="${v(c.extraCores34)}">
     <span>Extra por 5–8 cores (€)</span><input id="pExtra58" value="${v(c.extraCores58)}">
     <span>Extra acabamento texturado (€)</span><input id="pExtraTextura" value="${v(c.extraTextura ?? 1)}">
     <span>Nome com mais de … letras</span><input id="pLimite" type="number" min="0" value="${c.letras.limite}">
     <span>… paga mais (€)</span><input id="pLetraValor" value="${v(c.letras.valor)}">
     <span>Como conta o extra</span><select id="pLetraModo"><option value="fixo" ${c.letras.modo !== 'porLetra' ? 'selected' : ''}>valor fixo</option><option value="porLetra" ${c.letras.modo === 'porLetra' ? 'selected' : ''}>por letra a mais</option></select>
     <span><label class="mini"><input type="checkbox" id="pDescAtivo" ${c.desconto.ativo ? 'checked' : ''}> Desconto: leva …</label></span><input id="pDescGrupo" type="number" min="2" value="${c.desconto.grupo}">
     <span>… paga menos (€) <small>(por cada grupo completo)</small></span><input id="pDescValor" value="${v(c.desconto.valor)}"></div>
     <p class="desc">«Manual» = sem preço fixo: escreve o preço no campo «Preço manual por unidade». Silk e cores normais têm o mesmo preço.</p>`;
  box.querySelectorAll('input,select').forEach(el => { el.oninput = el.onchange = () => { lerTabelaPrecos(); atualizarPreco(); $('precosEstado').textContent = 'Alterações por gravar…'; }; });
}
function lerTabelaPrecos() {
  const c = st.precos.cfg; const n = (id, def) => { const x = numero($(id).value); return isNaN(x) ? def : x; };
  $('tabPrecos').querySelectorAll('tr[data-id]').forEach(tr => { const id = tr.dataset.id; const d = c.modelos[id] = c.modelos[id] || { nome: st.modelos.find(m => m.id === id)?.nome || id };
    tr.querySelectorAll('input').forEach(i => { if (i.dataset.k === 'manual') d.manual = i.checked; else { const x = numero(i.value); d[i.dataset.k] = isNaN(x) ? 0 : x; } }); });
  c.extraCores34 = n('pExtra34', 0); c.extraCores58 = n('pExtra58', 0); c.extraTextura = n('pExtraTextura', 1);
  c.letras = { limite: Math.max(0, Math.floor(n('pLimite', 0))), valor: n('pLetraValor', 0), modo: $('pLetraModo').value };
  c.desconto = { ativo: $('pDescAtivo').checked, grupo: Math.max(2, Math.floor(n('pDescGrupo', 3))), valor: n('pDescValor', 0) };
}
function ligarPrecos() {
  desenharTabelaPrecos();
  if (st.precos?.origem === 'pendente') $('precosEstado').textContent = '⚠️ Há preços guardados só no browser (ainda não no ficheiro). Carrega em «Guardar preços».';
  $('qtd').oninput = atualizarPreco; $('precoManual').oninput = atualizarPreco;
  $('bCopiar').onclick = () => copiarProposta();
  $('bPartilhar').onclick = () => partilharProposta();
  $('bPartilhar').title = navigator.share ? 'Abre a folha de partilha do Mac (Mensagens, Mail, WhatsApp…)' : 'Este browser não tem partilha: copia o texto';
  $('bGuardarPrecos').onclick = async () => { lerTabelaPrecos(); const r = await gravarPrecos(st.precos.cfg);
    $('precosEstado').innerHTML = r.ok ? '<span class="ok">✔ Preços gravados em config/precos.json</span>' : `<span class="mau">Gravei só neste browser (o servidor não respondeu: ${r.erro}). Fecha a janela do PortaChaves3D, volta a abrir e carrega outra vez em «Guardar preços».</span>`; atualizarPreco(); };
  $('bReporPrecos').onclick = () => { if (!confirm('Repor os preços da folha A4? (Ainda tens de carregar em «Guardar preços».)')) return; st.precos.cfg = completar(structuredClone(st.precos.padrao), st.precos.padrao); desenharTabelaPrecos(); atualizarPreco(); $('precosEstado').textContent = 'Preços da folha repostos — carrega em «Guardar preços».'; };
}

function guardar() {
  const s = JSON.parse(localStorage.getItem(LS) || '{}');
  s.modelo = st.modelo.id; s.slots = st.slots; s.nCores = nCores(); s.limpeza = limpezaOn();
  s.paramsPorModelo = s.paramsPorModelo || {}; s.paramsPorModelo[st.modelo.id] = st.params;
  s.partSlotsPorModelo = s.partSlotsPorModelo || {}; s.partSlotsPorModelo[st.modelo.id] = st.partSlots;
  s.textos = s.textos || {}; if (!st.modelo.semTexto) s.textos[st.modelo.id] = $('texto').value;
  s.fontes = s.fontes || {}; s.fontes[st.modelo.id] = st.fonte;
  localStorage.setItem(LS, JSON.stringify(s));
}

function ligar() {
  $('modelo').onchange = e => escolherModelo(e.target.value, JSON.parse(localStorage.getItem(LS) || '{}'));
  $('texto').oninput = () => { if (st.modelo?.letraUnica) { const l = [...$('texto').value.toUpperCase()].find(c => /[A-ZÇÁÀÂÃÄÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÑ]/.test(c)); $('texto').value = l || ''; } agendar(); atualizarPreco(); };
  $('fonte').onchange = e => { st.fonte = e.target.value; agendar(); };
  $('fonteFicheiro').onchange = async e => { const f = e.target.files[0]; if (!f) return; const font = opentype.parse(await f.arrayBuffer()); const nome = 'Minha: ' + f.name; st.fontCache[nome] = font; st.fontes.push({ nome, ficheiro: null, inteiras: true }); $('fonte').insertAdjacentHTML('beforeend', `<option>${nome}</option>`); $('fonte').value = nome; st.fonte = nome; agendar(); };
  $('nCores').onchange = () => { corPorOmissao(); };
  $('btnNovaCor').onclick = () => { const nome = $('novaNome').value.trim(); if (!nome) return; const c = { id: 'extra-' + Date.now(), nome, cor: $('novaCor').value, silk: $('novaSilk').checked };
    const ex = JSON.parse(localStorage.getItem('pc3d.coresExtra') || '[]'); ex.push(c); localStorage.setItem('pc3d.coresExtra', JSON.stringify(ex)); st.filamentos.push(c); desenharCores(); $('novaNome').value = ''; setEstado('Cor guardada: ' + nome, 'ok'); };
  $('imagem').onchange = async e => { const f = e.target.files[0]; if (!f) return; setEstado('A vetorizar…'); try { const v = await vetorizarFicheiro(f, st.params.cores || 2); st.imagem = v; $('imgPreview').src = v.previewURL; await gerar(); } catch (err) { setEstado('Erro ao vetorizar: ' + err.message, 'mau'); } };
  if ($('limpeza')) $('limpeza').onchange = () => { mostrarLimpeza(); guardar(); };
  if ($('b3mf')) $('b3mf').onclick = () => exportar3MF().catch(e => setEstado('Erro: ' + e.message, 'mau'));
  if ($('bstl')) $('bstl').onclick = () => exportarSTL(false).catch(e => setEstado('Erro: ' + e.message, 'mau'));
  if ($('bstlzip')) $('bstlzip').onclick = () => exportarSTL(true).catch(e => setEstado('Erro: ' + e.message, 'mau'));
  if ($('bpng')) $('bpng').onclick = () => { const u = renderPNG(2400, 1600, $('fundo').value); fetch(u).then(r => r.blob()).then(b => baixar(`Render_${nomeFicheiro(nomes()[0] || 'logo')}_${st.modelo.id}.png`, b)); };
  if ($('bpdf')) $('bpdf').onclick = () => exportarPDF().catch(e => setEstado('Erro PDF: ' + e.message, 'mau'));
  if ($('vFrente')) $('vFrente').onclick = () => vista('frente');
  if ($('vTopo')) $('vTopo').onclick = () => vista('topo');
  if ($('vIso')) $('vIso').onclick = () => vista('iso');
  if ($('vRepor')) $('vRepor').onclick = () => vista('iso');
  if ($('bCancelarEdit')) $('bCancelarEdit').onclick = () => { sairModoEdicao(); toast('Edição cancelada.'); };
  if ($('btnAtualizar')) $('btnAtualizar').onclick = () => $('dlgAtualizar').showModal();
}

// ---------- Carrinho do cliente (v1.2) ----------
const LSC = 'pc3d.carrinho.v1';
let carrinho = (() => { try { return JSON.parse(localStorage.getItem(LSC) || '[]'); } catch (e) { return []; } })();
let ultimaEncomenda = null;
function guardarCarrinho() {
  try { localStorage.setItem(LSC, JSON.stringify(carrinho)); return true; }
  catch (e) { toast('⚠️ O carrinho está cheio demais para guardar no browser: faz o checkout ou remove itens.'); return false; }
}
const coresTexto = (cores) => cores.map(c => `${c.nome}${c.partes?.length ? ' (' + c.partes.join(', ') + ')' : ''}`).join(' + ');
const temPrecoPar = (it) => !!(it && typeof it.precoPar === 'number' && it.precoPar > 0 && it.linhas && it.linhas.length === 1);
const qtdDe = (it) => Math.max(1, parseInt(it.qtd) || 1);
const chavePar = (it) => (it && (it.promoGrupo || it.produtoId)) || '';
function grupoPar(it) {
  if (!temPrecoPar(it) || !chavePar(it)) return [it];
  const g = carrinho.filter(x => temPrecoPar(x) && chavePar(x) === chavePar(it));
  return g.length ? g : [it];
}
const valorItem = (it) => {
  const unit = it.linhas.reduce((a, l) => a + l.unit, 0);
  const q = qtdDe(it);
  if (!temPrecoPar(it)) return unit * it.qtd;
  const grupo = grupoPar(it);
  const n = grupo.reduce((a, x) => a + qtdDe(x), 0);
  const groupValue = Math.round((Math.floor(n / 2) * it.precoPar + (n % 2) * unit) * 100) / 100;
  let assigned = 0;
  for (let i = 0; i < grupo.length; i++) {
    const qi = qtdDe(grupo[i]);
    const val = i === grupo.length - 1 ? Math.round((groupValue - assigned) * 100) / 100 : Math.round(groupValue * qi / n * 100) / 100;
    assigned = Math.round((assigned + val) * 100) / 100;
    if (grupo[i] === it) return val;
  }
  return groupValue;
};
const notaPar = (it) => {
  if (!temPrecoPar(it)) return '';
  const n = grupoPar(it).reduce((a, x) => a + qtdDe(x), 0);
  return Math.floor(n / 2) > 0 ? 'Promoção 2 por ' + euro(it.precoPar) + ' aplicada' : '';
};
const unidadesItem = (it) => it.linhas.length * it.qtd;
const tituloItem = (it) => ehProduto(it) ? (it.titulo || 'Litofano curvo (foto do cliente)') : it.nomes.length ? `«${it.nomes.join('», «')}»` : 'Logótipo';
// 1.2.6: «porta-chaves» só quando o carrinho só tem porta-chaves; com o litofano passa a «artigo(s)»
const soPortaChaves = () => !carrinho.some(it => ehProduto(it) && !it.pronto);
const palavraUn = (n) => soPortaChaves() ? 'porta-chaves' : (n === 1 ? 'artigo' : 'artigos');
const descItem = (it) => it.acabamento ? `${coresTexto(it.cores)} · ${it.acabamento}` : it.pronto ? (it.variante ? (it.varianteTipo === 'cor' ? 'Cor: ' : 'Variante: ') + it.variante : 'Porta-chaves pronto') : (ehProduto(it) ? [...(it.cores?.length ? [coresTexto(it.cores)] : []), ...(it.incluiCurto || it.inclui || [])].join(' · ') : coresTexto(it.cores));
function sairModoEdicao() {
  st.editandoItemId = null;
  if ($('editBanner')) $('editBanner').hidden = true;
  if ($('bAddLoja')) $('bAddLoja').textContent = '➕ Adicionar ao carrinho';
  if ($('mobAdd')) $('mobAdd').textContent = '➕ Adicionar ao carrinho';
  if ($('bAddCarrinho')) $('bAddCarrinho').textContent = '🛒 Adicionar ao carrinho';
}
async function editarItemCarrinho(i) {
  const it = carrinho[i]; if (!it || it.produto || it.pronto) return;
  if (!st.modelos.some(m => m.id === it.modeloId)) { toast('Este modelo já não está disponível.'); return; }
  if ($('dlgLoja')?.open) $('dlgLoja').close();
  if (CLIENTE) irParaArea('personalizaveis');
  const padrao = ['silk-dourado', 'preto', 'branco', 'vermelho-cereja', 'verde-relva', 'amarelo', 'chocolate', 'silk-prateado'];
  const s = Array.isArray(it.slots) ? it.slots : [];
  st.slots = [...s, ...padrao.slice(s.length)];
  $('nCores').value = String(Math.min(st.maxCores, +it.nCores || 2));
  await escolherModelo(it.modeloId, {
    _editar: true,
    paramsPorModelo: { [it.modeloId]: it.params || {} },
    partSlotsPorModelo: { [it.modeloId]: it.partSlots || {} },
    textos: { [it.modeloId]: it.texto ?? (it.nomes || []).join('\n') },
    fontes: { [it.modeloId]: it.fonte || '' },
  });
  $('qtd').value = String(Math.max(1, parseInt(it.qtd) || 1));
  atualizarPreco();
  st.editandoItemId = it.id;
  if ($('editBanner')) $('editBanner').hidden = false;
  if ($('bAddLoja')) $('bAddLoja').textContent = '💾 Guardar alterações';
  if ($('mobAdd')) $('mobAdd').textContent = '💾 Guardar alterações';
  if ($('bAddCarrinho')) $('bAddCarrinho').textContent = '💾 Guardar alterações';
  toast('✏️ A editar item — altera o que quiseres e guarda.');
}

function variantesPronto(prod) {
  const raw = Array.isArray(prod && prod.variantes) ? prod.variantes : [];
  return raw.map(v => typeof v === 'string' ? { nome: v, foto: prod.foto || '' } : { nome: v.nome || '', foto: v.foto || prod.foto || '' }).filter(v => v.nome);
}
function fotoPronto(prod, variante) {
  const v = variantesPronto(prod).find(x => x.nome === variante);
  return (v && v.foto) || (prod && prod.foto) || '';
}
function adicionarProdutoPronto(prod, variante = '', qtd = 1, extra = null) {
  if (!prod || !prod.disponivel || !(typeof prod.preco === 'number' && prod.preco > 0)) {
    toast('Este produto ainda não está disponível.');
    return null;
  }
  const q = Math.max(1, parseInt(qtd) || 1);
  const precoUnit = extra && typeof extra.preco === 'number' ? extra.preco : +prod.preco;
  const titulo = prod.nome + (variante ? (prod.varianteTipo === 'cor' ? ' (' + variante + ')' : ' — ' + variante) : '') + (extra && extra.detalhe ? ' · ' + extra.detalhe : '');
  const item = {
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    produto: true, pronto: true, produtoId: prod.id,
    modeloId: 'pronto_' + prod.id, modeloNome: 'Porta-chaves pronto',
    titulo, variante: variante || '', varianteTipo: prod.varianteTipo || '', inclui: [], incluiCurto: [],
    nomes: extra && extra.nome ? [extra.nome] : [], texto: extra && extra.nome ? extra.nome : '', fonte: null, params: {}, nCores: 0, slots: [], partSlots: {}, cores: [],
    qtd: q, precoPar: (typeof prod.precoPar === 'number' && prod.precoPar > 0) ? +prod.precoPar : null, promoGrupo: prod.promoGrupo || '', linhas: [{ nome: titulo, unit: precoUnit, detalhe: (extra && extra.detalhe) || variante || 'Pronto' }],
    medidas: [], thumb: fotoPronto(prod, variante) || 'img/logo-nelson3d.png', imagem: null, criado: new Date().toISOString(),
  };
  const existente = carrinho.find(x => x.pronto && x.produtoId === item.produtoId && (x.variante || '') === (item.variante || '') && (x.titulo || '') === item.titulo);
  if (existente) existente.qtd = Math.max(1, parseInt(existente.qtd) || 1) + q;
  else carrinho.push(item);
  if (!guardarCarrinho()) { if (existente) existente.qtd -= q; else carrinho.pop(); return null; }
  desenharCarrinho(); atualizarLoja();
  toast(`🛒 Adicionado: ${titulo} (×${q})`);
  return item;
}

function pedirNomeSuporte(prod, variante, qtd) {
  let dlg = $('dlgNomeSuporte');
  if (!dlg) {
    dlg = document.createElement('dialog');
    dlg.id = 'dlgNomeSuporte';
    dlg.innerHTML = `<form method="dialog" class="nomeSuporteForm">
      <h3 id="nsTitulo">Personalizar suporte</h3>
      <p class="desc">Escreve o nome a gravar em relevo no suporte, como no render.</p>
      <input type="text" id="nsNome" maxlength="20" placeholder="Nome a personalizar (ex.: Nelson)" autocomplete="off">
      <label class="nsOpcao"><input type="checkbox" id="nsSemNome"> <span>Não quero nome</span></label>
      <p class="nsPreco" id="nsPreco"></p>
      <div class="nsBotoes">
        <button type="button" class="btnTeal" id="nsCancelar">Cancelar</button>
        <button type="button" class="btnOuro" id="nsConfirmar">➕ Adicionar ao carrinho</button>
      </div>
    </form>`;
    document.body.appendChild(dlg);
  }
  $('nsTitulo').textContent = prod.nome + (variante ? ' — ' + variante : '');
  const nomeInput = $('nsNome'), semNome = $('nsSemNome');
  nomeInput.value = ''; semNome.checked = false; nomeInput.disabled = false;
  const atualizar = () => {
    nomeInput.disabled = semNome.checked;
    $('nsPreco').innerHTML = semNome.checked
      ? 'Sem nome: <b>' + euro(prod.precoSemNome || prod.preco) + '</b>'
      : 'Com nome personalizado: <b>' + euro(prod.preco) + '</b>';
    if (!semNome.checked) nomeInput.focus();
  };
  semNome.onchange = atualizar;
  atualizar();
  $('nsCancelar').onclick = () => dlg.close();
  $('nsConfirmar').onclick = () => {
    if (semNome.checked) {
      dlg.close();
      adicionarProdutoPronto(prod, variante, qtd, { nome: '', preco: +(prod.precoSemNome || prod.preco), detalhe: 'Sem nome' });
    } else {
      const nome = nomeInput.value.trim();
      if (!nome) { toast('Escreve o nome, ou marca a caixinha «Não quero nome».'); nomeInput.focus(); return; }
      dlg.close();
      adicionarProdutoPronto(prod, variante, qtd, { nome, preco: +prod.preco, detalhe: 'Nome: ' + nome });
    }
  };
  dlg.showModal();
}

async function adicionarAoCarrinho() {
  const m = st.modelo;
  if (m.produto) return adicionarProduto(m);
  if (!st.res) { toast('Gera primeiro o porta-chaves (falta texto ou imagem).'); return null; }
  const o = orcamento();
  if (!o) { toast('Escreve o nome antes de adicionar.'); return null; }
  if (o.aCombinar) { toast('Este modelo não tem preço na tabela: escreve o «Preço manual por unidade» e volta a adicionar.'); return null; }
  const c = coresUsadas();
  const item = {
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    modeloId: m.id, modeloNome: m.nome, nomes: m.semTexto ? [] : nomes(), texto: m.semTexto ? '' : $('texto').value, fonte: m.semFonte ? null : st.fonte,
    params: structuredClone(st.params), nCores: nCores(), slots: st.slots.slice(0, nCores()), partSlots: { ...st.partSlots },
    cores: c.lista.map(x => ({ nome: nomeCurto(x.f.nome), cor: x.f.cor, partes: [...new Set(x.partes.map(t => t.replace(/\s*\(.*?\)/g, '').toLowerCase()))] })),
    acabamento: acabamentoTexto(st.params),
    qtd: o.qtd, linhas: o.linhas.map(l => ({ nome: l.nome, unit: l.unit, detalhe: l.detalhe })),
    medidas: st.res.size.map(v => +v.toFixed(1)), thumb: renderPNG(640, 400, 'branco', 'image/jpeg'),
    imagem: m.entrada === 'imagem' && st.imagem ? { camadas: st.imagem.camadas } : null, criado: new Date().toISOString(),
  };
  if (st.editandoItemId) {
    const idx = carrinho.findIndex(x => x.id === st.editandoItemId);
    if (idx >= 0) { item.id = st.editandoItemId; carrinho[idx] = item; }
    else carrinho.push(item);
    sairModoEdicao();
    if (!guardarCarrinho()) return null;
    desenharCarrinho(); toast(`✅ Alterações guardadas: ${tituloItem(item)}`);
    return item;
  }
  carrinho.push(item);
  if (!guardarCarrinho()) { carrinho.pop(); return null; }
  desenharCarrinho(); toast(`🛒 Adicionado: ${tituloItem(item)} (${carrinho.length} no carrinho)`);
  return item;
}
async function adicionarProduto(m) {
  const P = m.produto; const pers = lerPersonalizacao(m);
  if (P.personalizavel && !P.nomeOpcional && !pers?.nome) { toast('Escreve o nome ou palavra do spinner antes de adicionar.'); $('vNome')?.focus(); return null; }
  if (P.validar) { const erro = P.validar(pers); if (erro) { toast(erro); ($('vNome2') && pers?.nome ? $('vNome2') : $('vNome'))?.focus(); return null; } }
  const o = orcamento();
  if (!o || o.aCombinar) { toast('Este artigo não tem preço na tabela: escreve o «Preço manual por unidade» e volta a adicionar.'); return null; }
  let thumb = '';
  if (P.preview3d && st.res) { try { thumb = renderPNG(640, 400, 'branco', 'image/jpeg', P.vistaPreview || 'iso'); } catch (e) { console.warn('thumb preview', e); } }
  if (!thumb) { try { thumb = await imagemDataURL(P.miniatura); } catch (e) { console.warn('miniatura', e); } }
  const cores = P.coresDe
    ? P.coresDe(pers?.versao).map(c => ({ nome: c.nome, cor: c.cor, partes: c.partes || [] }))
    : P.coresFixas
    ? P.coresFixas.map(c => { const f = fil(c.id); return { nome: nomeCurto(f.nome), cor: f.cor, partes: c.partes || [] }; })
    : (pers ? [fil(pers.cor1), ...(pers.nCores >= 2 ? [fil(pers.cor2)] : [])].map(f => ({ nome: nomeCurto(f.nome), cor: f.cor, partes: P.coresRotulos ? P.coresRotulos.map(r => r.split('·')[1]?.trim() || r) : ['spinner'] })) : []);
  const versaoNome = versaoNomeDe(m, pers?.versao);
  const tituloPers = P.versoes
    ? `${P.titulo} — ${versaoNome}${pers?.nome ? ` com nome «${pers.nome}»` : ' sem nome'}`
    : (P.duasPalavras && pers?.nome ? `${P.titulo} «${pers.nome} / ${pers.nome2}»` : (pers?.nome ? `${P.titulo} «${pers.nome}»` : P.titulo));
  const incluiCurtoPers = P.versoes
    ? [...(pers?.categoriaNome ? [pers.categoriaNome] : []), versaoNome, ...extraTextoDe(m, pers), pers?.nome ? `Nome «${pers.nome}» na base` : 'Sem nome', ...(P.incluiCurto || [])]
    : (P.incluiCurto || P.inclui).slice();
  const item = {
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), produto: true,
    modeloId: m.id, modeloNome: m.nome, titulo: tituloPers, inclui: P.inclui.slice(), incluiCurto: incluiCurtoPers, nomes: pers?.nome ? [pers.nome] : [], texto: pers?.nome || '', fonte: null,
    versao: pers?.versao || '', versaoNome, categoria: pers?.categoria || '', categoriaNome: pers?.categoriaNome || '', variante: pers?.variante || pers?.versao || '', varianteNome: versaoNome, nomePersonalizado: pers?.nome || '', estilo: pers?.estilo || '', divisas: pers?.divisas ?? '', extraTexto: extraTextoDe(m, pers).join(' · '),
    fonteProduto: P.fontePreview || null, emoji: P.emoji || '🖼️', resumoCurto: P.resumoCurto || (m.id === 'litofano' ? 'com base Nelson 3D e vela LED' : ''), credito: P.credito || '',
    params: pers ? { acabamento: pers.acabamento, textura: pers.textura, versao: pers.versao, categoria: pers.categoria || '', variante: pers.variante || pers.versao, nome: pers.nome, nome2: pers.nome2 || '', ...(pers.extra || {}) } : {}, acabamento: pers ? acabamentoTexto(pers) : '', nCores: pers ? pers.nCores : 0, slots: pers ? [pers.cor1, pers.cor2].slice(0, pers.nCores) : [], partSlots: (P.coresFixas || P.coresDe || P.previewPartSlots) ? Object.fromEntries(m.partes.map(d => [d.id, d.slot])) : (pers ? { corpo: 1, cubo: pers.nCores >= 2 ? 2 : 1 } : {}), cores,
    qtd: o.qtd, linhas: o.linhas.map(l => ({ nome: l.nome, unit: l.unit, detalhe: l.detalhe })),
    medidas: (P.medidasPorVersao?.[pers?.versao] || P.medidas || []).slice(), thumb, imagem: null, criado: new Date().toISOString(),
  };
  carrinho.push(item);
  if (!guardarCarrinho()) { carrinho.pop(); return null; }
  desenharCarrinho(); toast(`🛒 Adicionado: ${tituloItem(item)} (${carrinho.length} no carrinho)`);
  return item;
}
function totalCarrinho() {
  // o desconto «leva N, paga menos» é dos porta-chaves: os artigos de preço fixo (litofano) não contam
  let sub = 0, un = 0, unPC = 0, subPC = 0; for (const it of carrinho) { const v = valorItem(it), u = unidadesItem(it); sub += v; un += u; if (!ehProduto(it)) { unPC += u; subPC += v; } }
  const D = st.precos?.cfg?.desconto || {}; let grupos = 0, desconto = 0;
  if (D.ativo && +D.grupo > 1 && +D.valor > 0) { grupos = Math.floor(unPC / +D.grupo); desconto = Math.min(subPC, grupos * +D.valor); }
  return { subtotal: sub, unidades: un, unidadesPC: unPC, grupos, desconto, total: sub - desconto, descontoTexto: `Leva ${D.grupo}, paga menos ${euro(+D.valor || 0)}${unPC !== un ? ' nos porta-chaves' : ''}` };
}
function desenharCarrinho() {
  atualizarLoja();
  const box = $('carLista'); if (!box) return;
  $('carConta').textContent = String(carrinho.length);
  if (!carrinho.length) { box.innerHTML = '<p class="desc">Ainda vazio. Escolhe um modelo ou artigo e carrega em «Adicionar ao carrinho».</p>'; $('carTotal').hidden = true; return; }
  box.innerHTML = carrinho.map((it, i) => `<div class="caritem" data-i="${i}"><img src="${it.thumb}" alt="">
    <div><div class="t">${i + 1}. ${esc(tituloItem(it))}</div><div class="d">${esc(it.modeloNome)}${it.fonte ? ' · ' + esc(it.fonte) : ''}</div><div class="d">${esc(descItem(it))}</div>
      <div class="d">${it.linhas.length > 1 ? it.linhas.length + ' nomes · ' : ''}${euro(it.linhas.reduce((a, l) => a + l.unit, 0) / it.linhas.length)} / un.</div>${notaPar(it) ? '<div class="d prontoPromo">' + esc(notaPar(it)) + '</div>' : ''}</div>
    <div><div class="q"><input type="number" min="1" step="1" value="${it.qtd}" title="Quantidade"><button title="Remover" data-rm="${i}">✖</button></div><div class="v">${euro(valorItem(it))}</div></div></div>`).join('');
  box.querySelectorAll('.caritem').forEach(el => {
    const i = +el.dataset.i;
    el.querySelector('input').onchange = (e) => { carrinho[i].qtd = Math.max(1, Math.floor(+e.target.value || 1)); guardarCarrinho(); desenharCarrinho(); };
    el.querySelector('[data-rm]').onclick = () => { carrinho.splice(i, 1); guardarCarrinho(); desenharCarrinho(); };
  });
  const t = totalCarrinho(); const tb = $('carTotal'); tb.hidden = false;
  tb.innerHTML = `<div class="l"><span>Subtotal (${t.unidades} un.)</span><b>${euro(t.subtotal)}</b></div>` +
    (t.desconto ? `<div class="l"><span>Desconto (${t.descontoTexto}) × ${t.grupos}</span><b>−${euro(t.desconto)}</b></div>` : '') +
    `<div class="l" style="margin-top:4px;border-top:1px solid #ecd3ab;padding-top:4px"><span><b>Total da encomenda</b></span><span class="tot">${euro(t.total)}</span></div>`;
}
function limparCarrinho(perguntar = true) {
  if (perguntar && carrinho.length && !confirm('Esvaziar o carrinho todo?')) return;
  carrinho = []; guardarCarrinho(); desenharCarrinho();
}
function textoCarrinho() {
  const t = totalCarrinho(); const L = ['Olá! 😊 Aqui fica a proposta da tua encomenda:', ''];
  carrinho.forEach((it, i) => {
    if (it.pronto) { L.push(`${i + 1}) 🔑 Porta-chaves pronto — ${tituloItem(it)}`); L.push(`    🔑 ${descItem(it)}`); }
    else if (ehProduto(it)) { L.push(`${i + 1}) ${it.emoji || '🖼️'} ${tituloItem(it)}${it.resumoCurto ? ' — ' + it.resumoCurto : ''}`); if (it.cores?.length) L.push(`    🎨 ${coresTexto(it.cores)}`); L.push(`    ✅ Inclui: ${(it.inclui || []).join('; ')}`); if (it.credito) L.push(`    ${it.credito}`); }
    else { L.push(`${i + 1}) 🔑 ${it.modeloNome} — ${tituloItem(it)}${it.fonte ? ` (letra ${it.fonte})` : ''}`);
    L.push(`    🎨 ${coresTexto(it.cores)}`); }
    L.push(`    📦 ${unidadesItem(it)} × ${euro(it.linhas.reduce((a, l) => a + l.unit, 0) / it.linhas.length)} = ${euro(valorItem(it))}` + (notaPar(it) ? ' (' + notaPar(it) + ')' : ''));
  });
  L.push('');
  if (t.desconto) L.push(`🎁 Desconto (${t.descontoTexto}): −${euro(t.desconto)}`);
  L.push(`💶 Total: ${euro(t.total)} (${t.unidades} ${palavraUn(t.unidades)})`);
  L.push('', 'Feito por encomenda em Aljustrel, impresso em 3D em PLA.', 'Nelson Varela');
  return L.join('\n');
}
async function copiarCarrinho() { if (!carrinho.length) { toast('O carrinho está vazio.'); return ''; } const t = textoCarrinho(); const ok = await copiar(t); toast(ok ? '📋 Texto do carrinho copiado (com o total)' : 'Não consegui copiar.'); if (!ok) prompt('Copia este texto:', t); return t; }
async function partilharCarrinho() {
  if (!carrinho.length) { toast('O carrinho está vazio.'); return 'vazio'; }
  const t = textoCarrinho();
  if (navigator.share) {
    try {
      const doc = pdfCarrinho({ cliente: $('ckCliente').value.trim(), notas: $('ckNotas').value });
      const file = new File([doc.output('blob')], `Proposta_encomenda_${nomeFicheiro($('ckCliente').value) || 'cliente'}.pdf`, { type: 'application/pdf' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ title: soPortaChaves() ? 'Proposta de porta-chaves' : 'Proposta de encomenda', text: t, files: [file] }); return 'ficheiro'; }
      await navigator.share({ title: soPortaChaves() ? 'Proposta de porta-chaves' : 'Proposta de encomenda', text: t }); return 'texto';
    } catch (e) { if (e.name === 'AbortError') return 'cancelado'; console.warn('share', e); }
  }
  await copiarCarrinho(); return 'copiado';
}

function pdfCarrinho({ cliente = '', notas = '' } = {}) {
  const { jsPDF } = window.jspdf; const doc = new jsPDF({ unit: 'mm', format: 'a4' }); const t = totalCarrinho();
  const cab = () => { doc.setFillColor(20, 33, 61); doc.rect(0, 0, 210, 28, 'F'); doc.setTextColor(255, 255, 255); doc.setFontSize(20); doc.setFont(undefined, 'normal'); doc.text(soPortaChaves() ? 'Proposta de encomenda · porta-chaves' : 'Proposta de encomenda', 14, 13);
    doc.setFontSize(11); doc.text('Nelson Varela · Impressão 3D · Aljustrel', 14, 21); doc.setTextColor(20, 20, 20); };
  const rodape = () => { doc.setFontSize(9); doc.setTextColor(110); doc.setFont(undefined, 'normal'); doc.text(`Impresso em PLA. Imagens ilustrativas: as cores reais podem variar ligeiramente. ${new Date().toLocaleDateString('pt-PT')}`, 14, 288); doc.setTextColor(20, 20, 20); };
  cab(); let y = 38;
  const espaco = (h) => { if (y + h > 280) { rodape(); doc.addPage(); cab(); y = 38; } };
  doc.setFontSize(12);
  if (cliente) { doc.setFont(undefined, 'bold'); doc.text('Cliente:', 14, y); doc.setFont(undefined, 'normal'); doc.text(cliente, 36, y); }
  doc.text(`Data: ${new Date().toLocaleDateString('pt-PT')}`, 196, y, { align: 'right' }); y += 8;
  doc.setFontSize(10); doc.setFont(undefined, 'bold'); doc.setTextColor(80);
  doc.text(soPortaChaves() ? 'Porta-chaves' : 'Artigo', 66, y); doc.text('Qtd.', 148, y, { align: 'right' }); doc.text('Preço unit.', 174, y, { align: 'right' }); doc.text('Valor', 196, y, { align: 'right' });
  doc.setTextColor(20, 20, 20); doc.setDrawColor(200); doc.line(14, y + 2, 196, y + 2); y += 6;
  carrinho.forEach((it, i) => {
    espaco(40);
    try { doc.addImage(it.thumb, 'JPEG', 14, y, 48, 30); } catch (e) { }
    let yy = y + 5; doc.setFontSize(12); doc.setFont(undefined, 'bold');
    const tit = doc.splitTextToSize(`${i + 1}. ${tituloItem(it)}`, 76); doc.text(tit[0], 66, yy); yy += 5.5;
    doc.setFontSize(9.5); doc.setFont(undefined, 'normal');
    for (const ln of doc.splitTextToSize(it.modeloNome + (it.fonte ? ` · letra ${it.fonte}` : ''), 76).slice(0, 2)) { doc.text(ln, 66, yy); yy += 4.4; } yy += 0.4;
    if (ehProduto(it)) for (const ln of (it.incluiCurto || it.inclui || []).slice(0, 3)) { doc.text(doc.splitTextToSize('• ' + ln, 76)[0], 66, yy); yy += 4.4; }
    for (const c of it.cores.slice(0, 3)) { const hx = parseInt(String(c.cor).replace('#', ''), 16); doc.setFillColor((hx >> 16) & 255, (hx >> 8) & 255, hx & 255); doc.setDrawColor(120); doc.roundedRect(66, yy - 3.2, 4, 3.6, 0.6, 0.6, 'FD');
      doc.text(doc.splitTextToSize(`${c.nome}${c.partes.length ? ' (' + c.partes.join(', ') + ')' : ''}`, 70)[0], 72, yy); yy += 4.4; }
    if (it.medidas && it.medidas.length) { doc.setTextColor(110); doc.text(`${it.medidas[0]} × ${it.medidas[1]} × ${it.medidas[2]} mm`, 66, yy); doc.setTextColor(20, 20, 20); }
    doc.setFontSize(11); const un = it.linhas.reduce((a, l) => a + l.unit, 0) / it.linhas.length;
    doc.text(String(unidadesItem(it)), 148, y + 5, { align: 'right' }); doc.text(euro(un), 174, y + 5, { align: 'right' });
    doc.setFont(undefined, 'bold'); doc.text(euro(valorItem(it)), 196, y + 5, { align: 'right' }); doc.setFont(undefined, 'normal');
    y = Math.max(y + 33, yy + 3); doc.setDrawColor(230); doc.line(14, y - 1.5, 196, y - 1.5); y += 1.5;
  });
  espaco(34); y += 4; const topo = y; const alt = t.desconto ? 30 : 23;
  doc.setFillColor(255, 248, 234); doc.setDrawColor(252, 163, 17); doc.setLineWidth(0.6); doc.roundedRect(100, topo - 6, 98, alt, 3, 3, 'FD'); doc.setLineWidth(0.2);
  doc.setFontSize(11); doc.text(`Subtotal (${t.unidades} un.)`, 104, y); doc.text(euro(t.subtotal), 194, y, { align: 'right' }); y += 6.5;
  if (t.desconto) { doc.setTextColor(10, 125, 50); const dt = `Desconto: ${t.descontoTexto} (× ${t.grupos})`; let fs = 11; while (fs > 7 && doc.getTextWidth(dt) > 64) doc.setFontSize(--fs); doc.text(dt, 104, y); doc.setFontSize(11); doc.text('- ' + euro(t.desconto), 194, y, { align: 'right' }); doc.setTextColor(20, 20, 20); y += 6.5; }
  doc.setFontSize(16); doc.setFont(undefined, 'bold'); doc.text('TOTAL', 104, y + 3); doc.setTextColor(192, 38, 45); doc.text(euro(t.total), 194, y + 3, { align: 'right' }); doc.setTextColor(20, 20, 20);
  y = topo + alt + 4; doc.setFont(undefined, 'normal'); doc.setFontSize(11);
  if (notas) { const tx = doc.splitTextToSize('Notas: ' + notas, 182); espaco(tx.length * 5 + 2); doc.text(tx, 14, y); y += tx.length * 5; }
  rodape();
  return doc;
}

async function construirItem(it) {
  const m = st.modelos.find(x => x.id === it.modeloId); if (!m) throw new Error('Modelo em falta: ' + it.modeloNome);
  const font = m.semFonte ? (m.produto?.gera3mf ? await carregarFonte(it.fonteProduto || m.produto.fontePreview || 'Lilita One') : null) : await carregarFonte(it.fonte);
  if (m.entrada === 'imagem' && !it.imagem) throw new Error('Falta a imagem do logótipo');
  const lista = m.produto?.gera3mf ? (it.nomes?.length ? it.nomes : ['']) : m.semTexto ? [''] : it.nomes;
  const rs = lista.map(t => runModel({ W, font, imagem: it.imagem }, m, t, it.params));
  const nomesC = Object.fromEntries(it.slots.map((id, i) => [i + 1, fil(id).nome]));
  return { m, rs, nomesC };
}
function b64(u8) { let s = ''; const C = 0x8000; for (let i = 0; i < u8.length; i += C) s += String.fromCharCode.apply(null, u8.subarray(i, i + C)); return btoa(s); }
const carimbo = () => { const d = new Date(), p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}`; };

async function ficheirosEncomenda({ cliente, telefone = '', notas = '', stl = false }) {
  const fich = []; const linhasResumo = []; const t = totalCarrinho();
  for (let i = 0; i < carrinho.length; i++) {
    const it = carrinho[i]; ckEstado(`A gerar ${i + 1}/${carrinho.length}: ${tituloItem(it)}…`);
    await new Promise(r => setTimeout(r, 0));
    if (it.pronto) {
      linhasResumo.push((i + 1) + '. ' + tituloItem(it) + ' — Porta-chaves pronto',
        '   ' + descItem(it),
        '   Quantidade: ' + unidadesItem(it) + ' × ' + euro(it.linhas.reduce((a, l) => a + l.unit, 0) / it.linhas.length) + ' = ' + euro(valorItem(it)) + (notaPar(it) ? ' (' + notaPar(it) + ')' : ''),
        '   Imprimir: ' + unidadesItem(it) + ' un.  [ ] impresso   [ ] entregue', '');
      continue;
    }
    if (ehProduto(it) && !st.modelos.find(x => x.id === it.modeloId)?.produto?.gera3mf) { // 1.2.6: artigo de preço fixo — junta os ficheiros do artigo (STL da base) e as instruções
      const m = st.modelos.find(x => x.id === it.modeloId); const P = m?.produto; const nn = String(i + 1).padStart(2, '0');
      const nomesF = [];
      for (const f of (P?.ficheiros || [])) { const r = await fetch(f.origem); if (!r.ok) throw new Error('Falta o ficheiro ' + f.origem); const nome = `${nn}_${f.nome}`; fich.push({ nome, dados: new Uint8Array(await r.arrayBuffer()) }); nomesF.push(nome); }
      linhasResumo.push(`${i + 1}. ${tituloItem(it)} — ${it.modeloNome}`,
        ...(it.nomes?.length ? [`   Nome/palavra: ${it.nomes.join(', ')}`] : []),
        ...(it.cores?.length ? [`   Cores: ${coresTexto(it.cores)} (${it.nCores} ${it.nCores === 1 ? 'cor' : 'cores'})`] : []),
        `   Quantidade: ${unidadesItem(it)} × ${euro(it.linhas.reduce((a, l) => a + l.unit, 0) / it.linhas.length)} = ${euro(valorItem(it))}${P?.precoPorCores ? '' : ' (preço fixo)'}`,
        ...(P?.resumo || []).map(l => '   ' + l), `   Ficheiro(s): ${nomesF.join(', ') || '—'}`, `   Fazer: ${unidadesItem(it)} un. (${P?.fazerTexto || 'litofano + base + vela'})  ${P?.personalizavel ? '' : '[ ] foto recebida   '}[ ] impresso   [ ] entregue`, '');
      continue;
    }
    const { m, rs, nomesC } = await construirItem(it);
    const itens3 = rs.map(r => ({ nome: `${r.texto || it.versaoNome || 'Logotipo'} - ${m.nome}`, partes: partesParaExportar({ partes: r.partesDef || m.partes }, r, it.partSlots, nomesC), limpeza: limpezaDe(r, m, it.partSlots, nomesC)?.partes }));
    const base = `${String(i + 1).padStart(2, '0')}_${nomeFicheiro(it.nomes.join('_') || it.versao || 'logotipo')}_${m.id}`;
    fich.push({ nome: `${base}.3mf`, dados: await build3MF(window.JSZip, itens3, { titulo: `${cliente} - ${it.nomes.join(', ') || it.versaoNome || 'Logotipo'} - ${m.nome}` }) });
    if (stl) rs.forEach(r => { for (const p of partesParaExportar({ partes: r.partesDef || m.partes }, r, it.partSlots, nomesC)) fich.push({ nome: `STL/${base}_${nomeFicheiro(r.texto || 'logo')}_${nomeFicheiro(p.nome)}.stl`, dados: buildSTL([p.manifold]) }); });
    linhasResumo.push(`${i + 1}. ${tituloItem(it)} — ${it.modeloNome}${it.fonte ? ` — letra ${it.fonte}` : ''}`,
      ...(it.categoriaNome ? [`   Categoria: ${it.categoriaNome} · Variante: ${it.varianteNome || it.versaoNome || it.versao} · Nome na base: ${it.nomePersonalizado ? `«${it.nomePersonalizado}»` : 'sem nome'}`] : it.versao ? [`   Versão: ${it.versaoNome || it.versao} · Nome na base: ${it.nomePersonalizado ? `«${it.nomePersonalizado}»` : 'sem nome'}`] : []),
      `   Cores: ${coresTexto(it.cores)}${(it.acabamento || acabamentoTexto(it.params)) ? ' · Acabamento: ' + (it.acabamento || acabamentoTexto(it.params)) : ''}`, `   Quantidade: ${unidadesItem(it)} × ${euro(it.linhas.reduce((a, l) => a + l.unit, 0) / it.linhas.length)} = ${euro(valorItem(it))}`,
      ...(m.produto?.resumo || []).map(l => '   ' + l),
      `   Medidas: ${it.medidas ? it.medidas.join(' × ') + ' mm' : '—'}   Ficheiro: ${base}.3mf`, `   Imprimir: ${unidadesItem(it)} un.  [ ] impresso   [ ] entregue`, '');
  }
  ckEstado('A gerar o PDF…');
  const doc = pdfCarrinho({ cliente, notas }); const nomePdf = `Proposta_${nomeFicheiro(cliente) || 'cliente'}.pdf`;
  fich.push({ nome: nomePdf, dados: new Uint8Array(doc.output('arraybuffer')) });
  const R = [(soPortaChaves() ? 'ENCOMENDA DE PORTA-CHAVES' : 'ENCOMENDA') + ' — PortaChaves3D v' + st.versao.versao, '='.repeat(50), `Data: ${new Date().toLocaleString('pt-PT')}`, `Cliente: ${cliente}`];
  if (telefone) R.push(`Telemóvel: ${telefone}`);
  if (notas) R.push(`Notas: ${notas}`);
  R.push('', ...linhasResumo, `Subtotal: ${euro(t.subtotal)} (${t.unidades} un.)`);
  if (t.desconto) R.push(`Desconto (${t.descontoTexto} × ${t.grupos}): −${euro(t.desconto)}`);
  R.push(`TOTAL: ${euro(t.total)}`, '', 'Pagamento: [ ] por confirmar   [ ] confirmado (só depois entra em produção)', '',
    'Os 3MF só têm geometria (sem perfis): abre no OrcaSlicer e escolhe a impressora, o filamento e o processo.');
  if (!soPortaChaves()) R.push('O desconto «leva ' + (st.precos?.cfg?.desconto?.grupo ?? 3) + '» só conta os porta-chaves (o litofano tem preço fixo).');
  fich.push({ nome: 'resumo.txt', texto: R.join('\n') + '\n' });
  return { fich, doc, nomePdf, pasta: `${carimbo()}_${nomeFicheiro(cliente) || 'cliente'}`, total: t.total };
}
function ckEstado(t, cls = '') { const e = $('ckEstado'); if (e) { e.textContent = t; e.className = 'desc ' + cls; } }

async function checkout({ cliente, telefone = '', notas = '', stl = false, destino = 'mac', baixarPDF = false } = {}) {
  cliente = String(cliente || '').trim();
  if (!carrinho.length) throw new Error('O carrinho está vazio.');
  if (!cliente) throw new Error('Escreve o nome do cliente.');
  const enc = await ficheirosEncomenda({ cliente, telefone, notas, stl });
  if (baixarPDF) enc.doc.save(enc.nomePdf);
  if (destino === 'zip') {
    const zip = new window.JSZip(); const dir = zip.folder(enc.pasta);
    for (const f of enc.fich) dir.file(f.nome, f.texto != null ? f.texto : f.dados);
    baixar(`Encomenda_${enc.pasta}.zip`, await zip.generateAsync({ type: 'blob' }));
    ckEstado(`✔ ZIP descarregado (${enc.fich.length} ficheiros). Total ${euro(enc.total)}.`, 'ok');
    return { ok: true, zip: true, ficheiros: enc.fich.map(f => f.nome), total: enc.total };
  }
  ckEstado('A gravar no PC…');
  const corpo = JSON.stringify({ pasta: enc.pasta, ficheiros: enc.fich.map(f => f.texto != null ? { nome: f.nome, texto: f.texto } : { nome: f.nome, base64: b64(f.dados) }) });
  let r;
  try { r = await (await fetch('api/encomenda', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: corpo })).json(); }
  catch (e) { r = { ok: false, erro: e.message }; }
  if (!r.ok) { ckEstado(`Não consegui gravar no PC (${r.erro}). Usa «Descarregar ZIP», ou fecha e volta a abrir o PortaChaves3D (servidor antigo).`, 'mau'); return r; }
  ultimaEncomenda = r.pasta;
  ckEstado(`✔ Encomenda gravada em ${r.pasta.replace(/^\/Users\/[^/]+/, '~')} (${r.ficheiros.length} ficheiros). Total ${euro(enc.total)}.`, 'ok');
  $('ckAbrir').hidden = false; $('ckEsvaziar').hidden = false;
  return { ...r, total: enc.total };
}
function abrirCheckout() {
  if (!carrinho.length) { toast('O carrinho está vazio: adiciona primeiro os artigos.'); return; }
  const t = totalCarrinho();
  $('ckResumo').innerHTML = `${carrinho.length} ${carrinho.length === 1 ? 'linha' : 'linhas'} · ${t.unidades} ${palavraUn(t.unidades)} · <b>Total ${euro(t.total)}</b>`;
  if (!$('ckCliente').value && $('pdfCliente').value) $('ckCliente').value = $('pdfCliente').value;
  ckEstado(''); $('ckAbrir').hidden = true; $('ckEsvaziar').hidden = true; $('dlgCheckout').showModal();
}
function ligarCarrinho() {
  desenharCarrinho();
  $('bAddCarrinho').onclick = () => adicionarAoCarrinho().catch(e => toast('Erro: ' + e.message));
  $('bLimparCar').onclick = () => limparCarrinho(true);
  $('bCheckout').onclick = abrirCheckout;
  $('bCopiarCar').onclick = () => copiarCarrinho();
  $('bPartilharCar').onclick = () => partilharCarrinho();
  const correr = (destino) => async () => {
    const bs = ['ckGravar', 'ckZip'].map($); bs.forEach(b => b.disabled = true);
    try { await checkout({ cliente: $('ckCliente').value, telefone: $('ckTelefone').value.trim(), notas: $('ckNotas').value.trim(), stl: $('ckSTL').checked, destino, baixarPDF: $('ckPDFbaixar').checked }); }
    catch (e) { console.error(e); ckEstado('Erro: ' + e.message, 'mau'); }
    finally { bs.forEach(b => b.disabled = false); }
  };
  $('ckGravar').onclick = correr('mac'); $('ckZip').onclick = correr('zip');
  $('ckAbrir').onclick = () => ultimaEncomenda && fetch('api/abrir', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pasta: ultimaEncomenda }) });
  $('ckEsvaziar').onclick = () => { limparCarrinho(false); $('ckCliente').value = ''; $('ckTelefone').value = ''; $('ckNotas').value = ''; $('dlgCheckout').close(); toast('Carrinho esvaziado. Pronto para o próximo cliente.'); };
  $('ckFechar').onclick = () => $('dlgCheckout').close();
}

// ---------- 1.3.0: pedido online (versão cliente) e link de 1 clique ----------
function pedidoAtual(extra = {}) {
  const m = st.modelo; const pers = lerPersonalizacao(m);
  if (pers) return { v: 1, m: m.id, t: pers.nome, f: null, n: pers.nCores, s: [pers.cor1, pers.cor2].slice(0, pers.nCores), p: { versao: pers.versao, categoria: pers.categoria || '', variante: pers.variante || pers.versao, nome: pers.nome, acabamento: pers.acabamento, textura: pers.textura, ...(pers.extra || {}) }, ps: {}, q: Math.max(1, parseInt($('qtd').value) || 1), ...extra };
  return { v: 1, m: m.id, t: m.semTexto ? '' : $('texto').value, f: m.semFonte ? null : st.fonte, n: nCores(), s: st.slots.slice(0, nCores()), p: st.params, ps: st.partSlots, q: Math.max(1, parseInt($('qtd').value) || 1), ...extra };
}
function linkPedido(extra) { return ((st.loja && st.loja.linkPC) || 'http://127.0.0.1:8765/') + '?pedido=' + b64urlEnc(JSON.stringify(pedidoAtual(extra))); }
function resumoPedido() {
  const m = st.modelo, o = orcamento();
  if (m.produto) { const pers = lerPersonalizacao(m); return {
    'Artigo': m.nome, ...(m.produto.categorias ? { 'Categoria': pers?.categoriaNome || '', 'Variante': versaoNomeDe(m, pers?.versao), ...(extraTextoDe(m, pers).length ? { 'Estilo': extraTextoDe(m, pers).join(' · ') } : {}), 'Nome na base': pers?.nome || 'sem nome' } : m.produto.versoes ? { 'Versão': versaoNomeDe(m, pers?.versao), 'Nome na base': pers?.nome || 'sem nome' } : { 'Nome/palavra': pers?.nome || '—' }),
    'Cores': m.produto.coresTextoDe && pers ? m.produto.coresTextoDe(pers.versao) : pers ? [fil(pers.cor1), ...(pers.nCores >= 2 ? [fil(pers.cor2)] : [])].map(f => nomeCurto(f.nome)).join(' + ') : '—',
    'Preço indicativo': o && !o.aCombinar ? `${euro(o.total)} (${o.unidades} un.)` : 'a combinar',
  }; }
  const c = coresUsadas(), s = st.res?.size;
  return {
    'Modelo': m.nome, 'Nome(s) no porta-chaves': m.semTexto ? '—' : (nomes().join(' | ') || '—'), 'Tipo de letra': m.semFonte ? '—' : st.fonte,
    'Cores': c.lista.map(x => `${nomeCurto(x.f.nome)} (${[...new Set(x.partes.map(t => t.replace(/\s*\(.*?\)/g, '').toLowerCase()))].join(', ')})`).join(' + '),
    'Medidas aprox.': s ? `${s[0].toFixed(0)} × ${s[1].toFixed(0)} × ${s[2].toFixed(0)} mm` : '—',
    'Preço indicativo': o && !o.aCombinar ? `${euro(o.total)} (${o.unidades} un.)` : 'a combinar',
  };
}
// ---------- 2.0.0: loja online (carrinho + checkout + Google Apps Script) ----------
const PAGAMENTOS = { mbway: '📱 MB WAY', transferencia: '🏦 Transferência Bancária (IBAN / NIB)' };
const ENTREGAS_PADRAO = [
  { id: 'mao', nome: 'Entrega em mão em Aljustrel (a combinar, ex. Café Aliança ou Bar do Jardim)', portes: 0, ctt: false },
  { id: 'ctt_normal', nome: 'CTT Correio Normal', portes: 2.0, ctt: true },
  { id: 'ctt_registado', nome: 'CTT Correio Registado (c/ rastreio)', portes: 5.0, ctt: true },
];
const entregas = () => (st.loja && Array.isArray(st.loja.entregas) && st.loja.entregas.length) ? st.loja.entregas : ENTREGAS_PADRAO;
const RE_CP = /^\d{4}-\d{3}$/, RE_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const telOK = (t) => { const d = String(t).replace(/\D/g, ''); return d.length >= 9 && d.length <= 15; };
const entregaSel = () => entregas().find(e => e.id === (document.querySelector('input[name=ljEntrega]:checked') || {}).value) || null;
const pagamentoSel = () => (document.querySelector('input[name=ljPag]:checked') || {}).value || '';
function totaisLoja() { const t = totalCarrinho(), e = entregaSel(), portes = e ? +e.portes || 0 : 0; return { ...t, portes, total: Math.round((t.total + portes) * 100) / 100, totalPecas: t.total }; }
function atualizarLoja() {
  if (!CLIENTE) return;
  const n = carrinho.reduce((a, it) => a + unidadesItem(it), 0);
  document.querySelectorAll('.nCar').forEach(e => e.textContent = String(n));
  const fab = $('fabCarrinho'); if (fab) fab.hidden = !n;
  if ($('dlgLoja')?.open) desenharItensLoja();
}
function desenharItensLoja() {
  const box = $('ljItens');
  if (!carrinho.length) { box.innerHTML = '<p class="ljVazio">O teu carrinho está vazio. Configura um porta-chaves e carrega em «➕ Adicionar ao carrinho».</p>'; $('ljTotais').innerHTML = ''; return; }
  box.innerHTML = carrinho.map((it, i) => `<div class="ljItem" data-i="${i}"><img src="${it.thumb || 'img/logo-nelson3d.png'}" alt="">
    <div class="ljInfo"><div class="t">${esc(tituloItem(it))}</div><div class="d">${esc(it.modeloNome)}${it.fonte ? ' · ' + esc(it.fonte) : ''}</div><div class="d">${it.pronto ? '🔑 ' : '🎨 '}${esc(descItem(it))}</div>
      <div class="d">${it.linhas.length > 1 ? it.linhas.length + ' nomes · ' : ''}${euro(it.linhas.reduce((a, l) => a + l.unit, 0) / it.linhas.length)} / un.</div>${notaPar(it) ? '<div class="d prontoPromo">' + esc(notaPar(it)) + '</div>' : ''}</div>
    <div class="ljQ"><div class="qbox"><button type="button" data-a="-" aria-label="Menos">−</button><span>${it.qtd}</span><button type="button" data-a="+" aria-label="Mais">+</button></div>
      <b>${euro(valorItem(it))}</b>
      <div class="ljAcoes">${(!it.pronto && !it.produto) ? '<button type="button" class="ed" data-a="ed" title="Editar">✏️ Editar</button>' : ''}<button type="button" class="rm" data-a="x" title="Remover">🗑 Remover</button></div></div></div>`).join('');
  box.querySelectorAll('.ljItem').forEach(el => el.querySelectorAll('button').forEach(b => b.onclick = () => {
    const i = +el.dataset.i, a = b.dataset.a;
    if (a === 'ed') { editarItemCarrinho(i); return; }
    if (a === 'x') carrinho.splice(i, 1); else carrinho[i].qtd = Math.max(1, carrinho[i].qtd + (a === '+' ? 1 : -1));
    guardarCarrinho(); desenharCarrinho();
  }));
  desenharTotaisLoja();
}
function desenharTotaisLoja() {
  if (!carrinho.length) return;
  const t = totaisLoja(), e = entregaSel();
  $('ljTotais').innerHTML = `<div class="l"><span>Artigos (${t.unidades} un.)</span><b>${euro(t.subtotal)}</b></div>` +
    (t.desconto ? `<div class="l desc2"><span>Desconto (${esc(t.descontoTexto)}) × ${t.grupos}</span><b>−${euro(t.desconto)}</b></div>` : '') +
    `<div class="l"><span>Portes${e ? ' · ' + esc(e.nome) : ' (escolhe a entrega)'}</span><b>${euro(t.portes)}</b></div>` +
    `<div class="l total"><span>Total</span><span class="tot">${euro(t.total)}</span></div>`;
}
function desenharOpcoesLoja() {
  $('ljEntregas').innerHTML = entregas().map(e => `<label class="opcao"><input type="radio" name="ljEntrega" value="${esc(e.id)}"><span class="on">${esc(e.nome)}</span><b>${euro(+e.portes || 0)}</b></label>`).join('');
  $('ljPagamentos').innerHTML = Object.entries(PAGAMENTOS).map(([k, v]) => `<label class="opcao pag"><input type="radio" name="ljPag" value="${k}"><span class="on">${v}</span></label>`).join('');
  document.querySelectorAll('input[name=ljEntrega]').forEach(r => r.onchange = () => { const e = entregaSel(); $('ljMorada').hidden = !(e && e.ctt); marcarOpcoes(); desenharTotaisLoja(); });
  document.querySelectorAll('input[name=ljPag]').forEach(r => r.onchange = marcarOpcoes);
}
function marcarOpcoes() { document.querySelectorAll('#dlgLoja .opcao').forEach(l => l.classList.toggle('sel', l.querySelector('input').checked)); }
function abrirLoja() {
  $('lojaForm').hidden = false; $('ljFeito').hidden = true; $('ljCopiar').hidden = true; ljEstado('');
  desenharItensLoja(); $('dlgLoja').showModal(); $('dlgLoja').scrollTop = 0;
}
function ljEstado(t, cls = '') { const e = $('ljEstado'); e.innerHTML = t; e.className = 'ljEstado ' + cls; }
function dadosFormLoja() {
  const v = (id) => $(id).value.trim(), e = entregaSel();
  return { nome: v('ljNome'), email: v('ljEmail'), tel: v('ljTel'), obs: v('ljObs'), entrega: e, pagamento: pagamentoSel(),
    morada: e && e.ctt ? { destinatario: v('ljDest'), morada: v('ljRua'), codigoPostal: v('ljCP'), localidade: v('ljLocal') } : null };
}
function validarLoja() {
  const d = dadosFormLoja(), erros = [], marcar = (id, ok, msg) => { $(id).classList.toggle('erro', !ok); if (!ok) erros.push([id, msg]); };
  document.querySelectorAll('#lojaForm .erro').forEach(x => x.classList.remove('erro'));
  if (!carrinho.length) erros.push([null, 'O carrinho está vazio.']);
  if (!d.entrega) { $('ljEntregas').classList.add('erro'); erros.push(['ljEntregas', 'Escolhe o tipo de entrega.']); }
  if (d.morada) {
    marcar('ljDest', d.morada.destinatario.length >= 3, 'Nome completo do destinatário.');
    marcar('ljRua', d.morada.morada.length >= 5, 'Morada completa (rua, n.º, andar/porta).');
    marcar('ljCP', RE_CP.test(d.morada.codigoPostal), 'Código postal no formato 0000-000.');
    marcar('ljLocal', d.morada.localidade.length >= 2, 'Localidade.');
  }
  marcar('ljNome', d.nome.length >= 3, 'O teu nome completo.');
  marcar('ljEmail', RE_EMAIL.test(d.email), 'Um email válido (é para lá que enviamos o orçamento).');
  marcar('ljTel', telOK(d.tel), 'Telemóvel / WhatsApp (9 dígitos).');
  if (!d.pagamento) { $('ljPagamentos').classList.add('erro'); erros.push(['ljPagamentos', 'Escolhe a forma de pagamento.']); }
  return { d, erros };
}
function reduzirThumb(src, w = 320, h = 200) {
  return new Promise((res) => { if (!src) return res(''); const im = new Image(); im.onload = () => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); const escI = Math.max(w / im.width, h / im.height); const dw = im.width * escI, dh = im.height * escI; g.drawImage(im, (w - dw) / 2, (h - dh) / 2, dw, dh); res(c.toDataURL('image/jpeg', 0.78)); }; im.onerror = () => res(''); im.src = src; });
}
const pcDoItem = (it) => it.pronto ? ({ m: it.modeloId, v: it.variante || '', q: it.qtd }) : ({ m: it.modeloId, t: it.texto ?? it.nomes.join('\n'), f: it.fonte, n: it.nCores, s: it.slots, p: it.params, ps: it.partSlots, q: it.qtd });
async function payloadLoja(d) {
  const t = totaisLoja(); const itens = [];
  for (const it of carrinho) itens.push({ modeloId: it.modeloId, modeloNome: it.modeloNome, nomes: it.nomes, fonte: it.fonte, cores: it.cores, qtd: it.qtd, unidades: unidadesItem(it),
    versao: it.versao || '', versaoNome: it.versaoNome || '', categoria: it.categoria || '', categoriaNome: it.categoriaNome || '', variante: it.variante || it.versao || '', varianteNome: it.varianteNome || it.versaoNome || '', nomePersonalizado: it.nomePersonalizado || '', estilo: it.estilo || it.params?.estilo || '', divisas: it.divisas ?? it.params?.divisas ?? '', extraTexto: it.extraTexto || '', detalhe: it.linhas.map(l => l.detalhe).join('; '), precoUnit: Math.round(it.linhas.reduce((a, l) => a + l.unit, 0) / it.linhas.length * 100) / 100, subtotal: Math.round(valorItem(it) * 100) / 100, medidas: it.medidas, acabamento: it.acabamento || acabamentoTexto(it.params), pc: pcDoItem(it), thumb: await reduzirThumb(it.thumb) });
  return { v: 2, origem: 'portachaves-online', versao: st.versao.versao, enviadoEm: new Date().toISOString(),
    cliente: { nome: d.nome, email: d.email, telemovel: d.tel },
    entrega: { id: d.entrega.id, nome: d.entrega.nome, portes: +d.entrega.portes || 0, ctt: !!d.entrega.ctt, morada: d.morada },
    pagamento: d.pagamento, obs: d.obs, itens,
    totais: { subtotal: Math.round(t.subtotal * 100) / 100, desconto: Math.round(t.desconto * 100) / 100, descontoTexto: t.desconto ? t.descontoTexto : '', portes: t.portes, total: t.total, unidades: t.unidades },
    mel: $('ljMel').value };
}
function textoEncomendaLoja() {
  const d = dadosFormLoja(), t = totaisLoja(), L = ['Encomenda Nelson 3D', ''];
  carrinho.forEach((it, i) => L.push(`${i + 1}) ${it.modeloNome} — ${tituloItem(it)}${it.fonte ? ' (letra ' + it.fonte + ')' : ''}`, ...(it.extraTexto ? [`   Estilo: ${it.extraTexto}`] : []), `   Cores: ${coresTexto(it.cores)}${(it.acabamento || acabamentoTexto(it.params)) ? ' · Acabamento: ' + (it.acabamento || acabamentoTexto(it.params)) : ''}`, `   ${unidadesItem(it)} un. = ${euro(valorItem(it))}` + (notaPar(it) ? ' (' + notaPar(it) + ')' : '')));
  L.push('', `Porta-chaves: ${euro(t.subtotal)}`); if (t.desconto) L.push(`Desconto: −${euro(t.desconto)}`);
  L.push(`Entrega: ${d.entrega ? d.entrega.nome : '—'} (${euro(t.portes)})`, `TOTAL: ${euro(t.total)}`, '');
  if (d.morada) L.push('Morada de envio:', d.morada.destinatario, d.morada.morada, `${d.morada.codigoPostal} ${d.morada.localidade}`, '');
  L.push(`Nome: ${d.nome}`, `Email: ${d.email}`, `Telemóvel: ${d.tel}`, `Pagamento: ${PAGAMENTOS[d.pagamento] || '—'}`); if (d.obs) L.push(`Observações: ${d.obs}`);
  return L.join('\n');
}
async function enviarLoja(ev) {
  ev?.preventDefault();
  const { d, erros } = validarLoja();
  if (erros.length) { ljEstado('⚠️ Falta completar:<ul>' + erros.map(e => `<li>${esc(e[1])}</li>`).join('') + '</ul>', 'mau'); const p = erros.find(e => e[0]); if (p) $(p[0]).scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
  if ($('ljMel').value) return; // armadilha para robôs
  const url = st.loja && st.loja.appsScriptUrl;
  if (!url) { ljEstado('O envio automático de encomendas ainda não está ativo. Carrega em «📋 Copiar resumo da encomenda» e envia-nos por mensagem na página de Facebook da Nelson 3D.', 'mau'); $('ljCopiar').hidden = false; return; }
  const b = $('ljEnviar'); b.disabled = true; ljEstado('⏳ A enviar a tua encomenda…');
  try {
    if (!navigator.onLine) throw new Error('sem internet');
    const payload = await payloadLoja(d); window.PC3D.ultimoPayload = payload;
    const resp = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(payload), redirect: 'follow' });
    const j = await resp.json().catch(() => ({}));
    if (!resp.ok || !j.ok) throw new Error(j.erro || ('erro ' + resp.status));
    mostrarFeito(j, d);
  } catch (e) {
    console.warn('Encomenda não enviada:', e.message);
    ljEstado('Não foi possível enviar a encomenda agora (verifica a ligação à internet e tenta de novo). Se continuar a falhar, copia o resumo e envia-nos por mensagem na página de Facebook da Nelson 3D.', 'mau');
    $('ljCopiar').hidden = false;
  } finally { b.disabled = false; }
}
function mostrarFeito(j, d) {
  const link = 'acompanhar.html?id=' + encodeURIComponent(j.id) + (j.chave ? '&k=' + encodeURIComponent(j.chave) : '');
  try { localStorage.setItem('pc3d.ultimaEncomenda', JSON.stringify({ id: j.id, k: j.chave || '', em: new Date().toISOString() })); } catch (e) { }
  $('ljFeitoId').textContent = '#' + j.id; $('ljFeitoTotal').textContent = euro(+j.total || totaisLoja().total);
  $('ljFeitoPag').textContent = PAGAMENTOS[d.pagamento] || d.pagamento; $('ljFeitoEmail').textContent = d.email;
  $('ljAcompanhar').href = link;
  $('lojaForm').hidden = true; $('ljFeito').hidden = false; $('dlgLoja').scrollTop = 0;
  carrinho = []; guardarCarrinho(); desenharCarrinho();
}
function ligarProntosLocal() {
  document.querySelectorAll('.navBtn[data-area]').forEach(b => b.onclick = () => irParaArea(b.dataset.area));
  document.querySelectorAll('[data-ir]').forEach(b => b.onclick = () => irParaArea(b.dataset.ir));
  desenharProntos();
  irParaArea('personalizaveis');
}
function irParaArea(area) {
  const alvo = (CLIENTE ? ['inicio', 'personalizaveis', 'prontos'] : ['personalizaveis', 'prontos']).includes(area) ? area : (CLIENTE ? 'inicio' : 'personalizaveis');
  st.areaAtual = alvo;
  document.body.dataset.area = alvo;
  const mapa = { inicio: $('secInicio'), personalizaveis: $('secPersonalizaveis'), prontos: $('secProntos') };
  for (const [k, el] of Object.entries(mapa)) if (el) el.hidden = (k !== alvo);
  document.querySelectorAll('.navBtn[data-area]').forEach(b => b.classList.toggle('ativo', b.dataset.area === alvo));
  if ($('barraMobile')) $('barraMobile').hidden = (alvo !== 'personalizaveis');
  window.scrollTo({ top: 0, behavior: 'instant' });
  if (alvo === 'personalizaveis') {
    // 4.3.3: entrar nos Personalizáveis refaz SEMPRE o enquadramento com o
    // layout assente — mesmo que a geração tenha terminado com a secção
    // escondida. Se a peça ainda não existir, fica pendente para o mostrar().
    agendarEnquadramento('iso');
  }
}

function desenharProntos() {
  const grid = $('prontosGrid'); if (!grid) return;
  const lista = st.produtosProntos || [];
  if (!lista.length) {
    grid.innerHTML = '<p class="desc">Em breve teremos porta-chaves prontos disponíveis.</p>';
    return;
  }
  const waBase = 'https://wa.me/351960045962?text=';
  grid.innerHTML = lista.map((prod, idx) => {
    const ativo = !!(prod.disponivel && typeof prod.preco === 'number' && prod.preco > 0);
    const vars = variantesPronto(prod);
    const foto = prod.foto || (vars[0] && vars[0].foto) || '';
    const fotoHtml = foto
      ? `<img src="${esc(foto)}" alt="${esc(prod.nome)}" class="prontoImg">`
      : `<div class="prontoPlaceholder"><span>🔑</span><small>Foto em breve</small></div>`;
    const nota = prod.nota ? `<p class="prontoNota">${esc(prod.nota)}</p>` : '';
    const desc = prod.descricao ? `<p class="prontoDesc">${esc(prod.descricao)}</p>` : '';
    const opcoes = vars.length
      ? `<label class="prontoLbl">${prod.varianteTipo === 'cor' ? 'Cor' : 'Versão'} <select class="prontoVar" required>
           <option value="">${prod.varianteTipo === 'cor' ? 'Escolhe a cor' : 'Escolhe a versão'}</option>
           ${vars.map(v => `<option value="${esc(v.nome)}" data-foto="${esc(v.foto)}">${esc(v.nome)}</option>`).join('')}
         </select></label>`
      : '';
    const bodyHtml = ativo
      ? `<div class="prontoPreco">${euro(prod.preco)}${(typeof prod.precoPar === 'number' && prod.precoPar > 0) ? '<small class="prontoPar">2 unidades por ' + euro(prod.precoPar) + '</small>' : ''}</div>
         ${desc}${nota}${opcoes}
         <div class="prontoCompra">
           <input type="number" class="prontoQtd num" min="1" step="1" value="1" aria-label="Quantidade">
           <button type="button" class="btnOuro prontoAdd" data-idx="${idx}">➕ Adicionar ao carrinho</button>
         </div>`
      : `${desc}
         <div class="prontoBreve">${esc(prod.estadoTexto || 'Sob consulta')}</div>
         <a class="btnTeal prontoWa" href="${waBase + encodeURIComponent('Olá Nelson, vi o site da Nelson 3D e queria saber o preço de ' + prod.nome + '.')}" target="_blank" rel="noopener noreferrer">Pedir informação por WhatsApp</a>`;
    return `<article class="prontoCard ${ativo ? 'ativo' : 'breve'}" data-id="${esc(prod.id)}">${fotoHtml}<div class="prontoBody"><h3>${esc(prod.nome)}</h3>${bodyHtml}</div></article>`;
  }).join('');
  grid.querySelectorAll('.prontoVar').forEach(sel => {
    sel.onchange = () => {
      const card = sel.closest('.prontoCard');
      const img = card && card.querySelector('.prontoImg');
      const opt = sel.selectedOptions[0];
      const foto = opt && opt.dataset.foto;
      if (img && foto) img.src = foto;
    };
  });
  grid.querySelectorAll('.prontoAdd').forEach(btn => {
    btn.onclick = () => {
      const card = btn.closest('.prontoCard');
      const prod = lista[+btn.dataset.idx];
      const sel = card.querySelector('.prontoVar');
      const variante = sel ? sel.value : '';
      if (sel && !variante) { toast(prod.varianteTipo === 'cor' ? 'Escolhe a cor antes de adicionar ao carrinho.' : 'Escolhe a versão antes de adicionar ao carrinho.'); sel.focus(); return; }
      const qtd = Math.max(1, parseInt(card.querySelector('.prontoQtd')?.value) || 1);
      if (prod.personalizavelNome) pedirNomeSuporte(prod, variante, qtd);
      else adicionarProdutoPronto(prod, variante, qtd);
    };
  });
}
function ligarCliente() {
  document.title = (st.loja && st.loja.titulo) || 'Nelson 3D — Porta-chaves personalizados · Aljustrel';
  const addClick = () => adicionarAoCarrinho().then(it => { if (it) atualizarLoja(); }).catch(e => toast('Erro: ' + e.message));
  $('bAddLoja').onclick = addClick;
  if ($('mobAdd')) $('mobAdd').onclick = addClick;
  ['bVerCarrinho', 'bCarHeader', 'fabCarrinho'].forEach(id => $(id) && ($(id).onclick = abrirLoja));
  document.querySelectorAll('.navBtn[data-area]').forEach(b => b.onclick = () => irParaArea(b.dataset.area));
  document.querySelectorAll('[data-ir]').forEach(b => b.onclick = () => irParaArea(b.dataset.ir));
  if ($('logoNav')) $('logoNav').onclick = (e) => { e.preventDefault(); irParaArea('inicio'); };
  desenharProntos();
  irParaArea(location.hash === '#personalizaveis' ? 'personalizaveis' : location.hash === '#prontos' ? 'prontos' : 'inicio');
  $('ljFechar').onclick = () => $('dlgLoja').close(); $('ljFechar2').onclick = () => $('dlgLoja').close(); $('ljContinuar').onclick = () => $('dlgLoja').close();
  $('lojaForm').onsubmit = enviarLoja;
  $('ljCopiar').onclick = async () => toast(await copiar(textoEncomendaLoja()) ? '📋 Resumo copiado — cola-o na mensagem' : 'Não consegui copiar. Seleciona e copia à mão.');
  $('ljCP').addEventListener('input', (e) => { const d = e.target.value.replace(/\D/g, '').slice(0, 7); e.target.value = d.length > 4 ? d.slice(0, 4) + '-' + d.slice(4) : d; });
  // nome do cliente e do destinatário: um copia o outro enquanto o outro não for escrito à mão
  const sync = (de, para) => $(de).addEventListener('input', () => { $(de).dataset.mexido = '1'; if (!$(para).dataset.mexido) $(para).value = $(de).value; });
  sync('ljNome', 'ljDest'); sync('ljDest', 'ljNome');
  desenharOpcoesLoja();
  $('qtd').addEventListener('input', atualizarPreco);
  atualizarLoja();
}

// ---------- 2.0.0: encomenda com vários porta-chaves no PC («?pedido=» v2) ----------
// itens «pronto_*» (porta-chaves prontos) não têm modelo 3D — entram no carrinho a partir de produtos-prontos.json
const prodProntoDe = (m) => (st.produtosProntos || []).find(p => 'pronto_' + p.id === m) || null;
// no PC (não-CLIENTE) o catálogo de prontos não é carregado no arranque: carrega-o quando uma encomenda o pede
async function carregarProntos() {
  if ((st.produtosProntos || []).length) return st.produtosProntos;
  try { const pp = await json('config/produtos-prontos.json'); st.produtosProntos = Array.isArray(pp.produtos) ? pp.produtos : []; } catch (e) { console.warn('produtos-prontos.json indisponível:', e.message); st.produtosProntos = []; }
  return st.produtosProntos;
}
async function adicionarItemPedido(P, i) {
  const it = P && P.itens && P.itens[i]; if (!it) return null;
  if (/^pronto_/.test(String(it.m || ''))) {
    await carregarProntos();
    const prod = prodProntoDe(it.m);
    if (!prod) { toast('⚠️ Produto pronto ' + it.m + ' não existe em produtos-prontos.json.'); return null; }
    return adicionarProdutoPronto(prod, it.v || '', it.q);
  }
  if (await carregarItemPedido(i)) return adicionarAoCarrinho();
  return null;
}
async function carregarItemPedido(i) {
  const P = PEDIDO, it = P.itens[i];
  if (it && /^pronto_/.test(String(it.m || ''))) { const pr = prodProntoDe(it.m); toast(pr ? '🎁 ' + pr.nome + ' (×' + (parseInt(it.q) || 1) + ') é um porta-chaves pronto — não precisa de 3MF.' : '⚠️ Produto pronto desconhecido: ' + it.m); return false; } if (!it || !st.modelos.some(m => m.id === it.m)) { toast('⚠️ Este item usa um modelo que não existe nesta versão.'); return false; }
  const padrao = ['silk-dourado', 'preto', 'branco', 'vermelho-cereja', 'verde-relva', 'amarelo', 'chocolate', 'silk-prateado'], s = Array.isArray(it.s) ? it.s : [];
  st.slots = [...s, ...padrao.slice(s.length)]; $('nCores').value = String(Math.min(st.maxCores, +it.n || 1));
  await escolherModelo(it.m, { _pedido: true, paramsPorModelo: { [it.m]: it.p || {} }, partSlotsPorModelo: { [it.m]: it.ps || {} }, textos: { [it.m]: it.t || '' }, fontes: { [it.m]: it.f || '' } });
  $('qtd').value = String(Math.max(1, parseInt(it.q) || 1)); atualizarPreco();
  document.querySelectorAll('.barraEnc .pill').forEach((p, j) => p.classList.toggle('sel', j === i));
  st.itemPedido = i; return true;
}
function barraEncomenda(P) {
  const tot = P.itens.reduce((a, it) => a + Math.max(1, parseInt(it.q) || 1) * Math.max(1, String(it.t || '').split('\n').filter(x => x.trim()).length || 1), 0);
  const d = document.createElement('div'); d.className = 'barraEnc';
  d.innerHTML = `<img src="img/logo-nelson3d.png" alt=""><div class="be"><div class="bt"></div><div class="pills"></div></div><div class="ba"><button class="leve" data-a="tudo" title="Põe todas as peças no carrinho para fazer o Checkout (3MF de cada uma)">🛒 Pôr tudo no carrinho</button><button class="leve" data-a="x" title="Fechar">✕</button></div>`;
  d.querySelector('.bt').textContent = `📩 Encomenda ${P.id ? '#' + P.id : ''} · ${P.c || P.cliente || 'cliente'} (${tot} ${tot === 1 ? 'peça' : 'peças'})`;
  const pills = d.querySelector('.pills');
  P.itens.forEach((it, i) => { const b = document.createElement('button'); b.className = 'pill'; const nm = String(it.t || '').split('\n').map(x => x.trim()).filter(Boolean).join(', ') || prodProntoDe(it.m)?.nome || st.modelos.find(m => m.id === it.m)?.nome || it.m;
    b.textContent = `${i + 1}. ${nm} (×${Math.max(1, parseInt(it.q) || 1)})`; b.title = st.modelos.find(m => m.id === it.m)?.nome || it.m; b.onclick = () => carregarItemPedido(i); pills.appendChild(b); });
  d.querySelector('[data-a=x]').onclick = () => { d.remove(); document.body.classList.remove('comBarraEnc'); };
  const msg = document.createElement('div'); msg.className = 'beMsg'; msg.hidden = true; d.appendChild(msg);
  botaoPasta(P, d.querySelector('.ba'), msg);
  d.querySelector('[data-a=tudo]').onclick = async (ev) => { const b = ev.target; b.disabled = true;
    try { for (let i = 0; i < P.itens.length; i++) await adicionarItemPedido(P, i);
      if (P.c || P.cliente) $('ckCliente').value = P.c || P.cliente; toast(`🛒 ${P.itens.length} itens no carrinho — carrega em «✅ Checkout» para gravar os 3MF.`); }
    finally { b.disabled = false; } };
  document.body.appendChild(d); document.body.classList.add('comBarraEnc');
}

// API para testes automáticos
window.PC3D = { irParaArea, vista, agendarEnquadramento, get enquadramentoPendente() { return enquadramentoPendente; }, get ultimaVista() { return ultimaVista; }, get grupo() { return grupo; }, setProdutosProntos: (arr) => { st.produtosProntos = Array.isArray(arr) ? arr : []; desenharProntos(); }, editarItemCarrinho, get controls() { return controls; }, get camera() { return camera; }, get grupoLimp() { return grupoLimp; }, st, CLIENTE, criarPastaEncomenda, pdfEncomendaMarca, estadoEncomendaOnline, PEDIDO, carregarItemPedido, totaisLoja, textoEncomendaLoja, validarLoja, abrirLoja, pedidoAtual, linkPedido, b64urlEnc, b64urlDec, resumoPedido, exportarPDFProduto, mostrarProduto, get W() { return W; }, setPose: (a) => { st.pose = a; animar(); }, setParam: (k, v) => { st.params[k] = v; }, gerar, escolherModelo, renderPNG, exportar3MF, exportarPDF, recolorir, orcamento, textoProposta, copiarProposta, partilharProposta, atualizarPreco, gravarPrecos: () => gravarPrecos(st.precos.cfg), lerTabelaPrecos, desenharTabelaPrecos, desenharCores, setSlots: (a) => { st.slots = a; desenharCores(); recolorir(); }, setTexto: (t) => { $('texto').value = t; }, setFonte: (f) => { st.fonte = f; $('fonte').value = f; }, setNCores: (n) => { $('nCores').value = String(n); corPorOmissao(); }, setPartSlot: (p, s) => { st.partSlots[p] = s; recolorir(); }, adicionarAoCarrinho, get carrinho() { return carrinho; }, totalCarrinho, textoCarrinho, pdfCarrinho, checkout, limparCarrinho, desenharCarrinho, pronto: false };
init().then(() => { window.PC3D.pronto = true; }).catch(e => { console.error(e); setEstado('Erro ao iniciar: ' + e.message, 'mau'); });

// ---------- 2.1.0: 1 clique «Criar pasta da encomenda» (Documentos\Encomendas Nelson 3D\<ID>_<Cliente>) ----------
const PASTA_ENC = 'Documentos\\Encomendas Nelson 3D';
function nomePastaSeguro(t) { return String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9._ -]+/g, '').trim().replace(/\s+/g, '_').replace(/_+/g, '_').replace(/^[._-]+|[._-]+$/g, '').slice(0, 60); }
async function lojaLocal() { if (!st.loja) { try { st.loja = await json('config/loja.json'); } catch (e) { st.loja = {}; } } return st.loja; }
async function estadoEncomendaOnline(id) {
  const loja = await lojaLocal();
  if (!id || !loja.appsScriptUrl) return null;
  try {
    const ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), 8000);
    const r = await fetch(loja.appsScriptUrl + '?action=status&id=' + encodeURIComponent(id), { redirect: 'follow', signal: ctl.signal });
    clearTimeout(tm); const j = await r.json(); return j && j.ok ? j : null;
  } catch (e) { console.warn('Estado da encomenda indisponível:', e.message); return null; }
}
const fmtDataHora = (d) => { try { return new Date(d).toLocaleString('pt-PT', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }); } catch (e) { return String(d || ''); } };
function aspetoEstado(est) {
  const e = String(est && est.estado || '');
  if (!est) return { txt: 'Estado não confirmado — verifica o pagamento antes de imprimir', fundo: [252, 233, 211], cor: [59, 40, 24] };
  if (e === 'Aguarda pagamento') return { txt: 'AGUARDA PAGAMENTO — não imprimir ainda', fundo: [255, 236, 179], cor: [122, 77, 0] };
  if (e === 'Pago · Em impressão') return { txt: 'PAGO — Em impressão', fundo: [30, 142, 78], cor: [255, 255, 255] };
  if (e === 'Pronto para entrega') return { txt: 'PAGO — Pronto para entrega', fundo: [30, 142, 78], cor: [255, 255, 255] };
  if (e === 'Enviado') return { txt: 'PAGO — Enviado', fundo: [24, 101, 108], cor: [255, 255, 255] };
  if (e === 'Entregue') return { txt: 'PAGO — Entregue', fundo: [24, 101, 108], cor: [255, 255, 255] };
  if (e === 'Cancelada') return { txt: 'CANCELADA', fundo: [192, 38, 45], cor: [255, 255, 255] };
  return { txt: e, fundo: [252, 233, 211], cor: [59, 40, 24] };
}
async function pdfEncomendaMarca({ id, cliente, est, ficheiros }) {
  const { jsPDF } = window.jspdf; const doc = new jsPDF({ unit: 'mm', format: 'a4' }); const t = totalCarrinho();
  const TEAL = [24, 101, 108], OURO = [214, 162, 88], CREME = [252, 233, 211], CAST = [59, 40, 24], COBRE = [224, 96, 38];
  let logo = ''; try { logo = await imagemDataURL('img/logo-nelson3d.png'); } catch (e) { }
  const cab = () => {
    doc.setFillColor(...TEAL); doc.rect(0, 0, 210, 32, 'F'); doc.setFillColor(...OURO); doc.rect(0, 32, 210, 1.6, 'F');
    if (logo) { doc.setFillColor(...CREME); doc.circle(24, 16, 12.5, 'F'); try { doc.addImage(logo, 'PNG', 12, 4, 24, 24); } catch (e) { } }
    doc.setTextColor(...CREME); doc.setFont('helvetica', 'bold'); doc.setFontSize(21); doc.text('NELSON 3D', 42, 15);
    doc.setTextColor(...OURO); doc.setFont('helvetica', 'normal'); doc.setFontSize(10.5); doc.text('Porta-chaves personalizados · Aljustrel · Portugal', 42, 22);
    doc.setTextColor(...CREME); doc.setFont('helvetica', 'bold'); doc.setFontSize(15); doc.text(id ? `Encomenda #${id}` : 'Encomenda', 196, 15, { align: 'right' });
    doc.setFont('helvetica', 'normal'); doc.setFontSize(10); doc.text('Ficha da encomenda', 196, 22, { align: 'right' });
    doc.setTextColor(...CAST);
  };
  const rodape = () => { doc.setDrawColor(...OURO); doc.setLineWidth(0.5); doc.line(14, 284, 196, 284); doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(110, 95, 80);
    doc.text(`Nelson 3D · Peças impressas em 3D, feitas à medida · Aljustrel · Portugal · gerado em ${new Date().toLocaleString('pt-PT')}`, 105, 289, { align: 'center' }); doc.setTextColor(...CAST); };
  cab(); let y = 42;
  const espaco = (h) => { if (y + h > 280) { rodape(); doc.addPage(); cab(); y = 42; } };
  // estado em destaque
  const ap = aspetoEstado(est);
  doc.setFillColor(...ap.fundo); doc.roundedRect(14, y, 182, 12, 3, 3, 'F');
  doc.setTextColor(...ap.cor); doc.setFont('helvetica', 'bold'); doc.setFontSize(13); doc.text(ap.txt, 105, y + 7.8, { align: 'center' });
  doc.setTextColor(...CAST); y += 17;
  if (est && est.atualizado) { doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(110, 95, 80); doc.text(`Estado consultado no sistema de encomendas · última atualização ${fmtDataHora(est.atualizado)}`, 105, y - 2, { align: 'center' }); doc.setTextColor(...CAST); y += 2; }
  // dados
  const linhas = [['Cliente', cliente || '—']];
  if (est && est.data) linhas.push(['Data da encomenda', fmtDataHora(est.data)]);
  linhas.push(['Pasta criada em', new Date().toLocaleString('pt-PT')]);
  if (est && est.entrega) linhas.push(['Entrega', est.entrega + (est.localidade ? ' · ' + est.localidade : '') + (est.portes != null ? ` (${euro(+est.portes)})` : '')]);
  if (est && est.pagamento) linhas.push(['Pagamento', est.pagamento]);
  if (est && est.codigoCTT) linhas.push(['Código CTT', est.codigoCTT]);
  doc.setFillColor(255, 248, 238); doc.setDrawColor(...OURO); doc.setLineWidth(0.4); doc.roundedRect(14, y, 182, linhas.length * 6 + 4, 2.5, 2.5, 'FD'); y += 6.5;
  for (const [k, v] of linhas) { doc.setFont('helvetica', 'bold'); doc.setFontSize(10.5); doc.text(k + ':', 18, y); doc.setFont('helvetica', 'normal'); doc.text(String(v), 58, y); y += 6; }
  y += 6;
  // tabela
  const cabTab = () => { doc.setFillColor(...TEAL); doc.rect(14, y, 182, 7, 'F'); doc.setTextColor(255, 255, 255); doc.setFont('helvetica', 'bold'); doc.setFontSize(9.5);
    doc.text('Porta-chaves', 62, y + 4.8); doc.text('Qtd.', 150, y + 4.8, { align: 'right' }); doc.text('Preço unit.', 174, y + 4.8, { align: 'right' }); doc.text('Valor', 194, y + 4.8, { align: 'right' });
    doc.setTextColor(...CAST); y += 10; };
  cabTab();
  carrinho.forEach((it, i) => {
    if (y + 36 > 280) { rodape(); doc.addPage(); cab(); y = 42; cabTab(); }
    try { doc.addImage(it.thumb, 'JPEG', 14, y, 44, 27.5); } catch (e) { }
    let yy = y + 4.5; doc.setFontSize(11.5); doc.setFont('helvetica', 'bold');
    doc.text(doc.splitTextToSize(`${i + 1}. ${tituloItem(it)}`, 80)[0], 62, yy); yy += 5;
    doc.setFontSize(9); doc.setFont('helvetica', 'normal');
    for (const ln of doc.splitTextToSize(it.modeloNome + (it.fonte ? ` · letra ${it.fonte}` : ''), 80).slice(0, 2)) { doc.text(ln, 62, yy); yy += 4; }
    for (const c of (it.cores || []).slice(0, 4)) { const hx = parseInt(String(c.cor).replace('#', ''), 16) || 0; doc.setFillColor((hx >> 16) & 255, (hx >> 8) & 255, hx & 255); doc.setDrawColor(120); doc.roundedRect(62, yy - 3, 4, 3.4, 0.6, 0.6, 'FD');
      doc.text(doc.splitTextToSize(`${c.nome}${c.partes && c.partes.length ? ' (' + c.partes.join(', ') + ')' : ''}`, 74)[0], 68, yy); yy += 4; }
    doc.setTextColor(110, 95, 80); doc.setFontSize(8.5);
    if (it.pronto) { const nt = [descItem(it), notaPar(it)].filter(Boolean).join(' · '); if (nt) { doc.text(nt, 62, yy); yy += 3.8; } }
    if (it.medidas && it.medidas.length) { doc.text(`${it.medidas[0]} × ${it.medidas[1]} × ${it.medidas[2]} mm`, 62, yy); yy += 3.8; }
    if (ficheiros[i]) { doc.text(`Ficheiro: ${ficheiros[i]}`, 62, yy); yy += 3.8; }
    doc.setTextColor(...CAST);
    doc.setFontSize(10.5); const un = it.linhas.reduce((a, l) => a + l.unit, 0) / it.linhas.length;
    doc.text(String(unidadesItem(it)), 150, y + 4.5, { align: 'right' }); doc.text(euro(un), 174, y + 4.5, { align: 'right' });
    doc.setFont('helvetica', 'bold'); doc.text(euro(valorItem(it)), 194, y + 4.5, { align: 'right' }); doc.setFont('helvetica', 'normal');
    y = Math.max(y + 31, yy + 2); doc.setDrawColor(230, 215, 190); doc.line(14, y - 1.5, 196, y - 1.5); y += 2;
  });
  espaco(36); y += 3; const topo = y; const portes = est && est.portes != null ? +est.portes : null; const alt = 22 + (t.desconto ? 6.5 : 0) + (portes != null ? 6.5 : 0);
  doc.setFillColor(255, 248, 238); doc.setDrawColor(...OURO); doc.setLineWidth(0.6); doc.roundedRect(100, topo - 5, 96, alt, 3, 3, 'FD'); doc.setLineWidth(0.2);
  doc.setFontSize(10.5); doc.text(`Subtotal (${t.unidades} un.)`, 104, y); doc.text(euro(t.subtotal), 192, y, { align: 'right' }); y += 6.5;
  if (t.desconto) { doc.setTextColor(30, 142, 78); doc.text(`Desconto (${t.descontoTexto}) × ${t.grupos}`, 104, y); doc.text('- ' + euro(t.desconto), 192, y, { align: 'right' }); doc.setTextColor(...CAST); y += 6.5; }
  if (portes != null) { doc.text('Portes' + (est.entrega ? ' · ' + est.entrega : ''), 104, y, { maxWidth: 62 }); doc.text(euro(portes), 192, y, { align: 'right' }); y += 6.5; }
  const totalFinal = portes != null && est.total != null ? +est.total : t.total + (portes || 0);
  doc.setDrawColor(...OURO); doc.line(104, y - 4, 192, y - 4);
  doc.setFontSize(15); doc.setFont('helvetica', 'bold'); doc.text('TOTAL', 104, y + 2); doc.setTextColor(...COBRE); doc.text(euro(totalFinal), 192, y + 2, { align: 'right' }); doc.setTextColor(...CAST);
  doc.setFont('helvetica', 'normal');
  rodape();
  return { doc, totalFinal };
}
async function criarPastaEncomenda(P, msg) {
  const dizer = (t, cls) => { if (msg) { msg.textContent = t; msg.className = 'beMsg ' + (cls || ''); msg.hidden = false; } };
  const id = P.id ? String(P.id).toUpperCase() : '';
  const cliente = String(P.c || P.cliente || '').trim();
  const ehMulti = P.v === 2 && Array.isArray(P.itens);
  const antes = carrinho, antesItem = st.itemPedido;
  try {
    dizer('⏳ A preparar as peças da encomenda…');
    carrinho = [];
    if (ehMulti) {
      for (let i = 0; i < P.itens.length; i++) await adicionarItemPedido(P, i);
    } else {
      if (!st.res) throw new Error('o porta-chaves deste pedido não está gerado');
      await adicionarAoCarrinho();
    }
    if (!carrinho.length) throw new Error('não consegui preparar nenhuma peça (verifica os preços na tabela)');
    dizer('⏳ A consultar o estado da encomenda…');
    const est = await estadoEncomendaOnline(id);
    dizer('⏳ A gerar os 3MF e o PDF…');
    const enc = await ficheirosEncomenda({ cliente: cliente || id || 'cliente', stl: false });
    const fich3 = enc.fich.filter(f => /\.(3mf|stl)$/i.test(f.nome) || f.nome.startsWith('STL/'));
    const nomes3t = fich3.map(f => f.nome); let k3 = 0;
    const nomes3 = carrinho.map(it => (it.pronto || (ehProduto(it) && !st.modelos.find(x => x.id === it.modeloId)?.produto?.gera3mf)) ? '' : (nomes3t[k3++] || ''));
    const { doc, totalFinal } = await pdfEncomendaMarca({ id, cliente, est, ficheiros: nomes3 });
    const cli = nomePastaSeguro(cliente) || 'cliente';
    const pasta = id ? `${nomePastaSeguro(id)}_${cli}` : `${carimbo()}_${cli}`;
    const nomePdf = `Encomenda_${id ? nomePastaSeguro(id) + '_' : ''}${cli}.pdf`;
    const t = totalCarrinho(); const ap = aspetoEstado(est);
    const R = [`ENCOMENDA ${id ? '#' + id : ''} — Nelson 3D · PortaChaves3D v${st.versao.versao}`.replace('  ', ' '), '='.repeat(56),
      `Cliente: ${cliente || '—'}`, est && est.data ? `Data da encomenda: ${fmtDataHora(est.data)}` : '', `Pasta criada em: ${new Date().toLocaleString('pt-PT')}`,
      `Estado: ${est ? est.estado : 'não confirmado (não consegui consultar o sistema de encomendas)'}${est && est.atualizado ? ' (atualizado em ' + fmtDataHora(est.atualizado) + ')' : ''}`,
      est && est.codigoCTT ? `Código CTT: ${est.codigoCTT}` : '', '',
      ...carrinho.map((it, i) => it.pronto ? `${i + 1}. ${tituloItem(it)} — Porta-chaves pronto (já feito, sem 3MF)\n   ${descItem(it)}\n   Quantidade: ${unidadesItem(it)} × ${euro(it.linhas[0].unit)} = ${euro(valorItem(it))}${notaPar(it) ? ' (' + notaPar(it) + ')' : ''}\n   Separar: ${unidadesItem(it)} un.  [ ] separado   [ ] entregue\n` : ehProduto(it) ? `${i + 1}. ${tituloItem(it)} — ${it.modeloNome}\n${it.categoriaNome ? '   Categoria: ' + it.categoriaNome + ' · Variante: ' + (it.varianteNome || it.versaoNome || it.versao) + ' · Nome na base: ' + (it.nomePersonalizado ? '«' + it.nomePersonalizado + '»' : 'sem nome') + '\n' : it.versao ? '   Versão: ' + (it.versaoNome || it.versao) + ' · Nome na base: ' + (it.nomePersonalizado ? '«' + it.nomePersonalizado + '»' : 'sem nome') + '\n' : (it.nomes?.length ? '   Nome/palavra: ' + it.nomes.join(', ') + '\n' : '')}${it.cores?.length ? '   Cores: ' + coresTexto(it.cores) + '\n' : ''}   Quantidade: ${unidadesItem(it)} × ${euro(it.linhas.reduce((a, l) => a + l.unit, 0) / it.linhas.length)} = ${euro(valorItem(it))}\n   Imprimir: ${unidadesItem(it)} un.  [ ] impresso   [ ] entregue\n` : `${i + 1}. ${tituloItem(it)} — ${it.modeloNome}${it.fonte ? ' — letra ' + it.fonte : ''}\n   Cores: ${coresTexto(it.cores)}\n   Quantidade: ${unidadesItem(it)} × ${euro(it.linhas.reduce((a, l) => a + l.unit, 0) / it.linhas.length)} = ${euro(valorItem(it))}\n   Medidas: ${it.medidas && it.medidas.length ? it.medidas.join(' × ') + ' mm' : '—'}\n   Ficheiro: ${nomes3[i] || '—'}\n   Imprimir: ${unidadesItem(it)} un.  [ ] impresso   [ ] entregue\n`),
      `Subtotal: ${euro(t.subtotal)} (${t.unidades} un.)`];
    if (t.desconto) R.push(`Desconto (${t.descontoTexto} × ${t.grupos}): −${euro(t.desconto)}`);
    if (est && est.portes != null) R.push(`Portes (${est.entrega}): ${euro(+est.portes)}`);
    R.push(`TOTAL: ${euro(totalFinal)}`, '', `Pagamento: ${ap.txt}`, '', 'Os 3MF só têm geometria (sem perfis): abre no OrcaSlicer e escolhe a impressora, o filamento e o processo.');
    const ficheiros = [...fich3, { nome: nomePdf, dados: new Uint8Array(doc.output('arraybuffer')) }, { nome: 'RESUMO.txt', texto: R.filter(x => x !== '').join('\n').replace(/\n{3,}/g, '\n\n') + '\n' }];
    dizer('⏳ A gravar a pasta…');
    const corpo = JSON.stringify({ pasta, atualizar: !!id, ficheiros: ficheiros.map(f => f.texto != null ? { nome: f.nome, texto: f.texto } : { nome: f.nome, base64: b64(f.dados) }) });
    let r; try { r = await (await fetch('api/encomenda', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: corpo })).json(); } catch (e) { r = { ok: false, erro: e.message }; }
    if (!r.ok) throw new Error('não consegui gravar (' + (r.erro || '?') + '). Fecha e volta a abrir o PortaChaves3D.');
    const nomePasta = String(r.pasta).split(/[\\/]/).pop();
    dizer(`✅ Pasta guardada em ${PASTA_ENC}\\${nomePasta} (${r.ficheiros.length} ficheiros)${r.atualizada ? ' — atualizada' : ''}${est ? ' · ' + ap.txt : ' · estado não confirmado'}`, 'ok');
    if (msg) { const b = document.createElement('button'); b.className = 'leve'; b.textContent = '📂 Abrir pasta'; b.onclick = () => fetch('api/abrir', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pasta: r.pasta }) }); msg.appendChild(document.createTextNode(' ')); msg.appendChild(b); }
    return { ...r, total: totalFinal, estado: est };
  } catch (e) {
    console.error(e); dizer('⚠️ Não consegui criar a pasta: ' + e.message, 'mau'); return { ok: false, erro: e.message };
  } finally {
    carrinho = antes; guardarCarrinho(); desenharCarrinho();
    if (ehMulti && antesItem != null) { try { await carregarItemPedido(antesItem); } catch (e) { } }
  }
}
function botaoPasta(P, barra, msg) {
  const b = document.createElement('button'); b.className = 'leve btnPasta';
  b.textContent = `📦 Criar pasta ${P.id ? '#' + P.id : 'da encomenda'} (3MF + PDF)`;
  b.title = `Grava os 3MF de todas as peças, o PDF da encomenda e o RESUMO.txt em ${PASTA_ENC}`;
  b.onclick = async () => { b.disabled = true; try { await criarPastaEncomenda(P, msg); } finally { b.disabled = false; } };
  barra.appendChild(b); return b;
}

// link antigo de 1 peça: barra com o mesmo botão de 1 clique
function barraPedidoSimples(P) {
  document.querySelectorAll('.bannerPedido').forEach(b => b.remove());
  const d = document.createElement('div'); d.className = 'barraEnc';
  d.innerHTML = `<img src="img/logo-nelson3d.png" alt=""><div class="be"><div class="bt"></div></div><div class="ba"><button class="leve" data-a="x" title="Fechar">✕</button></div><div class="beMsg" hidden></div>`;
  d.querySelector('.bt').textContent = `📩 Pedido${P.id ? ' #' + P.id : ''}${P.c ? ' de ' + P.c : ''} carregado! Confirma e exporta o 3MF.`;
  d.querySelector('[data-a=x]').onclick = () => { d.remove(); document.body.classList.remove('comBarraEnc'); };
  botaoPasta(P, d.querySelector('.ba'), d.querySelector('.beMsg'));
  document.body.appendChild(d); document.body.classList.add('comBarraEnc');
}

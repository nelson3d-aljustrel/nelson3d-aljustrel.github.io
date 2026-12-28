// Preços automáticos da proposta. A tabela edita-se no painel «Preços» e grava em config/precos.json.
export const euro = (v) => (Math.round(v * 100) / 100).toLocaleString('pt-PT', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';
export const numero = (s) => { if (s == null) return NaN; const t = String(s).replace(/[€\s]/g, '').replace(',', '.'); return t === '' ? NaN : +t; };
const LSP = 'pc3d.precosPendentes';

async function lerJSON(u) { const r = await fetch(u + '?t=' + Date.now()); if (!r.ok) throw new Error(r.status); return r.json(); }

export async function carregarPrecos() {
  const padrao = await lerJSON('config/precos_padrao.json');
  let cfg = null, origem = 'padrao';
  try { cfg = await lerJSON('config/precos.json'); origem = 'ficheiro'; } catch (e) { /* ainda não gravado */ }
  const pend = localStorage.getItem(LSP);
  if (pend) { try { cfg = JSON.parse(pend); origem = 'pendente'; } catch (e) { localStorage.removeItem(LSP); } }
  return { cfg: completar(cfg || structuredClone(padrao), padrao), padrao, origem };
}

// garante que todos os campos existem (ficheiros antigos ou editados à mão)
export function completar(cfg, padrao) {
  const c = structuredClone(cfg || {});
  c.modelos = c.modelos || {};
  for (const [k, v] of Object.entries(padrao.modelos)) c.modelos[k] = { ...v, ...(c.modelos[k] || {}) };
  for (const k of ['extraCores34', 'extraCores58', 'extraTextura', 'extraPino', 'versao']) if (c[k] == null) c[k] = padrao[k];
  c.letras = { ...padrao.letras, ...(c.letras || {}) }; c.desconto = { ...padrao.desconto, ...(c.desconto || {}) };
  return c;
}

export async function gravarPrecos(cfg) {
  const corpo = JSON.stringify(cfg, null, 2);
  try {
    const r = await fetch('api/precos', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: corpo });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    localStorage.removeItem(LSP); return { ok: true };
  } catch (e) { localStorage.setItem(LSP, corpo); return { ok: false, erro: e.message }; }
}

// itens: [{ nome, letras }], cores: n.º de cores diferentes usadas
// produto = artigo de preço fixo (1.2.6, ex.: litofano): sem extra de cores/letras e fora do desconto «leva N» dos porta-chaves
export function calcular(cfg, { modeloId, modeloNome, itens, cores, qtd, precoManual, produto = false, precoPorCores = false, textura = null, precoPorNome = false, comNome = false, versaoNome = '', nomePersonalizado = '' }) {
  const md = cfg.modelos[modeloId] || { nome: modeloNome, manual: true };
  const manualNum = numero(precoManual);
  const usaManual = !isNaN(manualNum) && manualNum >= 0;
  const q = Math.max(1, Math.floor(+qtd || 1));
  const linhas = [];
  if (md.manual && !usaManual) return { aCombinar: true, linhas: [], qtd: q, unidades: itens.length * q, motivo: `${md.nome || modeloNome}: preço por combinar (escreve o preço manual)` };
  let extraCor = 0; if (produto) extraCor = 0; else if (cores >= 5) extraCor = +cfg.extraCores58 || 0; else if (cores >= 3) extraCor = +cfg.extraCores34 || 0;
  for (const it of itens) {
    let base, detalhe = [];
    if (usaManual) { base = manualNum; detalhe.push('preço manual'); }
    else {
      if (produto) {
        if (precoPorNome) { // 4.3.13 Marco N2: sem nome / com nome, itemizado (versão + nome)
          const sem = +(md.semNome ?? md.umaCor) || 0, com = +(md.comNome ?? md.duasCores) || 0;
          base = comNome ? com : sem;
          if (versaoNome) detalhe.push(`versão ${versaoNome}`);
          detalhe.push(comNome ? `+${euro(com - sem)} (nome «${nomePersonalizado}» na base)` : 'sem nome');
        } else { base = precoPorCores && cores >= 2 ? +md.duasCores : +md.umaCor; detalhe.push(precoPorCores ? (cores >= 2 ? '2 cores' : '1 cor') : 'preço fixo'); }
        if (textura) { const exT = md.extraTextura != null ? +md.extraTextura : (+cfg.extraTextura || 0); if (exT) { base += exT; detalhe.push(`+${euro(exT)} (textura ${textura})`); } else detalhe.push(`textura ${textura}`); }
        linhas.push({ nome: it.nome, letras: 0, unit: base, qtd: q, subtotal: base * q, detalhe: detalhe.join(', ') }); continue; }
      base = cores >= 2 ? +md.duasCores : +md.umaCor; detalhe.push(cores >= 2 ? `${cores} cores` : '1 cor');
      if (extraCor) { base += extraCor; detalhe.push(`+${euro(extraCor)} (${cores} cores)`); }
      if (textura) { const exT = +cfg.extraTextura || 0; if (exT) { base += exT; detalhe.push(`+${euro(exT)} (textura ${textura})`); } else detalhe.push(`textura ${textura}`); }
      const L = cfg.letras; const lim = +L.limite || 0;
      if (lim > 0 && it.letras > lim && +L.valor) {
        const ex = L.modo === 'porLetra' ? (it.letras - lim) * +L.valor : +L.valor;
        base += ex; detalhe.push(it.pinos ? `nome comprido +${euro(ex)}` : `+${euro(ex)} (${it.letras} letras, mais de ${lim})`);
      }
      // Nome pin: +extraPino por pino atrás (nº automático pela largura, vem no item)
      if (it.pinos) { const exP = (+cfg.extraPino || 0) * it.pinos; base += exP; detalhe.push(`${it.pinos} pino${it.pinos > 1 ? 's' : ''} +${euro(exP)}`); }
    }
    linhas.push({ nome: it.nome, letras: it.letras, unit: base, qtd: q, subtotal: base * q, detalhe: detalhe.join(', ') });
  }
  const unidades = itens.length * q;
  const subtotal = linhas.reduce((a, l) => a + l.subtotal, 0);
  const D = cfg.desconto; let desconto = 0, grupos = 0;
  if (!produto && D.ativo && +D.grupo > 1 && +D.valor > 0) { grupos = Math.floor(unidades / +D.grupo); desconto = Math.min(subtotal, grupos * +D.valor); }
  return { aCombinar: false, linhas, qtd: q, unidades, subtotal, desconto, grupos, total: subtotal - desconto, descontoTexto: `Leva ${D.grupo}, paga menos ${euro(+D.valor)}` };
}

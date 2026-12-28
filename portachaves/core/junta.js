// v3.1.0 — Junta REDONDA (como o porta-chaves NELSON dourado de referência) + argola em arco na 1.ª letra + chanfro no topo.
// Partilhado por giratorio.js, elos.js e articulado.js.
//  • Elo redondo: cada letra deita para a seguinte um ELO fechado (anel de cantos redondos, em pé, deitado na mesa).
//    A letra seguinte tem uma CAVIDADE central (ranhura aberta por baixo, com teto) e um PINO grosso que atravessa
//    a cavidade de parede a parede (preso nas duas paredes da letra). O elo abraça o pino: não sai nunca.
//  • Folga 0,50 mm em toda a volta (XY e Z). Tudo assenta na mesa ou é ponte curta (≤ 4 mm): SEM suportes.
//  • Elo, pino e argola ficam TODOS abaixo da troca de cor (zCor): 1 única troca de cor.
//  • Argola em arco: laço redondo, sempre do mesmo tamanho, a sair do lado da 1.ª letra, com furo de 4,0 × 3,6 mm
//    e um rebaixo na letra para a argola metálica entrar a direito e rodar à vontade.
//  • Topo das letras chanfrado 0,48 mm a 45° (3 camadas de 0,16) — base 100 % plana em Z = 0.
import { fontScaleNome, NOME, camadaZ, charPolys, csFromPolys, normalizarMaiusculas, hasGlyph, pontesParaSoltos, afinarParaBico, roundedRect } from './geom.js';

export const JUNTA = { furoH: 3.8, furoW: 4.4, espElo: 3.0, paredeFim: 2.2, paredeLado: 2.0, teto: 1.3, agarre: 40,
  argola: { furoW: 4.0, furoH: 3.6, esp: 3.0, parede: 2.4, rebaixo: 1.2 }, chanfro: 0.48 };

export const paramsRedondo = (extra = []) => [
  { id: 'altura', nome: 'Altura das letras (fixa, igual para qualquer nome)', unidade: 'mm', min: 8, max: 22, passo: 0.1, valor: NOME.altura },
  { id: 'espessura', nome: 'Espessura', unidade: 'mm', min: 8, max: 14, passo: 0.02, valor: 11.12 }, // 10 + 1,12 da capa branca 1,76 (decisão Nelson 2026-12-28),
  { id: 'camadas', nome: 'Alinhar alturas às camadas (1.ª 0,2 mm + 0,16 mm)', tipo: 'bool', valor: true },
  { id: 'bico', nome: 'Ajustar letras ao bico 0.4 (traços ≥ 1,2 mm, furos ≥ 1 mm)', tipo: 'bool', valor: true },
  ...extra,
  { id: 'folga', nome: 'Folga das juntas (XY e Z)', unidade: 'mm', min: 0.45, max: 0.8, passo: 0.05, valor: 0.6 },
  { id: 'chanfro', nome: 'Chanfrar as arestas de cima das letras (0,48 mm a 45°)', tipo: 'bool', valor: false },
  { id: 'argola', nome: 'Argola em arco na 1.ª letra', tipo: 'bool', valor: true },
  { id: 'modoCor', nome: 'Cor das letras', tipo: 'escolha', opcoes: [['inteira', 'Letra inteira numa cor'], ['topo', 'Só o topo (letras sobre base escura)']], valor: 'topo' },
  { id: 'topoAlt', nome: 'Altura da cor de cima (modo topo)', unidade: 'mm', min: 0.64, max: 6, passo: 0.16, valor: 1.76 },
];

// letra com o topo chanfrado em degraus de camada (0,16 mm para dentro por camada de 0,16 = 45°)
export function letraChanfrada(W, cs, T, c = JUNTA.chanfro) {
  const n = Math.round(c / 0.16); if (n < 1) return cs.extrude(T);
  const parts = [cs.extrude(T - n * 0.16)];
  for (let k = 1; k <= n; k++) { const o = cs.offset(-0.16 * k, 'Round', 2, 24); if (o.isEmpty() || o.area() < 0.2) break;
    parts.push(o.extrude(0.16 + 1e-3).translate([0, 0, T - (n - k + 1) * 0.16])); }
  return W.Manifold.union(parts);
}
// perfil (u,z) → sólido com espessura t em v (centrado em v)
const perfilV = (W, cs, t, v = 0) => cs.extrude(t).rotate([90, 0, 0]).translate([0, t / 2 + v, 0]);
const caixa = (W, x0, x1, y0, y1, z0, z1) => W.Manifold.cube([x1 - x0, y1 - y0, z1 - z0]).translate([x0, y0, z0]);
const estadio = (W, cx, cz, w, h) => roundedRect(W, cx - w / 2, cz - h / 2, cx + w / 2, cz + h / 2, Math.min(w, h) / 2 - 1e-3);

// Junta entre a letra A (acaba em u = a) e a letra B (começa em u = b), na faixa v = vc. Frame local: u = ao longo do nome.
export function juntaRedonda(W, a, b, vc, zR, clr, opts = {}) {
  const eloTopExtra = opts.eloTopExtra || 0, zElo = zR + eloTopExtra;
  const J = JUNTA, t = J.espElo;
  const zc = zR / 2, up = b + J.furoW / 2 + 0.3;                    // centro do pino (dentro da letra B)
  const uEnd = up + J.furoW / 2 + J.paredeFim;                       // ponta do elo
  const slotEnd = uEnd + clr, roof = Math.min(camadaZ(zElo + clr + J.teto), opts.roofMax ?? Infinity);
  const furo = estadio(W, up, zc, J.furoW, J.furoH);
  const pinoCS = furo.offset(-clr, 'Round', 2, 32);
  // FIX CARLA 2026-12-28 (staging, não publicado): elo verdadeiramente REDONDO.
  // Perfil lateral (u,z) em estádio: ponta semicircular de raio zR/2 (antes: retângulo com cantos r2.4/r1.0,
  // carris direitos quadrados que prendiam nos cantos da cavidade ao articular em Y).
  const eloCS = (u0) => { const rP = zElo / 2;
    let s = W.CrossSection.square([uEnd - rP - u0, zElo]).translate([u0, 0])
      .add(W.CrossSection.circle(rP, 64).translate([uEnd - rP, zElo / 2]));
    return s.subtract(furo); };
  const elo = (u0) => { let m = perfilV(W, eloCS(u0), t, vc);
    // planta em estádio (raio = t/2) em vez de cantos r1.2
    const planta = roundedRect(W, u0 - 5, vc - t / 2, uEnd, vc + t / 2, t / 2 - 1e-3).extrude(zElo + 1).translate([0, 0, -0.5]);
    m = m.intersect(planta);
    // carril de cima abaulado na espessura (secção v,z: retângulo + semicírculo r=t/2 no topo);
    // fundo fica plano e com a largura toda para agarrar à mesa na 1.ª camada
    const seccaoCS = W.CrossSection.square([zElo - t / 2, t]).translate([0, vc - t / 2])
      .add(W.CrossSection.circle(t / 2, 48).translate([zElo - t / 2, vc]));
    const seccao = seccaoCS.extrude(uEnd - u0 + 10).rotate([0, 90, 0]).translate([u0 - 5, 0, zElo]);
    return m.intersect(seccao); };
  const yi = t / 2 + clr, yo = yi + J.paredeLado;
  const bloco = roundedRect(W, b, vc - yo, slotEnd + 1.6, vc + yo, 1.2).extrude(roof);
  const ranhura = caixa(W, b - 3, slotEnd, vc - yi, vc + yi, -1, zElo + clr);
  const pino = perfilV(W, pinoCS, 2 * (yi + J.paredeLado - 0.3), vc);
  return { elo, bloco, ranhura, pino, up, uEnd, slotEnd, prof: slotEnd + 1.6 - b, info: { pinoW: J.furoW - 2 * clr, pinoH: J.furoH - 2 * clr, zR, zElo, roof } };
}

export function argolaArco(W, uF, vc, zR, eloTopExtra = 0) { const zElo = zR + eloTopExtra;
  const A = JUNTA.argola, t = A.esp, zc = zR / 2;
  const u1 = uF, u0 = uF - A.furoW - A.parede;
  let s = W.CrossSection.square([u1 + 3 - u0, zElo]).translate([u0, 0]);
  const rT = 2.6, rB = 1.0;
  s = s.subtract(W.CrossSection.square([rT, rT]).translate([u0, zElo - rT])).add(W.CrossSection.circle(rT, 48).translate([u0 + rT, zElo - rT]).intersect(W.CrossSection.square([rT, rT]).translate([u0, zElo - rT])));
  s = s.subtract(W.CrossSection.square([rB, rB]).translate([u0, 0])).add(W.CrossSection.circle(rB, 32).translate([u0 + rB, rB]).intersect(W.CrossSection.square([rB, rB]).translate([u0, 0])));
  const furo = estadio(W, uF - A.furoW / 2 + 0.6, zc, A.furoW + 1.2, A.furoH);
  let m = perfilV(W, s.subtract(furo), t, vc);
  m = m.intersect(roundedRect(W, u0, vc - t / 2, u1 + 3, vc + t / 2, 1.2).extrude(zElo + 1).translate([0, 0, -0.5]));
  const rebaixo = perfilV(W, estadio(W, uF + A.rebaixo / 2 - 0.6, zc, A.rebaixo + 1.2, A.furoH), t + 6, vc);
  return { argola: m, rebaixo, furo: [A.furoW, A.furoH], seccao: [t, A.parede, (zR - A.furoH) / 2] };
}

export function construirRedondo(ctx, textoBruto, p, { layout = 'linha', maxChars = 14, gapPadrao = 1.0 } = {}) {
  const W = ctx.W, font = ctx.font; const avisos = []; const ajB = { engr: 0, furos: 0 };
  const coluna = layout === 'coluna';
  const { texto, alterado } = normalizarMaiusculas(textoBruto, coluna ? /[A-Z0-9Ç]/ : undefined);
  if (alterado) avisos.push('Acentos e símbolos foram removidos (só A–Z, 0–9, Ç' + (coluna ? '' : ' e espaço') + ').');
  let chars = [...texto];
  if (chars.filter(c => c !== ' ').length > maxChars) { avisos.push('Máximo ' + maxChars + ' letras: o resto foi cortado.'); let n = 0; chars = chars.filter(c => c === ' ' || ++n <= maxChars); }
  if (chars.filter(c => c !== ' ').length < 1) throw new Error('Escreve pelo menos 1 letra.');
  const Zc = (z) => p.camadas !== false ? camadaZ(z) : z;
  const H = p.altura, T = Zc(p.espessura), clr = p.folga, gap = p.espaco ?? gapPadrao;
  const zCor = p.modoCor === 'topo' ? Zc(T - Math.min(p.topoAlt, T - 1)) : undefined;
  // FIX CARLA: com capa branca fina (topoAlt pequeno) o elo NÃO cresce — mantém a altura de antes (T-2.88)
  const zR = Math.min(zCor ?? Zc(T * 0.695), Zc(T - p.topoAlt - 2.24)); // ancorado à troca de cor: braço fica (8,20 com capa 1,76)
  const sc = fontScaleNome(font, chars.join(''), H);
  const G = [];
  for (const ch of chars) {
    if (ch === ' ') { G.push({ ch, cs: null }); continue; }
    if (!hasGlyph(font, ch)) { avisos.push('A fonte não tem a letra «' + ch + '».'); continue; }
    let cs = csFromPolys(W, charPolys(font, ch, sc)); if (cs && p.bico !== false) { const a = afinarParaBico(W, cs); cs = a.cs; ajB.engr = Math.max(ajB.engr, a.engr); ajB.furos += a.furos; }
    if (!cs) continue;
    if (coluna) { const b0 = cs.bounds(); cs = cs.translate([-(b0.min[0] + b0.max[0]) / 2, 0]).rotate(90); }
    G.push({ ch, cs });
  }
  if (!G.some(g => g.cs)) throw new Error('Sem letras válidas para esta fonte.');
  const jOpts = { eloTopExtra: p.eloTopExtra || 0, roofMax: zCor ?? Infinity };
  const J0 = juntaRedonda(W, 0, gap, 0, zR, clr, jOpts); const prof = J0.prof;
  const minSlab = prof + 2.4;
  const pcs = []; let x = 0;
  for (const g of G) {
    if (!g.cs) { const w = Math.max(minSlab, H * 0.3); pcs.push({ ch: ' ', x0: x, x1: x + w, cs: null }); x += w + gap; continue; }
    const b = g.cs.bounds(); let w = b.max[0] - b.min[0]; const extra = Math.max(0, minSlab - w);
    const cs = g.cs.translate([x - b.min[0] + extra / 2, 0]); w = Math.max(w, minSlab);
    pcs.push({ ch: g.ch, x0: x, x1: x + w, cs }); x += w + gap;
  }
  const n = pcs.length;
  let vmin = Infinity, vmax = -Infinity; for (const c of pcs) if (c.cs) { const b = c.cs.bounds(); vmin = Math.min(vmin, b.min[1]); vmax = Math.max(vmax, b.max[1]); }
  const yo = JUNTA.espElo / 2 + clr + JUNTA.paredeLado;
  let vc = (vmin + vmax) / 2, melhor = Infinity;
  for (let v = vmin + yo + 0.3; v <= vmax - yo - 0.3 + 1e-6; v += 0.25) {
    let fora = Math.abs(v - (vmin + vmax) / 2) * 0.5;
    pcs.forEach((c, i) => { if (!c.cs) return;
      if (i > 0) fora += W.CrossSection.square([prof, 2 * yo]).translate([c.x0, v - yo]).subtract(c.cs).area();
      if (i < n - 1) fora += W.CrossSection.square([2.5, JUNTA.espElo]).translate([c.x1 - 2.5, v - JUNTA.espElo / 2]).subtract(c.cs).area(); });
    if (fora < melhor) { melhor = fora; vc = v; }
  }
  const pieces = []; let agarreMin = Infinity;
  const J = []; for (let i = 0; i + 1 < n; i++) J.push(juntaRedonda(W, pcs[i].x1, pcs[i + 1].x0, vc, zR, clr, jOpts));
  let argInfo = null;
  for (let i = 0; i < n; i++) {
    const c = pcs[i];
    let letra = c.cs ? (p.chanfro !== false ? letraChanfrada(W, c.cs, T) : c.cs.extrude(T)) : null;
    const eixoL = [];
    if (!letra) eixoL.push(caixa(W, c.x0, c.x1, vc - yo, vc + yo, 0, J0.info.roof));
    if (i > 0) eixoL.push(J[i - 1].bloco);
    const corpo = W.Manifold.union([letra, ...eixoL].filter(Boolean));
    if (i < n - 1) {
      const lim = i > 0 ? J[i - 1].slotEnd + 0.01 : c.x0 + 0.5; let u0 = Math.max(lim, c.x1 - 2.5);
      let e = J[i].elo(u0);
      while (u0 > lim && e.intersect(corpo).volume() < JUNTA.agarre) { u0 = Math.max(lim, u0 - 0.5); e = J[i].elo(u0); }
      agarreMin = Math.min(agarreMin, e.intersect(corpo).volume());
      eixoL.push(e);
    }
    let eixo = eixoL.length ? W.Manifold.union(eixoL) : null;
    let argola = null, rebaixo = null;
    if (i === 0 && p.argola !== false) {
      let uF = c.x0; if (c.cs) { const k = c.cs.intersect(W.CrossSection.square([1e3, JUNTA.argola.esp]).translate([-500, vc - JUNTA.argola.esp / 2])); if (!k.isEmpty() && k.area() > 0.5) uF = k.bounds().min[0]; }
      const A = argolaArco(W, uF, vc, zR, p.eloTopExtra || 0); argola = A.argola; rebaixo = A.rebaixo; argInfo = A;
    }
    if (i > 0) { const cut = J[i - 1].ranhura; if (letra) letra = letra.subtract(cut); eixo = eixo.subtract(cut).add(J[i - 1].pino); }
    if (rebaixo) { if (letra) letra = letra.subtract(rebaixo); if (eixo) eixo = eixo.subtract(rebaixo); }
    if (letra && eixo) eixo = eixo.subtract(letra);
    if (argola) argola = argola.subtract(W.Manifold.union([letra, eixo].filter(Boolean)));
    if (letra) { const sol = W.Manifold.union([letra, eixo, argola].filter(Boolean));
      let ponte = pontesParaSoltos(W, sol, vc, 0, T, c.x0, c.x1);
      if (ponte) { if (i > 0) ponte = ponte.subtract(J[i - 1].ranhura); letra = letra.add(ponte); if (eixo) eixo = eixo.subtract(ponte); avisos.push('Letra «' + c.ch + '»: uma parte solta foi ligada.'); } }
    let letras = letra, letrasBase = null;
    if (letras && zCor != null) { const cima = W.Manifold.cube([1e4, 1e4, T + 1]).translate([-5e3, -5e3, zCor]); letrasBase = letras.subtract(cima); letras = letras.intersect(cima); }
    pieces.push({ nome: c.ch === ' ' ? '(espaço)' : c.ch, partes: { letras, letrasBase, eixo, argola }, junta: i > 0 ? { pivo: [J[i - 1].up, vc, zR / 2], eixo: [0, 1, 0] } : null });
  }
  if (coluna) for (const pc of pieces) { for (const k in pc.partes) if (pc.partes[k]) pc.partes[k] = pc.partes[k].rotate([0, 0, -90]);
    if (pc.junta) { const [u, v, z] = pc.junta.pivo; pc.junta.pivo = [v, -u, z]; pc.junta.eixo = [1, 0, 0]; } }
  const ji = J0.info;
  const info = {
    'Elo redondo': 'anel ' + JUNTA.espElo.toFixed(1) + ' mm de espessura, parede de cima ' + (zR + (p.eloTopExtra || 0) - (zR / 2 + JUNTA.furoH / 2)).toFixed(2) + ' mm, parede de baixo ' + ((zR - JUNTA.furoH) / 2).toFixed(2) + ' mm, ponta ' + JUNTA.paredeFim.toFixed(1) + ' mm, altura do braço ' + (zR + (p.eloTopExtra || 0)).toFixed(2) + ' mm',
    'Pino na cavidade': ji.pinoW.toFixed(1) + ' × ' + ji.pinoH.toFixed(1) + ' mm, preso nas duas paredes (' + (JUNTA.paredeLado - 0.3).toFixed(1) + ' mm em cada)',
    'Folga (XY e Z)': clr.toFixed(2) + ' mm',
    'Agarre mínimo do elo na letra': isFinite(agarreMin) ? agarreMin.toFixed(0) + ' mm³' : '-',
    'Argola em arco': argInfo ? 'furo ' + argInfo.furo[0].toFixed(1) + ' × ' + argInfo.furo[1].toFixed(1) + ' mm, secção ' + argInfo.seccao[0].toFixed(1) + ' × ' + argInfo.seccao[1].toFixed(1) + ' mm (ponta) / ' + argInfo.seccao[2].toFixed(2) + ' mm (cima/baixo)' : '-',
    'Espaço entre letras': gap.toFixed(2) + ' mm',
    'Chanfro do topo': p.chanfro !== false ? JUNTA.chanfro.toFixed(2) + ' mm a 45°' : 'não',
  };
  if (ajB.engr || ajB.furos) avisos.push('Letras ajustadas ao bico 0.4' + (ajB.engr ? ' (engrossadas ' + ajB.engr.toFixed(2) + ' mm)' : '') + (ajB.furos ? ' (' + ajB.furos + ' furo(s) alargado(s))' : '') + '.');
  return { pieces, info, avisos, texto: chars.join(''), zCor, zR };
}

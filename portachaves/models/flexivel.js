// Modelo: Nome articulado flexível (ondula para os lados)
// As letras estão de pé sobre uma barra segmentada por baixo; cada segmento roda num pino vertical
// em forma de barril (duplo cone) preso na argola do segmento seguinte. Impresso já montado, sem suportes.
import { camadaZ, fontScaleNome, NOME, argolaEntra, charPolys, csFromPolys, fontScale, roundedRect, ring2D, normalizarMaiusculas, hasGlyph, pontesParaSoltos, afinarParaBico } from '../core/geom.js';

export default {
  id: 'flexivel',
  versao: '1.2.8',
  nome: 'Articulado flexível (ondula)',
  descricao: 'Letras de pé sobre uma barra com dobradiças verticais: o nome dobra-se e ondula para os lados.',
  maiusculas: true,
  minChars: 2, maxChars: 14,
  fontePadrao: 'Luckiest Guy',
  textoPadrao: 'NELSON',
  partes: [
    { id: 'letras', nome: 'Letras', slot: 1 },
    { id: 'letrasBase', nome: 'Base das letras (modo 2 tons)', slot: 2 },
    { id: 'barra', nome: 'Barra e dobradiças', slot: 2 },
    { id: 'argola', nome: 'Argola', slot: 2 },
  ],
  parametros: [
    { id: 'altura', nome: 'Altura das letras (fixa, igual para qualquer nome)', unidade: 'mm', min: 8, max: 22, passo: 0.1, valor: NOME.altura },
    { id: 'espessura', nome: 'Espessura das letras', unidade: 'mm', min: 5, max: 12, passo: 0.02, valor: 8.2 }, // 7,08 alinhado + 1,12 da capa branca 1,76,
    { id: 'bico', nome: 'Ajustar letras ao bico 0.4 (traços ≥ 1,2 mm, furos ≥ 1 mm)', tipo: 'bool', valor: true },
    { id: 'barraAlt', nome: 'Espessura da barra', unidade: 'mm', min: 4.5, max: 7, passo: 0.1, valor: 5 },
    { id: 'espaco', nome: 'Espaço entre letras', unidade: 'mm', min: 1, max: 4, passo: 0.1, valor: 1.6 },
    { id: 'folga', nome: 'Folga das dobradiças', unidade: 'mm', min: 0.45, max: 0.7, passo: 0.05, valor: NOME.folga },
    { id: 'angulo', nome: 'Ângulo máximo por junta', unidade: '°', min: 10, max: 30, passo: 1, valor: 20 },
    { id: 'argola', nome: 'Argola à esquerda', tipo: 'bool', valor: true },
    { id: 'modoCor', nome: 'Cor das letras', tipo: 'escolha', opcoes: [['inteira', 'Letra inteira numa cor'], ['topo', 'Só o topo (letras sobre base escura)']], valor: 'topo' },
    { id: 'topoAlt', nome: 'Altura da cor de cima (modo topo)', unidade: 'mm', min: 0.64, max: 6, passo: 0.16, valor: 1.76 },
  ],

  build(ctx, textoBruto, p) {
    const W = ctx.W, font = ctx.font; const avisos = []; const ajB = { engr: 0, furos: 0 };
    const { texto, alterado } = normalizarMaiusculas(textoBruto, /[A-Z0-9Ç]/);
    if (alterado) avisos.push('Acentos, espaços e símbolos foram removidos.');
    let chars = [...texto].slice(0, 14);
    if (chars.length < 1) throw new Error('Escreve pelo menos 1 letra.');
    const H = p.altura, T = camadaZ(Math.max(p.espessura, p.barraAlt)), Hs = p.barraAlt, clr = p.folga, g = 0.7; // T alinhado às camadas: capa 0,64 cai numa fronteira (7 → 6,92)
    const sc = fontScaleNome(font, chars.join(''), H);
    // dobradiça: pino em barril (duplo cone) e casquilho com abertura em cunha
    const rp = 2.0, bulge = Math.min(0.9, Hs * 0.17), wa = 2.0;
    const rcav = (z) => rp + bulge * (1 - Math.abs(2 * z / Hs - 1)) + clr;
    const Ro = rp + bulge + clr + 0.95; const Ws = 2 * Ro; const yc = -Ro; const ov = 1.5;
    // ângulo máximo que ainda segura o pino: a abertura da cunha na borda do casquilho tem de ser mais estreita que o pino
    const angSeg = (() => { const rc = rp + bulge + clr, hw = wa / 2 + clr; return Math.floor((Math.asin(Math.min(1, (rp + bulge - 0.45) / rc)) - Math.asin(hw / rc)) * 180 / Math.PI); })();
    const angulo = Math.min(p.angulo, angSeg);
    if (angulo < p.angulo) avisos.push(`Ângulo limitado a ±${angulo}° para o pino não sair da dobradiça.`);
    const pitchMin = 2 * Ro + g + 1.2;
    // perfis de revolução (x = raio, y = z)
    const pinProf = new W.CrossSection([[[0, 0], [rp - 0.15, 0], [rp + bulge * 0.16, 0.4], [rp + bulge, Hs / 2], [rp, Hs], [0, Hs]]]);
    const cavProf = new W.CrossSection([[[0, -1], [rcav(0) + 0.25, -1], [rcav(0) + 0.25, 0.3], [rcav(0.3), 0.3], [rcav(Hs / 2), Hs / 2], [rcav(Hs), Hs], [rcav(Hs), Hs + 1], [0, Hs + 1]]]);
    const pin = pinProf.revolve(48);
    const cav = cavProf.revolve(48);
    // cunha para o braço do pino rodar ±ângulo
    const wedge = (() => { const pts = [[0.4, 0]]; const A = angulo * Math.PI / 180, L = Ro + 2.5, hw = wa / 2 + clr;
      const list = []; for (let k = -4; k <= 4; k++) { const a = Math.PI + A * k / 4; const c = Math.cos(a), s = Math.sin(a);
        for (const [u, v] of [[0, -hw], [L, -hw], [L, hw], [0, hw]]) list.push([u * c - v * s, u * s + v * c]); }
      return new W.CrossSection([list]).hull(); })();

    // letras
    const L = [];
    for (const ch of chars) {
      if (!hasGlyph(font, ch)) { avisos.push(`A fonte não tem a letra «${ch}».`); continue; }
      let cs = csFromPolys(W, charPolys(font, ch, sc)); if (cs && p.bico !== false) { const a = afinarParaBico(W, cs); cs = a.cs; ajB.engr = Math.max(ajB.engr, a.engr); ajB.furos += a.furos; } if (!cs) continue;
      const b = cs.bounds(); L.push({ ch, cs: cs.translate([-b.min[0], -ov - b.min[1]]), w: b.max[0] - b.min[0] });
    }
    const n = L.length; if (!n) throw new Error('Sem letras válidas.');
    // posições: espaço mínimo entre letras e passo mínimo entre pivôs
    const gaps = new Array(Math.max(0, n - 1)).fill(p.espaco);
    for (let i = 1; i < n - 1; i++) { const pitch = L[i].w + gaps[i - 1] / 2 + gaps[i] / 2; if (pitch < pitchMin) gaps[i] += 2 * (pitchMin - pitch); }
    let x = 0; for (let i = 0; i < n; i++) { L[i].x0 = x; L[i].x1 = x + L[i].w; x = L[i].x1 + (gaps[i] || 0); L[i].cs = L[i].cs.translate([L[i].x0, 0]); }
    const piv = []; for (let i = 0; i < n - 1; i++) piv.push((L[i].x1 + L[i + 1].x0) / 2);
    const left0 = L[0].x0 - 0.5; const endN = Math.max(L[n - 1].x1 + 0.5, (piv[n - 2] ?? -1e9) + Ro + 1.5);

    const foot = [], solids = [];
    for (let i = 0; i < n; i++) {
      const a = i === 0 ? left0 : piv[i - 1];
      const b = i === n - 1 ? endN : piv[i] - Ro - g;
      let f = W.CrossSection.square([Math.max(0.1, b - a), Ws]).translate([a, -Ws]);
      if (i > 0) f = f.add(W.CrossSection.circle(Ro, 64).translate([piv[i - 1], yc]));
      if (i < n - 1) f = f.add(W.CrossSection.square([piv[i] - (b - 0.8), wa]).translate([b - 0.8, yc - wa / 2]));
      if (i === 0 && p.argola) f = f.add(W.CrossSection.circle(NOME.argola.Re, 64).translate([left0 - NOME.argola.Re + argolaEntra(), yc]));
      foot.push(f);
    }
    // footprint "proibido" de cada segmento (para recortar as letras dos vizinhos)
    const zona = foot.map((f, i) => { let z = f; if (i < n - 1) z = z.add(W.CrossSection.circle(rp + bulge, 48).translate([piv[i], yc])); return z.offset(0.7, 'Round'); });
    const pieces = [];
    for (let i = 0; i < n; i++) {
      let body = foot[i].extrude(Hs);
      if (i < n - 1) body = body.add(pin.translate([piv[i], yc, 0]));
      if (i > 0) body = body.subtract(cav.translate([piv[i - 1], yc, 0])).subtract(wedge.translate([piv[i - 1], yc]).extrude(Hs + 2).translate([0, 0, -1]));
      let lcs = L[i].cs; for (let j = 0; j < n; j++) if (Math.abs(j - i) === 1) lcs = lcs.subtract(zona[j]);
      let letras = lcs.extrude(T);
      { const sol = W.Manifold.union([letras, body].filter(Boolean)); const lb = lcs.bounds();
        let ponte = pontesParaSoltos(W, sol, -ov / 2, 0, T, lb.min[0], lb.max[0]);
        if (ponte) { for (let j = 0; j < n; j++) if (Math.abs(j - i) === 1) ponte = ponte.subtract(zona[j].extrude(T + 2).translate([0, 0, -1])); letras = letras.add(ponte); avisos.push(`Letra «${L[i].ch}»: uma parte solta foi ligada à barra.`); } }
      let argola = null;
      if (i === 0 && p.argola) { { const { Re, re } = NOME.argola, cxA = left0 - Re + argolaEntra(); argola = ring2D(W, cxA, yc, Re, re).extrude(Hs); body = body.subtract(argola).subtract(W.CrossSection.circle(re, 48).translate([cxA, yc]).extrude(Hs + 2).translate([0, 0, -1])); } }
      const corte = letras.add(lcs.extrude(T + 0.2).translate([0, 0, -0.1]));
      const barra = body.subtract(corte);
      if (argola) argola = argola.subtract(corte);
      // 1.2.5: «Só o topo» — a parte de cima das letras na Cor 1 e o resto na «Base das letras» (igual ao giratório)
      let letrasBase = null;
      if (letras && p.modoCor === 'topo') {
        const zt = camadaZ(T - Math.min(p.topoAlt, T - 1));
        const cima = W.Manifold.cube([1e4, 1e4, T + 1]).translate([-5e3, -5e3, zt]);
        letrasBase = letras.subtract(cima); letras = letras.intersect(cima);
        if (letrasBase.isEmpty()) letrasBase = null;
      }
      pieces.push({ nome: L[i].ch, partes: { letras, letrasBase, barra, argola }, junta: i > 0 ? { pivo: [piv[i - 1], yc, 0], eixo: [0, 0, 1] } : null });
    }
    if (ajB.engr || ajB.furos) avisos.push(`Letras ajustadas ao bico 0.4${ajB.engr ? ` (engrossadas ${ajB.engr.toFixed(2)} mm)` : ''}${ajB.furos ? ` (${ajB.furos} furo(s) alargado(s))` : ''}.`);
    return {
      pieces, avisos, texto: L.map(l => l.ch).join(''), zCor: p.modoCor === 'topo' ? camadaZ(T - Math.min(p.topoAlt, T - 1)) : undefined,
      info: { 'Pino (barril)': `Ø${(2 * rp).toFixed(1)}–${(2 * (rp + bulge)).toFixed(1)} mm`, 'Folga das dobradiças': `${clr.toFixed(2)} mm`, 'Ângulo por junta': `±${angulo}°` },
    };
  },
};

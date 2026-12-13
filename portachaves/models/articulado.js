// Modelo: Nome articulado em coluna (estilo «Chaveiro de nome articulado» do Gestor 3D)
// Letras grossas e recortadas (buracos abertos), umas por baixo das outras, ligadas por pequenas
// dobradiças de pino vertical em barril: a corrente dobra para os lados como uma cobra.
// Argola em cima. Imprime deitado, já montado, sem suportes nas dobradiças.
import { fontScaleNome, NOME, argolaEntra, camadaZ, charPolys, csFromPolys, fontScale, ring2D, normalizarMaiusculas, hasGlyph, pontesParaSoltos, afinarParaBico } from '../core/geom.js';

import { letraChanfrada, argolaArco, JUNTA } from '../core/junta.js';

export default {
  id: 'articulado',
  versao: '3.1.2',
  nome: 'Articulado em coluna (dobra como uma cobra)',
  descricao: 'Letras recortadas umas por baixo das outras, ligadas por dobradiças escondidas. Dobra para os lados. Argola em cima.',
  maiusculas: true,
  minChars: 2, maxChars: 12,
  fontePadrao: 'Luckiest Guy',
  textoPadrao: 'NELSON',
  partes: [
    { id: 'letras', nome: 'Letras', slot: 1 },
    { id: 'letrasBase', nome: 'Base das letras (modo 2 tons)', slot: 2 },
    { id: 'argola', nome: 'Argola', slot: 2 },
  ],
  parametros: [
    { id: 'altura', nome: 'Altura de cada letra (fixa, igual para qualquer nome)', unidade: 'mm', min: 8, max: 24, passo: 0.1, valor: NOME.altura },
    { id: 'espessura', nome: 'Espessura', unidade: 'mm', min: 4, max: 12, passo: 0.02, valor: NOME.espessura },
    { id: 'camadas', nome: 'Alinhar alturas às camadas (1.ª 0,2 mm + 0,16 mm)', tipo: 'bool', valor: true },
    { id: 'bico', nome: 'Ajustar letras ao bico 0.4 (traços ≥ 1,2 mm, furos ≥ 1 mm)', tipo: 'bool', valor: true },
    { id: 'folga', nome: 'Folga das dobradiças', unidade: 'mm', min: 0.45, max: 0.8, passo: 0.05, valor: 0.6 },
    { id: 'angulo', nome: 'Ângulo máximo por junta', unidade: '°', min: 10, max: 30, passo: 1, valor: 20 },
    { id: 'espaco', nome: 'Espaço extra entre letras', unidade: 'mm', min: 0, max: 4, passo: 0.1, valor: 0 },
    { id: 'chanfro', nome: 'Chanfrar as arestas de cima das letras (0,48 mm a 45°)', tipo: 'bool', valor: true },
    { id: 'argola', nome: 'Argola em arco em cima', tipo: 'bool', valor: true },
    { id: 'modoCor', nome: 'Cor das letras', tipo: 'escolha', opcoes: [['inteira', 'Letra inteira numa cor'], ['topo', 'Só o topo (letras sobre base escura)']], valor: 'topo' },
    { id: 'topoAlt', nome: 'Altura da cor de cima (modo topo)', unidade: 'mm', min: 1, max: 6, passo: 0.02, valor: NOME.topo },
  ],

  build(ctx, textoBruto, p) {
    const W = ctx.W, font = ctx.font; const avisos = []; const ajB = { engr: 0, furos: 0 };
    const { texto, alterado } = normalizarMaiusculas(textoBruto, /[A-Z0-9Ç]/);
    if (alterado) avisos.push('Acentos, espaços e símbolos foram removidos.');
    let chars = [...texto].slice(0, 12);
    if (chars.length < 1) throw new Error('Escreve pelo menos 1 letra.');
    const Zc = (z) => p.camadas !== false ? camadaZ(z) : z;
    const H = p.altura, T = Zc(p.espessura), clr = p.folga, g = 0.7;
    const sc = fontScaleNome(font, chars.join(''), H);
    // dobradiça (igual à do flexível): pino em barril preso por baixo da letra de cima,
    // casquilho (nó) agarrado ao topo da letra de baixo, com cunha para o braço rodar ±ângulo
    const rp = 2.4, bulge = Math.min(1.0, T * 0.17), wa = 2.6;   // v3.0: pino Ø4,8 e braço 2,6 mm (mais fortes)
    const rcav = (z) => rp + bulge * (1 - Math.abs(2 * z / T - 1)) + clr;
    const Ro = rp + bulge + clr + 1.0; const ov = 1.2;
    // ângulo máximo que ainda segura o pino: a abertura da cunha na borda do casquilho tem de ser mais estreita que o pino
    const angSeg = (() => { const rc = rp + bulge + clr, hw = wa / 2 + clr; return Math.floor((Math.asin(Math.min(1, (rp + bulge - 0.45) / rc)) - Math.asin(hw / rc)) * 180 / Math.PI); })();
    const angulo = Math.min(p.angulo, angSeg);
    if (angulo < p.angulo) avisos.push(`Ângulo limitado a ±${angulo}° para o pino não sair da dobradiça.`);
    const pinProf = new W.CrossSection([[[0, 0], [rp - 0.15, 0], [rp + bulge * 0.16, 0.4], [rp + bulge, T / 2], [rp, T], [0, T]]]);
    const cavProf = new W.CrossSection([[[0, -1], [rcav(0) + 0.25, -1], [rcav(0) + 0.25, 0.3], [rcav(0.3), 0.3], [rcav(T / 2), T / 2], [rcav(T), T], [rcav(T), T + 1], [0, T + 1]]]);
    const pin = pinProf.revolve(48), cav = cavProf.revolve(48);
    const mkWedge = (L) => { const A = angulo * Math.PI / 180, hw = wa / 2 + clr; const list = [];
      for (let k = -4; k <= 4; k++) { const a = Math.PI / 2 + A * k / 4; const c = Math.cos(a), s = Math.sin(a);
        for (const [u, v] of [[0, -hw], [L, -hw], [L, hw], [0, hw]]) list.push([u * c - v * s, u * s + v * c]); }
      return new W.CrossSection([list]).hull(); };

    // letras centradas em X; cada uma no seu sítio em Y (de cima para baixo)
    const L = [];
    for (const ch of chars) {
      if (!hasGlyph(font, ch)) { avisos.push(`A fonte não tem a letra «${ch}».`); continue; }
      let cs = csFromPolys(W, charPolys(font, ch, sc)); if (cs && p.bico !== false) { const a = afinarParaBico(W, cs); cs = a.cs; ajB.engr = Math.max(ajB.engr, a.engr); ajB.furos += a.furos; } if (!cs) continue;
      const b = cs.bounds(); L.push({ ch, cs: cs.translate([-(b.min[0] + b.max[0]) / 2, -b.min[1]]), h: b.max[1] - b.min[1], w: b.max[0] - b.min[0] });
    }
    const n = L.length; if (!n) throw new Error('Sem letras válidas.');
    // material da letra numa coluna estreita em x: topo e fundo
    const coluna = (cs, x, w = wa) => { const k = cs.intersect(W.CrossSection.square([w, 1e3]).translate([x - w / 2, -500])); if (k.isEmpty()) return null; const bb = k.bounds(); return { top: bb.max[1], bot: bb.min[1] }; };
    // escolher, para cada junta, a coluna x onde as duas letras têm material mais perto da junta
    const juntas = [];
    // v3.1.2: a haste de cada junta tem de ENTRAR NUM TRAÇO SÓLIDO da letra (não encostar num canto): procura-se a coluna x onde
    // a faixa da haste (largura wa) fica toda dentro do material durante ≥ ENT mm; o casquilho da letra de baixo também deve ter bom contacto.
    const eInJ = Math.min(3.2, Ro * 0.7);
    const solidoEm = (cs, x, y0, y1) => { const r = W.CrossSection.square([wa, y1 - y0]).translate([x - wa / 2, y0]); return r.subtract(cs).area() <= 0.03 * r.area(); };
    const baseSolida = (cs, x, h, ent) => { for (let y = 0; y <= h - ent + 1e-6; y += 0.2) if (solidoEm(cs, x, y, y + ent)) return y; return null; };
    for (let i = 0; i < n - 1; i++) {
      const A = L[i], B = L[i + 1]; const lim = Math.min(A.w, B.w) / 2 - 1.0; let best = null;
      const procurar = () => { for (const ent of [3.0, 2.2, 1.6]) {
        for (let x = -lim; x <= lim + 1e-6; x += 0.5) {
          const ca = coluna(A.cs, x), cb = coluna(B.cs, x); if (!ca || !cb) continue;
          const yb = baseSolida(A.cs, x, A.h, ent); if (yb === null || yb - ca.bot > 1.2) continue;
          const kA = W.CrossSection.circle(Ro, 48).translate([x, cb.top - eInJ]).intersect(B.cs).subtract(W.CrossSection.square([wa + 2 * clr, Ro + eInJ]).translate([x - wa / 2 - clr, cb.top - eInJ])).area();
          const custo = yb + (B.h - cb.top) + Math.abs(x) * 0.08 + Math.max(0, 45 - kA) * 0.25 + (yb - ca.bot);
          if (!best || custo < best.custo) best = { x, custo, botA: ca.bot, topB: cb.top, armTop: yb + ent, ent, kA,
            armA: W.CrossSection.square([wa, yb + ent - ca.bot]).translate([x - wa / 2, ca.bot]).intersect(A.cs).area() };
        }
        if (best) break;
      } };
      procurar();
      if (!best) { // sem traço sólido (ex.: R, A, M sobre uma letra estreita): fecha o fundo da letra entre as pernas com uma travessa de 3 mm e tenta de novo
        const fb = A.cs.intersect(W.CrossSection.square([1e3, 3.4]).translate([-500, 0]));
        if (!fb.isEmpty()) { A.cs = A.cs.add(fb.hull().intersect(W.CrossSection.square([1e3, 3.0]).translate([-500, 0]))); avisos.push('Junta ' + A.ch + '–' + B.ch + ': travessa de 3 mm no fundo da letra «' + A.ch + '» para a haste agarrar num traço sólido.'); procurar(); }
      }
      if (!best) { // sem traço sólido: método antigo (haste só 0,8 mm dentro) + aviso
        for (let x = -lim; x <= lim + 1e-6; x += 0.5) { const ca = coluna(A.cs, x), cb = coluna(B.cs, x); if (!ca || !cb) continue;
          const custo = ca.bot + (B.h - cb.top) + Math.abs(x) * 0.08; if (!best || custo < best.custo) best = { x, custo, botA: ca.bot, topB: cb.top, armTop: ca.bot + 0.8, ent: 0.8, kA: 0, armA: 0 }; }
        avisos.push('Junta ' + A.ch + '–' + B.ch + ': não há traço sólido para a haste; ligação mais fraca.');
      }
      if (!best) { best = { x: 0, custo: 0, botA: 0, topB: B.h, armTop: 0.8, ent: 0, kA: 0, armA: 0 }; avisos.push(`Junta ${L[i].ch}–${L[i + 1].ch}: sem material ao centro, foi feita uma ponte.`); }
      juntas.push(best);
    }
    // posições em Y: a letra 0 no topo; as seguintes para baixo.
    // O nó (casquilho) fica metido no topo da letra de baixo; a letra de cima fica só o necessário
    // acima do pivô para o braço rodar ±ângulo sem tocar na letra de baixo.
    const ang = angulo * Math.PI / 180; const eIn = Math.min(3.2, Ro * 0.7);   // v3.0: o casquilho entra mais fundo na letra de baixo
    L[0].y = 0;
    for (let i = 0; i < n - 1; i++) {
      const j = juntas[i], A = L[i], B = L[i + 1];
      const topRel = (B.h - j.topB) + eIn;                       // topo mais alto da letra de baixo, acima do pivô
      const meia = Math.max(A.w, B.w) / 2 + Math.abs(j.x);
      const dBbox = (topRel + 0.6 + meia * Math.sin(ang)) / Math.cos(ang) + p.espaco;   // fundo da letra de cima
      const dCol = Ro + g + 0.4;                                  // braço livre por baixo da letra de cima
      j.yPiv = Math.min(A.y - dBbox, A.y + j.botA - dCol);
      B.y = j.yPiv + eIn - j.topB;
    }
    for (const l of L) l.cs = l.cs.translate([0, l.y]);
    // braços (letra de cima → pino) e nós (letra de baixo)
    const pieces = []; const foot = []; let argInfo = null;
    for (let i = 0; i < n; i++) {
      let f = null;
      if (i < n - 1) { const j = juntas[i]; const yTop = L[i].y + j.armTop; f = W.CrossSection.square([wa, yTop - j.yPiv]).translate([j.x - wa / 2, j.yPiv]); }
      if (i > 0) { const j = juntas[i - 1]; const no = W.CrossSection.circle(Ro, 64).translate([j.x, j.yPiv]); f = f ? f.add(no) : no; }
      foot.push(f);
    }
    // zona de corte de cada junta na peça de baixo: cavidade do pino + leque por onde o braço roda
    const cortesJ = juntas.map((j, i) => { const L2 = Ro + 2.5 + (L[i + 1].h - j.topB);
      return W.Manifold.union([cav, mkWedge(L2).extrude(T + 2).translate([0, 0, -1])]).translate([j.x, j.yPiv, 0]); });
    for (let i = 0; i < n; i++) {
      let body = foot[i] ? (p.chanfro !== false ? letraChanfrada(W, foot[i], T) : foot[i].extrude(T)) : null;
      if (i < n - 1) body = body.add(pin.translate([juntas[i].x, juntas[i].yPiv, 0]));
      const lcs = L[i].cs;
      let letras = p.chanfro !== false ? letraChanfrada(W, lcs, T) : lcs.extrude(T);
      if (i > 0) { body = body.subtract(cortesJ[i - 1]); letras = letras.subtract(cortesJ[i - 1]); }
      let argola = null;
      if (i === 0 && p.argola) {
        const zCorA = p.modoCor === 'topo' ? Zc(T - Math.min(p.topoAlt, T - 1)) : Zc(T * 0.695); const zR = Math.min(zCorA, Zc(T - 2.4));
        let best = null; const lim = L[0].w / 2 - 1;
        for (let x = -lim; x <= lim + 1e-6; x += 0.5) { const c = coluna(L[0].cs, x, 3); if (c && (!best || c.top > best.top + 0.2 || (Math.abs(c.top - best.top) <= 0.2 && Math.abs(x) < Math.abs(best.x)))) best = { x, top: c.top }; }
        const A = argolaArco(W, -best.top, best.x, zR); argInfo = A;
        const rot = (m) => m.rotate([0, 0, -90]);
        argola = rot(A.argola); const reb = rot(A.rebaixo);
        letras = letras.subtract(reb); if (body) body = body.subtract(reb);
      }
      // letra + braço + casquilho = uma só peça sólida (sem faces só encostadas)
      if (body) letras = W.Manifold.union([letras, body]);
      if (argola) argola = argola.subtract(letras);
      { const cs = letras.decompose().filter(c => c.volume() > 2); cs.sort((a, b) => b.volume() - a.volume());
        letras = cs.length > 1 ? W.Manifold.union(cs) : (cs[0] || letras);
        const sol = W.Manifold.union([letras, argola].filter(Boolean)); const lb = L[i].cs.bounds();
        let ponte = pontesParaSoltos(W, sol, (lb.min[1] + lb.max[1]) / 2, 0, T, lb.min[0], lb.max[0]);
        if (ponte) { if (i > 0) ponte = ponte.subtract(cortesJ[i - 1]); if (i < n - 1) ponte = ponte.subtract(cortesJ[i]); letras = letras.add(ponte); avisos.push(`Letra «${L[i].ch}»: uma parte solta foi ligada.`); } }
      // 1.2.5: «Só o topo» — a parte de cima das letras na Cor 1 e o resto na «Base das letras» (igual ao giratório)
      let letrasBase = null;
      if (letras && p.modoCor === 'topo') {
        const zt = Zc(T - Math.min(p.topoAlt, T - 1));
        const cima = W.Manifold.cube([1e4, 1e4, T + 1]).translate([-5e3, -5e3, zt]);
        letrasBase = letras.subtract(cima); letras = letras.intersect(cima);
        if (letrasBase.isEmpty()) letrasBase = null;
      }
      pieces.push({ nome: L[i].ch, partes: { letras, letrasBase, argola }, junta: i > 0 ? { pivo: [juntas[i - 1].x, juntas[i - 1].yPiv, 0], eixo: [0, 0, 1] } : null });
    }
    if (ajB.engr || ajB.furos) avisos.push(`Letras ajustadas ao bico 0.4${ajB.engr ? ` (engrossadas ${ajB.engr.toFixed(1)} mm)` : ''}${ajB.furos ? ` (${ajB.furos} furo(s) alargado(s))` : ''}.`);
    return {
      pieces, avisos, texto: L.map(l => l.ch).join(''), zCor: p.modoCor === 'topo' ? Zc(T - Math.min(p.topoAlt, T - 1)) : undefined,
      info: { 'Pino (barril)': `Ø${(2 * rp).toFixed(1)}–${(2 * (rp + bulge)).toFixed(1)} mm`, 'Folga das dobradiças': `${clr.toFixed(2)} mm`, 'Ângulo por junta': `±${angulo}°`, 'Haste na letra': `largura ${wa} mm, enterrada ${Math.min(...juntas.map(j => j.ent)).toFixed(1)}+ mm em traço sólido; agarre mínimo ${(Math.min(...juntas.map(j => j.armA)) * T).toFixed(0)} mm³ (haste) / ${(Math.min(...juntas.map(j => j.kA)) * T).toFixed(0)} mm³ (casquilho)`, 'Argola em arco': argInfo ? `furo ${argInfo.furo[0].toFixed(1)} × ${argInfo.furo[1].toFixed(1)} mm` : '-', 'Chanfro do topo': p.chanfro !== false ? '0.48 mm a 45°' : 'não' },
    };
  },
};

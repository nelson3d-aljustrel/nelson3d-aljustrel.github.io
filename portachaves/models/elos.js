// Modelo: Articulado de elos (letras grossas) — como o porta-chaves NELSON dourado do Nelson.
// Sem eixo: cada letra fica presa à seguinte por dois elos enfiados um no outro, como argolas de uma corrente.
//  • À direita de cada letra sai um «agrafo» deitado na mesa: dois braços e uma travessa.
//  • À esquerda da letra seguinte sai uma «orelha» estreita com um túnel; a travessa do agrafo passa por dentro do túnel.
// Os dois elos ficam fechados e enfiados um no outro, com folga à volta: as letras abanam, torcem e dobram.
// Impresso já montado, deitado, SEM suportes: tudo assenta na mesa e as únicas partes no ar são pontes curtas
// (a travessa entre os braços e o teto do túnel). Os buracos das letras (A, B, O, R…) ficam abertos.
import { fontScaleNome, NOME, camadaZ, charPolys, csFromPolys, fontScale, ring2D, normalizarMaiusculas, hasGlyph, pontesParaSoltos, afinarParaBico } from '../core/geom.js';

export default {
  id: 'elos',
  versao: '1.2.9',
  nome: 'Articulado de elos (letras grossas)',
  descricao: 'Letras grossas separadas, presas umas às outras por elos enfiados, como argolas de uma corrente. Sem eixo. Imprime já montado, sem suportes.',
  maiusculas: true,
  minChars: 2, maxChars: 12,
  fontePadrao: 'Archivo Black',
  textoPadrao: 'NELSON',
  partes: [
    { id: 'letras', nome: 'Letras', slot: 1 },
    { id: 'letrasBase', nome: 'Base das letras (modo 2 tons)', slot: 2 },
    { id: 'elos', nome: 'Elos', slot: 2 },
    { id: 'argola', nome: 'Argola', slot: 2 },
  ],
  parametros: [
    { id: 'altura', nome: 'Altura das letras (fixa, igual para qualquer nome)', unidade: 'mm', min: 8, max: 22, passo: 0.1, valor: NOME.altura },
    { id: 'espessura', nome: 'Espessura das letras', unidade: 'mm', min: 7, max: 12, passo: 0.02, valor: 8.52 },
    { id: 'camadas', nome: 'Alinhar alturas às camadas (1.ª 0,2 mm + 0,16 mm)', tipo: 'bool', valor: true },
    { id: 'bico', nome: 'Ajustar letras ao bico 0.4 (traços ≥ 1,2 mm, furos ≥ 1 mm)', tipo: 'bool', valor: true },
    { id: 'folga', nome: 'Folga mínima dos elos', unidade: 'mm', min: 0.4, max: 0.7, passo: 0.05, valor: 0.4 },
    { id: 'jogo', nome: 'Jogo dos elos (mais = letras mais soltas)', unidade: 'mm', min: 0, max: 1.5, passo: 0.1, valor: 0.4 },
    { id: 'eixoAuto', nome: 'Elos na altura automática (entram melhor nas letras)', tipo: 'bool', valor: true },
    { id: 'eixoAltura', nome: 'Altura dos elos (se não for automática)', unidade: '%', min: 30, max: 70, passo: 1, valor: 50 },
    { id: 'argola', nome: 'Argola à esquerda', tipo: 'bool', valor: true },
    { id: 'modoCor', nome: 'Cor das letras', tipo: 'escolha', opcoes: [['inteira', 'Letra inteira numa cor'], ['topo', 'Só o topo (letras sobre base escura)']], valor: 'topo' },
    { id: 'topoAlt', nome: 'Altura da cor de cima (modo topo)', unidade: 'mm', min: 1, max: 6, passo: 0.2, valor: 3 },
  ],

  build(ctx, textoBruto, p) {
    const W = ctx.W, font = ctx.font; const avisos = []; const ajB = { engr: 0, furos: 0 };
    const { texto, alterado } = normalizarMaiusculas(textoBruto);
    if (alterado) avisos.push('Acentos e símbolos foram removidos (só A–Z, 0–9, Ç e espaço).');
    let chars = [...texto];
    if (chars.filter(c => c !== ' ').length > 12) { avisos.push('Máximo 12 letras: o resto foi cortado.'); let n = 0; chars = chars.filter(c => c === ' ' || ++n <= 12); }
    if (chars.filter(c => c !== ' ').length < 1) throw new Error('Escreve pelo menos 1 letra.');
    const Zc = (z) => p.camadas !== false ? camadaZ(z) : z;
    const H = p.altura, T = Zc(p.espessura), clr = p.folga, jg = p.jogo;
    const sc = fontScaleNome(font, chars.join(''), H);

    // --- medidas dos elos (mm). X = ao longo do nome, Y = altura da letra, Z = espessura (mesa em Z = 0) ---
    const zclr = Math.max(clr, 0.6);       // ar por baixo da travessa (ponte): 3 camadas de 0,2
    const fl = 1.2;                        // chão do túnel (orelha)
    const bx = 1.6, bh = 1.8;              // travessa do agrafo: largura em X, altura em Z
    const zb0 = fl + zclr, zb1 = zb0 + bh; // travessa entre z0 e z1
    const zt1 = zb1 + clr + jg + 0.6;      // teto do túnel (por dentro)
    const zTop = zt1 + 1.4;                // topo da orelha
    const wB = 2.8;                        // largura da orelha (Y)
    const tp = 1.2;                        // ponta da orelha (parede esquerda do túnel)
    const fg = Math.max(0.45, clr);        // ar entre a letra e a ponta da orelha
    const tw = bx + 2 * (clr + jg * 0.75); // túnel em X
    const gap = fg + tp + tw;              // espaço entre letras
    const yi = wB / 2 + clr + jg;          // face de dentro dos braços (± em Y)
    const wa = 1.8;                        // largura dos braços
    const yo = yi + wa;                    // face de fora dos braços
    if (zTop > T - 0.5) avisos.push('Espessura pequena para os elos: aumenta a espessura ou diminui o jogo.');

    // --- letras ---
    const pcs = []; let x = 0;
    for (const ch of chars) {
      if (ch === ' ') { const w = Math.max(4, H * 0.3); pcs.push({ ch, x0: x, x1: x + w, cs: null }); x += w + gap; continue; }
      if (!hasGlyph(font, ch)) { avisos.push(`A fonte não tem a letra «${ch}».`); continue; }
      let cs = csFromPolys(W, charPolys(font, ch, sc)); if (cs && p.bico !== false) { const a = afinarParaBico(W, cs); cs = a.cs; ajB.engr = Math.max(ajB.engr, a.engr); ajB.furos += a.furos; }
      if (!cs) continue;
      const b = cs.bounds(); cs = cs.translate([x - b.min[0], 0]); const w = b.max[0] - b.min[0];
      pcs.push({ ch, x0: x, x1: x + w, cs }); x += w + gap;
    }
    if (pcs.length < 1) throw new Error('Sem letras válidas para esta fonte.');
    const n = pcs.length;

    // material da letra numa faixa [y0, y1]: traço mais à esquerda e mais à direita
    const faixa = (c, y0, y1) => { if (!c.cs) return { esq: c.x0, dir: c.x1 };
      const k = c.cs.intersect(W.CrossSection.square([1e3, y1 - y0]).translate([-100, y0])); if (k.isEmpty() || k.area() < 0.3) return null;
      const bb = k.bounds(); return { esq: bb.min[0], dir: bb.max[0] }; };
    // até onde um braço/orelha tem de entrar para agarrar bem a letra (área de contacto em 2D)
    const agarra = (c, y0, y1, lado) => { if (!c.cs) return lado > 0 ? c.x1 - 1 : c.x0 + 1;
      const alvo = Math.max(1.5, 0.7 * (y1 - y0)); const L = c.x1 - c.x0;
      for (let d = 0.6; d <= L; d += 0.3) { const r = lado > 0 ? W.CrossSection.square([d, y1 - y0]).translate([c.x1 - d, y0]) : W.CrossSection.square([d, y1 - y0]).translate([c.x0, y0]);
        if (c.cs.intersect(r).area() >= alvo) return lado > 0 ? c.x1 - d - 0.3 : c.x0 + d + 0.3; }
      return lado > 0 ? c.x0 : c.x1; };
    const bandas = (y) => ({ cima: [y + yi, y + yo], baixo: [y - yo, y - yi], orelha: [y - wB / 2, y + wB / 2] });

    // --- altura dos elos: automática = onde os elos entram mais depressa nas letras ---
    let yc = H * (p.eixoAltura / 100);
    if (p.eixoAuto !== false) {
      let melhor = Infinity;
      for (let f = 0.34; f <= 0.661; f += 0.02) {
        const y = H * f; const B = bandas(y); let custo = Math.abs(f - 0.5) * 6;
        pcs.forEach((c, i) => {
          if (i < n - 1) for (const k of ['cima', 'baixo']) { const fx = faixa(c, ...B[k]); custo += fx ? c.x1 - fx.dir : 50; }
          if (i > 0 || p.argola) { const fx = faixa(c, ...B.orelha); custo += fx ? fx.esq - c.x0 : 50; }
        });
        if (custo < melhor) { melhor = custo; yc = y; }
      }
    }
    yc = Math.max(yo + 0.2, Math.min(H - yo - 0.2, yc));
    const B = bandas(yc);
    const caixa = (x0, x1, y0, y1, z0, z1) => W.Manifold.cube([x1 - x0, y1 - y0, z1 - z0]).translate([x0, y0, z0]);
    // 1.2.4: cantos suaves nos elos. Só se TIRA material (as folgas só podem crescer) e sem novas saliências:
    //  • cantos verticais arredondados (vistos de cima) nas pontas livres;  • arestas de cima chanfradas a 45°.
    // ret(x0,x1,y0,y1,{r00,r10,r01,r11}): retângulo 2D com raio por canto (r00 = x0,y0; r10 = x1,y0; r01 = x0,y1; r11 = x1,y1)
    const ret = (x0, x1, y0, y1, R = {}) => { let cs = W.CrossSection.square([x1 - x0, y1 - y0]).translate([x0, y0]);
      for (const [k, cx, cy, sx, sy] of [['r00', x0, y0, 1, 1], ['r10', x1, y0, -1, 1], ['r01', x0, y1, 1, -1], ['r11', x1, y1, -1, -1]]) {
        const r = Math.min(R[k] || 0, (x1 - x0) / 2, (y1 - y0) / 2); if (r < 0.05) continue;
        const q = W.CrossSection.square([r, r]).translate([sx > 0 ? cx : cx - r, sy > 0 ? cy : cy - r]);
        cs = cs.subtract(q).add(W.CrossSection.circle(r, 32).translate([cx + sx * r, cy + sy * r]).intersect(q)); }
      return cs; };
    // prisma de base convexa com as arestas de cima chanfradas (c mm a 45°)
    const prisma = (cs, z0, z1, c = 0) => { const h = z1 - z0; c = Math.min(c, h - 0.2);
      if (c < 0.05) return cs.extrude(h).translate([0, 0, z0]);
      const topo = cs.offset(-c, 'Round', 2, 32); if (topo.isEmpty()) return cs.extrude(h).translate([0, 0, z0]);
      return W.Manifold.hull([cs.extrude(h - c).translate([0, 0, z0]), topo.extrude(c).translate([0, 0, z1 - c])]); };
    const rC = 1.0, rI = 0.5, ch = 0.5;   // raio dos cantos de fora, raio dos cantos de dentro, chanfro de cima

    const pieces = [];
    for (let i = 0; i < n; i++) {
      const c = pcs[i];
      let letter = c.cs ? c.cs.extrude(T) : caixa(c.x0, c.x1, yc - yo, yc + yo, 0, zTop);
      const extras = [];
      let tunel = null;
      // lado esquerdo: orelha com túnel (elo da letra i)
      if (i > 0) {
        const a = pcs[i - 1].x1, xo = a + fg, xt0 = xo + tp, xt1 = xt0 + tw;
        const fim = Math.max(xt1 + 0.01, agarra(c, ...B.orelha, -1));
        extras.push(prisma(ret(xo, fim, yc - wB / 2, yc + wB / 2, { r00: rC, r01: rC }), 0, zTop, 0.6));   // orelha: ponta redonda, topo chanfrado
        tunel = caixa(xt0, xt1, yc - wB / 2 - 1, yc + wB / 2 + 1, fl, zt1);
      }
      // lado direito: agrafo deitado (dois braços + travessa) que passa pelo túnel da letra seguinte
      if (i < n - 1) {
        const a = c.x1, xt0 = a + fg + tp, xb0 = xt0 + clr + jg * 0.75, xb1 = xb0 + bx;
        for (const k of ['cima', 'baixo']) {
          const xa = Math.min(agarra(c, ...B[k], 1), a - 0.6);
          const R = k === 'cima' ? { r11: rC, r10: rI } : { r10: rC, r11: rI };   // canto de fora redondo, de dentro suave
          extras.push(prisma(ret(xa, xb1, B[k][0], B[k][1], R), 0, zb1, ch));
        }
        // travessa (ponte entre os braços): acaba a meio dos braços (os cantos ficam escondidos dentro deles), arestas de cima chanfradas
        const yt = yi + 0.75;
        const cb = 0.7;   // chanfro da travessa maior que o dos braços (as faces não coincidem)
        extras.push(W.Manifold.hull([caixa(xb0, xb1, yc - yt, yc + yt, zb0, zb1 - cb), caixa(xb0 + cb, xb1 - cb, yc - yt, yc + yt, zb0, zb1)]));
      }
      // argola da primeira letra
      let argola = null;
      if (i === 0 && p.argola) {
        const { Re, re } = NOME.argola, ringT = Math.min(T, Zc(4.2));   // argola fixa Ø7,3 / furo Ø3,95, 4,2 mm de espessura (referência)
        const xl = c.x0 - 1.6; const cx = xl - Re + 1.4;
        extras.push(caixa(xl, Math.max(agarra(c, yc - 1.8, yc + 1.8, -1), c.x0 + 1.0), yc - 1.8, yc + 1.8, 0, ringT));
        argola = ring2D(W, cx, yc, Re, re).extrude(ringT);
      }
      let elos = extras.length ? W.Manifold.union(extras) : null;
      if (tunel) { letter = letter.subtract(tunel); if (elos) elos = elos.subtract(tunel); }
      // os elos entram 0,05 mm dentro da letra: ficam mesmo agarrados (sem faces só encostadas)
      if (elos && c.cs) { const enc = c.cs.offset(-0.05, 'Miter'); if (!enc.isEmpty()) elos = elos.subtract(enc.extrude(T + 0.2).translate([0, 0, -0.1])); }
      if (!c.cs) { elos = elos ? W.Manifold.union([elos, letter]) : letter; letter = null; }
      if (argola) argola = argola.subtract(W.Manifold.union([letter, elos].filter(Boolean)));
      if (letter) {
        const sol = W.Manifold.union([letter, elos, argola].filter(Boolean));
        let ponte = pontesParaSoltos(W, sol, yc, 0, T, c.x0, c.x1);
        if (ponte) { if (tunel) ponte = ponte.subtract(tunel); letter = letter.add(ponte); if (elos) elos = elos.subtract(ponte); avisos.push(`Letra «${c.ch}»: uma parte solta foi ligada.`); }
      }
      let letrasBase = null, letras = letter;
      if (letras && p.modoCor === 'topo') {
        const zt = Zc(T - Math.min(p.topoAlt, T - 1));
        const cima = W.Manifold.cube([1e4, 1e4, T + 1]).translate([-5e3, -5e3, zt]);
        letrasBase = letras.subtract(cima); letras = letras.intersect(cima);
      }
      const limpa = (m) => { if (!m || m.isEmpty()) return null; const cs = m.decompose(); if (cs.length < 2) return m; const k = cs.filter(q => q.volume() > 0.05); return k.length ? (k.length === 1 ? k[0] : W.Manifold.compose(k)) : null; };
      letras = limpa(letras); letrasBase = limpa(letrasBase); elos = limpa(elos); argola = limpa(argola);
      const xm = i > 0 ? pcs[i - 1].x1 + fg + tp + tw / 2 : 0;
      pieces.push({ nome: c.ch === ' ' ? '(espaço)' : c.ch, partes: { letras, letrasBase, elos, argola }, junta: i > 0 ? { pivo: [xm, yc, (zb0 + zb1) / 2], eixo: [1, 0, 0] } : null });
    }
    const info = {
      'Elos': `agrafo ${(2 * yo).toFixed(1)} mm de largura, travessa ${bx.toFixed(1)} × ${bh.toFixed(1)} mm`,
      'Túnel da orelha': `${tw.toFixed(1)} × ${(zt1 - fl).toFixed(1)} mm`,
      'Folga mínima': `${clr.toFixed(2)} mm (por baixo da travessa ${zclr.toFixed(2)} mm)`,
      'Espaço entre letras': `${gap.toFixed(1)} mm`,
      'Altura dos elos': `${yc.toFixed(1)} mm (${Math.round(yc / H * 100)} %)`,
    };
    if (ajB.engr || ajB.furos) avisos.push(`Letras ajustadas ao bico 0.4${ajB.engr ? ` (engrossadas ${ajB.engr.toFixed(1)} mm)` : ''}${ajB.furos ? ` (${ajB.furos} furo(s) alargado(s))` : ''}.`);
    return { pieces, info, avisos, texto: chars.join(''), yc };
  },
};

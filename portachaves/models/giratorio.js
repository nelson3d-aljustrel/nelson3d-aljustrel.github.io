// Modelo: Nome articulado giratório (réplica do «Chaveiro de nome articulado» do Gestor 3D)
// Cada letra é uma peça inteira e gira no pino da anterior (eixo ao longo do nome).
// Impresso já montado, deitado na mesa, sem suportes.
import { fontScaleNome, NOME, argolaEntra, camadaZ, charPolys, csFromPolys, fontScale, prismX, teardrop, teardropSweptRadius, roundedRect, ring2D, unionAll, normalizarMaiusculas, hasGlyph, pontesParaSoltos, afinarParaBico } from '../core/geom.js';

import { letraChanfrada, argolaArco, JUNTA } from '../core/junta.js';

export default {
  id: 'giratorio',
  versao: '3.1.1',
  nome: 'Articulado giratório (estilo Gestor 3D)',
  descricao: 'Cada letra é uma peça inteira e gira no pino da letra anterior. Imprime já montado, sem suportes.',
  maiusculas: true,
  minChars: 2, maxChars: 14,
  fontePadrao: 'Luckiest Guy',
  textoPadrao: 'NELSON',
  partes: [
    { id: 'letras', nome: 'Letras', slot: 1 },
    { id: 'letrasBase', nome: 'Base das letras (modo 2 tons)', slot: 2 },
    { id: 'eixo', nome: 'Eixo e pinos (corpo)', slot: 2 },
    { id: 'argola', nome: 'Argola', slot: 2 },
  ],
  parametros: [
    { id: 'altura', nome: 'Altura do nome (fixa, igual para qualquer nome)', unidade: 'mm', min: 8, max: 22, passo: 0.1, valor: NOME.altura },
    { id: 'espessura', nome: 'Espessura', unidade: 'mm', min: 8, max: 14, passo: 0.02, valor: 11.12 }, // 10 + 1,12 da capa branca 1,76,
    { id: 'camadas', nome: 'Alinhar alturas às camadas (1.ª 0,2 mm + 0,16 mm)', tipo: 'bool', valor: true },
    { id: 'bico', nome: 'Ajustar letras ao bico 0.4 (traços ≥ 1,2 mm, furos ≥ 1 mm)', tipo: 'bool', valor: true },
    { id: 'espaco', nome: 'Espaço entre letras', unidade: 'mm', min: 0.5, max: 3, passo: 0.1, valor: 0.8 },
    { id: 'folga', nome: 'Folga do pino', unidade: 'mm', min: 0.45, max: 0.7, passo: 0.05, valor: NOME.folga },
    { id: 'eixoAuto', nome: 'Eixo na altura automática (esconde as dobradiças)', tipo: 'bool', valor: true },
    { id: 'eixoAltura', nome: 'Posição do eixo (altura, se não for automática)', unidade: '%', min: 30, max: 70, passo: 1, valor: 50 },
    { id: 'chanfro', nome: 'Chanfrar as arestas de cima das letras (0,48 mm a 45°)', tipo: 'bool', valor: false },
    { id: 'argola', nome: 'Argola em arco à esquerda', tipo: 'bool', valor: true },
    { id: 'modoCor', nome: 'Cor das letras', tipo: 'escolha', opcoes: [['inteira', 'Letra inteira numa cor'], ['topo', 'Só o topo (letras sobre base escura)']], valor: 'topo' },
    { id: 'topoAlt', nome: 'Altura da cor de cima (modo topo)', unidade: 'mm', min: 0.64, max: 6, passo: 0.16, valor: 1.76 },
    { id: 'desvios', nome: 'Subir/descer letras (mm, separados por vírgula)', tipo: 'texto', valor: '' },
  ],

  build(ctx, textoBruto, p) {
    const W = ctx.W, font = ctx.font; const avisos = []; const ajB = { engr: 0, furos: 0 };
    const { texto, alterado } = normalizarMaiusculas(textoBruto);
    if (alterado) avisos.push('Acentos e símbolos foram removidos (só A–Z, 0–9, Ç e espaço).');
    let chars = [...texto];
    if (chars.filter(c => c !== ' ').length > 14) { avisos.push('Máximo 14 caracteres: o resto foi cortado.'); let n = 0; chars = chars.filter(c => c === ' ' || ++n <= 14); }
    if (chars.filter(c => c !== ' ').length < 1) throw new Error('Escreve pelo menos 1 letra.');
    const Zc = (z) => p.camadas !== false ? camadaZ(z) : z;
    const H = p.altura, T = Zc(p.espessura), gap = p.espaco, clr = p.folga;
    const sc = fontScaleNome(font, chars.join(''), H);
    const desv = String(p.desvios || '').split(/[,;\s]+/).filter(Boolean).map(Number);

    // --- medidas do pino (escalam com a espessura) ---
    const zc = (T - Math.max(0, p.topoAlt - 0.64)) / 2; // centro do pino ancorado: capa branca cresce só para cima
    const rcMax = (zc - 1.0) / 1.1;                 // teto do furo ≥ 1 mm
    const rhSw = Math.min(3.0, rcMax - clr);          // v3.0: pino maior quando a peça é mais alta (10 mm)
    const rh = rhSw / teardropSweptRadius(1);       // raio da cabeça
    const ro = rh - 0.5;                            // abertura: a cabeça fica presa 0,5 mm
    const rs = (ro - clr) / teardropSweptRadius(1); // raio da haste
    const rc = rhSw + clr;                          // raio da câmara
    const wo = 1.2, hl = 1.6;                       // parede da abertura e comprimento da cabeça
    const hb = rc + 1.2;                            // meia largura do eixo (Y) — parede 1,2 mm (3 linhas)
    const minSlab = wo + clr + hl + clr + 1.0;

    // --- disposição das letras ---
    const pcs = []; let x = 0; let li = 0;
    for (const ch of chars) {
      if (ch === ' ') { const w = Math.max(minSlab, H * 0.3); pcs.push({ ch, x0: x, x1: x + w, cs: null }); x += w + gap; continue; }
      if (!hasGlyph(font, ch)) { avisos.push(`A fonte não tem a letra «${ch}».`); continue; }
      let cs = csFromPolys(W, charPolys(font, ch, sc)); if (cs && p.bico !== false) { const a = afinarParaBico(W, cs); cs = a.cs; ajB.engr = Math.max(ajB.engr, a.engr); ajB.furos += a.furos; }
      if (!cs) continue;
      const dy = desv[li++] || 0;
      const b = cs.bounds();
      let w = b.max[0] - b.min[0]; let x0 = x, extra = Math.max(0, minSlab - w);
      cs = cs.translate([x - b.min[0] + extra / 2, dy]);
      w = Math.max(w, minSlab);
      pcs.push({ ch, x0, x1: x0 + w, cs });
      x += w + gap;
    }
    if (pcs.length < 1) throw new Error('Sem letras válidas para esta fonte.');

    // --- altura do eixo: automática = onde os nós da dobradiça ficam mais escondidos dentro das letras ---
    const rcw = hb;                                 // raio exterior do nó (parede de 1,1 mm à volta da câmara)
    let yc = H * (p.eixoAltura / 100);
    if (p.eixoAuto !== false) {
      let melhor = Infinity;
      for (let f = 0.34; f <= 0.661; f += 0.02) {
        const y = H * f; let fora = 0;
        pcs.forEach((c, i) => { if (!c.cs) return;
          const nos = [];
          if (i > 0) nos.push(W.CrossSection.square([minSlab, 2 * rcw]).translate([c.x0, y - rcw]));
          if (i < pcs.length - 1) nos.push(W.CrossSection.square([1.6, 2 * rcw]).translate([c.x1 - 1.6, y - rcw]));
          for (const n of nos) fora += n.subtract(c.cs).area(); });
        fora += Math.abs(f - 0.5) * 2;                  // em empate, perto do meio
        if (fora < melhor) { melhor = fora; yc = y; }
      }
    }

    const barYZ = roundedRect(W, yc - hb, 0, yc + hb, T, Math.min(2.2, hb * 0.5)).add(W.CrossSection.square([2 * hb, 1.5]).translate([yc - hb, 0]));
    const pinShaft = teardrop(W, rs, -1, yc, zc);
    const pinHead = teardrop(W, rh, -1, yc, zc);
    const openYZ = teardrop(W, ro, 1, yc, zc);
    const chamYZ = teardrop(W, rc, 1, yc, zc);

    const noYZ = teardrop(W, rcw, -1, yc, zc).intersect(W.CrossSection.square([4 * rcw, T]).translate([yc - 2 * rcw, 0]));
    const pieces = []; let argInfo = null;
    // v1.1.1: o eixo já NÃO atravessa a letra toda (isso enchia os buracos e a letra saía em bloco).
    // Cada letra só leva dois «tacos» curtos escondidos nas pontas: à esquerda o casquilho do pino,
    // à direita a raiz do pino. A própria letra liga os dois tacos, por isso os buracos ficam abertos.
    const tacoE = minSlab, tacoD = 1.6;
    let agarreMin = Infinity; const tocar = (letra, x0, x1) => { const t = prismX(W, noYZ, x0, x1); return letra ? t.intersect(letra).volume() : 0; };
    for (let i = 0; i < pcs.length; i++) {
      const c = pcs[i];
      const letter = c.cs ? (p.chanfro !== false ? letraChanfrada(W, c.cs, T) : c.cs.extrude(T)) : null;
      const bx0 = c.x0;
      let body;
      if (!letter) body = prismX(W, noYZ, bx0, c.x1);          // espaço: barra curta
      else {
        const meio = (c.x0 + c.x1) / 2;
        // taco esquerdo (casquilho / argola): cresce para dentro até agarrar bem a letra
        let xe = Math.max(c.x0 + 1, Math.min(c.x0 + tacoE, meio)); const xeMax = c.x0 + 0.8 * (c.x1 - c.x0); while (xe < xeMax && tocar(letter, c.x0, xe) < 40) xe += 0.5;   // v3.0: casquilho bem agarrado (≥ 40 mm³ dentro da letra)
        body = (i > 0) ? prismX(W, noYZ, bx0, xe) : null; if (i > 0) agarreMin = Math.min(agarreMin, tocar(letter, c.x0, xe));
        if (i < pcs.length - 1) {
          let xd = Math.min(c.x1 - 1, Math.max(c.x1 - tacoD, meio)); const xdMin = c.x1 - 0.8 * (c.x1 - c.x0); while (xd > xdMin && tocar(letter, xd, c.x1) < 30) xd -= 0.5;   // v3.0: raiz do pino ≥ 30 mm³ dentro da letra
          const td = prismX(W, noYZ, xd, c.x1); body = body ? body.add(td) : td; agarreMin = Math.min(agarreMin, tocar(letter, xd, c.x1));
        }
        if (!body) body = W.Manifold.cube([1, 1, 1]).subtract(W.Manifold.cube([2, 2, 2]).translate([-0.5, -0.5, -0.5])); // vazio
      }
      if (i < pcs.length - 1) {
        const a = pcs[i + 1].x0;
        body = body.add(prismX(W, pinShaft, c.x1 - 0.5, a + wo + clr + 0.3));
        body = body.add(prismX(W, pinHead, a + wo + clr, a + wo + clr + hl));
      }
      let cav = null;
      if (i > 0) cav = prismX(W, openYZ, c.x0 - 1, c.x0 + wo + 0.01).add(prismX(W, chamYZ, c.x0 + wo, c.x0 + wo + clr + hl + clr));
      let letras = letter ? (cav ? letter.subtract(cav) : letter) : null;
      let eixo = cav ? body.subtract(cav) : body;
      if (c.cs) eixo = eixo.subtract(c.cs.extrude(T + 0.2).translate([0, 0, -0.1]));
      let argola = null;
      if (i === 0 && p.argola) {
        const zCorA = p.modoCor === 'topo' ? Zc(T - Math.min(p.topoAlt, T - 1)) : Zc(T * 0.695); const zR = Math.min(zCorA, Zc(T - 3.52)); // argola ancorada a 7,56 com capa 1,76
        let uF = c.x0; if (c.cs) { const k = c.cs.intersect(W.CrossSection.square([1e3, JUNTA.argola.esp]).translate([-500, yc - JUNTA.argola.esp / 2])); if (!k.isEmpty() && k.area() > 0.5) uF = k.bounds().min[0]; }
        const A = argolaArco(W, uF, yc, zR); argola = A.argola; argInfo = A;
        if (letras) letras = letras.subtract(A.rebaixo); if (eixo) eixo = eixo.subtract(A.rebaixo);
        argola = argola.subtract(W.Manifold.union([letras, eixo].filter(Boolean)));
      }
      { // partes soltas (ex.: cedilha) → ponte até ao eixo
        const sol = W.Manifold.union([letras, eixo, argola].filter(Boolean));
        let ponte = pontesParaSoltos(W, sol, yc, 0, T, c.x0, c.x1);
        if (ponte) { if (cav) ponte = ponte.subtract(cav); letras = letras ? letras.add(ponte) : ponte; if (eixo) eixo = eixo.subtract(ponte); avisos.push(`Letra «${c.ch}»: uma parte solta foi ligada ao eixo.`); }
      }
      let letrasBase = null;
      if (letras && p.modoCor === 'topo') {
        const zt = Zc(T - Math.min(p.topoAlt, T - 1));
        const cima = W.Manifold.cube([1e4, 1e4, T + 1]).translate([-5e3, -5e3, zt]);
        letrasBase = letras.subtract(cima); letras = letras.intersect(cima);
      }
      pieces.push({ nome: c.ch === ' ' ? '(espaço)' : c.ch, partes: { letras, letrasBase, eixo, argola }, junta: i > 0 ? { pivo: [c.x0, yc, zc], eixo: [1, 0, 0] } : null });
    }
    const info = {
      'Pino (haste / cabeça)': `Ø${(2 * rs).toFixed(2)} / Ø${(2 * rh).toFixed(2)} mm`,
      'Folga radial do pino': `${clr.toFixed(2)} mm`,
      'Cabeça presa por': `${(rh - ro).toFixed(2)} mm`,
      'Espaço entre letras': `${gap.toFixed(2)} mm`,
      'Agarre mínimo da junta na letra': isFinite(agarreMin) ? agarreMin.toFixed(0) + ' mm³' : '-',
      'Altura do eixo': `${yc.toFixed(1)} mm (${Math.round(yc / H * 100)} %)`,
      'Argola em arco': argInfo ? `furo ${argInfo.furo[0].toFixed(1)} × ${argInfo.furo[1].toFixed(1)} mm, secção ${argInfo.seccao[0].toFixed(1)} mm` : '-',
      'Chanfro do topo': p.chanfro !== false ? '0.48 mm a 45°' : 'não',
    };
    if (gap < 0.35) avisos.push('Espaço entre letras abaixo de 0,35 mm: as letras podem colar.');
    if (ajB.engr || ajB.furos) avisos.push(`Letras ajustadas ao bico 0.4${ajB.engr ? ` (engrossadas ${ajB.engr.toFixed(2)} mm)` : ''}${ajB.furos ? ` (${ajB.furos} furo(s) alargado(s))` : ''}.`);
    const zCor = p.modoCor === 'topo' ? Zc(T - Math.min(p.topoAlt, T - 1)) : undefined;
    return { pieces, info, avisos, texto: chars.join(''), zCor };
  },
};

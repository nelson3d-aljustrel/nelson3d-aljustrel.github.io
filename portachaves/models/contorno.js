// Modelo: Nome com base a contornar as letras (estilo «Chaveiro de Nome» do Gestor 3D)
import { NOME, textPolys, csFromPolys, fontScale, fontScaleNome, fontScaleBloco, camadaZ, ring2D, afinarParaBico } from '../core/geom.js';
import { letraChanfrada } from '../core/junta.js';

export default {
  id: 'contorno',
  versao: '3.2.0',
  nome: 'Nome com base de contorno',
  descricao: 'Base que contorna o tipo de letra, com o nome em relevo por cima. Ideal para 2 cores. Estilo «Contorno grosso»: contorno largo boleado, letras grossas em relevo e aba da argola integrada (fica melhor com fonte grossa e redonda, ex.: Baloo 2 ou Fredoka).',
  maiusculas: false,
  minChars: 1, maxChars: 24,
  fontePadrao: 'Lobster',
  textoPadrao: 'Nelson',
  partes: [
    { id: 'base', nome: 'Base (contorno)', slot: 2 },
    { id: 'letras', nome: 'Nome em relevo', slot: 1 },
    { id: 'letrasBase', nome: 'Base das letras (modo 2 tons)', slot: 2 },
  ],
  parametros: [
    { id: 'estilo', nome: 'Estilo', tipo: 'escolha', cliente: true, opcoes: [['classico', 'Clássico'], ['grosso', 'Contorno grosso (letras em relevo)']], valor: 'classico' },
    { id: 'altura', nome: 'Altura total das letras (fixa, igual para qualquer nome)', unidade: 'mm', min: 8, max: 40, passo: 0.1, valor: 16 },
    { id: 'bico', nome: 'Ajustar letras ao bico 0.4 (traços ≥ 1,2 mm, furos ≥ 1 mm)', tipo: 'bool', valor: true },
    { id: 'contorno', nome: 'Largura do contorno', unidade: 'mm', min: 1, max: 6, passo: 0.1, valor: 2.7 },
    { id: 'base', nome: 'Espessura da base', unidade: 'mm', min: 1.2, max: 5, passo: 0.02, valor: 2.44 },
    { id: 'relevo', nome: 'Altura do relevo', unidade: 'mm', min: 0.4, max: 4, passo: 0.02, valor: 2.08 }, // 0,96 + 1,12 da capa branca 1,76 (base/vermelho ficam),
    { id: 'espaco', nome: 'Espaço extra entre letras', unidade: 'mm', min: -3, max: 5, passo: 0.1, valor: 0 },
    { id: 'furos', nome: 'Letras furadas (buracos do A, B, O… abertos de um lado ao outro)', tipo: 'bool', valor: true },
    { id: 'argola', nome: 'Argola', tipo: 'escolha', opcoes: [['esq', 'À esquerda'], ['dir', 'À direita'], ['nao', 'Sem argola']], valor: 'esq' },
    { id: 'modoCor', nome: 'Cor das letras', tipo: 'escolha', opcoes: [['inteira', 'Letra inteira numa cor'], ['topo', 'Só o topo (letras sobre base escura)']], valor: 'topo' },
    { id: 'topoAlt', nome: 'Altura da cor de cima (modo topo)', unidade: 'mm', min: 0.64, max: 6, passo: 0.16, valor: 1.76 },
  ],

  build(ctx, texto, p) {
    const W = ctx.W, font = ctx.font; const avisos = [];
    texto = (texto || '').replace(/\s+/g, ' ').trim();
    if (!texto) throw new Error('Escreve um nome.');
    ctx._furo = null;
    const grosso = p.estilo === 'grosso';
    if (grosso) {
      // Estilo referência: contorno grosso boleado, letras grossas em relevo, 2 cores com 1 mudança (letra inteira).
      p = { ...p, altura: Math.max(p.altura, 18), contorno: Math.max(p.contorno, 3.6), relevo: Math.max(p.relevo, 1.92), modoCor: 'inteira' };
      avisos.push('Estilo contorno grosso: fica melhor com fonte grossa e redonda (Baloo 2, Fredoka, Lilita One).');
    }
    // v3.0: tamanho fixo e legível. Só maiúsculas → as maiúsculas medem «altura» (13 mm, escala fixa da fonte).
    // Com minúsculas (ex.: «Maël») → o corpo das minúsculas (altura do «x») mede «alturaMin» (antes o «Maël» saía minúsculo,
    // porque só a maiúscula M media 12 mm e as minúsculas ficavam com ~6 mm).
    // v3.1.2: as letras (nome inteiro, com acentos e traços que sobem/descem) medem SEMPRE «altura» mm (16,00) em Y, seja qual for o nome.
    // A escala ajusta-se até o nome, já engrossado para o bico, ter exatamente essa altura. A argola não depende disto (fixa).
    const temMin = [...texto].some(ch => ch !== ch.toUpperCase() && ch === ch.toLowerCase());
    const ALT = p.altura; const ajB = { engr: 0, furos: 0 };
    const mk = (s) => { let t = csFromPolys(W, textPolys(font, texto, s, p.espaco)); if (!t) return null; ajB.engr = 0; ajB.furos = 0; if (p.bico !== false) { const a = afinarParaBico(W, t); t = a.cs; ajB.engr = a.engr; ajB.furos = a.furos; } return t; };
    let sc = temMin ? fontScaleBloco(font, 'xzvwnu', ALT * 0.7) : fontScaleNome(font, texto, ALT);
    let txt = mk(sc);
    for (let k = 0; txt && k < 8; k++) { const bb = txt.bounds(); const h = bb.max[1] - bb.min[1]; if (!(h > 0) || Math.abs(h - ALT) < 0.002) break; sc *= ALT / h; txt = mk(sc); }
    if (!txt) throw new Error('A fonte não tem estas letras.');
    // alturas alinhadas às camadas (0,2 + 0,16·n): a troca de cor cai mesmo numa fronteira de camada
    p = { ...p, base: camadaZ(p.base) }; p.relevo = camadaZ(p.base + p.relevo) - p.base;
    if (ajB.engr || ajB.furos) avisos.push(`Letras ajustadas ao bico 0.4${ajB.engr ? ` (engrossadas ${ajB.engr.toFixed(2)} mm)` : ''}${ajB.furos ? ` (${ajB.furos} furo(s) alargado(s))` : ''}.`);
    let base = txt.offset(p.contorno, 'Round', 2, 48).offset(0.8, 'Round').offset(-0.8, 'Round');
    // base sempre cheia por fora; os buracos das letras furam-se no fim (v1.1.1)
    {
      const outer = base.toPolygons().filter(poly => { let a = 0; for (let i = 0; i < poly.length; i++) { const q = poly[i], r = poly[(i + 1) % poly.length]; a += q[0] * r[1] - r[0] * q[1]; } return a > 0; });
      base = new W.CrossSection(outer, 'Positive');
    }
    let partes = base.decompose();
    if (partes.length > 1) {
      // ligar ilhas soltas: casco de cada par vizinho fino
      avisos.push('Algumas letras estavam separadas: a base foi unida automaticamente.');
      const b = base.bounds(); const midY = (b.min[1] + b.max[1]) / 2;
      const ponte = W.CrossSection.square([b.max[0] - b.min[0], Math.max(2, p.altura * 0.18)]).translate([b.min[0], midY - Math.max(1, p.altura * 0.09)]);
      base = base.add(ponte.intersect(base.offset(3).hull())).add(base);
    }
    if (p.argola !== 'nao') {
      const b = base.bounds();
      const esq = p.argola === 'esq';
      const xe = esq ? b.min[0] : b.max[0];
      // altura do centro: meio da base junto ao lado da argola
      const faixa = W.CrossSection.square([3, b.max[1] - b.min[1] + 2]).translate([esq ? xe : xe - 3, b.min[1] - 1]);
      const fb = base.intersect(faixa).bounds();
      const cy = isFinite(fb.min[1]) ? (fb.min[1] + fb.max[1]) / 2 : (b.min[1] + b.max[1]) / 2;
      if (grosso) {
        // Aba integrada boleada: furo Ø3,3 com centro a 2,79 mm da borda exterior (parede 1,14 mm, regra Nelson).
        const re = 3.3 / 2, Re = 2.79;
        const cx = esq ? xe - 1.0 : xe + 1.0;
        base = base.add(W.CrossSection.circle(Re, 64).translate([cx, cy])).subtract(W.CrossSection.circle(re, 48).translate([cx, cy]));
        ctx._furo = W.CrossSection.circle(re + 0.5, 48).translate([cx, cy]);
      } else {
        const { Re, re } = NOME.argola;   // argola fixa Ø7,3 / furo Ø3,95
        let cx = esq ? xe - Re + 1.6 : xe + Re - 1.6;
        const nBase = base.decompose().length;
        for (let k = 0; k < 30; k++) { // aproxima a argola até ficar bem agarrada à base (≥ 1.6 mm)
          const t = base.add(W.CrossSection.circle(Re, 64).translate([cx, cy]));
          const ov = base.intersect(W.CrossSection.circle(Re, 64).translate([cx, cy])).area();
          if (t.decompose().length <= nBase && ov > Re * 2.5) break;
          cx += esq ? 0.4 : -0.4;
        }
        base = base.add(W.CrossSection.circle(Re, 64).translate([cx, cy])).subtract(W.CrossSection.circle(re, 48).translate([cx, cy]));
        ctx._furo = W.CrossSection.circle(re + 0.5, 48).translate([cx, cy]);
      }
    }
    if (p.furos !== false) {
      // buracos das letras (O, A, B, e, a…) = interior fechado do texto menos o próprio texto
      // (fecho de 0,5 mm: em fontes cursivas o «O» quase fecha e o buraco também conta)
      const fechado = txt.offset(0.5, 'Round').offset(-0.5, 'Round').add(txt);
      const outerTxt = fechado.toPolygons().filter(poly => { let a = 0; for (let i = 0; i < poly.length; i++) { const q = poly[i], r = poly[(i + 1) % poly.length]; a += q[0] * r[1] - r[0] * q[1]; } return a > 0; });
      let buracos = new W.CrossSection(outerTxt, 'Positive').subtract(fechado).offset(-0.02).offset(0.02);
      buracos = W.CrossSection.compose(buracos.decompose().filter(c => c.area() > 1.5));
      if (!buracos.isEmpty()) base = base.subtract(buracos);
    }
    let baseM = base.extrude(p.base);
    const txtF = ctx._furo ? txt.subtract(ctx._furo) : txt;
    const BOLEADO = 0.32; // decisão Nelson 2026-12-28: aresta superior boleada um bocadinho, não completamente reta
    let letras = letraChanfrada(W, txtF, p.relevo, BOLEADO).translate([0, 0, p.base]), letrasBase = null;
    // 1.2.5: «Só o topo» (igual ao giratório): as letras contam desde a mesa até ao topo; os últimos «Altura da cor de cima» mm
    // ficam na Cor 1 (entram pela base adentro) e o resto da coluna das letras fica na «Base das letras».
    if (p.modoCor === 'topo') {
      const T = p.base + p.relevo, zt = T - Math.min(p.topoAlt, T - 1);
      const csCol = txtF.intersect(base);
      const col = csCol.extrude(T);
      const cima = W.Manifold.cube([1e4, 1e4, T + 1]).translate([-5e3, -5e3, zt]);
      baseM = baseM.subtract(col);
      letrasBase = col.subtract(cima);
      letras = letraChanfrada(W, csCol, T - zt, BOLEADO).translate([0, 0, zt]); // capa 1,76 com boleado 0,32 no topo
      if (letrasBase.isEmpty()) letrasBase = null;
    }
    return {
      pieces: [{ nome: texto, partes: { base: baseM, letras, letrasBase }, junta: null }],
      info: { 'Altura das letras': (txt.bounds().max[1] - txt.bounds().min[1]).toFixed(2) + ' mm', 'Base': `${p.base.toFixed(1)} mm`, 'Relevo': `${p.relevo.toFixed(1)} mm`, 'Contorno': `${p.contorno.toFixed(1)} mm` },
      avisos, texto, zCor: p.modoCor === 'topo' ? p.base + p.relevo - Math.min(p.topoAlt, p.base + p.relevo - 1) : p.base,
    };
  },
};

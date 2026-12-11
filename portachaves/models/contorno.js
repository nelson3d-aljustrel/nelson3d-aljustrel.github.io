// Modelo: Nome com base a contornar as letras (estilo «Chaveiro de Nome» do Gestor 3D)
import { NOME, textPolys, csFromPolys, fontScale, ring2D, afinarParaBico } from '../core/geom.js';

export default {
  id: 'contorno',
  versao: '1.2.8',
  nome: 'Nome com base de contorno',
  descricao: 'Base que contorna o tipo de letra, com o nome em relevo por cima. Ideal para 2 cores.',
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
    { id: 'altura', nome: 'Altura das letras (fixa, igual para qualquer nome)', unidade: 'mm', min: 8, max: 40, passo: 0.1, valor: NOME.altura },
    { id: 'bico', nome: 'Ajustar letras ao bico 0.4 (traços ≥ 1,2 mm, furos ≥ 1 mm)', tipo: 'bool', valor: true },
    { id: 'contorno', nome: 'Largura do contorno', unidade: 'mm', min: 1, max: 6, passo: 0.1, valor: 2.5 },
    { id: 'base', nome: 'Espessura da base', unidade: 'mm', min: 1.2, max: 5, passo: 0.1, valor: 2.4 },
    { id: 'relevo', nome: 'Altura do relevo', unidade: 'mm', min: 0.4, max: 4, passo: 0.1, valor: 1.0 },
    { id: 'espaco', nome: 'Espaço extra entre letras', unidade: 'mm', min: -3, max: 5, passo: 0.1, valor: 0 },
    { id: 'furos', nome: 'Letras furadas (buracos do A, B, O… abertos de um lado ao outro)', tipo: 'bool', valor: true },
    { id: 'argola', nome: 'Argola', tipo: 'escolha', opcoes: [['esq', 'À esquerda'], ['dir', 'À direita'], ['nao', 'Sem argola']], valor: 'esq' },
    { id: 'modoCor', nome: 'Cor das letras', tipo: 'escolha', opcoes: [['inteira', 'Letra inteira numa cor'], ['topo', 'Só o topo (letras sobre base escura)']], valor: 'inteira' },
    { id: 'topoAlt', nome: 'Altura da cor de cima (modo topo)', unidade: 'mm', min: 1, max: 6, passo: 0.2, valor: 3 },
  ],

  build(ctx, texto, p) {
    const W = ctx.W, font = ctx.font; const avisos = [];
    texto = (texto || '').replace(/\s+/g, ' ').trim();
    if (!texto) throw new Error('Escreve um nome.');
    ctx._furo = null;
    const sc = fontScale(font, p.altura);
    let txt = csFromPolys(W, textPolys(font, texto, sc, p.espaco));
    if (!txt) throw new Error('A fonte não tem estas letras.');
    const ajB = { engr: 0, furos: 0 }; { let cs = txt; if (cs && p.bico !== false) { const a = afinarParaBico(W, cs); cs = a.cs; ajB.engr = Math.max(ajB.engr, a.engr); ajB.furos += a.furos; } txt = cs; }
    if (ajB.engr || ajB.furos) avisos.push(`Letras ajustadas ao bico 0.4${ajB.engr ? ` (engrossadas ${ajB.engr.toFixed(1)} mm)` : ''}${ajB.furos ? ` (${ajB.furos} furo(s) alargado(s))` : ''}.`);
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
      const b = base.bounds(); const { Re, re } = NOME.argola;   // argola fixa Ø7,3 / furo Ø3,95
      const esq = p.argola === 'esq';
      const xe = esq ? b.min[0] : b.max[0];
      // altura do centro: meio da base junto ao lado da argola
      const faixa = W.CrossSection.square([3, b.max[1] - b.min[1] + 2]).translate([esq ? xe : xe - 3, b.min[1] - 1]);
      const fb = base.intersect(faixa).bounds();
      const cy = isFinite(fb.min[1]) ? (fb.min[1] + fb.max[1]) / 2 : (b.min[1] + b.max[1]) / 2;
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
    let letras = txtF.extrude(p.relevo).translate([0, 0, p.base]), letrasBase = null;
    // 1.2.5: «Só o topo» (igual ao giratório): as letras contam desde a mesa até ao topo; os últimos «Altura da cor de cima» mm
    // ficam na Cor 1 (entram pela base adentro) e o resto da coluna das letras fica na «Base das letras».
    if (p.modoCor === 'topo') {
      const T = p.base + p.relevo, zt = T - Math.min(p.topoAlt, T - 1);
      const col = txtF.intersect(base).extrude(T);
      const cima = W.Manifold.cube([1e4, 1e4, T + 1]).translate([-5e3, -5e3, zt]);
      baseM = baseM.subtract(col);
      letrasBase = col.subtract(cima); letras = col.intersect(cima);
      if (letrasBase.isEmpty()) letrasBase = null;
    }
    return {
      pieces: [{ nome: texto, partes: { base: baseM, letras, letrasBase }, junta: null }],
      info: { 'Base': `${p.base.toFixed(1)} mm`, 'Relevo': `${p.relevo.toFixed(1)} mm`, 'Contorno': `${p.contorno.toFixed(1)} mm` },
      avisos, texto,
    };
  },
};

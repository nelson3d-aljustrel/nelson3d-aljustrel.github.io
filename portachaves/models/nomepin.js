// Modelo: Nome pin — base de contorno sem argola, com rebaixo(s) Ø4,5×0,3 nas costas
// para colar o pino standard (fecho borboleta). Nº de pinos automático pela largura:
// ≤55 mm → 1 · 56–110 mm → 2 · >110 mm → 3. Posições validadas dentro do material
// (margem ≥3 mm à orla do rebaixo), deslocadas para o ponto válido mais próximo.
import { textPolys, csFromPolys, fontScaleNome, fontScaleBloco, camadaZ, afinarParaBico } from '../core/geom.js';

const REBAIXO_R = 2.25, REBAIXO_PROF = 0.3, MARGEM = 3, DIST_MIN = 18; // ≥ Ø11,3 do fecho + folga; compatível com o limiar 56 mm (espaçamento 18,7)
export const pinosParaLargura = (largura) => largura <= 55 ? 1 : largura <= 110 ? 2 : 3;

function dentro(polys, x, y) {
  let dentro = false;
  for (const poly of polys) for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) dentro = !dentro;
  }
  return dentro;
}

// Escolhe as posições dos rebaixos sobre a base (CrossSection final, já com furos).
export function posicoesPinos(W, base) {
  const b = base.bounds(); const largura = b.max[0] - b.min[0];
  const alvo = pinosParaLargura(largura);
  const fracoes = alvo === 1 ? [1 / 2] : alvo === 2 ? [1 / 3, 2 / 3] : [1 / 4, 1 / 2, 3 / 4];
  // zona válida para o CENTRO do rebaixo: base erodida de (raio + margem)
  const zona = base.offset(-(REBAIXO_R + MARGEM + 0.05), 'Round').simplify(0.05); // +0,05 compensa a simplificação: margem ≥3 mantém-se
  const polys = zona.isEmpty() ? [] : zona.toPolygons();
  const midY = (b.min[1] + b.max[1]) / 2;
  const escolhidos = [];
  for (const f of fracoes) {
    const nx = b.min[0] + largura * f;
    // candidatos em grelha de 0,5 mm, ordenados: vertical primeiro, depois horizontal
    const cands = [];
    for (let dx = -largura / 2; dx <= largura / 2; dx += 0.5)
      for (let dy = -(b.max[1] - b.min[1]) / 2; dy <= (b.max[1] - b.min[1]) / 2; dy += 0.5)
        cands.push([nx + dx, midY + dy, Math.abs(dx) * 4 + Math.abs(dy)]);
    cands.sort((a, c) => a[2] - c[2]);
    for (const [x, y] of cands) {
      if (!dentro(polys, x, y)) continue;
      if (escolhidos.some(q => Math.hypot(q[0] - x, q[1] - y) < DIST_MIN)) continue;
      escolhidos.push([x, y]); break;
    }
  }
  return { largura, altura: b.max[1] - b.min[1], alvo, posicoes: escolhidos.map(([x, y]) => [x - b.min[0], y - b.min[1]]) }; // posições relativas ao canto inferior esquerdo da base
}

export default {
  id: 'nomepin',
  versao: '1.0.0',
  nome: 'Nome pin',
  descricao: 'Nome em relevo sobre base de contorno, sem argola, com pino(s) atrás para prender na blusa/farda. Ideal para lojas e fardas.',
  maiusculas: false,
  minChars: 1, maxChars: 24,
  fontePadrao: 'Lobster',
  textoPadrao: 'Lena Góis',
  partes: [
    { id: 'base', nome: 'Base (contorno)', slot: 2 },
    { id: 'letras', nome: 'Nome em relevo', slot: 1 },
  ],
  parametros: [
    { id: 'altura', nome: 'Altura total das letras', unidade: 'mm', min: 16, max: 30, passo: 0.1, valor: 25 },
    { id: 'bico', nome: 'Ajustar letras ao bico 0.4 (traços ≥ 1,2 mm, furos ≥ 1 mm)', tipo: 'bool', valor: true },
    { id: 'contorno', nome: 'Largura do contorno', unidade: 'mm', min: 1, max: 6, passo: 0.1, valor: 2.7 },
    { id: 'base', nome: 'Espessura da base', unidade: 'mm', min: 1.2, max: 5, passo: 0.02, valor: 2.44 },
    { id: 'relevo', nome: 'Altura do relevo', unidade: 'mm', min: 0.4, max: 4, passo: 0.02, valor: 0.96 },
    { id: 'espaco', nome: 'Espaço extra entre letras', unidade: 'mm', min: -3, max: 5, passo: 0.1, valor: 0 },
    { id: 'furos', nome: 'Letras furadas (buracos do A, B, O… abertos de um lado ao outro)', tipo: 'bool', valor: true },
  ],

  build(ctx, texto, p) {
    const W = ctx.W, font = ctx.font; const avisos = [];
    texto = (texto || '').replace(/\s+/g, ' ').trim();
    if (!texto) throw new Error('Escreve um nome.');
    const temMin = [...texto].some(ch => ch !== ch.toUpperCase() && ch === ch.toLowerCase());
    const ALT = p.altura; const ajB = { engr: 0, furos: 0 };
    const mk = (s) => { let t = csFromPolys(W, textPolys(font, texto, s, p.espaco)); if (!t) return null; ajB.engr = 0; ajB.furos = 0; if (p.bico !== false) { const a = afinarParaBico(W, t); t = a.cs; ajB.engr = a.engr; ajB.furos = a.furos; } return t; };
    let sc = temMin ? fontScaleBloco(font, 'xzvwnu', ALT * 0.7) : fontScaleNome(font, texto, ALT);
    let txt = mk(sc);
    for (let k = 0; txt && k < 8; k++) { const bb = txt.bounds(); const h = bb.max[1] - bb.min[1]; if (!(h > 0) || Math.abs(h - ALT) < 0.002) break; sc *= ALT / h; txt = mk(sc); }
    if (!txt) throw new Error('A fonte não tem estas letras.');
    p = { ...p, base: camadaZ(p.base) }; p.relevo = camadaZ(p.base + p.relevo) - p.base;
    if (ajB.engr || ajB.furos) avisos.push(`Letras ajustadas ao bico 0.4${ajB.engr ? ` (engrossadas ${ajB.engr.toFixed(2)} mm)` : ''}${ajB.furos ? ` (${ajB.furos} furo(s) alargado(s))` : ''}.`);
    let base = txt.offset(p.contorno, 'Round', 2, 48).offset(0.8, 'Round').offset(-0.8, 'Round');
    {
      const outer = base.toPolygons().filter(poly => { let a = 0; for (let i = 0; i < poly.length; i++) { const q = poly[i], r = poly[(i + 1) % poly.length]; a += q[0] * r[1] - r[0] * q[1]; } return a > 0; });
      base = new W.CrossSection(outer, 'Positive');
    }
    if (base.decompose().length > 1) {
      avisos.push('Algumas letras estavam separadas: a base foi unida automaticamente.');
      const b = base.bounds(); const midY = (b.min[1] + b.max[1]) / 2;
      const ponte = W.CrossSection.square([b.max[0] - b.min[0], Math.max(2, p.altura * 0.18)]).translate([b.min[0], midY - Math.max(1, p.altura * 0.09)]);
      base = base.add(ponte.intersect(base.offset(3).hull())).add(base);
    }
    if (p.furos !== false) {
      const fechado = txt.offset(0.5, 'Round').offset(-0.5, 'Round').add(txt);
      const outerTxt = fechado.toPolygons().filter(poly => { let a = 0; for (let i = 0; i < poly.length; i++) { const q = poly[i], r = poly[(i + 1) % poly.length]; a += q[0] * r[1] - r[0] * q[1]; } return a > 0; });
      let buracos = new W.CrossSection(outerTxt, 'Positive').subtract(fechado).offset(-0.02).offset(0.02);
      buracos = W.CrossSection.compose(buracos.decompose().filter(c => c.area() > 1.5));
      if (!buracos.isEmpty()) base = base.subtract(buracos);
    }
    // pinos: número pela largura, posições validadas, rebaixos subtraídos a z=0 (costas)
    const { largura, altura: alturaBase, alvo, posicoes } = posicoesPinos(W, base);
    const bbBase = base.bounds();
    if (posicoes.length < alvo) avisos.push(`Este nome só leva ${posicoes.length} pino(s) (não coube${alvo - posicoes.length > 1 ? 'ram' : ''} ${alvo} com margem segura).`);
    if (largura > 140) avisos.push('Largura acima de 140 mm: pode ficar pesado para tecido fino.');
    let baseM = base.extrude(p.base);
    for (const [x, y] of posicoes)
      baseM = baseM.subtract(W.CrossSection.circle(REBAIXO_R, 48).translate([bbBase.min[0] + x, bbBase.min[1] + y]).extrude(REBAIXO_PROF));
    const letras = txt.extrude(p.relevo).translate([0, 0, p.base]);
    return {
      pieces: [{ nome: texto, partes: { base: baseM, letras }, junta: null }],
      info: {
        'Largura final': largura.toFixed(1) + ' mm',
        'Pinos atrás': String(posicoes.length),
        'Altura das letras': (txt.bounds().max[1] - txt.bounds().min[1]).toFixed(2) + ' mm',
        'Base': `${p.base.toFixed(1)} mm`, 'Relevo': `${p.relevo.toFixed(1)} mm`, 'Contorno': `${p.contorno.toFixed(1)} mm`,
      },
      avisos, texto, pinos: posicoes.length, pinosAlvo: alvo, largura, alturaBase, posicoesPinos: posicoes,
    };
  },
};

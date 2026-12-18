// Modelo: Nome com gorro de Pai Natal (v1.2.7) — desenho próprio da Nelson 3D.
// Nome cursivo em relevo sobre uma base com contorno, gorro de Pai Natal na primeira letra e furo para a argola.
import * as G from '../core/geom.js';
import { motivos, nomeCursivo } from '../core/natal.js';

export default {
  id: 'gorro', versao: '1.0.0', nome: 'Nome com gorro de Pai Natal',
  descricao: 'Porta-chaves com o nome em letra cursiva sobre uma base, com um gorro de Pai Natal na primeira letra e furo para a argola. Até 3 cores: base branca, nome e gorro vermelhos, pelo branco. Sem suportes.',
  fontePadrao: 'Pacifico', textoPadrao: 'Rita',
  partes: [ { id: 'base', nome: 'Base (contorno)', slot: 1 }, { id: 'nome', nome: 'Nome', slot: 2 }, { id: 'gorro', nome: 'Gorro', slot: 2 }, { id: 'pelo', nome: 'Pelo e pompom do gorro', slot: 1 } ],
  parametros: [
    { id: 'largura', nome: 'Largura do nome', unidade: 'mm', min: 35, max: 90, passo: 1, valor: 60 },
    { id: 'alturaMax', nome: 'Altura máxima do nome', unidade: 'mm', min: 12, max: 35, passo: 1, valor: 24 },
    { id: 'contorno', nome: 'Largura do contorno', unidade: 'mm', min: 1.2, max: 4, passo: 0.1, valor: 2.2 },
    { id: 'base', nome: 'Espessura da base', unidade: 'mm', min: 1.6, max: 4, passo: 0.2, valor: 2.4 },
    { id: 'relevo', nome: 'Relevo do nome e do gorro', unidade: 'mm', min: 0.6, max: 3, passo: 0.2, valor: 1.6 },
    { id: 'gorroTam', nome: 'Tamanho do gorro', unidade: '%', min: 60, max: 150, passo: 5, valor: 100 },
    { id: 'furo', nome: 'Furo para a argola', tipo: 'bool', valor: true },
    { id: 'bico', nome: 'Ajustar letras ao bico 0.4 (traços ≥ 1,2 mm, furos ≥ 1 mm)', tipo: 'bool', valor: true },
  ],
  build(ctx, texto, p) {
    const W = ctx.W, font = ctx.font, M = motivos(W), { circ, uniao, poly } = M, avisos = [];
    texto = String(texto || '').trim().replace(/\n/g, ' '); if (!texto) throw new Error('Escreve um nome.');
    const N = nomeCursivo(W, font, texto, p.largura, p.alturaMax, { geom: G, bico: p.bico }); avisos.push(...N.avisos);
    let nome = N.cs; const nb = nome.bounds(), hN = nb.max[1] - nb.min[1];
    // primeira letra: onde fica o gorro
    const c1 = G.csFromPolys(W, G.textPolys(font, texto[0], G.fontScale(font, 10), 0)); const cAll = G.csFromPolys(W, G.textPolys(font, texto, G.fontScale(font, 10), 0));
    const b1 = c1.bounds(), bA = cAll.bounds(), k = N.k;
    const x1 = nb.min[0] + ((b1.min[0] + b1.max[0]) / 2 - bA.min[0]) * k, y1 = nb.min[1] + (b1.max[1] - bA.min[1]) * k, w1 = Math.max((b1.max[0] - b1.min[0]) * k, hN * 0.45);
    const hs = w1 * 1.05 * p.gorroTam / 100, Q = (pts) => pts.map(([x, y]) => [x * hs, y * hs]);
    const bez = (p0, p1, p2, p3, n = 36) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, u = 1 - t; return [u*u*u*p0[0] + 3*u*u*t*p1[0] + 3*u*t*t*p2[0] + t*t*t*p3[0], u*u*u*p0[1] + 3*u*u*t*p1[1] + 3*u*t*t*p2[1] + t*t*t*p3[1]]; });
    const rot = (cs) => cs.rotate(-14).translate([x1 + hs * 0.05, y1 - hs * 0.12]);
    const corpoPts = [
      ...bez([-0.50, 0.04], [-0.48, 0.28], [-0.42, 0.55], [-0.22, 0.78], 28),
      ...bez([-0.22, 0.78], [-0.02, 0.96], [0.28, 1.02], [0.52, 0.92], 28).slice(1),
      ...bez([0.52, 0.92], [0.72, 0.84], [0.88, 0.70], [0.80, 0.54], 24).slice(1),
      ...bez([0.80, 0.54], [0.70, 0.50], [0.52, 0.58], [0.34, 0.54], 20).slice(1),
      ...bez([0.34, 0.54], [0.22, 0.48], [0.28, 0.22], [0.42, 0.04], 24).slice(1),
    ];
    const corpoG = rot(poly(Q(corpoPts)).offset(-0.35, 'Round', 2, 64).offset(0.35, 'Round', 2, 64));
    const aba = rot(poly(Q([[-0.62, -0.08], [0.56, -0.08], [0.56, 0.16], [-0.62, 0.16]])).offset(hs * 0.07, 'Round', 2, 64));
    const pompom = rot(circ(hs * 0.16, 0.80 * hs, 0.54 * hs, 64));
    // o nome fica por cima de tudo: o gorro e o pelo são recortados à volta das letras e o nome é a camada mais alta
    let pelo = aba.add(pompom).subtract(nome), gorro = corpoG.subtract(aba.add(pompom)).subtract(nome);
    let tudo = uniao([nome, gorro, pelo]);
    let base = tudo.offset(p.contorno, 'Round', 2, 64);
    if (p.furo) {
      const bb = base.bounds(), yc = (nb.min[1] + nb.max[1]) / 2 - hN * 0.05;
      const faixaY = base.intersect(W.CrossSection.square([1e3, 6.0], true).translate([0, yc]));
      const xEsq = faixaY.isEmpty() ? bb.min[0] : faixaY.bounds().min[0];
      let xc = xEsq - 2.0;
      for (let k = 0; k < 25; k++) {
        if (circ(5, xc, yc, 64).intersect(base).area() >= 14) break;
        xc += 0.5;
      }
      base = base.add(circ(5, xc, yc, 64)).add(W.CrossSection.square([6, 6.4], true).translate([xc + 3.0, yc])).subtract(circ(2.3, xc, yc, 48));
    }
    base = base.offset(-0.6, 'Round', 2, 64).offset(0.6, 'Round', 2, 64);
    if (p.furo) { const bb = base.bounds(); }
    const ext = (cs, h, z = 0) => cs.isEmpty() ? null : cs.extrude(h).translate([0, 0, z]);
    const bb = base.bounds();
    return { pieces: [{ nome: texto, partes: { base: ext(base, p.base), nome: ext(nome, p.relevo + 1.0, p.base), gorro: ext(gorro, p.relevo, p.base), pelo: ext(pelo, p.relevo + 0.4, p.base) }, junta: null }], avisos, texto,
      info: { 'Tamanho': `${(bb.max[0] - bb.min[0]).toFixed(0)} × ${(bb.max[1] - bb.min[1]).toFixed(0)} mm`, 'Espessura': `${p.base.toFixed(1)} mm + gorro ${p.relevo.toFixed(1)} mm + nome ${(p.relevo + 1).toFixed(1)} mm` } };
  },
};

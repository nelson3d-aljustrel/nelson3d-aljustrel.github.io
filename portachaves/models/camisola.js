// Modelo: Camisola de Natal com nome (v1.2.7) — desenho próprio da Nelson 3D.
// Silhueta de camisola com argola na gola; renas, ziguezagues, flocos e canelados em relevo, nome em letra de bloco.
import * as G from '../core/geom.js';
import { motivos, nomeCursivo } from '../core/natal.js';

export default {
  id: 'camisola', versao: '1.0.0', nome: 'Camisola de Natal com nome',
  descricao: 'Camisola de Natal (estilo “ugly sweater”) com renas, ziguezagues, flocos e canelados em relevo e o nome em letra de bloco. Ótima a 2 cores (vermelho + branco). Sem suportes.',
  fontePadrao: 'Archivo Black', textoPadrao: 'ALEX',
  partes: [ { id: 'camisola', nome: 'Camisola', slot: 1 }, { id: 'padrao', nome: 'Padrão (renas, ziguezague, canelados)', slot: 2 }, { id: 'nome', nome: 'Nome', slot: 2 } ],
  parametros: [
    { id: 'largura', nome: 'Largura (de manga a manga)', unidade: 'mm', min: 45, max: 90, passo: 1, valor: 62 },
    { id: 'espessura', nome: 'Espessura', unidade: 'mm', min: 2.4, max: 5, passo: 0.2, valor: 3 },
    { id: 'relevo', nome: 'Relevo do padrão e do nome', unidade: 'mm', min: 0.4, max: 2, passo: 0.2, valor: 0.8 },
    { id: 'renas', nome: 'Renas', tipo: 'bool', valor: true },
    { id: 'flocos', nome: 'Flocos de neve', tipo: 'bool', valor: true },
    { id: 'bico', nome: 'Ajustar letras ao bico 0.4 (traços ≥ 1,2 mm, furos ≥ 1 mm)', tipo: 'bool', valor: true },
  ],
  build(ctx, texto, p) {
    const W = ctx.W, font = ctx.font, M = motivos(W), { circ, uniao, por, poly, traco, espelho } = M, avisos = [];
    texto = String(texto || '').trim().replace(/\n/g, ' '); if (!texto) throw new Error('Escreve um nome.');
    const s = p.largura / 2, T = p.espessura, P = (pts) => pts.map(([x, y]) => [x * s, y * s]);
    const meio = [[-0.3, 1.0], [-0.62, 0.9], [-1.0, 0.08], [-0.76, -0.02], [-0.56, 0.42], [-0.56, -0.95]];
    const pts = [...meio, ...meio.slice().reverse().map(([x, y]) => [-x, y]), [0.16, 0.9], [0, 0.86], [-0.16, 0.9]];
    let corpo = poly(P(pts)).offset(-1.2, 'Round').offset(1.2, 'Round');
    const yArg = s * 0.86 + 3.1; corpo = corpo.add(W.CrossSection.square([5.4, 4.4], true).translate([0, s * 0.86])).add(circ(4.2, 0, yArg, 48)).subtract(circ(2.1, 0, yArg, 36));
    const dentro = poly(P(pts)).offset(-1.0, 'Round');
    const d = [];
    // gola canelada
    d.push(traco(P([[-0.3, 0.96], [-0.16, 0.86], [0, 0.82], [0.16, 0.86], [0.3, 0.96]]), 2.2));
    // bainha e punhos canelados (faixas com riscas)
    const riscas = (cs, ang) => { let r = cs; for (let x = -s * 1.2; x < s * 1.2; x += 2.2) r = r.subtract(W.CrossSection.square([0.7, s * 0.5], true).rotate(ang).translate([x, 0]).translate([0, 0])); return r; };
    const bainha = dentro.intersect(W.CrossSection.square([2 * s, 0.13 * s], true).translate([0, -0.88 * s]));
    d.push(riscas(bainha.translate([0, 0.88 * s]), 0).translate([0, -0.88 * s]));
    for (const sx of [1, -1]) { const c = [sx * 0.88 * s, 0.03 * s], ang = Math.atan2(0.03 - 0.62, sx * (0.88 - 0.58)) * 180 / Math.PI;
      let punho = dentro.intersect(W.CrossSection.square([0.15 * s, 0.6 * s], true).rotate(ang).translate([c[0] - Math.cos(ang * Math.PI / 180) * 0.06 * s, c[1] - Math.sin(ang * Math.PI / 180) * 0.06 * s]));
      punho = punho.translate([-c[0], -c[1]]).rotate(-ang); punho = riscas(punho.rotate(90), 0).rotate(-90).rotate(ang).translate(c); d.push(punho); }
    // renas frente a frente
    if (p.renas) { const r = M.rena(s * 0.42); d.push(espelho(r).translate([-0.28 * s, 0.3 * s]), r.translate([0.28 * s, 0.3 * s])); }
    // ziguezagues
    const zig = (y, amp) => { const q = []; for (let x = -0.52, i = 0; x <= 0.521; x += 0.08, i++) q.push([x * s, y * s + (i % 2 ? amp : -amp)]); return traco(q, 1.2); };
    d.push(zig(0.17, 1.4), zig(-0.62, 1.4));
    if (p.flocos) { for (const [x, y, r] of [[-0.8, 0.32, 0.09], [0.8, 0.32, 0.09], [-0.38, -0.75, 0.07], [0.38, -0.75, 0.07], [0, -0.75, 0.07], [0, 0.62, 0.08]]) d.push(por(M.floco(r * s), x * s, y * s)); }
    const N = nomeCursivo(W, font, texto, s * 0.98, s * 0.3, { geom: G, bico: p.bico }); avisos.push(...N.avisos);
    let nome = N.cs.translate([0, -0.22 * s]).intersect(dentro);
    let padrao = uniao(d).intersect(dentro).subtract(nome.offset(0.8, 'Round'));
    const ext = (cs, h, z = 0) => cs.isEmpty() ? null : cs.extrude(h).translate([0, 0, z]);
    const bb = corpo.bounds();
    return { pieces: [{ nome: texto, partes: { camisola: ext(corpo, T), padrao: ext(padrao, p.relevo, T), nome: ext(nome, p.relevo, T) }, junta: null }], avisos, texto,
      info: { 'Tamanho': `${(bb.max[0] - bb.min[0]).toFixed(0)} × ${(bb.max[1] - bb.min[1]).toFixed(0)} mm`, 'Espessura': `${T.toFixed(1)} mm + relevo ${p.relevo.toFixed(1)} mm` } };
  },
};

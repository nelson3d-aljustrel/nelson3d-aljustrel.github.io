// Modelo: Bola de Natal giratória (v1.2.10) — desenho próprio da Nelson 3D.
// Imprime já montada (print-in-place): 3 aros, uns dentro dos outros, como um giroscópio.
// O aro de fora tem a argola; o do meio roda no eixo vertical; o de dentro (com a placa do nome) roda no eixo horizontal.
// Nas faces dos aros: estrelas, flocos, azevinho e sinos em relevo, na mesma cor do nome.
// Os 3 aros saem como peças com juntas, para «Testar articulação» os rodar na pré-visualização.
import * as G from '../core/geom.js';
import { motivos, nomeCursivo } from '../core/natal.js';

export default {
  id: 'bola_giratoria', versao: '1.1.1', nome: 'Bola de Natal giratória',
  descricao: 'Bola giratória com 3 aros (como um giroscópio) e o nome ao centro; estrelas, flocos, azevinho e sinos visíveis dos dois lados (em cima em relevo, em baixo embutidos à face da cama), na cor do nome. Imprime deitada, já montada, sem suportes (folga 0,6 mm). Em «Testar articulação», os aros rodam na pré-visualização. Depois de imprimir, rodar os aros com cuidado para soltar os pinos.',
  fontePadrao: 'Pacifico', textoPadrao: 'Ana',
  partes: [ { id: 'aneis', nome: 'Aros (os 3)', slot: 1 }, { id: 'placa', nome: 'Placa do nome', slot: 1 }, { id: 'nome', nome: 'Nome e relevos de Natal', slot: 2 } ],
  parametros: [
    { id: 'diametro', nome: 'Diâmetro da bola', unidade: 'mm', min: 70, max: 110, passo: 1, valor: 90 },
    { id: 'espessura', nome: 'Espessura', unidade: 'mm', min: 5.6, max: 8, passo: 0.1, valor: 6.5 },
    { id: 'folga', nome: 'Folga entre peças', unidade: 'mm', min: 0.4, max: 1, passo: 0.05, valor: 0.6 },
    { id: 'relevo', nome: 'Relevo do nome e dos enfeites', unidade: 'mm', min: 0.6, max: 1.6, passo: 0.2, valor: 0.8 },
    { id: 'enfeites', nome: 'Enfeites nos aros (estrelas, flocos, azevinho, sinos)', tipo: 'bool', valor: true },
    { id: 'bico', nome: 'Ajustar letras ao bico 0.4 (traços ≥ 1,2 mm, furos ≥ 1 mm)', tipo: 'bool', valor: true },
  ],
  build(ctx, texto, p) {
    const W = ctx.W, font = ctx.font, M = motivos(W), { circ, poly, uniao } = M, avisos = [];
    texto = String(texto || '').trim().replace(/\n/g, ' '); if (!texto) throw new Error('Escreve um nome.');
    const R = p.diametro / 2, T = p.espessura, g = p.folga, z0 = T / 2, rel = p.relevo;
    const fr = Math.min(1.4, T * 0.22, 1.4);
    // folga extra para a rotação (o canto do aro afasta-se do eixo quando roda)
    const extra = (r) => Math.sqrt(r * r + (z0 + rel) ** 2) - r + 0.05;
    const k = R / 45, a1 = 10.2 * k, a2 = 9.6 * k, a3 = 9.2 * k;
    const r1o = R, r1i = R - a1;
    const r2o = r1i - g - extra(r1i), r2i = r2o - a2;
    const r3o = r2i - g - extra(r2i), r3i = r3o - a3;
    const anel = (ro, ri) => circ(ro, 0, 0, 180).subtract(circ(ri, 0, 0, 180));
    let c1 = anel(r1o, r1i).add(circ(4.8, 0, R + 2.8, 48).subtract(circ(2.3, 0, R + 2.8, 32))).add(W.CrossSection.square([5, 3.4], true).translate([0, R]));
    const c2 = anel(r2o, r2i), c3 = anel(r3o, r3i);
    // placa do nome no aro de dentro
    const hp = r3i * 0.84;
    const placa = W.CrossSection.square([2 * r3o, hp], true).intersect(circ(r3o - a3 * 0.5, 0, 0, 180)).subtract(c3);
    const N = nomeCursivo(W, font, texto, 2 * r3i * 0.88, hp * 0.8, { geom: G, bico: p.bico }); avisos.push(...N.avisos);
    const nomePlaca = N.cs.intersect(placa.offset(-0.8));
    let relevo = nomePlaca;
    // enfeites em relevo nas faces dos 3 aros (longe dos pinos e da argola)
    const ens1 = [], ens2 = [], ens3 = [];
    if (p.enfeites) {
      const centrar = (cs) => { const b = cs.bounds(); return cs.translate([-(b.min[0] + b.max[0]) / 2, -(b.min[1] + b.max[1]) / 2]); };
      const tam = (cs, t) => { const b = cs.bounds(); const s = t / Math.max(b.max[0] - b.min[0], b.max[1] - b.min[1]); return centrar(cs.scale([s, s])); };
      const tipos = [(t) => tam(M.estrela(1, 0.5, 5, 90), t), (t) => tam(M.floco(12, 2.2), t), (t) => tam(M.azevinho(12).add(M.azevinho(12).rotate(140)).add(circ(2.0, 0, 0, 24)).add(circ(2.0, 2.2, 2.6, 24)), t), (t) => tam(M.sino(12), t)];
      const pores = (ens, ro, ri, angs, off) => { const rm = (ro + ri) / 2, t = Math.min(Math.max(7, ro - ri - 1.0), 9); const dentroAro = anel(ro - 0.45, ri + 0.45);
        angs.forEach((a, i) => { const m = tipos[(i + off) % 4](t).rotate(a - 90).translate([rm * Math.cos(a * Math.PI / 180), rm * Math.sin(a * Math.PI / 180)]); ens.push(m.intersect(dentroAro)); }); };
      pores(ens1, r1o, r1i, [35, 145, 215, 325], 0);
      pores(ens2, r2o, r2i, [45, 135, 225, 315], 1);
      pores(ens3, r3o, r3i, [55, 125, 235, 305], 2);
      relevo = relevo.add(uniao([...ens1, ...ens2, ...ens3]));
    }
    // pinos em gota (bico para baixo, a 45°) e furos em gota (bico para cima, com tampa): imprimem sem suportes
    const rp = 1.3, rq = 2.2;
    const pino = circ(rp, 0, 0, 32).add(poly([[-rp * Math.SQRT1_2, -rp * Math.SQRT1_2], [0, -rp * Math.SQRT2], [rp * Math.SQRT1_2, -rp * Math.SQRT1_2]]).offset(0.001));
    const furo = pino.offset(g, 'Round').add(poly([[-(rp + g) * Math.SQRT1_2, (rp + g) * Math.SQRT1_2], [0, (rp + g) * Math.SQRT2], [(rp + g) * Math.SQRT1_2, (rp + g) * Math.SQRT1_2]]))
      .intersect(W.CrossSection.square([10, 2 * (rp + g) * 1.2], true));
    // perfil desenhado em (u = lado, v = altura) e estendido ao longo do eixo Y ou X
    const aoLongoY = (cs, y0, y1) => cs.extrude(y1 - y0).rotate([90, 0, 0]).translate([0, y1, z0]);
    const aoLongoX = (cs, x0, x1) => cs.extrude(x1 - x0).rotate([90, 0, 0]).rotate([0, 0, 90]).translate([x0, 0, z0]);
    // topo boleado (fundo plano na cama): recorte progressivo das arestas de cima
    const boleado = (cs, h) => { let m = cs.extrude(h - fr); const n = 14;
      for (let i = 1; i <= n; i++) { const a0 = (i - 1) / n * Math.PI / 2, a1 = i / n * Math.PI / 2;
        const r0 = fr * (1 - Math.cos(a0)), z0 = h - fr + fr * Math.sin(a0), z1 = h - fr + fr * Math.sin(a1);
        m = m.add(cs.offset(-r0, 'Round', 2, 48).extrude(Math.max(0.02, z1 - z0)).translate([0, 0, z0])); }
      return m; };
    let m1 = boleado(c1, T), m2 = boleado(c2, T), m3 = boleado(c3, T);
    // aro do meio ↔ aro de fora: pinos no eixo Y (em cima e em baixo), presos ao aro do meio
    for (const s of [1, -1]) { const A = r2o - 1.0, B = r1i + rq;
      m2 = m2.add(s > 0 ? aoLongoY(pino, A, B) : aoLongoY(pino, -B, -A));
      const F0 = r1i - 0.3, F1 = r1i + rq + g; m1 = m1.subtract(s > 0 ? aoLongoY(furo, F0, F1) : aoLongoY(furo, -F1, -F0)); }
    // aro de dentro ↔ aro do meio: pinos no eixo X (dos lados), presos ao aro de dentro
    for (const s of [1, -1]) { const A = r3o - 1.0, B = r2i + rq;
      m3 = m3.add(s > 0 ? aoLongoX(pino, A, B) : aoLongoX(pino, -B, -A));
      const F0 = r2i - 0.3, F1 = r2i + rq + g; m2 = m2.subtract(s > 0 ? aoLongoX(furo, F0, F1) : aoLongoX(furo, -F1, -F0)); }
    const placaM = boleado(placa, T);
    // dois lados, sem suportes: em cima o relevo é saliente; em baixo o mesmo desenho (espelhado) fica embutido à face da cama
    const baixo = relevo.mirror([1, 0]);
    const bolsa = baixo.offset(0.08, 'Round', 2, 24).extrude(rel + 0.02).translate([0, 0, -0.01]);
    m1 = m1.subtract(bolsa); m2 = m2.subtract(bolsa); m3 = m3.subtract(bolsa);
    const camada = (lista, extra) => {
      const cs = extra ? (lista.length ? uniao(lista).add(extra) : extra) : (lista.length ? uniao(lista) : null);
      if (!cs) return null;
      const b = cs.mirror([1, 0]);
      return cs.extrude(rel).translate([0, 0, T]).add(b.extrude(rel));
    };
    const bb = c1.bounds();
    avisos.push('Imprime deitada e sem suportes: em cima o nome e os enfeites saem em relevo; em baixo o mesmo desenho fica embutido (à face da cama). Depois de imprimir, rodar os aros com cuidado para soltar os pinos.');
    // 3 peças com juntas: «Testar articulação» roda o aro do meio no eixo Y (vertical ao pendurar) e o de dentro no eixo X.
    return { pieces: [
      { nome: 'Aro de fora', partes: { aneis: m1, nome: camada(ens1) }, junta: null },
      { nome: 'Aro do meio', partes: { aneis: m2, nome: camada(ens2) }, junta: { pivo: [0, 0, z0], eixo: [0, 1, 0] } },
      { nome: 'Aro de dentro', partes: { aneis: m3, placa: placaM.subtract(bolsa), nome: camada(ens3, nomePlaca) }, junta: { pivo: [0, 0, z0], eixo: [1, 0, 0] } },
    ], avisos, texto, ignorarSoltas: true,
      info: { 'Tamanho': `${(bb.max[0] - bb.min[0]).toFixed(0)} × ${(bb.max[1] - bb.min[1]).toFixed(0)} mm`, 'Espessura': `${T.toFixed(1)} mm + relevo ${rel.toFixed(1)} mm em cima (em baixo fica embutido)`, 'Folga': `${g.toFixed(2)} mm` } };
  },
};

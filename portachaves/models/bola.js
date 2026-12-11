// Modelo: Bola de Natal com nome (v1.2.7) — desenho próprio da Nelson 3D.
// Aro fino com argola (ou laço / orelhas) em cima, nome grande em letra cursiva a tocar no aro dos dois lados,
// e motivos recortados à escolha (sino, laço, montanhas, rena, flocos, boneco de neve, estrelas).
// Uma peça só, plana, sem suportes. Aro, decoração e nome são partes separadas (cada uma pode ter a sua cor).
import * as G from '../core/geom.js';
import { motivos, nomeCursivo } from '../core/natal.js';

export default {
  id: 'bola',
  versao: '1.0.0',
  nome: 'Bola de Natal com nome',
  descricao: 'Bola de Natal plana com aro fino, nome grande em letra cursiva e motivos recortados (sino, laço, montanhas, rena, flocos, boneco de neve ou estrelas). Uma peça só, sem suportes.',
  fontePadrao: 'Pacifico',
  textoPadrao: 'Lucas',
  partes: [
    { id: 'aro', nome: 'Aro e argola', slot: 1 },
    { id: 'decoracao', nome: 'Decoração (motivos)', slot: 1 },
    { id: 'nome', nome: 'Nome', slot: 2 },
  ],
  parametros: [
    { id: 'tema', nome: 'Decoração', tipo: 'escolha', opcoes: [['sino', 'Sino, ramo e estrela'], ['laco', 'Laço, poinsétia e coração'], ['montanhas', 'Montanhas e pinheiros'], ['rena', 'Rena, ramo de bagas e estrela'], ['flocos', 'Flocos de neve'], ['boneco', 'Boneco de neve e pinheiro'], ['estrelas', 'Estrelas']], valor: 'sino' },
    { id: 'topo', nome: 'Em cima', tipo: 'escolha', opcoes: [['auto', 'Automático (laço no tema do laço)'], ['argola', 'Argola'], ['laco', 'Laço'], ['orelhas', 'Orelhas de laço']], valor: 'auto' },
    { id: 'diametro', nome: 'Diâmetro da bola', unidade: 'mm', min: 50, max: 100, passo: 1, valor: 80 },
    { id: 'espessura', nome: 'Espessura', unidade: 'mm', min: 2.4, max: 5, passo: 0.2, valor: 3 },
    { id: 'aro', nome: 'Largura do aro', unidade: 'mm', min: 2, max: 6, passo: 0.1, valor: 3 },
    { id: 'tamNome', nome: 'Tamanho do nome', unidade: '%', min: 60, max: 110, passo: 1, valor: 100 },
    { id: 'relevoNome', nome: 'Nome mais alto (relevo)', unidade: 'mm', min: 0, max: 2, passo: 0.2, valor: 0 },
    { id: 'relevoDeco', nome: 'Decoração mais alta (relevo)', unidade: 'mm', min: 0, max: 2, passo: 0.2, valor: 0 },
    { id: 'bico', nome: 'Ajustar letras ao bico 0.4 (traços ≥ 1,2 mm, furos ≥ 1 mm)', tipo: 'bool', valor: true },
  ],

  build(ctx, texto, p) {
    const W = ctx.W, font = ctx.font; const avisos = []; const M = motivos(W); const { circ, seg, traco, uniao, por, poly } = M;
    texto = String(texto || '').trim(); if (!texto) throw new Error('Escreve um nome.');
    const R = p.diametro / 2, a = p.aro, Ri = R - a, T = p.espessura, u = Ri;
    const disco = circ(Ri + 0.02, 0, 0, 160), dentro = circ(Ri + a * 0.5, 0, 0, 160);
    let aro = circ(R, 0, 0, 160).subtract(circ(Ri, 0, 0, 160));
    const topo = p.topo === 'auto' ? (p.tema === 'laco' ? 'laco' : 'argola') : p.topo;
    if (topo === 'argola') aro = aro.add(uniao([C2(W, 0, R + 2.6, 4.4, 2.1), W.CrossSection.square([4.6, 4], true).translate([0, R - 0.6])]));
    else if (topo === 'laco') aro = aro.add(M.laco(R * 0.95).translate([0, R + R * 0.02]));
    else { const orelha = (sx) => { const o = poly(Array.from({ length: 40 }, (_, i) => { const t = i / 40 * 2 * Math.PI; return [R * 0.2 * Math.cos(t), R * 0.17 * Math.sin(t)]; })).rotate(sx * 35).translate([sx * R * 0.24, R * 1.0]);
        return o.subtract(o.offset(-a, 'Round')).subtract(circ(R - 0.3, 0, 0, 160)); };
      aro = aro.add(orelha(1)).add(orelha(-1)).add(W.CrossSection.square([R * 0.16, R * 0.12], true).translate([0, R * 1.0])).subtract(circ(1.6, 0, R * 1.0, 24)); }
    // nome
    const yN = { sino: 0.02, laco: 0.04, montanhas: -0.02, rena: 0.06, flocos: 0.0, boneco: 0.3, estrelas: 0.28 }[p.tema] * u;
    const larg = 2 * Math.sqrt(Ri * Ri - yN * yN) + a * 0.9;
    const hMax = u * 0.74 * p.tamNome / 100;
    const N = nomeCursivo(W, font, texto, larg * p.tamNome / 100, hMax, { geom: G, bico: p.bico });
    avisos.push(...N.avisos);
    let nome = N.cs.offset(0.45, 'Round').translate([0, yN]).intersect(circ(R - 0.3, 0, 0, 160));
    if (nome.intersect(aro).area() < 1) { const b = nome.bounds(), hb = b.max[1] - b.min[1];
      for (const sx of [-1, 1]) { const x0 = sx < 0 ? b.min[0] : b.max[0] - 2; const tira = nome.intersect(W.CrossSection.square([2, hb + 2]).translate([x0, b.min[1] - 1]));
        if (tira.isEmpty()) continue; const tb = tira.bounds(), yc = Math.max(b.min[1] + 1, Math.min((tb.min[1] + tb.max[1]) / 2, b.max[1] - 1));
        const xa = sx < 0 ? -R : b.max[0] - 1, xb = sx < 0 ? b.min[0] + 1 : R;
        nome = nome.add(W.CrossSection.square([xb - xa, 1.8]).translate([xa, yc - 0.9]).intersect(dentro)); }
      const Ln = M.ligar(aro, nome, 2.0); if (Ln.pontes) nome = nome.add(Ln.pontes.intersect(dentro)); }
    // decoração do tema
    const d = [];
    const pinheiroEm = (x, y0, h) => M.pinheiro(h).translate([x, y0]);
    if (p.tema === 'sino') {
      d.push(M.ramoPinheiro(0, 0, u * 0.9, 205, 62, u * 0.13));
      d.push(por(M.sino(u * 0.38), -u * 0.3, u * 0.5, -15));
      d.push(circ(u * 0.045, -u * 0.06, u * 0.6, 24), circ(u * 0.045, 0.0, u * 0.53, 24), circ(u * 0.045, -u * 0.1, u * 0.5, 24));
      d.push(por(M.estrela8(u * 0.24), u * 0.5, u * 0.5, 8));
      const cc = [u * 0.15, -u * 1.85], rc = u * 1.15; const colina = disco.intersect(circ(rc, cc[0], cc[1], 160)).subtract(traco(M.arco(cc[0], cc[1] + 2.5, rc - 4.5, 108, 75, 24), 0.9));
      d.push(colina);
      d.push(pinheiroEm(-u * 0.58, -u * 0.62, u * 0.42), pinheiroEm(-u * 0.32, -u * 0.72, u * 0.32));
    } else if (p.tema === 'laco') {
      d.push(M.ramoPinheiro(0, 0, u * 0.88, 182, 112, u * 0.12));
      d.push(circ(u * 0.04, -u * 0.62, u * 0.42, 24), circ(u * 0.04, -u * 0.55, u * 0.36, 24));
      d.push(traco([[u * 0.45, u * 0.88], [u * 0.45, u * 0.62]], 1.0), por(M.coracao(u * 0.17), u * 0.45, u * 0.55));
      d.push(traco([[u * 0.7, u * 0.7], [u * 0.7, u * 0.42]], 1.0), por(M.estrela(u * 0.1, u * 0.045, 5), u * 0.7, u * 0.36));
      d.push(por(M.poinsetia(u * 0.36), u * 0.3, -u * 0.6, 10));
      d.push(por(M.azevinho(u * 0.28), u * 0.02, -u * 0.68, 195), por(M.azevinho(u * 0.26), u * 0.6, -u * 0.5, 30), por(M.folha(u * 0.25, 0.22), u * 0.55, -u * 0.72, -20));
      d.push(circ(u * 0.04, u * 0.02, -u * 0.52, 24), circ(u * 0.04, u * 0.1, -u * 0.47, 24));
    } else if (p.tema === 'montanhas') {
      d.push(M.montanhas(u * 2.1, u * 0.62).translate([0, u * 0.28]).intersect(dentro));
      for (const [x, h] of [[-0.78, 0.4], [-0.6, 0.46], [-0.4, 0.34], [-0.2, 0.42], [0.0, 0.32], [0.2, 0.44], [0.4, 0.34], [0.6, 0.46], [0.78, 0.4]]) d.push(pinheiroEm(x * u, -Math.sqrt(Math.max(0, 1 - x * x)) * u * 0.98, h * u).intersect(dentro));
    } else if (p.tema === 'rena') {
      const ramo = M.arco(u * 0.25, -u * 0.05, u * 0.85, 175, 112, 9);
      d.push(M.ramoBagas(ramo, u * 0.2, 0));
      d.push(por(M.estrela8(u * 0.24), u * 0.52, u * 0.48, 0));
      d.push(por(M.rena(u * 0.62), -u * 0.02, -u * 0.9));
      d.push(pinheiroEm(-u * 0.5, -u * 0.86, u * 0.4).intersect(dentro), pinheiroEm(-u * 0.3, -u * 0.95, u * 0.3).intersect(dentro), pinheiroEm(u * 0.5, -u * 0.86, u * 0.4).intersect(dentro), pinheiroEm(u * 0.3, -u * 0.95, u * 0.3).intersect(dentro));
    } else if (p.tema === 'flocos') {
      for (const [x, y, r, rot] of [[-0.45, 0.6, 0.3, 10], [0.15, 0.68, 0.2, 0], [0.62, 0.45, 0.24, 20], [0.78, -0.3, 0.18, 5], [-0.62, -0.52, 0.22, 15], [-0.05, -0.68, 0.28, 0], [0.45, -0.62, 0.16, 30]])
        d.push(por(M.floco(r * u), x * u, y * u, rot));
    } else if (p.tema === 'boneco') {
      d.push(por(M.boneco(u * 0.95), -u * 0.36, -u * 0.93));
      d.push(pinheiroEm(u * 0.36, -u * 0.86, u * 0.85).intersect(dentro));
      for (const [x, y, r] of [[0.02, -0.5, 0.12], [-0.72, -0.25, 0.1], [0.78, -0.2, 0.1]]) d.push(por(M.floco(r * u), x * u, y * u));
    } else if (p.tema === 'estrelas') {
      for (const [x, y, r, rot] of [[0, -0.55, 0.3, 90], [-0.5, -0.45, 0.18, 80], [0.5, -0.45, 0.18, 100], [-0.25, -0.15, 0.1, 90], [0.25, -0.15, 0.1, 90], [-0.7, 0.05, 0.08, 90], [0.7, 0.05, 0.08, 90]])
        d.push(por(M.estrela(r * u, r * u * 0.45, 5, rot), x * u, y * u));
    }
    let deco = uniao(d).intersect(circ(R - 0.2, 0, 0, 160)).subtract(nome.offset(0.01));
    // tudo numa peça: ilhas soltas ligadas ao aro/nome por pontes finas
    const base = aro.add(nome);
    const L = M.ligar(base, deco, 1.4);
    if (L.pontes) { deco = deco.add(L.pontes.subtract(nome).intersect(circ(R - 0.2, 0, 0, 160))); avisos.push('Alguns motivos foram ligados ao aro por pontes finas.'); }
    deco = deco.subtract(nome); aro = aro.subtract(nome).subtract(deco);
    const ext = (cs, extra) => cs.isEmpty() ? null : cs.extrude(T + extra);
    return { pieces: [{ nome: texto, partes: { aro: ext(aro, 0), decoracao: ext(deco, p.relevoDeco), nome: ext(nome, p.relevoNome) }, junta: null }], avisos, texto,
      info: { 'Diâmetro': `${p.diametro} mm`, 'Espessura': `${T.toFixed(1)} mm`, 'Aro': `${a.toFixed(1)} mm` } };
  },
};
function C2(W, x, y, R, r) { return W.CrossSection.circle(R, 48).subtract(W.CrossSection.circle(r, 32)).translate([x, y]); }

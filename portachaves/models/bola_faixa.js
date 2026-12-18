// Modelo: Bola de Natal com faixa (v1.2.7) — desenho próprio da Nelson 3D.
// Aro largo com laço em cima, floco e pinheiro na metade de cima, faixa horizontal com o nome em relevo.
import * as G from '../core/geom.js';
import { motivos, nomeCursivo } from '../core/natal.js';

export default {
  id: 'bola_faixa', versao: '1.0.0', nome: 'Bola de Natal com faixa e nome',
  descricao: 'Aro com laço em cima, floco de neve e pinheiro em cima e uma faixa ao meio com o nome em relevo (bom para 2 cores: corpo branco, nome vermelho). Sem suportes.',
  fontePadrao: 'Pacifico', textoPadrao: 'Maria',
  partes: [ { id: 'corpo', nome: 'Aro, laço e faixa', slot: 1 }, { id: 'decoracao', nome: 'Floco e pinheiro', slot: 1 }, { id: 'nome', nome: 'Nome (em relevo)', slot: 2 } ],
  parametros: [
    { id: 'diametro', nome: 'Diâmetro da bola', unidade: 'mm', min: 50, max: 100, passo: 1, valor: 75 },
    { id: 'espessura', nome: 'Espessura', unidade: 'mm', min: 2.4, max: 5, passo: 0.2, valor: 3 },
    { id: 'aro', nome: 'Largura do aro', unidade: 'mm', min: 2.5, max: 8, passo: 0.1, valor: 4.5 },
    { id: 'faixa', nome: 'Altura da faixa', unidade: '%', min: 25, max: 50, passo: 1, valor: 36 },
    { id: 'relevo', nome: 'Relevo do nome', unidade: 'mm', min: 0.6, max: 2, passo: 0.2, valor: 1 },
    { id: 'metadeBaixo', nome: 'Em baixo', tipo: 'escolha', opcoes: [['aberto', 'Aberto'], ['estrelas', 'Estrelas'], ['flocos', 'Flocos']], valor: 'aberto' },
    { id: 'bico', nome: 'Ajustar letras ao bico 0.4 (traços ≥ 1,2 mm, furos ≥ 1 mm)', tipo: 'bool', valor: true },
  ],
  build(ctx, texto, p) {
    const W = ctx.W, font = ctx.font, M = motivos(W), { circ, uniao, por, poly } = M, avisos = [];
    texto = String(texto || '').trim(); if (!texto) throw new Error('Escreve um nome.');
    const R = p.diametro / 2, a = p.aro, Ri = R - a, T = p.espessura, u = Ri, dentro = circ(Ri + a * 0.5, 0, 0, 160);
    const hb = 2 * R * p.faixa / 100, yb = -R * 0.06;
    // faixa com pontas em V que saem um pouco do aro
    const xf = R + 4, n = hb * 0.35;
    const faixa = poly([[-xf, yb - hb / 2], [xf, yb - hb / 2], [xf - n, yb], [xf, yb + hb / 2], [-xf, yb + hb / 2], [-xf + n, yb]]).offset(-0.6, 'Round').offset(0.6, 'Round');
    let corpo = circ(R, 0, 0, 160).subtract(circ(Ri, 0, 0, 160)).add(faixa).add(M.laco(R * 0.9).translate([0, R * 1.02]));
    const N = nomeCursivo(W, font, texto, 2 * R * 0.86, hb * 0.78, { geom: G, bico: p.bico }); avisos.push(...N.avisos);
    let nome = N.cs.translate([0, yb]).intersect(faixa.offset(-0.8));
    const d = [por(M.floco(u * 0.27), -u * 0.42, u * 0.5, 0), M.pinheiro(u * 0.62).translate([u * 0.4, yb + hb / 2 - 0.5])];
    for (const [x, y, r] of [[0.05, 0.62, 0.05], [0.12, 0.42, 0.035], [0.75, 0.42, 0.04], [-0.1, 0.78, 0.035]]) d.push(circ(r * u, x * u, y * u, 20));
    if (p.metadeBaixo === 'estrelas') for (const [x, y, r] of [[0, -0.7, 0.18], [-0.42, -0.55, 0.11], [0.42, -0.55, 0.11]]) d.push(por(M.estrela(r * u, r * u * 0.45, 5, 90), x * u, y * u));
    if (p.metadeBaixo === 'flocos') for (const [x, y, r] of [[0, -0.66, 0.2], [-0.5, -0.5, 0.13], [0.5, -0.5, 0.13]]) d.push(por(M.floco(r * u), x * u, y * u));
    let deco = uniao(d).intersect(dentro).subtract(corpo);
    const L = M.ligar(corpo, deco, 1.6); if (L.pontes) { deco = deco.add(L.pontes.intersect(dentro).subtract(corpo)); }
    { const uAll = corpo.add(deco).decompose(); if (uAll.length > 1) { uAll.sort((a, b) => b.area() - a.area()); deco = deco.intersect(uAll[0]); } }
    const ext = (cs, h, z = 0) => cs.isEmpty() ? null : cs.extrude(h).translate([0, 0, z]);
    const bb = corpo.bounds();
    return { pieces: [{ nome: texto, partes: { corpo: ext(corpo, T), decoracao: ext(deco, T), nome: ext(nome, p.relevo, T) }, junta: null }], avisos, texto,
      info: { 'Tamanho': `${(bb.max[0] - bb.min[0]).toFixed(0)} × ${(bb.max[1] - bb.min[1]).toFixed(0)} mm`, 'Espessura': `${T.toFixed(1)} mm + nome ${p.relevo.toFixed(1)} mm` } };
  },
};

import { corUnica } from './geom.js';
// Executa um modelo e junta as peças por parte (para exportar e mostrar)
export function defaultsOf(model) { const o = {}; for (const p of model.parametros) o[p.id] = p.valor; return o; }

export function limpar(W, m, minVol = 0.5) {
  if (!m || m.isEmpty()) return null;
  const comps = m.decompose().filter(c => c.volume() > minVol);
  if (!comps.length) return null;
  const r = comps.length === 1 ? comps[0] : W.Manifold.compose(comps);
  return r.simplify(0.002);
}

export function runModel(ctx, model, texto, params) {
  const p = Object.assign(defaultsOf(model), params || {});
  const t0 = Date.now();
  const res = model.build(ctx, texto, p);
  const W = ctx.W;
  // v3.0: troca de cor única (modelos com «Só o topo»): nada da cor da base acima de res.zCor
  if (typeof res.zCor === 'number' && p.modoCor === 'topo') for (const pc of res.pieces) corUnica(W, pc.partes, res.zCor, res.topoId || 'letras');
  // centrar em XY e pousar em Z=0
  const all = [];
  for (const pc of res.pieces) for (const k in pc.partes) if (pc.partes[k] && !pc.partes[k].isEmpty()) all.push(pc.partes[k]);
  const bb = W.Manifold.compose(all).boundingBox();
  const dx = -(bb.min[0] + bb.max[0]) / 2, dy = -(bb.min[1] + bb.max[1]) / 2, dz = -bb.min[2];
  for (const pc of res.pieces) {
    // 4.3.13: modelos com letras finas (Marco N2) baixam o volume mínimo do componente
    for (const k in pc.partes) { const m = limpar(W, pc.partes[k], res.minVolComponente ?? 0.5); pc.partes[k] = m ? m.translate([dx, dy, dz]) : null; }
    if (pc.junta) pc.junta.pivo = [pc.junta.pivo[0] + dx, pc.junta.pivo[1] + dy, pc.junta.pivo[2] + dz];
  }
  const partes = {};
  for (const def of model.partes) {
    const l = res.pieces.map(pc => pc.partes[def.id]).filter(Boolean);
    partes[def.id] = l.length ? W.Manifold.compose(l) : null;
  }
  const size = [bb.max[0] - bb.min[0], bb.max[1] - bb.min[1], bb.max[2] - bb.min[2]];
  return { ...res, partes, size, ms: Date.now() - t0, params: p };
}

// Mede a folga mínima entre peças vizinhas (deve ser > 0 para peças móveis)
export function folgas(ctx, res, alcance = 1.5) {
  const W = ctx.W; const out = [];
  const solids = res.pieces.map(pc => W.Manifold.union(Object.values(pc.partes).filter(Boolean)));
  for (let i = 0; i + 1 < solids.length; i++) {
    const inter = solids[i].intersect(solids[i + 1]).volume();
    out.push({ par: `${res.pieces[i].nome}–${res.pieces[i + 1].nome}`, folga: solids[i].minGap(solids[i + 1], alcance), interseccao: inter });
  }
  return out;
}

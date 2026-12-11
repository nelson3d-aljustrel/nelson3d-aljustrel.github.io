// Motivos de Natal em 2D (v1.2.7) — desenhos próprios da Nelson 3D, em mm, para recortar/juntar nas bolas.
// Todos os traços têm ≥ 0,9 mm (bico 0.4) e os recortes ≥ 0,8 mm.
export function motivos(W) {
  const C = W.CrossSection;
  const D2R = Math.PI / 180;
  const poly = (pts) => { const c = new C([pts], 'NonZero'); return c; };
  const circ = (r, x = 0, y = 0, n = 32) => C.circle(r, n).translate([x, y]);
  const seg = (a, b, w) => { const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy); if (L < 1e-6) return circ(w / 2, a[0], a[1], 12);
    return C.square([L, w]).translate([0, -w / 2]).rotate(Math.atan2(dy, dx) / D2R).translate(a); };
  const traco = (pts, w) => { let r = circ(w / 2, pts[0][0], pts[0][1], 16); for (let i = 1; i < pts.length; i++) r = r.add(seg(pts[i - 1], pts[i], w)).add(circ(w / 2, pts[i][0], pts[i][1], 16)); return r; };
  const uniao = (l) => l.filter(Boolean).reduce((a, b) => a.add(b));
  const por = (cs, x, y, deg = 0, s = 1) => cs.scale([s, s]).rotate(deg).translate([x, y]);
  const espelho = (cs) => cs.mirror([1, 0]);
  const arco = (cx, cy, r, a0, a1, n = 40) => Array.from({ length: n + 1 }, (_, i) => { const a = (a0 + (a1 - a0) * i / n) * D2R; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; });

  // floco de neve com 6 braços verdadeiros e ramos em V
  const floco = (R, w = Math.max(1.0, R * 0.14)) => {
    const braco = uniao([seg([0, 0], [R, 0], w),
      seg([R * 0.45, 0], [R * 0.45 + R * 0.3 * Math.cos(55 * D2R), R * 0.3 * Math.sin(55 * D2R)], w * 0.85),
      seg([R * 0.45, 0], [R * 0.45 + R * 0.3 * Math.cos(55 * D2R), -R * 0.3 * Math.sin(55 * D2R)], w * 0.85),
      seg([R * 0.72, 0], [R * 0.72 + R * 0.2 * Math.cos(55 * D2R), R * 0.2 * Math.sin(55 * D2R)], w * 0.8),
      seg([R * 0.72, 0], [R * 0.72 + R * 0.2 * Math.cos(55 * D2R), -R * 0.2 * Math.sin(55 * D2R)], w * 0.8),
      circ(w * 0.75, R, 0, 12)]);
    let f = circ(w * 1.3, 0, 0, 6);
    for (let k = 0; k < 6; k++) f = f.add(braco.rotate(k * 60 + 90));
    return f;
  };
  // estrela de n pontas
  const estrela = (R, r, n = 5, rot = 90) => poly(Array.from({ length: 2 * n }, (_, k) => { const a = (rot + k * 180 / n) * D2R, q = k % 2 ? r : R; return [q * Math.cos(a), q * Math.sin(a)]; }));
  // estrela de 8 pontas (4 compridas e 4 curtas), fina como na bola do sino
  const estrela8 = (R) => poly(Array.from({ length: 16 }, (_, k) => { const a = (90 + k * 22.5) * D2R; const q = k % 2 ? R * 0.2 : (k % 4 === 0 ? R : R * 0.55); return [q * Math.cos(a), q * Math.sin(a)]; }));
  // coração
  const coracao = (s) => { const r = s * 0.27; return uniao([circ(r, -r * 0.95, s * 0.12), circ(r, r * 0.95, s * 0.12), poly([[-r * 1.9, s * 0.05], [0, -s * 0.62], [r * 1.9, s * 0.05], [0, s * 0.2]])]); };
  // sino com badalo, argolinha e uma faixa recortada
  const sino = (h) => {
    const P = [[0, 1], [0.1, 0.985], [0.17, 0.95], [0.21, 0.88], [0.23, 0.76], [0.25, 0.62], [0.29, 0.5], [0.36, 0.38], [0.44, 0.29], [0.48, 0.24], [0.48, 0.19]];
    const pts = [...P.map(([x, y]) => [x * h, y * h]), ...P.slice().reverse().map(([x, y]) => [-x * h, y * h])];
    let s = poly(pts).add(circ(h * 0.1, 0, h * 0.13)).add(circ(h * 0.07, 0, h * 1.03).subtract(circ(h * 0.035, 0, h * 1.03)));
    s = s.subtract(poly([[-0.36 * h, 0.3 * h], [0.36 * h, 0.3 * h], [0.31 * h, 0.36 * h], [-0.31 * h, 0.36 * h]]).intersect(s.offset(-1.0)));
    return s;
  };
  // folha lisa e pontiaguda (ramo de bagas / poinsétia), ao longo de +X
  const folha = (L, larg = 0.22, nervura = true) => { const N = 14; const up = [], dn = [];
    for (let i = 0; i <= N; i++) { const t = i / N, w = L * larg * Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.08)), 0.85); up.push([t * L, w]); dn.push([t * L, -w]); }
    let f = poly([...up, ...dn.reverse()]);
    if (nervura && L > 7) f = f.subtract(seg([L * 0.18, 0], [L * 0.78, 0], 0.8).intersect(f.offset(-0.9)));
    return f; };
  // folha de azevinho com picos
  const azevinho = (L) => { const N = 4, up = [[0, 0]], dn = [];
    for (let i = 1; i <= 2 * N; i++) { const t = i / (2 * N), env = Math.sin(Math.PI * t); const w = L * (i % 2 ? 0.3 : 0.16) * Math.max(0.35, env); up.push([t * L * 0.95, w]); dn.push([t * L * 0.95, -w]); }
    up.push([L, 0]); let f = poly([...up, ...dn.reverse()]);
    if (L > 8) f = f.subtract(seg([L * 0.15, 0], [L * 0.8, 0], 0.8).intersect(f.offset(-0.9)));
    return f; };
  // poinsétia: 5 pétalas grandes + 5 pequenas, nervuras e pintas no centro
  const poinsetia = (R) => { const ps = []; for (let k = 0; k < 5; k++) { ps.push(folha(R, 0.26).rotate(90 + k * 72)); ps.push(folha(R * 0.72, 0.26).rotate(126 + k * 72)); }
    let p = uniao([...ps, circ(R * 0.2)]); for (let k = 0; k < 5; k++) p = p.subtract(circ(0.6, R * 0.1 * Math.cos((90 + k * 72) * D2R), R * 0.1 * Math.sin((90 + k * 72) * D2R), 12));
    return p.add(circ(R * 0.07)); };
  // laço: duas alças (com buraco), nó com furo quadrado e duas pontas com corte em V
  const laco = (L, w = Math.max(1.4, L * 0.07)) => {
    const alca = (sx) => { const c = []; for (let i = 0; i <= 30; i++) { const t = i / 30 * Math.PI * 2; c.push([sx * (L * 0.27 + L * 0.25 * Math.cos(t)), L * 0.12 + L * 0.16 * Math.sin(t) + sx * 0.0]); }
      let o = poly(c).rotate(sx * 12); const inner = o.offset(-w, 'Round'); return o.subtract(inner); };
    const ponta = (sx) => poly([[sx * L * 0.04, 0], [sx * L * 0.14, -L * 0.04], [sx * L * 0.3, -L * 0.36], [sx * L * 0.22, -L * 0.3], [sx * L * 0.18, -L * 0.4], [sx * L * 0.03, -L * 0.1]]);
    const no = C.square([L * 0.18, L * 0.18], true).translate([0, L * 0.06]).subtract(C.square([L * 0.07, L * 0.07], true).translate([0, L * 0.06]));
    return uniao([alca(1), alca(-1), ponta(1), ponta(-1), no]);
  };
  // pinheiro com 3 andares de bicos e tronco
  const pinheiro = (h) => { const w = h * 0.36; const pts = [[0, h]];
    const andares = [[0.72, 0.5], [0.45, 0.78], [0.18, 1.0]];
    for (const [y, ww] of andares) { pts.push([-w * ww * 0.55, (y + 0.1) * h], [-w * ww, y * h]); }
    const left = pts.slice(1); const right = left.map(([x, y]) => [-x, y]).reverse();
    return poly([[0, h], ...left, [-w * 0.12, 0.18 * h], [-w * 0.12, 0], [w * 0.12, 0], [w * 0.12, 0.18 * h], ...right]); };
  // cordilheira com neve (riscos recortados), base em y=0
  const montanhas = (L, H) => { const pk = [[-0.5, 0.25], [-0.42, 0.45], [-0.33, 0.35], [-0.2, 0.75], [-0.1, 0.55], [0.02, 1.0], [0.15, 0.62], [0.24, 0.78], [0.36, 0.45], [0.44, 0.6], [0.5, 0.3]];
    let m = poly([[-0.5 * L, 0], ...pk.map(([x, y]) => [x * L, y * H]), [0.5 * L, 0]]);
    for (let i = 1; i < pk.length - 1; i++) { if (pk[i][1] < pk[i - 1][1] || pk[i][1] < pk[i + 1][1]) continue;
      const [x, y] = pk[i]; m = m.subtract(seg([x * L + 0.6, y * H - 1.6], [x * L + L * 0.05, y * H - H * 0.45], 0.9)); m = m.subtract(seg([x * L - 0.8, y * H - 2.4], [x * L - L * 0.03, y * H - H * 0.3], 0.9)); }
    return m; };
  // rena de pé, virada para a esquerda (altura h até à ponta das hastes)
  const rena = (h) => { const u = h / 1.5;
    const P = [[0.0, 0.93], [0.04, 0.99], [0.12, 1.04], [0.16, 1.06], [0.1, 1.13], [0.22, 1.08], [0.25, 1.0], [0.3, 0.85], [0.38, 0.77], [0.7, 0.76], [0.88, 0.76], [0.97, 0.82], [0.98, 0.73], [0.95, 0.65], [0.94, 0.5], [0.97, 0.25], [0.96, 0.0], [0.84, 0.0], [0.85, 0.22], [0.81, 0.42], [0.78, 0.22], [0.79, 0.0], [0.68, 0.0], [0.7, 0.3], [0.68, 0.46], [0.45, 0.46], [0.42, 0.3], [0.43, 0.0], [0.33, 0.0], [0.33, 0.22], [0.3, 0.4], [0.28, 0.22], [0.3, 0.0], [0.2, 0.0], [0.21, 0.3], [0.22, 0.56], [0.19, 0.74], [0.11, 0.87], [0.03, 0.88]];
    let r = poly(P.map(([x, y]) => [x * u, y * u]));
    const w = Math.max(1.0, u * 0.07);
    const haste = (x0, dx) => uniao([traco([[x0, 1.04], [x0 + 0.06 * dx, 1.22], [x0 + 0.16 * dx, 1.38], [x0 + 0.3 * dx, 1.48]].map(([x, y]) => [x * u, y * u]), w),
      traco([[x0 + 0.05 * dx, 1.18], [x0 - 0.06 * dx, 1.3]].map(([x, y]) => [x * u, y * u]), w * 0.9),
      traco([[x0 + 0.13 * dx, 1.34], [x0 + 0.06 * dx, 1.48]].map(([x, y]) => [x * u, y * u]), w * 0.9),
      traco([[x0 + 0.2 * dx, 1.42], [x0 + 0.24 * dx, 1.52]].map(([x, y]) => [x * u, y * u]), w * 0.85)]);
    r = r.add(haste(0.16, 1)).add(haste(0.12, 0.7));
    return r.subtract(circ(Math.max(0.5, u * 0.035), 0.1 * u, 0.98 * u, 12)); };
  // boneco de neve com chapéu, cachecol, braços; olhos e botões recortados
  const boneco = (h) => { const r1 = h * 0.22, r2 = h * 0.16, r3 = h * 0.12;
    const y1 = r1, y2 = 2 * r1 + r2 * 0.75, y3 = y2 + r2 + r3 * 0.7;
    let b = uniao([circ(r1, 0, y1, 48), circ(r2, 0, y2, 40), circ(r3, 0, y3, 32),
      C.square([r3 * 2.4, h * 0.035 + 0.6], true).translate([0, y3 + r3 * 0.85]), C.square([r3 * 1.5, r3 * 1.2], true).translate([0, y3 + r3 * 1.45]),
      traco([[-r2 * 0.8, y2 + r2 * 0.2], [-r2 * 2.0, y2 + r2 * 0.9], [-r2 * 2.3, y2 + r2 * 1.3]], Math.max(1, h * 0.03)),
      traco([[-r2 * 1.9, y2 + r2 * 0.85], [-r2 * 2.2, y2 + r2 * 0.6]], Math.max(1, h * 0.028)),
      traco([[r2 * 0.8, y2 + r2 * 0.2], [r2 * 2.0, y2 + r2 * 0.9], [r2 * 2.3, y2 + r2 * 1.3]], Math.max(1, h * 0.03)),
      traco([[r2 * 1.9, y2 + r2 * 0.85], [r2 * 2.2, y2 + r2 * 0.6]], Math.max(1, h * 0.028))]);
    const ro = Math.max(0.55, r3 * 0.13);
    b = b.subtract(circ(ro, -r3 * 0.38, y3 + r3 * 0.15, 12)).subtract(circ(ro, r3 * 0.38, y3 + r3 * 0.15, 12));
    for (const y of [y2 + r2 * 0.3, y2 - r2 * 0.25, y1 + r1 * 0.35]) b = b.subtract(circ(Math.max(0.6, r2 * 0.11), 0, y, 12));
    b = b.subtract(seg([-r2 * 0.95, y2 + r2 * 0.62], [r2 * 0.95, y2 + r2 * 0.62], 0.8).intersect(b.offset(-1)));
    return b; };
  // ramo de pinheiro ao longo de um arco (agulhas dos dois lados)
  const ramoPinheiro = (cx, cy, r, a0, a1, Lag, w = 1.0) => { const pts = arco(cx, cy, r, a0, a1, 60); const l = [traco(pts, w * 1.3)];
    const n = Math.floor(Math.abs(a1 - a0) * D2R * r / 1.9);
    for (let i = 1; i < n; i++) { const t = i / n, a = (a0 + (a1 - a0) * t) * D2R, s = Math.sign(a1 - a0);
      const p = [cx + r * Math.cos(a), cy + r * Math.sin(a)], tg = [-Math.sin(a) * s, Math.cos(a) * s];
      const L = Lag * Math.min(1, Math.sin(Math.PI * t) * 1.6 + 0.25);
      for (const lado of [1, -1]) { const nr = [Math.cos(a) * lado, Math.sin(a) * lado]; const d = [tg[0] * 0.64 + nr[0] * 0.77, tg[1] * 0.64 + nr[1] * 0.77]; l.push(seg(p, [p[0] + d[0] * L, p[1] + d[1] * L], w)); } }
    return uniao(l); };
  // ramo com folhas lisas alternadas e bagas
  const ramoBagas = (pts, Lf, rb) => { const l = [traco(pts, 1.3)];
    for (let i = 1; i < pts.length; i++) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i]; const ang = Math.atan2(y1 - y0, x1 - x0) / D2R;
      l.push(folha(Lf, 0.24).rotate(ang + (i % 2 ? 50 : -50)).translate([x1, y1])); if (i % 2 === 0 && rb) l.push(circ(rb, x1 + rb * 1.6 * Math.cos((ang + 90) * D2R), y1 + rb * 1.6 * Math.sin((ang + 90) * D2R), 24)); }
    const [xe, ye] = pts[pts.length - 1]; l.push(folha(Lf * 0.9, 0.24).rotate(Math.atan2(ye - pts[pts.length - 2][1], xe - pts[pts.length - 2][0]) / D2R).translate([xe, ye]));
    return uniao(l); };
  // ligar ilhas soltas à peça principal com uma ponte fina (na direção do centro ou para fora)
  const ligar = (principal, extra, w = 1.4, alvo = null) => { let pecas = extra.decompose(); let pontes = null; let corpo = principal;
    pecas.sort((a, b) => b.area() - a.area());
    for (const pc of pecas) { const n0 = corpo.decompose().length; const t = corpo.add(pc); if (t.decompose().length <= n0) { corpo = t; continue; }
      const b = pc.bounds(); const c = [(b.min[0] + b.max[0]) / 2, (b.min[1] + b.max[1]) / 2]; let best = null;
      for (let k = 0; k < 16; k++) { const a = k * Math.PI / 8; for (let L = 1; L < 60; L += 1) { const q = [c[0] + L * Math.cos(a), c[1] + L * Math.sin(a)]; const sg = seg(c, q, w);
          if (!corpo.intersect(sg).isEmpty() && corpo.intersect(sg).area() > 0.3) { if (!best || L < best.L) best = { L, sg }; break; } } }
      if (best) { pontes = pontes ? pontes.add(best.sg) : best.sg; corpo = corpo.add(pc).add(best.sg); } else corpo = corpo.add(pc); }
    return { pontes, corpo }; };
  return { C, poly, circ, seg, traco, uniao, por, espelho, arco, floco, estrela, estrela8, coracao, sino, folha, azevinho, poinsetia, laco, pinheiro, montanhas, rena, boneco, ramoPinheiro, ramoBagas, ligar };
}

// nome em letra cursiva: centrado, com a largura pedida (altura no máx. hMax); pintas soltas ligadas à letra de baixo
export function nomeCursivo(W, font, texto, larg, hMax, opts = {}) {
  const { textPolys, csFromPolys, fontScale, afinarParaBico } = opts.geom;
  let cs = csFromPolys(W, textPolys(font, texto, fontScale(font, 10), opts.espaco || 0)); if (!cs) throw new Error('A fonte não tem estas letras.');
  let b = cs.bounds(); const k = Math.min(larg / (b.max[0] - b.min[0]), hMax / (b.max[1] - b.min[1]));
  cs = cs.scale([k, k]); b = cs.bounds(); cs = cs.translate([-(b.min[0] + b.max[0]) / 2, -(b.min[1] + b.max[1]) / 2]);
  if (opts.bico !== false) cs = afinarParaBico(W, cs).cs;
  const comps = cs.decompose(); let avisos = [];
  if (comps.length > 1) { comps.sort((x, y) => y.area() - x.area()); let corpo = comps[0];
    for (const c of comps.slice(1)) { const t = corpo.add(c); if (t.decompose().length < corpo.decompose().length + 1) { corpo = t; continue; }
      const cb = c.bounds(), cx = (cb.min[0] + cb.max[0]) / 2, cy = (cb.min[1] + cb.max[1]) / 2;
      let ponte = null; for (let L = 1; L < 25; L += 0.5) { const p = W.CrossSection.square([1.3, L]).translate([cx - 0.65, cy - L]); if (corpo.intersect(p).area() > 0.4) { ponte = p; break; } }
      if (!ponte) { let best = null; for (let g = 0; g < 360; g += 15) for (let L = 1; L < 30; L += 0.5) { if (best && L >= best.L) break;
          const p = W.CrossSection.square([L, 1.6]).translate([0, -0.8]).rotate(g).translate([cx, cy]); if (corpo.intersect(p).area() > 0.5) { best = { L, p }; break; } }
        if (best) ponte = best.p; }
      corpo = corpo.add(c); if (ponte) corpo = corpo.add(ponte); else avisos.push('Há uma parte do nome solta.'); }
    cs = corpo; }
  return { cs, avisos, k };
}

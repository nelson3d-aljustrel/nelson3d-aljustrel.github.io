// PortaChaves3D — núcleo geométrico (partilhado entre o browser e os testes em Node)
// Todas as medidas em milímetros. Z = 0 é a mesa da impressora.

export function flattenPath(commands, tol = 0.02) {
  const polys = []; let cur = null; let px = 0, py = 0;
  const push = (x, y) => { cur.push([x, -y]); px = x; py = y; };
  for (const c of commands) {
    if (c.type === 'M') { if (cur && cur.length > 2) polys.push(cur); cur = []; push(c.x, c.y); }
    else if (c.type === 'L') push(c.x, c.y);
    else if (c.type === 'Q') {
      const len = Math.hypot(c.x1 - px, c.y1 - py) + Math.hypot(c.x - c.x1, c.y - c.y1);
      const n = Math.max(2, Math.min(96, Math.ceil(len / (tol * 6))));
      const x0 = px, y0 = py;
      for (let i = 1; i <= n; i++) { const t = i / n, a = (1 - t) * (1 - t), b = 2 * (1 - t) * t, d = t * t; push(a * x0 + b * c.x1 + d * c.x, a * y0 + b * c.y1 + d * c.y); }
    } else if (c.type === 'C') {
      const len = Math.hypot(c.x1 - px, c.y1 - py) + Math.hypot(c.x2 - c.x1, c.y2 - c.y1) + Math.hypot(c.x - c.x2, c.y - c.y2);
      const n = Math.max(2, Math.min(128, Math.ceil(len / (tol * 6))));
      const x0 = px, y0 = py;
      for (let i = 1; i <= n; i++) { const t = i / n, mt = 1 - t; push(mt*mt*mt*x0 + 3*mt*mt*t*c.x1 + 3*mt*t*t*c.x2 + t*t*t*c.x, mt*mt*mt*y0 + 3*mt*mt*t*c.y1 + 3*mt*t*t*c.y2 + t*t*t*c.y); }
    } else if (c.type === 'Z') { if (cur && cur.length > 2) polys.push(cur); cur = null; }
  }
  if (cur && cur.length > 2) polys.push(cur);
  // remove pontos repetidos
  return polys.map(p => p.filter((q, i) => { const r = p[(i + p.length - 1) % p.length]; return Math.hypot(q[0] - r[0], q[1] - r[1]) > 1e-4; })).filter(p => p.length > 2);
}

// Escala para que a letra «H» (ou o primeiro carácter disponível) tenha a altura capH
export function fontScale(font, capH) {
  let g = font.charToGlyph('H');
  let bb = g.getBoundingBox();
  let h = bb.y2 - bb.y1;
  if (!h) { const os2 = font.tables.os2; h = (os2 && os2.sCapHeight) || font.unitsPerEm * 0.7; }
  return capH / h; // mm por unidade da fonte
}

export function hasGlyph(font, ch) { const g = font.charToGlyph(ch); return g && g.index > 0; }

// Polígonos de um carácter, em mm, origem na linha de base
export function charPolys(font, ch, scale) {
  const size = font.unitsPerEm * scale;
  const path = font.charToGlyph(ch).getPath(0, 0, size);
  return flattenPath(path.commands);
}

// Polígonos de um texto inteiro com kerning (para o modelo de contorno)
export function textPolys(font, text, scale, extraSpacingMM = 0) {
  const size = font.unitsPerEm * scale; const out = [];
  let x = 0; let glyphs;
  try { glyphs = font.stringToGlyphs(text); } catch (e) { glyphs = [...text].map(c => font.charToGlyph(c)); }
  for (let i = 0; i < glyphs.length; i++) {
    const g = glyphs[i];
    const p = g.getPath(x, 0, size); out.push(...flattenPath(p.commands));
    let adv = (g.advanceWidth || 0) * scale;
    if (i < glyphs.length - 1) { try { adv += font.getKerningValue(g, glyphs[i + 1]) * scale; } catch (e) {} }
    x += adv + extraSpacingMM;
  }
  return out;
}

export function csFromPolys(W, polys) {
  if (!polys.length) return null;
  const cs = new W.CrossSection(polys, 'NonZero');
  return cs.isEmpty() ? null : cs.simplify(0.002);
}

// Matriz: a secção (u,v) em XY extrudida em Z passa a (y=u, z=v) extrudida ao longo de X
export function prismX(W, csYZ, x0, x1) {
  return csYZ.extrude(x1 - x0).transform([0, 1, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, x0, 0, 0, 1]);
}

export function circlePts(r, n = 48, cx = 0, cy = 0) {
  const p = []; for (let i = 0; i < n; i++) { const a = 2 * Math.PI * i / n; p.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); } return p;
}

// Secção «gota truncada»: círculo com chanfros a 45° e um pequeno plano (imprime sem suportes).
// dir = -1 ponta para baixo (pinos), +1 ponta para cima (furos/tetos)
export function teardrop(W, r, dir = 1, cx = 0, cy = 0, n = 48) {
  const pts = circlePts(r, n, cx, cy);
  const k = 1.1 * r, w = (Math.SQRT2 - 1.1) * r;
  pts.push([cx - w, cy + dir * k], [cx + w, cy + dir * k]);
  return new W.CrossSection([pts]).hull();
}
export const teardropSweptRadius = (r) => Math.hypot((Math.SQRT2 - 1.1) * r, 1.1 * r);

export function roundedRect(W, x0, y0, x1, y1, r) {
  let s = W.CrossSection.square([x1 - x0, y1 - y0]).translate([x0, y0]);
  if (r > 0) s = s.offset(-r, 'Miter').offset(r, 'Round', 2, 32);
  return s;
}

export function ring2D(W, cx, cy, R, r, n = 64) {
  return W.CrossSection.circle(R, n).subtract(W.CrossSection.circle(r, n)).translate([cx, cy]);
}

export function meshOf(m) {
  const mesh = m.getMesh();
  return { vert: mesh.vertProperties, numProp: mesh.numProp, tri: mesh.triVerts };
}

export function boundsOf(m) { const b = m.boundingBox(); return { min: b.min, max: b.max, size: [b.max[0] - b.min[0], b.max[1] - b.min[1], b.max[2] - b.min[2]] }; }

export function unionAll(W, list) { const l = list.filter(Boolean); if (!l.length) return null; return l.length === 1 ? l[0] : W.Manifold.union(l); }

// Normaliza texto para modelos só em maiúsculas (A-Z, 0-9, Ç e espaço)
export function normalizarMaiusculas(t, allowed = /[A-Z0-9Ç ]/) {
  const map = { 'Á':'A','À':'A','Â':'A','Ã':'A','Ä':'A','É':'E','È':'E','Ê':'E','Ë':'E','Í':'I','Ì':'I','Î':'I','Ï':'I','Ó':'O','Ò':'O','Ô':'O','Õ':'O','Ö':'O','Ú':'U','Ù':'U','Û':'U','Ü':'U','Ñ':'N' };
  let s = (t || '').toUpperCase(); let removed = false; let out = '';
  for (const ch of s) { let c = map[ch] || ch; if (c !== ch) removed = true; if (allowed.test(c)) out += c; else if (ch.trim()) removed = true; }
  out = out.replace(/\s+/g, ' ').trim();
  return { texto: out, alterado: removed };
}

// Liga partes soltas de uma peça (ex.: cedilha do Ç) ao corpo principal com uma pequena ponte.
// Devolve a ponte (Manifold) ou null. yAlvo = altura (Y) para onde a ponte vai; z0..z1 = altura da ponte.
export function pontesParaSoltos(W, solido, yAlvo, z0, z1, xmin, xmax, largura = 1.8) {
  const comps = solido.decompose().filter(c => c.volume() > 0.5);
  if (comps.length <= 1) return null;
  comps.sort((a, b) => b.volume() - a.volume());
  const pontes = [];
  for (const c of comps.slice(1)) {
    const b = c.boundingBox(); let cx = (b.min[0] + b.max[0]) / 2; const cy = (b.min[1] + b.max[1]) / 2;
    cx = Math.max(xmin + largura / 2 + 0.2, Math.min(xmax - largura / 2 - 0.2, cx));
    const y0 = Math.min(cy, yAlvo), y1 = Math.max(cy, yAlvo);
    pontes.push(W.CrossSection.square([largura, y1 - y0]).translate([cx - largura / 2, y0]).extrude(z1 - z0).translate([0, 0, z0]));
  }
  return W.Manifold.union(pontes);
}

// v1.1.2 — Ajusta o desenho das letras ao bico 0.4: traços com pelo menos minTraco (3 linhas de 0.4)
// e furos (A, B, O, R…) com pelo menos minFuro, para não fecharem nem ficarem «borrados» na impressão.
const areaPoly = (poly) => { let a = 0; for (let i = 0; i < poly.length; i++) { const q = poly[i], r = poly[(i + 1) % poly.length]; a += q[0] * r[1] - r[0] * q[1]; } return a / 2; };
export function afinarParaBico(W, cs, minTraco = 1.2, minFuro = 1.0) {
  if (!cs || cs.isEmpty()) return { cs, engr: 0, furos: 0 };
  const r = minTraco / 2, aTot = cs.area();
  const fino = (c) => c.subtract(c.offset(-r, 'Miter', 10).offset(r, 'Miter', 10)).area();
  let out = cs, engr = 0;
  // v4.0.1: offset uniforme pequeno. O método seletivo anterior (só traços finos)
  // criava bordas recortadas nas fontes cursivas e quase não ganhava printabilidade.
  if (fino(cs) > aTot * 0.0125) {
    for (const e of [0.1, 0.15, 0.2]) {
      const c = cs.offset(e, 'Round', 2, 64);
      out = c; engr = e; if (fino(c) <= c.area() * 0.0125) break; }
  }
  // furos estreitos: alargar até minFuro
  const outer = out.toPolygons().filter(p => areaPoly(p) > 0);
  const buracos = new W.CrossSection(outer, 'Positive').subtract(out).decompose();
  let nf = 0;
  for (const h of buracos) {
    if (h.area() < 0.05) continue;
    if (h.offset(-minFuro / 2, 'Round').isEmpty()) { const hb=h.bounds(); out = out.subtract(W.CrossSection.circle(minFuro/2*0.9,64).translate([(hb.min[0]+hb.max[0])/2,(hb.min[1]+hb.max[1])/2])); nf++; }
  }
  return { cs: out.simplify(0.002), engr, furos: nf };
}

// ---------- v1.2.8: camadas e cilindro de limpeza do bico ----------
// Perfil de impressão do Nelson (Orca «Nelson Silk 0.16»): 1.ª camada 0,2 mm e as restantes 0,16 mm.
// Topos de camada: 0,2 + 0,16·n (0,2 / 0,36 / 0,52 … 4,2 … 5,96 … 6,44 … 8,52).
export const CAMADA = { inicial: 0.2, altura: 0.16 };
// arredonda uma altura ao topo de camada mais próximo (assim as trocas de cor e o topo caem mesmo numa fronteira de camada)
export function camadaZ(z, c = CAMADA) {
  if (!(z > c.inicial)) return c.inicial;
  const n = Math.round((z - c.inicial) / c.altura);
  return Math.round((c.inicial + n * c.altura) * 1e4) / 1e4;
}
// topos de todas as camadas até à altura h (a última é cortada em h)
export function topoCamadas(h, c = CAMADA) {
  const out = []; let z = c.inicial;
  while (z < h - 1e-6) { out.push(z); z = Math.round((z + c.altura) * 1e4) / 1e4; }
  out.push(h); return out;
}

// Faixas de cor do nome, de baixo para cima: em cada camada manda a menor «Cor N» presente nessa camada (≥ 5 % da área).
// partes = [{slot, manifold}]  →  [{slot, z0, z1}] (faixas vizinhas da mesma cor juntam-se; faixas < minBanda juntam-se à anterior)
export function bandasCor(partes, { minBanda = 0.5 } = {}) {
  const ms = partes.filter(p => p.manifold && !p.manifold.isEmpty());
  if (!ms.length) return [];
  let H = 0; for (const p of ms) H = Math.max(H, p.manifold.boundingBox().max[2]);
  const tops = topoCamadas(H); let z0 = 0; const camadas = [];
  for (const z1 of tops) {
    const mid = (z0 + z1) / 2; const area = {};
    for (const p of ms) { const cs = p.manifold.slice(mid); area[p.slot] = (area[p.slot] || 0) + (cs ? cs.area() : 0); }
    // cor da camada = a menor «Cor N» com presença a sério (≥ 5 % da área da camada): não depende do tamanho do nome
    const tot = Object.values(area).reduce((x, y) => x + y, 0); let best = null;
    for (const k in area) if (area[k] >= 0.05 * tot && area[k] > 1e-6 && (best === null || +k < +best)) best = k;
    if (best === null) for (const k in area) if (best === null || area[k] > area[best]) best = k;
    camadas.push({ slot: +best, z0, z1 }); z0 = z1;
  }
  let faixas = [];
  for (const c of camadas) { const u = faixas[faixas.length - 1]; if (u && u.slot === c.slot) u.z1 = c.z1; else faixas.push({ ...c }); }
  // faixas finas (ruído) juntam-se à anterior; depois voltam a juntar-se as vizinhas da mesma cor
  for (let i = 1; i < faixas.length; i++) if (faixas[i].z1 - faixas[i].z0 < minBanda) { faixas[i - 1].z1 = faixas[i].z1; faixas.splice(i, 1); i--; }
  if (faixas.length > 1 && faixas[0].z1 - faixas[0].z0 < minBanda) { faixas[1].z0 = 0; faixas.shift(); }
  const out = []; for (const f of faixas) { const u = out[out.length - 1]; if (u && u.slot === f.slot) u.z1 = f.z1; else out.push({ ...f }); }
  return out;
}

// Cilindro de limpeza do bico: Ø11 mm, uma parte por faixa de cor (empilhadas, como um só cilindro),
// altura total = altura do nome. Fica 15 mm à esquerda do nome (do lado da argola), à mesma altura (Y) do nome.
// partes = [{slot, manifold}] já na posição final do nome (XY centrado). nomesCores = {slot: 'nome do filamento'}
export const LIMPEZA = { diametro: 11, distancia: 15 };
export function cilindroLimpeza(W, partes, nomesCores = {}, { diametro = LIMPEZA.diametro, distancia = LIMPEZA.distancia } = {}) {
  const ms = partes.filter(p => p.manifold && !p.manifold.isEmpty());
  if (!ms.length) return null;
  const faixas = bandasCor(ms); if (!faixas.length) return null;
  let xmin = 1e9, ymin = 1e9, ymax = -1e9; for (const p of ms) { const b = p.manifold.boundingBox(); xmin = Math.min(xmin, b.min[0]); ymin = Math.min(ymin, b.min[1]); ymax = Math.max(ymax, b.max[1]); }
  const r = diametro / 2, cx = xmin - distancia - r, cy = (ymin + ymax) / 2;
  const out = faixas.map((f, k) => ({
    slot: f.slot, z0: f.z0, z1: f.z1,
    nome: `Cilindro de limpeza ${k + 1} - Cor ${f.slot}${nomesCores[f.slot] ? ' (' + nomesCores[f.slot] + ')' : ''}`,
    manifold: W.CrossSection.circle(r, 96).extrude(f.z1 - f.z0).translate([cx, cy, f.z0]),
  }));
  return { partes: out, centro: [cx, cy], diametro, altura: faixas[faixas.length - 1].z1 };
}

// v1.2.8 — medidas FIXAS dos porta-chaves de nome (tiradas do ficheiro de referência do Nelson, já com a escala dele aplicada).
// Não dependem do tamanho do nome: o nome cresce em comprimento, a letra e a argola ficam sempre iguais.
export const NOME = {
  altura: 13,                         // v3.0: altura das letras (maiúsculas) em mm — igual para QUALQUER nome
  espessura: 10,                      // v3.0: altura da peça na mesa (Z) nos articulados
  topo: 3,                            // v3.0: mm da cor de cima (troca de cor única a 10 − 3 = 7 mm)
  folga: 0.5,                         // v3.0: folga das juntas (não colam na K2)
  // argola SEMPRE igual (nunca escala): Ø exterior 7,3 mm, furo Ø 3,95 mm, 3,88 mm de espessura
  argola: { Re: 3.65, re: 1.975, folgaFuro: 0.3, esp: 3.88 },
};
// quanto a argola entra no corpo (mm): deixa sempre 0,3 mm de parede entre o furo e o corpo
// v3.0 — troca de cor ÚNICA: tudo o que está acima de zt passa para a parte de cima (topoId) e tudo o que está
// abaixo fica na cor da base. Assim nenhuma camada acima da troca leva a cor da base (eixos, pinos, elos, argola…).
export function corUnica(W, partes, zt, topoId = 'letras') {
  const cima = W.Manifold.cube([1e4, 1e4, 1e3]).translate([-5e3, -5e3, zt]);
  const sobe = [];
  for (const k of Object.keys(partes)) { const m = partes[k]; if (!m || k === topoId || m.isEmpty()) continue;
    const up = m.intersect(cima); if (!up.isEmpty() && up.volume() > 1e-4) { sobe.push(up); partes[k] = m.subtract(cima); if (partes[k].isEmpty()) partes[k] = null; } }
  if (partes[topoId]) { const t = partes[topoId]; const baixo = t.subtract(cima);
    if (!baixo.isEmpty() && baixo.volume() > 1e-4) { // parte de cima abaixo da troca → vai para a base das letras
      partes.letrasBase = partes.letrasBase ? W.Manifold.union([partes.letrasBase, baixo]) : baixo; partes[topoId] = t.intersect(cima); } }
  if (sobe.length) partes[topoId] = W.Manifold.union([partes[topoId], ...sobe].filter(Boolean));
  return partes;
}
export const argolaEntra = () => NOME.argola.Re - NOME.argola.re - NOME.argola.folgaFuro;

// v1.2.8 — escala para que o nome (todas as letras juntas) tenha EXATAMENTE a altura H, seja qual for o nome:
// letras redondas (O, S, G…) saem um pouco acima/abaixo da linha, por isso medimos o conjunto e não só o «H».
// v3.0: escala FIXA por fonte (já não depende do nome): as maiúsculas A–Z (sem J/Q, que descem) cabem em H mm.
// Assim «VERA» e «HENRIQUE» saem com exatamente as mesmas letras (antes o nome inteiro era esticado para H).
const _escalaFixa = new WeakMap();
export function fontScaleNome(font, texto, H) {
  let k = _escalaFixa.get(font); if (!k) { k = {}; _escalaFixa.set(font, k); }
  if (k[H]) return k[H];
  // cada maiúscula (média de A–Z sem J/Q) mede H mm
  let soma = 0, n = 0;
  for (const ch of 'ABCDEFGHIKLMNOPRSTUVWXYZ') { const g = font.charToGlyph(ch); if (!g || g.index === 0) continue; const b = g.getBoundingBox(); if (b.y2 > b.y1) { soma += b.y2 - b.y1; n++; } }
  return (k[H] = n ? H / (soma / n) : fontScale(font, H));
}
// escala para que o «bloco» de letras dado tenha altura H (mm)
export function fontScaleBloco(font, texto, H) {
  const base = fontScale(font, H); const size = font.unitsPerEm * base; let y1 = Infinity, y2 = -Infinity;
  for (const ch of String(texto)) { if (ch === ' ') continue; const g = font.charToGlyph(ch); if (!g || g.index === 0) continue;
    const b = g.getPath(0, 0, size).getBoundingBox(); if (!isFinite(b.y1) || !isFinite(b.y2)) continue; y1 = Math.min(y1, b.y1); y2 = Math.max(y2, b.y2); }
  const h = y2 - y1; return h > 0 && isFinite(h) ? base * H / h : base;
}

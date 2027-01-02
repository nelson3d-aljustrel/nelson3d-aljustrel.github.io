// Texturas em relevo partilhadas (letra articulada + spinner).
// Padrão 2D recortado pela zona decorativa interior; quem chama extrude
// RELEVO[tipo] + 0,05 a partir de 0,05 abaixo da face (fundido na face,
// 1 só troca de cor). Texturas novas aprovadas 2027-01-02 (estilo BumpMesh):
// madeira, pele/couro, carbono, tecido — parâmetros da folha de aprovação.
export const TEXTURAS = {
  diagonal: 'Diagonal', diamante: 'Diamante', pontos: 'Pontos', ondas: 'Ondas', hexagonos: 'Hexágonos',
  madeira: 'Madeira', pele: 'Pele / couro', carbono: 'Carbono', tecido: 'Tecido',
};
export const RELEVO_TEXTURA = {
  diagonal: 0.40, diamante: 0.40, pontos: 0.40, ondas: 0.40, hexagonos: 0.40,
  madeira: 0.30, pele: 0.25, carbono: 0.30, tecido: 0.25,
};

// pseudo-aleatório determinístico (mesma textura em preview e build)
const hash = (i, j, s = 0) => {
  let h = Math.sin(i * 127.1 + j * 311.7 + s * 74.7) * 43758.5453;
  return h - Math.floor(h);
};

export function padraoTextura(W, zona, tipo) {
  const b = zona.bounds();
  const [x0, y0, x1, y1] = [b.min[0] - 4, b.min[1] - 4, b.max[0] + 4, b.max[1] + 4];
  const cx = (b.min[0] + b.max[0]) / 2, cy = (b.min[1] + b.max[1]) / 2;
  const partes = [];
  const capsula = (ax, ay, bx, by, w) => {
    const r = w / 2;
    return W.CrossSection.circle(r, 24).translate([ax, ay])
      .add(W.CrossSection.circle(r, 24).translate([bx, by])).hull();
  };
  const rect = (ax, ay, bx, by) => W.CrossSection.square([bx - ax, by - ay]).translate([ax, ay]);
  const disco = (px, py, r, n = 28) => W.CrossSection.circle(r, n).translate([px, py]);
  const rib = (ang, off, w = 1.3) => {
    const a = ang * Math.PI / 180, L = 140;
    const dx = Math.cos(a), dy = Math.sin(a), nx = -dy, ny = dx;
    const px = cx + nx * off, py = cy + ny * off;
    partes.push(capsula(px - dx * L / 2, py - dy * L / 2, px + dx * L / 2, py + dy * L / 2, w));
  };

  if (tipo === 'diagonal') { for (let o = -80; o <= 80; o += 3.4) rib(45, o); }
  else if (tipo === 'diamante') { for (let o = -80; o <= 80; o += 3.4) { rib(45, o); rib(-45, o); } }
  else if (tipo === 'pontos') {
    for (let y = y0, j = 0; y <= y1; y += 3.4, j++)
      for (let x = x0 + (j % 2) * 1.7; x <= x1; x += 3.4) partes.push(disco(x, y, 0.85));
  } else if (tipo === 'ondas') {
    for (let y = y0; y <= y1; y += 3.6) {
      let prev = null;
      for (let x = x0; x <= x1; x += 2.2) {
        const p = [x, y + 0.95 * Math.sin((x - x0) / 7.2 * 2 * Math.PI)];
        if (prev) partes.push(capsula(prev[0], prev[1], p[0], p[1], 1.15));
        prev = p;
      }
    }
  } else if (tipo === 'hexagonos') {
    const R = 2.6, w = 1.0;
    const hex = (hx, hy, r) => new W.CrossSection([Array.from({ length: 6 }, (_, i) => {
      const a = Math.PI / 3 * i + Math.PI / 6; return [hx + r * Math.cos(a), hy + r * Math.sin(a)];
    })]);
    const dx = Math.sqrt(3) * R, dy = 1.5 * R;
    for (let row = 0, y = y0; y <= y1 + R; y += dy, row++)
      for (let x = x0 + (row % 2) * dx / 2; x <= x1 + R; x += dx)
        partes.push(hex(x, y, R).subtract(hex(x, y, R - w)));
  } else if (tipo === 'madeira') {
    // veio vertical ondulado: nervuras de 0,85 mm com passo 1,7 mm
    for (let x = x0; x <= x1; x += 1.7) {
      let prev = null;
      for (let y = y0; y <= y1; y += 2.0) {
        const p = [x + 0.35 * Math.sin(y * 0.32 + x * 0.25) + 0.15 * Math.sin(y * 0.9), y];
        if (prev) partes.push(capsula(prev[0], prev[1], p[0], p[1], 0.85));
        prev = p;
      }
    }
  } else if (tipo === 'pele') {
    // células tipo couro ~1,9 mm: polígonos irregulares (anel de ~0,55 mm)
    const passo = 2.15;
    for (let j = 0, y = y0; y <= y1 + passo; y += passo * 0.92, j++)
      for (let i = 0, x = x0 + (j % 2) * passo / 2; x <= x1 + passo; x += passo, i++) {
        const px = x + (hash(i, j, 1) - 0.5) * 0.5, py = y + (hash(i, j, 2) - 0.5) * 0.5;
        const verts = Array.from({ length: 6 }, (_, k) => {
          const a = Math.PI / 3 * k + hash(i, j, 3) * 0.7;
          const r = 1.02 + (hash(i * 7 + k, j, 4) - 0.5) * 0.34;
          return [px + r * Math.cos(a), py + r * Math.sin(a)];
        });
        const celula = new W.CrossSection([verts]);
        const dentro = new W.CrossSection([verts.map(([vx, vy]) =>
          [px + (vx - px) * 0.58, py + (vy - py) * 0.58])]);
        partes.push(celula.subtract(dentro));
      }
  } else if (tipo === 'carbono') {
    // mechas twill 2,2 mm: blocos alternados com fibras horizontais/verticais
    const c = 2.2;
    for (let j = 0, y = y0; y <= y1; y += c, j++)
      for (let i = 0, x = x0; x <= x1; x += c, i++) {
        const horiz = (i + j) % 2 === 0;
        for (let k = 0; k < 3; k++) {
          const o = 0.22 + k * 0.68;
          if (horiz) partes.push(rect(x + 0.14, y + o, x + c - 0.14, y + o + 0.46));
          else partes.push(rect(x + o, y + 0.14, x + o + 0.46, y + c - 0.14));
        }
      }
  } else if (tipo === 'tecido') {
    // plain weave: fio 0,9 mm, sulco 0,45 mm (limite do bico 0,4 — decisão do Nelson)
    const c = 1.35;
    for (let j = 0, y = y0; y <= y1; y += c, j++)
      for (let i = 0, x = x0; x <= x1; x += c, i++) {
        partes.push(rect(x, y, x + 0.9, y + 0.9));
        if ((i + j) % 2 === 0) partes.push(capsula(x + 0.05, y + 0.45, x + 0.85, y + 0.45, 0.42));
        else partes.push(capsula(x + 0.45, y + 0.05, x + 0.45, y + 0.85, 0.42));
      }
  }
  if (!partes.length) return null;
  // união em árvore libertando intermédios (texturas finas têm centenas de
  // peças; somar uma a uma sem libertar esgota a memória do WASM)
  let nivel = partes;
  while (nivel.length > 1) {
    const prox = [];
    for (let i = 0; i < nivel.length; i += 2) {
      if (i + 1 >= nivel.length) { prox.push(nivel[i]); break; }
      prox.push(nivel[i].add(nivel[i + 1]));
      nivel[i].delete?.(); nivel[i + 1].delete?.();
    }
    nivel = prox;
  }
  const pad = nivel[0];
  const recortado = pad.intersect(zona);
  return recortado.isEmpty() ? null : recortado;
}

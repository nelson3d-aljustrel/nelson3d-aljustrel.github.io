// Vetorização local de imagens (usa ImageTracer, incluído em /vendor). Sem serviços online.
// Devolve camadas por cor: [{cor:'#rrggbb', polys:[[[x,y],...], ...]}], sem a cor de fundo.
export async function vetorizarFicheiro(file, nCores = 2) {
  const url = URL.createObjectURL(file);
  const img = await new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = url; });
  const maxLado = 600; const k = Math.min(1, maxLado / Math.max(img.width, img.height));
  const w = Math.round(img.width * k), h = Math.round(img.height * k);
  const cv = document.createElement('canvas'); cv.width = w + 8; cv.height = h + 8;
  const g = cv.getContext('2d'); g.fillStyle = '#ffffff'; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(img, 4, 4, w, h);
  const data = g.getImageData(0, 0, cv.width, cv.height);
  const td = window.ImageTracer.imagedataToTracedata(data, { numberofcolors: nCores + 1, colorquantcycles: 3, pathomit: 12, ltres: 0.5, qtres: 0.5, blurradius: 1, rightangleenhance: true, colorsampling: 2 });
  // cor de fundo = cor do pixel do canto
  const corDe = (c) => '#' + [c.r, c.g, c.b].map(v => v.toString(16).padStart(2, '0')).join('');
  const bgIdx = (() => { let best = 0, bd = 1e9; const p = data.data; const r = p[0], gg = p[1], b = p[2];
    td.palette.forEach((c, i) => { const d = (c.r - r) ** 2 + (c.g - gg) ** 2 + (c.b - b) ** 2; if (d < bd) { bd = d; best = i; } }); return best; })();
  const camadas = [];
  td.layers.forEach((layer, i) => {
    if (i === bgIdx) return;
    const polys = [];
    for (const path of layer) {
      const pts = [];
      for (const s of path.segments) { if (s.type === 'L') pts.push([s.x1, s.y1]); else { pts.push([s.x1, s.y1]); for (let t = 0.25; t < 1; t += 0.25) { const a = (1 - t) ** 2, b = 2 * (1 - t) * t, c = t * t; pts.push([a * s.x1 + b * s.x2 + c * s.x3, a * s.y1 + b * s.y2 + c * s.y3]); } } }
      if (pts.length > 2) polys.push(pts);
    }
    const area = polys.reduce((a, poly) => a + Math.abs(poly.reduce((s, q, j) => { const r = poly[(j + 1) % poly.length]; return s + q[0] * r[1] - r[0] * q[1]; }, 0)) / 2, 0);
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const poly of polys) for (const [x, y] of poly) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
    const fundo = (x1 - x0) > 0.93 * (cv.width - 8) && (y1 - y0) > 0.93 * (cv.height - 8);
    if (polys.length && area > 30 && !fundo) camadas.push({ cor: corDe(td.palette[i]), polys, area });
  });
  // cores mais escuras primeiro? manter por área (maior em baixo)
  camadas.sort((a, b) => b.area - a.area);
  URL.revokeObjectURL(url);
  return { camadas, previewURL: cv.toDataURL('image/png') };
}

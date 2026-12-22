// Modelo: Letra articulada personalizável (v4.3.1) — inicial maiúscula única em 3 faixas
// horizontais ligadas por 2 donuts fechados por junta (eixo horizontal X: as faixas fazem
// pitch para a frente/trás). Geometria da prova v14 aprovada pelo Nelson (2026-12-22):
// 35 × 53 mm, espessura 6,0 mm (corpo 4,8 + face 1,2, 1 troca de cor em z=4,8),
// donut Ø6,8 (parede 1,25), pino Ø3,2 teardrop apoiado nas duas bochechas, folga 0,55,
// meio-donut/olhal plano no topo esquerdo (exterior Ø8,3, furo Ø4,3, parede radial 2,0,
// z 0–2,5 na cor do corpo) para a argola dividida. Imprime deitado, já montado, sem suportes.
// Acabamento: liso ou texturado (relevo 0,4 mm só na face, na 2.ª cor).
import { charPolys, csFromPolys, hasGlyph, prismX, afinarParaBico } from '../core/geom.js';

const ALT = 53, LARG = 35, GAP = 8, T = 6.0, FACE = 1.2, BODY = T - FACE;
const R_OUT = 3.4, R_IN = 2.15, PIN_R = 1.6, CLR = 0.55, ZC = 3.2;
const KNUCKLE = 4.6, CHEEK = 2.2, CON_W = KNUCKLE + 2 * CLR + 2 * CHEEK; // 10,1
export const TEXTURAS = {
  diagonal: 'Diagonal', diamante: 'Diamante', pontos: 'Pontos', ondas: 'Ondas', hexagonos: 'Hexágonos',
};
const ACENTOS = { 'Á':'A','À':'A','Â':'A','Ã':'A','Ä':'A','É':'E','È':'E','Ê':'E','Ë':'E','Í':'I','Ì':'I','Î':'I','Ï':'I','Ó':'O','Ò':'O','Ô':'O','Õ':'O','Ö':'O','Ú':'U','Ù':'U','Û':'U','Ü':'U','Ñ':'N' };

function capsula(W, x0, y0, x1, y1, w) {
  const r = w / 2;
  return W.CrossSection.circle(r, 24).translate([x0, y0]).add(W.CrossSection.circle(r, 24).translate([x1, y1])).hull();
}
const rect = (W, x0, y0, x1, y1) => W.CrossSection.square([x1 - x0, y1 - y0]).translate([x0, y0]);
const disco = (W, cx, cy, r, n = 64) => W.CrossSection.circle(r, n).translate([cx, cy]);

// Textura em relevo: padrão 2D recortado pela zona interior da faixa (recuo 0,7 mm dos bordos)
function padraoTextura(W, zona, tipo) {
  const b = zona.bounds();
  const [x0, y0, x1, y1] = [b.min[0] - 4, b.min[1] - 4, b.max[0] + 4, b.max[1] + 4];
  const cx = (b.min[0] + b.max[0]) / 2, cy = (b.min[1] + b.max[1]) / 2;
  const partes = [];
  const rib = (ang, off, w = 1.3) => { // nervura comprida rodada em torno do centro
    const a = ang * Math.PI / 180, L = 90;
    const dx = Math.cos(a), dy = Math.sin(a), nx = -dy, ny = dx;
    const px = cx + nx * off, py = cy + ny * off;
    partes.push(capsula(W, px - dx * L / 2, py - dy * L / 2, px + dx * L / 2, py + dy * L / 2, w));
  };
  if (tipo === 'diagonal') { for (let o = -60; o <= 60; o += 3.4) rib(45, o); }
  else if (tipo === 'diamante') { for (let o = -60; o <= 60; o += 3.4) { rib(45, o); rib(-45, o); } }
  else if (tipo === 'pontos') {
    for (let y = y0, j = 0; y <= y1; y += 3.4, j++)
      for (let x = x0 + (j % 2) * 1.7; x <= x1; x += 3.4) partes.push(disco(W, x, y, 0.85, 28));
  } else if (tipo === 'ondas') {
    for (let y = y0; y <= y1; y += 3.6) {
      let prev = null;
      for (let x = x0; x <= x1; x += 2.2) {
        const p = [x, y + 0.95 * Math.sin((x - x0) / 7.2 * 2 * Math.PI)];
        if (prev) partes.push(capsula(W, prev[0], prev[1], p[0], p[1], 1.15));
        prev = p;
      }
    }
  } else if (tipo === 'hexagonos') {
    const R = 2.6, w = 1.0; // anel hexagonal (parede ~1,0), favo
    const hex = (hx, hy, r) => new W.CrossSection([Array.from({ length: 6 }, (_, i) => {
      const a = Math.PI / 3 * i + Math.PI / 6; return [hx + r * Math.cos(a), hy + r * Math.sin(a)];
    })]);
    const dx = Math.sqrt(3) * R, dy = 1.5 * R;
    for (let row = 0, y = y0; y <= y1 + R; y += dy, row++)
      for (let x = x0 + (row % 2) * dx / 2; x <= x1 + R; x += dx)
        partes.push(hex(x, y, R).subtract(hex(x, y, R - w)));
  }
  if (!partes.length) return null;
  let pad = partes[0];
  for (let i = 1; i < partes.length; i++) pad = pad.add(partes[i]);
  const recortado = pad.intersect(zona);
  return recortado.isEmpty() ? null : recortado;
}

export default {
  id: 'letra_articulada',
  versao: '4.3.1',
  nome: 'Letra articulada (inicial personalizada)',
  descricao: 'A tua inicial em 3 faixas articuladas que abanam para a frente e para trás. Escolhe a letra, o tipo de letra, 2 cores e o acabamento: liso ou texturado. 35 × 53 mm, argola incluída.',
  maiusculas: true,
  minChars: 1, maxChars: 1,
  letraUnica: true,          // campo de 1 letra maiúscula única
  fontesInteiras: true,      // só fontes display/letra inteira (sem cursivas)
  maxCoresModelo: 2,         // corpo + face
  ajudaTexto: '(1 letra maiúscula)',
  rotuloTexto: 'Letra',
  fontePadrao: 'Lilita One',
  textoPadrao: 'N',
  partes: [
    { id: 'face', nome: 'Face da letra', slot: 1 },
    { id: 'corpo', nome: 'Corpo e articulações', slot: 2 },
  ],
  parametros: [
    { id: 'acabamento', nome: 'Acabamento', tipo: 'escolha', cliente: true,
      opcoes: [['liso', 'Liso'], ['texturado', 'Texturado']], valor: 'texturado' },
    { id: 'textura', nome: 'Textura', tipo: 'escolha', cliente: true, soSe: ['acabamento', 'texturado'],
      opcoes: Object.entries(TEXTURAS), valor: 'diagonal' },
    { id: 'bico', nome: 'Ajustar letra ao bico 0.4', tipo: 'bool', valor: true },
  ],

  build(ctx, textoBruto, p) {
    const W = ctx.W, font = ctx.font; const avisos = [];
    let ch = [...String(textoBruto || '').toUpperCase()].find(c => /[A-ZÇÁÀÂÃÄÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÑ]/.test(c)) || '';
    if (!ch) throw new Error('Escreve 1 letra maiúscula (A–Z).');
    if (!hasGlyph(font, ch) && ACENTOS[ch]) { avisos.push(`Esta fonte não tem «${ch}»: usámos «${ACENTOS[ch]}».`); ch = ACENTOS[ch]; }
    if (!hasGlyph(font, ch)) throw new Error(`Esta fonte não tem a letra «${ch}». Escolhe outro tipo de letra.`);

    const letraH = ALT - 2 * GAP; // 37 mm de letra + 2 folgas de 8 = 53
    // escala: altura da letra = letraH; largura alvo 35 com distorção horizontal máx. 1,35×
    let cs0 = csFromPolys(W, charPolys(font, ch, 1));
    if (!cs0) throw new Error('Sem letra válida para esta fonte.');
    const b0 = cs0.bounds(), w0 = b0.max[0] - b0.min[0], h0 = b0.max[1] - b0.min[1];
    const sy = letraH / h0, sx = Math.min(LARG / w0, sy * 1.35);
    // charPolys já vem em mm com scale=1 (unidades da fonte); reescalar via transform 2D
    let letra = cs0.translate([-(b0.min[0] + b0.max[0]) / 2, -b0.min[1]]);
    letra = new W.CrossSection(letra.toPolygons().map(poly => poly.map(([x, y]) => [x * sx, y * sy])), 'NonZero');
    if (p.bico !== false) letra = afinarParaBico(W, letra).cs;
    const lb = letra.bounds(), minx = lb.min[0], maxx = lb.max[0], letraW = maxx - minx;

    const cuts = [letraH / 3, 2 * letraH / 3];
    const bandsY = [[0, cuts[0]], [cuts[0] + GAP, cuts[1] + GAP], [cuts[1] + 2 * GAP, ALT]];
    const offsets = [0, GAP, 2 * GAP];
    const bandShapes = bandsY.map(([y0, y1], i) =>
      letra.intersect(rect(W, minx - 5, y0 - offsets[i], maxx + 5, y1 - offsets[i])).translate([0, offsets[i]]));
    const pivotsY = [cuts[0] + GAP / 2, cuts[1] + 1.5 * GAP];

    let cx = Math.min(Math.max(0.31 * letraW, 9.0), letraW / 2 - (CON_W / 2 + 0.2));
    let conectores = 2;
    if (letraW < 30 || cx < 9.0) { conectores = 1; avisos.push('Letra estreita: 1 articulação centrada por junta (2 não cabem com resistência).'); }
    const conX = conectores === 2 ? [-cx, cx] : [0];

    // --- junta donut (perfil YZ extrudido em X) ---
    const donutGeom = pivotsY.map(oy => conX.map(x => {
      const outerP = disco(W, oy, ZC, R_OUT).intersect(rect(W, oy - R_OUT - 1, 0, oy + R_OUT + 1, ZC + R_OUT + 1));
      const holeP = disco(W, oy, ZC, R_IN);
      const ring = prismX(W, outerP.subtract(holeP), x - KNUCKLE / 2, x + KNUCKLE / 2);
      const neckP = new W.CrossSection([[[oy + 0.4, 0.6], [oy + GAP / 2 + 4.5, 0.6], [oy + GAP / 2 + 4.5, BODY],
        [oy + 2.4, ZC + R_OUT - 0.6], [oy + 0.1, ZC + 1.0]]]);
      const neck = prismX(W, neckP, x - KNUCKLE / 2, x + KNUCKLE / 2);
      const upper = ring.add(neck).subtract(prismX(W, holeP, x - KNUCKLE / 2 - 0.1, x + KNUCKLE / 2 + 0.1));
      const armP = rect(W, oy - GAP / 2 - 4.5, 0, oy - 0.7, BODY);
      const cheekP = outerP.add(armP);
      const cheekOff = KNUCKLE / 2 + CLR + CHEEK / 2;
      let lower = prismX(W, cheekP, x - cheekOff - CHEEK / 2, x - cheekOff + CHEEK / 2)
        .add(prismX(W, cheekP, x + cheekOff - CHEEK / 2, x + cheekOff + CHEEK / 2));
      const pinDisc = disco(W, oy, ZC, PIN_R, 56).intersect(rect(W, oy - PIN_R - 1, ZC - PIN_R * 0.55, oy + PIN_R + 1, ZC + PIN_R + 1));
      const pinV = new W.CrossSection([[[oy - PIN_R * 0.82, ZC - PIN_R * 0.55], [oy + PIN_R * 0.82, ZC - PIN_R * 0.55], [oy, ZC - PIN_R - 0.15]]]);
      lower = lower.add(prismX(W, pinDisc.add(pinV), x - CON_W / 2, x + CON_W / 2));
      return { upper, lower };
    }));

    // --- meio-donut/olhal da argola (topo esquerdo, z 0–2,5, cor do corpo) ---
    const topo = bandShapes[2].intersect(rect(W, minx - 5, ALT - 6, maxx + 5, ALT + 1));
    let eyeCx = minx + 4.15;
    if (!topo.isEmpty()) {
      // intervalo de material mais à esquerda junto ao topo
      const fatia = bandShapes[2].intersect(rect(W, minx - 5, ALT - 2.2, maxx + 5, ALT + 1));
      const comps = (fatia.isEmpty() ? topo : fatia).decompose().map(c => c.bounds())
        .sort((a, b) => a.min[0] - b.min[0]);
      if (comps.length) eyeCx = (comps[0].min[0] + comps[0].max[0]) / 2;
    }
    const eyeCy = ALT - 0.2; // 52,8: abertura livre do furo acima da aresta = 1,95 mm
    const eye = disco(W, eyeCx, eyeCy, 4.15).subtract(disco(W, eyeCx, eyeCy, 2.15)).extrude(2.5);

    const texturado = p.acabamento === 'texturado';
    const textura = TEXTURAS[p.textura] ? p.textura : 'diagonal';
    const pieces = [];
    for (let i = 0; i < 3; i++) {
      const [y0, y1] = bandsY[i], shape = bandShapes[i];
      let full = shape.extrude(BODY);
      // pontes traseiras só se a faixa tiver ilhas soltas (ex.: acento, cedilha) — ligam sem tapar a frente
      const ilhas = shape.decompose().filter(c => c.area() > 0.5).sort((a, b) => b.area() - a.area());
      if (ilhas.length > 1) {
        for (const edgeY of [...(i < 2 ? [y1 - 2.2] : []), ...(i > 0 ? [y0 + 2.2] : [])])
          full = full.add(capsula(W, minx + 3, edgeY, maxx - 3, edgeY, 4.4).extrude(1.0));
        const mainB = ilhas[0].bounds();
        for (const isl of ilhas.slice(1)) {
          const ib = isl.bounds(), icx = (ib.min[0] + ib.max[0]) / 2, icy = (ib.min[1] + ib.max[1]) / 2;
          const ty = Math.max(mainB.min[1] + 1, Math.min(mainB.max[1] - 1, icy));
          const tx = Math.max(mainB.min[0] + 1, Math.min(mainB.max[0] - 1, icx));
          full = full.add(capsula(W, icx, icy, tx, ty, 2.2).extrude(1.6));
        }
        avisos.push('Ligámos automaticamente uma parte solta da letra (acento/cedilha) para a peça sair resistente.');
      }
      // face com chanfro em degraus
      let face = shape.extrude(FACE - 0.36).translate([0, 0, BODY]);
      for (let k = 1; k <= 3; k++) {
        const off = shape.offset(-0.12 * k, 'Round', 2, 24);
        if (!off.isEmpty() && off.area() > 0.2)
          face = face.add(off.extrude(0.12 + 1e-3).translate([0, 0, T - 0.36 + 0.12 * (k - 1) - 0.001]));
      }
      full = full.add(face);
      if (i < 2) for (const g of donutGeom[i]) full = full.add(g.lower);       // bochechas + pino
      if (i > 0) for (const g of donutGeom[i - 1]) full = full.add(g.upper);   // anel donut + pescoço
      if (i === 2) full = full.add(eye);
      // separar por z: corpo (cor 2) abaixo de 4,8; face (cor 1) acima — 1 troca de cor
      const slabBody = W.Manifold.cube([300, 300, BODY + 1]).translate([-150, -150, -1]);
      const slabFace = W.Manifold.cube([300, 300, 20]).translate([-150, -150, BODY]);
      let corpo = full.intersect(slabBody);
      let faceM = full.intersect(slabFace);
      if (texturado) {
        const zona = shape.offset(-0.7, 'Round', 2, 32);
        const pad = zona.isEmpty() ? null : padraoTextura(W, zona, textura);
        if (pad) faceM = faceM.add(pad.extrude(0.45).translate([0, 0, T - 0.05]));
      }
      pieces.push({
        nome: `Faixa ${i + 1}`,
        partes: { face: faceM.isEmpty() ? null : faceM, corpo: corpo.isEmpty() ? null : corpo },
        junta: i > 0 ? { pivo: [0, pivotsY[i - 1], ZC], eixo: [1, 0, 0] } : null,
      });
    }
    return {
      pieces, avisos, texto: ch,
      info: {
        'Letra': ch, 'Medidas': '35 × 53 mm (espessura 6,0 mm)',
        'Acabamento': texturado ? `Texturado — ${TEXTURAS[textura]}` : 'Liso',
        'Articulações': `${conectores} por junta (donut Ø6,8, pino Ø3,2, folga 0,55 mm) — abanam para a frente/trás`,
        'Argola': 'meio-donut no topo (furo Ø4,3, parede 2,0 mm), argola incluída',
        'Cores': 'corpo + face (1 troca de cor)',
      },
    };
  },
};

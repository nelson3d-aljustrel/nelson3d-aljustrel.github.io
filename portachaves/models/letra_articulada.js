// Modelo: Letra articulada personalizável (v4.3.4) — inicial maiúscula única em 3 faixas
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
  versao: '4.3.4',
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
    const bandShapes = bandsY.map(([y0, y1], i) => {
      const s = letra.intersect(rect(W, minx - 5, y0 - offsets[i], maxx + 5, y1 - offsets[i])).translate([0, offsets[i]]);
      // descarta lascas minúsculas no corte (ex.: ponta do T a espreitar na faixa do
      // meio) — ficavam como peça solta de ~1 mm³. Ilhas a sério (cedilha) ficam.
      const comps = s.decompose().filter(c => c.area() >= 2.0);
      if (!comps.length) return s;
      return comps.reduce((acc, c) => acc.add(c), comps[0]);
    });
    const pivotsY = [cuts[0] + GAP / 2, cuts[1] + 1.5 * GAP];

    // --- posição dos conectores SOBRE as hastes reais de cada junta (4.3.4) ---
    // Antes iam em posições fixas (±0,31×largura) e em letras como Y/A ficavam a
    // flutuar fora da letra, desligados. Agora, por junta, amostramos o material
    // real nas tiras de ancoragem (4,5 mm junto ao corte, em cima e em baixo) e
    // escolhemos os x onde o braço das bochechas E o pescoço do donut intersectam
    // material a sério, penalizando protrusão para fora da silhueta. Se só houver
    // 1 sítio válido (haste única: I, T, Y em baixo, A em cima…), vai 1 articulação
    // centrada nessa haste, com aviso — nunca conector a flutuar.
    const areaSobre = (tira, x0, x1, y0, y1) => {
      const inter = tira.intersect(rect(W, x0, y0, x1, y1));
      return inter.isEmpty() ? 0 : inter.area();
    };
    const escolherConectores = (j) => {
      const yBaixo = bandsY[j][1], yCima = bandsY[j + 1][0];
      const tiraBaixo = bandShapes[j].intersect(rect(W, minx - 6, yBaixo - 4.5, maxx + 6, yBaixo));
      const tiraCima = bandShapes[j + 1].intersect(rect(W, minx - 6, yCima, maxx + 6, yCima + 4.5));
      // intervalos de material junto ao corte: a pegada do conector tem de caber
      // numa haste (±2 mm), senão fica a flutuar ao lado dela (ex.: Y em baixo)
      const intervalos = (tira, y0, y1) => tira.intersect(rect(W, minx - 6, y0, maxx + 6, y1))
        .decompose().map(c => c.bounds()).map(b => [b.min[0], b.max[0]]);
      const intBaixo = intervalos(tiraBaixo, yBaixo - 1.2, yBaixo);
      const intCima = intervalos(tiraCima, yCima, yCima + 1.2);
      const cabe = (ints, x0, x1) => ints.some(([a, b]) => x0 >= a - 2.0 && x1 <= b + 2.0);
      const cands = [];
      for (let x = minx + 1; x <= maxx - 1 + 1e-6; x += 0.25) {
        const arm = areaSobre(tiraBaixo, x - CON_W / 2, x + CON_W / 2, yBaixo - 4.5, yBaixo);
        const neck = areaSobre(tiraCima, x - KNUCKLE / 2, x + KNUCKLE / 2, yCima, yCima + 4.5);
        const protrusao = Math.max(0, minx - (x - CON_W / 2)) + Math.max(0, (x + CON_W / 2) - maxx);
        const score = Math.min(arm / (CON_W * 4.5), neck / (KNUCKLE * 4.5)) - 0.06 * protrusao;
        cands.push({ x, arm, neck, score,
          cabe: cabe(intBaixo, x - CON_W / 2, x + CON_W / 2) && cabe(intCima, x - KNUCKLE / 2, x + KNUCKLE / 2) });
      }
      const validos = cands.filter(c => c.arm >= 20 && c.neck >= 11 && c.cabe);
      let melhorPar = null;
      for (let a = 0; a < validos.length; a++) for (let b = a + 1; b < validos.length; b++) {
        const sep = validos[b].x - validos[a].x;
        if (sep < CON_W + 1.4) continue;
        const total = validos[a].score + validos[b].score + Math.min(sep, 24) * 0.004;
        if (!melhorPar || total > melhorPar.total) melhorPar = { total, xs: [validos[a].x, validos[b].x] };
      }
      if (melhorPar) return melhorPar.xs;
      const pool = validos.length ? validos : cands;
      const melhor = pool.reduce((m, c) => (c.score > m.score ? c : m), pool[0]);
      return [melhor.x];
    };
    const conXPorJunta = [escolherConectores(0), escolherConectores(1)];
    const conectores = Math.min(conXPorJunta[0].length, conXPorJunta[1].length);
    if (conectores < 2) avisos.push('Nesta letra/fonte uma das juntas só tem uma haste com material para ancorar: 1 articulação centrada nessa haste (resistente e sem peças soltas).');

    // --- junta donut (perfil YZ extrudido em X) ---
    const donutGeom = pivotsY.map((oy, j) => conXPorJunta[j].map(x => {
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
    const eyeCy = ALT - 0.2; // 52,8: abertura livre do furo acima da aresta = 1,95 mm
    // olhal ancorado em material real do topo (4.3.4): o mais à esquerda possível
    // sem ficar desligado — maximiza a interseção do anel com a faixa de cima,
    // penalizando afastamento da esquerda.
    let eyeCx = minx + 4.15, melhorEye = -Infinity, maiorArea = -1;
    for (let x = minx + 1.5; x <= maxx - 1.5 + 1e-6; x += 0.25) {
      const anel = disco(W, x, eyeCy, 4.15).subtract(disco(W, x, eyeCy, 2.15));
      const inter = anel.intersect(bandShapes[2]);
      const area = inter.isEmpty() ? 0 : inter.area();
      if (area > maiorArea) { maiorArea = area; }
      if (area < 12) continue; // ancoragem mínima: nunca olhal desligado (ex.: J)
      const score = area - 0.8 * (x - minx);
      if (score > melhorEye) { melhorEye = score; eyeCx = x; }
    }
    if (melhorEye === -Infinity) { // sem sítio com 12 mm²: o de maior interseção
      for (let x = minx + 1.5; x <= maxx - 1.5 + 1e-6; x += 0.25) {
        const anel = disco(W, x, eyeCy, 4.15).subtract(disco(W, x, eyeCy, 2.15));
        const inter = anel.intersect(bandShapes[2]);
        if (!inter.isEmpty() && inter.area() >= maiorArea - 1e-6) { eyeCx = x; break; }
      }
    }
    const eye = disco(W, eyeCx, eyeCy, 4.15).subtract(disco(W, eyeCx, eyeCy, 2.15)).extrude(2.5);

    const texturado = p.acabamento === 'texturado';
    const textura = TEXTURAS[p.textura] ? p.textura : 'diagonal';
    const pieces = [];
    for (let i = 0; i < 3; i++) {
      const [y0, y1] = bandsY[i], shape = bandShapes[i];
      let full = shape.extrude(BODY);
      // Ilhas da faixa (ex.: braços do V, cedilha do Ç): as que estão ancoradas por
      // um conector/olhal são sub-peças articuladas legítimas — sem pontes a espreitar
      // dos lados (4.3.4). Só as ilhas sem ancoragem (cedilha) levam ponte traseira
      // até à ilha principal.
      const ilhas = shape.decompose().filter(c => c.area() > 0.5).sort((a, b) => b.area() - a.area());
      if (ilhas.length > 1) {
        const ancoras = [];
        if (i < 2) for (const x of conXPorJunta[i]) ancoras.push(rect(W, x - CON_W / 2, y1 - 4.5, x + CON_W / 2, y1));
        if (i > 0) for (const x of conXPorJunta[i - 1]) ancoras.push(rect(W, x - KNUCKLE / 2, y0, x + KNUCKLE / 2, y0 + 4.5));
        // o olhal NÃO conta como âncora: não liga à faixa vizinha (haste esquerda
        // do W ficava solta só com o olhal) — essa ilha leva ponte como as outras
        const ancorada = (isl) => ancoras.some(a => { const inter = isl.intersect(a); return !inter.isEmpty() && inter.area() >= 4; });
        // ponto dentro do material da ilha, o mais perto do alvo (o centro da caixa
        // de uma haste inclinada pode cair fora da letra e a ponte falhava)
        const pontoDentro = (isl, tx, ty) => {
          const b = isl.bounds(); let melhor = null, md = Infinity;
          for (let x = b.min[0] + 0.5; x <= b.max[0]; x += 0.5)
            for (let y = b.min[1] + 0.5; y <= b.max[1]; y += 0.5) {
              const inter = isl.intersect(disco(W, x, y, 0.35, 16));
              if (inter.isEmpty() || inter.area() < 0.25) continue;
              const d = Math.hypot(x - tx, y - ty);
              if (d < md) { md = d; melhor = [x, y]; }
            }
          return melhor || [(b.min[0] + b.max[0]) / 2, (b.min[1] + b.max[1]) / 2];
        };
        let pontes = 0;
        const alvo = ilhas.find(ancorada) || ilhas[0];
        for (const isl of ilhas) {
          if (isl === alvo || ancorada(isl)) continue;
          const [icx, icy] = pontoDentro(isl, 0, (y0 + y1) / 2);
          const [mcx, mcy] = pontoDentro(alvo, icx, icy);
          full = full.add(capsula(W, icx, icy, mcx, mcy, 2.2).extrude(1.6));
          pontes++;
        }
        if (pontes) avisos.push('Ligámos automaticamente uma parte solta da letra (cedilha) para a peça sair resistente.');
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
      // braços separados de letras como V/W/Y são sub-peças ancoradas nos
      // conectores (validadas na matriz 4.3.4), não partes soltas
      ignorarSoltas: true,
      info: {
        'Letra': ch, 'Medidas': '35 × 53 mm (espessura 6,0 mm)',
        'Acabamento': texturado ? `Texturado — ${TEXTURAS[textura]}` : 'Liso',
        'Articulações': `${conXPorJunta[0].length}+${conXPorJunta[1].length} (donut Ø6,8, pino Ø3,2, folga 0,55 mm, ancoradas nas hastes) — abanam para a frente/trás`,
        'Argola': 'meio-donut no topo (furo Ø4,3, parede 2,0 mm), argola incluída',
        'Cores': 'corpo + face (1 troca de cor)',
      },
    };
  },
};

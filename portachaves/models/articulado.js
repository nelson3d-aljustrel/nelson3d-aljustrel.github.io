// Modelo: Nome articulado em coluna (v4.0 — dobradiça centrada com braço diagonal sem tapar letras)
// Letras grossas e recortadas (buracos abertos), umas por baixo das outras, ligadas por dobradiças
// de pino vertical em barril centradas em X=0. Quando a letra tem vão em baixo (ex.: R, A, M, H),
// a haste sai do pino centrado e entra em diagonal numa perna sólida — sem travessa horizontal.
// Argola em cima. Imprime deitado, já montado, sem suportes.
import { fontScaleNome, NOME, camadaZ, charPolys, csFromPolys, normalizarMaiusculas, hasGlyph, pontesParaSoltos, afinarParaBico } from '../core/geom.js';
import { letraChanfrada, argolaArco } from '../core/junta.js';

export default {
  id: 'articulado',
  versao: '4.0.0',
  nome: 'Articulado em coluna (dobra como uma cobra)',
  descricao: 'Letras recortadas umas por baixo das outras, ligadas por dobradiças centradas e discretas. Dobra para os lados. Argola em cima.',
  maiusculas: true,
  minChars: 2, maxChars: 12,
  fontePadrao: 'Luckiest Guy',
  textoPadrao: 'NELSON',
  partes: [
    { id: 'letras', nome: 'Letras', slot: 1 },
    { id: 'letrasBase', nome: 'Base das letras (modo 2 tons)', slot: 2 },
    { id: 'argola', nome: 'Argola', slot: 2 },
  ],
  parametros: [
    { id: 'altura', nome: 'Altura de cada letra (fixa, igual para qualquer nome)', unidade: 'mm', min: 8, max: 24, passo: 0.1, valor: NOME.altura },
    { id: 'espessura', nome: 'Espessura', unidade: 'mm', min: 4, max: 12, passo: 0.02, valor: 11.12 }, // 10 + 1,12 da capa branca 1,76,
    { id: 'camadas', nome: 'Alinhar alturas às camadas (1.ª 0,2 mm + 0,16 mm)', tipo: 'bool', valor: true },
    { id: 'bico', nome: 'Ajustar letras ao bico 0.4 (traços ≥ 1,2 mm, furos ≥ 1 mm)', tipo: 'bool', valor: true },
    { id: 'folga', nome: 'Folga das dobradiças', unidade: 'mm', min: 0.5, max: 0.8, passo: 0.05, valor: 0.6 },
    { id: 'angulo', nome: 'Ângulo máximo por junta', unidade: '°', min: 10, max: 30, passo: 1, valor: 20 },
    { id: 'espaco', nome: 'Espaço extra entre letras', unidade: 'mm', min: 0, max: 4, passo: 0.1, valor: 0 },
    { id: 'chanfro', nome: 'Chanfrar as arestas de cima das letras (0,48 mm a 45°)', tipo: 'bool', valor: false },
    { id: 'argola', nome: 'Argola em arco em cima', tipo: 'bool', valor: true },
    { id: 'modoCor', nome: 'Cor das letras', tipo: 'escolha', opcoes: [['inteira', 'Letra inteira numa cor'], ['topo', 'Só o topo (letras sobre base escura)']], valor: 'topo' },
    { id: 'topoAlt', nome: 'Altura da cor de cima (modo topo)', unidade: 'mm', min: 0.64, max: 6, passo: 0.16, valor: 1.76 },
  ],

  build(ctx, textoBruto, p) {
    const W = ctx.W, font = ctx.font; const avisos = []; const ajB = { engr: 0, furos: 0 };
    const { texto, alterado } = normalizarMaiusculas(textoBruto, /[A-Z0-9Ç]/);
    if (alterado) avisos.push('Acentos, espaços e símbolos foram removidos.');
    const chars = [...texto].slice(0, 12);
    if (chars.length < 1) throw new Error('Escreve pelo menos 1 letra.');
    const Zc = (z) => p.camadas !== false ? camadaZ(z) : z;
    const H = p.altura, T = Zc(p.espessura), clr = Math.max(0.5, p.folga);
    const zCor = p.modoCor === 'topo' ? Zc(T - Math.min(p.topoAlt, T - 1)) : T;
    // Dobradiça e hastes ficam na altura da base (zCor) no modo 2 tons: assim o topo colorido das letras fica 100% limpo e legível!
    const zH = p.modoCor === 'topo' ? zCor : T;
    const sc = fontScaleNome(font, chars.join(''), H);

    // Pino em barril compacto e resistente (centrado em X=0)
    const rp = 2.0, bulge = Math.min(0.85, zH * 0.14), wa = 2.4;
    const rcav = (z) => rp + bulge * (1 - Math.abs(2 * z / zH - 1)) + clr;
    const Ro = rp + bulge + clr + 1.0;

    const angSeg = (() => {
      const rc = rp + bulge + clr, hw = wa / 2 + clr;
      return Math.floor((Math.asin(Math.min(1, (rp + bulge - 0.35) / rc)) - Math.asin(hw / rc)) * 180 / Math.PI);
    })();
    const angulo = Math.min(p.angulo, Math.max(12, angSeg));
    if (angulo < p.angulo) avisos.push(`Ângulo limitado a ±${angulo}° para o pino ficar seguro na dobradiça.`);

    const pinProf = new W.CrossSection([[[0, 0], [rp - 0.15, 0], [rp + bulge * 0.16, 0.35], [rp + bulge, zH / 2], [rp, zH], [0, zH]]]);
    const cavProf = new W.CrossSection([[[0, -1], [rcav(0) + 0.25, -1], [rcav(0) + 0.25, 0.3], [rcav(0.3), 0.3], [rcav(zH / 2), zH / 2], [rcav(zH), zH], [rcav(zH), T + 1], [0, T + 1]]]);
    const pin = pinProf.revolve(48), cav = cavProf.revolve(48);

    const mkWedge = (L) => {
      const A = angulo * Math.PI / 180, hw = wa / 2 + clr;
      const list = [];
      for (let k = -4; k <= 4; k++) {
        const a = Math.PI / 2 + A * k / 4; const c = Math.cos(a), s = Math.sin(a);
        for (const [u, v] of [[0, -hw], [L, -hw], [L, hw], [0, hw]]) list.push([u * c - v * s, u * s + v * c]);
      }
      return new W.CrossSection([list]).hull();
    };

    const capsula = (x0, y0, x1, y1, w) => {
      const r = w / 2;
      return W.CrossSection.circle(r, 24).translate([x0, y0]).add(W.CrossSection.circle(r, 24).translate([x1, y1])).hull();
    };

    // Letras centradas em X=0
    const L = [];
    for (const ch of chars) {
      if (!hasGlyph(font, ch)) { avisos.push(`A fonte não tem a letra «${ch}».`); continue; }
      let cs = csFromPolys(W, charPolys(font, ch, sc));
      if (cs && p.bico !== false) {
        const a = afinarParaBico(W, cs); cs = a.cs;
        ajB.engr = Math.max(ajB.engr, a.engr); ajB.furos += a.furos;
      }
      if (!cs) continue;
      const b = cs.bounds();
      L.push({ ch, cs: cs.translate([-(b.min[0] + b.max[0]) / 2, -b.min[1]]), h: b.max[1] - b.min[1], w: b.max[0] - b.min[0] });
    }
    const n = L.length; if (!n) throw new Error('Sem letras válidas.');

    const solidoEm = (cs, x, y0, y1, w = wa) => {
      const r = W.CrossSection.square([w, y1 - y0]).translate([x - w / 2, y0]);
      return r.subtract(cs).area() <= 0.08 * r.area();
    };

    // Encontra o melhor ponto sólido no FUNDO de uma letra A (preferindo x=0; se houver vão no centro, escolhe a perna sólida mais próxima)
    const pontoFundo = (A) => {
      const lim = Math.max(0, A.w / 2 - wa / 2 - 0.15);
      for (const ent of [2.4, 1.8, 1.2]) {
        // Primeiro tenta centrado em x = 0 (haste reta)
        for (let y = 0; y <= Math.min(2.2, A.h - ent); y += 0.25) {
          if (solidoEm(A.cs, 0, y, y + ent, wa)) return { x: 0, yBot: y, yTop: y + ent, diagonal: false };
        }
        // Sem material no centro (ex.: R, A, M, H, K, N): procura a perna sólida mais próxima de x = 0
        let best = null;
        for (let dx = 0.5; dx <= lim + 0.01; dx += 0.5) {
          for (const sx of [-1, 1]) {
            const x = sx * dx;
            for (let y = 0; y <= Math.min(2.5, A.h - ent); y += 0.25) {
              if (solidoEm(A.cs, x, y, y + ent, wa * 0.92)) {
                const custo = Math.abs(x) + y * 1.4;
                if (!best || custo < best.custo) best = { x, yBot: y, yTop: y + ent, diagonal: true, custo };
                break;
              }
            }
          }
        }
        if (best) return best;
      }
      // Fallback extremo: ponto mais baixo perto do centro
      const k = A.cs.intersect(W.CrossSection.square([A.w, 3.0]).translate([-A.w / 2, 0]));
      const b = k.isEmpty() ? A.cs.bounds() : k.bounds();
      const x = Math.abs(b.min[0]) < Math.abs(b.max[0]) ? b.min[0] + wa / 2 : b.max[0] - wa / 2;
      return { x, yBot: b.min[1], yTop: Math.min(A.h, b.min[1] + 2.2), diagonal: Math.abs(x) > 0.6 };
    };

    // Encontra o melhor ponto sólido no TOPO de uma letra B para ancorar o casquilho centrado em X=0
    const pontoTopo = (B) => {
      const lim = Math.max(0, B.w / 2 - wa / 2 - 0.15);
      // Tenta ancorar diretamente no centro x = 0
      const k0 = B.cs.intersect(W.CrossSection.square([Ro * 1.3, 4.0]).translate([-Ro * 0.65, B.h - 4.0]));
      if (!k0.isEmpty() && k0.area() >= 6.0) return { x: 0, yTop: k0.bounds().max[1], diagonal: false };
      // Sem material no topo central (ex.: U, H, M, V, Y, K, N): liga em diagonal à haste superior mais próxima
      let best = null;
      for (let dx = 0.5; dx <= lim + 0.01; dx += 0.5) {
        for (const sx of [-1, 1]) {
          const x = sx * dx;
          for (let y = B.h; y >= Math.max(2.0, B.h - 3.5); y -= 0.25) {
            if (solidoEm(B.cs, x, y - 2.0, y, wa * 0.92)) {
              const custo = Math.abs(x) + (B.h - y) * 1.4;
              if (!best || custo < best.custo) best = { x, yTop: y, diagonal: true, custo };
              break;
            }
          }
        }
      }
      if (best) return best;
      return { x: 0, yTop: B.h, diagonal: false };
    };

    // Calcular juntas (todas com pivô centrado em X = 0!)
    const juntas = [];
    const eIn = 0.5; // casquilho discreto no topo da letra de baixo
    let usouDiagonal = false;

    for (let i = 0; i < n - 1; i++) {
      const pA = pontoFundo(L[i]);
      const pB = pontoTopo(L[i + 1]);
      if (pA.diagonal || pB.diagonal) usouDiagonal = true;
      juntas.push({ x: 0, pA, pB });
    }

    // Posições Y de cima para baixo
    const ang = angulo * Math.PI / 180;
    L[0].y = 0;
    for (let i = 0; i < n - 1; i++) {
      const j = juntas[i], A = L[i], B = L[i + 1];
      const meia = Math.max(A.w, B.w) / 2;
      const topRel = j.pB.diagonal ? (Ro * 0.95) : Math.max(Ro * 0.75, (B.h - j.pB.yTop) + eIn);
      const dBbox = (topRel + 0.7 + meia * Math.sin(ang)) / Math.cos(ang) + p.espaco;
      // Quando a haste de A é diagonal, precisa de um pequeno "joelho" acima do casquilho para sair da cunha
      const dCol = j.pA.diagonal ? (Ro + clr + 1.75) : (Ro + clr + 0.9);
      j.yPiv = Math.min(A.y - dBbox, A.y + j.pA.yBot - dCol);
      B.y = j.pB.diagonal ? (j.yPiv - Ro * 0.55 - j.pB.yTop) : (j.yPiv + eIn - j.pB.yTop);
    }
    for (const l of L) l.cs = l.cs.translate([0, l.y]);

    // Construir hastes (A → pino) e casquilhos (B)
    const pieces = [];
    const foot = [];
    let argInfo = null;
    for (let i = 0; i < n; i++) {
      let f = null;
      if (i < n - 1) {
        const j = juntas[i];
        const yKnee = j.yPiv + Ro + clr + 0.35;
        let arm;
        if (!j.pA.diagonal) {
          const yTop = L[i].y + j.pA.yTop;
          arm = W.CrossSection.square([wa, Math.max(0.5, yTop - j.yPiv)]).translate([-wa / 2, j.yPiv]);
        } else {
          const stem = W.CrossSection.square([wa, Math.max(0.5, yKnee - j.yPiv)]).translate([-wa / 2, j.yPiv]);
          const diag = capsula(0, yKnee, j.pA.x, L[i].y + j.pA.yTop - 0.5, wa);
          arm = stem.add(diag);
        }
        f = arm;
      }
      if (i > 0) {
        const j = juntas[i - 1];
        let no = W.CrossSection.circle(Ro, 64).translate([0, j.yPiv]);
        if (j.pB.diagonal) {
          const lug = capsula(0, j.yPiv, j.pB.x, L[i].y + j.pB.yTop - 1.8, wa + 0.4);
          no = no.add(lug);
        }
        f = f ? f.add(no) : no;
      }
      foot.push(f);
    }

    // Recorte da dobradiça na peça de baixo (cavidade do pino + cunha de rotação)
    const cortesJ = juntas.map((j, i) => {
      const L2 = Ro + 2.5 + Math.max(0, L[i + 1].y + L[i + 1].h - j.yPiv);
      return W.Manifold.union([cav, mkWedge(L2).extrude(T + 2).translate([0, 0, -1])]).translate([0, j.yPiv, 0]);
    });

    for (let i = 0; i < n; i++) {
      let body = foot[i] ? foot[i].extrude(zH) : null;
      if (i < n - 1) body = body ? body.add(pin.translate([0, juntas[i].yPiv, 0])) : pin.translate([0, juntas[i].yPiv, 0]);
      const lcs = L[i].cs;
      let letras = p.chanfro !== false ? letraChanfrada(W, lcs, T) : lcs.extrude(T);
      if (i > 0) {
        if (body) body = body.subtract(cortesJ[i - 1]);
        letras = letras.subtract(cortesJ[i - 1]);
      }
      let argola = null;
      if (i === 0 && p.argola) {
        const zCorA = p.modoCor === 'topo' ? zCor : Zc(T * 0.695);
        const zR = Math.min(zCorA, Zc(T - 3.52)); // argola ancorada a 7,56 com capa 1,76
        const col = (cs, x, w = 3) => { const k = cs.intersect(W.CrossSection.square([w, 1e3]).translate([x - w / 2, -500])); if (k.isEmpty()) return null; const bb = k.bounds(); return { top: bb.max[1], bot: bb.min[1] }; };
        let best = null; const lim = L[0].w / 2 - 1;
        for (let x = -lim; x <= lim + 1e-6; x += 0.5) {
          const c = col(L[0].cs, x, 3);
          if (c && (!best || c.top > best.top + 0.2 || (Math.abs(c.top - best.top) <= 0.2 && Math.abs(x) < Math.abs(best.x)))) best = { x, top: c.top };
        }
        if (!best) best = { x: 0, top: L[0].cs.bounds().max[1] };
        const A = argolaArco(W, -best.top, best.x, zR); argInfo = A;
        const rot = (m) => m.rotate([0, 0, -90]);
        argola = rot(A.argola); const reb = rot(A.rebaixo);
        letras = letras.subtract(reb); if (body) body = body.subtract(reb);
      }
      if (body) letras = W.Manifold.union([letras, body]);
      if (argola) argola = argola.subtract(letras);
      // Liga qualquer parte solta (ex.: cedilha do Ç)
      const sol = argola ? letras.add(argola) : letras;
      if (sol.decompose().filter(c => c.volume() > 0.5).length > 1) {
        const lb = lcs.bounds();
        let ponte = pontesParaSoltos(W, sol, (lb.min[1] + lb.max[1]) / 2, 0, zH, lb.min[0], lb.max[0]);
        if (ponte) {
          if (i > 0) ponte = ponte.subtract(cortesJ[i - 1]);
          if (i < n - 1) ponte = ponte.subtract(cortesJ[i]);
          letras = letras.add(ponte);
          avisos.push(`Ajustámos automaticamente a ligação da letra «${L[i].ch}» para a peça sair resistente.`);
        }
      }
      let letrasBase = null;
      if (letras && p.modoCor === 'topo') {
        const cima = W.Manifold.cube([1e4, 1e4, T + 1]).translate([-5e3, -5e3, zCor]);
        letrasBase = letras.subtract(cima); letras = letras.intersect(cima);
        if (letrasBase.isEmpty()) letrasBase = null;
      }
      pieces.push({ nome: L[i].ch, partes: { letras, letrasBase, argola }, junta: i > 0 ? { pivo: [0, juntas[i - 1].yPiv, 0], eixo: [0, 0, 1] } : null });
    }
    if (usouDiagonal) avisos.push('Ajustámos automaticamente a ligação entre letras para a peça sair resistente.');
    return {
      pieces, avisos, texto: L.map(l => l.ch).join(''), zCor: p.modoCor === 'topo' ? zCor : undefined,
      info: {
        'Pino (barril)': `Ø${(2 * rp).toFixed(1)}–${(2 * (rp + bulge)).toFixed(1)} mm (centrado)`,
        'Folga das dobradiças': `${clr.toFixed(2)} mm`,
        'Ângulo por junta': `±${angulo}°`,
        'Argola em arco': argInfo ? `furo ${argInfo.furo[0].toFixed(1)} × ${argInfo.furo[1].toFixed(1)} mm` : '-',
        'Chanfro do topo': p.chanfro !== false ? '0.48 mm a 45°' : 'não',
      },
    };
  },
};

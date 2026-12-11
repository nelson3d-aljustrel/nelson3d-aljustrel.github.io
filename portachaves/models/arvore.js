// Modelo: Árvore de Natal com nomes (v1.2.7) — modelo próprio da Nelson 3D.
// Cada linha do texto é uma linha da árvore: a de cima é a mais estreita e as de baixo vão alargando.
// As letras de cada linha ficam coladas umas às outras e cada linha encosta na de baixo, por isso sai tudo
// numa peça só, deitada na mesa, sem suportes. Cada linha é uma parte com a sua cor (CFS).
// Em cima leva uma estrela com o furo da argola; em baixo, o ano (o «tronco»).
import { textPolys, csFromPolys, fontScale, afinarParaBico } from '../core/geom.js';

const MAXL = 6;
const estrela2D = (W, cx, cy, R, r) => { const pts = []; for (let k = 0; k < 10; k++) { const a = Math.PI / 2 + k * Math.PI / 5, q = k % 2 ? r : R; pts.push([cx + q * Math.cos(a), cy + q * Math.sin(a)]); } return new W.CrossSection([pts], 'Positive'); };

export default {
  id: 'arvore',
  versao: '1.0.0',
  nome: 'Árvore de Natal com nomes',
  descricao: 'Uma linha por nome: a de cima mais curta e as de baixo mais largas, em forma de árvore, cada linha na sua cor. Estrela com argola em cima e o ano em baixo. Uma peça só, sem suportes.',
  linhasJuntas: true,
  ajudaTexto: '(uma linha por nome, de cima para baixo — tudo na mesma árvore; máx. 6)',
  fontePadrao: 'Archivo Black',
  textoPadrao: 'NELSON\nMARIA\nFELIZ NATAL',
  partes: [
    { id: 'estrela', nome: 'Estrela e argola', slot: 1 },
    { id: 'linha1', nome: 'Linha 1', slot: 2 },
    { id: 'linha2', nome: 'Linha 2', slot: 4 },
    { id: 'linha3', nome: 'Linha 3', slot: 1 },
    { id: 'linha4', nome: 'Linha 4', slot: 2 },
    { id: 'linha5', nome: 'Linha 5', slot: 4 },
    { id: 'linha6', nome: 'Linha 6', slot: 1 },
    { id: 'ano', nome: 'Ano', slot: 3 },
  ],
  parametros: [
    { id: 'largura', nome: 'Largura da árvore (linha de baixo)', unidade: 'mm', min: 40, max: 90, passo: 1, valor: 60 },
    { id: 'topo', nome: 'Largura da linha de cima', unidade: '%', min: 25, max: 80, passo: 1, valor: 45 },
    { id: 'alturaMax', nome: 'Altura de cada linha', unidade: 'mm', min: 8, max: 18, passo: 0.5, valor: 12 },
    { id: 'espessura', nome: 'Espessura', unidade: 'mm', min: 3, max: 6, passo: 0.2, valor: 4 },
    { id: 'colar', nome: 'Juntar as letras (mais = mais coladas)', unidade: 'mm', min: 0, max: 1.5, passo: 0.1, valor: 0.35 },
    { id: 'bico', nome: 'Ajustar letras ao bico 0.4 (traços ≥ 1,2 mm, furos ≥ 1 mm)', tipo: 'bool', valor: true },
    { id: 'ano', nome: 'Ano (em baixo; vazio = sem ano)', tipo: 'texto', valor: '2026' },
    { id: 'anoAlt', nome: 'Altura do ano', unidade: 'mm', min: 5, max: 14, passo: 0.5, valor: 8 },
    { id: 'estrela', nome: 'Estrela com argola em cima', tipo: 'bool', valor: true },
    { id: 'estrelaR', nome: 'Tamanho da estrela (raio)', unidade: 'mm', min: 7, max: 14, passo: 0.5, valor: 9 },
  ],

  build(ctx, texto, p) {
    const W = ctx.W, font = ctx.font; const avisos = [];
    let linhas = String(texto || '').split(/\s*\/\s*|\n/).map(s => s.trim().toUpperCase()).filter(Boolean);
    if (!linhas.length) throw new Error('Escreve pelo menos um nome.');
    if (linhas.length > MAXL) { avisos.push(`Máximo ${MAXL} linhas: o resto foi cortado.`); linhas = linhas.slice(0, MAXL); }
    const T = p.espessura, s10 = fontScale(font, 10);
    // texto 2D com as letras coladas: espaço negativo + «fecho» (enche os vãos estreitos entre letras)
    const linha2D = (txt, alvoW, hMin, hMax, colar = p.colar, baixo = true) => {
      let cs = csFromPolys(W, textPolys(font, txt, s10, -colar)); if (!cs) return null;
      let b = cs.bounds(); const w = b.max[0] - b.min[0], h = b.max[1] - b.min[1];
      // altura fixa da linha; a largura estica/encolhe até à largura da árvore (letras no máx. 40 % mais largas ou estreitas)
      const ky = hMax / h; let kx = alvoW ? alvoW / w : ky; kx = Math.max(ky * 0.6, Math.min(ky * 1.4, kx));
      cs = cs.scale([kx, ky]); b = cs.bounds(); cs = cs.translate([-(b.min[0] + b.max[0]) / 2, -b.min[1]]);
      if (colar > 0) cs = cs.offset(colar, 'Round', 2, 24).offset(-colar, 'Round', 2, 24).add(cs);
      if (p.bico !== false) cs = afinarParaBico(W, cs).cs;
      // se ainda houver letras soltas, uma barra fina por trás liga-as (fica escondida dentro das letras)
      if (cs.decompose().length > 1) { b = cs.bounds(); const hh = b.max[1] - b.min[1];
        cs = cs.add(W.CrossSection.square([b.max[0] - b.min[0] - 0.8, 0.8]).translate([b.min[0] + 0.4, b.min[1]]));
        avisos.push(`«${txt}»: algumas letras não se tocavam e foram ligadas por uma barra fina em baixo.`); }
      return cs;
    };
    const n = linhas.length; const css = [];
    linhas.forEach((t, i) => { const f = n === 1 ? 1 : (p.topo / 100) + (1 - p.topo / 100) * i / (n - 1);
      const cs = linha2D(t, p.largura * f, p.alturaMax, p.alturaMax); if (cs) css.push({ id: `linha${i + 1}`, nome: `Linha ${i + 1} (${t})`, cs }); });
    // empilhar de cima para baixo com uma folga pequena entre linhas (cada linha lê-se inteira);
    // as linhas ficam presas por pontes curtas onde as letras de cima e de baixo coincidem (da cor da linha de baixo)
    const gap = 0.4; let y = 0; const pos = [];
    for (const L of css) { const b = L.cs.bounds(); const h = b.max[1] - b.min[1]; y -= h; L.cs = L.cs.translate([0, y]); y -= gap; pos.push(L); }
    const ano = String(p.ano || '').trim();
    if (ano) { const cs = linha2D(ano, 0, p.anoAlt, p.anoAlt, Math.min(p.colar, 0.25), true); if (cs) { const h = cs.bounds().max[1]; pos.push({ id: 'ano', nome: `Ano (${ano})`, cs: cs.translate([0, y - h]) }); } }
    const faixa = (y0, y1) => W.CrossSection.square([400, y1 - y0]).translate([-200, y0]);
    for (let i = 1; i < pos.length; i++) { const a = pos[i - 1].cs, b = pos[i].cs, ya = a.bounds().min[1], yb = b.bounds().max[1];
      // colunas onde há letra em cima (fundo da linha de cima) e em baixo (topo da linha de baixo)
      const fa = a.intersect(faixa(ya, ya + 0.8)), fb = b.intersect(faixa(yb - 0.8, yb));
      let col = fa.translate([0, yb - 0.8 - ya]).intersect(fb);
      let pontes = null;
      // só pontes pequenas (2,4 mm de largura, no máx. 4 por linha, bem espalhadas) para a folga entre linhas se ver
      const cands = (col.isEmpty() ? [] : col.decompose()).map(c => c.bounds()).filter(cb => cb.max[0] - cb.min[0] >= 1.4)
        .flatMap(cb => { const w = cb.max[0] - cb.min[0], n = Math.max(1, Math.floor(w / 8)); return Array.from({ length: n }, (_, j) => ({ x: cb.min[0] + w * (j + 0.5) / n, w: Math.min(2.4, w) })); });
      const esc = []; const xr = [Math.max(a.bounds().min[0], b.bounds().min[0]), Math.min(a.bounds().max[0], b.bounds().max[0])];
      for (const alvo of [0, -0.33, 0.33, -0.66, 0.66].map(f => (xr[0] + xr[1]) / 2 + f * (xr[1] - xr[0]) / 2)) {
        let best = null; for (const c of cands) if (!esc.includes(c) && Math.abs(c.x - alvo) < (xr[1] - xr[0]) / 6 && (!best || Math.abs(c.x - alvo) < Math.abs(best.x - alvo))) best = c;
        if (best && esc.length < 4) esc.push(best); }
      for (const c of esc) { const pc = W.CrossSection.square([Math.min(c.w, 1.2), ya - yb + 0.6]).translate([c.x - 0.6, yb - 0.3]); pontes = pontes ? pontes.add(pc) : pc; }
      if (!pontes || pontes.area() < 1) { const xs = [-0.3, 0.3].map(f => f * (Math.min(a.bounds().max[0], b.bounds().max[0]) - Math.max(a.bounds().min[0], b.bounds().min[0])));
        for (const x of xs) { const pc = W.CrossSection.square([1.2, ya - yb + 0.6]).translate([x - 0.6, yb - 0.3]); pontes = pontes ? pontes.add(pc) : pc; }
        avisos.push(`${pos[i].nome}: presa à linha de cima por pontes pequenas.`); }
      pos[i].cs = b.add(pontes); }
    const ordem = [];
    if (p.estrela) { const R = p.estrelaR, top = pos[0].cs.bounds().max[1], cy = top + R * 0.62;
      const st = estrela2D(W, 0, cy, R, R * 0.47).subtract(W.CrossSection.circle(Math.min(2.4, R * 0.27), 48).translate([0, cy]));
      ordem.push({ id: 'estrela', nome: 'Estrela e argola', cs: st }); }
    ordem.push(...pos);
    // partes sem sobreposição: a de cima fica com a zona comum
    let acc = null; const partes = {}; const defs = [];
    const slotPad = Object.fromEntries(this.partes.map(q => [q.id, q.slot]));
    for (const o of ordem) { let cs = acc ? o.cs.subtract(acc) : o.cs; if (!cs.isEmpty()) { const ok = cs.decompose().filter(c => c.area() > 0.3); cs = ok.length ? W.CrossSection.compose(ok) : W.CrossSection.square([0, 0]); } acc = acc ? acc.add(o.cs) : o.cs;
      if (cs.isEmpty()) continue; partes[o.id] = cs.extrude(T); defs.push({ id: o.id, nome: o.nome, slot: slotPad[o.id] }); }
    if (W.Manifold.union(Object.values(partes)).decompose().filter(c => c.volume() > 1).length > 1) avisos.push('Atenção: a árvore ficou em mais de uma peça — aumenta «Juntar as letras».');
    const bb = acc.bounds();
    return {
      pieces: [{ nome: linhas.join(' / '), partes, junta: null }], partesDef: defs, avisos, texto: linhas.join(' / '),
      info: { 'Linhas': String(n), 'Tamanho': `${(bb.max[0] - bb.min[0]).toFixed(1)} × ${(bb.max[1] - bb.min[1]).toFixed(1)} × ${T.toFixed(1)} mm` },
    };
  },
};

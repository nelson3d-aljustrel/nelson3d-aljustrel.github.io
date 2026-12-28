// Exportação: 3MF só com geometria (sem perfis de impressora/filamento) e STL binário
function meshArrays(m) {
  const mesh = m.getMesh(); const np = mesh.numProp; const V = mesh.vertProperties; const T = mesh.triVerts;
  return { V, T, np, nv: V.length / np, nt: T.length / 3 };
}

const f = (x) => (Math.round(x * 1e5) / 1e5).toString();

function objectXml(id, name, m) {
  const { V, T, np, nv, nt } = meshArrays(m);
  const parts = [`<object id="${id}" type="model" name="${esc(name)}"><mesh><vertices>`];
  for (let i = 0; i < nv; i++) parts.push(`<vertex x="${f(V[i * np])}" y="${f(V[i * np + 1])}" z="${f(V[i * np + 2])}"/>`);
  parts.push('</vertices><triangles>');
  for (let i = 0; i < nt; i++) parts.push(`<triangle v1="${T[3 * i]}" v2="${T[3 * i + 1]}" v3="${T[3 * i + 2]}"/>`);
  parts.push('</triangles></mesh></object>');
  return parts.join('');
}
const esc = (s) => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// itens: [{nome, partes:[{nome, manifold}]}]  → um objeto por item, com uma parte por cor
export async function build3MF(JSZip, itens, { titulo = 'PortaChaves3D', centro = [130, 130] } = {}) {
  let id = 1; const objs = []; const build = [];
  let offY = 0; const sp = [];
  // it.limpeza (opcional) = partes do cilindro de limpeza do bico: outro objeto da placa, junto do nome (conta para o espaço ocupado)
  for (const it of itens) { const bb = boundsOfList([...it.partes, ...(it.limpeza || [])].map(p => p.manifold)); sp.push(bb); }
  const totalH = sp.reduce((a, b) => a + (b.max[1] - b.min[1]) + 5, -5);
  offY = centro[1] + totalH / 2;
  itens.forEach((it, k) => {
    const comp = [];
    for (const pt of it.partes) { const oid = id++; objs.push(objectXml(oid, pt.nome, pt.manifold)); comp.push(oid); }
    const gid = id++;
    objs.push(`<object id="${gid}" type="model" name="${esc(it.nome)}"><components>${comp.map(c => `<component objectid="${c}"/>`).join('')}</components></object>`);
    const bb = sp[k]; const h = bb.max[1] - bb.min[1];
    const ty = offY - h / 2 - (bb.min[1] + bb.max[1]) / 2; offY -= h + 5;
    const tx = centro[0] - (bb.min[0] + bb.max[0]) / 2;
    build.push(`<item objectid="${gid}" transform="1 0 0 0 1 0 0 0 1 ${f(tx)} ${f(ty)} ${f(-bb.min[2])}"/>`);
    if (it.limpeza && it.limpeza.length) {   // cilindro de limpeza: um objeto de várias partes empilhadas, com o mesmo deslocamento do nome
      const cc = []; for (const pt of it.limpeza) { const oid = id++; objs.push(objectXml(oid, pt.nome, pt.manifold)); cc.push(oid); }
      const cid = id++;
      objs.push(`<object id="${cid}" type="model" name="${esc('Cilindro de limpeza - ' + it.nome)}"><components>${cc.map(c => `<component objectid="${c}"/>`).join('')}</components></object>`);
      build.push(`<item objectid="${cid}" transform="1 0 0 0 1 0 0 0 1 ${f(tx)} ${f(ty)} ${f(-bb.min[2])}"/>`);
    }
  });
  const model = `<?xml version="1.0" encoding="UTF-8"?>\n<model unit="millimeter" xml:lang="pt-PT" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02"><metadata name="Title">${esc(titulo)}</metadata><metadata name="Application">PortaChaves3D</metadata><resources>${objs.join('')}</resources><build>${build.join('')}</build></model>`;
  const zip = new JSZip();
  zip.file('[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>');
  zip.file('_rels/.rels', '<?xml version="1.0" encoding="UTF-8"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>');
  zip.file('3D/3dmodel.model', model);
  return zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE', compressionOptions: { level: 6 } });
}

function boundsOfList(list) {
  const min = [1e9, 1e9, 1e9], max = [-1e9, -1e9, -1e9];
  for (const m of list) { const b = m.boundingBox(); for (let i = 0; i < 3; i++) { min[i] = Math.min(min[i], b.min[i]); max[i] = Math.max(max[i], b.max[i]); } }
  return { min, max };
}

export function buildSTL(manifolds) {
  let nt = 0; const arrs = manifolds.map(m => { const a = meshArrays(m); nt += a.nt; return a; });
  const buf = new ArrayBuffer(84 + 50 * nt); const dv = new DataView(buf);
  const head = 'PortaChaves3D STL'; for (let i = 0; i < head.length; i++) dv.setUint8(i, head.charCodeAt(i));
  dv.setUint32(80, nt, true); let o = 84;
  for (const { V, T, np, nt: n } of arrs) for (let t = 0; t < n; t++) {
    const a = T[3 * t] * np, b = T[3 * t + 1] * np, c = T[3 * t + 2] * np;
    const ux = V[b] - V[a], uy = V[b + 1] - V[a + 1], uz = V[b + 2] - V[a + 2];
    const vx = V[c] - V[a], vy = V[c + 1] - V[a + 1], vz = V[c + 2] - V[a + 2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1;
    dv.setFloat32(o, nx / l, true); dv.setFloat32(o + 4, ny / l, true); dv.setFloat32(o + 8, nz / l, true); o += 12;
    for (const idx of [a, b, c]) { dv.setFloat32(o, V[idx], true); dv.setFloat32(o + 4, V[idx + 1], true); dv.setFloat32(o + 8, V[idx + 2], true); o += 12; }
    o += 2;
  }
  return new Uint8Array(buf);
}

// Uma parte do 3MF por parte do modelo (sem uniões: evita lascas em faces encostadas).
// O nome indica a cor/slot sugerido, para atribuir o filamento no OrcaSlicer.
export function partesParaExportar(model, res, slots, nomesCores = {}) {
  const out = [];
  for (const def of model.partes) {
    const m = res.partes[def.id]; if (!m || m.isEmpty()) continue;
    const s = slots[def.id] || def.slot;
    out.push({ slot: s, ordem: def.ordem, nome: `${def.nome} - Cor ${s}${nomesCores[s] ? ' (' + nomesCores[s] + ')' : ''}`, manifold: m });
  }
  return out.sort((a, b) => (a.ordem ?? a.slot) - (b.ordem ?? b.slot)); // 4.3.13: def.ordem manda (Mesa1/2/3 do Marco N2)
}

export function objText(m) {
  const mesh = m.getMesh(); const np = mesh.numProp; const V = mesh.vertProperties, T = mesh.triVerts; const out = [];
  for (let i = 0; i < V.length / np; i++) out.push(`v ${V[i * np]} ${V[i * np + 1]} ${V[i * np + 2]}`);
  for (let i = 0; i < T.length / 3; i++) out.push(`f ${T[3 * i] + 1} ${T[3 * i + 1] + 1} ${T[3 * i + 2] + 1}`);
  return out.join('\n');
}

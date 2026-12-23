// joins the vehicle models into one compact GLB: mesh names "<vehicle>.<part>", 16-bit positions, 8-bit normals
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib';
const dir = process.argv[2], bin = []; let off = 0;
const g = { asset: { version: '2.0', generator: 'REAL vehicle pack' }, extensionsUsed: ['KHR_mesh_quantization'], extensionsRequired: ['KHR_mesh_quantization'], scene: 0, scenes: [{ nodes: [] }], nodes: [], meshes: [], accessors: [], bufferViews: [], buffers: [] };
const push = (buf, extra) => { while (off % 4) { bin.push(Buffer.alloc(1)); off++; } g.bufferViews.push({ buffer: 0, byteOffset: off, byteLength: buf.length, ...extra }); bin.push(buf); off += buf.length; return g.bufferViews.length - 1; };
for (const v of ['sedan', 'suv', 'bus', 'wheel']) {
  const f = fs.readFileSync(path.join(dir, v + '.glb')), jl = f.readUInt32LE(12), J = JSON.parse(f.subarray(20, 20 + jl)), B = f.subarray(28 + jl);
  const read = (i) => { const a = J.accessors[i], bv = J.bufferViews[a.bufferView], n = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type], sz = { 5126: 4, 5125: 4, 5123: 2, 5121: 1, 5120: 1, 5122: 2 }[a.componentType], st = bv.byteStride || n * sz, o0 = (bv.byteOffset || 0) + (a.byteOffset || 0), out = new Float64Array(a.count * n);
    for (let k = 0; k < a.count; k++) for (let c = 0; c < n; c++) { const o = o0 + k * st + c * sz; out[k * n + c] = a.componentType === 5126 ? B.readFloatLE(o) : a.componentType === 5125 ? B.readUInt32LE(o) : a.componentType === 5123 ? B.readUInt16LE(o) : a.componentType === 5120 ? Math.max(-1, B.readInt8(o) / 127) : a.componentType === 5122 ? Math.max(-1, B.readInt16LE(o) / 32767) : B.readUInt8(o); } return out; };
  const S = v === 'bus' ? 6 : v === 'wheel' ? 1.05 : 2.4;
  const visit = (ni, T) => { const n = J.nodes[ni]; if (n.rotation || n.scale || n.matrix) throw new Error('unexpected node transform in ' + v); const t = (n.translation || [0, 0, 0]).map((x, i) => x + T[i]);
    if (n.mesh !== undefined) for (const pr of J.meshes[n.mesh].primitives) {
      const P = read(pr.attributes.POSITION), N = read(pr.attributes.NORMAL), I = pr.indices !== undefined ? read(pr.indices) : Float64Array.from({ length: P.length / 3 }, (_, i) => i), c = P.length / 3;
      const pb = Buffer.alloc(c * 8), nb = Buffer.alloc(c * 4), mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
      for (let i = 0; i < c; i++) for (let k = 0; k < 3; k++) { const q = Math.round((P[i * 3 + k] + t[k]) / S * 32767); if (Math.abs(q) > 32767) throw new Error('range ' + v); pb.writeInt16LE(q, i * 8 + k * 2); mn[k] = Math.min(mn[k], q); mx[k] = Math.max(mx[k], q); nb.writeInt8(Math.round(N[i * 3 + k] * 127), i * 4 + k); }
      const ib = Buffer.alloc(I.length * 2); I.forEach((x, i) => ib.writeUInt16LE(x, i * 2));
      const A = g.accessors.length;
      g.accessors.push({ bufferView: push(pb, { byteStride: 8, target: 34962 }), componentType: 5122, normalized: true, count: c, type: 'VEC3', min: mn, max: mx }, { bufferView: push(nb, { byteStride: 4, target: 34962 }), componentType: 5120, normalized: true, count: c, type: 'VEC3' }, { bufferView: push(ib, { target: 34963 }), componentType: 5123, count: I.length, type: 'SCALAR' });
      g.meshes.push({ name: v + '.' + n.name, primitives: [{ attributes: { POSITION: A, NORMAL: A + 1 }, indices: A + 2 }] });
      g.nodes.push({ name: v + '.' + n.name, mesh: g.meshes.length - 1, scale: [S, S, S] }); g.scenes[0].nodes.push(g.nodes.length - 1);
      console.log(v, n.name, I.length / 3, 'triangles');
    }
    for (const k of n.children || []) visit(k, t); };
  for (const r of J.scenes[J.scene || 0].nodes) visit(r, [0, 0, 0]);
}
while (off % 4) { bin.push(Buffer.alloc(1)); off++; }
g.buffers.push({ byteLength: off });
let js = Buffer.from(JSON.stringify(g)); js = Buffer.concat([js, Buffer.alloc((4 - js.length % 4) % 4, 32)]);
const h = Buffer.alloc(20), h2 = Buffer.alloc(8); h.write('glTF', 0); h.writeUInt32LE(2, 4); h.writeUInt32LE(28 + js.length + off, 8); h.writeUInt32LE(js.length, 12); h.write('JSON', 16); h2.writeUInt32LE(off, 0); h2.write('BIN\0', 4);
const out = zlib.gzipSync(Buffer.concat([h, js, h2, ...bin]), { level: 9 }); fs.writeFileSync('public/assets/cars/cars.glb.gz', out); console.log('cars.glb.gz', out.length);

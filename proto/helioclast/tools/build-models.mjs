// Sculta sources -> compact game meshes. node tools/build-models.mjs   (SCULTA=path/to/bin/sculta.mjs skips npx)
// Merges parts by joint ("armR_pad" -> armR), re-centres on pivots, subdivides, bakes ray-traced AO and bevel edge wear per vertex, quantises.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BufferGeometry, BufferAttribute, Vector3, Matrix3, Matrix4, Quaternion, Ray, DoubleSide } from 'three';
import { MeshBVH } from 'three-mesh-bvh';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const MATS = ['ivory', 'team', 'dark', 'steel', 'bronze', 'hull', 'hull2', 'glow', 'hot', 'fin'];
// pivots are Sculta coordinates (Z-up)
const pivots = { body: [0, 0, 1], fins: [0, 0, 1], head: [0, 0, 1.6], armR: [.345, 0, 1.47], barrel: [.345, 0, 1.245], armL: [-.345, 0, 1.47], turbL: [-.335, -.27, 1.4], turbR: [.335, -.27, 1.4], thighL: [-.115, 0, .88], thighR: [.115, 0, .88], shinL: [-.115, 0, .5], shinR: [.115, 0, .5] };
const files = {
  pilot: { edge: .22, ao: .35, bevel: .05, together: true }, enemies: { edge: .7, ao: 1.4, bevel: .16 },
  arena: { edge: 5, ao: 9, bevel: .5 }, boss: { edge: 12, ao: 26, bevel: 2 },
};
const out = {}; const chunks = []; let off = 0;
const push = (ta) => { const b = Buffer.from(ta.buffer, ta.byteOffset, ta.byteLength); const o = off; chunks.push(b); off += b.length; const p = (4 - off % 4) % 4; if (p) { chunks.push(Buffer.alloc(p)); off += p; } return o; };
function readGlb(p) {
  const b = readFileSync(p), jl = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + jl)), bin = b.subarray(20 + jl + 8), parts = [];
  const acc = (i) => { const a = j.accessors[i], v = j.bufferViews[a.bufferView], o = (v.byteOffset || 0) + (a.byteOffset || 0), n = a.count * { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type], T = { 5126: Float32Array, 5125: Uint32Array, 5123: Uint16Array }[a.componentType]; return new T(bin.buffer.slice(bin.byteOffset + o, bin.byteOffset + o + n * T.BYTES_PER_ELEMENT)); };
  for (const n of j.nodes) if (n.mesh !== undefined) for (const pr of j.meshes[n.mesh].primitives) { const m4 = new Matrix4().compose(new Vector3(...(n.translation || [0, 0, 0])), new Quaternion(...(n.rotation || [0, 0, 0, 1])), new Vector3(...(n.scale || [1, 1, 1]))), m3 = new Matrix3().getNormalMatrix(m4), v = new Vector3(), P = acc(pr.attributes.POSITION), N = acc(pr.attributes.NORMAL); for (let i = 0; i < P.length; i += 3) { v.fromArray(P, i).applyMatrix4(m4).toArray(P, i); v.fromArray(N, i).applyMatrix3(m3).normalize().toArray(N, i); } parts.push({ name: n.name, P, N, I: acc(pr.indices), m: MATS.indexOf((j.materials[pr.material].name || '').split('.')[0]) }); }
  return parts;
}
const A = new Vector3(), B = new Vector3(), C = new Vector3(), D = new Vector3();
function tris(parts, bevel) { // unindexed corners with wear flag
  const T = [];
  for (const p of parts) {
    if (p.m < 0) throw new Error('unknown material on ' + p.name);
    const key = (i) => `${Math.round(p.P[i * 3] * 2e3)},${Math.round(p.P[i * 3 + 1] * 2e3)},${Math.round(p.P[i * 3 + 2] * 2e3)}`; const fn = [], ed = new Map();
    for (let t = 0; t < p.I.length; t += 3) {
      A.fromArray(p.P, p.I[t] * 3); B.fromArray(p.P, p.I[t + 1] * 3); C.fromArray(p.P, p.I[t + 2] * 3); const n = B.clone().sub(A).cross(D.copy(C).sub(A)); fn.push({ n: n.clone().normalize(), a: n.length() });
      const k = [0, 1, 2].map((q) => key(p.I[t + q])); for (let q = 0; q < 3; q++) { const a = k[q], b = k[(q + 1) % 3], e = a < b ? a + '|' + b : b + '|' + a; (ed.get(e) || ed.set(e, []).get(e)).push(t / 3); }
    }
    for (let t = 0; t < p.I.length; t += 3) {
      const id = [p.I[t], p.I[t + 1], p.I[t + 2]], V = id.map((i) => new Vector3().fromArray(p.P, i * 3)), N = id.map((i) => new Vector3().fromArray(p.N, i * 3)), L = [0, 1, 2].map((q) => V[q].distanceTo(V[(q + 1) % 3])), f = fn[t / 3], alt = f.a / Math.max(...L); let bends = 0;
      if (alt < bevel) for (let q = 0; q < 3; q++) { const a = key(id[q]), b = key(id[(q + 1) % 3]), o = ed.get(a < b ? a + '|' + b : b + '|' + a).find((x) => x !== t / 3); if (o !== undefined) { const d = fn[o].n.dot(f.n); if (d < .94 && d > .2) bends++; } }
      T.push({ V, N, m: p.m, w: bends ? 1 : 0 });
    }
  }
  return T;
}
function subdivide(T, max) {
  const o = [], st = [...T]; let guard = 0;
  while (st.length && guard++ < 4e5) { const t = st.pop(); let bi = 0, bl = 0; for (let q = 0; q < 3; q++) { const l = t.V[q].distanceTo(t.V[(q + 1) % 3]); if (l > bl) { bl = l; bi = q; } }
    if (bl <= max) { o.push(t); continue; }
    const a = bi, b = (bi + 1) % 3, c = (bi + 2) % 3, mv = t.V[a].clone().lerp(t.V[b], .5), mn = t.N[a].clone().add(t.N[b]).normalize();
    st.push({ V: [t.V[a], mv, t.V[c]], N: [t.N[a], mn, t.N[c]], m: t.m, w: t.w }, { V: [mv, t.V[b], t.V[c]], N: [mn, t.N[b], t.N[c]], m: t.m, w: t.w }); }
  return o;
}
const bvhOf = (T) => { const p = new Float32Array(T.length * 9); T.forEach((t, i) => t.V.forEach((v, q) => v.toArray(p, i * 9 + q * 3))); const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(p, 3)); return new MeshBVH(g); };
const RAYS = Array.from({ length: 40 }, (_, i) => { const z = 1 - (i + .5) / 40 * .98, r = Math.sqrt(1 - z * z), a = i * 2.39996; return new Vector3(r * Math.cos(a), r * Math.sin(a), z); });
function bake(bvh, v, n, max) { const t = Math.abs(n.y) < .9 ? new Vector3(0, 1, 0) : new Vector3(1, 0, 0), x = t.clone().cross(n).normalize(), y = n.clone().cross(x), ray = new Ray(); let s = 0, w = 0; ray.origin.copy(v).addScaledVector(n, max * .008);
  for (const r of RAYS) { ray.direction.set(0, 0, 0).addScaledVector(x, r.x).addScaledVector(y, r.y).addScaledVector(n, r.z); const h = bvh.raycastFirst(ray, DoubleSide, 0, max); w += r.z; s += r.z * (h ? Math.pow(h.distance / max, .7) : 1); } return s / w; }
let total = 0;
for (const [f, o] of Object.entries(files)) {
  const glb = join(tmpdir(), `helio_${process.pid}_${f}.glb`); execFileSync(join(root, 'models/run.sh'), [join(root, `models/${f}.sculta`), glb], { stdio: ['ignore', 'ignore', 'inherit'] });
  const parts = readGlb(glb), groups = {}; for (const p of parts) (groups[p.name.split('_')[0]] ||= []).push(p);
  const TT = Object.fromEntries(Object.entries(groups).map(([k, g]) => [k, tris(g, o.bevel)])), all = o.together ? bvhOf(Object.values(TT).flat()) : null;
  for (const [k, base] of [...Object.entries(TT), ...(f === 'arena' ? ['pillar', 'deck', 'ring'].map((x) => [x + 'F', TT[x]]) : [])]) { // *F = far version, no subdivision
    const T = subdivide(base, { pillar: 11, bridge: 9, deck: 7 }[k] || (k.endsWith('F') ? 60 : o.edge)), bvh = all || bvhOf(base), pv = pivots[k] ? new Vector3(pivots[k][0], pivots[k][2], -pivots[k][1]) : new Vector3(), map = new Map(), P = [], N = [], X = [], I = []; let R = 0;
    for (const t of T) t.V.forEach((v, q) => { const n = t.N[q], key = [v.x, v.y, v.z].map((a) => Math.round(a * 4e3)).join() + '|' + [n.x, n.y, n.z].map((a) => Math.round(a * 40)).join() + t.m + t.w; let i = map.get(key);
      if (i === undefined) { i = P.length / 3; map.set(key, i); const a = t.m === 7 || t.m === 8 ? 1 : bake(bvh, v, n, o.ao), p = v.clone().sub(pv); P.push(p.x, p.y, p.z); R = Math.max(R, Math.abs(p.x), Math.abs(p.y), Math.abs(p.z)); N.push(n.x * 127, n.y * 127, n.z * 127, 0); X.push(a * 255, t.w * 255, t.m, 0); } I.push(i); });
    const nv = P.length / 3; if (nv > 65535) throw new Error(k + ' too many verts');
    const q = new Int16Array(nv * 4); for (let i = 0; i < nv; i++) for (let c = 0; c < 3; c++) q[i * 4 + c] = Math.round(P[i * 3 + c] / R * 32767);
    out[k] = { s: R, nv, ni: I.length, p: push(q), n: push(Int8Array.from(N, Math.round)), x: push(Uint8Array.from(X, Math.round)), i: push(Uint16Array.from(I)) }; total += I.length / 3; console.log(k.padEnd(9), nv, 'verts', I.length / 3, 'tris r', R.toFixed(2));
  }
}
mkdirSync(join(root, 'gen'), { recursive: true }); const bin = Buffer.concat(chunks); writeFileSync(join(root, 'gen/models.js'), `export const META=${JSON.stringify(out)};\nexport const DATA="${bin.toString('base64')}";\n`);
console.log('total', total, 'tris', (bin.length / 1024).toFixed(0), 'KB');

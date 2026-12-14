// Procedural geometry for the one room: merged face mesh (one draw call) and thick-line edge list (one draw call).
// No three.js here: plain arrays. Material ids: 0 stone, 1 glass, 2 bronze.
import { vaultParams } from './echo.js';

export function buildRoom(room) {
  const L = room.length, v = vaultParams(room), hw = v.hw, h0 = v.h0;
  const pos = [], nrm = [], uv = [], mat = [], idx = [];
  const vert = (p, n, u, m) => { pos.push(p[0], p[1], p[2]); nrm.push(n[0], n[1], n[2]); uv.push(u[0], u[1]); mat.push(m); return pos.length / 3 - 1; };
  const tri = (a, b, c) => idx.push(a, b, c);

  // floor
  { const n = [0, 1, 0], a = vert([0, 0, -hw], n, [0, -hw], 0), b = vert([L, 0, -hw], n, [L, -hw], 0), c = vert([L, 0, hw], n, [L, hw], 0), d = vert([0, 0, hw], n, [0, hw], 0); tri(a, b, c); tri(a, c, d); }
  // side walls
  for (const s of [-1, 1]) {
    const n = [0, 0, -s], a = vert([0, 0, s * hw], n, [0, 0], 0), b = vert([L, 0, s * hw], n, [L, 0], 0), c = vert([L, h0, s * hw], n, [L, h0], 0), d = vert([0, h0, s * hw], n, [0, h0], 0);
    tri(a, b, c); tri(a, c, d);
  }
  // vault arc points per half (spring -> apex)
  const N = 18, thMax = Math.acos(v.k / v.r);
  const arcPt = (s, i) => { const th = (thMax * i) / N, zc = -s * v.k; return { z: zc + s * v.r * Math.cos(th), y: h0 + v.r * Math.sin(th), nz: -s * Math.cos(th), ny: -Math.sin(th), arc: v.r * th }; };
  for (const s of [-1, 1]) {
    for (let i = 0; i < N; i++) {
      const p = arcPt(s, i), q = arcPt(s, i + 1);
      const a = vert([0, p.y, p.z], [0, p.ny, p.nz], [0, p.arc], 0), b = vert([L, p.y, p.z], [0, p.ny, p.nz], [L, p.arc], 0);
      const c = vert([L, q.y, q.z], [0, q.ny, q.nz], [L, q.arc], 0), d = vert([0, q.y, q.z], [0, q.ny, q.nz], [0, q.arc], 0);
      tri(a, b, c); tri(a, c, d);
    }
  }
  // end walls: convex outline fan
  const outline = [[-hw, 0], [hw, 0], [hw, h0]];
  for (let i = 1; i <= N; i++) { const p = arcPt(1, i); outline.push([p.z, p.y]); }
  for (let i = N - 1; i >= 0; i--) { const p = arcPt(-1, i); outline.push([p.z, p.y]); }
  for (const X of [0, L]) {
    const n = [X === 0 ? 1 : -1, 0, 0], c0 = vert([X, 5, 0], n, [0, 5], 0), ring = outline.map((p) => vert([X, p[1], p[0]], n, [p[0], p[1]], 0));
    for (let i = 0; i < ring.length; i++) tri(c0, ring[i], ring[(i + 1) % ring.length]);
  }
  // columns: 12-gon prisms, radial normals, up to the vault
  const SIDES = 12, R = room.columnRadius;
  const colH = (cz) => { const az = Math.abs(cz); return h0 + Math.sqrt(v.r * v.r - (az + v.k) * (az + v.k)); };
  for (const [cx, cz] of room.columns) {
    const H = colH(cz);
    for (let i = 0; i < SIDES; i++) {
      const a0 = (i / SIDES) * Math.PI * 2, a1 = ((i + 1) / SIDES) * Math.PI * 2;
      const p0 = [cx + R * Math.cos(a0), cz + R * Math.sin(a0)], p1 = [cx + R * Math.cos(a1), cz + R * Math.sin(a1)];
      const n0 = [Math.cos(a0), 0, Math.sin(a0)], n1 = [Math.cos(a1), 0, Math.sin(a1)];
      const a = vert([p0[0], 0, p0[1]], n0, [a0 * R, 0], 0), b = vert([p1[0], 0, p1[1]], n1, [a1 * R, 0], 0), c = vert([p1[0], H, p1[1]], n1, [a1 * R, H], 0), d = vert([p0[0], H, p0[1]], n0, [a0 * R, H], 0);
      tri(a, b, c); tri(a, c, d);
    }
  }
  // bell (lathe) - bronze
  const bell = room.bell, bc = bell.center, bh = bell.height;
  const prof = [[0.12, 0.5], [0.2, 0.46], [0.34, 0.36], [0.5, 0.18], [0.7, 0.0], [0.86, -0.2], [0.98, -0.4], [1.0, -0.5]].map(([r, y]) => [r * bell.radius * 1.0, y * bh]);
  const BS = 16;
  for (let j = 0; j < prof.length - 1; j++) for (let i = 0; i < BS; i++) {
    const a0 = (i / BS) * Math.PI * 2, a1 = ((i + 1) / BS) * Math.PI * 2, [r0, y0] = prof[j], [r1, y1] = prof[j + 1];
    const mk = (r, y, a, u) => vert([bc[0] + r * Math.cos(a), bc[1] + y, bc[2] + r * Math.sin(a)], norm([Math.cos(a), (r1 - r0) === 0 ? 0 : -(y1 - y0) / (r1 - r0) * 0 + 0.25, Math.sin(a)]), [u, y + 10], 2);
    const a = mk(r0, y0, a0, a0 * r0), b = mk(r0, y0, a1, a1 * r0), c = mk(r1, y1, a1, a1 * r1), d = mk(r1, y1, a0, a0 * r1);
    tri(a, b, c); tri(a, c, d);
  }
  // rose window disc (glass); uv = (angle, radius), sits just in front of the far wall
  const g = room.glass, gy = g.center[0], gz = g.center[1], GS = 48;
  { const n = [-1, 0, 0], c0 = vert([L - 0.03, gy, gz], n, [0, 0], 1), ring = [];
    for (let i = 0; i < GS; i++) { const a = (i / GS) * Math.PI * 2; ring.push(vert([L - 0.03, gy + g.radius * Math.sin(a), gz + g.radius * Math.cos(a)], n, [a, g.radius], 1)); }
    for (let i = 0; i < GS; i++) tri(c0, ring[i], ring[(i + 1) % GS]); }

  // ---- edges (crease lines) ----
  const eA = [], eB = [], eM = [];
  const seg = (a, b, m) => { eA.push(...a); eB.push(...b); eM.push(m); };
  const poly = (pts, m, close = false) => { for (let i = 0; i < pts.length - (close ? 0 : 1); i++) seg(pts[i], pts[(i + 1) % pts.length], m); };
  const archAt = (x, s, i) => { const p = arcPt(s, i); return [x, p.y, p.z]; };
  const ribs = []; for (let x = 0; x <= L + 1e-6; x += room.ribSpacing) ribs.push(x);
  for (const x of ribs) {
    const pts = []; for (let i = 0; i <= N; i++) pts.push(archAt(x, -1, i)); for (let i = N - 1; i >= 0; i--) pts.push(archAt(x, 1, i));
    poly(pts, 0);
    seg([x, 0, -hw], [x, h0, -hw], 0); seg([x, 0, hw], [x, h0, hw], 0);          // pilasters
  }
  for (const s of [-1, 1]) {
    seg([0, 0, s * hw], [L, 0, s * hw], 0); seg([0, h0, s * hw], [L, h0, s * hw], 0);   // wall foot and springline
    for (const i of [Math.round(N / 2)]) seg(archAt(0, s, i), archAt(L, s, i), 0);           // mid-vault line
  }
  seg([0, 0, -hw], [0, 0, hw], 0); seg([L, 0, -hw], [L, 0, hw], 0);
  seg([0, v.h0 + v.rise, 0], [L, v.h0 + v.rise, 0], 0);                                       // ridge
  const ring = (cx, cz, y, r, n, m) => { const pts = []; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; pts.push([cx + r * Math.cos(a), y, cz + r * Math.sin(a)]); } poly(pts, m, true); };
  for (const [cx, cz] of room.columns) {
    const H = colH(cz);
    for (let i = 0; i < SIDES; i++) { const a = (i / SIDES) * Math.PI * 2; seg([cx + R * Math.cos(a), 0, cz + R * Math.sin(a)], [cx + R * Math.cos(a), H, cz + R * Math.sin(a)], 0); }
    for (const y of [0.0, 0.7, H - 1.0, H - 0.2]) ring(cx, cz, y, R * (y < 1 ? 1.12 : 1.0), SIDES, 0);
  }
  // bell
  for (let j = 0; j < prof.length; j++) ring(bc[0], bc[2], bc[1] + prof[j][1], prof[j][0], BS, 2);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; poly(prof.map(([r, y]) => [bc[0] + r * Math.cos(a), bc[1] + y, bc[2] + r * Math.sin(a)]), 2); }
  seg([bc[0], bc[1] + prof[0][1], bc[2]], [bc[0], colH(bc[2]) + 0, bc[2]], 2);
  // glass: rim, tracery rings, radial leading (all on the far wall plane)
  const gx = L - 0.04, gpt = (r, a) => [gx, gy + r * Math.sin(a), gz + r * Math.cos(a)];
  for (const r of [g.radius, g.radius * 0.64, g.radius * 0.3]) { const pts = []; for (let i = 0; i < 48; i++) pts.push(gpt(r, (i / 48) * Math.PI * 2)); poly(pts, 1, true); }
  for (let i = 0; i < 16; i++) seg(gpt(g.radius * 0.3, (i / 16) * Math.PI * 2), gpt(g.radius, (i / 16) * Math.PI * 2), 1);

  return {
    faces: { pos: new Float32Array(pos), nrm: new Float32Array(nrm), uv: new Float32Array(uv), mat: new Float32Array(mat), idx: new Uint32Array(idx) },
    edges: { a: new Float32Array(eA), b: new Float32Array(eB), mat: new Float32Array(eM), count: eM.length },
    stats: { triangles: idx.length / 3, edgeSegments: eM.length },
  };
}
function norm(v) { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }

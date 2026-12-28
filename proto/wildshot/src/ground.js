// The desert: one height field per chapter (two baked maps), shared by the rules and the vertex shader. No DOM, no three.js.
export const NA = 512, CA = .5, NB = 256, CB = 8, HA = NA * CA / 2, HB = NB * CB / 2; // near map: 256 m at 0.5 m.  far map: 2 km at 8 m
export const cl = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, mix = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const hs = (i, j, s) => { let h = Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(s, 1274126177) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; }, q3 = (t) => t * t * t * (t * (t * 6 - 15) + 10);
export const vn = (x, y, s = 0) => { const i = Math.floor(x), j = Math.floor(y), u = q3(x - i), v = q3(y - j); return mix(mix(hs(i, j, s), hs(i + 1, j, s), u), mix(hs(i, j + 1, s), hs(i + 1, j + 1, s), u), v); };
export const fb = (x, y, s = 0, o = 4) => { let r = 0, a = .5; for (let i = 0; i < o; i++) { r += a * vn(x, y, s + i); x = x * 2.03 + 17; y = y * 2.03 + 5; a *= .5; } return r; };
// a wind-blown ridge: long soft climb, knife crest, short steep slip face
const ridge = (p, a = .70) => { p -= Math.floor(p); return p < a ? (() => { const t = p / a; return t * t * (1.55 - .55 * t); })() : Math.pow((1 - p) / (1 - a), 1.35); };
export const dunes = (x, z, { dir = .5, len = 46, amp = 5, warp = 14, s = 1, k = .3 } = {}) => { const c = Math.cos(dir), d = Math.sin(dir), u = x * c + z * d, v = -x * d + z * c, w = (vn(u / 60, v / 38, s) - .5) * warp + (vn(u / 21, v / 15, s + 3) - .5) * warp * .3; const big = ridge((u + w) / len + .13), am = .30 + .9 * vn(u / 95, v / 70, s + 7); const sm = ridge((u * .93 + v * .36 + w * .7) / (len * k) + .4) * .16; return amp * (big * am + sm * (1 - .5 * big)); };
// chapter lands. raw(x,z) -> height ; mask 0 sand .. 1 rock ; crust 0..1 cracked mud
const flat = (d, r0, r1) => ss(r0, r1, d);
export const DOCK = { x: 0, z: -40, floor: -5.4, level: -.55 };
export const LANDS = {
  open: { raw: (x, z) => dunes(x, z, { amp: 6.5, len: 52 }) + fb(x / 300, z / 300, 9) * 16 - 8, crust: () => 0 },
  // a dry harbour: wide cracked bay, and at its far end a dock pit (5 m deep, ramp on the south side, quay wall on the north side)
  harbour: { raw: (x, z) => { const bay = Math.hypot(x * .80, (z + 8) * .60), e = flat(bay, 36, 62); let h = mix(-.4 + .35 * fb(x / 9, z / 9, 5), 3.4 + dunes(x, z, { amp: 5.5, len: 44, dir: .9 }), e) + fb(x / 300, z / 300, 9) * 8 * flat(bay, 60, 200); const n = (vn(x / 3, z / 3, 41) - .5) * .8, px = Math.abs(x), pz = z - DOCK.z, side = ss(12.6, 9.6, px + n), north = ss(-12.6, -10.8, pz + n), ramp = ss(24, 2, pz); return mix(h, DOCK.floor + .25 * fb(x / 4, z / 4, 6), side * north * ramp); }, crust: (x, z) => 1 - flat(Math.hypot(x * .80, (z + 8) * .60), 36, 50) },
  walk: { raw: (x, z) => { const a = Math.abs(x), e = flat(a, 26, 58), per = (f) => { const t = ss(HA - 40, HA, z); return f(z) * (1 - t) + f(z - 2 * HA) * t; }; return per((q) => mix(.25 * fb(x / 11, q / 11, 5), dunes(x, q, { amp: 7, len: 40, dir: .2, s: 4 }) + 1, e)); }, crust: () => 0, wrap: true },
  noon: { raw: (x, z) => { const c = Math.sin(z / 34) * 13 + Math.sin(z / 13) * 3, d = Math.abs(x - c), e = flat(d, 11, 27), end = flat(Math.hypot(x, z + 96), 40, 26); return mix(.4 * fb(x / 8, z / 8, 5), 13 + dunes(x, z, { amp: 7, len: 34, dir: .1, s: 8 }), e * end) + fb(x / 200, z / 200, 3) * 4; }, crust: () => 0 },
  city: { raw: (x, z) => dunes(x, z, { amp: 4.2, len: 38, dir: 1.2, s: 12 }) * (.35 + .65 * flat(Math.hypot(x, z), 14, 60)) + fb(x / 200, z / 200, 6) * 8 - 4, crust: () => 0 },
  mesa: { raw: (x, z) => { const top = (cx, cz, r, k) => { const a = Math.atan2(z - cz, x - cx), d = Math.hypot(x - cx, z - cz) + (vn(a * 2.2 + 9, k, 31) - .5) * r * .30 + (vn(x / 6, z / 6, 7) - .5) * 3; return 1 - ss(r - 2.5, r + 3.2, d); }; const m = Math.max(top(0, 34, 23, 1), top(-6, -20, 20, 2), top(12, -72, 27, 3)); return -46 + m * (46 + .5 * fb(x / 7, z / 7, 3)) + (1 - m) * dunes(x, z, { amp: 6, s: 20 }); }, crust: () => 0 },
  well: { raw: (x, z) => { const d = Math.hypot(x, z), e = flat(d, 20, 70); return mix(-.7 + .02 * d + .3 * fb(x / 9, z / 9, 5), dunes(x, z, { amp: 8, len: 48, dir: 2.1, s: 25 }) + 2.5, e); }, crust: (x, z) => .75 * (1 - flat(Math.hypot(x, z), 9, 24)) },
};
export function buildGround(name) {
  const L = LANDS[name], A = new Float32Array(NA * NA * 4), B = new Float32Array(NB * NB * 4), far = L.wrap ? (x, z) => dunes(x, z, { amp: 9, len: 60, dir: .2, s: 4 }) + 2 : L.raw;
  const fill = (O, n, c, f) => { const h = n * c / 2, H = new Float32Array(n * n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) H[i + j * n] = f((i + .5) * c - h, (j + .5) * c - h); const at = (i, j) => H[cl(i, 0, n - 1) + (L.wrap ? (j + n) % n : cl(j, 0, n - 1)) * n]; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const o = (i + j * n) * 4, gx = (at(i + 1, j) - at(i - 1, j)) / (2 * c), gz = (at(i, j + 1) - at(i, j - 1)) / (2 * c), x = (i + .5) * c - h, z = (j + .5) * c - h; O[o] = H[i + j * n]; O[o + 1] = gx; O[o + 2] = gz; O[o + 3] = L.crust(x, z) + (Math.hypot(gx, gz) > 1.05 ? 2 : 0); } };
  fill(A, NA, CA, L.raw); fill(B, NB, CB, far);
  const sam = (M, n, c, x, z, k) => { const h = n * c / 2; let u = (x + h) / c - .5, v = (z + h) / c - .5; if (L.wrap) v = ((v % n) + n) % n; else v = cl(v, 0, n - 1.001); u = cl(u, 0, n - 1.001); const i = u | 0, j = v | 0, p = u - i, q = v - j, a = (i2, j2) => M[(i2 + (j2 % n) * n) * 4 + k]; return mix(mix(a(i, j), a(i + 1, j), p), mix(a(i, j + 1), a(i + 1, j + 1), p), q); };
  const W = (x, z) => { const m = L.wrap ? Math.abs(x) : Math.max(Math.abs(x), Math.abs(z)); return ss(HA - 22, HA - 6, m); };
  const get = (x, z, k) => { const w = W(x, z); return w <= 0 ? sam(A, NA, CA, x, z, k) : w >= 1 ? sam(B, NB, CB, x, z, k) : mix(sam(A, NA, CA, x, z, k), sam(B, NB, CB, x, z, k), w); };
  return { name, A, B, wrap: !!L.wrap, scroll: 0, base(x, z) { return get(x, z + this.scroll, 0); }, grad(x, z) { return [get(x, z + this.scroll, 1), get(x, z + this.scroll, 2)]; } };
}
// ---- places. index = chamber
export const SEA = 0, JUNGLE = 1, WINTER = 2, CITY = 3, SKY = 4, HOME = 5, PLACES = ['sea', 'jungle', 'winter', 'city', 'sky', 'home'], NAMES = ['Sea', 'Jungle', 'Winter', 'City', 'Sky', 'Home'];
// how a live circle z = { x, z, y, r } reshapes the ground; the same formula runs in the vertex shader (look.js)
export const zoneW = (q, x, z) => q && q.r > .1 ? 1 - ss(q.r * .74, q.r, Math.hypot(x - q.x, z - q.z)) : 0;
export const zoneFloor = (k, q, d) => { const t = cl(d / Math.max(q.r, .1)); return q.y + (k === SEA ? -2.1 * (1 - t * t * t) + .02 : k === JUNGLE ? .28 * Math.sin(d * .8) * (1 - t) : k === WINTER ? .30 * (1 - t) : k === HOME ? .35 * (1 - t * t) : 0); };
export function groundAt(g, Z, x, z) { let h = g.base(x, z); for (let k = 0; k < 6; k++) { const q = Z[k]; if (!q || q.r < .1) continue; const w = zoneW(q, x, z); if (w > 0 && !q.deep) h = mix(h, zoneFloor(k, q, Math.hypot(x - q.x, z - q.z)), w); } return h; }

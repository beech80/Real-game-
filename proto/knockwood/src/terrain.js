// The valley: a flat clearing, a river to the east, forest slopes, mountains. Pure numbers: the rules, the picture and the paths all use this.
const { sin, cos, abs, max, min, hypot, floor, PI } = Math;
export const cl = (x, a = 0, b = 1) => max(a, min(b, x)), ss = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;
export const hs = (n, k = 0) => { let h = Math.imul(n | 0, 374761393) + Math.imul(k + 7, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
const h2 = (x, y) => hs(x * 7919 + y * 104729, 3), sm = (t) => t * t * (3 - 2 * t);
export const vn = (x, y) => { const i = floor(x), j = floor(y), u = sm(x - i), v = sm(y - j); return mix(mix(h2(i, j), h2(i + 1, j), u), mix(h2(i, j + 1), h2(i + 1, j + 1), u), v); };
export const fbm = (x, y, o = 4) => { let s = 0, a = .5; for (let i = 0; i < o; i++) { s += a * vn(x, y); a *= .5; x = x * 2.03 + 11.3; y = y * 2.03 + 5.7; } return s; };
export const WATER = -.62, BR = { x: 16.6, z: 1.5, n: 7, u: 2.4 };                 // bridge line: node i is at x + i*u
export const river = (z) => 25 + 5.5 * (sin((z - 1.5) * .045) + .35 * sin((z - 1.5) * .11)), half = (z) => 7.4 + 1.6 * sin((z - 1.5) * .06);
// + inside the river, - on land: metres from the bank
export const wet = (x, z) => half(z) - abs(x - river(z));
export function ground(x, z) {
  const r = hypot(x, z), w = wet(x, z), n = fbm(x * .06, z * .06, 3) - .45; let h = n * 2.6 * ss(13, 34, r) + (vn(x * .5, z * .5) - .5) * .10 * ss(3, 12, r);
  h += ss(34, 150, r) * 26 * (.4 + fbm(x * .012 + 3, z * .012, 3)) * (1 - .75 * ss(26, 6, -w)); const rg = 1 - abs(2 * fbm(x * .0055 + 9, z * .0055 + 2, 5) - .95) * 1.5; h += ss(130, 330, r) * (60 + 150 * max(0, rg)) * (.35 + .65 * ss(.35, .95, abs(x) / (r + 1) + .18)); // the valley stays open to the north and south
  const bank = ss(-1.5, 2.4, w); return mix(h, -2.7 - .5 * vn(x * .3, z * .3), bank) + (w < 0 && w > -4 ? .10 * sin(w * 2) * 0 : 0); }

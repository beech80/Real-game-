// Costume pieces that sit on a torso table: panels, braid, buttons, skirts, ruffs, bows.
import { F, D, sin, cos, exp, abs, min, max, hypot, PI, ss, g, mix, T, lin, loft, ring, limb, sheet, tube, rev, mv, rot, uni, qmid } from './shape.mjs';
import { arm, ARM, SH, UA, FA, W } from './body.mjs';
export const TORSO = [[.885, 0, -.002, .150, .098, .118], [.93, 0, -.002, .147, .100, .118], [.985, 0, 0, .129, .094, .100], [1.045, 0, .003, .110, .084, .080], [1.10, 0, .004, .113, .090, .082], [1.17, 0, .004, .130, .108, .094], [1.24, 0, .002, .146, .124, .104], [1.30, 0, -.002, .158, .118, .108], [1.345, 0, -.006, .163, .098, .102], [1.378, 0, -.010, .140, .078, .088], [1.402, 0, -.012, .096, .062, .072], [1.418, 0, -.010, .062, .056, .058]];
export class Torso { constructor(rows = TORSO, off = 0) { this.rows = rows.map((r) => [r[0], r[1], r[2], r[3] + off, r[4] + off, r[5] + off]); this.t = T(this.rows); }
  // surface point at height z, angle a (radians, 0 = front, + = her left), pushed out by o
  at(z, a, o = 0) { const [cx, cy, rx, rf, rb] = this.t(z), s = sin(a), c = cos(a), q = 1 + .06 * abs(sin(2 * a)); return [cx - (rx * q + o) * s, cy + ((c > 0 ? rf : rb) * q + o) * c, z]; }
  mesh(n = 30, seg = 48, off = null) { const zs = lin(this.rows[0][0], this.rows[this.rows.length - 1][0], n); return loft(zs, ring(seg), (z, a) => this.at(z, a, off ? off(z, a) : 0)); } }
export const line = (to, pts, r, n = 16, o = .003, seg = 6) => tube(qmid(pts, n).map(([z, a]) => to.at(z, a * D, o)), r, seg);
export const panel = (to, z0, z1, a0, a1, o, t = .005, nz = 16, na = 12) => sheet(lin(z1, z0, nz).map((z) => lin((typeof a0 === 'function' ? a0(z) : a0) * D, (typeof a1 === 'function' ? a1(z) : a1) * D, na).map((a) => to.at(z, a, o))), t);
export const button = (to, z, a, r = .0085, o = .008) => { const p = to.at(z, a * D, o); return mv(`sphere(${r},segs=10,rings=6) | scale(1,0.62,1) | rot(0,0,${F(a)})`, ...p); };
// sleeve in arm space, soft folds at the elbow and shoulder
export function sleeve(rows, n = 34, seg = 30, amp = .003, freq = 95) { return limb(rows, n, seg, (z, a) => { const e = g(z + UA, .045), s2 = g(z + .03, .05); return amp * (e * sin(z * freq * 1.7 + 1.5 * cos(a)) * (1 - .6 * cos(a)) + .55 * s2 * sin(a * 9 + z * 40) + .28 * sin(z * freq + 2.2 * sin(a + 1))); }); }
// ruffled lace band round a limb (arm space) or anywhere: r0 -> r1 with n waves
export const ruffle = (r0, r1, z0, z1, n, amp, t = .0016, rows = 4, ea = 1, per = 6) => sheet(lin(0, 1, rows).map((v) => lin(0, 2 * PI * (1 - 1 / (n * per)), n * per).map((a) => { const w = sin(a * n), r = mix(r0, r1, v) + amp * .35 * v * cos(a * n * 1), z = mix(z0, z1, Math.pow(v, 1.3)) + amp * w * (.25 + .75 * v); return [-r * sin(a), r * ea * cos(a), z]; })), t, true);
// skirt sheet round the hips. a is measured from the BACK; hem(a) -> z; rad(v,a) -> [rx, ry]
export function skirt(to, o) { const { z0 = .985, a0, a1, hem, flare, folds = 9, amp = .018, t = .005, nv = 16, na = 40, off = .006, ph = 0, curl = 0 } = o; return sheet(lin(0, 1, nv).map((v) => lin(a0 * D, a1 * D, na).map((b, i) => { const a = b + PI, zh = hem(b / D), z = mix(z0, zh, v), zt = max(z, .9), p = to.at(zt, a, off), d = max(0, z0 - z), fl = flare(b / D) * Math.pow(d / .5, .85) * .5 + amp * Math.min(1, d / .28) * sin(b * folds + ph) + curl * v * v * (i / (na - 1) - .5); return [p[0] - fl * sin(a), p[1] + fl * cos(a), z]; })), t); }
export const edge = (rows, r) => tube(rows, r, 6);

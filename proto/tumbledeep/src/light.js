// One light idea for every place. Day comes into the cave from both ends of one long shaft: whichever way is down, one end shines on your floor.
import { T } from '../../kit/src/gfx.js'; import { HOLE } from './world.js';
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), { exp, min, max } = Math;
// a: the end above, b: the end below (sun colour). sky: cool fill from the open end. warm: light thrown back by lit rock. base: light from everywhere. fog, open: the air far off and towards the opening. d: how thick the air is
export const LIGHT = {
  step: { a: [4.6, 3.9, 2.7], b: [4.4, 3.7, 2.7], sky: [.20, .30, .40], warm: [.17, .13, .08], base: [.30, .36, .42], fog: [.13, .20, .27], open: [.95, .92, .80], d: .0135 }, // early sun on the last safe step
  drop: { a: [4.4, 4.1, 3.4], b: [4.9, 3.6, 2.1], sky: [.22, .31, .38], warm: [.18, .13, .07], base: [.30, .37, .41], fog: [.15, .22, .28], open: [1.0, .95, .78], d: .0125 }, // noon above, gold below
  river: { a: [4.8, 3.8, 2.4], b: [4.3, 3.9, 3.1], sky: [.18, .30, .42], warm: [.20, .14, .08], base: [.29, .36, .43], fog: [.12, .21, .29], open: [1.05, .92, .72], d: .014 }, // sun behind the water
  boat: { a: [5.2, 3.5, 1.9], b: [4.9, 3.5, 2.1], sky: [.17, .27, .44], warm: [.21, .13, .07], base: [.28, .34, .45], fog: [.13, .19, .30], open: [1.2, .86, .56], d: .0135 }, // late gold, blue shade
  hold: { a: [4.9, 3.4, 2.3], b: [4.6, 3.3, 2.4], sky: [.20, .27, .42], warm: [.20, .13, .09], base: [.31, .34, .44], fog: [.17, .20, .30], open: [1.15, .84, .66], d: .013 }, // the last hour, before the camp fire
  // the copper city: low sun down a street of metal roofs, green shade
  mat: { a: [5.4, 3.7, 2.1], b: [5.0, 3.9, 2.6], sky: [.16, .29, .31], warm: [.24, .14, .07], base: [.33, .31, .31], fog: [.115, .165, .185], open: [1.5, .92, .50], d: .0085 },
  bells: { a: [5.0, 3.9, 2.6], b: [5.2, 3.5, 2.0], sky: [.18, .30, .33], warm: [.23, .14, .08], base: [.32, .32, .33], fog: [.12, .185, .20], open: [1.3, .95, .62], d: .0085 },
  bell: { a: [5.6, 3.5, 1.8], b: [5.3, 3.4, 1.9], sky: [.17, .26, .32], warm: [.25, .13, .06], base: [.33, .30, .31], fog: [.15, .155, .20], open: [1.6, .84, .42], d: .0085 },
  // the violet dark: a moon somewhere up the shaft, and everything that lives here lights itself
  spill: { a: [2.5, 2.3, 4.0], b: [3.4, 2.1, 3.5], sky: [.17, .16, .44], warm: [.20, .08, .24], base: [.30, .27, .46], fog: [.080, .060, .175], open: [.70, .42, 1.30], d: .0125 },
  whale: { a: [2.2, 2.9, 5.0], b: [3.8, 2.2, 4.0], sky: [.18, .24, .58], warm: [.16, .08, .26], base: [.33, .32, .55], fog: [.066, .078, .215], open: [.45, .60, 1.45], d: .012 },
  // the white: light from everywhere, a sun that is only a guess
  round: { a: [4.3, 3.9, 3.4], b: [4.1, 3.7, 3.5], sky: [.42, .52, .66], warm: [.30, .29, .27], base: [.38, .42, .48], fog: [.62, .70, .80], open: [.40, .34, .22], d: .021 },
  wrap: { a: [4.6, 3.7, 3.0], b: [4.2, 3.6, 3.5], sky: [.42, .48, .66], warm: [.34, .28, .26], base: [.40, .41, .48], fog: [.68, .70, .82], open: [.50, .32, .20], d: .025 },
  // the end: gold on every side
  away: { a: [4.1, 2.9, 1.7], b: [4.1, 2.9, 1.7], sky: [.20, .22, .32], warm: [.40, .23, .11], base: [.20, .17, .18], fog: [.52, .34, .24], open: [1.5, .85, .38], d: .012 } };
// film is calmer than paint: every colour of light goes part of the way to its own grey
for (const k in LIGHT) { const L = LIGHT[k], vio = k === 'spill' || k === 'whale', f = (c, s, t = [1, 1, 1]) => { const g = c[0] * .3 + c[1] * .55 + c[2] * .15; return c.map((x, i) => (g + (x - g) * s) * t[i]); }; const wh = k === 'round' || k === 'wrap'; L.fog = f(L.fog, vio ? .92 : wh ? .85 : .80, wh ? [1.14, 1.13, 1.10] : [1.02, 1, .96]); L.base = f(L.base, vio ? .85 : .75); L.sky = f(L.sky, vio ? .88 : .85); L.warm = f(L.warm, 1); L.a = f(L.a, vio ? .88 : .96); L.b = f(L.b, vio ? .88 : .96); L.open = f(L.open, .95); if (!wh) L.d *= .80; }
export class Light { constructor(G, U) { this.G = G; this.U = U; this.dir = HOLE.clone(); this.k = 1; this.n = V(); this.c = null; this.o = V(); this.sh = Array.from({ length: 9 }, () => [0, 0, 0]); this.pool = V(); this.first = true; this.want = V(); }
  // up: the floor's own up. p: where the two of them are
  update(id, up, p, dt, SK) { this.want ||= V(); const G = this.G, L = LIGHT[id] || LIGHT.step, s = HOLE.dot(up) >= 0 ? 1 : -1, want = this.n.copy(HOLE).multiplyScalar(s); if (this.first) { this.first = false; this.dir.copy(want); this.k = 1; this.c = null; this.pool.copy(p); }
    if (this.dir.dot(want) < 0) { this.k -= dt * 2.6; if (this.k <= 0) { this.k = 0; this.dir.copy(want); } } else this.k = min(1, this.k + dt * 1.5); this.want.copy(want); this.s = this.dir.dot(HOLE) > 0 ? 1 : -1;
    const w = 1 - exp(-dt * 3), t = { sun: this.s > 0 ? L.a : L.b, sky: L.sky, warm: L.warm, base: L.base, fog: L.fog, open: L.open }; if (!this.c) { this.c = {}; for (const k in t) this.c[k] = [...t[k]]; this.c.d = L.d; } for (const k in t) for (let i = 0; i < 3; i++) this.c[k][i] += (t[k][i] - this.c[k][i]) * (k === 'sun' && this.k < .05 ? 1 : w); this.c.d += (L.d - this.c.d) * w; const c = this.c; this.pool.lerp(p, 1 - exp(-dt * 9));
    SK.skies.cave.sh = this.sh; const d = this.dir; for (let i = 0; i < 3; i++) { const a = c.base[i] + (c.sky[i] + c.warm[i]) * .5, b = (c.sky[i] - c.warm[i]) * .5; this.sh[0][i] = a * .72 / .282095; this.sh[1][i] = b * d.y / .488603; this.sh[2][i] = b * d.z / .488603; this.sh[3][i] = b * d.x / .488603; }
    const e = this.k * this.k * (3 - 2 * this.k) * .80; G.setSky('cave', { sun: [d.x, d.y, d.z], sunCol: c.sun.map((x) => x * e), tint: [1, 1, 1, 1] }, 'day', {}, 0); const U = this.U; for (let i = 0; i < 9; i++) G.U.uSH.value[i].set(...this.sh[i]); G.U.uSkyTint.value.set(.82, .95, 1.1, .9); U.uHole.value.copy(HOLE); U.uFog.value.set(...c.fog, c.d); U.uFog2.value.set(...c.open, this.s); U.uPool.value.set(this.pool.x + up.x * .8, this.pool.y + up.y * .8, this.pool.z + up.z * .8, 2.9); }
}

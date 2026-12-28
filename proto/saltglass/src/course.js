// The five courses. Pure data built from a seed: x is across, s is distance along the run (world z = -s). No DOM, no three.js.
import { rng, lerp, clamp } from '../../kit/src/vec.js';
// solid parts of each prop in its own frame: [x, forward, radius, height]
export const SOLID = {
  spireA: [[0, 0, 2.5, 13]], spireB: [[0, 0, 3.1, 9]], spireC: [[0, 0, 2.1, 20], [2.6, -.7, 1.4, 9]], arch: [[-12, 0, 3, 12], [12, 0, 2.7, 12]], mound: [[-1.6, 0, 2.9, 1.7], [1.6, 0, 2.9, 1.7]], slab: [[0, 0, 1.9, 1.2]],
  rib: [[-6, 0, .8, 14], [6, 0, .8, 14]], ribb: [[-6, 0, .8, 14], [6, 0, .8, 5]], bow: [[0, -7, 3.6, 16], [0, -2.5, 3, 16], [0, 1.5, 2, 16], [0, 5, .9, 16]], boat: [[0, -4, 1.9, 3], [0, -1, 2.2, 3], [0, 2, 2, 3], [0, 5, 1.1, 3]], ramp: [], anchor: [[0, 0, 1.7, 5], [2.6, 0, .8, 2]],
  pylon: [[-3.4, -3.4, .9, 9], [3.4, -3.4, .9, 9], [-3.4, 3.4, .9, 9], [3.4, 3.4, .9, 9]], pyl2: [[-5, 0, 2, 4], [-1, 0, 1.9, 4], [3, 0, 1.8, 4], [7, 0, 1.7, 3], [11, 0, 1.4, 3], [15, 0, 1, 2]], buoy: [[0, 0, 1.7, 5]], steep: [[0, 0, 2.3, 12]], ridge: [[0, -2.4, 3.2, 3], [0, 2.4, 3.2, 3]], lampd: [[0, 0, .4, 3]], tramd: [[0, -3.6, 1.3, 1.8], [0, 0, 1.3, 1.8], [0, 3.6, 1.3, 1.8]], light: [[0, 0, 4.6, 7]], none: [],
};
export const RAMP = { w: 5, len: 15, h: 3.45 }; // half width, length, lip height at scale 1
const smooth = (t) => t * t * (3 - 2 * t);
// road: control points every STEP metres, cosine-like blend so the line never kinks hard
const STEP = 125;
function makeRoad(xs, half) { const n = xs.length; const x = (s) => { const u = s / STEP, i = Math.floor(u), f = u - i, p = (k) => xs[clamp(k, 0, n - 1)]; const a = p(i - 1), b = p(i), c = p(i + 1), d = p(i + 2); const m0 = (c - a) * .5 * .8, m1 = (d - b) * .5 * .8, f2 = f * f, f3 = f2 * f; return (2 * f3 - 3 * f2 + 1) * b + (f3 - 2 * f2 + f) * m0 + (-2 * f3 + 3 * f2) * c + (f3 - f2) * m1; }; return { x, slope: (s) => (x(s + 2) - x(s - 2)) / 4, half }; }
export const NAMES = ['First Rain', 'The Fleet', 'Pylons', 'Wreckers', 'Into the Hush'];
const PLAN = [
  { len: 3500, half: 10, amp: 62, seed: 11, field: ['spireA', 'spireB', 'mound', 'slab', 'spireC', 'slab', 'lampd'], every: 26, far: ['arch', 'steep', 'spireC'], city: [[0, 900, .0], [900, 1900, .18], [1900, 2700, .45], [2700, 3700, .8]], lampsFrom: 260, beacons: [900, 1750, 2650] },
  { len: 3900, half: 10, amp: 66, seed: 23, field: ['boat', 'anchor', 'bow', 'slab', 'mound', 'bow', 'boat', 'spireB'], every: 34, far: ['bow', 'arch', 'bow'], city: [[0, 3900, .12], [3000, 4100, .35]], lampsFrom: 0, beacons: [950, 1950, 2950] },
  { len: 4000, half: 9.5, amp: 70, seed: 37, field: ['pyl2', 'slab', 'lampd', 'mound', 'ridge', 'steep', 'spireA', 'slab'], every: 30, far: ['pylon', 'steep'], city: [[0, 1500, .3], [1500, 2600, .55], [2600, 4200, .85]], lampsFrom: 0, beacons: [1000, 2000, 3000] },
  { len: 4200, half: 10, amp: 74, seed: 53, field: ['spireA', 'spireB', 'spireC', 'spireC', 'spireA', 'tramd', 'ridge', 'slab'], every: 21, far: ['arch', 'spireC', 'arch', 'spireB'], city: [[0, 4400, .6]], lampsFrom: 0, beacons: [1050, 2100, 3150] },
  { len: 4300, half: 9, amp: 78, seed: 71, field: ['steep', 'ridge', 'tramd', 'lampd', 'bow', 'spireA', 'pyl2', 'boat', 'ridge'], every: 24, far: ['steep', 'bow', 'pylon'], city: [[0, 4500, 1]], lampsFrom: 0, beacons: [1100, 2150, 3250] },
];
const TWIN = { boat: 'boatw', steep: 'church', lampd: 'lamp', tramd: 'tram', light: 'lwhole', ridge: 'houseA' };
export function buildCourse(ch) {
  const P = PLAN[ch], R = rng(P.seed * 977), r = (a, b) => a + (b - a) * R(), pick = (a) => a[Math.floor(R() * a.length)], n = Math.ceil(P.len / STEP) + 10, xs = [0, 0, 0]; let dir = R() < .5 ? -1 : 1;
  for (let i = 3; i < n; i++) { const hard = .45 + .55 * i / n; let d = dir * r(.35, 1) * P.amp * hard; if (Math.abs(xs[i - 1] + d) > 210) d = -d; xs.push(xs[i - 1] + d); dir = R() < .72 ? -dir : dir; }
  if (ch === 1) for (const k of [9, 10, 11, 20, 21]) xs[k] = xs[8 + (k > 15 ? 11 : 0)]; // straight run-ups to the jumps
  const last = Math.floor(P.len / STEP) - 1; for (let i = last; i < n; i++) xs[i] = xs[last];
  const road = makeRoad(xs, P.half), C = { ch, len: P.len, half: P.half, road, props: [], twins: [], ramps: [], letters: [], motes: [], lamps: [], houses: [], folk: [], gates: [], beacons: P.beacons.map((s) => ({ s, x: road.x(s) + P.half + 3.4 })), strikes: [], raiders: [], solid: [], false: [] };
  const put = (k, x, s, rot = 0, sc = 1, o = {}) => { const p = { k, x, s, rot, sc, seed: R(), ...o }; C.props.push(p); const c = Math.cos(rot), q = Math.sin(rot); for (const [lx, lf, rr, h] of SOLID[k] || []) C.solid.push({ x: x + (lx * c + lf * q) * sc, s: s + (lf * c - lx * q) * sc, r: rr * sc, h: h * sc, k }); if (TWIN[k] && !o.noTwin) C.twins.push({ k: TWIN[k], x, s, rot, sc: k === 'steep' ? 1 : sc }); return p; };
  // clear of the road? checks every solid part against the centre line
  const clear = (k, x, s, rot, sc, pad = 1.6) => { const c = Math.cos(rot), q = Math.sin(rot); for (const [lx, lf, rr] of SOLID[k]) { const X = x + (lx * c + lf * q) * sc, S = s + (lf * c - lx * q) * sc; for (let d = -8; d <= 8; d += 4) if (Math.abs(X - road.x(S + d)) < P.half + rr * sc + pad) return false; } return true; }, free = (x, s, d) => !C.props.some((p) => Math.abs(p.s - s) < d && Math.abs(p.x - x) < d) && !C.ramps.some((q) => Math.abs(q.s - s) < 60 && Math.abs(q.x - x) < 18);
  const tryPut = (k, off, s, sc = 1, rot = r(0, 6.283)) => { for (let i = 0; i < 6; i++) { const x = road.x(s) + off; if (clear(k, x, s, rot, sc) && free(x, s, k === 'slab' || k === 'lampd' ? 5 : 11)) { put(k, x, s, rot, sc); return true; } off *= 1.18; } return false; };
  // --- landmarks of each chapter
  if (ch === 0) { for (const [s, o] of [[620, 0], [1500, 0], [2380, 0]]) put('arch', road.x(s), s, Math.atan(road.slope(s)), 1.35); }
  if (ch === 1) { // three dead ships the road runs through, and two jumps
    for (const [s0, m] of [[380, 9], [1720, 10], [3130, 11]]) for (let i = 0; i < m; i++) { const s = s0 + i * 10.5; put(i % 3 === 1 || (i > m - 3) ? 'ribb' : 'rib', road.x(s), s, Math.atan(road.slope(s)) + r(-.03, .03) + (i % 3 === 1 && R() < .5 ? Math.PI : 0), 1.62); if (i === Math.floor(m / 2)) C.twins.push({ k: 'shp', x: road.x(s) + 30, s: s + 4, rot: Math.atan(road.slope(s)), sc: 1.35 }); }
    for (const s of [1210, 2590]) { const a = Math.atan(road.slope(s)), x = road.x(s); C.ramps.push({ x, s, a, sc: 1.25 }); put('ramp', x, s, a, 1.25); for (const o of [-6.5, 0, 6.5]) put(o ? 'boat' : 'mound', road.x(s + 46) + o, s + 46 + (o ? r(-2, 2) : 0), Math.PI / 2 + r(-.2, .2), o ? .8 : 1, { block: true }); }
  }
  if (ch === 2) for (let s = 90; s < P.len + 240; s += 120) { const x = road.x(s) + 26 * (Math.floor(s / 960) % 2 ? 1 : -1); if (clear('pylon', x, s, 0, 1)) put('pylon', x, s, 0, 1, { line: 1 }); }
  if (ch === 3) for (const s of [560, 1460, 2500, 3560]) { for (let i = 0; i < 9; i++) for (const q of [-1, 1]) { const S = s + i * 22 + r(-4, 4); tryPut(pick(['spireA', 'spireB', 'spireC']), q * (P.half + r(4.5, 9)), S, r(.9, 1.5)); } }
  // --- the field: things to hit when you leave the road, thick near it
  for (let s = 170; s < P.len + 340; s += P.every * r(.6, 1.4)) { const k = pick(P.field), side = R() < .5 ? -1 : 1, near = R() < .55; tryPut(k, side * (near ? P.half + r(3.4, 9) : r(26, 95)), s, r(.8, 1.35) * (k === 'bow' ? .95 : 1)); if (R() < .6) tryPut(pick(['slab', 'mound', 'slab']), -side * r(P.half + 3, 60), s + r(-9, 9), r(.6, 1.3)); }
  for (let s = 260; s < P.len + 700; s += r(120, 210)) { const k = pick(P.far); tryPut(k, (R() < .5 ? -1 : 1) * r(70, 190), s, r(1.2, 2.1)); }
  // --- what only the mirror shows
  for (let s = 0; s < P.len + 420; s += 9.6) for (const q of [-1, 1]) { let d = 0; for (const [a, b, v] of P.city) if (s >= a && s < b) d = v; if (R() > d) continue; const S = s + r(-.6, .6), a = Math.atan(road.slope(S)); C.houses.push({ k: pick(['houseA', 'houseB', 'houseC', 'houseA']), x: road.x(S) + q * (P.half + 9.5 + r(0, 1.4)), s: S, rot: a + (q > 0 ? -Math.PI / 2 : Math.PI / 2), tone: R(), lit: R() }); }
  for (let s = 420 + ch * 40; s < P.len + 200; s += r(150, 300)) if (ch !== 1 && P.city.some(([a, b, v]) => s >= a && s < b && v > .3)) C.gates.push({ x: road.x(s), s, rot: Math.atan(road.slope(s)) });
  for (let s = 40, i = 0; s < P.len + 420; s += 26, i++) { const q = i % 2 ? 1 : -1; if (s > P.lampsFrom) C.lamps.push({ x: road.x(s) + q * (P.half + 1.3), s, rot: (q > 0 ? Math.PI : 0) - Math.atan(road.slope(s)) }); }
  const crowd = [.0, .06, .16, .3, .85][ch]; for (let s = 500; s < P.len + 260; s += 7) for (const q of [-1, 1]) if (R() < crowd * (.35 + .65 * s / P.len)) C.folk.push({ k: pick(['folkA', 'folkB', 'folkC', 'folkB', 'folkA']), x: road.x(s) + q * (P.half + r(1.8, 4.2)), s, seed: R() });
  // --- light on the road: strings of motes, and the letters
  const nl = [4, 4, 4, 4, 3][ch]; for (let i = 0; i < nl; i++) { const s = P.len * (i + .62) / (nl + .25) + r(-60, 60); let S = s; if (ch === 1) for (const q of C.ramps) if (Math.abs(q.s + 20 - S) < 90) S = q.s + 130; C.letters.push({ s: S, x: road.x(S) + (i % 2 ? 1 : -1) * r(.45, .72) * P.half, id: [0, 4, 8, 12, 16][ch] + i, got: false }); }
  for (let s = 110; s < P.len - 40;) { const m = Math.floor(r(6, 12)), o = r(-.5, .5) * P.half, w = r(-.5, .5) * P.half; for (let i = 0; i < m; i++, s += 9) C.motes.push({ s, x: road.x(s) + lerp(o, w, i / m), got: false }); s += r(35, 90); }
  if (ch === 2) for (let s = 420; s < P.len - 90; s += r(70, 135) * (1.25 - .45 * s / P.len)) { const on = R() < .75; C.strikes.push({ s, x: road.x(s) + (on ? r(-.75, .75) * P.half : r(-1, 1) * 26), t: 0, st: 0 }); }
  if (ch === 3) for (const s of [420, 1000, 1500, 2050, 2500, 2950, 3400, 3750]) C.raiders.push({ s, side: R() < .5 ? -1 : 1 });
  if (ch === 4) { for (const s of [900, 1650, 2300, 2700, 3300, 3650]) C.raiders.push({ s, side: R() < .5 ? -1 : 1, ghost: true }); for (let s = 300; s < P.len - 200; s += r(90, 170)) { const q = R() < .5 ? -1 : 1; for (let i = 0; i < 4; i++) C.false.push({ x: road.x(s) + q * (P.half + 6 + i * 9), s: s + i * 14 }); } }
  if (ch === 4) { const s = P.len + 60; put('light', road.x(s) + 24, s, .4, 1); }
  C.solid.sort((a, b) => a.s - b.s); C.props.sort((a, b) => a.s - b.s); return C;
}

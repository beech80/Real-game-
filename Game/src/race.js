// REAL — Build & Race. A drivable race on a 3D track against NPC drivers.
// Car performance comes from the parts the player chose in the garage (creation framework).
// Telemetry after each race teaches what the parts actually did (grip, power, weight, suspension).
import * as THREE from 'three';
import { P2W, mergeStatic } from './world.js';
import { carMesh } from './city.js';
import { textTexture } from './scenes.js';
import { Puffs, Skids, RaceSound, RaceHud, nameTag, dressTrack, quietMotion } from './racefx.js';
import { tr as say } from './i18n.js';
import { isCalm } from './calm.js';

export const PARTS = {
  body: [{ id: 'hatch', name: 'City hatch', cost: 0, mass: 1.0, top: 0, note: 'Light and nimble.' }, { id: 'coupe', name: 'Sport coupe', cost: 200, mass: 0.95, top: 3, note: 'Sleek: higher top speed.' }, { id: 'truck', name: 'Rally truck', cost: 250, mass: 1.25, top: -2, note: 'Heavy but tough off the road.' }],
  engine: [{ id: 'stock', name: 'Stock engine', cost: 0, top: 30, acc: 7, note: 'Reliable.' }, { id: 'sport', name: 'Sport engine', cost: 250, top: 36, acc: 9, note: 'More power, more speed.' }, { id: 'turbo', name: 'Turbo engine', cost: 450, top: 42, acc: 11.5, note: 'Big power. Hard to control without grip.' }],
  tires: [{ id: 'street', name: 'Street tires', cost: 0, grip: 0.72, note: 'Fine for errands.' }, { id: 'sport', name: 'Sport tires', cost: 150, grip: 0.88, note: 'Better grip in corners.' }, { id: 'race', name: 'Racing tires', cost: 300, grip: 1.04, note: 'Maximum grip on pavement.' }],
  susp: [{ id: 'stock', name: 'Stock suspension', cost: 0, off: 0.45, note: 'Bumpy off the road.' }, { id: 'tuned', name: 'Tuned suspension', cost: 120, off: 0.55, note: 'Steadier.' }, { id: 'rally', name: 'Rally suspension', cost: 220, off: 0.78, note: 'Handles dirt and grass.' }],
};
export const COLORS = [0xd23b2a, 0x2a5bd2, 0xe8b23a, 0x2f8f5a, 0x7b3fb0, 0xf1f1f1, 0x1b1b1f, 0xe8823a];
export const TRACKS = {
  loop: { name: 'Brighter Park Loop', laps: 2, width: 14, pts: [[0, 0], [90, 10], [150, 70], [140, 160], [60, 200], [-40, 170], [-80, 90], [-60, 20]], dirt: [], ai: [0.32, 0.42, 0.52], prize: [120, 70, 40, 15] },
  circuit: { name: 'Midtown Circuit', laps: 2, width: 12, pts: [[0, 0], [120, 0], [160, 40], [120, 90], [170, 140], [110, 210], [20, 180], [40, 110], [-30, 80], [-60, 20]], dirt: [], ai: [0.86, 0.92, 0.97], prize: [200, 120, 60, 20] },
  rally: { name: 'Old Road Rally', laps: 2, width: 13, pts: [[0, 0], [100, -20], [180, 30], [200, 130], [120, 190], [30, 160], [-20, 220], [-110, 170], [-90, 60], [-50, 10]], dirt: [[0.35, 0.62]], ai: [0.88, 0.94, 1.0], prize: [300, 160, 80, 25] },
};
export function carStats(b) {
  const P = (k) => PARTS[k].find((p) => p.id === b[k]) || PARTS[k][0];
  const body = P('body'), eng = P('engine'), tire = P('tires'), sus = P('susp');
  return { top: (eng.top + body.top) / body.mass ** 0.3, acc: eng.acc / body.mass, grip: tire.grip * (body.id === 'truck' ? 0.96 : 1), off: sus.off * (body.id === 'truck' ? 1.15 : 1), mass: body.mass, handling: 1.9 / body.mass ** 0.5 };
}
export const buildCost = (b) => Object.keys(PARTS).reduce((a, k) => a + ((PARTS[k].find((p) => p.id === b[k]) || { cost: 0 }).cost), 0);

// The rivals, each with a way of driving. start = how fast off the line, brave = corner speed, weave = moves about, late = faster near the end
const RIVALS = [
  { name: 'Rita', color: 0x2f8f5a, start: 0.95, brave: 0.96, weave: 0.1, late: 0 },      // smooth: never makes a mistake, never takes a risk
  { name: 'Dash', color: 0x7b3fb0, start: 1.35, brave: 1.03, weave: 0.7, late: -0.03 },  // bold: great starts, runs wide, tires at the end
  { name: 'Sky', color: 0xe8823a, start: 0.85, brave: 1.0, weave: 0.3, late: 0.05 },     // patient: slow start, strong finish
];
const BOOST_S = 1.5;   // one bar of boost lasts this long
const bestKey = (id) => 'real.race.best.' + id;
const readBest = (id) => { try { return +localStorage.getItem(bestKey(id)) || 0; } catch (e) { return 0; } };
const OX = -8000, OY = 0;
function sampleTrack(T) {
  const curve = new THREE.CatmullRomCurve3(T.pts.map(([x, y]) => new THREE.Vector3(x, 0, y)), true, 'centripetal');
  const N = 600, s = [];
  let d = 0, prev = null;
  for (let i = 0; i < N; i++) { const p = curve.getPoint(i / N), t = curve.getTangent(i / N); if (prev) d += p.distanceTo(prev); s.push({ x: p.x, y: p.z, tx: t.x, ty: t.z, d, u: i / N }); prev = p; }
  const len = d + prev.distanceTo(curve.getPoint(0));
  for (let i = 0; i < N; i++) { const a = s[(i + N - 4) % N], b = s[(i + 4) % N]; s[i].curv = Math.abs(Math.atan2(a.tx * b.ty - a.ty * b.tx, a.tx * b.tx + a.ty * b.ty)) / Math.max(1, (b.d - a.d + len) % len); }
  return { s, len, N };
}

export class Race {
  constructor(scene, textures) { this.scene = scene; this.textures = textures; this.groups = {}; this.active = false; }
  _buildTrack(id) {
    if (this.groups[id]) return this.groups[id];
    const T = TRACKS[id], S = sampleTrack(T), g = new THREE.Group(), root = new THREE.Group(), w = T.width;
    const mat = (n, c, o = {}) => { const m = new THREE.MeshStandardMaterial({ color: c, roughness: o.r ?? 0.85, metalness: o.m ?? 0 }); m.name = n; return m; };
    const grass = new THREE.Mesh(new THREE.PlaneGeometry(900, 900).rotateX(-Math.PI / 2), mat('MAT_R_Grass', 0x4f8a3a, { r: 0.95 }));
    grass.position.copy(P2W(OX + 40, OY + 100, -0.02)); root.add(grass);
    const strip = (off0, off1, m, y, inDirt) => {
      const pos = [], uv = [], idx = [];
      for (let i = 0; i <= S.N; i++) { const p = S.s[i % S.N], nx = -p.ty, ny = p.tx; const L = Math.hypot(nx, ny) || 1;
        for (const o of [off0, off1]) { const v = P2W(OX + p.x + nx / L * o, OY + p.y + ny / L * o, y); pos.push(v.x, v.y, v.z); uv.push(o, (i / S.N) * S.len / 4); }
        if (i < S.N) { const a = i * 2; const dirtHere = T.dirt.some(([u0, u1]) => p.u >= u0 && p.u <= u1); if (inDirt === dirtHere) idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
      root.add(new THREE.Mesh(geo, m));
    };
    strip(-w / 2, w / 2, mat('MAT_R_Asphalt', 0x3a3d44, { r: 0.92 }), 0.01, false);
    strip(-w / 2, w / 2, mat('MAT_R_Dirt', 0x9a7550, { r: 1 }), 0.012, true);
    strip(-w / 2 + 0.25, -w / 2 + 0.45, mat('MAT_R_Line', 0xe9e9e6), 0.02, false); strip(w / 2 - 0.45, w / 2 - 0.25, mat('MAT_R_Line', 0xe9e9e6), 0.02, false);
    // red/white curbs and barriers (materials are shared, so all of it merges into a few draws)
    const M = { red: mat('MAT_R_Curb', 0xd23b2a, { r: 0.6 }), white: mat('MAT_R_Curb', 0xf1f1f1, { r: 0.6 }), blue: mat('MAT_R_Barrier', 0x2a5bd2, { r: 0.5 }), pale: mat('MAT_R_Barrier', 0xe8e8e8, { r: 0.5 }), post: mat('MAT_R_Post', 0x2a2d33, { m: 0.6, r: 0.4 }), stand: mat('MAT_R_Stand', 0x8a8f99), roof: mat('MAT_R_Roof', 0xd9dde4, { r: 0.6 }) };
    const curbG = new THREE.BoxGeometry(1.0, 0.1, (S.len / S.N) * 2.05), barG = new THREE.BoxGeometry(0.4, 0.9, (S.len / S.N) * 6.1);
    const onRoad = (x, y) => S.s.some((q, k) => k % 2 === 0 && (q.x - x) ** 2 + (q.y - y) ** 2 < (w / 2 + 1.5) ** 2);
    for (let i = 0; i < S.N; i += 2) {
      const p = S.s[i], nx = -p.ty, ny = p.tx, L = Math.hypot(nx, ny) || 1, ang = Math.atan2(p.tx, p.ty);
      for (const sd of [-1, 1]) {
        const c = new THREE.Mesh(curbG, (i / 2) % 2 ? M.red : M.white);
        c.position.copy(P2W(OX + p.x + nx / L * sd * (w / 2 + 0.5), OY + p.y + ny / L * sd * (w / 2 + 0.5), 0.03)); c.rotation.y = Math.PI - ang; root.add(c);
        if (i % 6 === 0) { const bx = p.x + nx / L * sd * (w / 2 + 3.4), by = p.y + ny / L * sd * (w / 2 + 3.4); if (!onRoad(bx, by)) { const b = new THREE.Mesh(barG, (i / 6) % 2 ? M.blue : M.pale); b.position.copy(P2W(OX + bx, OY + by, 0.45)); b.rotation.y = Math.PI - ang; root.add(b); } }
      }
    }
    const scenery = dressTrack(id, S, w, root, g, M, OX, OY);
    // painted grid boxes behind the line
    const gridM = mat('MAT_R_Line', 0xf4f4f0);
    for (let k = 0; k < 4; k++) { const q = S.s[(S.N - 3 - k * 3) % S.N], qa = Math.atan2(q.tx, q.ty), sd = k === 3 || k % 2 ? -1 : 1, b = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.01, 0.22), gridM); b.position.copy(P2W(OX + q.x - q.ty * sd * w / 4, OY + q.y + q.tx * sd * w / 4, 0.03)); b.rotation.y = Math.PI - qa; root.add(b); }
    // start/finish gantry and line, grandstand
    const p0 = S.s[0], a0 = Math.atan2(p0.tx, p0.ty);
    const line = new THREE.Mesh(new THREE.PlaneGeometry(w, 2).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: (() => { const c = document.createElement('canvas'); c.width = 128; c.height = 16; const x = c.getContext('2d'); for (let i = 0; i < 16; i++) for (let j = 0; j < 2; j++) { x.fillStyle = (i + j) % 2 ? '#111' : '#fff'; x.fillRect(i * 8, j * 8, 8, 8); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })() }));
    line.position.copy(P2W(OX + p0.x, OY + p0.y, 0.03)); line.rotation.y = Math.PI - a0; g.add(line);
    const gant = new THREE.Group(); const post = mat('MAT_R_Post', 0x2a2d33, { m: 0.6, r: 0.4 });
    for (const sd of [-1, 1]) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.4, 6, 0.4), post); m.position.set(sd * (w / 2 + 1), 3, 0); gant.add(m); }
    const tex = textTexture([T.name.toUpperCase()], { w: 1024, h: 160, bg: '#14204a', border: '#e8a33a', font: 'bold 80px "Barlow Condensed", Arial' });
    const sign = new THREE.Mesh(new THREE.BoxGeometry(w + 2.4, 1.6, 0.3), [post, post, post, post, new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.3 }), new THREE.MeshStandardMaterial({ map: tex })]);
    sign.position.y = 6.2; gant.add(sign); gant.position.copy(P2W(OX + p0.x, OY + p0.y, 0)); gant.rotation.y = Math.PI - a0; g.add(gant);
    const merged = mergeStatic(root, this.textures, 80); g.add(merged); g.visible = false; this.scene.add(g);
    return (this.groups[id] = { g, S, T, scenery });
  }
  /** Start a race. build = player's car build. Resolves with results. */
  start(id, build, input, camera, hud, laps) {
    const tr = this._buildTrack(id); tr.g.visible = true; this.laps = window.__testLaps || laps || tr.T.laps;
    this.tr = tr; this.input = input; this.camera = camera; this.hud = hud; this.build = build;
    const st = carStats(build), S = tr.S, w = tr.T.width;
    const p0 = S.s[S.N - 6], nx = -p0.ty, ny = p0.tx, L = Math.hypot(nx, ny);
    const mk = (color, lane, back, stats, ai) => { const m = stats ? Race.preview(build) : carMesh(color, false, 'sedan'); m.rotation.order = 'YXZ'; this.scene.add(m); const i0 = (S.N - 6 - back * 3 + S.N) % S.N, p = S.s[i0]; return { m, x: p.x + nx / L * lane, y: p.y + ny / L * lane, h: Math.atan2(p.tx, p.ty), v: 0, st, ai, lane, idx: i0, dist: -(S.len - p.d), lap: 0, half: false, stats, dot: '#' + color.toString(16).padStart(6, '0'), done: false, time: 0, lapT: 0 }; };
    this.player = mk(build.color, -w / 4, 3, st, null);   // start at the back of the grid: overtaking is the fun
    this.cars = [this.player, ...tr.T.ai.map((sk, k) => { const R = RIVALS[k], c = mk(R.color, k % 2 ? -w / 4 : w / 4, k, null, { skill: sk, name: R.name, top: 30 + sk * 10, grip: 0.7 + sk * 0.25, R, want: k % 2 ? -w / 4 : w / 4, next: 2 + k }); c.m.add(nameTag(R.name, R.color)); return c; })];
    this.t = -3.2; this.active = true; this._snap = true; this.tele = { off: 0, slide: 0, wall: 0, top: 0, dirtSlow: 0 };
    this.finishOrder = []; this.gas = 0; this.brake = 0; this.id = id; this.offT = 0; this._ending = false; this._endT = 0;
    this.boost = 0; this.boostT = 0; this.slip = 0; this.driftT = 0; this.driftDir = 0; this.clean = 0; this.tow = 0; this.shake = 0; this.pitch = 0; this.roll = 0; this.bestLap = 0; this.record = readBest(id); this._count = 9; this._place = 0; this._heldB = true;
    this.quiet = quietMotion(); this.fov0 = null;
    this.puffs = this.puffs || new Puffs(this.scene); this.skids = this.skids || new Skids(this.scene); this.puffs.show(true); this.skids.show(true);
    this.snd = new RaceSound(this.audio); this.rx = new RaceHud(tr.S, this.cars, () => this.useBoost());
    return new Promise((res) => (this._resolve = res));
  }
  /** spend one bar of boost: a short, strong push */
  useBoost() {
    if (!this.active || this.t < 0 || this.player.done || this.boostT > 0 || this.boost < 0.333) return false;
    this.boost = Math.max(0, this.boost - 0.3334); this.boostT = BOOST_S; this.tele.boosts = (this.tele.boosts || 0) + 1; this.snd.play('whoosh'); return true;
  }
  _earn(k) { this.boost = Math.min(1, this.boost + k); }
  /** how far round the race a car is, in track points (cars on the grid are still behind the line) */
  _prog(a) { const N = this.tr.S.N; return a.lap * N + a.idx - (a.idx > N * 0.85 && !a.half ? N : 0); }
  _nearest(c) {
    const S = this.tr.S; let best = c.idx, bd = 1e9;
    for (let k = -15; k <= 25; k++) { const i = (c.idx + k + S.N) % S.N, p = S.s[i]; const d = (p.x - c.x) ** 2 + (p.y - c.y) ** 2; if (d < bd) { bd = d; best = i; } }
    const prev = c.idx; c.idx = best;
    if (prev > S.N * 0.85 && best < S.N * 0.15 && c.half) { c.lap++; c.half = false; this._lapDone(c); }
    if (best > S.N * 0.45 && best < S.N * 0.6) c.half = true;
    const p = S.s[best], nx = -p.ty, ny = p.tx, L = Math.hypot(nx, ny);
    return { p, off: ((c.x - p.x) * nx + (c.y - p.y) * ny) / L, nx: nx / L, ny: ny / L };
  }
  _lapDone(c) {
    if (c !== this.player) return;
    const lt = this.t - c.lapT; c.lapT = this.t; if (!this.bestLap || lt < this.bestLap) this.bestLap = lt;
    if (!this.record || lt < this.record) { this.newBest = true; this.record = lt; try { localStorage.setItem(bestKey(this.id), lt.toFixed(2)); } catch (e) {} if (c.lap < this.laps) this.rx.msg(say('New best lap!')); }
    if (c.lap === this.laps - 1 && this.laps > 1) this.rx.msg(say('Last lap!'), 2);
  }
  update(dt) {
    if (!this.active) return;
    const T = this.tr.T, S = this.tr.S, w = T.width;
    this.t += dt;
    const racing = this.t >= 0;
    { const n = this.t < 0 ? Math.min(3, Math.ceil(-this.t)) : this.t < 0.8 ? 0 : -1;   // the start lights: one more red each second, then green
      if (n !== this._count) { this._count = n; this.rx.light(n < 0 ? -1 : 4 - n, n === 0); if (n >= 0) this.snd.beep(n === 0); } }
    // ---- player car
    const c = this.player, st = c.stats, mv = this.input.read();
    let steer = THREE.MathUtils.clamp(mv.x, -1, 1), gas = Math.max(this.gas, mv.y > 0.2 ? mv.y : 0), brk = Math.max(this.brake, mv.y < -0.3 ? -mv.y : 0);
    { // game controller: right trigger or A is gas, left trigger or B is brake (like most racing games); Space is gas on a keyboard too
      let g = null; try { for (const x of navigator.getGamepads ? navigator.getGamepads() : []) if (x && x.connected) { g = x; break; } } catch (e) {}
      const val = (i) => (g && g.buttons[i] ? (g.buttons[i].value || (g.buttons[i].pressed ? 1 : 0)) : 0);
      if (g) { gas = Math.max(gas, val(7), val(0)); brk = Math.max(brk, val(6), val(1)); }
      const K = this.input.keys, b = !!(val(2) || val(5) || (K && (K.has('ShiftLeft') || K.has('ShiftRight') || K.has('KeyB'))));   // boost: X or right bumper, Shift or B
      if (b && !this._heldB) this.useBoost(); this._heldB = b;
      if (this.input.keys && this.input.keys.has('Space')) gas = 1;
    }
    { // driving help: unless the player steers firmly, the car leans gently toward the road ahead (no one gets lost off the track)
      const tgt = S.s[(c.idx + 10) % S.N]; let dh = Math.atan2(tgt.x - c.x, tgt.y - c.y) - c.h; dh = Math.atan2(Math.sin(dh), Math.cos(dh));
      const help = THREE.MathUtils.clamp(dh * 1.6, -0.8, 0.8);
      if (Math.abs(steer) < 0.35) steer = steer + help * (1 - Math.abs(steer) / 0.35);
    }
    if (window.__autoDrive) {   // automated-test autopilot only
      const tgt = S.s[(c.idx + 12) % S.N]; let dh = Math.atan2(tgt.x - c.x, tgt.y - c.y) - c.h; dh = Math.atan2(Math.sin(dh), Math.cos(dh));
      steer = THREE.MathUtils.clamp(dh * 2.5, -1, 1); gas = Math.abs(dh) > 0.5 && c.v > 14 ? 0 : 1;
    }
    const near = this._nearest(c), off = Math.abs(near.off) > w / 2 + 0.6; this.offT = (this.offT || 0) + (off && racing ? dt : 0); if (navigator.webdriver) window.__race = this; const dirt = T.dirt.some(([u0, u1]) => near.p.u >= u0 && near.p.u <= u1);
    let top = st.top, grip = st.grip;
    if (dirt) { grip *= 0.55 + 0.45 * st.off; top *= 0.6 + 0.4 * st.off; }
    if (off) { top *= st.off; grip *= 0.8; }
    // corner help: the car eases off by itself when a bend ahead is too fast for its tires (better tires = faster corners)
    let ease = 0;
    if (racing && !c.done) { const g = grip * 13; for (let k = 2; k < 34; k += 4) { const q = S.s[(c.idx + k) % S.N]; const vmax = Math.sqrt(g * (this.driftDir ? 1.25 : 1.04) / Math.max(0.003, q.curv)), room = Math.max(0, k * S.len / S.N - 3); ease = Math.max(ease, c.v - Math.sqrt(vmax * vmax + 2 * 13 * room)); } }
    // the slipstream: tuck in close behind a rival and the air pulls you along
    let tow = 0;
    for (const a of this.cars) { if (a === c) continue; const dx = a.x - c.x, dy = a.y - c.y, f = dx * Math.sin(c.h) + dy * Math.cos(c.h), l = Math.abs(dx * Math.cos(c.h) - dy * Math.sin(c.h)); if (f > 3 && f < 17 && l < 2 && c.v > 14) tow = 1; }
    this.tow += (tow - this.tow) * Math.min(1, dt * 3);
    const burning = this.boostT > 0; if (burning) this.boostT -= dt;
    top *= 1 + this.tow * 0.07 + (burning ? 0.24 : 0); const acc = st.acc * (1 + this.tow * 0.25) + (burning && !ease ? 13 : 0); if (burning) gas = 1;
    if (ease > 0) { gas = Math.min(gas, 0.15); c.v -= Math.min(ease * 6, 17) * dt; }
    if (racing && !c.done) { c.v += (gas * acc * (1 - c.v / Math.max(1, top)) - brk * (this.driftDir ? 5 : 16) - (gas ? 0 : 1.6)) * dt; c.v = THREE.MathUtils.clamp(c.v, 0, Math.max(top, c.v - 20 * dt)); if (c.v > top) c.v -= (c.v - top) * 2 * dt; }
    else c.v *= 1 - (c.done ? 0.7 : 2) * dt;
    // drifting: tap the brake (or steer hard past the grip) in a corner and the tail swings out. It turns tighter and earns boost
    const firm = Math.abs(steer) > 0.5 && c.v > 12 && racing && !c.done;
    let omega = steer * st.handling * Math.min(1, c.v / 8) * (1 - 0.35 * Math.min(1, c.v / 48));
    const lat = c.v * Math.abs(omega), limit = grip * 13;
    if (!this.driftDir && firm && brk > 0.3) { this.driftDir = Math.sign(steer); this.driftT = 0; }
    if (this.driftDir && (steer * this.driftDir < 0.12 || c.v < 9 || off || c.done)) {
      if (this.driftT > 0.7 && !off && !c.done) { this.rx.msg(say(this.driftT > 1.8 ? 'Super drift!' : 'Nice drift!'), 1.1); this.snd.play('good'); this.tele.drifts = (this.tele.drifts || 0) + 1; }
      this.driftDir = 0;
    }
    let slide = 0;
    if (this.driftDir) { this.driftT += dt; omega *= 1.28; const m = c.v * Math.abs(omega), lim = limit * 1.3; if (m > lim) omega *= lim / m; c.v *= 1 - 0.1 * dt; this._earn(dt * 0.2); }
    else if (lat > limit && c.v > 4) { slide = (lat - limit) / limit; omega *= limit / lat; c.v *= 1 - Math.min(0.6, slide) * 1.0 * dt; if (slide > 0.12) this.tele.slide += dt; }
    this.slip += ((this.driftDir ? this.driftDir * 0.42 : THREE.MathUtils.clamp(slide, 0, 0.5) * Math.sign(steer) * 0.35) - this.slip) * Math.min(1, dt * 7);
    // clean driving fills the boost slowly: at speed, on the road, without bumps
    this.clean = racing && !off && !c.done && c.v > st.top * 0.55 ? this.clean + dt : 0; if (this.clean > 1) this._earn(dt * (0.045 + this.tow * 0.1));
    c.h += omega * dt;
    const fx = Math.sin(c.h), fy = Math.cos(c.h);
    c.x += fx * c.v * dt; c.y += fy * c.v * dt;
    if (slide) { c.x += near.nx * Math.sign(near.off || 1) * slide * 3 * dt; c.y += near.ny * Math.sign(near.off || 1) * slide * 3 * dt; }
    if (Math.abs(near.off) > w / 2 + 3) { const k = (Math.abs(near.off) - (w / 2 + 3)) * Math.sign(near.off); c.x -= near.nx * k; c.y -= near.ny * k; if (this.t - (this._hit || -9) > 0.6) { c.v *= 0.72; this.tele.wall++; this.shake = 1; this.snd.thud(); } this._hit = this.t; this.clean = 0; const wd = Math.atan2(near.p.tx, near.p.ty) - c.h; c.h += Math.atan2(Math.sin(wd), Math.cos(wd)) * Math.min(1, dt * 5); }   // glance off the barrier and point back down the road
    if (off && racing) this.tele.off += dt; if (dirt && racing) this.tele.dirtSlow += dt;
    if (near.p.tx * Math.sin(c.h) + near.p.ty * Math.cos(c.h) < -0.3 && c.v > 3) this.rx.msg(say('Turn around'), 0.5);
    this.tele.top = Math.max(this.tele.top, c.v);
    // ---- AI cars: follow the racing line, slow for curves according to their grip
    for (const a of this.cars) {
      if (a === c) continue;
      const nr = this._nearest(a); const ahead = S.s[(a.idx + 10) % S.N];
      const R = a.ai.R, cv = Math.max(...[4, 8, 14, 20].map((k) => S.s[(a.idx + k) % S.N].curv)), done = this._prog(a) / (this.laps * S.N);
      // keep it a race: a rival far ahead eases off a little, one far behind pushes a little. Your parts and driving still decide it
      const gap = (this._prog(a) - this._prog(c)) * S.len / S.N, band = gap > 0 ? 1 - Math.min(0.24, Math.max(0, gap - 4) * 0.006) : 1 + Math.min(0.14, Math.max(0, -gap - 12) * 0.002);
      const tgt = Math.min(a.ai.top, Math.sqrt(a.ai.grip * R.brave * 11 / Math.max(0.004, cv))) * band * (1 + R.late * done) * (T.dirt.some(([u0, u1]) => nr.p.u >= u0 && nr.p.u <= u1) ? 0.72 : 1);
      // choose a side: wander in character, and move over for a slower car ahead
      if ((a.ai.next -= dt) < 0) { a.ai.next = 2.5 + Math.random() * 3; if (Math.random() < R.weave) a.ai.want = (Math.random() * 2 - 1) * w * 0.3; }
      for (const o of this.cars) { if (o === a) continue; const f = (o.x - a.x) * Math.sin(a.h) + (o.y - a.y) * Math.cos(a.h), l = (o.x - a.x) * nr.nx + (o.y - a.y) * nr.ny; if (f > 0 && f < 13 && Math.abs(l) < 2.6 && o.v < a.v + 1) a.ai.want = THREE.MathUtils.clamp(nr.off + (l > 0 ? -4 : 4), -w * 0.36, w * 0.36); }
      a.lane += THREE.MathUtils.clamp(a.ai.want - a.lane, -3 * dt, 3 * dt);
      if (racing && !a.done) a.v += THREE.MathUtils.clamp(tgt - a.v, -14 * dt, 8 * a.ai.skill * (this.t < 3 ? R.start : 1) * dt); else a.v *= 1 - (a.done ? 0.7 : 2) * dt;
      const tx = ahead.x + nr.nx * a.lane - a.x, ty = ahead.y + nr.ny * a.lane - a.y; const want = Math.atan2(tx, ty);
      let dh = want - a.h; dh = Math.atan2(Math.sin(dh), Math.cos(dh)); a.h += dh * Math.min(1, dt * 4);
      a.x += Math.sin(a.h) * a.v * dt; a.y += Math.cos(a.h) * a.v * dt;
    }
    // simple car-to-car bumps
    for (let i = 0; i < this.cars.length; i++) for (let j = i + 1; j < this.cars.length; j++) { const A = this.cars[i], B = this.cars[j], dx = B.x - A.x, dy = B.y - A.y, d = Math.hypot(dx, dy); if (d < 2.4 && d > 0.01) { const k = (2.4 - d) / 2; A.x -= dx / d * k; A.y -= dy / d * k; B.x += dx / d * k; B.y += dy / d * k; if ((A === c || B === c) && this.t - (this._bump || -9) > 0.5) { this._bump = this.t; this.shake = Math.max(this.shake, 0.4); this.clean = 0; this.snd.thud(); } } }
    for (const a of this.cars) {
      if (!a.done && a.lap >= this.laps) { a.done = true; a.time = this.t; this.finishOrder.push(a); }
      const mine = a === c; a.m.position.copy(P2W(OX + a.x, OY + a.y, 0)); a.m.rotation.y = Math.PI - a.h - (mine ? this.slip : 0);
      const u = a.m.userData; if (u && u.tail) u.tail.emissiveIntensity = (mine ? brk > 0.2 : a.v < (a.pv || 0) - 0.05) ? 4 : 1.4; a.pv = a.v;
    }
    { // the body leans with the corner and dips when braking
      const calm = this.quiet, k = Math.min(1, dt * 8); this.roll += ((calm ? 0 : steer * Math.min(1, c.v / 25) * 0.045) - this.roll) * k; this.pitch += ((calm ? 0 : brk * 0.03 - gas * (1 - c.v / 60) * 0.02) - this.pitch) * k;
      c.m.rotation.z = this.roll; c.m.rotation.x = this.pitch; if ((off || dirt) && !calm && c.v > 5) c.m.position.y += Math.abs(Math.sin(this.t * 31)) * 0.045;
    }
    this._effects(dt, c, { off, dirt, slide, burning, brk, gas });
    // ---- chase camera: falls back and widens with speed, looks a little into the corner
    const cw = P2W(OX + c.x, OY + c.y, 0), fwd = new THREE.Vector3(Math.sin(c.h), 0, -Math.cos(c.h)), sp = Math.min(1, c.v / 42), q = this.quiet;
    if (c.done && !q) { const t = (this._endT += dt) * 0.55 + c.h; const w2 = cw.clone().add(new THREE.Vector3(Math.sin(t + 2.2) * 7, 2.2, -Math.cos(t + 2.2) * 7)); this.camera.position.lerp(w2, 1 - Math.exp(-dt * 3)); this.camera.lookAt(cw.x, 0.8, cw.z); }
    else {
      const ah = S.s[(c.idx + 9) % S.N], look = P2W(OX + ah.x, OY + ah.y, 0).sub(cw).multiplyScalar(0.2);
      const want = cw.clone().addScaledVector(fwd, -(6.6 + sp * (q ? 0 : 1.5))).add(new THREE.Vector3(0, 2.9 - sp * 0.4, 0));
      if (this._snap) { this.camera.position.copy(want); this._snap = false; } else this.camera.position.lerp(want, 1 - Math.exp(-dt * (6 + sp * 5)));
      this.shake = Math.max(0, this.shake - dt * 3); if (this.shake && !q) { this.camera.position.x += Math.sin(this.t * 71) * 0.12 * this.shake; this.camera.position.y += Math.sin(this.t * 83) * 0.09 * this.shake; }
      this.camera.lookAt(cw.addScaledVector(fwd, 5).add(look).add(new THREE.Vector3(0, 1, 0)));
    }
    for (const a of this.cars) if (a !== c) { const d = a.m.position.distanceTo(this.camera.position); a.m.visible = d > 4.2; for (const o of a.m.children) if (o.isSprite) o.visible = d > 9; }   // a rival right behind you never blocks the view
    { const base = this.camera.aspect < 1 ? 68 : 55, f = q ? base : base + sp * 7 + (burning ? 7 : 0); this.fov = this._snap ? base : (this.fov || base) + (f - (this.fov || base)) * Math.min(1, dt * 4); this.camera.fov = this.fov; this.camera.updateProjectionMatrix(); }
    // ---- HUD
    const order = [...this.cars].sort((a, b) => (b.done - a.done) || (a.done && b.done ? a.time - b.time : this._prog(b) - this._prog(a)));
    const pos = order.indexOf(c) + 1;
    if (racing && !c.done && this._place && pos !== this._place && this.t > 2 && this.t - (this._passT || 0) > 1.2) { this._passT = this.t; if (pos < this._place) { const o = order[pos]; if (o && o.ai) { this.rx.msg(`${say('You passed')} ${o.ai.name}!`, 1.2); this._earn(0.08); } } }
    this._place = pos; if (this.tow > 0.8 && !this._towed) { this._towed = true; this.rx.msg(say('Slipstream! You go faster behind a car.'), 1.8); }
    this.rx.update(dt, { boost: this.boost, boosting: burning, t: c.done ? c.time : this.t, best: this.bestLap || this.record, rush: Math.max(0, (c.v - 26) / 40) * 0.35 + (burning ? 0.35 : 0), cars: this.cars });
    this.hud({ count: this.t < 0 ? Math.min(3, Math.ceil(-this.t)) : this.t < 0.8 ? 'GO!' : '', lap: Math.min(this.laps, c.lap + 1), laps: this.laps, pos, of: this.cars.length, kmh: Math.round(c.v * 3.6), dirt, off, slide: slide > 0.22 });
    if (c.done && !this._ending) { this._ending = true; this.rx.finish(pos, c.time, this.bestLap, this.newBest); this.newBest = false; this.snd.play(pos === 1 ? 'reward' : 'good');
      if (!this.quiet && pos <= 3) for (let k = 0; k < 110; k++) { const h = [[0.9, 0.25, 0.2], [0.2, 0.4, 0.9], [0.95, 0.75, 0.25], [0.25, 0.7, 0.4]][k % 4], b = c.m.position; this.puffs.add(b.x + (Math.random() - 0.5) * 9, 5 + Math.random() * 4, b.z + (Math.random() - 0.5) * 9, (Math.random() - 0.5) * 3, 1 + Math.random() * 2, (Math.random() - 0.5) * 3, ...h, 1, 0.22, 3.4, 0, 1.6); }
      setTimeout(() => this._finish(order), isCalm() ? 4200 : 3400); }
    if (this.t > 240 && !this._ending) { this._ending = true; c.done = true; c.time = this.t; this._finish(order); }
    return P2W(OX + c.x, OY + c.y, 0);
  }
  /** smoke, dust, skid marks, sounds and the crowd */
  _effects(dt, c, f) {
    const p = c.m.position, h = c.h + this.slip, sx = Math.sin(h), sz = -Math.cos(h), rx = Math.cos(h), rz = Math.sin(h), bx = p.x - sx * 1.35, bz = p.z - sz * 1.35, r = Math.random;
    const drift = !!this.driftDir || f.slide > 0.2, skid = (drift || (f.brk > 0.7 && c.v > 12)) && !f.off && !f.dirt;
    if (skid) for (const w of [0, 1]) this.skids.mark(w, bx + rx * (w ? 0.78 : -0.78), bz + rz * (w ? 0.78 : -0.78), rx, rz); else this.skids.lift();
    this._pt = (this._pt || 0) + dt; const step = this.quiet ? 0.12 : 0.035;
    for (let n = 0; this._pt > step && n < 4; n++) {
      this._pt -= step; const w = r() < 0.5 ? -0.78 : 0.78, x = bx + rx * w, z = bz + rz * w, v = c.v * 0.12;
      if ((f.off || f.dirt) && c.v > 5) { const t = f.dirt ? [0.62, 0.48, 0.33] : [0.45, 0.42, 0.28]; this.puffs.add(x, 0.2, z, sx * v + (r() - 0.5) * 2, 0.8 + r(), sz * v + (r() - 0.5) * 2, ...t, 0.4, 0.5, 1, 2.4); if (f.off && r() < 0.4) this.puffs.add(x, 0.25, z, (r() - 0.5) * 5, 3 + r() * 2, (r() - 0.5) * 5, 0.25, 0.45, 0.15, 1, 0.12, 0.7, 0, 11); }
      else if (skid) this.puffs.add(x, 0.2, z, sx * v + (r() - 0.5) * 1.5, 0.6 + r() * 0.6, sz * v + (r() - 0.5) * 1.5, 0.82, 0.83, 0.86, 0.34, 0.6, 1.1, 2.6);
      if (f.burning) for (const e of [-0.45, 0.45]) this.puffs.add(p.x - sx * 2.2 + rx * e, 0.42, p.z - sz * 2.2 + rz * e, -sx * 3, 0.1, -sz * 3, 0.35, 0.75, 1, 0.8, 0.34, 0.22, -0.8);
    }
    if (this._pt > 1) this._pt = 0;
    this.puffs.update(dt);
    const sc = this.tr.scenery; let near = 1e9; for (const s of sc.stands) near = Math.min(near, Math.hypot(s.x - p.x, s.z - p.z));
    const ex = Math.max(0, 1 - near / 90); sc.tick(this.t + 4, c.done ? 1 : 0.35 + ex * 0.65);
    this.snd.update(c.v, f.gas, drift && !f.off && !f.dirt ? 1 : f.brk > 0.7 && c.v > 12 ? 0.5 : 0, f.burning, c.done ? 1 : ex);
  }
  _finish(order) {
    if (!this.active) return;
    this.active = false; this.snd.stop(); this.puffs.show(false); this.skids.show(false); this.camera.fov = this.camera.aspect < 1 ? 68 : 55; this.camera.updateProjectionMatrix(); this.fov = 0; this._towed = false;
    const res = { place: order.indexOf(this.player) + 1, time: this.player.time, bestLap: this.bestLap, tele: { ...this.tele }, order: order.map((a) => (a === this.player ? 'You' : a.ai.name)) };
    for (const a of this.cars) { this.scene.remove(a.m); a.m.traverse((o) => { if (o.isSprite) { o.material.map.dispose(); o.material.dispose(); } }); }
    this.tr.g.visible = false; this._ending = false;
    this._resolve(res);
  }
  /** Garage preview car */
  static preview(build) { const m = carMesh(build.color, false, build.body === 'truck' ? 'suv' : 'sedan'); if (build.body === 'truck') m.scale.set(1.08, 1.15, 1.05); if (build.body === 'coupe') m.scale.set(1, 0.85, 1.08); return m; }
}

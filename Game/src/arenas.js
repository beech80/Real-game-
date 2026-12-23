// REAL — Pet Championship (agility course) and Robot Builders (programmable robot arena).
// Both are real-time 3D activities. Pets run faster when they are fed, rested, trained with rewards and loved;
// robots succeed when their parts suit the terrain and their program is logical.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { P2W } from './world.js';
import { makePet, animatePet } from './pets.js';
import { textTexture } from './scenes.js';
import { Kit, Crowd, Bits, PARTY, bunting, stepStrip, reduced } from './arenafx.js';

const std = (c, r = 0.8, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
const clamp = THREE.MathUtils.clamp;

// ============================================================================ PET AGILITY
const PX = -9000, PY = 0, FIN = 150;
const COURSE = [['start', 0], ['hurdle', 20], ['tunnel', 40], ['weave', 61], ['hurdle', 80], ['ramp', 99], ['hurdle', 118], ['tunnel', 134], ['finish', FIN]];
export const CUES = { hurdle: 'Jump!', tunnel: 'Tunnel!', weave: 'Weave!', ramp: 'Climb!' };
const laneX = (l) => -4 + l * 4;
// how early the cue opens, and the last moment that counts as Perfect (seconds before the obstacle); calm mode gives more time
const timing = () => (reduced() ? { open: 1.6, perfect: 0.8 } : { open: 1.05, perfect: 0.44 });

export class PetCourse {
  constructor(scene) { this.scene = scene; this.g = null; this.active = false; }
  _build() {
    if (this.g) return;
    const g = this.g = new THREE.Group(); g.position.copy(P2W(PX, PY, 0));
    const K = new Kit(), flat = new Kit(), mid = FIN / 2, len = FIN + 40;
    // mown stripes on the grass, four sandy running lanes with crisp lines
    for (let i = 0; i < len / 10; i++) flat.box(90, 0.2, 10, i % 2 ? 0x5aa345 : 0x4d9440, 0, -0.12, 15 - i * 10);
    flat.box(16.6, 0.05, FIN + 12, 0xf3eee2, 2, -0.02, -mid); flat.box(16.2, 0.06, FIN + 11, 0xcf9a63, 2, -0.015, -mid);
    for (let l = 0; l <= 4; l++) flat.box(0.12, 0.02, FIN + 6, 0xfdf8ec, laneX(l) - 2, 0.02, -mid);
    for (const y of [0, FIN]) for (let i = 0; i < 32; i++) for (let j = 0; j < 2; j++) flat.box(0.5, 0.02, 0.5, (i + j) % 2 ? 0x1b1b1f : 0xffffff, -5.75 + i * 0.5, 0.025, -y + j * 0.5);
    const cyl = (r, h, n = 10) => new THREE.CylinderGeometry(r, r, h, n);
    for (const [kind, y] of COURSE) for (let lane = 0; lane < 4; lane++) {
      const x = laneX(lane), z = -y;
      if (kind === 'hurdle') {
        for (const s of [-1, 1]) K.box(0.16, 1.15, 0.16, 0xffffff, x + s * 1.35, 0.57, z).box(0.42, 0.1, 0.7, 0x2a5bd2, x + s * 1.35, 0.05, z).add(new THREE.SphereGeometry(0.12, 10, 8), 0xe8b23a, x + s * 1.35, 1.2, z);
        for (let k = 0; k < 6; k++) K.add(cyl(0.055, 0.42), k % 2 ? 0xffffff : 0xd23b2a, x - 1.05 + k * 0.42, 0.62, z, { rz: Math.PI / 2 });
        K.box(2.5, 0.06, 0.06, 0x2a5bd2, x, 0.3, z);
      }
      if (kind === 'tunnel') for (let k = 0; k < 9; k++) K.add(new THREE.TorusGeometry(0.95, 0.1, 7, 18, Math.PI), PARTY[k % 5], x, 0.02, z - 2 + k * 0.5);
      if (kind === 'weave') for (let k = 0; k < 5; k++) { const px = x + (k % 2 ? 0.32 : -0.32), pz = z + 4 - k * 2; for (let j = 0; j < 5; j++) K.add(cyl(0.05, 0.26, 8), j % 2 ? 0xffffff : [0xe8823a, 0x2a9fd6][k % 2], px, 0.13 + j * 0.26, pz); K.add(cyl(0.2, 0.05, 14), 0x2a2d33, px, 0.03, pz); }
      if (kind === 'ramp') { const a = Math.atan2(1.15, 3), L = Math.hypot(1.15, 3); for (const s of [-1, 1]) { K.box(1.8, 0.12, L, 0x2a9fd6, x, 0.54, z + s * 1.5, { rx: s * a }); for (let k = 0; k < 5; k++) K.box(1.7, 0.05, 0.1, 0xf5d76a, x, 1.17 - (k + 0.6) * 0.215, z + s * (k + 0.6) * 0.56, { rx: s * a }); } for (const s of [-1, 1]) K.box(0.1, 1.05, 0.1, 0xffffff, x + s * 0.8, 0.52, z); }
    }
    // arches of balloons over the start and the finish
    for (const [y, big] of [[0, 1], [FIN, 1.15]]) for (let k = 0; k <= 26; k++) { const t = k / 26 * Math.PI; K.add(new THREE.SphereGeometry(0.55 * big, 10, 8), PARTY[k % 5], 2 - Math.cos(t) * 9.4, Math.sin(t) * 6.2 * big, -y - 0.4 + (k % 2) * 0.4); }
    // fences with sponsor-free colour boards, stands with steps, trees and flags
    const places = [];
    for (const s of [-1, 1]) {
      const X = 2 + s * 12;
      for (let k = 0; k < 19; k++) { K.box(0.14, 1.0, 7.7, [0x2f8f5a, 0xf5efe4, 0xe8823a, 0x2a5bd2][k % 4], X, 0.5, -k * 8 - 3); K.box(0.2, 1.12, 0.2, 0xffffff, X, 0.56, -k * 8 + 1); }
      for (let r = 0; r < 3; r++) { K.box(2, 0.7 + r * 0.7, 126, [0x7c8494, 0x8b93a3, 0x9aa2b1][r], X + s * (3 + r * 2), (0.7 + r * 0.7) / 2, -mid); for (let k = 0; k < 18; k++) if ((k * 5 + r * 3) % 7 !== 0) places.push([X + s * (3 + r * 2), 0.7 + r * 0.7, -14 - k * 7 - (r % 2) * 3, -s * Math.PI / 2]); }
      for (let k = 0; k < 12; k++) { const tx = X + s * (12 + (k * 7) % 9), tz = 10 - k * 15; K.add(cyl(0.35, 3, 8), 0x6a4a30, tx, 1.5, tz); for (const [dx, dy, r] of [[0, 4.2, 2.1], [1.1, 3.5, 1.5], [-1, 3.6, 1.6], [0.2, 5.6, 1.4]]) K.add(new THREE.IcosahedronGeometry(r, 1), k % 3 ? 0x3f8a3c : 0x5a9c3e, tx + dx, dy, tz + dx * 0.6); }
      for (let k = 0; k < 6; k++) { const z = -k * 28 + 2; K.add(cyl(0.07, 6, 8), 0xffffff, X, 3, z); if (k) bunting(K, [X, 5.9, z + 28], [X, 5.9, z]); }
    }
    const fm = flat.mesh(null, false), km = K.mesh(); g.add(fm, km);
    this.crowd = new Crowd(places); g.add(this.crowd.mesh); this.bits = new Bits(200); g.add(this.bits.mesh);
    // the timing pad: gold while you wait, green when a tap would be Perfect
    this.pad = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.03, 1), new THREE.MeshBasicMaterial({ color: 0xe8b23a, transparent: true, opacity: 0.75, depthWrite: false })); g.add(this.pad);
    this.ring = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.07, 6, 28).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff })); g.add(this.ring);
    const sign = textTexture(['BRIGHTER PARK', 'PET CHAMPIONSHIP'], { w: 1024, h: 256, bg: '#2f8f5a', font: 'bold 72px "Barlow Condensed", Arial' });
    const b = new THREE.Mesh(new THREE.PlaneGeometry(14, 3.5), new THREE.MeshStandardMaterial({ map: sign, emissive: 0xffffff, emissiveMap: sign, emissiveIntensity: 0.25 })); b.position.set(2, 9.2, -FIN - 1); g.add(b);
    g.visible = false; this.scene.add(g);
  }
  /** pet = save object {type, name, bond, training, ...}; care = 0.6..1.2 multiplier; rivals = [{name,type,color,skill}] */
  start(pet, care, rivals, camera, hud) {
    this._build(); this.g.visible = true; this.camera = camera; this.hud = hud;
    const mk = (type, color, lane, speed, name) => { const m = makePet(type, color); m.scale.multiplyScalar(1.9); this.scene.add(m); return { m, lane, y: 0, v: 0, base: speed, name, slowT: 0, boostT: 0, boost: 1, cleared: new Set() }; };
    const base = 7.2 * care * (1 + (pet.training || 0) * 0.025);
    this.me = mk(pet.type, pet.color, 1, base, pet.name);
    this.rivals = rivals.map((r, i) => mk(r.type, r.color, [0, 2, 3][i], r.speed, r.name));
    this.all = [this.me, ...this.rivals];
    this.t = -3; this.active = true; this._snap = true; this.cueHit = 0; this.cueMiss = 0; this.perfects = 0; this.combo = 0; this.say = null; this.pending = null; this.done = [];
    window.__pets = this;   // tests can see the run
    return new Promise((res) => (this._res = res));
  }
  _next(p) { return COURSE.find(([k, y]) => CUES[k] && !p.cleared.has(y)); }
  /** called when the player taps the cue button; a tap on the green pad is Perfect */
  cue() {
    const P = this.pending; if (!P) return false;
    const me = this.me, perfect = (P.y - me.y) / Math.max(2, me.v) <= timing().perfect + 0.12;   // green on the screen always counts as Perfect, with a little grace
    this.cueHit++; this.pending = null; me.cleared.add(P.y);
    if (perfect) { this.perfects++; this.combo++; me.boost = 1.2 + Math.min(4, this.combo) * 0.03; me.boostT = 1.3; this.crowd.cheer = 1.6; } else { me.boost = 1.1; me.boostT = 0.9; }
    this.say = { text: perfect ? 'Perfect!' : 'Good!', t: 0.75 };
    const at = me.m.position; this.bits.burst(at.x - this.g.position.x, 1.2, at.z - this.g.position.z, perfect ? 26 : 8, perfect ? PARTY : [0xe8b23a, 0xffffff], 4);
    return true;
  }
  update(dt) {
    if (!this.active) return null;
    const T = timing(), me = this.me, G0 = this.g.position; this.t += dt;
    for (const p of this.all) {
      if (this.t < 0) p.v = 0; else if (p.y < FIN) {
        p.boostT -= dt; p.slowT -= dt;
        p.v += ((p.slowT > 0 ? p.base * 0.5 : p.base * (p.boostT > 0 ? p.boost : 1)) - p.v) * Math.min(1, dt * 3.5); p.y += p.v * dt;
        // the other pets clear obstacles on their own skill; the player's pet waits for your cue
        const obs = this._next(p);
        if (obs && p === me) {
          const left = (obs[1] - p.y) / Math.max(2, p.v);
          if (left < T.open && !this.pending) this.pending = { y: obs[1], kind: obs[0] };
          if (this.pending && p.y > obs[1] - 0.5) { p.slowT = 0.9; this.cueMiss++; this.combo = 0; p.cleared.add(obs[1]); this.pending = null; this.say = { text: 'Oops!', t: 0.6 }; }
        } else if (obs && p.y > obs[1] - 1.5) { p.cleared.add(obs[1]); if (Math.random() > p.base / 9) p.slowT = 0.7; else if (Math.random() < 0.3) { p.boost = 1.12; p.boostT = 0.8; } }
        if (p.y >= FIN && !this.done.includes(p)) { this.done.push(p); this.crowd.cheer = 3; this.bits.burst(laneX(p.lane), 2.5, -FIN, p === me ? 90 : 20, PARTY, 7); }
      } else { p.v = Math.max(0, p.v - dt * 5); p.y += p.v * dt; }   // jog to a stop after the line
      let h = 0, tuck = 0, dx = 0, pitch = 0, duck = 0;
      for (const [k, y] of COURSE) {
        const d = p.y - y;
        if (k === 'hurdle' && Math.abs(d) < 1.9) { const u = 1 - (d / 1.9) ** 2; h = 1.05 * u; tuck = Math.min(1, u * 1.4); pitch = d / 1.9 * 0.45; }
        if (k === 'ramp' && Math.abs(d) < 3) { h = 1.15 * (1 - Math.abs(d) / 3) + 0.06; pitch = d < 0 ? -0.35 : 0.35; }
        if (k === 'weave' && Math.abs(d) < 5) dx = Math.sin((d + 4) * Math.PI / 2 + Math.PI / 2) * 0.55 * Math.min(1, 5 - Math.abs(d));
        if (k === 'tunnel' && Math.abs(d) < 2.6) duck = Math.min(1, 2.6 - Math.abs(d));
      }
      const hop = animatePet(p.m, dt, p.y >= FIN && p.v < 0.3 ? 0 : p.v, tuck), x = laneX(p.lane) + dx;
      const yaw = clamp(-(dx - (p.dx || 0)) / Math.max(dt, 0.001) / Math.max(3, p.v), -0.6, 0.6); p.dx = dx; p.yaw = (p.yaw || 0) + (yaw - (p.yaw || 0)) * Math.min(1, dt * 10);
      const wob = p.slowT > 0.3 && !reduced() ? Math.sin(this.t * 24) * 0.12 : 0;
      const happy = p.y >= FIN && p.v < 0.3 && !reduced() ? Math.abs(Math.sin(this.t * 5 + p.lane)) * 0.35 : 0;
      p.m.position.set(G0.x + x, h + hop * 1.9 * (1 - tuck) + happy + 0.02, G0.z - p.y); p.m.rotation.set(pitch, Math.PI + p.yaw, wob, 'YXZ'); p.m.userData.body.position.y = -duck * 0.06;
      if (p.v > 4 && h < 0.1 && (p.dust = (p.dust || 0) - dt) < 0) { p.dust = 0.16; this.bits.burst(x, 0.08, -p.y + 0.6, 2, [0xd9b98c, 0xe8d3ae], 0.9, 1.5, 0.45); }
    }
    this.crowd.update(dt); this.bits.update(dt); if (this.say && (this.say.t -= dt) <= 0) this.say = null;
    // timing pad ahead of the player's pet
    const nx = this._next(me), v = Math.max(3, me.v || me.base), z1 = nx ? nx[1] - 0.6 : 0, z0 = nx ? nx[1] - T.perfect * v : 0, green = !!this.pending && me.y >= z0 - 0.05;
    this.pad.visible = !!nx; if (nx) { this.pad.position.set(laneX(1), 0.05, -(z0 + z1) / 2); this.pad.scale.z = Math.max(0.6, z1 - z0); this.pad.material.color.set(green ? 0x3fd27a : 0xe8b23a); }
    this.ring.visible = !!this.pending; if (this.pending) { const u = clamp((this.pending.y - me.y) / (T.open * v), 0, 1); this.ring.position.set(laneX(1) + (me.dx || 0), 0.1, -me.y); this.ring.scale.setScalar(1 + u * 1.6); this.ring.material.color.set(green ? 0x3fd27a : 0xffffff); }
    // camera: behind and to the side, looking down the course; a little further back when the screen is tall
    const cw = P2W(PX + laneX(me.lane), PY + me.y, 0), tall = this.camera.aspect < 1, end = me.y >= FIN;
    const want = cw.clone().add(end ? new THREE.Vector3(3.4, 2.4, -6.5) : tall ? new THREE.Vector3(3.6, 4.6, 8) : new THREE.Vector3(4.6, 3.5, 6.6)), look = cw.clone().add(new THREE.Vector3(end ? 1 : 0.6, 0.8, end ? 0 : -5));
    if (this._snap) { this.camera.position.copy(want); this._look = look; this._snap = false; } else { this.camera.position.lerp(want, 1 - Math.exp(-dt * (end ? 2 : 5))); this._look.lerp(look, 1 - Math.exp(-dt * 6)); }
    this.camera.lookAt(this._look);
    const rank = (p) => (this.done.includes(p) ? 1e6 - this.done.indexOf(p) : p.y), place = 1 + this.all.filter((p) => rank(p) > rank(me)).length;
    this.hud({ count: this.t < 0 ? Math.ceil(-this.t) : this.t < 0.8 ? 'GO!' : this.say ? this.say.text : '', cue: this.pending ? CUES[this.pending.kind] : null, now: green, combo: this.combo, pos: place, of: this.all.length });
    if (this.done.length === this.all.length || (this.done.includes(me) && this.t > 60)) {
      if (!this.endT) { this.endT = this.t + 1.6; }
      if (this.t >= this.endT) {
        this.active = false; this.endT = 0;
        const order = this.done.concat(this.all.filter((p) => !this.done.includes(p)));
        setTimeout(() => { for (const p of this.all) { this.scene.remove(p.m); p.m.traverse((o) => o.geometry && o.geometry.dispose()); } this.g.visible = false; this._res({ place: order.indexOf(me) + 1, order: order.map((p) => p.name), hits: this.cueHit, misses: this.cueMiss, perfects: this.perfects }); }, 500);
      }
    }
    return cw;
  }
}

// ============================================================================ ROBOT ARENA
export const ROBOT_PARTS = {
  frame: [{ id: 'light', name: 'Light frame', cost: 0, weight: 1, note: 'Uses little power.' }, { id: 'standard', name: 'Standard frame', cost: 60, weight: 1.4, note: 'Balanced and stable.' }, { id: 'heavy', name: 'Heavy frame', cost: 90, weight: 2, note: 'Never tips over, but power-hungry.' }],
  move: [{ id: 'wheels', name: 'Wheels', cost: 0, note: 'Fast on flat floors. Can’t climb stairs.' }, { id: 'tracks', name: 'Tracks', cost: 80, note: 'Good on rubble and ramps.' }, { id: 'legs', name: 'Legs', cost: 120, note: 'Slow, but can climb stairs.' }],
  arm: [{ id: 'gripper', name: 'Gripper', cost: 0, note: 'Picks up boxes.' }, { id: 'scoop', name: 'Scoop', cost: 40, note: 'Picks up loose balls.' }, { id: 'magnet', name: 'Magnet', cost: 60, note: 'Picks up metal parts.' }],
  battery: [{ id: 'small', name: 'Small battery', cost: 0, energy: 14, note: '14 energy.' }, { id: 'large', name: 'Large battery', cost: 70, energy: 24, note: '24 energy, a bit heavier.' }],
};
// tile: . flat, r rubble, s stairs, ^ ramp, # wall, O object, G goal
export const ROBOT_LEVELS = [
  { name: 'First steps', grid: ['....G', '.....', '..O..', '.....', 'S....'], obj: 'box', par: 12, story: 'Pick up the box and bring it to the goal.' },
  { name: 'Rubble run', grid: ['##..G', '..rr.', '.O.r.', '...r.', 'S....'], obj: 'ball', par: 14, story: 'Rubble slows wheels. Bring the ball to the goal.' },
  { name: 'Stairway', grid: ['G.s..', '#.s..', '##sO.', '##s..', '##s.S'], obj: 'metal', par: 14, story: 'The goal is across a staircase. Only some robots can climb.' },
];
const COST = { wheels: { '.': 1, '^': 1.5, r: 3, s: null }, tracks: { '.': 1.2, '^': 1.2, r: 1.5, s: null }, legs: { '.': 1.6, '^': 1.6, r: 1.8, s: 2 } };
const RX = -10000, RY = 0, TILE = 2.2;

export function robotMesh(b) {
  const g = new THREE.Group(), color = b.color || 0x2a9fd6, dk = 0x2a2d33, steel = 0x9aa3ad, metal = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.38, metalness: 0.35 });
  const K = new Kit(), rb = (w, h, d, r = 0.08) => new RoundedBoxGeometry(w, h, d, 3, r), U = g.userData = { spin: [], legs: null };
  const part = (parent, x, y, z) => { const o = K.mesh(metal); o.position.set(x, y, z); parent.add(o); return o; };
  const w = b.frame === 'heavy' ? 1.2 : b.frame === 'standard' ? 1.0 : 0.85, up = new THREE.Group(); g.add(up); U.up = up;
  // body with a chest panel, side bolts, a battery on its back and the shoulders of its frame
  K.add(rb(w, 0.6, w, 0.14), color, 0, 0.75, 0).add(rb(w * 0.62, 0.3, 0.08, 0.04), 0xf1f1f1, 0, 0.8, w / 2).add(rb(w * 1.02, 0.1, w * 1.02, 0.04), dk, 0, 0.5, 0);
  for (let i = 0; i < 3; i++) K.box(0.09, 0.09, 0.03, [0xff6a5a, 0xf5c84a, 0x3fd27a][i], -0.15 + i * 0.15, 0.84, w / 2 + 0.045);
  const bh = b.battery === 'large' ? 0.5 : 0.3; K.add(rb(w * 0.55, bh, 0.2, 0.05), dk, 0, 0.78, -w / 2 - 0.08).box(w * 0.4, bh * 0.35, 0.02, 0x3fd27a, 0, 0.8, -w / 2 - 0.19);
  if (b.frame === 'heavy') for (const s of [-1, 1]) K.add(rb(0.2, 0.5, w * 0.8, 0.07), steel, s * (w / 2 + 0.06), 0.82, 0);
  for (const s of [-1, 1]) K.add(new THREE.CylinderGeometry(0.09, 0.09, 0.08, 12), steel, s * (w / 2 + 0.02), 0.82, 0.05, { rz: Math.PI / 2 });
  K.add(new THREE.CylinderGeometry(0.1, 0.13, 0.12, 12), steel, 0, 1.08, 0); part(up, 0, 0, 0);
  // head: a rounded screen face with eyes that blink and a lamp on an antenna
  const head = new THREE.Group(); head.position.y = 1.32; up.add(head); U.head = head;
  K.add(rb(w * 0.72, 0.44, w * 0.56, 0.13), 0xf1f1f1, 0, 0, 0).add(rb(w * 0.6, 0.3, 0.06, 0.03), 0x10141f, 0, 0, w * 0.28).add(new THREE.CylinderGeometry(0.015, 0.015, 0.22, 6), steel, 0, 0.32, 0);
  for (const s of [-1, 1]) K.add(new THREE.CylinderGeometry(0.09, 0.09, 0.07, 14), color, s * w * 0.38, 0, 0, { rz: Math.PI / 2 }); part(head, 0, 0, 0);
  const glow = (c) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 1.5 });
  U.eyeM = glow(0x6fd8ff); U.lampM = glow(0x6fd8ff); U.eyes = [];
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.06, 4, 10), U.eyeM); e.position.set(s * w * 0.14, 0.01, w * 0.32); e.scale.z = 0.4; head.add(e); U.eyes.push(e); }
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 8), U.lampM); lamp.position.y = 0.45; head.add(lamp);
  if (b.move === 'wheels') for (const x of [-1, 1]) for (const z of [-1, 1]) { K.add(new THREE.CylinderGeometry(0.27, 0.27, 0.17, 20), dk, 0, 0, 0, { rz: Math.PI / 2 }).add(new THREE.CylinderGeometry(0.15, 0.15, 0.19, 12), steel, 0, 0, 0, { rz: Math.PI / 2 }); for (let k = 0; k < 3; k++) K.box(0.2, 0.24, 0.05, color, 0, 0, 0, { rx: k * Math.PI / 3 }); U.spin.push(part(g, x * (w / 2 + 0.06), 0.27, z * w * 0.32)); }
  if (b.move === 'tracks') for (const x of [-1, 1]) { K.add(rb(0.28, 0.44, w * 1.2, 0.2), dk, 0, 0, 0); for (let k = -3; k < 4; k++) K.box(0.3, 0.05, 0.07, 0x4a4f58, 0, 0.22, k * w * 0.15).box(0.3, 0.05, 0.07, 0x4a4f58, 0, -0.21, k * w * 0.15); part(g, x * (w / 2 + 0.12), 0.23, 0); for (const z of [-0.36, 0, 0.36]) { K.add(new THREE.CylinderGeometry(0.12, 0.12, 0.3, 10), steel, 0, 0, 0, { rz: Math.PI / 2 }).box(0.32, 0.16, 0.04, color, 0, 0, 0); U.spin.push(part(g, x * (w / 2 + 0.12), 0.22, z * w)); } }
  if (b.move === 'legs') { U.legs = []; for (const x of [-1, 1]) for (const z of [-1, 1]) { K.add(new THREE.SphereGeometry(0.1, 10, 8), steel, 0, 0, 0).add(new THREE.CapsuleGeometry(0.06, 0.2, 4, 8), color, x * 0.08, -0.14, 0, { rz: x * 0.4 }).add(new THREE.CapsuleGeometry(0.045, 0.22, 4, 8), dk, x * 0.12, -0.34, 0).add(rb(0.2, 0.08, 0.26, 0.04), steel, x * 0.12, -0.48, 0.02); U.legs.push(part(g, x * w * 0.46, 0.52, z * w * 0.34)); } }
  // the arm reaches out and lifts what it holds
  const arm = new THREE.Group(); arm.position.set(0, 0.82, w / 2); up.add(arm); U.arm = arm;
  K.add(new THREE.SphereGeometry(0.1, 10, 8), steel, 0, 0, 0.02).add(new THREE.CapsuleGeometry(0.055, 0.42, 4, 8), dk, 0, 0, 0.3, { rx: Math.PI / 2 });
  if (b.arm === 'scoop') K.add(new THREE.SphereGeometry(0.24, 14, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), color, 0, 0.06, 0.72).add(new THREE.TorusGeometry(0.24, 0.025, 6, 18), steel, 0, 0.06, 0.72, { rx: Math.PI / 2 });
  else if (b.arm === 'magnet') { K.add(new THREE.TorusGeometry(0.17, 0.06, 8, 16, Math.PI), 0xd23b2a, 0, 0, 0.66, { rx: Math.PI / 2, ry: 0, rz: Math.PI }); for (const s of [-1, 1]) K.box(0.12, 0.12, 0.12, 0xe6e6e6, s * 0.17, 0, 0.72); }
  else for (const s of [-1, 1]) K.add(rb(0.07, 0.14, 0.3, 0.03), steel, s * 0.17, 0, 0.72).add(rb(0.2, 0.12, 0.08, 0.03), color, s * 0.09, 0, 0.58);
  part(arm, 0, 0, 0);
  return g;
}

export class RobotArena {
  constructor(scene) { this.scene = scene; this.active = false; this.g = null; }
  /** prog: array of 'F','L','R','P' (pick up), 'D' (drop). Resolves {ok, reason, steps, energyLeft, time} */
  run(level, build, prog, camera, hud) {
    if (this.g) this.scene.remove(this.g);
    const L = ROBOT_LEVELS[level], g = this.g = new THREE.Group(), n = L.grid.length, half = (n - 1) * TILE / 2;
    const at = (x, y, h = 0) => new THREE.Vector3(x * TILE - half, h, half - y * TILE);   // tile → place in the arena (the group sits at its middle)
    const center = P2W(RX + half, RY + half, 0); g.position.copy(center);
    let start = null, objPos = null, goal = null, seed = 7 + level; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const K = new Kit(), tile = (c, h, x, z) => K.add(new RoundedBoxGeometry(TILE - 0.1, 0.24 + h, TILE - 0.1, 2, 0.06), c, x, (0.24 + h) / 2 - 0.24, z);
    // the lab: a dark floor with a glowing edge, low walls, tool benches, lamps and a small crowd of builders
    const R = half + TILE / 2;
    K.box(R * 2 + 44, 0.2, R * 2 + 44, 0x2b3350, 0, -0.42, 0).add(new RoundedBoxGeometry(R * 2 + 0.7, 0.3, R * 2 + 0.7, 2, 0.12), 0x141a2c, 0, -0.28, 0);
    for (let i = -4; i < 5; i++) K.box(R * 2 + 44, 0.02, 0.05, 0x3a4468, 0, -0.31, i * 4).box(0.05, 0.02, R * 2 + 44, 0x3a4468, i * 4, -0.31, 0);
    for (const s of [-1, 1]) K.box(0.4, 9, R * 2 + 44, 0x333c58, s * (R + 15), 4.1, 0).box(0.5, 0.5, R * 2 + 44, 0x2a9fd6, s * (R + 14.8), 1.2, 0);
    K.box(R * 2 + 44, 9, 0.4, 0x39435f, 0, 4.1, -R - 9).box(R * 2 + 44, 0.5, 0.5, 0x2a9fd6, 0, 1.2, -R - 8.9);
    for (let i = 0; i < 5; i++) { const x = (i - 2) * 5.2; K.add(new RoundedBoxGeometry(3.6, 2, 0.3, 2, 0.1), 0x10141f, x, 3.6, -R - 8.7); for (let k = 0; k < 6; k++) K.box(0.36, 0.3 + rnd() * 1.1, 0.06, PARTY[(k + i) % 5], x - 1.25 + k * 0.5, 3.4, -R - 8.5); K.box(3.4, 0.16, 1.4, 0xb88a55, x, 0.7, -R - 6.6); for (const s of [-1, 1]) K.box(0.14, 1.1, 1.2, 0x55607e, x + s * 1.5, 0.15, -R - 6.6); K.add(new THREE.CylinderGeometry(0.25, 0.25, 0.4, 12), PARTY[i % 5], x - 0.9, 0.98, -R - 6.6).box(0.7, 0.35, 0.5, PARTY[(i + 2) % 5], x + 0.6, 0.96, -R - 6.6); }
    L.grid.forEach((row, ry) => [...row].forEach((ch, cx) => {
      const y = n - 1 - ry, p = at(cx, y), light = (cx + y) % 2 ? 0xdfe4ec : 0xcbd2de;
      if (ch === '#') { tile(0x3a4258, 0, p.x, p.z); K.add(new RoundedBoxGeometry(TILE - 0.14, 1.25, TILE - 0.14, 2, 0.12), 0x55607e, p.x, 0.6, p.z); for (let k = 0; k < 5; k++) K.box(0.24, 0.1, TILE - 0.1, k % 2 ? 0x1b1b1f : 0xf5c84a, p.x - 0.8 + k * 0.4, 1.2, p.z); }
      else if (ch === 's') { tile(0xb8b2a6, 0, p.x, p.z); for (let k = 0; k < 3; k++) K.box(TILE - 0.2 - k * 0.55, 0.17, TILE - 0.14, [0xc9c2b4, 0xd6d0c4, 0xe4dfd4][k], p.x, 0.085 + k * 0.17, p.z); }
      else if (ch === '^') { tile(0xb8b2a6, 0.25, p.x, p.z); }
      else { tile(ch === 'r' ? 0x9c8a72 : ch === 'S' ? 0x9fc6e8 : light, 0, p.x, p.z); if (ch === 'r') for (let k = 0; k < 9; k++) K.add(new THREE.DodecahedronGeometry(0.13 + rnd() * 0.14), [0x6f5f4c, 0x86745e, 0x5c4f40][k % 3], p.x + (rnd() - 0.5) * 1.6, 0.04, p.z + (rnd() - 0.5) * 1.6, { ry: rnd() * 3 }); if (ch === 'S') for (let k = 0; k < 2; k++) for (const s of [-1, 1]) K.box(0.14, 0.02, 0.6, 0xffffff, p.x + s * 0.2, 0.01, p.z - 0.3 + k * 0.5, { ry: s * 0.8 }); }
      if (ch === 'S') start = { x: cx, y }; if (ch === 'O') objPos = { x: cx, y }; if (ch === 'G') goal = { x: cx, y };
    }));
    g.add(K.mesh());
    const seats = []; for (const s of [-1, 1]) for (let k = 0; k < 6; k++) seats.push([s * (R + 3.4 + (k % 2) * 1.3), -0.3, -4 + k * 1.7, -s * Math.PI / 2]);
    const crowd = new Crowd(seats), bits = new Bits(180), glow = (c, o = 0.9) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false }); g.add(crowd.mesh, bits.mesh);
    const gp = at(goal.x, goal.y), pad = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.82, 32).rotateX(-Math.PI / 2), glow(0x3fd27a)), pad2 = new THREE.Mesh(new THREE.CircleGeometry(0.45, 28).rotateX(-Math.PI / 2), glow(0x3fd27a, 0.5)); pad.position.set(gp.x, 0.03, gp.z); pad2.position.set(gp.x, 0.025, gp.z);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.72, 2.2, 24, 1, true), new THREE.MeshBasicMaterial({ color: 0x3fd27a, transparent: true, opacity: 0.13, depthWrite: false, side: THREE.DoubleSide })); beam.position.set(gp.x, 1.1, gp.z);
    const mark = new THREE.Mesh(new THREE.RingGeometry(0.86, 1.0, 4, 1, Math.PI / 4).rotateX(-Math.PI / 2), glow(0xe8b23a)); g.add(pad, pad2, beam, mark);
    const trail = new THREE.InstancedMesh(new THREE.CircleGeometry(0.13, 14).rotateX(-Math.PI / 2), glow(0xe8b23a, 0.8), 48); trail.count = 0; trail.frustumCulled = false; g.add(trail); const M = new THREE.Matrix4();
    const drop = (v, h) => { if (trail.count < 48) { trail.setMatrixAt(trail.count++, M.makeTranslation(v.x, h + 0.04, v.z)); trail.instanceMatrix.needsUpdate = true; } };
    const ok3 = new Kit(); if (L.obj === 'box') { ok3.add(new RoundedBoxGeometry(0.56, 0.5, 0.56, 2, 0.05), 0xc8985f).box(0.6, 0.08, 0.16, 0x8a5f33, 0, 0.14, 0).box(0.16, 0.08, 0.6, 0x8a5f33, 0, 0.215, 0); } else if (L.obj === 'ball') ok3.add(new THREE.SphereGeometry(0.3, 18, 14), 0xe8823a).add(new THREE.TorusGeometry(0.3, 0.025, 6, 24), 0xffffff); else ok3.add(new THREE.TorusGeometry(0.24, 0.1, 6, 8), 0xb9c1cc, 0, 0, 0, { rx: Math.PI / 2 });
    const objMesh = ok3.mesh(L.obj === 'metal' ? new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.8, roughness: 0.3 }) : null); objMesh.position.copy(at(objPos.x, objPos.y, 0.32)); g.add(objMesh);
    const bot = robotMesh(build), U = bot.userData; g.add(bot); this.scene.add(g);
    const tileAt = (x, y) => (x < 0 || y < 0 || x >= n || y >= n ? '#' : L.grid[n - 1 - y][x]);
    const fitArm = { box: 'gripper', ball: 'scoop', metal: 'magnet' }[L.obj] === build.arm;
    const energy0 = ROBOT_PARTS.battery.find((b) => b.id === build.battery).energy, wt = ROBOT_PARTS.frame.find((f) => f.id === build.frame).weight + (build.battery === 'large' ? 0.2 : 0);
    const st = { x: start.x, y: start.y, d: 0, carrying: false, energy: energy0, steps: 0, time: 0 };
    const DIRS = [[0, 1], [1, 0], [0, -1], [-1, 0]], high = (x, y) => ({ s: 0.5, '^': 0.25 })[tileAt(x, y)] || 0;
    this.camera = camera; this.hud = hud; this.active = true;
    let turn = 0; const hold = () => { if (st.carrying) { U.arm.getWorldPosition(objMesh.position); g.worldToLocal(objMesh.position); const a = bot.rotation.y; objMesh.position.x += Math.sin(a) * 0.72; objMesh.position.z += Math.cos(a) * 0.72; objMesh.position.y += 0.12 - Math.sin(U.arm.rotation.x) * 0.72; } };
    bot.position.copy(at(st.x, st.y)); bot.rotation.y = Math.PI; mark.position.copy(bot.position).setY(0.035);
    const calm = reduced(), t0 = performance.now(); let mood = 'ok';
    // the camera frames the whole board on any screen shape and drifts a little
    const frame = (t) => { const v = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2), dist = Math.min(26, (R + 0.9) / (v * Math.min(1, camera.aspect)) * 0.98 + 4), a = calm ? 0.35 : 0.35 + Math.sin(t * 0.25) * 0.14, el = camera.aspect < 1 ? 1.02 : 0.86; camera.position.set(center.x + Math.sin(a) * Math.cos(el) * dist, Math.sin(el) * dist, center.z + Math.cos(a) * Math.cos(el) * dist); camera.lookAt(center.x + Math.sin(a) * 1.7, 0, center.z + Math.cos(a) * 1.7); };
    this.tick = (dt) => { const t = (performance.now() - t0) / 1000; frame(t); crowd.update(dt); bits.update(dt); if (!calm) { pad.scale.setScalar(1 + Math.sin(t * 3) * 0.06); mark.material.opacity = 0.65 + Math.sin(t * 6) * 0.25; if (!st.carrying && !(objPos.x === goal.x && objPos.y === goal.y)) { objMesh.position.y = high(objPos.x, objPos.y) + 0.34 + Math.sin(t * 2.4) * 0.05; objMesh.rotation.y = t * 0.8; } } const bl = t % 3.4 < 0.14 ? 0.12 : 1; for (const e of U.eyes) e.scale.y = mood === 'ok' ? bl : mood === 'yay' ? 0.55 : 0.8; };
    frame(0); this.tick(0);
    const strip = stepStrip(prog), HD = (step) => hud({ step, prog, energy: st.energy, energy0 });
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    /** plays fn(0..1) over real time, so the pace is the same on every device */
    const play = (ms, fn) => new Promise((r) => { const s = performance.now(); const go = () => { const u = Math.min(1, (performance.now() - s) / ms); fn(u, u * u * (3 - 2 * u)); if (u < 1 && this.g === g) requestAnimationFrame(go); else r(); }; go(); });
    return new Promise(async (res) => {
      let reason = null, stop = null; HD(0); await wait(650);
      for (let i = 0; i < prog.length && !reason; i++) {
        const c = prog[i]; HD(i); strip.at(i);
        const from = bot.position.clone(), r0 = turn; let to = from.clone(), bump = 0, reach = 0;
        if (c === 'L') { st.d = (st.d + 3) % 4; turn--; } else if (c === 'R') { st.d = (st.d + 1) % 4; turn++; }
        else if (c === 'F') {
          const nx = st.x + DIRS[st.d][0], ny = st.y + DIRS[st.d][1], t = tileAt(nx, ny);
          const cost = t === '#' ? null : COST[build.move][t === 'O' || t === 'G' || t === 'S' ? '.' : t];
          if (t === '#') reason = 'wall'; else if (cost == null) reason = 'stairs';
          else {
            const use = cost * wt * 0.6;
            if (st.energy < use) reason = 'battery';
            else { st.energy -= use; st.time += cost; st.x = nx; st.y = ny; to = at(nx, ny, high(nx, ny)); if (build.frame === 'light' && t === '^' && build.move !== 'tracks' && Math.random() < 0.35) reason = 'tipped'; }
          }
          if (reason === 'wall' || reason === 'stairs') bump = 1;
        } else if (c === 'P') { if (st.x === objPos.x && st.y === objPos.y && !st.carrying) { reach = 1; if (!fitArm) reason = 'arm'; } }
        else if (c === 'D') { if (st.carrying) reach = -1; }
        st.steps++;
        const tgt = c === 'F' && !bump ? to : from; mark.position.set(tgt.x, tgt.y + 0.035, tgt.z);
        const dir = DIRS[st.d], climb = Math.abs(to.y - from.y) > 0.01 ? 0.25 : 0;
        await play(reason === 'battery' ? 200 : c === 'F' ? 480 : reach ? 620 : 380, (u, e) => {
          if (bump) { const k = Math.sin(u * Math.PI) * 0.5; bot.position.set(from.x + dir[0] * k, from.y, from.z - dir[1] * k); }
          else { bot.position.lerpVectors(from, to, e); if (climb) bot.position.y += Math.sin(u * Math.PI) * climb; }
          bot.rotation.y = Math.PI - (r0 + (turn - r0) * e) * Math.PI / 2;
          const go = c === 'F' && reason !== 'battery' ? Math.sin(u * Math.PI) : 0; U.up.rotation.x = go * (u < 0.5 ? 0.08 : -0.06); U.up.position.y = go * 0.03;
          if (c === 'F' && !bump) for (const s of U.spin) s.rotation.x = u * 7; if (U.legs) U.legs.forEach((l, j) => (l.rotation.x = Math.sin(u * 12.57 + (j === 0 || j === 3 ? 0 : Math.PI)) * 0.5 * (go || (r0 !== turn ? 0.4 : 0))));
          if (reach) { U.arm.rotation.x = Math.sin(u * Math.PI) * 0.75; if (u >= 0.5 && reach > 0 && fitArm) st.carrying = true; if (u >= 0.5 && reach < 0 && st.carrying) { st.carrying = false; objPos.x = st.x; objPos.y = st.y; const o = at(st.x, st.y, high(st.x, st.y) + 0.32); objMesh.position.set(o.x, o.y, o.z); objMesh.rotation.y = 0; } }
          hold();
        });
        U.arm.rotation.x = 0; if (reach && !reason) { const o = objMesh.position; bits.burst(o.x, o.y + 0.3, o.z, 14, [0xe8b23a, 0xffffff], 2.6); }
        if (c === 'F' && !bump && !reason) drop(from, from.y);
        HD(i); if (reason) stop = i; await wait(110);
      }
      const ok = !reason && objPos.x === goal.x && objPos.y === goal.y && !st.carrying;
      HD(prog.length); strip.end(stop);
      if (ok) {   // a spin, confetti and a cheering crowd
        mood = 'yay'; U.eyeM.color.set(0x3fd27a); U.eyeM.emissive.set(0x3fd27a); U.lampM.color.set(0x3fd27a); U.lampM.emissive.set(0x3fd27a); crowd.cheer = 3; bits.burst(gp.x, 1, gp.z, 110, PARTY, 7);
        const r = bot.rotation.y, y = bot.position.y; await play(1500, (u, e) => { if (calm) return; bot.rotation.y = r + e * Math.PI * 2; bot.position.y = y + Math.abs(Math.sin(u * Math.PI * 3)) * 0.35; }); bot.position.y = y;
      } else {    // no crash, no buzzer: the robot stops, looks puzzled and thinks about it
        mood = 'think'; U.eyeM.color.set(0xf5c84a); U.eyeM.emissive.set(0xf5c84a); U.lampM.color.set(0xf5c84a); U.lampM.emissive.set(0xf5c84a); mark.material.color.set(0x6fa8ff);
        const lean = reason === 'tipped' ? 0.55 : reason === 'battery' ? 0.12 : 0; await play(1000, (u, e) => { U.head.rotation.z = calm ? 0.2 : Math.sin(u * 6) * 0.22; U.up.rotation.z = lean * e; U.up.rotation.x = reason === 'battery' ? 0.18 * e : 0; });
      }
      await wait(500);
      this.active = false; this.tick = null; this.scene.remove(g); g.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); this.g = null;
      res({ ok, reason: reason || (ok ? null : st.carrying ? 'notdropped' : 'notgoal'), steps: prog.length, par: L.par, energyLeft: Math.round(st.energy * 10) / 10, time: st.time });
    });
  }
  /** keeps the arena alive each frame (camera, crowd, lights); returns the middle of the board for the sun */
  update(dt) { if (this.tick) this.tick(dt); return this.g ? this.g.position : null; }
}

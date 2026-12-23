// REAL — the camera. Two parts:
//   • CameraRay: "is something solid between you and the camera?" answered with bounding-volume trees (three-mesh-bvh,
//     MIT). Trees are built in small slices, a little each frame, so there is never a hitch; until a mesh has its
//     tree it is checked the ordinary way.
//   • CinemaCamera: the follow camera with a console feel: critically damped follow, a little look-ahead, two-shot
//     framing in conversations, soft pull-in at walls, a wider view when running, a small dip when stepping down, and
//     an opening glide when you arrive somewhere. With calm mode or reduced motion on, all the extra movement is off.
import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { FollowCamera } from './controls.js';

const V = () => new THREE.Vector3();
const clamp = THREE.MathUtils.clamp;

// ------------------------------------------------------------------------------------------ rays
const CHUNK = 1500, SMALL = 200;   // triangles per tree; meshes under SMALL are already cheap
export class CameraRay {
  constructor() {
    this.trees = new WeakMap(); this.queue = []; this.waiting = new WeakSet();
    this.rc = new THREE.Raycaster(); this.inv = new THREE.Matrix4(); this.local = new THREE.Ray(); this.sph = new THREE.Sphere(); this.p = V(); this.hits = [];
    this.stats = { built: 0, tris: 0, worst: 0 };
  }
  /** plan the trees for these meshes (built later, a slice per frame) */
  want(list) {
    for (const m of list) {
      const g = m.geometry;
      if (!g || this.waiting.has(g) || m.isInstancedMesh || Array.isArray(m.material) || g.morphAttributes.position) continue;
      const n = (g.index ? g.index.count : g.attributes.position.count) / 3;
      if (n < SMALL) continue;
      this.waiting.add(g); this.queue.push({ g, n: Math.floor(n), at: 0, out: [] });
    }
  }
  /** build for up to `ms` milliseconds; call once per frame */
  work(ms = 2) {
    if (!this.queue.length) return;
    const t0 = performance.now();
    do {
      const q = this.queue[0], g = q.g, end = Math.min(q.n, q.at + CHUNK), len = (end - q.at) * 3, a = q.at * 3;
      // each slice gets its own small index over the shared positions, so the drawn mesh is never touched
      const Arr = g.attributes.position.count > 65535 ? Uint32Array : Uint16Array, idx = new Arr(len);
      for (let i = 0; i < len; i++) idx[i] = g.index ? g.index.getX(a + i) : a + i;
      const part = new THREE.BufferGeometry(); part.setAttribute('position', g.attributes.position); part.setIndex(new THREE.BufferAttribute(idx, 1));
      const t = performance.now();
      try { q.out.push(new MeshBVH(part, { maxLeafTris: 8 })); } catch (e) { console.warn('camera tree skipped', e); this.queue.shift(); continue; }
      this.stats.worst = Math.max(this.stats.worst, performance.now() - t); this.stats.built++; this.stats.tris += end - q.at;
      q.at = end;
      if (end >= q.n) { this.trees.set(g, q.out); this.queue.shift(); }
    } while (this.queue.length && performance.now() - t0 < ms);
  }
  /** distance to the first solid thing from `from` along `dir` (unit length), or Infinity */
  cast(from, dir, near, far, list) {
    const { rc, inv, local, sph, p, hits } = this; let best = far, found = false;
    rc.near = near; rc.ray.origin.copy(from); rc.ray.direction.copy(dir);
    for (let i = 0; i < list.length; i++) {
      const m = list[i], g = m.geometry, trees = this.trees.get(g);
      if (!trees) { hits.length = 0; rc.far = best; m.raycast(rc, hits); for (let k = 0; k < hits.length; k++) if (hits[k].distance <= best) { best = hits[k].distance; found = true; } continue; }
      if (!g.boundingSphere) g.computeBoundingSphere();
      sph.copy(g.boundingSphere).applyMatrix4(m.matrixWorld);
      if (from.distanceTo(sph.center) - sph.radius > best || !rc.ray.intersectsSphere(sph)) continue;
      inv.copy(m.matrixWorld).invert(); local.copy(rc.ray).applyMatrix4(inv);
      const k = p.copy(local.origin).add(local.direction).applyMatrix4(m.matrixWorld).distanceTo(from) || 1;   // world length of one local step along the ray
      for (let j = 0; j < trees.length; j++) {
        const h = trees[j].raycastFirst(local, m.material, near / k, best / k);
        if (h) { const d = p.copy(h.point).applyMatrix4(m.matrixWorld).distanceTo(from); if (d >= near && d <= best) { best = d; found = true; } }
      }
    }
    hits.length = 0;
    return found ? best : Infinity;
  }
}

// ------------------------------------------------------------------------------------------ springs
/** critically damped spring: reaches `to` smoothly in about `time` seconds and never overshoots; v[k] holds the speed */
function damp(from, to, v, k, time, dt) {
  const w = 2 / Math.max(1e-4, time), x = w * dt, e = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x), c = from - to, t = (v[k] + w * c) * dt;
  v[k] = (v[k] - w * t) * e; return to + (c + t) * e;
}

const reduceMQ = matchMedia('(prefers-reduced-motion: reduce)');
const still = () => reduceMQ.matches || document.body.classList.contains('a11y-calm') || document.body.classList.contains('calm-clear');
const GLIDE = 3.2;

export class CinemaCamera extends FollowCamera {
  constructor(camera) {
    super(camera);
    this.sv = { x: 0, y: 0, z: 0, lx: 0, lz: 0, arm: 0, fov: 0, dip: 0, tk: 0 };   // spring speeds
    this.lead = V(); this.dirSm = V(); this.arm = 0; this.dip = 0; this.fall = 0; this.lastY = null;
    this.talk = null; this.tk = 0; this.glide = 0;
    this._goal = V(); this._off = V(); this._want = V(); this._dir = V(); this._alt = V(); this._look = V(); this._hz = V();
    const skip = () => { if (this.glide > 0) this.skipGlide = true; };
    for (const e of ['pointerdown', 'keydown', 'wheel']) addEventListener(e, skip, { passive: true, capture: true });
  }

  /** the opening shot on arriving somewhere: starts high and wide, settles behind the player. Any input ends it. */
  arrive() { if (still() || this.first) return; this.glide = GLIDE; this.skipGlide = false; this.snap = true; this.gYaw = null; }
  /** the turn for the glide whose whole path is clear of walls and trees, or 0 when there is none */
  _clearGlide(T, d0, tall) {
    for (const y0 of [0.95, -0.95, 0.5, -0.5, 0.12]) {
      let ok = true;
      for (const g of [1, 0.75, 0.5, 0.25]) {
        const p = Math.min(1.1, this.pitch + g * 0.42), y = this.yaw + g * y0, d = d0 * (tall ? 1.12 : 1) * (1 + g * 1.9);
        const c = this._alt.set(Math.sin(y) * Math.cos(p), Math.sin(p), Math.cos(y) * Math.cos(p)).multiplyScalar(d).add(T);
        if (this.clamp) this.clamp(c, T);
        if (c.distanceTo(T) < d * 0.9) { ok = false; break; }
      }
      if (ok) return y0;
    }
    return 0;
  }

  /** frame a conversation: `a` and `b` are the two characters' roots (three.js objects) */
  startTalk(a, b) {
    this.talk = null; if (still() || this.first || !a || !b) return false;
    const pa = a.position, pb = b.position, sep = Math.hypot(pb.x - pa.x, pb.z - pa.z);
    if (sep < 0.5 || sep > 5) return false;
    const tall = this.cam.aspect < 1, ax = Math.atan2(pa.x - pb.x, pa.z - pb.z);   // the direction from them to you
    const piv = pa.clone().lerp(pb, 0.45), d = clamp(1.7 + sep * 0.75, 2.3, 4.2) * (tall ? 1.3 : 1);
    piv.y = (pa.y + pb.y) / 2 + 1.05;
    let best = null, reach = 0;
    // over either shoulder, whichever side has room; the side the camera is on already wins a tie
    const cur = Math.atan2(Math.sin(this.yaw - ax), Math.cos(this.yaw - ax)), s0 = cur < 0 ? -1 : 1;
    for (const s of [s0, -s0]) for (const w of [0.62, 0.95]) {
      const y = ax + s * w, c = this._alt.set(Math.sin(y), 0.2, Math.cos(y)).normalize().multiplyScalar(d).add(piv);
      if (this.clamp) this.clamp(c, piv);
      const r = c.distanceTo(piv) - (s === s0 ? 0 : 0.25);
      if (r > reach + 0.15) { reach = r; best = c.clone(); }
    }
    if (!best || reach < d * 0.68) return false;   // too tight for a two-shot: keep the ordinary close view
    // the conversation box sits at the bottom, so look a little lower to lift both faces above it
    piv.y -= tall ? 0.42 : 0.18;
    this.talk = { cam: best, look: piv, at: pa.clone() };
    return true;
  }
  endTalk() { this.talk = null; }

  update(dt, focus, input, indoor) {
    if (this.mode !== 'follow') { this.glide = 0; this.talk = null; this.tk = 0; this.lastY = null; return; }
    if (this.first) { this.glide = 0; this.tk = 0; this.talk = null; this.arm = 0; this.lead.set(0, 0, 0); this.lastY = null; super.update(dt, focus, input, indoor); return; }
    const now = performance.now(), sv = this.sv, calm = still(), tall = this.cam.aspect < 1;
    if (this.cur.y > 5000) this.snap = true;   // someone asked for a fresh start
    if (this.wasFirst) { this.wasFirst = false; this.pitch = Math.max(this.pitch, 0.25); this.snap = true; }
    if (input) {
      const L = input.look;
      if (L.x || L.y || input.zoom) { this.lastLook = now; this.skipGlide = true; }
      if (Math.abs(input.move.x) > 0.2 || Math.abs(input.move.y) > 0.2) this.skipGlide = true;
      const cp = this.prefs(now);
      this.yaw -= L.x * 0.006 * cp.sens; this.pitch = clamp(this.pitch + L.y * 0.004 * cp.sens * (cp.invert ? -1 : 1), 0.05, 1.1);
      L.set(0, 0);
      if (input.zoom) { this.dist = clamp(this.dist + input.zoom * 0.5, this.minDist, this.maxDist); input.zoom = 0; }
    }
    // walking: ease back behind the player unless they've just turned the camera themselves
    if (this.follow != null && now - (this.lastLook || 0) > 1500) {
      const dy = Math.atan2(Math.sin(-this.follow - this.yaw), Math.cos(-this.follow - this.yaw));
      if (Math.abs(dy) < 2.3) this.yaw += dy * Math.min(1, dt * 1.4);
    }

    // where the player is, on a spring: no footstep jitter, no overshoot
    const goal = this._goal.copy(focus); goal.y += 1.15;
    if (!this.tSm) this.tSm = goal.clone();
    if (this.snap || this.tSm.distanceTo(goal) > 6) { this.tSm.copy(goal); sv.x = sv.y = sv.z = sv.lx = sv.lz = 0; this.lead.set(0, 0, 0); this.lastY = null; }
    else { this.tSm.x = damp(this.tSm.x, goal.x, sv, 'x', 0.09, dt); this.tSm.y = damp(this.tSm.y, goal.y, sv, 'y', 0.14, dt); this.tSm.z = damp(this.tSm.z, goal.z, sv, 'z', 0.09, dt); }
    this.target.copy(this.tSm);

    // stepping down off something: a small, soft dip
    if (this.lastY == null) { this.lastY = focus.y; this.fall = 0; }
    const vy = (focus.y - this.lastY) / Math.max(dt, 1e-3); this.lastY = focus.y;
    if (vy < -0.5) this.fall = Math.max(this.fall, Math.min(6, -vy));
    else if (this.fall > 0) { if (!calm) sv.dip -= Math.min(0.9, this.fall * 0.3); this.fall = 0; }
    this.dip = clamp(damp(this.dip, 0, sv, 'dip', 0.16, dt), -0.09, 0.02);

    // look a little toward where you are going
    const max = calm ? 0 : (tall ? 0.35 : 0.75) * (indoor ? 0.4 : 1), sp = Math.hypot(sv.x, sv.z), k = sp > 0.4 ? Math.min(max, sp * 0.16) / sp : 0;
    this.lead.x = damp(this.lead.x, sv.x * k, sv, 'lx', 0.55, dt); this.lead.z = damp(this.lead.z, sv.z * k, sv, 'lz', 0.55, dt);

    // the arrival glide: extra height, distance and turn that melt away
    let g = 0;
    if (this.glide > 0 && this.gYaw == null) { this.gYaw = this._clearGlide(this.target, this.dist, tall); if (!this.gYaw) this.glide = 0; }
    if (this.glide > 0) { this.glide -= dt * (this.skipGlide ? 7 : 1); const t = clamp(this.glide / GLIDE, 0, 1); g = t * t * (3 - 2 * t); }

    const need = Math.max(this.pitch, this.minPitch || 0);
    this.pitchNow = this.pitchNow == null ? this.pitch : this.pitchNow + (need - this.pitchNow) * Math.min(1, dt * 6);
    if (this.yawNow == null || this.snap || Math.abs(this.yaw - this.yawNow) > 1.2) this.yawNow = this.yaw; else this.yawNow += (this.yaw - this.yawNow) * (1 - Math.exp(-dt * 28));
    const pitch = Math.min(1.1, this.pitchNow + g * 0.42), yw = this.yawNow + g * (this.gYaw || 0);
    const d = (indoor ? Math.min(this.dist, typeof indoor === 'number' ? indoor : 3.6) : this.dist * (tall ? 1.12 : 1)) * (1 + g * 1.9);

    const T = this.target, off = this._off.set(Math.sin(yw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yw) * Math.cos(pitch)).multiplyScalar(d);
    const want = this._want.copy(T).add(off); want.x += this.lead.x * 0.6; want.z += this.lead.z * 0.6;
    if (this.clamp) this.clamp(want, T);
    let reach = want.distanceTo(T), tight = false;
    if (reach < 1.3) {   // a wall right behind: look down over the shoulder instead of into the back of the head
      const hz = this._hz.set(off.x, 0, off.z).normalize(), a = this._alt; let best = reach + 0.1;
      for (let i = 0; i < 4; i++) {
        if (i === 0) a.copy(T).addScaledVector(hz, 0.6).setY(T.y + 1.5);
        else if (i === 1) a.set(T.x + hz.x * 0.25, T.y + 1.9, T.z + hz.z * 0.25);
        else { const y = this.yaw + (i === 2 ? 0.9 : -0.9); a.set(Math.sin(y) * Math.cos(pitch), Math.sin(pitch), Math.cos(y) * Math.cos(pitch)).multiplyScalar(d).add(T); }
        if (this.clamp) this.clamp(a, T);
        const r = a.distanceTo(T); if (r > best + 0.15) { best = r; want.copy(a); tight = true; }
      }
      reach = want.distanceTo(T);
    }
    // distance on its own spring: in gently but never past the wall, back out slowly
    const dir = this._dir.copy(want).sub(T).divideScalar(reach || 1);
    if (this.snap || !this.arm || this.cur.distanceTo(want) > 14) { this.arm = reach; sv.arm = 0; this.dirSm.copy(dir); }
    else {
      if (g > 0) { this.arm = reach; sv.arm = 0; }
      else {
        this.arm = damp(this.arm, reach, sv, 'arm', reach < this.arm ? 0.1 : 0.45, dt);
        if (this.arm > reach + 0.14) { this.arm = reach + 0.14; sv.arm = Math.min(0, sv.arm); }
      }
      this.dirSm.lerp(dir, 1 - Math.exp(-dt * (tight || this.wasTight ? 9 : 40)));
      if (this.dirSm.lengthSq() < 1e-4) this.dirSm.copy(dir); this.dirSm.normalize();
    }
    this.wasTight = tight; this.snap = false;
    this.cur.copy(T).addScaledVector(this.dirSm, this.arm);
    const look = this._look.copy(T).add(this.lead); look.y += this.dip;
    const pos = this.cam.position.copy(this.cur); pos.y += this.dip;

    // conversations: blend to the two-shot and back
    if (this.talk && (this.talk.at.distanceTo(focus) > 1.5 || calm)) this.talk = null;
    if (this.talk) this.lastTalk = this.talk;
    this.tk = damp(this.tk, this.talk ? 1 : 0, sv, 'tk', 0.42, dt);
    if (this.lastTalk && (this.talk || this.tk > 0.004)) {
      if (!this.talk && this.lastTalk.at.distanceTo(focus) > 3) { this.tk = 0; sv.tk = 0; }
      else { pos.lerp(this.lastTalk.cam, this.tk); look.lerp(this.lastTalk.look, this.tk); }
    } else this.tk = 0;
    this.cam.lookAt(look);
  }

  /** the lens: a touch wider when running, a touch longer when talking */
  lens(dt, base, running) {
    const c = this.cam, want = base + (still() || this.first || this.mode !== 'follow' ? 0 : (running ? 5 : 0) * (1 - this.tk) - 5 * this.tk);
    if (Math.abs(c.fov - want) < 0.02) return;
    c.fov = damp(c.fov, want, this.sv, 'fov', running ? 0.5 : 0.35, dt); c.updateProjectionMatrix();
  }
}

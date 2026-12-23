// REAL — character life: procedural layers on top of the recorded clips, so people move with weight and notice each other.
//  * Gait: walk, run and sprint share one step cycle that follows the real ground speed, so shoes don't slide
//  * Life: leaning into turns and starts, breathing, looking at people nearby (head and eyes), small idle habits, tail and ear follow-through
// Order each frame: restore() the bones, let the mixer write the clips, then apply() the layers. Nothing here allocates per frame.
import * as THREE from 'three';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), ease = (rate, dt) => 1 - Math.exp(-rate * dt);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const _q = new THREE.Quaternion(), _e = new THREE.Euler(), _X = new THREE.Vector3(1, 0, 0), _Z = new THREE.Vector3(0, 0, 1);

/** shared by every character: who is on screen, and whether the player asked for less motion */
export const LIFE = { player: null, still: false, detail: 16 };
let mq = null;
export function lifeFrame(player) {
  if (!mq) mq = matchMedia('(prefers-reduced-motion: reduce)');
  LIFE.player = player || null; LIFE.still = mq.matches || document.body.classList.contains('a11y-calm');
}

// ---------------------------------------------------------------------------------------------------------------- gait
// ground speed of each clip in m/s, measured from the planted shoe (the same skeleton and clips are used by every species)
const SPEED = { Walk: 1.10, Run: 2.94, Sprint: 4.56 }, GAITS = ['Idle', 'Walk', 'Run', 'Sprint'];
export class Gait {
  constructor(actions) {
    this.actions = actions; this.names = Object.keys(actions); this.w = {}; this.t = {}; this.on = true; this.phase = Math.random(); this.s = 0; this.clip = 'Idle'; this.rate = 8;
    for (const n of this.names) { this.w[n] = 0; this.t[n] = 0; }
    for (const n of GAITS) if (actions[n]) { actions[n].play(); actions[n].setEffectiveWeight(0); }
  }
  /** one clip takes over (sit, wave, talk...) */
  hold(name, fade) { this.on = false; this.clip = name; this.rate = fade > 0 ? 3 / fade : 1e6; }
  walk() { if (!this.on) { this.on = true; this.rate = 10; this.s = 0; } }
  /** sets the clip weights and the shared step phase; returns the clip that shows most */
  update(speed, dt) {
    const T = this.t, W = this.w, A = this.actions; for (const n of this.names) T[n] = 0;
    if (!this.on) T[this.clip] = 1;
    else {
      this.s += (speed - this.s) * ease(11, dt); if (speed < 0.05 && this.s < 0.05) this.s = 0;
      const s = this.s;
      if (s < SPEED.Walk) { T.Walk = clamp(s / 0.75, 0, 1); T.Idle = 1 - T.Walk; }
      else if (s < SPEED.Run) { const k = clamp((s - 1.5) / (SPEED.Run - 1.5), 0, 1); T.Run = k; T.Walk = 1 - k; }
      else { const k = clamp((s - 3.4) / (SPEED.Sprint - 3.4), 0, 1); T.Sprint = k; T.Run = 1 - k; }
    }
    const k = this.on ? 1 : ease(this.rate, dt); let sum = 0;
    const kk = this.on && (this.rate = Math.min(60, this.rate + dt * 60)) < 60 ? ease(this.rate, dt) : k;   // ease out of a held clip, then follow the speed directly
    for (const n of this.names) { W[n] += (T[n] - W[n]) * kk; if (W[n] < 0.004 && T[n] === 0) W[n] = 0; sum += W[n]; }
    // the length of one full step cycle, for the mix that is showing
    let stride = 0, move = 0;
    for (const n of GAITS) if (n !== 'Idle' && A[n]) { stride += W[n] * SPEED[n] * A[n].getClip().duration; move += W[n]; }
    if (move > 0.01) this.phase = (this.phase + clamp(this.s / Math.max(0.35, stride), 0, 3.2) * dt) % 1;
    let best = 'Idle', bw = -1;
    for (const n of this.names) {
      const a = A[n], w = sum > 0 ? W[n] / sum : 0; a.setEffectiveWeight(w); if (W[n] > bw) { bw = W[n]; best = n; }
      if (SPEED[n]) { a.timeScale = 0; a.time = this.phase * a.getClip().duration; }
      else if (w === 0 && n !== 'Idle' && a.isRunning()) a.stop();
    }
    this.moving = move / Math.max(sum, 1e-3);
    return this.on ? best : this.clip;
  }
}

// ---------------------------------------------------------------------------------------------------------------- layers
const TOUCH = ['pelvis', 'spine_01', 'spine_02', 'neck_01', 'head', 'clavicle_l', 'clavicle_r', 'ear_01_l', 'ear_01_r', 'ear_02_l', 'ear_02_r', 'tail_01', 'tail_02', 'tail_03', 'tail_04'];
const rnd = (a, b) => a + Math.random() * (b - a);

/** a damped spring: follows `to`, overshoots a little and settles */
class Spring {
  constructor(k, c) { this.k = k; this.c = c; this.x = 0; this.v = 0; }
  step(to, dt) { let n = Math.min(4, Math.ceil(dt / 0.02)); const h = Math.min(dt, 0.08) / n; while (n-- > 0) { this.v += ((to - this.x) * this.k - this.v * this.c) * h; this.x += this.v * h; } return this.x; }
}

export class Life {
  constructor(ch) {
    this.ch = ch; const B = ch.bones; this.b = {}; this.list = [];
    for (const n of TOUCH) if (B[n]) { const o = { bone: B[n], q: B[n].quaternion.clone() }; this.b[n] = o; this.list.push(o); }
    this.t = Math.random() * 20; this.seed = Math.random() * 6.28; this.yaw = null; this.lastS = 0; this.effort = 0;
    this.lean = new Spring(70, 13); this.pitch = new Spring(60, 10); this.tailY = new Spring(38, 5.5); this.tailX = new Spring(45, 6); this.ear = new Spring(120, 9);
    this.hy = 0; this.hp = 0; this.ex = 0; this.ey = 0; this.habit = null; this.ht = 0; this.next = rnd(3, 9); this.wander = 0; this.shift = 0; this.flick = 0; this.notice = 0; this.bored = 0; this.dirty = false;
  }
  /** put the bones back where the clips left them (some bones are not in the clips, so the mixer would not) */
  restore() { if (this.dirty) { for (const o of this.list) o.bone.quaternion.copy(o.q); this.dirty = false; } }
  add(name, x, y, z) { const o = this.b[name]; if (o) o.bone.quaternion.multiply(_q.setFromEuler(_e.set(x, y, z))); }

  /** who to look at, in this character's own space: sets this.ty / this.tp (yaw and pitch) and returns how much to care (0..1) */
  target() {
    const ch = this.ch, r = ch.root; let tx, ty, tz, care = 1;
    const o = ch.lookTarget || (LIFE.player && LIFE.player !== ch && !LIFE.player.culled ? LIFE.player.root : ch === LIFE.player ? ch.near : null);
    if (!o || !o.parent && !o.isVector3) return 0;
    if (o.isVector3) { tx = o.x; ty = o.y; tz = o.z; } else { tx = o.position.x; ty = o.position.y + 1.1; tz = o.position.z; if (!o.visible && ch !== LIFE.player) return 0; }
    const dx = tx - r.position.x, dy = ty - (r.position.y + 1.1), dz = tz - r.position.z, d = Math.hypot(dx, dz);
    if (d > 6 || d < 0.2 || Math.abs(dy) > 3) return 0;
    this.ty = wrap(Math.atan2(dx, dz) - r.rotation.y); this.tp = -Math.atan2(dy, d);
    if (Math.abs(this.ty) > 1.75) return 0;                      // behind: nobody turns their head that far
    if (!ch.lookTarget) care = clamp((6 - d) / 1.5, 0, 1);
    return care;
  }

  apply(dt, speed, clip, moving) {
    const ch = this.ch, r = ch.root, calm = LIFE.still, h = Math.min(dt, 0.1); this.t += h;
    for (const o of this.list) o.q.copy(o.bone.quaternion); this.dirty = true;
    const seated = ch.aid === 'chair' || clip === 'Sit' || clip === 'Drive', idle = clip === 'Idle' && moving < 0.2;
    // how fast the body is turning and speeding up
    if (this.yaw === null || dt > 0.5) { this.yaw = r.rotation.y; this.lastS = speed; }
    const turn = clamp(wrap(r.rotation.y - this.yaw) / Math.max(dt, 1e-3), -5, 5); this.yaw = r.rotation.y;
    const acc = clamp((speed - this.lastS) / Math.max(dt, 1e-3), -12, 12); this.lastS = speed;
    this.effort += ((speed > 3 ? 1 : 0) - this.effort) * ease(speed > 3 ? 0.25 : 0.12, h);

    // weight: lean into the turn, forward when starting, back when stopping
    const L = calm ? 0 : this.lean.step(clamp(-turn * Math.max(speed, 0.4) * 0.028, -0.17, 0.17), h), P = calm ? 0 : this.pitch.step(clamp(acc * 0.022, -0.13, 0.15) + Math.min(speed, 5) * 0.012, h);
    if (!seated) this.add('pelvis', P * 0.35, 0, L * 0.55);
    this.add('spine_01', P * 0.45, turn * 0.018, L * (seated ? 0.3 : 0.45));

    // breathing: slow at rest, quicker after a run
    const br = Math.sin(this.t * (1.55 + this.effort * 3) + this.seed), amp = 0.012 + this.effort * 0.022;
    this.add('spine_02', -br * amp, 0, 0); this.add('clavicle_l', 0, 0, br * amp * 1.3); this.add('clavicle_r', 0, 0, -br * amp * 1.3);

    // idle habits
    let gy = 0, gp = 0;
    if (idle && !calm) {
      if (!this.habit && (this.next -= h) < 0) { const k = Math.random(); this.habit = k < 0.4 ? 'look' : k < 0.7 ? 'shift' : k < 0.85 ? 'stretch' : ch !== LIFE.player && !ch.aid ? 'phone' : 'look'; this.ht = 0; this.dur = this.habit === 'phone' ? rnd(4, 7) : this.habit === 'stretch' ? 2.6 : rnd(2.5, 4); this.side = Math.random() < 0.5 ? -1 : 1; if (this.habit === 'phone') ch.fidget('PhoneUse'); }
    }
    if (this.habit) {
      this.ht += h; const u = clamp(this.ht / this.dur, 0, 1), s = Math.sin(u * Math.PI);
      if (this.habit === 'look') { gy = this.side * 0.65 * Math.sin(u * Math.PI * 2) ; gp = -0.06 * s; }
      else if (this.habit === 'shift') this.shiftTo = this.side * 0.05;
      else if (this.habit === 'stretch') { this.add('spine_01', -0.07 * s, 0, 0); this.add('spine_02', -0.13 * s, 0, this.side * 0.05 * s); this.add('clavicle_l', 0, 0, 0.16 * s); this.add('clavicle_r', 0, 0, -0.16 * s); gp = -0.16 * s; }
      if (u >= 1 || moving > 0.2 || calm) { if (this.habit === 'phone') ch.fidget(null); this.habit = null; this.next = rnd(5, 13); }
    }
    this.shift += ((idle && !calm ? this.shiftTo || 0 : 0) - this.shift) * ease(2.2, h);
    if (!seated && Math.abs(this.shift) > 1e-3) { this.add('spine_01', 0, 0, this.shift); this.add('spine_02', 0, 0, -this.shift * 1.3); }

    // attention: people nearby get a look; a passer-by glances and then goes back to what they were doing
    let care = this.habit === 'phone' ? 0 : this.target();
    if (care > 0) { this.bored += h; if (!ch.lookTarget && moving > 0.3 && this.bored > 2.6) care = 0; } else this.bored = Math.max(0, this.bored - h * 0.4);
    if (ch === LIFE.player && moving > 0.3) care *= 0.3;
    this.notice += (care - this.notice) * ease(care > this.notice ? 5 : 2.5, h);
    const wy = care > 0 ? clamp(this.ty, -1.05, 1.05) : 0, wp = care > 0 ? clamp(this.tp, -0.4, 0.4) : 0, n = this.notice;
    const toY = wy * n + gy * (1 - n) + (calm ? 0 : clamp(turn * 0.09, -0.35, 0.35)), toP = wp * n + gp * (1 - n) - P * 0.5;
    // eyes first, then the head follows
    this.ex += (clamp((toY - this.hy) * 1.7 + toY * 0.35, -1, 1) - this.ex) * ease(16, h); this.ey += (clamp((toP - this.hp) * 2 + toP * 0.5, -1, 1) - this.ey) * ease(16, h);
    const hk = ease(calm ? 3 : 6.5, h); this.hy += (toY - this.hy) * hk; this.hp += (toP - this.hp) * hk;
    this.add('spine_02', 0, this.hy * 0.14, 0); this.add('neck_01', this.hp * 0.35, this.hy * 0.3, 0); this.add('head', this.hp * 0.6, this.hy * 0.5, -L * 0.7 - this.hy * 0.05);

    // tail and ears trail behind the body
    if (!calm) {
      const wag = (ch.expr.name === 'Happy' || ch.expr.name === 'Excited') ? Math.sin(this.t * 11) * 0.2 : Math.sin(this.t * 1.7 + this.seed) * 0.06, y = this.tailY.step(clamp(-turn * 0.11, -0.5, 0.5) + wag, h), x = this.tailX.step(clamp(acc * 0.03, -0.25, 0.25) + br * 0.02, h);
      this.add('tail_01', x * 0.5, 0, y * 0.35); this.add('tail_02', x * 0.6, 0, y * 0.45); this.add('tail_03', x * 0.7, 0, y * 0.55); this.add('tail_04', x * 0.7, 0, y * 0.6);
      if ((this.flick -= h) < -rnd(3, 9)) { this.flick = 0.16; this.fside = Math.random() < 0.5; }
      const e = this.ear.step(clamp(acc * 0.02 + Math.abs(turn) * 0.02, -0.2, 0.2), h), f = this.flick > 0 ? Math.sin(this.flick / 0.16 * Math.PI) * 0.22 : 0;
      this.add('ear_01_l', -e - (this.fside ? f : 0), 0, 0); this.add('ear_01_r', -e - (this.fside ? 0 : f), 0, 0); this.add('ear_02_l', -e * 0.8, 0, 0); this.add('ear_02_r', -e * 0.8, 0, 0);
    }
  }
}

// ---------------------------------------------------------------------------------------------------------------- fur and cloth
/** 1 on high and ultra, 0 on the rest (set by the character loop) */
export const SHEEN = { value: 0 };
/** soft fuzz on fur and a light sheen on cloth when seen at a slant; only close to the camera, only on high and ultra */
export function softMaterial(m) {
  const fur = /Fur_/.test(m.name || ''), cloth = /Clothing/.test(m.name || '') && !/Gold/.test(m.name);
  if (!(fur || cloth) || m.userData.chSoft) return; m.userData.chSoft = true;
  const prev = m.onBeforeCompile, pk = m.customProgramCacheKey.bind(m);
  m.onBeforeCompile = (sh, r) => {
    prev(sh, r); sh.uniforms.chSheen = SHEEN;
    sh.fragmentShader = 'uniform float chSheen;\n' + sh.fragmentShader
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        float chNear = chSheen * (1.0 - smoothstep(2.5, 6.0, vViewPosition.z));
        if (chNear > 0.01) { vec2 cp = ${fur ? 'vec2(atan(lkO.z, lkO.x) * 46.0, lkO.y * 34.0)' : 'lkO.xy * 210.0 + lkO.z * 90.0'};
          normal = normalize(normal + (vec3(lk_n(cp), lk_n(cp + 31.7), 0.5) - 0.5) * ${fur ? '0.34' : '0.16'} * chNear); }`)
      .replace('#include <opaque_fragment>', `if (chNear > 0.01) { float cr = 1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0);
          outgoingLight += (diffuseColor.rgb * 0.75 + 0.05) * lkRim * cr * cr * cr * ${fur ? '0.42' : '0.26'} * chNear; }
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => pk() + (fur ? '|chF' : '|chC'); m.needsUpdate = true;
}

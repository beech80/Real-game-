import { screenOpen, controlPrefs } from './keyboard.js';
// REAL — input (touch joystick + camera drag, keyboard/mouse), third-person camera, player controller.
import * as THREE from 'three';
import { P2W } from './world.js';

export class Input {
  constructor(el) {
    this.el = el;
    this.move = new THREE.Vector2();   // x right, y forward
    this.look = new THREE.Vector2();   // accumulated drag delta
    this.keys = new Set();
    this.sprint = false;
    this.enabled = true;
    this.joy = { id: null, ox: 0, oy: 0, x: 0, y: 0 };
    this.cam = { id: null, x: 0, y: 0 };
    this.zoom = 0; this.pad = { on: false, x: 0, y: 0 };
    const base = document.getElementById('joy-base'), knob = document.getElementById('joy-knob');
    this.base = base; this.knob = knob;
    el.addEventListener('pointerdown', (e) => this._down(e));
    addEventListener('pointermove', (e) => this._moveP(e));
    addEventListener('pointerup', (e) => this._up(e));
    addEventListener('pointercancel', (e) => this._up(e));
    el.addEventListener('wheel', (e) => { this.zoom += Math.sign(e.deltaY); e.preventDefault(); }, { passive: false });
    addEventListener('keydown', (e) => { if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return; if (screenOpen()) { this.keys.clear(); return; }   // menus get the keyboard first
      this.keys.add(e.code); if (e.code === 'KeyE' || e.code === 'Space') { e.preventDefault(); if (e.code === 'Space' && this.canInteract && !this.canInteract()) { if (!e.repeat && this.onJump) this.onJump(); } else this.onInteract && this.onInteract(); } if (e.code === 'KeyR' && !e.repeat && !e.ctrlKey && !e.metaKey) this.onRide && this.onRide(); if (e.code === 'KeyP' || e.code === 'Tab') { e.preventDefault(); this.onPhone && this.onPhone(); } });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    // leaving the game (a call, another app) can swallow the finger lifting: let go of everything, so nobody walks on by themselves
    const letGo = () => { this.keys.clear(); if (this.joy.id !== null) this._up({ pointerId: this.joy.id }); this.cam = { id: null }; };
    addEventListener('blur', letGo); document.addEventListener('visibilitychange', () => { if (document.hidden) letGo(); });
    setInterval(() => this._padButtons(), 33);
  }
  _down(e) {
    if (!this.enabled) return;
    const r = this.el.getBoundingClientRect();
    const left = (e.clientX - r.left) < r.width * 0.45;   // relative to the game view, robust to any page zoom/embedding
    if (left && this.joy.id === null && e.pointerType !== 'mouse') {
      this.joy = { id: e.pointerId, ox: e.clientX, oy: e.clientY, x: 0, y: 0 };
      this.base.style.left = (e.clientX - r.left) + 'px'; this.base.style.top = (e.clientY - r.top) + 'px'; this.base.classList.add('on');
    } else if (this.cam.id === null) {
      this.cam = { id: e.pointerId, x: e.clientX, y: e.clientY };
    }
  }
  _moveP(e) {
    if (e.pointerId === this.joy.id) {
      let dx = e.clientX - this.joy.ox, dy = e.clientY - this.joy.oy;
      const R = 56, d = Math.hypot(dx, dy);
      if (d > R) { dx *= R / d; dy *= R / d; }
      this.joy.x = dx / R; this.joy.y = -dy / R;
      this.knob.style.transform = `translate(${dx}px, ${dy}px)`;
    } else if (e.pointerId === this.cam.id) {
      const k = e.pointerType === 'mouse' ? 1 : Math.max(0.6, Math.min(1.25, 430 / Math.min(innerWidth, innerHeight)));   // a swipe across a tablet turns you as far as the same swipe across a phone
      this.look.x += (e.clientX - this.cam.x) * k; this.look.y += (e.clientY - this.cam.y) * k;
      this.cam.x = e.clientX; this.cam.y = e.clientY;
    }
  }
  _up(e) {
    if (e.pointerId === this.joy.id) { this.joy = { id: null, x: 0, y: 0 }; this.knob.style.transform = ''; this.base.classList.remove('on'); this.base.style.left = ''; this.base.style.top = ''; }
    if (e.pointerId === this.cam.id) this.cam = { id: null };
  }
  /** game controller (Xbox / PlayStation / Switch layouts): left stick moves, right stick looks, A talks or uses, B or a trigger runs, Start opens the phone */
  _pad() {
    const P = this.pad; P.on = false;
    let g = null; try { for (const x of navigator.getGamepads ? navigator.getGamepads() : []) if (x && x.connected && x.axes.length >= 2) { g = x; break; } } catch (e) {}
    if (!g || !this.enabled) { P.x = P.y = 0; P.sprint = false; return; }
    const now = performance.now(), dt = Math.min(0.05, (now - (P.t || now)) / 1000); P.t = now;
    const dead = (v) => (Math.abs(v) < 0.18 ? 0 : (v - Math.sign(v) * 0.18) / 0.82), b = (i) => !!(g.buttons[i] && g.buttons[i].pressed);
    P.on = true; P.x = dead(g.axes[0]); P.y = -dead(g.axes[1]);
    if (b(12)) P.y = 1; if (b(13)) P.y = -1; if (b(14)) P.x = -1; if (b(15)) P.x = 1;   // d-pad
    if (g.axes.length >= 4) { const lx = dead(g.axes[2]), ly = dead(g.axes[3]); this.look.x += lx * Math.abs(lx) * 420 * dt; this.look.y += ly * Math.abs(ly) * 300 * dt; }
    P.sprint = b(1) || b(7) || b(10);
  }
  /** A (talk / use) and Start (phone), read on their own timer so a slow frame never swallows a press */
  _padButtons() {
    const P = this.pad; let g = null; try { for (const x of navigator.getGamepads ? navigator.getGamepads() : []) if (x && x.connected) { g = x; break; } } catch (e) {}
    if (!g) return;
    const b = (i) => !!(g.buttons[i] && g.buttons[i].pressed), a = b(0), st = b(9) || b(3), jp = b(2), rd = b(8) || b(11);
    if (this.enabled && a && !P.a && !screenOpen()) this.onInteract && this.onInteract();
    if (this.enabled && st && !P.st && !screenOpen()) this.onPhone && this.onPhone();
    if (this.enabled && !screenOpen()) { if (jp && !P.jp && this.onJump) this.onJump(); if (rd && !P.rd && this.onRide) this.onRide(); }   // X / □ jumps, View / Select (or a right-stick click) rides
    P.a = a; P.st = st; P.jp = jp; P.rd = rd;
  }
  read() {
    const k = this.keys;
    let x = (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0);
    let y = (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0) - (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0);
    if (this.joy.id !== null) {   // thumb stick: a small dead zone so a resting thumb does not drift, then a smooth ramp to full speed
      const m = Math.hypot(this.joy.x, this.joy.y), dz = 0.14, k = m <= dz ? 0 : Math.min(1, (m - dz) / (0.94 - dz)) / m;
      x = this.joy.x * k; y = this.joy.y * k;
    }
    this._pad();
    if (this.pad.on) { if (Math.hypot(this.pad.x, this.pad.y) > Math.hypot(x, y)) { x = this.pad.x; y = this.pad.y; } }
    this.move.set(x, y);
    if (this.move.length() > 1) this.move.normalize();
    this.sprint = k.has('ShiftLeft') || k.has('ShiftRight') || (this.joy.id !== null && Math.hypot(this.joy.x, this.joy.y) > 0.7 && this.sprintLatch) || (this.pad.on && this.pad.sprint);
    if (!this.enabled) this.move.set(0, 0);
    return this.move;
  }
}

export class FollowCamera {
  constructor(camera) {
    this.cam = camera;
    this.yaw = 0;              // camera south of the player, looking north (+plan y)
    this.pitch = 0.32;
    this.dist = 5.2;
    this.target = new THREE.Vector3();
    this.cur = new THREE.Vector3();
    this.mode = 'follow';
    this.minDist = 2.2; this.maxDist = 9;
  }
  prefs(now) { return this._cp && now - this._cpT < 2000 ? this._cp : (this._cpT = now, this._cp = controlPrefs()); }   // camera speed and invert (Settings)
  update(dt, focus, input, indoor) {
    if (this.mode !== 'follow') return;
    const now = performance.now();
    if (input) {
      if (input.look.x || input.look.y || input.zoom) this.lastLook = now;
      const cp = this._cp && performance.now() - this._cpT < 2000 ? this._cp : (this._cpT = performance.now(), this._cp = controlPrefs());   // camera speed and invert (Settings)
      this.yaw -= input.look.x * 0.006 * cp.sens; this.pitch = THREE.MathUtils.clamp(this.pitch + input.look.y * 0.004 * cp.sens * (cp.invert ? -1 : 1), this.first ? -0.9 : 0.05, 1.1);
      input.look.set(0, 0);
      if (input.zoom) { this.dist = THREE.MathUtils.clamp(this.dist + input.zoom * 0.5, this.minDist, this.maxDist); input.zoom = 0; }
    }
    // walking: ease back behind the player unless they've just turned the camera themselves
    if (this.follow != null && now - (this.lastLook || 0) > 1500) {
      const dy = Math.atan2(Math.sin(-this.follow - this.yaw), Math.cos(-this.follow - this.yaw));
      if (Math.abs(dy) < 2.3) this.yaw += dy * Math.min(1, dt * 1.4);
    }
    const portrait = this.cam.aspect < 1;   // tall phone screens: step back a little outdoors so you see around you
    const d = indoor ? Math.min(this.dist, typeof indoor === 'number' ? indoor : 3.6) : this.dist * (portrait ? 1.12 : 1);
    // glide the look-at point instead of snapping to every footstep: steady, smooth camera on slow phones too
    const goal = focus.clone().add(new THREE.Vector3(0, 1.15, 0));
    if (!this.tSm || this.snap || this.tSm.distanceTo(goal) > 6) this.tSm = goal.clone(); else this.tSm.lerp(goal, 1 - Math.exp(-dt * 14));
    this.target.copy(this.tSm);
    if (this.first) {   // first person: the camera is the player's eyes
      if (!this.wasFirst) { this.wasFirst = true; this.pitch = Math.min(this.pitch, 0.08); }
      const p = this.pitch, fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw);
      this.cur.set(this.tSm.x + fx * 0.12, this.tSm.y + (this.eye || 0.3), this.tSm.z + fz * 0.12); this.snap = false;
      this.cam.position.copy(this.cur);
      this.target.set(this.cur.x + fx * Math.cos(p), this.cur.y - Math.sin(p), this.cur.z + fz * Math.cos(p));
      this.cam.lookAt(this.target); this.pitchNow = p;
      return;
    }
    if (this.wasFirst) { this.wasFirst = false; this.pitch = Math.max(this.pitch, 0.25); this.snap = true; }
    // some spaces need a higher view (over shelves): ease toward it without overwriting the player's own tilt
    this.pitchNow = this.pitchNow == null ? this.pitch : this.pitchNow + (Math.max(this.pitch, this.minPitch || 0) - this.pitchNow) * Math.min(1, dt * 6);
    const pitch = this.pitchNow;
    // the view glides to where you turned it (a very short ease), so small thumb movements do not jitter the picture
    if (this.yawNow == null || this.snap || Math.abs(this.yaw - this.yawNow) > 1.2) this.yawNow = this.yaw; else this.yawNow += (this.yaw - this.yawNow) * (1 - Math.exp(-dt * 28));
    const yw = this.yawNow;
    const off = new THREE.Vector3(Math.sin(yw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yw) * Math.cos(pitch)).multiplyScalar(d);
    const want = this.target.clone().add(off);
    if (this.clamp) this.clamp(want, this.target);
    const reach = want.distanceTo(this.target);
    if (reach < 1.3) {   // tight spot (wall right behind): look down over the shoulder instead of into the back of the head
      const hz = new THREE.Vector3(off.x, 0, off.z).normalize(); let best = reach + 0.1;
      const cands = [this.target.clone().addScaledVector(hz, 0.6).add(new THREE.Vector3(0, 1.5, 0)), this.target.clone().add(new THREE.Vector3(hz.x * 0.25, 1.9, hz.z * 0.25))];
      for (const a of [0.9, -0.9]) { const y = this.yaw + a; cands.push(this.target.clone().add(new THREE.Vector3(Math.sin(y) * Math.cos(pitch), Math.sin(pitch), Math.cos(y) * Math.cos(pitch)).multiplyScalar(d))); }
      for (const alt of cands) { if (this.clamp) this.clamp(alt, this.target); const r = alt.distanceTo(this.target); if (r > best + 0.15) { best = r; want.copy(alt); } }
    }
    // pull in fast when something blocks the view, glide back out gently
    const pullIn = want.distanceTo(this.target) < this.cur.distanceTo(this.target) - 0.05;
    if (this.snap) { this.cur.copy(want); this.snap = false; } else this.cur.lerp(want, 1 - Math.exp(-dt * (pullIn ? 22 : 7)));
    if (this.cur.distanceTo(want) > 12) this.cur.copy(want);
    this.cam.position.copy(this.cur);
    this.cam.lookAt(this.target);
  }
  // camera-relative movement basis
  basis() {
    const f = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    const r = new THREE.Vector3(-f.z, 0, f.x);
    return { f, r };
  }
}

// how walking feels: seconds-like rates (higher = snappier). Starting has a little weight, stopping is quick, turning back is quickest.
const FEEL = { go: 8, stop: 13, turn: 15, rideGo: 2.4, rideStop: 4.2, rideTop: 6.6, rideFast: 8, grav: 13, jump: 3.3, coyote: 0.12, buffer: 0.16 };
const _f = new THREE.Vector3(), _r = new THREE.Vector3(), _probe = { x: 0, y: 0 };
const keepIn = (p, b) => { if (typeof b === 'function') b(p); else if (b) { p.x = THREE.MathUtils.clamp(p.x, b[0], b[2]); p.y = THREE.MathUtils.clamp(p.y, b[1], b[3]); } };
export class Player {
  constructor(character) {
    this.ch = character;
    this.pos = { x: 22, y: -6.0 };      // plan coords
    this.h = 0.13;
    this.heading = 0;
    this.vel = new THREE.Vector2(); this.want = new THREE.Vector2();
    this.radius = 0.3;
    this.speedMul = 1;
    this.air = 0; this.vz = 0; this.offT = 9; this.jumpT = 9; this.lift = 0; this.ride = null; this.turn = 0;   // jumping: height above the ground, time since leaving it, time since the button
  }
  /** ask for a jump; it still counts if you press a moment early (before landing) or late (just after a curb) */
  jump() { if (this.ch.aid || this.ride) return; this.jumpT = 0; }
  _hop(dt) {
    this.jumpT += dt; this.offT = this.air > 0 ? this.offT + dt : 0;
    if (this.jumpT < FEEL.buffer && this.vz <= 0 && this.offT < FEEL.coyote) {
      this.jumpT = 9; this.offT = 9; this.vz = FEEL.jump; this.jumped = true; this.up = true;
      if (!this.ch.lock) { this.ch.play('Jump', 0.06, 1.9); this.ch.lock = true; this.jumpClip = true; }
    }
    if (this.air > 0 || this.vz > 0) {
      this.vz -= FEEL.grav * dt; this.air += this.vz * dt;
      if (this.air <= 0) { this.air = 0; this.vz = 0; if (this.up) { this.up = false; this.offT = 0; if (this.onLand) this.onLand(); } if (this.jumpClip) { this.jumpClip = false; this.ch.lock = false; } }
    }
  }
  /** while a menu or a talk is open: stand still, and finish a jump instead of hanging in the air */
  rest(dt) { this.vel.set(0, 0); this.jumpT = 9; if (this.air > 0 || this.vz > 0) { this._hop(dt); this.apply(); } this.ch.locomote(0, dt); }
  update(dt, input, cam, collision, groundFn, bounds) {
    const m = input.read(), sy = Math.sin(cam.yaw), cy = Math.cos(cam.yaw);
    _f.set(-sy, 0, -cy); _r.set(cy, 0, -sy);
    let dx = _f.x * m.y + _r.x * m.x, dy = -(_f.z * m.y + _r.z * m.x);   // plan space
    if (input.autoDir && dx * dx + dy * dy < 0.02) { const L = Math.hypot(input.autoDir.x, input.autoDir.y) || 1; dx = input.autoDir.x / L * 0.92; dy = input.autoDir.y / L * 0.92; }   // 🧭 walking to the goal by itself
    const len = Math.hypot(dx, dy), mag = Math.min(1, len), ride = !!this.ride;
    const top = ride ? (input.sprint ? FEEL.rideFast : FEEL.rideTop * mag) * Math.min(1.5, this.speedMul) : (input.sprint ? 5.4 : 0.6 + 2.7 * mag * mag * (3 - 2 * mag)) * this.speedMul;   // a gentle push walks, a full push jogs: one smooth ramp, no sudden jump
    const want = this.want; if (mag < 0.05) want.set(0, 0); else want.set(dx / len * top, dy / len * top);
    const v = this.vel, back = v.x * want.x + v.y * want.y < 0;
    const rate = ride ? (mag < 0.05 || back ? FEEL.rideStop : FEEL.rideGo) : mag < 0.05 ? FEEL.stop : back ? FEEL.turn : FEEL.go;
    v.lerp(want, 1 - Math.exp(-dt * (this.air > 0 ? rate * 0.45 : rate)));   // less control in the air
    if (mag < 0.05 && v.lengthSq() < 0.0004) v.set(0, 0);
    const p = this.next || (this.next = { x: 0, y: 0 }), ax = this.pos.x + v.x * dt, ay = this.pos.y + v.y * dt; p.x = ax; p.y = ay;
    collision.resolve(p, this.radius);
    keepIn(p, bounds);
    // walls: drop only the part of the speed that points into the wall, so you glide along it instead of sticking
    const nx = p.x - ax, ny = p.y - ay, nl = Math.hypot(nx, ny);
    if (nl > 1e-5 && nl < 0.5) {
      const ux = nx / nl, uy = ny / nl, into = v.x * ux + v.y * uy; if (into < 0) { v.x -= ux * into; v.y -= uy * into; }
      const wl = want.length();
      if (wl > 0.5 && v.lengthSq() < wl * wl * 0.09) {   // nearly head on: if there is a way round close by (a pole, a corner), step to that side
        const s0 = (want.x * -uy + want.y * ux) >= 0 ? 1 : -1;
        for (const s of [s0, -s0]) {
          const tx = -uy * s, ty = ux * s, qx = p.x + tx * 0.75 + want.x / wl * 0.35, qy = p.y + ty * 0.75 + want.y / wl * 0.35; _probe.x = qx; _probe.y = qy; collision.resolve(_probe, this.radius); keepIn(_probe, bounds);   // an invisible border is no way round
          if (Math.hypot(_probe.x - qx, _probe.y - qy) < 0.02) { v.x += tx * wl * 0.4 * Math.min(1, dt * 14); v.y += ty * wl * 0.4 * Math.min(1, dt * 14); break; }
        }
      }
    }
    const moved = Math.hypot(p.x - this.pos.x, p.y - this.pos.y) / Math.max(dt, 1e-4);
    this.pos.x = p.x; this.pos.y = p.y;
    const gh = groundFn ? groundFn(p.x, p.y) : 0;
    this.h += (gh - this.h) * Math.min(1, dt * 14);
    this._hop(dt);
    let turned = 0;
    if (v.lengthSq() > 0.05) {
      const targetHeading = Math.atan2(v.x, v.y);   // plan: 0 = facing +y
      let d = targetHeading - this.heading; d = Math.atan2(Math.sin(d), Math.cos(d));
      turned = d * Math.min(1, dt * (ride ? 7 : 12)); this.heading += turned;
    }
    this.turn = turned / Math.max(dt, 1e-4);
    this.ch.locomote(Math.min(moved, v.length()), dt);
    this.apply();
    return moved;
  }
  apply() {
    this.ch.root.position.copy(P2W(this.pos.x, this.pos.y, this.h + this.air + this.lift));
    // model faces -Y (Blender) == +Z three ... plan heading 0 = +y plan = -z three
    this.ch.root.rotation.y = Math.PI - this.heading;
  }
  world() { return P2W(this.pos.x, this.pos.y, this.h); }
}

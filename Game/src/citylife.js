// REAL — a livelier city: traffic on the district avenues (with a signal at the cross street, U-turns at the ends,
// stopping for people), umbrellas when it rains, and people who sit on benches for a while.
import * as THREE from 'three';
import { P2W } from './world.js';
import { carMesh, setCarNight } from './city.js';

const rnd = (a, b) => a + Math.random() * (b - a);
const COLORS = [0xd23b2a, 0x2a5bd2, 0xf1f1f1, 0x1b1b1f, 0xe8b23a, 0x2f8f5a, 0x8a8d96, 0x7b3fb0];

// ------------------------------------------------------------------------------------------ district avenue traffic
// Plan: the avenue runs along y at local x = 0 (road half-width 5), from y0 to y1, with a cross street at crossY.
export class AvenueTraffic {
  constructor(scene, coll, ox, ave, n = 6) {
    this.ox = ox; this.A = ave; this.cars = []; this.t = 0; this.phase = 0; this.timer = rnd(0, 10);
    this.lo = ave.y0 + 3; this.hi = ave.y1 - 5;
    this.group = new THREE.Group(); this.group.name = 'avenue-traffic'; scene.add(this.group);
    for (let i = 0; i < n; i++) {
      const dir = i % 2 ? 1 : -1, m = carMesh(COLORS[(i * 3 + ox) % COLORS.length]);
      this.group.add(m);
      const c = { m, dir, y: this.lo + ((i * 37) % (this.hi - this.lo)), v: 0, vmax: rnd(7, 10), h: dir > 0 ? 0 : Math.PI, x: dir * 2.5,
        col: { t: 'box', x: 0, y: 0, hx: 0.95, hy: 2.1, r: 0, n: 'car', cos: 1, sin: 0 } };
      coll.dynamic.push(c.col); this.cars.push(c);
    }
    this.lights = this._signal(scene);
  }
  _signal(scene) {
    const out = [], A = this.A;
    for (const s of [-1, 1]) {
      const g = new THREE.Group(), dark = new THREE.MeshStandardMaterial({ color: 0x1c1d22, metalness: 0.6, roughness: 0.4 });
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 4.2, 8), dark); pole.position.y = 2.1; g.add(pole);
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.95, 0.3), new THREE.MeshStandardMaterial({ color: 0x15161a })); box.position.y = 3.9; g.add(box);
      const mats = {};
      [['r', 0xff2a1a, 4.2], ['y', 0xffb21a, 3.9], ['g', 0x2aff7a, 3.6]].forEach(([k, c, y]) => { const m = new THREE.MeshStandardMaterial({ color: 0x111111, emissive: c, emissiveIntensity: 0 }); const l = new THREE.Mesh(new THREE.CircleGeometry(0.1, 16), m); l.position.set(0, y, 0.16); g.add(l); mats[k] = m; });
      // each light faces the cars coming toward it: north-bound cars (east lane) see the one on the south-east corner
      g.position.copy(P2W(this.ox + s * (A.half + 0.4), A.crossY - s * (A.walk - 1), 0.15)); g.rotation.y = s > 0 ? Math.PI : 0;
      scene.add(g); this.group.add(g); out.push(mats);
    }
    return out;
  }
  green() { return this.phase === 0; }
  setVisible(on) { this.group.visible = on; for (const c of this.cars) c.col.x = on ? c.col.x : 1e6; }
  update(dt, player, lamp = 0) {
    this.t += dt; this.timer += dt;
    const durs = [12, 3, 9];   // green for the avenue, yellow, red (the cross street's turn)
    if (this.timer > durs[this.phase]) { this.timer = 0; this.phase = (this.phase + 1) % 3; }
    for (const m of this.lights) { m.g.emissiveIntensity = this.phase === 0 ? 3 : 0; m.y.emissiveIntensity = this.phase === 1 ? 3 : 0; m.r.emissiveIntensity = this.phase === 2 ? 3 : 0; }
    const A = this.A;
    for (const c of this.cars) {
      let target = c.vmax;
      if (c.uturn) {   // swing across to the other lane at the end of the avenue
        c.uturn += dt; const k = Math.min(1, c.uturn / 2.2);
        c.x = c.ux * (1 - 2 * k); c.h = c.uh0 + Math.PI * k; c.y += Math.sin(k * Math.PI) * c.dir * dt * 3;
        if (k >= 1) { c.uturn = 0; c.dir = -c.dir; c.x = c.dir * 2.5; c.h = c.dir > 0 ? 0 : Math.PI; c.v = 2; }
      } else {
        const toStop = (A.crossY - c.dir * (A.walk + 1)) - c.y;   // the stop line before the crossing, ahead of us
        if (!this.green() && toStop * c.dir > 0 && toStop * c.dir < 22) target = Math.min(target, Math.max(0, (Math.abs(toStop) - 0.5) * 0.9));
        for (const o of this.cars) if (o !== c && o.dir === c.dir && !o.uturn) { const gap = (o.y - c.y) * c.dir; if (gap > 0 && gap < 20) target = Math.min(target, Math.max(0, (gap - 6.6) * 1.2)); }
        const lx = player.x - this.ox, pg = (player.y - c.y) * c.dir;
        if (Math.abs(lx - c.x) < 1.9 && pg > 0 && pg < 13) target = Math.min(target, Math.max(0, (pg - 3.7) * 1.0));
        const end = c.dir > 0 ? this.hi - c.y : c.y - this.lo;
        if (end < 12) target = Math.min(target, Math.max(2, end * 0.6));
        c.v += THREE.MathUtils.clamp(target - c.v, -14 * dt, 4 * dt);
        c.y += c.v * c.dir * dt;
        if (end <= 0.5) { c.uturn = 0.001; c.ux = c.x; c.uh0 = c.h; }
      }
      c.m.position.copy(P2W(this.ox + c.x, c.y, 0)); c.m.rotation.y = Math.PI - c.h;
      c.m.userData.tail.emissiveIntensity = target < c.v - 0.5 || c.v < 0.3 ? 4 : 1.2;
      const blinkOn = c.uturn && Math.floor(this.t * 2.6) % 2 === 0; c.m.userData.blink[c.dir > 0 ? 0 : 1].emissiveIntensity = blinkOn ? 3 : 0;
      setCarNight(c.m, lamp);
      const side = Math.abs(Math.sin(c.h)) > 0.7;
      Object.assign(c.col, { x: this.ox + c.x, y: c.y, hx: side ? 2.1 : 0.95, hy: side ? 0.95 : 2.1 });
    }
  }
}

// ------------------------------------------------------------------------------------------ umbrellas
const umbrellaColors = [0xd23b2a, 0x2a5bd2, 0xe8b23a, 0x2f8f5a, 0x7b3fb0, 0x1b1b1f];
function umbrella(color) {
  const g = new THREE.Group();
  const canopy = new THREE.Mesh(new THREE.ConeGeometry(0.62, 0.3, 8, 1, true), new THREE.MeshStandardMaterial({ color, roughness: 0.5, side: THREE.DoubleSide }));
  canopy.position.y = 0.15; g.add(canopy);
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.75, 6), new THREE.MeshStandardMaterial({ color: 0x222222 })); stick.position.y = -0.22; g.add(stick);
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}
/** give each walker an umbrella that opens over their head on rainy days */
export function rainGear(peds, raining) {
  for (const p of peds) {
    if (!p || !p.ch) continue;
    if (!p.umb) {
      const box = new THREE.Box3().setFromObject(p.ch.root), top = (box.max.y - p.ch.root.position.y) || 1.4;
      p.umb = umbrella(umbrellaColors[Math.floor(Math.random() * umbrellaColors.length)]);
      p.umb.position.set(0.12, Math.min(2.2, top + 0.25), 0.05); p.umb.rotation.z = -0.12; p.ch.root.add(p.umb);
    }
    p.umb.visible = raining;
    if (raining) p.speed = Math.max(p.speed, 1.35);   // people hurry a little in the rain
  }
}

// ------------------------------------------------------------------------------------------ resting on benches
/** now and then a walker who passes a bench sits down on it for a while, then gets up and walks on */
export function benchRest(peds, benches, dt, raining) {
  if (!benches || !benches.length) return;
  for (const p of peds) {
    if (!p || !p.ch) continue;
    if (p.resting) {
      p.resting -= dt; p.pause = 1;
      if (p.resting <= 0 || raining) { p.resting = 0; p.pause = 0.3; p.ch.lock = false; p.ch.play('Idle', 0.3); const b = p.restAt; b.taken = false; p.pos = { ...p.restFrom }; }
      else { const b = p.restAt; p.ch.root.position.copy(P2W(b.x, b.y, b.z)); p.ch.root.rotation.y = b.rot; p.collider.x = b.x; p.collider.y = b.y; }
      continue;
    }
    if (raining || (p.restCool = (p.restCool || rnd(6, 30)) - dt) > 0) continue;
    p.restCool = rnd(25, 60);
    const b = benches.find((q) => !q.taken && Math.hypot(q.x - p.pos.x, q.y - p.pos.y) < 2.6);
    if (!b) continue;
    b.taken = true; p.restAt = b; p.restFrom = { ...p.pos }; p.resting = rnd(8, 18);
    p.ch.lock = true; p.ch.play('Sit', 0.4);
  }
}

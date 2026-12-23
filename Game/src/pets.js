// REAL — pets that follow you, and the floating plush companion.
import * as THREE from 'three';
import { P2W } from './world.js';
import { Kit, reduced } from './arenafx.js';

const tint = (c, k, to = 0xffffff) => new THREE.Color(c).lerp(new THREE.Color(to), k).getHex();
const HIP = 0.24;

/** A pet with real joints: body, neck, two-part ears, four legs that swing from the hip, and a tail. About ten draw calls. */
export function makePet(type, color) {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const fur = color, light = tint(color, 0.55), deep = tint(color, 0.35, 0x20140c), ink = 0x17171b, pink = 0xf0a0b0;
  const kit = new Kit(), S = (r, w = 14, h = 10) => new THREE.SphereGeometry(r, w, h);
  const joint = (parent, x, y, z) => { const j = new THREE.Group(); j.position.set(x, y, z); j.add(kit.mesh()); parent.add(j); return j; };
  // body: chest, waist and hips, a light belly and a saddle patch; a collar with a gold tag
  kit.add(S(0.175), fur, 0, 0.325, 0.13, { s: [0.95, 1, 1.05] }).add(S(0.15), fur, 0, 0.32, -0.02, { s: [0.92, 0.92, 1.35] }).add(S(0.165), fur, 0, 0.32, -0.16, { s: [0.95, 0.98, 1] });
  kit.add(S(0.14), light, 0, 0.265, 0.06, { s: [0.85, 0.75, 1.7] }).add(S(0.12), light, 0, 0.35, 0.2, { s: [0.8, 0.95, 0.8] });
  if (type !== 'bunny') kit.add(S(0.15), deep, 0, 0.375, -0.09, { s: [0.88, 0.72, 1.35] });
  if (type === 'kitten') for (let i = 0; i < 4; i++) kit.add(new THREE.TorusGeometry(0.155, 0.012, 5, 14, Math.PI), deep, 0, 0.325, 0.06 - i * 0.09);
  kit.add(new THREE.TorusGeometry(0.105, 0.02, 7, 18), 0xd23b2a, 0, 0.42, 0.2, { rx: 1.05 }).add(new THREE.CylinderGeometry(0.03, 0.03, 0.012, 12), 0xe8b23a, 0, 0.335, 0.31, { rx: 1.3 });
  body.add(kit.mesh());
  // head: cheeks, muzzle, nose, big glossy eyes and brows
  const puppy = type === 'puppy', bun = type === 'bunny';
  kit.add(S(0.155, 18, 14), fur, 0, 0.03, 0.02, { s: [1.04, 0.98, 0.98] });
  for (const s of [-1, 1]) {
    kit.add(S(0.065), light, s * 0.045, -0.035, 0.125, { s: [1, 0.85, puppy ? 1.35 : 0.9] });
    kit.add(S(0.04), 0xffffff, s * 0.068, 0.05, 0.133, { s: [0.95, 1.15, 0.55] }).add(S(0.031), type === 'kitten' ? 0x4d8f3a : 0x4a2c16, s * 0.066, 0.05, 0.146, { s: [0.95, 1.15, 0.55] }).add(S(0.02), ink, s * 0.065, 0.05, 0.158, { s: [0.9, 1.2, 0.5] }).add(S(0.0085, 6, 5), 0xffffff, s * 0.065 + 0.01, 0.066, 0.168);
    kit.add(S(0.02, 8, 6), deep, s * 0.072, 0.112, 0.118, { s: [1.5, 0.45, 0.6], rz: s * 0.2 });
    if (type === 'kitten') for (let k = -1; k < 2; k++) kit.box(0.13, 0.004, 0.004, 0xf5f5f5, s * 0.13, -0.03 + k * 0.022, 0.14, { rz: s * k * 0.18, ry: s * 0.3 });
  }
  if (puppy) kit.add(S(0.09), light, 0, 0.09, 0.075, { s: [0.32, 0.9, 0.95] });
  kit.add(S(0.028, 10, 8), puppy ? ink : pink, 0, -0.002, puppy ? 0.21 : 0.183, { s: [1.2, 0.85, 0.8] }).add(S(0.03, 8, 6), 0xe06a7a, 0, -0.085, puppy ? 0.17 : 0.14, { s: [0.9, 0.35, 1] });
  if (bun) kit.box(0.034, 0.03, 0.01, 0xffffff, 0, -0.07, 0.178);
  const head = joint(body, 0, 0.5, 0.25), ears = [];
  for (const s of [-1, 1]) {
    if (puppy) { kit.add(S(0.065), deep, s * 0.02, -0.075, 0, { s: [0.5, 1.45, 0.95] }); ears.push(joint(head, s * 0.14, 0.09, 0)); }
    else if (bun) { kit.add(new THREE.CapsuleGeometry(0.042, 0.2, 4, 10), fur, 0, 0.13, 0, { s: [1, 1, 0.6] }).add(new THREE.CapsuleGeometry(0.022, 0.16, 4, 8), pink, 0, 0.13, 0.018, { s: [1, 1, 0.5] }); ears.push(joint(head, s * 0.065, 0.14, -0.02)); }
    else { kit.add(new THREE.ConeGeometry(0.068, 0.14, 5), fur, 0, 0.06, 0, { s: [1, 1, 0.6] }).add(new THREE.ConeGeometry(0.042, 0.1, 5), pink, 0, 0.05, 0.022, { s: [1, 1, 0.5] }); ears.push(joint(head, s * 0.095, 0.13, 0)); }
    ears[ears.length - 1].userData.side = s; ears[ears.length - 1].rotation.z = -s * (puppy ? -0.35 : bun ? 0.15 : 0.25);
  }
  const legs = [];
  for (const [x, z] of [[-0.09, 0.15], [0.09, 0.15], [-0.095, -0.17], [0.095, -0.17]]) {
    const back = z < 0;
    kit.add(new THREE.CapsuleGeometry(back ? 0.062 : 0.05, 0.07, 4, 9), fur, 0, -0.045, 0).add(new THREE.CapsuleGeometry(0.036, 0.09, 4, 8), fur, 0, -0.135, back ? -0.012 : 0).add(S(0.048, 10, 8), light, 0, -0.205, 0.018, { s: [0.95, 0.66, 1.25] });
    legs.push(joint(body, x, HIP, z));
  }
  if (bun) kit.add(S(0.075), light, 0, 0, -0.02); else {
    const long = type === 'kitten';
    kit.add(new THREE.CapsuleGeometry(0.03, long ? 0.26 : 0.16, 4, 9), fur, 0, long ? 0.15 : 0.1, 0).add(S(0.04), long ? deep : light, 0, long ? 0.31 : 0.2, 0, { s: [0.95, 1.2, 0.95] });
  }
  const tail = joint(body, 0, bun ? 0.35 : 0.38, -0.29); if (!bun) tail.rotation.x = -0.7;
  g.scale.setScalar(bun ? 0.8 : type === 'kitten' ? 0.85 : 1);
  g.userData = { body, head, ears, legs, tail, type, t: Math.random() * 10, ph: Math.random() * 6 };
  return g;
}

/** walk → trot → gallop from the real speed (bunnies hop); returns how high the pet bounces. `tuck` 0..1 folds the legs for a jump. */
export function animatePet(m, dt, speed, tuck = 0) {
  const U = m.userData; U.t += dt;
  const still = reduced(), run = Math.max(0, Math.min(1, (speed - 2.6) / 2.6)), move = Math.min(1, speed / 0.8), bun = U.type === 'bunny';
  U.ph += dt * (speed > 0.2 ? (bun ? 6 + speed : 5.5 + speed * (2.4 - run * 1.05)) : 0);
  const p = U.ph, gallop = bun ? 1 : run, amp = move * (0.5 + run * 0.35);
  U.legs.forEach((l, i) => {
    const trot = Math.sin(p + (i === 0 || i === 3 ? 0 : Math.PI)), gal = Math.sin(p + (i > 1 ? 2.3 : 0) + (i % 2) * 0.35);
    l.rotation.x = (trot * (1 - gallop) + gal * gallop) * amp * (1 - tuck) + tuck * (i > 1 ? 0.95 : -0.95);
  });
  const bounce = move * (gallop > 0.02 ? Math.max(0, Math.sin(p + 1.1)) * (bun ? 0.16 : 0.09) * gallop : 0) + move * (1 - gallop) * Math.abs(Math.sin(p)) * 0.02;
  U.body.rotation.x = move * gallop * Math.sin(p + 0.4) * (bun ? 0.16 : 0.1) * (1 - tuck) - tuck * 0.12;
  if (!still && speed < 0.3) U.body.scale.y = 1 + Math.sin(U.t * 2.4) * 0.012; else U.body.scale.y = 1;
  const flop = still ? 0 : Math.sin(p * 1 + 0.8) * move * (0.12 + run * 0.4) + (speed < 0.3 && U.t % 5 < 0.25 ? 0.25 : 0);
  for (const e of U.ears) e.rotation.x = -run * 0.5 + flop * 0.6;
  U.tail.rotation.y = still ? 0 : Math.sin(U.t * (move ? 11 : 5)) * (U.type === 'kitten' ? 0.3 : 0.6);
  U.head.rotation.x = speed > 0.3 ? -U.body.rotation.x * 0.8 : still ? 0 : Math.sin(U.t * 1.3) * 0.08;
  U.head.rotation.z = !still && speed < 0.3 ? Math.max(0, Math.sin(U.t * 0.45) - 0.8) * 1.3 : 0;
  return bounce;
}

/** Follows a target in plan coordinates, keeps a little distance, wags, hops (bunny). */
export class PetFollower {
  constructor(mesh) { this.m = mesh; this.pos = { x: 0, y: 0 }; this.heading = 0; this.trick = 0; this.speed = 0; }
  place(p) { this.pos = { x: p.x - 1, y: p.y - 1 }; }
  update(dt, target, ground, yOff = 0) {
    const U = this.m.userData;
    const dx = target.x - this.pos.x, dy = target.y - this.pos.y, d = Math.hypot(dx, dy);
    if (d > 25) { this.place(target); }
    const want = d > 1.6 ? Math.min(6.5, (d - 1.2) * 2.2) : 0;
    this.speed += (want - this.speed) * Math.min(1, dt * 5);
    if (d > 0.01) { this.pos.x += dx / d * this.speed * dt; this.pos.y += dy / d * this.speed * dt; }
    if (this.speed > 0.2) { const th = Math.atan2(dx, dy); let dd = th - this.heading; dd = Math.atan2(Math.sin(dd), Math.cos(dd)); this.heading += dd * Math.min(1, dt * 8); }
    else { const th = Math.atan2(dx, dy); let dd = th - this.heading; dd = Math.atan2(Math.sin(dd), Math.cos(dd)); this.heading += dd * Math.min(1, dt * 2); }
    let hop = animatePet(this.m, dt, this.speed, this.trick > 0 ? 0.6 : 0);
    if (this.trick > 0) { this.trick -= dt; hop = Math.sin((1 - this.trick) * Math.PI) * 0.4; U.body.rotation.y = (1 - this.trick) * Math.PI * 2; } else U.body.rotation.y = 0;
    this.m.position.copy(P2W(this.pos.x, this.pos.y, ground(this.pos.x, this.pos.y) + yOff + hop));
    this.m.rotation.y = Math.PI - this.heading;
  }
}

export function makeCompanion(kind) {
  const g = new THREE.Group();
  const colors = { fox: 0xe8823a, bunny: 0xf1ece4, bear: 0xa0704a, cat: 0x8a8d96, dog: 0xc98a4a, horse: 0x7a5230, bird: 0x2a9fd6, elephant: 0x9aa0ab, lion: 0xe0a83a, cow: 0xf1f1f1, dolphin: 0x6fa8dc };
  const fur = new THREE.MeshStandardMaterial({ color: colors[kind] || 0xe8823a, roughness: 1, emissive: colors[kind] || 0xe8823a, emissiveIntensity: 0.15 });
  const cream = new THREE.MeshStandardMaterial({ color: 0xfff4e0, roughness: 1 }), eye = new THREE.MeshStandardMaterial({ color: 0x1b1b1f, roughness: 0.3 });
  const add = (geo, mat, x, y, z) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); g.add(o); return o; };
  add(new THREE.SphereGeometry(0.13, 16, 12), fur, 0, 0.16, 0);
  add(new THREE.SphereGeometry(0.1, 14, 10), fur, 0, 0, 0).scale.set(1, 0.9, 0.85);
  add(new THREE.SphereGeometry(0.06, 10, 8), cream, 0, 0.12, 0.1).scale.set(1.2, 0.8, 0.6);
  for (const s of [-1, 1]) { add(new THREE.SphereGeometry(0.02, 8, 6), eye, s * 0.05, 0.19, 0.115); const e = add(kind === 'bunny' ? new THREE.CapsuleGeometry(0.03, 0.12, 4, 8) : new THREE.SphereGeometry(0.05, 10, 8), fur, s * 0.08, kind === 'bunny' ? 0.33 : 0.27, 0); if (kind === 'fox' || kind === 'cat') { e.scale.set(0.8, 1.4, 0.5); } }
  const glow = new THREE.PointLight(0xffd9a0, 0.6, 2.5, 2); glow.position.y = 0.1; g.add(glow);
  g.userData.t = 0;
  return g;
}
export function updateCompanion(c, dt, playerRoot, heading) {
  c.userData.t += dt; const t = c.userData.t;
  const side = new THREE.Vector3(Math.cos(heading) * 0.55, 0, Math.sin(heading) * 0.55);
  const want = playerRoot.position.clone().add(side).add(new THREE.Vector3(0, 1.55 + Math.sin(t * 2) * 0.06, 0));
  c.position.lerp(want, Math.min(1, dt * 4));
  c.rotation.y = Math.PI - heading + Math.sin(t * 0.7) * 0.3;
}

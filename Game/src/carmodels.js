// REAL — car and bus models (made for REAL with tools/sculta). carMesh() in city.js returns simple boxes at once;
// dressCar() swaps in the real bodies when the file has arrived. Wheels roll and steer by themselves: each frame a
// car is drawn it looks at how far and which way it moved, so no caller has to know about wheels.
import * as THREE from 'three';
import { loadGLB } from './world.js';

const SPEC = {   // wheel radius, front/rear axle, half track, lamp height (for the beams)
  sedan: { r: 0.335, f: 1.29, b: -1.27, x: 0.785, lamp: 0.62 },
  suv: { r: 0.39, f: 1.31, b: -1.29, x: 0.80, lamp: 0.82 },
  bus: { r: 0.5, f: 3.45, b: -3.25, x: 1.06, lamp: 0.8 },
};
let geo = null, loading = null; const waiting = new Set();
function load() {
  return loading || (loading = loadGLB('assets/cars/cars.glb.gz').then((g) => {
    const G = {}, parts = [];
    for (const n of g.scene.children) {
      const [v, p] = n.name.includes('.') ? n.name.split('.') : [n.name.match(/^(sedan|suv|bus|wheel)/)[0], n.name.replace(/^(sedan|suv|bus|wheel)/, '')];
      n.updateMatrix(); const q = n.geometry.clone(), a = q.attributes.position, f = new Float32Array(a.count * 3), t = new THREE.Vector3();
      for (let i = 0; i < a.count; i++) t.fromBufferAttribute(a, i).applyMatrix4(n.matrix).toArray(f, i * 3);   // plain floats: nothing else has to know about the packing
      q.setAttribute('position', new THREE.BufferAttribute(f, 3)); q.computeBoundingSphere(); q.computeBoundingBox();
      if (v === 'wheel') parts.push([p, q]); else (G[v] = G[v] || {})[p] = q;
    }
    G.wheel = wheelGeo(parts); geo = G;
    for (const d of waiting) d(); waiting.clear();
  }).catch((e) => { console.warn('car models failed to load', e && e.message); }));
}
/** tyre, rim and brake disc in one geometry with vertex colours: one draw per car for all four wheels */
function wheelGeo(parts) {
  const col = { tyre: [0.012, 0.012, 0.014], rim: [0.62, 0.64, 0.68], disc: [0.03, 0.03, 0.035] }, P = [], N = [], C = [], I = [];
  for (const [p, q] of parts) {
    const o = P.length / 3, n = q.attributes.normal, a = q.attributes.position;
    for (let i = 0; i < a.count; i++) { P.push(a.getX(i), a.getY(i), a.getZ(i)); N.push(n.getX(i), n.getY(i), n.getZ(i)); C.push(...(col[p] || col.disc)); }
    for (const i of q.index.array) I.push(i + o);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I);
  return g;
}
let M = null;
const mats = () => M || (M = {
  wheel: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.35 }),
  trim: new THREE.MeshStandardMaterial({ color: 0x0d0e11, roughness: 0.62, metalness: 0.1 }),
  chrome: new THREE.MeshStandardMaterial({ color: 0xd5d8de, roughness: 0.2, metalness: 0.9 }),
  stripe: new THREE.MeshStandardMaterial({ color: 0xe8a33a, roughness: 0.3, metalness: 0.5 }),
  sign: new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xe8a33a, emissiveIntensity: 2.5 }),
});
let fancy = false;
/** glossy clear coat for the strongest settings only; new cars pick it up */
export function setCarQuality(q) { fancy = q === 'high' || q === 'ultra'; }
export function paintMaterial(color) {
  return fancy ? new THREE.MeshPhysicalMaterial({ color, metalness: 0.2, roughness: 0.5, clearcoat: 0.55, clearcoatRoughness: 0.18, envMapIntensity: 0.45 })
    : new THREE.MeshStandardMaterial({ color, metalness: 0.25, roughness: 0.42, envMapIntensity: 0.55 });
}

const q0 = new THREE.Quaternion(), qs = new THREE.Quaternion(), X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), pos = new THREE.Vector3(), scl = new THREE.Vector3(), mtx = new THREE.Matrix4();
function setWheels(w, S, roll, steer) {
  for (let i = 0; i < 4; i++) {
    const front = i < 2, left = i % 2;
    q0.setFromAxisAngle(X, roll);
    if (left) q0.premultiply(qs.setFromAxisAngle(Y, Math.PI)), q0.multiply(qs.setFromAxisAngle(X, -2 * roll));   // the outer face looks outward on both sides, both roll forward
    if (front && steer) q0.premultiply(qs.setFromAxisAngle(Y, steer));
    w.setMatrixAt(i, mtx.compose(pos.set(left ? -S.x : S.x, S.r, front ? S.f : S.b), q0, scl.setScalar(S.r)));
  }
  w.instanceMatrix.needsUpdate = true;
}
/** swap the boxes in group g (all in `boxes`) for the real model, now or when it arrives */
export function dressCar(g, kind, boxes, m) {
  const dress = () => {
    const S = SPEC[kind], P = geo[kind], C = mats(); if (!P) return;
    for (const o of boxes) { g.remove(o); o.geometry.dispose(); }
    const by = { paint: m.paint, glass: m.glass, head: m.head, tail: m.tail, blinkL: m.blink[0], blinkR: m.blink[1], trim: C.trim, chrome: C.chrome, stripe: C.stripe, sign: C.sign };
    let body = null;
    for (const k in P) { const o = new THREE.Mesh(P[k], by[k] || C.trim); o.receiveShadow = k === 'paint'; o.castShadow = k === 'paint' || k === 'glass'; g.add(o); if (k === 'paint') body = o; }
    const w = new THREE.InstancedMesh(geo.wheel, C.wheel, 4); w.castShadow = true; g.add(w);
    for (const b of g.userData.beams) b.position.y = S.lamp;
    let lx = null, lz = 0, lh = 0, roll = 0, steer = 0; setWheels(w, S, 0, 0);
    body.onBeforeRender = () => {   // runs only for cars on screen
      const e = g.matrixWorld.elements, x = e[12], z = e[14], h = Math.atan2(e[8], e[10]);
      if (lx === null) { lx = x; lz = z; lh = h; return; }
      const dx = x - lx, dz = z - lz, d2 = dx * dx + dz * dz; if (d2 < 1e-6) return;
      const ds = dx * Math.sin(h) + dz * Math.cos(h); let dh = h - lh; dh = Math.atan2(Math.sin(dh), Math.cos(dh));
      lx = x; lz = z; lh = h; if (d2 > 9) return;   // teleported
      roll = (roll + ds / S.r) % (Math.PI * 2);
      const want = Math.abs(ds) > 0.01 ? THREE.MathUtils.clamp(Math.atan((S.f - S.b) * dh / ds), -0.5, 0.5) : 0; steer += (want - steer) * 0.25;
      setWheels(w, S, roll, steer);
    };
  };
  if (geo) dress(); else { waiting.add(dress); load(); }
}

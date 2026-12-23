// REAL — shared dressing for the arena games (Pet Championship, Robot Builders): a tiny builder that turns many coloured
// shapes into one mesh (one draw call), a cheering crowd drawn as one instanced mesh, and a small pool of confetti and dust.
// Calm mode: the crowd sits still and there is no confetti.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { isCalm } from './calm.js';

const _c = new THREE.Color(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
export const reduced = () => isCalm() || document.body.classList.contains('a11y-calm') || matchMedia('(prefers-reduced-motion: reduce)').matches;

/** collects coloured shapes, then bakes them into a single vertex-coloured geometry */
export class Kit {
  constructor() { this.list = []; }
  add(geo, color, x = 0, y = 0, z = 0, o = {}) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone(); g.deleteAttribute('uv');
    _e.set(o.rx || 0, o.ry || 0, o.rz || 0); const s = o.s || [1, 1, 1];
    g.applyMatrix4(_m.compose(_p.set(x, y, z), _q.setFromEuler(_e), _s.set(s[0], s[1], s[2])));
    const n = g.attributes.position.count, col = new Float32Array(n * 3); _c.set(color);
    for (let i = 0; i < n; i++) { col[i * 3] = _c.r; col[i * 3 + 1] = _c.g; col[i * 3 + 2] = _c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); this.list.push(g); return this;
  }
  box(w, h, d, color, x, y, z, o) { return this.add(new THREE.BoxGeometry(w, h, d), color, x, y, z, o); }
  geometry() { const g = mergeGeometries(this.list); for (const k of this.list) k.dispose(); this.list = []; return g; }
  mesh(mat, cast = true) { const m = new THREE.Mesh(this.geometry(), mat || paint()); m.castShadow = cast; m.receiveShadow = true; return m; }
}
let P = null;
/** the one material every vertex-coloured shape shares */
export const paint = () => P || (P = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78 }));

/** a row of animal fans; places: [[x, y, z, ry], ...] in the parent's space */
export class Crowd {
  constructor(places) {
    const k = new Kit(), skin = 0xffffff;
    k.add(new THREE.CapsuleGeometry(0.24, 0.34, 2, 7), 0x9a9a9a, 0, 0.42, 0);                       // jacket (tinted per fan)
    k.add(new THREE.SphereGeometry(0.25, 9, 6), skin, 0, 1.0, 0).add(new THREE.SphereGeometry(0.11, 6, 4), 0xf5efe4, 0, 0.94, 0.2);
    for (const s of [-1, 1]) k.add(new THREE.ConeGeometry(0.09, 0.2, 5), skin, s * 0.15, 1.26, 0, { rz: -s * 0.25 }).add(new THREE.OctahedronGeometry(0.04), 0x15151a, s * 0.09, 1.04, 0.225);
    this.mesh = new THREE.InstancedMesh(k.geometry(), paint(), places.length); this.mesh.frustumCulled = false; this.mesh.castShadow = false;
    const cols = [0xe8823a, 0xc98a4a, 0x8a8d96, 0xe0a83a, 0x6fa8dc, 0xe8dcc8, 0xa0704a, 0xd98a9a];
    this.places = places; places.forEach((p, i) => this.mesh.setColorAt(i, _c.set(cols[(i * 7 + (i >> 2)) % cols.length])));
    this.t = 0; this.cheer = 0; this.update(0, true);
  }
  update(dt, force) {
    this.t += dt; this.cheer = Math.max(0, this.cheer - dt);
    if (!force && reduced()) return;
    const amp = 0.05 + (this.cheer > 0 ? 0.32 * Math.min(1, this.cheer) : 0), sp = this.cheer > 0 ? 9 : 3;
    for (let i = 0; i < this.places.length; i++) {
      const p = this.places[i], k = i * 1.7;
      _e.set(0, p[3] + Math.sin(this.t * 0.7 + k) * 0.25, 0);
      this.mesh.setMatrixAt(i, _m.compose(_p.set(p[0], p[1] + Math.abs(Math.sin(this.t * sp + k)) * amp, p[2]), _q.setFromEuler(_e), _s.setScalar(0.92 + (i % 5) * 0.05)));
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

/** confetti, dust and sparkles: one pool, one draw call */
export class Bits {
  constructor(n = 160) {
    this.n = n; this.i = 0; this.v = new Float32Array(n * 3); this.life = new Float32Array(n); this.grav = new Float32Array(n);
    this.mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.16, 0.1), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), n);
    this.mesh.frustumCulled = false; this.pos = new Float32Array(n * 3); this.live = 0;
    for (let i = 0; i < n; i++) { this.mesh.setMatrixAt(i, _m.makeScale(0, 0, 0)); this.mesh.setColorAt(i, _c.set(0xffffff)); }
  }
  burst(x, y, z, count, colors, power = 4, grav = 6, life = 1.4) {
    if (reduced()) return;
    for (let k = 0; k < count; k++) {
      const i = this.i = (this.i + 1) % this.n, a = Math.random() * 6.283, r = Math.random() * power * 0.6;
      this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z;
      this.v[i * 3] = Math.cos(a) * r; this.v[i * 3 + 1] = power * (0.5 + Math.random() * 0.6); this.v[i * 3 + 2] = Math.sin(a) * r;
      this.life[i] = life * (0.7 + Math.random() * 0.5); this.grav[i] = grav; this.mesh.setColorAt(i, _c.set(colors[k % colors.length]));
    }
    this.mesh.instanceColor.needsUpdate = true; this.live = Math.max(this.live, life * 1.3);
  }
  update(dt) {
    if (this.live <= 0) return; this.live -= dt;
    for (let i = 0; i < this.n; i++) {
      const L = (this.life[i] -= dt), j = i * 3;
      if (L > 0) { this.v[j + 1] -= this.grav[i] * dt; for (let a = 0; a < 3; a++) this.pos[j + a] += this.v[j + a] * dt; }
      _e.set(L * 5 + i, L * 7, i); this.mesh.setMatrixAt(i, _m.compose(_p.set(this.pos[j], this.pos[j + 1], this.pos[j + 2]), _q.setFromEuler(_e), _s.setScalar(L > 0 ? Math.min(1, L * 2.5) : 0)));
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
export const PARTY = [0xe8b23a, 0xd23b2a, 0x2a9fd6, 0x3fd27a, 0x8f7bff, 0xffffff];

/** a string of little flags between two points */
export function bunting(kit, a, b, n = 14) {
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n, sag = Math.sin(t * Math.PI) * 0.7;
    kit.add(new THREE.ConeGeometry(0.22, 0.42, 3), PARTY[i % 5], a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag, a[2] + (b[2] - a[2]) * t, { rx: Math.PI, s: [1, 1, 0.15] });
  }
}

/** the strip under the robot arena that shows the program, with the step being run lit up */
export function stepStrip(prog) {
  const host = document.getElementById('minihud'); if (!host) return { at() {}, end() {} };
  if (!document.getElementById('arena-css')) {
    const st = document.createElement('style'); st.id = 'arena-css';
    st.textContent = `.step-strip{position:absolute;left:50%;transform:translateX(-50%);bottom:max(26px,env(safe-area-inset-bottom));display:flex;flex-wrap:wrap;justify-content:center;gap:6px;width:max-content;box-sizing:border-box;max-width:min(94vw,640px);padding:10px;border-radius:16px;background:rgba(14,19,34,.82)}
.step-strip span{width:40px;height:40px;display:grid;place-items:center;border-radius:10px;font-size:22px;background:rgba(255,255,255,.12);transition:transform .18s,background .18s;color:#fff}
.step-strip .done{background:rgba(63,210,122,.32)}.step-strip .now{background:#e8b23a;color:#141a2c;transform:scale(1.18)}.step-strip .stop{background:#6fa8ff;color:#141a2c}
.a11y-calm .step-strip span{transition:none}`;
    document.head.appendChild(st);
  }
  host.querySelectorAll('.step-strip').forEach((x) => x.remove());
  const el = document.createElement('div'); el.className = 'step-strip'; el.setAttribute('aria-hidden', 'true');
  const cells = prog.map((c) => { const s = document.createElement('span'); s.textContent = { F: '⬆', L: '↰', R: '↱', P: '✋', D: '📥' }[c] || c; el.appendChild(s); return s; });
  host.appendChild(el);
  return { at(i) { cells.forEach((s, k) => { s.className = k < i ? 'done' : k === i ? 'now' : ''; }); }, end(i) { cells.forEach((s, k) => { s.className = i != null && k === i ? 'stop' : i == null || k < i ? 'done' : ''; }); } };
}

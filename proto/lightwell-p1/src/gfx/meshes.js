// Procedural low-poly part meshes for the LIGHTWELL dead. All built in code; flat-shaded for a crisp stylised read.
// Convention for every part: the long axis is +Y from 0 (joint nearest the body) to 1 (far end), X is width, Z is depth
// (+Z = the back of the body, which faces the player). uv.y runs 0 -> 1 along the part (used for sleeves and hems).
import { BufferGeometry, Float32BufferAttribute, SphereGeometry, Vector3 } from 'three';
import { fbm } from './textures.js';

class MB {
  constructor() { this.p = []; this.uv = []; this.s = []; }
  // add a triangle; hint is a point "inside" the solid so the winding can be made to face outward
  tri(a, b, c, ua, ub, uc, hint, sa = 1, sb = 1, sc = 1) {
    const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], ac = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const n = [ab[1] * ac[2] - ab[2] * ac[1], ab[2] * ac[0] - ab[0] * ac[2], ab[0] * ac[1] - ab[1] * ac[0]];
    const cen = [(a[0] + b[0] + c[0]) / 3 - hint[0], (a[1] + b[1] + c[1]) / 3 - hint[1], (a[2] + b[2] + c[2]) / 3 - hint[2]];
    if (n[0] * cen[0] + n[1] * cen[1] + n[2] * cen[2] < 0) { [b, c] = [c, b]; [ub, uc] = [uc, ub]; [sb, sc] = [sc, sb]; }
    this.p.push(...a, ...b, ...c); this.uv.push(...ua, ...ub, ...uc); this.s.push(sa, sb, sc);
  }
  quad(a, b, c, d, ua, ub, uc, ud, hint, s = [1, 1, 1, 1]) { this.tri(a, b, c, ua, ub, uc, hint, s[0], s[1], s[2]); this.tri(a, c, d, ua, uc, ud, hint, s[0], s[2], s[3]); }
  box(x0, x1, y0, y1, z0, z1, shade = 1) {
    const h = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], v = (x, y, z) => [x, y, z], u = [0, 0], S = [shade, shade, shade, shade];
    const P = [v(x0, y0, z0), v(x1, y0, z0), v(x1, y1, z0), v(x0, y1, z0), v(x0, y0, z1), v(x1, y0, z1), v(x1, y1, z1), v(x0, y1, z1)];
    const uvy = (p) => [0.5, Math.min(1, Math.max(0, p[1]))];
    for (const f of [[0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 5, 4], [3, 2, 6, 7], [0, 3, 7, 4], [1, 2, 6, 5]]) this.quad(P[f[0]], P[f[1]], P[f[2]], P[f[3]], uvy(P[f[0]]), uvy(P[f[1]]), uvy(P[f[2]]), uvy(P[f[3]]), h, S);
    void u;
  }
  // ring prism: rings = [{y, rx, rz, oz}] (oz = z offset of the ring centre)
  prism(rings, sides, capTop = true, capBot = true, jag = 0, seed = 1) {
    const R = rings.map((r, ri) => Array.from({ length: sides }, (_, i) => {
      const a = (i / sides) * Math.PI * 2 + Math.PI / sides, j = jag && ri === rings.length - 1 ? (fbm(i * 1.7, seed, 64, 2, 5) - 0.5) * jag : 0;
      return [Math.sin(a) * r.rx, r.y + j, Math.cos(a) * r.rz + (r.oz || 0)];
    }));
    for (let r = 0; r < rings.length - 1; r++) {
      const hint = [0, (rings[r].y + rings[r + 1].y) / 2, ((rings[r].oz || 0) + (rings[r + 1].oz || 0)) / 2];
      for (let i = 0; i < sides; i++) {
        const j = (i + 1) % sides, a = R[r][i], b = R[r][j], c = R[r + 1][j], d = R[r + 1][i];
        this.quad(a, b, c, d, [i / sides, a[1]], [(i + 1) / sides, b[1]], [(i + 1) / sides, c[1]], [i / sides, d[1]], hint);
      }
    }
    const cap = (ri, dir) => {
      const r = rings[ri], c = [0, r.y, r.oz || 0], hint = [0, r.y - dir, r.oz || 0];
      for (let i = 0; i < sides; i++) { const j = (i + 1) % sides; this.tri(c, R[ri][i], R[ri][j], [0.5, r.y], [0, r.y], [1, r.y], hint, 0.8, 0.8, 0.8); }
    };
    if (capTop) cap(0, -1);
    if (capBot) cap(rings.length - 1, 1);
  }
  geo() {
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(this.p, 3)); g.setAttribute('uv', new Float32BufferAttribute(this.uv, 2)); g.setAttribute('aShade', new Float32BufferAttribute(this.s, 1));
    g.computeVertexNormals(); g.computeBoundingSphere(); return g;
  }
}

export function limbGeo(r0, r1, sides = 6) { const m = new MB(); m.prism([{ y: 0, rx: r0, rz: r0 }, { y: 1, rx: r1, rz: r1 }], sides); return m.geo(); }

// chest: wide hunched shoulders (upper back bulges toward +Z, the player), ragged shirt hem at the waist ring
export function torsoGeo() {
  const m = new MB();
  m.prism([{ y: -0.04, rx: 0.2, rz: 0.2, oz: 0.06 }, { y: 0.06, rx: 0.47, rz: 0.36, oz: 0.12 }, { y: 0.34, rx: 0.5, rz: 0.46, oz: 0.06 }, { y: 0.7, rx: 0.44, rz: 0.4, oz: 0.0 }, { y: 1.0, rx: 0.41, rz: 0.38, oz: 0.0 }], 8, true, true, 0.1, 3);
  return m.geo();
}
export function pelvisGeo() { const m = new MB(); m.prism([{ y: 0, rx: 0.44, rz: 0.38 }, { y: 0.6, rx: 0.42, rz: 0.36 }, { y: 1, rx: 0.3, rz: 0.28 }], 8); return m.geo(); }

// shin + foot: foot points to -Z (toes against the wall)
export function shinGeo() {
  const m = new MB(); m.prism([{ y: 0, rx: 0.5, rz: 0.5 }, { y: 0.35, rx: 0.46, rz: 0.52 }, { y: 0.92, rx: 0.32, rz: 0.34 }], 6);
  m.box(-0.42, 0.42, 0.86, 1.06, -1.25, 0.4, 0.85); return m.geo();
}

// hand: palm plus four curled fingers and a thumb; palm faces -Z (the wall)
export function handGeo() {
  const m = new MB(); m.box(-0.5, 0.5, 0, 0.52, -0.22, 0.22);
  const fx = [-0.37, -0.12, 0.13, 0.38], fl = [0.86, 0.98, 0.95, 0.8];
  fx.forEach((x, i) => { m.box(x - 0.1, x + 0.1, 0.5, fl[i], -0.16, 0.14, 0.95); m.box(x - 0.09, x + 0.09, fl[i] - 0.04, fl[i] + 0.12, -0.36, -0.06, 0.9); });
  m.box(0.46, 0.7, 0.12, 0.5, -0.3, 0.05, 0.95); return m.geo();
}

// head: face is +Z, crown +Y. Deformed sphere: narrow skull, jaw forward, brow ridge, dark eye sockets and mouth slit (baked shade).
export function headGeo() {
  const g = new SphereGeometry(1, 10, 8).toNonIndexed(), p = g.attributes.position, n = p.count, sh = new Float32Array(n), v = new Vector3();
  for (let i = 0; i < n; i++) {
    v.fromBufferAttribute(p, i); const o = v.clone();
    v.x *= 0.86; v.y *= 1.08; v.z *= 0.96;
    if (o.y < -0.25 && o.z > 0) { v.z += 0.12 * (-o.y); v.x *= 0.85; }            // jaw forward, narrower
    if (o.y > 0.05 && o.y < 0.4 && o.z > 0.55) v.z += 0.07;                          // brow ridge
    if (o.y > 0.4) v.multiplyScalar(1 + (fbm(o.x * 3 + 5, o.z * 3 + 5, 64, 2, 9) - 0.5) * 0.14); // lumpy skull
    const eye = Math.min(Math.hypot(o.x - 0.36, o.y + 0.02, o.z - 0.85), Math.hypot(o.x + 0.36, o.y + 0.02, o.z - 0.85));
    const mouth = Math.hypot(o.x * 0.5, (o.y + 0.5) * 2.2, o.z - 0.82);
    sh[i] = Math.min(1, 0.15 + Math.max(0, eye - 0.12) * 7) * Math.min(1, 0.35 + Math.max(0, mouth - 0.1) * 9) * (o.y < -0.6 ? 0.85 : 1);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.setAttribute('aShade', new Float32BufferAttribute(sh, 1)); g.computeVertexNormals(); return g;
}

// messy hair cap on the crown (+Y), sits slightly toward the back of the skull
export function hairGeo() {
  const g = new SphereGeometry(1, 9, 5, 0, Math.PI * 2, 0, Math.PI * 0.42).toNonIndexed(), p = g.attributes.position, v = new Vector3(), ca = Math.cos(-0.65), sa = Math.sin(-0.65);
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i); const k = 1 + (fbm(v.x * 4 + 9, v.z * 4 + 9, 64, 2, 21) - 0.45) * 0.35 * (1 - v.y);
    v.x *= k; v.z = v.z * k; v.y = v.y * 1.02 + 0.02; const y = v.y * ca - v.z * sa, z = v.y * sa + v.z * ca; p.setXYZ(i, v.x, y, z);
  }
  g.setAttribute('aShade', new Float32BufferAttribute(new Float32Array(p.count).fill(1), 1)); g.computeVertexNormals(); return g;
}

// dome (armour pieces): axis +Y, base radius 0.5 at y = 0
export function domeGeo() {
  const g = new SphereGeometry(0.5, 8, 3, 0, Math.PI * 2, 0, Math.PI / 2).toNonIndexed(), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) * 1.4);
  g.setAttribute('aShade', new Float32BufferAttribute(new Float32Array(p.count).fill(1), 1)); g.computeVertexNormals(); return g;
}

// glowing eye: a small flattened octahedron
export function eyeGeo() {
  const m = new MB(), P = [[0.5, 0, 0], [-0.5, 0, 0], [0, 0.35, 0], [0, -0.35, 0], [0, 0, 0.3], [0, 0, -0.3]], o = [0, 0, 0], u = [0, 0];
  for (const [a, b] of [[0, 2], [2, 1], [1, 3], [3, 0]]) for (const c of [4, 5]) m.tri(P[a], P[b], P[c], u, u, u, o);
  return m.geo();
}

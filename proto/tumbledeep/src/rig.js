// One rig for every creature and person: bones are fat line segments in bind space (game axes: Y up, -Z forward).
// The same weight function skins the mesh on the GPU and moves holds, routes and Ottoline on the CPU, so nothing ever slides off the animal.
import { Matrix4, Vector3, Quaternion } from 'three';
const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z), { max, min, hypot } = Math, cl = (x, a, b) => x < a ? a : x > b ? b : x;
export class Skel {
  // def.bones: [name, parent, [ax,ay,az], [bx,by,bz], r0, r1, noSkin]
  constructor(def) {
    this.def = def; this.id = {};
    this.B = def.bones.map(([n, p, a, b, r0, r1, no], i) => { this.id[n] = i; return { n, p: p ? this.id[p] : -1, a, b, r0, r1: r1 ?? r0, no: !!no, off: null, L: hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), dir: V(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize() }; });
    for (const b of this.B) b.off = b.p < 0 ? V(...b.a) : V(...b.a).sub(V(...this.B[b.p].a));
    this.n = this.B.length; this.world = this.B.map(() => new Matrix4()); this.q = this.B.map(() => new Quaternion()); this.t = this.B.map(() => V()); this.sw = this.B.map(() => V(1, 1, 1)); this.skin = this.B.map(() => new Matrix4()); this.root = new Matrix4(); this.pw = def.pw || 3;
  }
  // up to four [bone, weight] for a bind point
  weights(p, out = [], only = null) {
    const W = [];
    for (let i = 0; i < this.n; i++) { const b = this.B[i]; if (only ? !only.includes(b.n) : b.no) continue; const dx = b.b[0] - b.a[0], dy = b.b[1] - b.a[1], dz = b.b[2] - b.a[2], qx = p[0] - b.a[0], qy = p[1] - b.a[1], qz = p[2] - b.a[2], l2 = dx * dx + dy * dy + dz * dz, t = l2 ? cl((qx * dx + qy * dy + qz * dz) / l2, 0, 1) : 0, d = hypot(qx - dx * t, qy - dy * t, qz - dz * t) / (b.r0 + (b.r1 - b.r0) * t); W.push([i, 1 / Math.pow(d * d + .03, this.pw)]); }
    W.sort((a, b) => b[1] - a[1]); let s = 0; const m = W[0][1] * .025;
    for (let i = 0; i < 4; i++) { const w = W[i] && W[i][1] > m ? W[i][1] - m : 0; out[i] = [w ? W[i][0] : W[0][0], w]; s += w; }
    for (const o of out) o[1] /= s; return out;
  }
  // compose world matrices from local rotations q, extra offsets t and swell sw (swell never reaches the children)
  update() {
    const m = new Matrix4(), I = V(1, 1, 1), p = V();
    for (let i = 0; i < this.n; i++) { const b = this.B[i]; m.compose(p.copy(b.off).add(this.t[i]), this.q[i], I); this.world[i].multiplyMatrices(b.p < 0 ? this.root : this.world[b.p], m); }
    for (let i = 0; i < this.n; i++) { const b = this.B[i], s = this.sw[i], c = this.skin[i].copy(this.world[i]); if (s.x !== 1 || s.y !== 1 || s.z !== 1) c.scale(s); c.multiply(m.makeTranslation(-b.a[0], -b.a[1], -b.a[2])); }
  }
  pt(p, w, out = V()) { let x = 0, y = 0, z = 0; for (const [i, k] of w) { if (!k) continue; const e = this.skin[i].elements; x += k * (e[0] * p[0] + e[4] * p[1] + e[8] * p[2] + e[12]); y += k * (e[1] * p[0] + e[5] * p[1] + e[9] * p[2] + e[13]); z += k * (e[2] * p[0] + e[6] * p[1] + e[10] * p[2] + e[14]); } return out.set(x, y, z); }
  dir(d, w, out = V()) { let x = 0, y = 0, z = 0; for (const [i, k] of w) { if (!k) continue; const e = this.skin[i].elements; x += k * (e[0] * d[0] + e[4] * d[1] + e[8] * d[2]); y += k * (e[1] * d[0] + e[5] * d[1] + e[9] * d[2]); z += k * (e[2] * d[0] + e[6] * d[1] + e[10] * d[2]); } return out.set(x, y, z).normalize(); }
  joint(n, out = V()) { return out.setFromMatrixPosition(this.world[this.id[n]]); }
  tail(n, out = V()) { const b = this.B[this.id[n]]; return out.set(b.b[0] - b.a[0], b.b[1] - b.a[1], b.b[2] - b.a[2]).applyMatrix4(this.world[this.id[n]]); }
  // distance from a world point to the posed body (capsules); negative inside
  dist(p) { let m = 1e9; const S = V().setFromMatrixColumn(this.root, 0).length(); const a = V(), b = V(), d = V(); for (let i = 0; i < this.n; i++) { const B = this.B[i]; if (B.no || B.n === 'shell') continue; a.setFromMatrixPosition(this.world[i]); this.tail(B.n, b); d.copy(b).sub(a); const l = d.lengthSq(), t = l ? cl(((p.x - a.x) * d.x + (p.y - a.y) * d.y + (p.z - a.z) * d.z) / l, 0, 1) : 0; a.addScaledVector(d, t); m = min(m, a.distanceTo(p) - (B.r0 + (B.r1 - B.r0) * t) * S); } return m; }
  // point bone n along a world direction (parents must be up to date)
  aim(n, wd) { const i = this.id[n], b = this.B[i], pq = new Quaternion().setFromRotationMatrix(new Matrix4().extractRotation(b.p >= 0 ? this.world[b.p] : this.root)); this.q[i].setFromUnitVectors(b.dir, wd.clone().normalize().applyQuaternion(pq.invert())); }
  place(i) { const b = this.B[i], m = new Matrix4().compose(b.off.clone().add(this.t[i]), this.q[i], V(1, 1, 1)); this.world[i].multiplyMatrices(b.p < 0 ? this.root : this.world[b.p], m); }
  // two bones to a target with a pole
  ik(n1, n2, target, pole) {
    const i = this.id[n1], b1 = this.B[i], b2 = this.B[this.id[n2]], pw = b1.p < 0 ? this.root : this.world[b1.p], a = b1.off.clone().add(this.t[i]).applyMatrix4(pw), d = target.clone().sub(a), sc = V().setFromMatrixColumn(this.root, 0).length(), l1 = b1.L * sc, l2 = b2.L * sc, L = cl(d.length(), Math.abs(l1 - l2) + .01, (l1 + l2) * .999); d.normalize();
    const c = (l1 * l1 + L * L - l2 * l2) / (2 * l1 * L), s = Math.sqrt(max(0, 1 - c * c)), pp = pole.clone().addScaledVector(d, -pole.dot(d)).normalize(), k = a.clone().addScaledVector(d, l1 * c).addScaledVector(pp, l1 * s), e = a.clone().addScaledVector(d, L);
    this.aim(n1, k.clone().sub(a)); this.place(i); this.aim(n2, e.clone().sub(k)); this.place(this.id[n2]); return e;
  }
}

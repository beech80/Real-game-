// REAL — architecture for the box-built districts: recessed windows, mouldings, shopfronts with rooms behind the glass,
// awnings, balconies and rooftops. Everything is written straight into a few big buffers (one per material), so a
// whole building costs a handful of draw calls. The small parts come from tools/sculta-arch/kit.sculta.
import * as THREE from 'three';
import { LOOK, LOOKQ } from './lookfx.js';
import { loadGLB } from './world.js';

/** Window glass that lights up in the evening, one material per building: { district, key, kind, mat, base }.
 *  Brightness is mat.emissiveIntensity (base = full night). The main loop already dims and lifts it with the time of day. */
export const NIGHT_WINDOWS = [];

// ------------------------------------------------------------------------------------- the parts kit
let kit = null, kitP = null;
export function loadArch() {
  return (kitP = kitP || loadGLB('assets/arch/kit.glb.gz').then((g) => {
    const k = {};
    g.scene.updateMatrixWorld(true);
    g.scene.traverse((o) => { if (!o.isMesh) return; const G = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(o.matrixWorld); k[o.name] = { p: G.attributes.position.array, n: G.attributes.normal.array, c: G.attributes.position.count }; });
    kit = k;
  }).catch((e) => console.warn('building details kept simple', e && e.message)));
}

// ------------------------------------------------------------------------------------- rooms behind glass
const ROOM_HEAD = `varying vec3 fcW; varying vec3 fcN; varying vec2 fcUv; uniform vec3 fcTop; uniform vec3 fcMid; uniform vec3 fcAcc; uniform vec3 fcRoom; uniform float fcKind; uniform float fcHi;
float fc_h(vec2 p){ p = mod(p, 251.0); return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float fc_box(vec2 p, vec2 a, vec2 b){ vec2 s = step(a, p) * step(p, b); return s.x * s.y; }
vec3 fc_pal(float h){ return h < 0.25 ? vec3(0.62, 0.5, 0.38) : h < 0.5 ? vec3(0.42, 0.5, 0.55) : h < 0.75 ? vec3(0.66, 0.6, 0.5) : vec3(0.5, 0.38, 0.36); }
vec3 fcShade(out float refl) {
  vec3 N = normalize(fcN), V = normalize(fcW - cameraPosition), T = vec3(N.z, 0.0, -N.x);
  vec3 d = vec3(dot(V, T), V.y, max(-dot(V, N), 0.02));
  float id = floor(fcUv.x / 64.0); vec2 q = vec2(fcUv.x - id * 64.0, fcUv.y);
  vec2 cell = floor(q / fcRoom.xy); vec2 f = q - cell * fcRoom.xy;
  float h = fc_h(cell + id * 7.0), h2 = fc_h(cell + id * 3.0 + 41.0), h3 = fc_h(cell * 1.7 + id + 9.0);
  bool shop = fcKind > 1.5, office = fcKind > 0.5 && !shop;
  float lit = shop ? 1.0 : step(h, office ? 0.42 : 0.5);
  vec3 wall = shop ? mix(vec3(0.72, 0.68, 0.6), fcAcc, 0.35) : office ? mix(vec3(0.6, 0.63, 0.66), fcAcc, 0.15) : fc_pal(h2);
  vec3 col = wall * 0.5; float dist = 2.0;
  if (fcHi > 0.5) {
    vec3 p = vec3(f, 0.0);
    vec3 t3 = (mix(vec3(0.0), fcRoom, step(0.0, d)) - p) / (abs(d) + 1e-4) * sign(d + 1e-6); t3 = abs(t3);
    float t = min(t3.x, min(t3.y, t3.z)); vec3 k = p + d * t; dist = t;
    if (t == t3.z) {
      vec2 b = k.xy;
      if (shop) {                                                        // shelves full of goods
        float row = floor(b.y / 0.55), it = floor(b.x / 0.24); float g = fc_h(vec2(it + cell.x * 31.0, row + id));
        vec3 goods = g < 0.33 ? fcAcc : g < 0.66 ? vec3(0.8, 0.62, 0.3) : vec3(0.75, 0.75, 0.72);
        float on = step(0.12, fract(b.x / 0.24)) * step(fract(b.y / 0.55), 0.35 + 0.45 * fract(g * 7.0)) * step(b.y, 2.2) * step(0.2, g);
        col = mix(wall * 0.8, goods, on); col *= mix(0.55, 1.0, step(0.07, fract(b.y / 0.55)));
      } else if (office) col = wall * mix(0.75, 1.0, step(0.5, fract(b.x / 1.2))) + fcAcc * 0.25 * fc_box(b, vec2(0.6, 1.4), vec2(1.9, 2.2)) * step(0.5, h3);
      else { col = wall; col = mix(col, vec3(0.3, 0.2, 0.14), fc_box(b, vec2(0.3, 1.25), vec2(0.95, 1.95)));                     // a picture in a frame
        col = mix(col, mix(vec3(0.75, 0.55, 0.3), vec3(0.3, 0.5, 0.6), h3), fc_box(b, vec2(0.36, 1.31), vec2(0.89, 1.89))); }
    } else if (t == t3.y) {
      if (d.y > 0.0) { col = vec3(0.8, 0.78, 0.74); float lamp = shop || office ? step(0.35, fract(k.z / 1.6)) * step(fract(k.z / 1.6), 0.6) * step(0.25, fract(k.x / 1.5)) : 1.0 - smoothstep(0.12, 0.3, length(k.xz - fcRoom.xz * vec2(0.5, 0.45))); col += lamp * lit * vec3(1.6, 1.35, 1.0); }
      else col = shop || office ? vec3(0.4, 0.39, 0.37) * mix(0.85, 1.0, step(0.5, fract((floor(k.x * 1.6) + floor(k.z * 1.6)) * 0.5))) : vec3(0.4, 0.27, 0.17);
    } else col = wall * 0.72;
    float zf = fcRoom.z * (shop ? 0.42 : 0.5), tf = zf / d.z;                                                                       // one layer of furniture half way in
    if (tf < t) { vec2 b = p.xy + d.xy * tf; float c = fract(h2 * 5.0) * (fcRoom.x - 1.4) + 0.2, s = 0.0;
      if (shop) s = fc_box(b, vec2(0.5, 0.0), vec2(2.4, 1.0)); else if (office) s = max(fc_box(b, vec2(c, 0.65), vec2(c + 1.3, 0.75)), fc_box(b, vec2(c + 0.4, 0.75), vec2(c + 0.95, 1.12)));
      else s = max(fc_box(b, vec2(c, 0.0), vec2(c + 1.2, 0.5)), fc_box(b, vec2(c, 0.0), vec2(c + 0.18, 0.72)));
      if (s > 0.5) { col = shop ? mix(fcAcc, vec3(0.5, 0.36, 0.22), 0.5) * (b.y > 0.9 ? 1.4 : 0.8) : office ? vec3(0.13, 0.14, 0.17) : mix(vec3(0.35, 0.25, 0.22), fc_pal(h3), 0.5); dist = tf; } }
    if (!shop) {                                                                                                                    // curtains and blinds just inside the glass
      vec2 b = p.xy + d.xy * (0.1 / d.z); float w = fcRoom.x;
      if (office) { if (h3 > 0.72 && b.y > 1.2 + h2 * 1.4) { col = vec3(0.72, 0.72, 0.7) * mix(0.7, 1.0, step(0.3, fract(b.y / 0.11))); dist = 0.6; } }
      else if (h3 > 0.35) { float o = (0.12 + 0.24 * h2) * w; if (b.x < o || b.x > w - o) { col = mix(vec3(0.78, 0.72, 0.62), fc_pal(h2), 0.45) * (0.78 + 0.22 * sin(b.x * 34.0)); dist = 0.6; } }
    }
  }
  vec3 day = fcMid * (0.1 + 0.42 / (1.0 + dist * 0.9));
  vec3 lamp = lit * emissive * (shop ? 1.0 : 0.85) / (1.0 + dist * dist * 0.035) * (0.85 + 0.3 * h3);
  col *= day + lamp;
  if (office) { float fy = f.y; float band = max(step(fy, 0.45), step(fcRoom.y - 0.35, fy)); col = mix(col, fcAcc * 0.25 * fcMid + vec3(0.01), band); }
  vec3 R = reflect(V, N); float up = clamp(R.y * 0.5 + 0.5, 0.0, 1.0);                                                              // the sky, and dark rooftops across the street
  vec3 sky = mix(fcMid, fcTop, smoothstep(0.45, 0.95, up)); float roof = 0.10 + 0.16 * fc_h(vec2(floor(atan(R.z, R.x) * 9.0), 3.0));
  sky = mix(fcMid * vec3(0.3, 0.32, 0.36), sky, smoothstep(roof - 0.015, roof + 0.015, R.y));
  refl = (shop ? 0.08 : office ? 0.3 : 0.14) + 0.7 * pow(1.0 - clamp(-dot(V, N), 0.0, 1.0), 3.0);
  return mix(col, sky * 0.85, refl);
}
`;
const HI = { value: 1 };
/** weak phones: flat rooms, no ray into the window */
export function setFacadeQuality(q) { HI.value = q === 'low' ? 0 : 1; }
LOOKQ.push(setFacadeQuality);

const KIND = { home: [0, 2.1, 2.9, 3.2], office: [1, 3, 3.5, 4.5], shop: [2, 4.2, 3.3, 4.0] };
function roomMaterial(kind, accent, district, key) {
  const [id, w, h, d] = KIND[kind];
  const m = new THREE.MeshStandardMaterial({ color: 0x0a0d12, roughness: 0.12, metalness: 0, emissive: 0xffcf94, emissiveIntensity: kind === 'shop' ? 1.05 : 1.15 });
  m.name = 'MAT_D_RoomGlassLit'; m.userData.look = true; m.userData.enhanced = true; m.userData.lamp = m.emissiveIntensity;
  const acc = { value: new THREE.Color(accent) }, room = { value: new THREE.Vector3(w, h, d) };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { fcTop: LOOK.skyTop, fcMid: LOOK.skyMid, fcAcc: acc, fcRoom: room, fcKind: { value: id }, fcHi: HI });
    sh.vertexShader = 'varying vec3 fcW; varying vec3 fcN; varying vec2 fcUv;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n  fcW = (modelMatrix * vec4(transformed, 1.0)).xyz; fcN = mat3(modelMatrix) * objectNormal; fcUv = uv;');
    sh.fragmentShader = sh.fragmentShader.replace('void main() {', ROOM_HEAD + 'void main() {')
      .replace('#include <opaque_fragment>', '{ float rf; vec3 rm = fcShade(rf); outgoingLight = rm + reflectedLight.directSpecular; }\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => 'fc-room';
  NIGHT_WINDOWS.push({ district, key, kind, mat: m, base: m.emissiveIntensity });
  return m;
}

// ------------------------------------------------------------------------------------- buffers
class Batch {
  constructor() { this.m = new Map(); }
  b(mat) { let b = this.m.get(mat); if (!b) this.m.set(mat, b = { p: [], n: [], t: [] }); return b; }
  flush(root) {
    for (const [mat, b] of this.m) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(b.t, 2));
      root.add(new THREE.Mesh(g, mat));
    }
    this.m.clear();
  }
}
let roomId = 0;
/** One wall seen from outside: u runs along it, v up, d out of it. (cx, cz) is the middle of its foot in world space. */
class Face {
  constructor(batch, cx, cz, nx, nz, len) { this.B = batch; this.nx = nx; this.nz = nz; this.ux = nz; this.uz = -nx; this.ox = cx - this.ux * len / 2; this.oz = cz - this.uz * len / 2; this.len = len; }
  v(b, u, v, d, nu, nv, nd, tu, tv) { b.p.push(this.ox + this.ux * u + this.nx * d, v, this.oz + this.uz * u + this.nz * d); b.n.push(this.ux * nu + this.nx * nd, nv, this.uz * nu + this.nz * nd); b.t.push(tu, tv); }
  quad(mat, P, n, T) { const b = this.B.b(mat); for (const i of [0, 1, 2, 0, 2, 3]) this.v(b, ...P[i], ...n, ...T[i]); }
  /** a box standing on the wall; its hidden back is left out */
  box(mat, u0, u1, v0, v1, d0, d1) {
    this.quad(mat, [[u0, v0, d1], [u1, v0, d1], [u1, v1, d1], [u0, v1, d1]], [0, 0, 1], [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]);
    this.quad(mat, [[u0, v0, d0], [u0, v0, d1], [u0, v1, d1], [u0, v1, d0]], [-1, 0, 0], [[d0, v0], [d1, v0], [d1, v1], [d0, v1]]);
    this.quad(mat, [[u1, v0, d1], [u1, v0, d0], [u1, v1, d0], [u1, v1, d1]], [1, 0, 0], [[d1, v0], [d0, v0], [d0, v1], [d1, v1]]);
    this.quad(mat, [[u0, v1, d1], [u1, v1, d1], [u1, v1, d0], [u0, v1, d0]], [0, 1, 0], [[u0, d1], [u1, d1], [u1, d0], [u0, d0]]);
    if (v0 > 0.3) this.quad(mat, [[u0, v0, d0], [u1, v0, d0], [u1, v0, d1], [u0, v0, d1]], [0, -1, 0], [[u0, d0], [u1, d0], [u1, d1], [u0, d1]]);
  }
  glass(mat, u0, u1, v0, v1, d, x0 = 0, y0 = 0) { const o = (roomId = (roomId + 1) % 200) * 64 + x0, w = u1 - u0, h = v1 - v0; this.quad(mat, [[u0, v0, d], [u1, v0, d], [u1, v1, d], [u0, v1, d]], [0, 0, 1], [[o, y0], [o + w, y0], [o + w, y0 + h], [o, y0 + h]]); }
  /** a part from the kit, stretched by (sx, sy, sz) */
  part(mat, name, u, v, d, sx = 1, sy = 1, sz = 1) {
    const k = kit && kit[name]; if (!k) return; const b = this.B.b(mat);
    for (let i = 0; i < k.c * 3; i += 3) { const nu = k.n[i] / sx, nv = k.n[i + 1] / sy, nd = k.n[i + 2] / sz, l = Math.hypot(nu, nv, nd) || 1, x = k.p[i] * sx, y = k.p[i + 1] * sy, z = k.p[i + 2] * sz; this.v(b, u + x, v + y, d + z, nu / l, nv / l, nd / l, u + x, v + y + z); }
  }
  /** a moulding along the wall (a plain ledge if the kit is missing) */
  run(mat, name, u0, u1, v, d = 0, sy = 1, sz = 1) { if (kit && kit[name]) this.part(mat, name, (u0 + u1) / 2, v, d, u1 - u0, sy, sz); else this.box(mat, u0, u1, v, v + 0.2 * sy, d, d + 0.2 * sz); }
}

// ------------------------------------------------------------------------------------- walls
function upperWindows(F, o) {   // brick and stone: piers and bands stand proud of the glass, so every window sits in a real opening
  const { len } = F, { gh, fh, floors, wall, trim, frame, room, style, ornate, front } = o, H = gh + (floors - 1) * fh;
  const n = Math.max(1, Math.floor((len - 1.2) / 3.2)), bay = len / n, ww = 1.6, out = 0.26;
  for (let i = 0; i <= n; i++) F.box(wall, i ? i * bay - (bay - ww) / 2 : 0, i < n ? i * bay + (bay - ww) / 2 : len, gh, H, 0, out);
  for (let f = 1; f < floors; f++) {
    const y = gh + (f - 1) * fh, v0 = y + 0.75, v1 = y + 2.85;
    for (let i = 0; i < n; i++) {
      const c = (i + 0.5) * bay, a = c - ww / 2, b = c + ww / 2;
      F.box(wall, a, b, y, v0, 0, out - 0.06); F.box(wall, a, b, v1, y + fh, 0, out - 0.06);
      F.glass(room, a, b, v0, v1, 0.04, 0.25, 0.45);
      F.box(frame, c - 0.03, c + 0.03, v0, v1, 0.04, 0.1); F.box(frame, a, b, v0 + 1.25, v0 + 1.32, 0.04, 0.11);
      F.run(trim, 'sill', a - 0.14, b + 0.14, v0 - 0.12, out - 0.06, 1, 0.9);
      if (front || ornate) { if (ornate && f < 4) F.run(trim, 'hood', a - 0.18, b + 0.18, v1, out - 0.06); else F.box(trim, a - 0.12, b + 0.12, v1, v1 + 0.2, out - 0.08, out + 0.05); }
      if (o.balcony && front && f > 1 && f % 2 === 0 && i % 2 === 1) { F.part(trim, 'balcony_slab', c, y + 0.6, out); F.part(frame, 'balcony_rail', c, y + 0.6, out); }
    }
    if (style === 'stone' && f === 1 && floors > 3) F.run(trim, 'belt', 0, len, y + fh - 0.2, out - 0.04);
  }
  if (ornate && front) for (let i = 0; i <= n; i += 2) { const c = Math.min(len - 0.35, Math.max(0.35, i * bay)); F.box(trim, c - 0.3, c + 0.3, gh + 0.3, H - 1.1, out - 0.04, out + 0.12); F.part(trim, 'capital', c, H - 1.2, out); }
  // cornice on brackets
  F.run(trim, 'belt', 0, len, gh - 0.12, out - 0.12, 1.2, 1.1);
  F.run(trim, 'cornice', -0.3, len + 0.3, H - 0.62, out - 0.06, 1, ornate ? 1.35 : 1);
  if (front) for (let u = 0.5; u < len; u += ornate ? 1.0 : 1.6) F.part(trim, 'bracket', u, H - 0.86, out - 0.06, 1, 0.8, ornate ? 1.3 : 0.95);
}
function curtainWall(F, o) {   // glass towers: one sheet of rooms, slim fins and floor lines
  const { len } = F, { gh, fh, floors, steel, trim, room, front } = o, H = gh + (floors - 1) * fh, n = Math.max(2, Math.round(len / 1.5));
  F.glass(room, 0.3, len - 0.3, gh, H, 0.05);
  for (let i = 0; i <= n; i++) { const u = 0.3 + (len - 0.6) * i / n, big = i % 4 === 0; F.box(steel, u - (big ? 0.09 : 0.03), u + (big ? 0.09 : 0.03), gh, H + (big && front ? 0.9 : 0), 0.05, big ? 0.42 : 0.16); }
  for (let f = 1; f < floors; f++) F.box(steel, 0, len, gh + f * fh - 0.09, gh + f * fh + 0.09, 0.05, 0.22);
  F.box(trim, 0, len, gh - 0.3, gh + 0.12, 0, 0.36);
  F.box(steel, -0.1, len + 0.1, H - 0.05, H + 0.55, -0.1, 0.32);
}
function shopfront(F, o) {   // big panes with a shop behind, a stone base, slim posts, a lit doorway
  const { len } = F, { shop, wall, frame, trim, awning, white, door, style } = o, c = len / 2, n = Math.max(2, Math.round((len - 2) / 4)), bay = len / n;
  F.glass(shop, 0.5, len - 0.5, 0.5, 3.35, 0.05, 0, 0.2);
  F.box(trim, 0, c - 1.1, 0, 0.55, 0, 0.16); F.box(trim, c + 1.1, len, 0, 0.55, 0, 0.16);
  for (let i = 0; i <= n; i++) { const u = Math.min(len - 0.3, Math.max(0.3, i * bay)); if (Math.abs(u - c) < 1.5) continue; F.box(style === 'glass' ? frame : wall, u - 0.28, u + 0.28, 0, 3.45, 0, 0.2); F.box(trim, u - 0.34, u + 0.34, 3.2, 3.42, 0.1, 0.25); }
  for (let u = bay / 2; u < len; u += bay) if (Math.abs(u - c) > 1.4) F.box(frame, u - 0.035, u + 0.035, 0.55, 3.35, 0.05, 0.12);
  F.box(frame, 0.5, len - 0.5, 2.6, 2.68, 0.05, 0.12);
  F.box(wall, 0, len, 3.38, 4.4, 0, 0.18);
  // double door with tall glass, handles and a step
  for (const s of [-1, 1]) { F.box(frame, c + s * 1.12 - 0.1, c + s * 1.12 + 0.1, 0, 2.75, 0, 0.24); F.box(door, c + (s < 0 ? -1.02 : 0.02), c + (s < 0 ? -0.02 : 1.02), 0.1, 2.6, 0.05, 0.13); F.glass(shop, c + (s < 0 ? -0.9 : 0.14), c + (s < 0 ? -0.14 : 0.9), 0.4, 2.45, 0.135, 0.6, 0.2); F.box(white, c + s * 0.1 - 0.02, c + s * 0.1 + 0.02, 0.95, 1.6, 0.13, 0.2); }
  F.box(frame, c - 1.22, c + 1.22, 2.6, 2.78, 0, 0.24);
  // awnings: striped cloth with a hanging edge, one per bay
  for (let i = 0; i < n; i++) {
    const a = i * bay + 0.35, w = bay - 0.7, k = Math.max(4, Math.round(w / 0.45)), y0 = 3.42, y1 = 2.86, D = 1.25;
    for (let j = 0; j < k; j++) {
      const m = j % 2 ? white : awning, x0 = a + w * j / k, x1 = a + w * (j + 1) / k, nl = Math.hypot(y0 - y1, D);
      F.quad(m, [[x0, y1, D], [x1, y1, D], [x1, y0, 0.18], [x0, y0, 0.18]], [0, D / nl, (y0 - y1) / nl], [[x0, 0], [x1, 0], [x1, 1], [x0, 1]]);
      F.quad(m, [[x0, y0 - 0.03, 0.18], [x1, y0 - 0.03, 0.18], [x1, y1 - 0.03, D], [x0, y1 - 0.03, D]], [0, -1, 0], [[x0, 0], [x1, 0], [x1, 1], [x0, 1]]);
      F.quad(m, [[x0, y1 - 0.2, D], [x1, y1 - 0.2, D], [x1, y1, D], [x0, y1, D]], [0, 0, 1], [[x0, 0], [x1, 0], [x1, 0.2], [x0, 0.2]]);
    }
  }
}

/**
 * Dress one building. b: its plan entry; box: { x, z, hx, hz, H, gh, fh } in world metres; side: +1 when it stands east of the avenue.
 * mats: { wall, trim, frame, steel, door, awning, white, roof, wood }. Adds a few meshes to root.
 */
export function dressBuilding(root, district, b, box, side, mats) {
  const B = new Batch(), glassy = b.style === 'glass', { x, z, hx, hz, H, gh, fh } = box;
  const room = roomMaterial(glassy ? 'office' : 'home', glassy ? b.color : 0xb08a5a, district, b.key), shop = roomMaterial('shop', b.awning, district, b.key);
  const o = { ...mats, gh, fh, floors: b.floors, style: b.style, ornate: b.ornate, room, shop, balcony: /lofts|residences/.test(b.key) };
  const front = new Face(B, x - side * hx, z, -side, 0, hz * 2), ends = [-1, 1].map((e) => new Face(B, x, z + e * hz, 0, e, hx * 2));
  shopfront(front, o);
  for (const F of [front, ...ends]) (glassy ? curtainWall : upperWindows)(F, { ...o, front: F === front });
  for (const F of ends) F.box(mats.trim, 0, F.len, 0, 0.55, 0, 0.12);
  for (let u = front.len / 2 - 3; u <= front.len / 2 + 3.1; u += 2) if (!glassy) front.part(mats.frame, 'goose', u, 5.08, 0.2, 1, 1, 1);
  // rooftop: parapet, gravel, machines, a water tank on the brick buildings, a balustrade on the grand ones
  const R = new Face(B, x, z + hz, 0, 1, hx * 2), W = hx * 2, D = -hz * 2, V = R.box.bind(R);
  V(mats.roof, 0.1, W - 0.1, H, H + 0.05, D + 0.1, -0.1);
  if (!glassy) { V(mats.wall, 0, W, H, H + 0.8, D, D + 0.25); V(mats.wall, 0, W, H, H + 0.8, -0.25, 0); V(mats.wall, 0, 0.25, H, H + 0.8, D, 0); V(mats.wall, W - 0.25, W, H, H + 0.8, D, 0); }
  if (b.ornate) for (const F of [front]) { for (let u = 0.3; u < F.len; u += 0.42) F.part(mats.trim, 'baluster', u, H + 0.1, 0.12, 1.3, 1.25, 1.3); F.box(mats.trim, 0, F.len, H + 0.92, H + 1.08, -0.05, 0.3); }
  const r = (k) => { const s = Math.sin((b.y0 + 13) * 12.9898 + k * 78.233) * 43758.5453; return s - Math.floor(s); };
  for (let k = 0; k < (glassy ? 3 : 2); k++) R.part(mats.steel, 'ac_body', W * (0.3 + 0.4 * r(k)), H, D * (0.18 + 0.3 * k), 1.1, 1.1, 1.1);
  for (let k = 0; k < 3; k++) R.part(mats.steel, 'vent', W * (0.15 + 0.7 * r(k + 5)), H, D * (0.12 + 0.28 * k));
  V(mats.wall, W * 0.55, W * 0.55 + 3.2, H, H + 2.7, D * 0.62 - 2.6, D * 0.62);
  if (b.style === 'brick') { const u = W * (side > 0 ? 0.28 : 0.72), d = D * 0.78; R.part(mats.wood, 'tank_wood', u, H, d); R.part(mats.steel, 'tank_metal', u, H, d); }
  if (glassy && b.floors > 6) { V(mats.steel, W / 2 - 0.08, W / 2 + 0.08, H, H + 9, D / 2, D / 2 + 0.16); V(mats.steel, W * 0.2, W * 0.8, H, H + 3.2, D * 0.75, D * 0.35); }
  B.flush(root);
}
/** a plain background block: windows on one wall */
export function dressBlock(root, id, key, color, x, z, nx, nz, len, H, mats) {
  const B = new Batch(), F = new Face(B, x, z, nx, nz, len), fh = 3.5, floors = Math.max(2, Math.floor((H - 4.4) / fh) + 1);
  const room = roomMaterial('home', color, id, key);
  F.box(mats.trim, 0, len, 0, 0.55, 0, 0.12);
  upperWindows(F, { ...mats, gh: H - (floors - 1) * fh, fh, floors, style: 'brick', room, front: false });
  B.flush(root);
}

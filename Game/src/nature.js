// REAL — living nature: thick wind-blown grass around the player that parts at their feet, meadow flowers, leafy tree
// crowns with sunlight through them, water that ripples and mirrors the sky, butterflies by day and fireflies at night.
// Everything moves in shaders, so the per-frame cost on the CPU is a handful of numbers.
// Wrapped-patch grass, the push field and the layered water normals follow ideas from threejs-grass-water-shaders (MIT, boona13).
import * as THREE from 'three';
import { LOOK, LK_NOISE } from './lookfx.js';

const v2 = () => ({ value: new THREE.Vector2() }), v3 = () => ({ value: new THREE.Vector3() }), num = (v) => ({ value: v });
const U = { center: v2(), foot: v2(), wake: v2(), field: { value: null }, fieldBox: { value: new THREE.Vector4() }, size: num(26), blade: num(1), night: num(0), sunV: v3(), sunW: v3(), sunC: { value: new THREE.Color() } };
// patch size (m), grass clumps, flowers, share of the leaf cards, flying insects
const LEVEL = { low: null, medium: { size: 17, grass: 2600, flowers: 130, leaf: 0.5, bugs: 12 }, high: { size: 26, grass: 11000, flowers: 420, leaf: 1, bugs: 26 }, ultra: { size: 32, grass: 19000, flowers: 640, leaf: 1, bugs: 34 } };
function lerpSeed(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
const quiet = (m) => { m.frustumCulled = false; m.castShadow = false; m.matrixAutoUpdate = false; m.raycast = () => {}; return m; };

// ---------------------------------------------------------------- where grass may grow: a small map of height + cover
const RES = 512;
function fieldTexture(h, d, box) {
  const data = new Uint16Array(RES * RES * 4), hf = THREE.DataUtils.toHalfFloat;
  for (let i = 0; i < RES * RES; i++) { data[i * 4] = hf(h[i] > -90 ? h[i] : 0); data[i * 4 + 1] = hf(d[i]); }
  const t = new THREE.DataTexture(data, RES, RES, THREE.RGBAFormat, THREE.HalfFloatType);
  t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
  return { tex: t, box };
}
/** bake the map from a built area: grass faces grow grass, anything low lying on top of them (paths, floors, benches) does not */
function bakeField(group, [x0, z0, x1, z1]) {
  const h = new Float32Array(RES * RES).fill(-99), d = new Float32Array(RES * RES), sx = RES / (x1 - x0), sz = RES / (z1 - z0), v = new THREE.Vector3(), P = new Float32Array(9);
  const pass = (grass) => group.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || !o.geometry.attributes.position) return;
    const n = (o.material && o.material.name) || '';
    if (/Grass/.test(n) !== grass || (!grass && /Leaf|Bark/.test(n))) return;
    const p = o.geometry.attributes.position, idx = o.geometry.index, cnt = idx ? idx.count : p.count;
    for (let i = 0; i < cnt; i += 3) {
      for (let k = 0; k < 3; k++) { v.fromBufferAttribute(p, idx ? idx.getX(i + k) : i + k).applyMatrix4(o.matrixWorld); P[k * 3] = (v.x - x0) * sx; P[k * 3 + 1] = v.y; P[k * 3 + 2] = (v.z - z0) * sz; }
      const top = Math.max(P[1], P[4], P[7]); if (!grass && top > 4) continue;
      const ax = P[3] - P[0], az = P[5] - P[2], bx = P[6] - P[0], bz = P[8] - P[2], area = ax * bz - az * bx; if (Math.abs(area) < 1e-6) continue;
      const pad = grass ? 0 : 0.35;
      const u0 = Math.max(0, Math.floor(Math.min(P[0], P[3], P[6]) - pad)), u1 = Math.min(RES - 1, Math.ceil(Math.max(P[0], P[3], P[6]) + pad)), w0 = Math.max(0, Math.floor(Math.min(P[2], P[5], P[8]) - pad)), w1 = Math.min(RES - 1, Math.ceil(Math.max(P[2], P[5], P[8]) + pad));
      for (let w = w0; w <= w1; w++) for (let u = u0; u <= u1; u++) {
        const qx = u + 0.5 - P[0], qz = w + 0.5 - P[2], a = (qx * bz - qz * bx) / area, b = (ax * qz - az * qx) / area;
        if (a < -0.02 || b < -0.02 || a + b > 1.02) continue;
        const y = P[1] + a * (P[4] - P[1]) + b * (P[7] - P[1]), c = w * RES + u;
        if (grass) { if (y > h[c]) { h[c] = y; d[c] = 1; } } else if (d[c] && y > h[c] + 0.01) d[c] = 0;
      }
    }
  });
  group.updateMatrixWorld(true); pass(true); pass(false);
  return fieldTexture(h, d, [x0, z0, x1, z1]);
}

// ---------------------------------------------------------------- the patch around the player
const PATCH = `
  uniform float lkTime, uSize, uBlade, uNight; uniform vec2 uCenter, uFoot, uWake; uniform vec4 uBox; uniform sampler2D uField;
  attribute vec4 aAt;
  ${LK_NOISE}
  // the patch repeats like wallpaper: every clump keeps its own place in the world while the player walks through
  vec2 natPlace(vec2 o){ return o * uSize + floor((uCenter - o * uSize) / uSize + 0.5) * uSize; }
  vec2 natGround(vec2 p){ vec2 t = (p - uBox.xy) / (uBox.zw - uBox.xy); if (t.x < 0.0 || t.y < 0.0 || t.x > 1.0 || t.y > 1.0) return vec2(0.0); return texture2D(uField, t).rg; }
  vec2 natPush(vec2 p, vec2 f, float r){ vec2 a = p - f; float d = length(a); return a / max(d, 0.02) * pow(1.0 - smoothstep(0.0, r, d), 1.5); }
  vec2 natWind(vec2 p){ float g = lk_n(p * 0.09 - vec2(lkTime * 0.55, lkTime * 0.2)); return vec2(0.9, 0.35) * (g * g * 1.1 - 0.12) + 0.09 * vec2(sin(lkTime * 2.6 + p.x * 1.7), cos(lkTime * 2.1 + p.y * 1.9)); }
`;
const patchUniforms = (sh) => Object.assign(sh.uniforms, { lkTime: LOOK.time, uSize: U.size, uBlade: U.blade, uNight: U.night, uCenter: U.center, uFoot: U.foot, uWake: U.wake, uBox: U.fieldBox, uField: U.field, uSunV: U.sunV, uSunC: U.sunC });

function patchMaterial(kind) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, side: THREE.DoubleSide }); m.name = 'NAT_' + kind;
  m.onBeforeCompile = (sh) => {
    patchUniforms(sh);
    sh.vertexShader = PATCH + 'attribute vec2 aTip; varying vec3 natC; varying float natT;\n' + sh.vertexShader
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0, 1.0, 0.0);')
      .replace('#include <begin_vertex>', `
        vec2 wp = natPlace(aAt.xy), gd = natGround(wp); float rnd = lk_h(floor(wp * 7.0) + 0.5), tip = aTip.x;
        float edge = 1.0 - smoothstep(uSize * 0.4, uSize * 0.5, distance(wp, uCenter));
        float clump = lk_n(wp * 0.35), tall = ${kind === 'grass' ? '(0.55 + 0.75 * clump) * (0.75 + 0.5 * rnd)' : '0.85 + 0.4 * rnd'};
        float grow = smoothstep(0.35, 0.9, gd.y) * edge;
        ${kind === 'flower' ? 'grow *= smoothstep(0.5, 0.62, lk_n(wp * 0.16 + 40.0));   // flowers grow in meadows, not everywhere' : ''}
        float cs = cos(aAt.z), sn = sin(aAt.z), hgt = uBlade * tall * grow;
        vec3 q = position; q.xz = mat2(cs, sn, -sn, cs) * q.xz; ${kind === 'grass' ? 'q.xz *= mix(0.6, 1.25, uBlade * 2.0); q.y *= hgt;' : 'q.y *= 0.5 + uBlade * 0.9; q *= grow;'}
        vec2 push = natPush(wp, uFoot, 0.95) + 0.6 * natPush(wp, uWake, 0.8);
        float bend = tip * tip; vec2 lean = natWind(wp) * 0.55 * bend * max(hgt, 0.12) + push * bend * (0.3 + hgt * 0.7);
        q.xz += lean; q.y *= 1.0 - 0.65 * min(1.0, length(push)) * step(0.01, tip);
        vec3 transformed = vec3(wp.x + q.x, gd.x + q.y - (grow < 0.02 ? 3.0 : 0.0), wp.y + q.z);
        natT = tip;
        ${kind === 'grass' ? `float dry = smoothstep(0.45, 0.8, lk_fbm(wp * 0.06));
        natC = mix(vec3(0.03, 0.075, 0.012), vec3(0.085, 0.185, 0.026), tip) * mix(vec3(0.85, 1.0, 0.85), vec3(1.5, 1.2, 0.8), dry) * (0.8 + 0.4 * rnd);`
      : `float pk = floor(lk_n(wp * 0.22 + 9.0) * 4.0 + rnd * 1.7);
        vec3 pet = pk < 1.0 ? vec3(0.62, 0.42, 0.06) : pk < 2.0 ? vec3(0.62, 0.6, 0.54) : pk < 3.0 ? vec3(0.6, 0.13, 0.24) : pk < 4.0 ? vec3(0.32, 0.2, 0.6) : vec3(0.62, 0.24, 0.07);
        natC = aTip.y < 0.5 ? vec3(0.1, 0.22, 0.04) : aTip.y < 1.5 ? pet : vec3(0.55, 0.36, 0.04);`}
      `);
    sh.fragmentShader = 'varying vec3 natC; varying float natT; uniform vec3 uSunV, uSunC;\n' + sh.fragmentShader
      .replace('#include <map_fragment>', 'diffuseColor.rgb = natC;')
      .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;')
      .replace('#include <emissivemap_fragment>', '{ float b = pow(max(dot(normalize(vViewPosition), -uSunV), 0.0), 3.0); totalEmissiveRadiance += natC * uSunC * (0.03 + 0.3 * b) * natT; }   // sunlight glowing through the tips');
  };
  m.customProgramCacheKey = () => 'nat-' + kind;
  return m;
}
function patchMesh(geo, count, mat, rnd) {
  const g = new THREE.InstancedBufferGeometry(); g.index = geo.index; for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]);
  const a = new Float32Array(count * 4); for (let i = 0; i < count; i++) a.set([rnd(), rnd(), rnd() * 6.283, rnd()], i * 4);
  g.setAttribute('aAt', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = 0;
  const m = quiet(new THREE.Mesh(g, mat)); m.receiveShadow = true; return m;
}
/** one clump: five curved blades, two joints each */
function clumpGeometry(rnd) {
  const pos = [], tip = [], idx = [];
  for (let b = 0; b < 5; b++) {
    const a = b * 2.4 + rnd(), r = 0.03 + rnd() * 0.13, ox = Math.cos(a) * r, oz = Math.sin(a) * r, dir = rnd() * 6.28, dx = Math.cos(dir), dz = Math.sin(dir), h = 0.65 + rnd() * 0.45, w = 0.011 + rnd() * 0.007, lean = 0.05 + rnd() * 0.09, n = pos.length / 3;
    for (const [t, ww] of [[0, 1], [0.5, 0.8]]) for (const s of [-1, 1]) { pos.push(ox + s * w * ww * -dz + dx * lean * t * t, h * t, oz + s * w * ww * dx + dz * lean * t * t); tip.push(t, 0); }
    pos.push(ox + dx * lean, h, oz + dz * lean); tip.push(1, 0);
    idx.push(n, n + 1, n + 2, n + 1, n + 3, n + 2, n + 2, n + 3, n + 4);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(pos.length), 3)); g.setAttribute('aTip', new THREE.Float32BufferAttribute(tip, 2)); g.setIndex(idx); return g;
}
/** a stem, two leaves, five petals and a gold middle; aTip.y says which part (0 green, 1 petal, 2 middle) */
function flowerGeometry() {
  const pos = [], tip = [], idx = []; const tri = (pts, t, k) => { const n = pos.length / 3; pts.forEach((p, i) => { pos.push(...p); tip.push(Array.isArray(t) ? t[i] : t, k); }); for (let i = 2; i < pts.length; i++) idx.push(n, n + i - 1, n + i); };
  const H = 0.42; tri([[-0.007, 0, 0], [0.007, 0, 0], [0, H, 0]], [0, 0, 1], 0); tri([[0, 0.08, 0], [0.1, 0.2, 0.03], [0.02, 0.16, 0]], [0, 0.4, 0.3], 0); tri([[0, 0.12, 0], [-0.09, 0.24, -0.04], [-0.02, 0.2, 0]], [0, 0.4, 0.3], 0);
  for (let i = 0; i < 5; i++) { const a = i * 1.2566, p = (r, da, y) => [Math.cos(a + da) * r, H + y, Math.sin(a + da) * r]; tri([[0, H, 0], p(0.05, -0.5, 0.012), p(0.078, 0, 0.022), p(0.05, 0.5, 0.012)], 1, 1); }
  tri([0, 1, 2, 3, 4].map((i) => [Math.cos(i * 1.2566) * 0.02, H + 0.014, Math.sin(i * 1.2566) * 0.02]), 1, 2);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(pos.length), 3)); g.setAttribute('aTip', new THREE.Float32BufferAttribute(tip, 2)); g.setIndex(idx); return g;
}

// ---------------------------------------------------------------- leaves: little painted sprays that make a crown out of a ball
let leafTex = null, leafMat = null;
function leafTexture() {
  if (leafTex) return leafTex;
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), rnd = lerpSeed(5);
  for (let i = 0; i < 34; i++) {
    const a = rnd() * 6.283, r = Math.sqrt(rnd()) * 46, x = 64 + Math.cos(a) * r, y = 64 + Math.sin(a) * r, L = 11 + rnd() * 7, k = Math.round(150 + rnd() * 105);
    g.save(); g.translate(x, y); g.rotate(a + (rnd() - 0.5) * 1.8); g.fillStyle = `rgb(${k},${k},${k})`;
    g.beginPath(); g.moveTo(-L * 0.6, 0); g.quadraticCurveTo(0, -L * 0.55, L, 0); g.quadraticCurveTo(0, L * 0.55, -L * 0.6, 0); g.fill();
    g.strokeStyle = `rgba(${k - 60},${k - 60},${k - 60},.7)`; g.lineWidth = 1; g.beginPath(); g.moveTo(-L * 0.5, 0); g.lineTo(L * 0.8, 0); g.stroke(); g.restore();
  }
  leafTex = new THREE.CanvasTexture(c); leafTex.colorSpace = THREE.SRGBColorSpace; return leafTex;
}
function LEAF() {
  if (leafMat) return leafMat;
  leafMat = new THREE.MeshStandardMaterial({ map: leafTexture(), alphaTest: 0.4, roughness: 0.9, side: THREE.DoubleSide }); leafMat.name = 'NAT_leaves';
  leafMat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { lkTime: LOOK.time, uSunV: U.sunV, uSunC: U.sunC });
    sh.vertexShader = 'attribute vec4 aAt; attribute vec3 aN; attribute vec3 aC; uniform float lkTime; varying vec3 natC;\n' + sh.vertexShader
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normalize(aN + vec3(0.0, 0.25, 0.0));')
      .replace('#include <begin_vertex>', `float ph = dot(aAt.xz, vec2(0.31, 0.23)), gust = 0.6 + 0.4 * sin(lkTime * 0.45 + ph * 0.3);
        vec3 transformed = aAt.xyz + gust * vec3(sin(lkTime * 1.3 + ph) * 0.09, sin(lkTime * 2.3 + ph * 5.0) * 0.03, cos(lkTime * 1.1 + ph) * 0.06);
        natC = aC * (0.62 + 0.38 * clamp(aN.y * 0.5 + 0.6, 0.0, 1.0));`)
      .replace('#include <project_vertex>', `vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.0);
        { float r = aAt.x * 17.0 + aAt.y * 11.0 + sin(lkTime * 1.9 + ph * 7.0) * 0.12, c = cos(r), s = sin(r); mvPosition.xy += mat2(c, s, -s, c) * position.xy * aAt.w * smoothstep(0.8, 1.8, -mvPosition.z); mvPosition.z += aAt.w * 0.45; }   // drawn a little in front of the shady ball, never right in the lens
        gl_Position = projectionMatrix * mvPosition;`);
    sh.fragmentShader = 'varying vec3 natC; uniform vec3 uSunV, uSunC;\n' + sh.fragmentShader
      .replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb *= natC;')
      .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;')
      .replace('#include <emissivemap_fragment>', '{ float b = pow(max(dot(normalize(vViewPosition), -uSunV), 0.0), 2.0); totalEmissiveRadiance += diffuseColor.rgb * vec3(1.15, 1.1, 0.5) * uSunC * (0.03 + 0.34 * b); }   // light coming through the leaves');
  };
  leafMat.customProgramCacheKey = () => 'nat-leaf';
  return leafMat;
}
const leafMeshes = [];
/** cards: [{x,y,z,size,nx,ny,nz,r,g,b}] in random order, so showing the first half still covers every tree evenly */
export function leafCloud(cards) {
  const n = cards.length, g = new THREE.InstancedBufferGeometry(), at = new Float32Array(n * 4), no = new Float32Array(n * 3), co = new Float32Array(n * 3);
  g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(12), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const box = new THREE.Box3(), p = new THREE.Vector3();
  cards.forEach((c, i) => { at.set([c.x, c.y, c.z, c.size], i * 4); no.set([c.nx, c.ny, c.nz], i * 3); co.set([c.r, c.g, c.b], i * 3); box.expandByPoint(p.set(c.x, c.y, c.z)); });
  g.setAttribute('aAt', new THREE.InstancedBufferAttribute(at, 4)); g.setAttribute('aN', new THREE.InstancedBufferAttribute(no, 3)); g.setAttribute('aC', new THREE.InstancedBufferAttribute(co, 3));
  g.boundingSphere = box.getBoundingSphere(new THREE.Sphere()); g.boundingSphere.radius += 2; g.boundingBox = box;
  const m = quiet(new THREE.Mesh(g, LEAF())); m.frustumCulled = true; m.receiveShadow = true; m.name = 'NAT_leaves'; m.userData.full = n; leafMeshes.push(m); setLeafShare(m); return m;
}
let level = 'medium';
const setLeafShare = (m) => { const L = LEVEL[level]; m.visible = !!L; m.geometry.instanceCount = L ? Math.round(m.userData.full * L.leaf) : 0; };
/** cover the round leaf balls of a built area with leaf sprays (the balls stay as the shady inside of the crown) */
function dressLeaves(group, max, [x0, z0, x1, z1]) {
  const rnd = lerpSeed(11), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), e = new THREE.Vector3(), f = new THREE.Vector3(), tiles = new Map(), col = new THREE.Color();
  let total = 0; const T = [];
  group.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || !/(_|^)(Leaf\w?|Hedge)$/.test((o.material && o.material.name) || '')) return;
    const p = o.geometry.attributes.position, idx = o.geometry.index, cnt = idx ? idx.count : p.count;
    for (let i = 0; i < cnt; i += 3) {
      const g = (v, k) => v.fromBufferAttribute(p, idx ? idx.getX(i + k) : i + k).applyMatrix4(o.matrixWorld); g(a, 0); g(b, 1); g(c, 2);
      if (a.x < x0 || a.x > x1 || a.z < z0 || a.z > z1) continue;   // the far-off Club on its hill keeps its simple trees
      const ar = e.subVectors(b, a).cross(f.subVectors(c, a)).length() / 2; if (ar < 1e-5) continue; e.normalize();
      total += ar; T.push([a.x, a.y, a.z, b.x - a.x, b.y - a.y, b.z - a.z, c.x - a.x, c.y - a.y, c.z - a.z, e.x, e.y, e.z, total, o.material.color]);
    }
  });
  if (!T.length) return;
  const n = Math.min(max, Math.round(total * 7));
  for (let i = 0; i < n; i++) {
    const t = rnd() * total; let lo = 0, hi = T.length - 1; while (lo < hi) { const k = (lo + hi) >> 1; if (T[k][12] < t) lo = k + 1; else hi = k; }
    const q = T[lo]; let u = rnd(), v = rnd(); if (u + v > 1) { u = 1 - u; v = 1 - v; } const out = rnd() * 0.28;
    const x = q[0] + u * q[3] + v * q[6] + q[9] * out, y = q[1] + u * q[4] + v * q[7] + q[10] * out, z = q[2] + u * q[5] + v * q[8] + q[11] * out, k = 0.85 + rnd() * 0.5;
    col.copy(q[13]).multiplyScalar(k * 1.5); const low = y < 1.6 ? 0.55 : 1, key = Math.floor(x / 48) + ',' + Math.floor(z / 48);
    if (!tiles.has(key)) tiles.set(key, []); tiles.get(key).push({ x, y, z, size: (0.62 + rnd() * 0.5) * low, nx: q[9], ny: q[10], nz: q[11], r: col.r * (0.9 + rnd() * 0.35), g: col.g, b: col.b * 0.8 });
  }
  for (const cards of tiles.values()) group.add(leafCloud(cards));
}

// ---------------------------------------------------------------- water
let waterMat = null;
function WATER() {
  if (waterMat) return waterMat;
  waterMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: true, side: THREE.DoubleSide,
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), lkTime: LOOK.time, top: LOOK.skyTop, mid: LOOK.skyMid, uSunW: U.sunW, uSunC: U.sunC, uFoot: U.foot, uNight: U.night },
    // uv.x: 0 at the bank, 1 in the middle · uv.y: 0 a stream, 1 a fountain (rings spread from the centre) · aFlow: centre of a fountain, or which way a stream runs
    vertexShader: `attribute vec2 aFlow; varying vec2 vFlow, vUv2; varying vec3 vW;
      #include <fog_pars_vertex>
      void main(){ vUv2 = uv; vFlow = aFlow; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;
      #include <fog_vertex>
      }`,
    fragmentShader: `uniform float lkTime, uNight; uniform vec3 top, mid, uSunW, uSunC; uniform vec2 uFoot; varying vec2 vFlow, vUv2; varying vec3 vW;
      #include <common>
      #include <fog_pars_fragment>
      ${LK_NOISE}
      float wave(vec2 p, vec2 f){ return lk_n(p * 1.6 - f * lkTime * 0.9) * 0.6 + lk_n(p * 3.7 - f * lkTime * 1.5 + 5.0) * 0.28 + lk_n(p * 8.0 + vec2(lkTime * 0.8, -lkTime)) * 0.12; }
      void main(){
        vec2 p = vW.xz, d = p - vFlow; float fountain = vUv2.y, r = length(d);
        vec2 f = mix(vFlow, d / max(r, 0.05) * 0.5, fountain); float e = 0.07, h = wave(p, f);
        vec2 g = vec2(wave(p + vec2(e, 0.0), f) - h, wave(p + vec2(0.0, e), f) - h) / e * 0.13;
        g += fountain * d / max(r, 0.05) * cos(r * 9.0 - lkTime * 7.0) * 0.11 * exp(-r * 0.4);
        vec2 k = p - uFoot; float s = length(k); if (s < 3.0) g += k / max(s, 0.05) * cos(s * 11.0 - lkTime * 9.0) * 0.16 * smoothstep(3.0, 0.2, s);   // rings around wading feet
        vec3 N = normalize(vec3(-g.x, 1.0, -g.y)), V = normalize(cameraPosition - vW), R = reflect(-V, N); R.y = abs(R.y);
        float fr = 0.05 + 0.95 * pow(1.0 - max(dot(N, V), 0.0), 4.0), deep = smoothstep(0.05, 0.9, vUv2.x);
        vec3 sky = mix(mid, top, pow(clamp(R.y * 1.3, 0.0, 1.0), 0.6)); sky = mix(sky, sky * 0.35 + vec3(0.03, 0.05, 0.03), smoothstep(0.22, 0.0, R.y) * 0.7);
        vec3 body = mix(vec3(0.16, 0.3, 0.24), vec3(0.03, 0.14, 0.19), deep) * (0.12 + dot(uSunC, vec3(0.33)) * 0.5);
        vec3 c = mix(body, sky, clamp(fr + 0.12, 0.0, 1.0)) + uSunC * pow(max(dot(N, normalize(V + uSunW)), 0.0), 240.0) * 1.4;
        float n = lk_n(p * 5.0 - f * lkTime * 1.6), foam = smoothstep(0.3, 0.0, vUv2.x + (n - 0.5) * 0.3) * smoothstep(0.35, 0.75, n + 0.15);
        foam = max(foam, fountain * smoothstep(0.42, 0.0, abs(r - 1.35) + n * 0.35));   // where the jets land
        c = mix(c, vec3(0.75, 0.82, 0.84) * (0.2 + 0.55 * dot(uSunC, vec3(0.33))), foam * 0.75);
        gl_FragColor = vec4(c, max(mix(0.45, 0.9, deep) * smoothstep(0.0, 0.08, vUv2.x + 0.06 * n), max(foam * 0.8, fr * 0.8)));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }` });
  waterMat.name = 'NAT_water'; return waterMat;
}
const waterMesh = (pos, uv, flow, idx) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aFlow', new THREE.Float32BufferAttribute(flow, 2)); g.setIndex(idx); const m = new THREE.Mesh(g, WATER()); m.name = 'NAT_water'; m.renderOrder = 1; m.raycast = () => {}; return m; };
/** a stream along points [{x, z, y, w}] (world space, w = half width) */
export function stream(pts) {
  const pos = [], uv = [], flow = [], idx = [];
  pts.forEach((p, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], L = Math.hypot(b.x - a.x, b.z - a.z) || 1, dx = (b.x - a.x) / L, dz = (b.z - a.z) / L, end = i === 0 || i === pts.length - 1 ? 0 : 1;
    for (const [s, e] of [[-1, 0], [0, 1], [1, 0]]) { pos.push(p.x - dz * p.w * s, p.y, p.z + dx * p.w * s); uv.push(e * end, 0); flow.push(dx, dz); }
    if (i) { const n = i * 3; for (const k of [0, 1]) idx.push(n - 3 + k, n + k, n - 2 + k, n - 2 + k, n + k, n + 1 + k); }
  });
  return waterMesh(pos, uv, flow, idx);
}
/** a round pool; jets = height of the spout (0: a still pond) */
export function pool(x, y, z, r, spout = 0) {
  const G = new THREE.Group(), pos = [x, y, z], uv = [1, spout ? 1 : 0], flow = spout ? [x, z] : [0.12, 0.05], idx = [], N = 40;
  for (let ring = 1; ring <= 2; ring++) for (let i = 0; i <= N; i++) { const a = i / N * Math.PI * 2, wob = spout ? 1 : 1 + 0.09 * Math.sin(a * 3 + 1) + 0.05 * Math.sin(a * 5), q = r * ring / 2 * wob; pos.push(x + Math.cos(a) * q, y, z + Math.sin(a) * q); uv.push(ring === 2 ? 0 : 0.75, spout ? 1 : 0); flow.push(...(spout ? [x, z] : [0.12, 0.05])); }
  for (let i = 0; i < N; i++) { idx.push(0, i + 2, i + 1); const a = i + 1, b = a + N + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  G.add(waterMesh(pos, uv, flow, idx)); if (spout) G.add(jets(x, y, z, spout, Math.min(1.35, r * 0.55))); G.name = 'NAT_pool'; return G;
}
let jetMat = null;
function jets(x, y, z, top, reach) {
  if (!jetMat) jetMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { lkTime: LOOK.time, uSunC: U.sunC, mid: LOOK.skyMid },
    vertexShader: `uniform float lkTime; varying vec2 vU; varying float vI; attribute float aI; void main(){ vU = uv; vI = aI; vec3 p = position; p.y += sin(lkTime * 9.0 + aI * 2.0 + uv.y * 14.0) * 0.02 * uv.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
    fragmentShader: `uniform float lkTime; uniform vec3 uSunC, mid; varying vec2 vU; varying float vI; ${LK_NOISE}
      void main(){ float n = lk_n(vec2(vU.x * 3.0 + vI * 7.0, vU.y * 9.0 - lkTime * 6.0)), side = 1.0 - abs(vU.x * 2.0 - 1.0);
      float a = smoothstep(0.0, 0.5, side) * mix(0.75, 0.35, vU.y) * smoothstep(0.15 + vU.y * 0.35, 0.8, n + 0.35);
      gl_FragColor = vec4(mix(mid, vec3(1.0), 0.4) * (0.2 + 0.55 * dot(uSunC, vec3(0.33))), a);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }` });
  const pos = [], uv = [], ai = [], idx = [], S = 9;
  for (let j = 0; j < 10; j++) for (const cross of [0, 1]) { const a = j / 10 * Math.PI * 2, dx = Math.cos(a), dz = Math.sin(a), n0 = pos.length / 3;
    for (let i = 0; i <= S; i++) { const t = i / S, r = 0.12 + reach * t, h = top + 1.5 * t - (top + 1.5) * t * t, w = 0.035 + 0.05 * t; for (const s of [-1, 1]) { pos.push(x + dx * r - (cross ? 0 : dz * w * s), y + h + (cross ? w * s : 0), z + dz * r + (cross ? 0 : dx * w * s)); uv.push(s < 0 ? 0 : 1, t); ai.push(j); }
      if (i) { const n = n0 + i * 2; idx.push(n - 2, n - 1, n, n - 1, n + 1, n); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aI', new THREE.Float32BufferAttribute(ai, 1)); g.setIndex(idx);
  const m = new THREE.Mesh(g, jetMat); m.renderOrder = 2; m.raycast = () => {}; return m;
}

// ---------------------------------------------------------------- butterflies by day, fireflies after dark
function insects(max, rnd) {
  const g = new THREE.InstancedBufferGeometry(), at = new Float32Array(max * 4); for (let i = 0; i < max; i++) at.set([rnd(), rnd(), rnd() * 6.283, rnd()], i * 4);
  g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -0.045, 0, 0, 0.05, 0.085, 0, 0.055, 0.075, 0, -0.06, 0, 0, -0.045, 0, 0, 0.05, -0.085, 0, 0.055, -0.075, 0, -0.06], 3)); g.setIndex([0, 1, 2, 0, 2, 3, 4, 6, 5, 4, 7, 6]);
  g.setAttribute('aAt', new THREE.InstancedBufferAttribute(at, 4)); g.instanceCount = 0;
  const m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false, uniforms: { lkTime: LOOK.time, uSize: U.size, uBlade: U.blade, uNight: U.night, uCenter: U.center, uFoot: U.foot, uWake: U.wake, uBox: U.fieldBox, uField: U.field, uSunC: U.sunC },
    vertexShader: PATCH + `varying vec3 vC; varying vec2 vP;
      void main(){ vec2 h = natPlace(aAt.xy); float a = aAt.z, t = lkTime * (0.5 + aAt.w * 0.4) + a * 9.0, on = step(0.5, natGround(h).y) * step(aAt.w, 0.8);
        vec3 c = vec3(h.x + sin(t) * 1.3 + sin(t * 2.3 + a) * 0.5, natGround(h).x + 0.75 + 0.35 * sin(t * 1.7 + a) + 0.5 * aAt.w, h.y + cos(t * 0.8) * 1.3); vP = vec2(position.x / 0.085, position.z / 0.06);
        if (uNight > 0.5) { vec4 mv = viewMatrix * vec4(c, 1.0); mv.xy += vP * 0.09 * on; vC = vec3(0.9, 1.0, 0.25) * 2.6 * pow(max(sin(t * 1.4), 0.0), 3.0); gl_Position = projectionMatrix * mv; return; }
        float flap = sin(lkTime * 16.0 + a * 5.0) * 1.1, yaw = atan(cos(t), -sin(t) * 0.8); vec3 q = vec3(position.x * cos(flap), abs(position.x) * sin(flap), position.z) * on;
        q.xz = mat2(cos(yaw), sin(yaw), -sin(yaw), cos(yaw)) * q.xz; vC = aAt.w < 0.3 ? vec3(0.7, 0.33, 0.05) : aAt.w < 0.55 ? vec3(0.65, 0.6, 0.35) : vec3(0.2, 0.36, 0.7); gl_Position = projectionMatrix * viewMatrix * vec4(c + q, 1.0); }`,
    fragmentShader: `uniform float uNight; uniform vec3 uSunC; varying vec3 vC; varying vec2 vP; void main(){ if (uNight > 0.5) { float g = max(0.0, 1.0 - length(vP)); gl_FragColor = vec4(vC, g * g * min(1.0, vC.g)); } else { vec2 w = vec2(abs(vP.x), vP.y); if (length(w - vec2(0.5, 0.38)) > 0.56 && length(w - vec2(0.4, -0.45)) > 0.42) discard; float rim = smoothstep(0.72, 0.9, max(abs(vP.x), abs(vP.y))); gl_FragColor = vec4(mix(vC, vec3(0.03), rim) * (0.25 + 0.5 * dot(uSunC, vec3(0.33))), 1.0); }
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
  return quiet(new THREE.Mesh(g, m));
}

// ---------------------------------------------------------------- the one object the game talks to
export class Nature {
  constructor(engine) {
    this.engine = engine; this.areas = {}; this.group = new THREE.Group(); this.group.name = 'NATURE'; const rnd = lerpSeed(21), M = LEVEL.ultra;
    this.grass = patchMesh(clumpGeometry(rnd), M.grass, patchMaterial('grass'), rnd); this.flowers = patchMesh(flowerGeometry(), M.flowers, patchMaterial('flower'), rnd); this.bugs = insects(M.bugs, rnd);
    this.group.add(this.grass, this.flowers, this.bugs); engine.scene.add(this.group); this.wake = new THREE.Vector2(); this.dir = new THREE.Vector3(); this.q = null; this.key = null;
  }
  /** an area made of meshes (city, districts): box = [x0, z0, x1, z1] in the world */
  addArea(key, group, box, { blade = 0.2, fountain = null, leaves = 14000 } = {}) {
    group.updateMatrixWorld(true); this.areas[key] = { ...bakeField(group, box), blade };
    dressLeaves(group, leaves, box); if (fountain) group.add(pool(...fountain));
  }
  /** an area described by functions (the countryside) */
  addTerrain(key, box, heightAt, coverAt, blade = 0.42) {
    const h = new Float32Array(RES * RES), d = new Float32Array(RES * RES), [x0, z0, x1, z1] = box;
    for (let w = 0; w < RES; w++) for (let u = 0; u < RES; u++) { const x = x0 + (u + 0.5) / RES * (x1 - x0), z = z0 + (w + 0.5) / RES * (z1 - z0); h[w * RES + u] = heightAt(x, z); d[w * RES + u] = coverAt(x, z); }
    this.areas[key] = { ...fieldTexture(h, d, box), blade };
  }
  /** key: which area the player stands in (null indoors); P: the player's plan position (y grows north, so world z = -y) */
  update(dt, key, P) {
    const E = this.engine, sun = E.sun; U.sunC.value.copy(sun.color).multiplyScalar(sun.intensity / 2.6);
    U.sunW.value.copy(E.skyUniforms.sunDir.value).normalize(); U.sunV.value.copy(U.sunW.value).transformDirection(E.camera.matrixWorldInverse);
    if (E.quality !== this.q) { this.q = level = E.quality; for (const m of leafMeshes) setLeafShare(m); const L = LEVEL[level]; if (L) { U.size.value = L.size; this.grass.geometry.instanceCount = L.grass; this.flowers.geometry.instanceCount = L.flowers; this.bugs.geometry.instanceCount = L.bugs; } }
    const A = key && LEVEL[level] ? this.areas[key] : null; this.group.visible = !!A; if (!A) return;
    U.field.value = A.tex; U.fieldBox.value.fromArray(A.box); U.blade.value = A.blade;
    const night = E.skyUniforms.stars.value; U.night.value = night > 0.4 ? 1 : 0;
    U.foot.value.set(P.x, -P.y); if (this.wake.distanceTo(U.foot.value) > 6) this.wake.copy(U.foot.value); this.wake.lerp(U.foot.value, Math.min(1, dt * 1.6)); U.wake.value.copy(this.wake);
    E.camera.getWorldDirection(this.dir); this.dir.y = 0; this.dir.normalize(); const f = U.size.value * 0.16; U.center.value.set(P.x + this.dir.x * f, -P.y + this.dir.z * f);   // most of the patch lies where you look
  }
}

// REAL — story spaces built in-engine: The Club (prologue / invitation) and the wilderness (Chapter 1 / epilogue).
import * as THREE from 'three';
import { P2W } from './world.js';
import { leafCloud, stream, pool } from './nature.js';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { LK_NOISE } from './lookfx.js';

// ---------------------------------------------------------------------------------------- helpers
export function textTexture(lines, { w = 512, h = 256, bg = '#155a2e', fg = '#ffffff', border = '#ffffff', font = 'bold 56px "Barlow Condensed", Arial', arrow = null, wood = false } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  if (wood) {
    g.fillStyle = '#7a5230'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 40; i++) { g.strokeStyle = `rgba(40,20,5,${Math.random() * 0.25})`; g.beginPath(); const y = Math.random() * h; g.moveTo(0, y); g.bezierCurveTo(w / 3, y + 6, 2 * w / 3, y - 6, w, y); g.stroke(); }
  } else { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = border; g.lineWidth = 8; g.strokeRect(10, 10, w - 20, h - 20); }
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = font;
  const lh = h / (lines.length + (arrow ? 1 : 0) + 0.6);
  lines.forEach((l, i) => g.fillText(l, w / 2, lh * (i + 0.8)));
  if (arrow) { g.font = 'bold 80px Arial'; g.fillText(arrow, w / 2, lh * (lines.length + 0.85)); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

function signPost(text, x, y, rot, opts = {}) {
  const g = new THREE.Group();
  const pw = opts.pw || 2.4, ph = opts.ph || 1.2, height = opts.height || 2.4;
  const poleMat = new THREE.MeshStandardMaterial({ color: opts.wood ? 0x5a3a20 : 0x8a8f99, metalness: opts.wood ? 0 : 0.6, roughness: 0.5 });
  for (const dx of opts.twoPoles === false ? [0] : [-pw * 0.35, pw * 0.35]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, height + ph / 2, 8), poleMat);
    p.position.set(dx, (height + ph / 2) / 2, -0.05); g.add(p);
  }
  const tex = textTexture(text, opts);
  const board = new THREE.Mesh(new THREE.BoxGeometry(pw, ph, 0.06), [poleMat, poleMat, poleMat, poleMat, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6 }), new THREE.MeshStandardMaterial({ color: 0x3a3f4a })]);
  board.position.y = height; g.add(board);
  g.position.copy(P2W(x, y, 0)); g.rotation.y = rot;
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}

function segDist(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / L));
  return Math.hypot(px - (ax + dx * t), py - (ay + dy * t));
}
function polyDist(px, py, pts) { let d = 1e9; for (let i = 0; i < pts.length - 1; i++) d = Math.min(d, segDist(px, py, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1])); return d; }

function ribbon(pts, width, mat, yOff = 0.03, heightFn) {
  // smooth polyline -> strip mesh following the terrain
  const curve = new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, 0, y)), false, 'centripetal');
  const N = Math.max(20, Math.round(curve.getLength() / 2));
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N, p = curve.getPoint(t), d = curve.getTangent(t);
    const nx = -d.z, ny = d.x, L = Math.hypot(nx, ny);
    for (const s of [-1, 1]) {
      const x = p.x + nx / L * width / 2 * s, y = p.z + ny / L * width / 2 * s;
      const w = P2W(x, y, (heightFn ? heightFn(x, y) : 0) + yOff);
      pos.push(w.x, w.y, w.z); uv.push(s < 0 ? 0 : 1, t * curve.getLength() / width);
    }
    if (i < N) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat); m.receiveShadow = true;
  return { mesh: m, curve };
}

// ---------------------------------------------------------------------------------------- wilderness
export const WILD = {
  start: { x: 0, y: -402 }, fork: { x: 0, y: -330 }, join: { x: 0, y: -128 }, edge: -84,
  road: [[0, -418], [0, -330], [28, -292], [38, -225], [26, -165], [0, -128], [0, -82]],
  trail: [[0, -330], [-14, -282], [-9, -232], [-3, -178], [0, -128]],
  creekY: -250,
  bounds: { x0: -150, x1: 150, y0: -425, y1: -80 },
};

export function wildHeight(x, y) {
  if (y > WILD.edge - 4) return 0.0;
  const dRoad = Math.min(polyDist(x, y, WILD.road), polyDist(x, y, WILD.trail));
  const flat = THREE.MathUtils.smoothstep(dRoad, 5, 22);
  const edgeBlend = THREE.MathUtils.smoothstep(WILD.edge - y, 4, 40);
  const hills = 2.4 * Math.sin(x * 0.045 + 1.3) * Math.cos(y * 0.031) + 4.5 * Math.sin(x * 0.012 - y * 0.009) + 1.2 * Math.sin(x * 0.11) * Math.sin(y * 0.09);
  const bowl = Math.max(0, Math.abs(x) - 60) * 0.12;
  const wet = creekDist(x, y);
  return Math.max(0, (hills + 3.5 + bowl) * flat * edgeBlend) * THREE.MathUtils.smoothstep(wet, 1, 13) - 0.3 * (1 - THREE.MathUtils.smoothstep(wet, -1.2, 0.8)) * THREE.MathUtils.smoothstep(dRoad, 2, 5);
}
// the creek winds in from the west, crosses the trail as a shallow ford and ends in a pond between the trail and the road
export const POND = { x: 11, y: -250, r: 7.5 };
const creekY = (x) => WILD.creekY + 5 * Math.sin((x + 11) * 0.06) * THREE.MathUtils.smoothstep(Math.abs(x + 11), 3, 16) * (x > -11 ? 0 : 1);
const creekW = (x) => 1.5 + 0.45 * Math.sin(x * 0.31);
/** metres from the water's edge (negative: in the water) */
function creekDist(x, y) {
  const pond = Math.hypot(x - POND.x, y - POND.y) - POND.r; if (x > POND.x) return pond;
  return Math.min(pond, Math.hypot(Math.max(0, -118 - x), y - creekY(x)) - creekW(x));
}
/** where the countryside grows tall grass: everywhere but the road, the trail, the wheat and the water */
export function wildNature(nature) {
  const bends = (pts) => new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, 0, y)), false, 'centripetal').getPoints(48).map((p) => [p.x, p.z]), curves = new Map([[WILD.road, bends(WILD.road)], [WILD.trail, bends(WILD.trail)]]);
  const pathDist = (x, y, pts) => { const d = polyDist(x, y, pts); return d > 16 ? d : polyDist(x, y, curves.get(pts)); };   // the paths bend smoothly between their corner points
  nature.addTerrain('wild', [-150, 80, 150, 425], (x, z) => wildHeight(x, -z), (x, z) => {
    const y = -z, S = THREE.MathUtils.smoothstep;
    return S(pathDist(x, y, WILD.road), 3.6, 4.8) * S(pathDist(x, y, WILD.trail), 1.2, 2.1) * S(creekDist(x, y), 0.1, 0.9) * S(-y, 90, 100);
  });
}

// a trunk that flares at the roots and splits into branches; a crown of five soft lobes (points on it carry the leaf sprays)
function trunkGeometry() {
  const parts = [], limb = (r0, r1, L, x, y, z, rx, rz) => { const c = new THREE.CylinderGeometry(r1, r0, L, 7, 3); c.translate(0, L / 2, 0); c.rotateX(rx); c.rotateZ(rz); c.translate(x, y, z); parts.push(c); };
  limb(0.22, 0.13, 3, 0, 0, 0, 0, 0); limb(0.36, 0.17, 0.5, 0, -0.05, 0, 0, 0); limb(0.1, 0.05, 1.7, 0, 1.9, 0, 0.75, 0.2); limb(0.1, 0.05, 1.6, 0, 2.1, 0, -0.55, -0.7); limb(0.09, 0.04, 1.5, 0, 2.3, 0, 0.1, 0.8); return mergeGeometries(parts);
}
function crownGeometry() {
  const pts = [], parts = [[0, 4.3, 0, 1.45], [1.15, 3.5, 0.3, 1.1], [-1.05, 3.6, 0.55, 1.15], [0.15, 3.35, -1.15, 1.05], [0.1, 3.3, 1.2, 0.95]].map(([x, y, z, r]) => {
    for (let i = 0; i < 60; i++) { const v = 1 - 2 * (i + 0.5) / 60, a = i * 2.39996, q = Math.sqrt(1 - v * v), n = [Math.cos(a) * q, v, Math.sin(a) * q], p = [x + n[0] * r, y + n[1] * r * 0.9, z + n[2] * r]; pts.push([...p, ...n]); }
    const b = new THREE.IcosahedronGeometry(r * 0.9, 1); b.deleteAttribute('uv'); b.deleteAttribute('normal'); const w = mergeVertices(b); w.computeVertexNormals(); w.scale(1, 0.9, 1); w.translate(x, y, z); return w; });
  const g = mergeGeometries(parts); g.userData.pts = pts; return g;
}
function rockGeometry() {   // a weathered boulder with moss on its shoulders
  const b = new THREE.IcosahedronGeometry(0.8, 2), p = b.attributes.position, c = []; 
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + 0.16 * Math.sin(x * 5 + 1) * Math.cos(z * 4.3) + 0.1 * Math.sin(y * 7 + x * 3), yy = y * k * (y < 0 ? 0.6 : 0.9); p.setXYZ(i, x * k * 1.1, yy, z * k); const m = THREE.MathUtils.smoothstep(yy + 0.2 * Math.sin(x * 6) * Math.cos(z * 7), 0.3, 0.6), g = 0.2 + 0.06 * Math.sin(x * 9 + y * 13); c.push(g + (0.1 - g) * m, g * 0.98 + (0.19 - g) * m, g * 0.92 + (0.05 - g) * m); }
  b.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); b.computeVertexNormals(); return b;
}
/** rolling wooded hills beyond the fields, so the countryside has a horizon (scenery only; nobody can walk there) */
function farHills() {
  const pos = [], col = [], idx = [], NX = 64, NY = 44, x0 = -560, x1 = 560, y0 = -900, y1 = -90, c = new THREE.Color(), S = THREE.MathUtils.smoothstep;
  const hill = (x, y) => { const out = Math.max(Math.abs(x) - 145, -420 - y, 0); if (out <= 0) return -14;
    const e = wildHeight(THREE.MathUtils.clamp(x, -150, 150), Math.max(y, -424)), n = Math.sin(x * 0.017 + 2) * Math.cos(y * 0.014) + 0.6 * Math.sin(x * 0.034 - y * 0.027) + 0.3 * Math.sin(y * 0.07 + x * 0.05);
    return (e * (1 - S(out, 0, 90)) - 0.6 + S(out, 20, 330) * (46 + 24 * n)) * S(-y, 95, 200); };
  for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) { const x = x0 + (x1 - x0) * i / NX, y = y0 + (y1 - y0) * j / NY, h = hill(x, y), w = P2W(x, y, h); pos.push(w.x, w.y, w.z);
    const f = 0.5 + 0.5 * Math.sin(x * 0.05 + 1) * Math.cos(y * 0.043); c.setHex(0x4a7a32).lerp(new THREE.Color(0x2c4d26), S(h, 6, 45) * 0.8).lerp(new THREE.Color(0xa89a52), f * 0.3); col.push(c.r, c.g, c.b);
    if (i < NX && j < NY) { const a = j * (NX + 1) + i, b = a + NX + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  const G = new THREE.Group(); G.name = 'far-hills'; G.add(new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true })));
  const tg = new THREE.IcosahedronGeometry(1, 0), T = new THREE.InstancedMesh(tg, new THREE.MeshLambertMaterial({ color: 0xffffff }), 1100), m = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(); let n = 0, s = 31; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 6000 && n < 1100; i++) { const x = x0 + r() * (x1 - x0), y = y0 + r() * (y1 - y0), h = hill(x, y); if (h < 3 || Math.sin(x * 0.03) * Math.cos(y * 0.027) + r() * 0.8 < 0.25) continue; const k = 3.5 + r() * 4; m.compose(P2W(x, y, h + k * 0.5), q.identity(), sc.set(k, k * (0.9 + r() * 0.5), k)); T.setMatrixAt(n, m); T.setColorAt(n++, c.setRGB(0.05 + r() * 0.05, 0.13 + r() * 0.05, 0.04)); }
  T.count = n; G.add(T); return G;
}

export function buildWilderness(tex) {
  const g = new THREE.Group(); g.name = 'wilderness';
  const W = 300, H = 345, cx = 0, cy = -252.5;
  const geo = new THREE.PlaneGeometry(W, H, 160, 184); geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position, col = [];
  const cGrass = new THREE.Color(0x4a7a32), cDry = new THREE.Color(0xa89a52), cField = new THREE.Color(0xc9b062), cDark = new THREE.Color(0x355e26);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) + cx, y = -(pos.getZ(i)) + cy;
    const h = wildHeight(x, y);
    const wv = P2W(x, y, h); pos.setXYZ(i, wv.x, wv.y, wv.z);
    // fields: wheat strips east of the road, meadow west, darker in hollows
    const strip = (Math.floor((x + 300) / 9) % 3 === 0) && x > 45 && y < -150 && y > -380;
    const c = strip ? cField.clone() : cGrass.clone().lerp(cDry, THREE.MathUtils.clamp(0.5 + 0.5 * Math.sin(x * 0.05 + y * 0.03), 0, 1) * 0.45);
    c.lerp(cDark, THREE.MathUtils.clamp(0.3 - h * 0.05, 0, 0.3));
    col.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.computeVertexNormals();
  const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * W / 2, uv.getY(i) * H / 2);
  const grassTex = tex.grass.clone(); grassTex.needsUpdate = true; grassTex.repeat.set(1, 1);
  const terrain = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, map: grassTex, roughness: 0.95 }));
  terrain.receiveShadow = true; g.add(terrain);

  const asphalt = new THREE.MeshStandardMaterial({ color: 0x2b2b2e, roughness: 0.95, map: tex.asphalt });
  const dirt = new THREE.MeshStandardMaterial({ color: 0x8a6a45, roughness: 1 });
  const road = ribbon(WILD.road, 6.5, asphalt, 0.04, wildHeight); g.add(road.mesh);
  const line = ribbon(WILD.road, 0.18, new THREE.MeshStandardMaterial({ color: 0xc9a43a, roughness: 0.8 }), 0.055, wildHeight); g.add(line.mesh);
  const trail = ribbon(WILD.trail, 2.2, dirt, 0.05, wildHeight); g.add(trail.mesh);
  // creek across the trail, and the pond it feeds
  { const pts = []; for (let x = -118; x <= POND.x - 4; x += 1.5) pts.push({ x, y: 0.08, z: -creekY(x), w: creekW(x) + 0.35 }); g.add(stream(pts), pool(POND.x, 0.09, -POND.y, POND.r + 0.4)); }
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x8f8d86, roughness: 0.9 });
  for (let i = 0; i < 4; i++) { const s = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 0.25, 8), stoneMat); s.position.copy(P2W(-9.6 + i * 0.3, WILD.creekY - 1.2 + i * 0.8, 0.12)); s.castShadow = true; g.add(s); }

  const colliders = [];
  // fences along Route 1
  const postGeo = new THREE.BoxGeometry(0.12, 1.1, 0.12), railGeo = new THREE.BoxGeometry(0.06, 0.08, 4);
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x6e5236, roughness: 0.9 });
  const posts = new THREE.InstancedMesh(postGeo, woodMat, 260), rails = new THREE.InstancedMesh(railGeo, woodMat, 520);
  let np = 0, nr = 0; const m = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(1, 1, 1);
  for (let t = 0.02; t < 0.92 && np < 256; t += 0.0075) {
    const p = road.curve.getPoint(t), d = road.curve.getTangent(t), nx = -d.z, ny = d.x, L = Math.hypot(nx, ny);
    for (const s of [-1, 1]) {
      const x = p.x + nx / L * 5.2 * s, y = p.z + ny / L * 5.2 * s, h = wildHeight(x, y);
      if (y > -126) continue;   // no fence along Newtown: its shops open onto the road
      const ang = Math.atan2(d.x, -d.z);
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), ang);
      m.compose(P2W(x, y, h + 0.55), q, sc); posts.setMatrixAt(np++, m);
      for (const hh of [0.45, 0.85]) { m.compose(P2W(x, y, h + hh), q, sc); if (nr < 520) rails.setMatrixAt(nr++, m); }
    }
  }
  posts.count = np; rails.count = nr; posts.castShadow = rails.castShadow = true; g.add(posts, rails);
  // power poles along the road
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x4a3626, roughness: 0.9 });
  for (let t = 0.05; t < 0.95; t += 0.06) {
    const p = road.curve.getPoint(t), d = road.curve.getTangent(t), nx = -d.z, ny = d.x, L = Math.hypot(nx, ny);
    const x = p.x + nx / L * 8, y = p.z + ny / L * 8, h = wildHeight(x, y);
    if (y > -126) continue;   // Newtown has its own street lamps
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.16, 8, 8), poleMat); pole.position.copy(P2W(x, y, h + 4)); pole.castShadow = true; g.add(pole);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(2, 0.12, 0.12), poleMat); bar.position.copy(P2W(x, y, h + 7.6)); bar.rotation.y = Math.atan2(d.x, -d.z) + Math.PI / 2; g.add(bar);
    colliders.push({ t: 'circle', x, y, r: 0.3, n: 'pole' });
  }
  // trees and rocks scattered away from the paths
  const trunkGeo = trunkGeometry(), crownGeo = crownGeometry(), rockGeo = rockGeometry(), cards = [];
  const barkM = new THREE.MeshStandardMaterial({ color: 0x5a4430, roughness: 0.95 });
  barkM.onBeforeCompile = (sh) => { sh.vertexShader = 'varying vec3 vB;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vB = position;'); sh.fragmentShader = 'varying vec3 vB;\n' + LK_NOISE + sh.fragmentShader.replace('#include <map_fragment>', 'diffuseColor.rgb *= 0.5 + 0.9 * lk_n(vec2(atan(vB.z, vB.x) * 5.0, vB.y * 1.6)) * (0.7 + 0.5 * lk_n(vB.xy * 14.0));'); };
  const trunks = new THREE.InstancedMesh(trunkGeo, barkM, 180);
  const crowns = new THREE.InstancedMesh(crownGeo, new THREE.MeshStandardMaterial({ color: 0x2f5224, roughness: 0.95 }), 180);
  const rocks = new THREE.InstancedMesh(rockGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true }), 80);
  const crownPts = crownGeo.userData.pts; let ks = 99; const kr = () => ((ks = (ks * 16807) % 2147483647) / 2147483647);   // its own dice, so every tree stays where it was
  const leafUp = (x, y, h, s, rot, n, pine) => { const c = Math.cos(rot), sn = Math.sin(rot), hue = kr(), w = P2W(x, y, h); for (let i = 0; i < n; i++) { const p = crownPts[Math.floor(kr() * crownPts.length)], k = 0.8 + kr() * 0.45; cards.push({ x: w.x + (p[0] * c + p[2] * sn) * s, y: w.y + p[1] * s, z: w.z + (p[2] * c - p[0] * sn) * s, size: s * (0.85 + kr() * 0.55), nx: p[3] * c + p[5] * sn, ny: p[4], nz: p[5] * c - p[3] * sn, r: (0.09 + 0.1 * hue) * k, g: (0.22 + 0.05 * hue) * k, b: 0.045 * k }); } };
  let nt = 0, nk = 0; let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 900 && (nt < 180 || nk < 80); i++) {
    const x = -140 + rnd() * 280, y = -420 + rnd() * 320;
    const dr = Math.min(polyDist(x, y, WILD.road), polyDist(x, y, WILD.trail));
    if (dr < 9 || Math.abs(y - WILD.creekY) < 3) continue;
    const h = wildHeight(x, y), s = 0.7 + rnd() * 0.8, wet = creekDist(x, y) < 1.2;
    if (rnd() < 0.72 && nt < 180) {
      const rot = rnd() * 6; if (wet) continue;   // nothing grows in the water
      m.compose(P2W(x, y, h - 0.1), q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rot), new THREE.Vector3(s, s, s)); trunks.setMatrixAt(nt, m); crowns.setMatrixAt(nt, m); nt++;
      leafUp(x, y, h - 0.1, s, rot, 46);
      colliders.push({ t: 'circle', x, y, r: 0.35 * s, n: 'tree' });
    } else if (nk < 80) {
      const rr = rnd() * 6; if (wet) continue;
      m.compose(P2W(x, y, h + 0.15), q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rr), new THREE.Vector3(s, s * 0.7, s)); rocks.setMatrixAt(nk++, m);
      colliders.push({ t: 'circle', x, y, r: 0.7 * s, n: 'rock' });
    }
  }
  trunks.count = crowns.count = nt; rocks.count = nk;
  for (const im of [trunks, crowns, rocks]) { im.castShadow = true; im.receiveShadow = true; g.add(im); }
  // leaf sprays on every crown, in tiles so what is behind you costs nothing; shuffled so half of them still cover each tree
  for (let i = cards.length - 1; i > 0; i--) { const j = Math.floor(kr() * (i + 1)); [cards[i], cards[j]] = [cards[j], cards[i]]; }
  const tiles = {}; for (const c of cards) (tiles[Math.floor(c.x / 75) + ',' + Math.floor(c.z / 75)] ||= []).push(c); for (const t of Object.values(tiles)) g.add(leafCloud(t));
  g.add(farHills());
  // a lonely barn in the fields
  const barn = new THREE.Group();
  const red = new THREE.MeshStandardMaterial({ color: 0x8e2a1e, roughness: 0.85 });
  const b1 = new THREE.Mesh(new THREE.BoxGeometry(10, 6, 14), red); b1.position.y = 3; barn.add(b1);
  const roof = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 5.6, 14.4, 3, 1), new THREE.MeshStandardMaterial({ color: 0x3a3a3e, roughness: 0.7 }));
  roof.rotation.x = Math.PI / 2; roof.rotation.y = Math.PI / 2; roof.position.y = 7.4; roof.scale.set(1, 1, 0.6); barn.add(roof);
  barn.position.copy(P2W(92, -300, wildHeight(92, -300))); barn.rotation.y = 0.4; barn.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  g.add(barn); colliders.push({ t: 'box', x: 92, y: -300, hx: 5.5, hy: 7.5, r: 0.4, n: 'barn' });

  // signs — the first educational interactions
  const signs = [
    { key: 'sign_start', ...WILD.start, x: 4.6, y: -388, rot: 0, text: ['STARTING DISTRICT', 'AHEAD'], arrow: '↑', q: 'Which way is the Starting District?', a: 'Straight ahead (north)', o: ['Straight ahead (north)', 'Back the way I came', 'Into the fields', 'There is no city'], skill: 'read.signs' },
    { key: 'sign_fork', x: 4.5, y: -337, rot: 0, text: ['ROUTE 1 → STARTING DISTRICT', 'PUBLIC ROAD · 3 KM'], arrow: '↗', q: 'Route 1 is longer but marked. The trail is shorter but unmarked. What do you notice?', a: 'The road has signs and fences; the trail has a creek and no signs', o: ['The road has signs and fences; the trail has a creek and no signs', 'Both are exactly the same', 'Neither goes anywhere'], skill: 'think.observe', opts: { pw: 3.2 } },
    { key: 'sign_trail', x: -5, y: -336, rot: 0.5, text: ['OLD FIELD TRAIL', 'NO SERVICES'], wood: true, q: 'What does “No services” tell you about the trail?', a: 'There are no shops, help or water along it', o: ['There are no shops, help or water along it', 'It is closed', 'It is a shortcut with a bus'], skill: 'read.vocab', opts: { wood: true, pw: 2, twoPoles: false, fg: '#f4e2c0' } },
    { key: 'sign_km', x: 33, y: -230, rot: -0.3, text: ['STARTING DISTRICT', '1 KM'], arrow: '↑', q: 'The sign says 1 km. Walking about 1 km takes most people…', a: 'About 12 to 15 minutes', o: ['About 12 to 15 minutes', 'About 2 hours', 'About 10 seconds'], skill: 'read.signs' },
    { key: 'sign_welcome', x: 7, y: -96, rot: 0, text: ['WELCOME TO THE', 'STARTING DISTRICT'], bg: '#13214a', border: '#e9a93a', fg: '#ffd27a', q: null },
  ];
  for (const s of signs) {
    const post = signPost(s.text, s.x, s.y, s.rot, { arrow: s.arrow, bg: s.bg, border: s.border, fg: s.fg, wood: s.wood, ...(s.opts || {}) });
    post.position.y = wildHeight(s.x, s.y);
    g.add(post); colliders.push({ t: 'circle', x: s.x, y: s.y, r: 0.4, n: 'sign' });
  }
  return { group: g, colliders, signs };
}

// ---------------------------------------------------------------------------------------- The Club (prologue + invitation)
// Built 2 km north of the city (plan y ≈ 2000), its own space.
export const CLUB = { ox: 0, oy: 2000, hallStart: { x: 0, y: 2026 }, councilDoor: { x: 0, y: 2052 }, seat: { x: 0, y: 2060 }, rep: { x: 0, y: 2066 }, gateOut: { x: 0, y: 1978 } };

export function buildClub(tex) {
  const g = new THREE.Group(); g.name = 'club';
  const { ox, oy } = CLUB;
  const marbleC = document.createElement('canvas'); marbleC.width = marbleC.height = 256; const mg = marbleC.getContext('2d');
  for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { mg.fillStyle = (i + j) % 2 ? '#e9e3d8' : '#cfc6b6'; mg.fillRect(i * 128, j * 128, 128, 128); }
  for (let k = 0; k < 60; k++) { mg.strokeStyle = `rgba(120,110,100,${Math.random() * 0.25})`; mg.beginPath(); mg.moveTo(Math.random() * 256, Math.random() * 256); mg.bezierCurveTo(Math.random() * 256, Math.random() * 256, Math.random() * 256, Math.random() * 256, Math.random() * 256, Math.random() * 256); mg.stroke(); }
  const marble = new THREE.CanvasTexture(marbleC); marble.wrapS = marble.wrapT = THREE.RepeatWrapping; marble.repeat.set(10, 18); marble.colorSpace = THREE.SRGBColorSpace;
  const floorM = new THREE.MeshStandardMaterial({ map: marble, roughness: 0.18, metalness: 0.05 });
  const wallM = new THREE.MeshStandardMaterial({ color: 0xefe6d6, roughness: 0.6 });
  const goldM = new THREE.MeshStandardMaterial({ color: 0xe0a83a, metalness: 1, roughness: 0.25 });
  const navyM = new THREE.MeshStandardMaterial({ color: 0x14204a, roughness: 0.5 });
  const carpetM = new THREE.MeshStandardMaterial({ color: 0x5a1020, roughness: 0.9 });
  const add = (geo, mat, x, y, z, ry = 0) => { const m = new THREE.Mesh(geo, mat); m.position.copy(P2W(ox + x, oy + y, z)); m.rotation.y = ry; m.castShadow = true; m.receiveShadow = true; g.add(m); return m; };
  const colliders = [];
  const wall = (x0, y0, x1, y1, h = 12) => { const L = Math.hypot(x1 - x0, y1 - y0); const m = add(new THREE.BoxGeometry(L, h, 0.6), wallM, (x0 + x1) / 2, (y0 + y1) / 2, h / 2, -Math.atan2(y1 - y0, x1 - x0)); colliders.push({ t: 'box', x: ox + (x0 + x1) / 2, y: oy + (y0 + y1) / 2, hx: L / 2, hy: 0.3, r: Math.atan2(y1 - y0, x1 - x0), n: 'clubwall' }); return m; };
  // grand hall 36 x 56 (y 0..56), council room y 56..74
  add(new THREE.BoxGeometry(36, 0.2, 76), floorM, 0, 37, -0.1);
  add(new THREE.BoxGeometry(36, 0.3, 76), wallM, 0, 37, 12.2);
  add(new THREE.BoxGeometry(3.2, 0.03, 52), carpetM, 0, 28, 0.02);
  wall(-18, 0, -18, 74); wall(18, 0, 18, 74); wall(-18, 74, 18, 74);
  wall(-18, 0, -3, 0); wall(3, 0, 18, 0);
  wall(-18, 56, -2.2, 56); wall(2.2, 56, 18, 56);
  add(new THREE.BoxGeometry(4.4, 4, 0.7), wallM, 0, 56, 10);
  // council doors (gold), grand entrance
  for (const s of [-1, 1]) { add(new THREE.BoxGeometry(2.1, 5.8, 0.15), goldM, s * 1.1, 56, 2.9); }
  // columns with gold capitals, gold trim, chandeliers, banners
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) {
    const y = 6 + i * 8.6;
    add(new THREE.CylinderGeometry(0.55, 0.65, 11, 16), wallM, s * 9, y, 5.5);
    add(new THREE.BoxGeometry(1.6, 0.5, 1.6), goldM, s * 9, y, 11.1);
    add(new THREE.BoxGeometry(1.5, 0.3, 1.5), goldM, s * 9, y, 0.15);
    colliders.push({ t: 'circle', x: ox + s * 9, y: oy + y, r: 0.7, n: 'column' });
  }
  for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.1, 0.25, 74), goldM, s * 17.6, 37, 9);
  const lampM = new THREE.MeshStandardMaterial({ color: 0xfff0c8, emissive: 0xffd890, emissiveIntensity: 3 });
  for (let i = 0; i < 4; i++) {
    const y = 9 + i * 13;
    add(new THREE.SphereGeometry(1.0, 16, 10), lampM, 0, y, 9.5);
    add(new THREE.TorusGeometry(1.6, 0.08, 8, 24), goldM, 0, y, 9.5).rotation.x = Math.PI / 2;
    const l = new THREE.PointLight(0xffd9a0, 140, 30, 1.8); l.position.copy(P2W(ox, oy + y, 9)); g.add(l);
  }
  const crownTex = textTexture(['♛', 'THE CLUB'], { w: 256, h: 512, bg: '#14204a', border: '#e0a83a', fg: '#e0a83a', font: 'bold 64px "Barlow Condensed", Arial' });
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) {
    const b = add(new THREE.PlaneGeometry(2.4, 4.8), new THREE.MeshStandardMaterial({ map: crownTex, roughness: 0.7, side: THREE.DoubleSide }), s * 17.6, 10 + i * 13, 7, s > 0 ? -Math.PI / 2 : Math.PI / 2);
  }
  // lounge furniture
  const sofaM = new THREE.MeshStandardMaterial({ color: 0x1d2a5c, roughness: 0.8 });
  for (const [x, y] of [[-13, 14], [13, 14], [-13, 34], [13, 34]]) {
    add(new THREE.BoxGeometry(4, 0.8, 1.4), sofaM, x, y, 0.4); add(new THREE.BoxGeometry(1.6, 0.6, 1.6), goldM, x, y + 2.2, 0.3);
    colliders.push({ t: 'box', x: ox + x, y: oy + y + 1, hx: 2.2, hy: 1.8, r: 0, n: 'sofa' });
  }
  // council room: long table and the representative's chair
  add(new THREE.BoxGeometry(10, 0.15, 3), new THREE.MeshStandardMaterial({ color: 0x3a2214, roughness: 0.4 }), 0, 64, 0.85);
  add(new THREE.BoxGeometry(9.6, 0.8, 2.6), new THREE.MeshStandardMaterial({ color: 0x2a180e, roughness: 0.5 }), 0, 64, 0.4);
  add(new THREE.BoxGeometry(1.4, 3.2, 0.3), navyM, 0, 67.5, 1.6);
  colliders.push({ t: 'box', x: ox, y: oy + 64, hx: 5.2, hy: 1.7, r: 0, n: 'table' });
  const sealTex = textTexture(['♛'], { w: 512, h: 512, bg: '#14204a', border: '#e0a83a', fg: '#e0a83a', font: 'bold 300px Arial' });
  add(new THREE.PlaneGeometry(5, 5), new THREE.MeshStandardMaterial({ map: sealTex, roughness: 0.6 }), 0, 73.6, 6, Math.PI);
  // outside: plaza, gardens, gates, facade, cars
  add(new THREE.BoxGeometry(80, 0.2, 60), floorM, 0, -26, -0.12);
  const hedgeM = new THREE.MeshStandardMaterial({ color: 0x2f5e2a, roughness: 0.9 });
  for (const s of [-1, 1]) { add(new THREE.BoxGeometry(14, 1.4, 1.2), hedgeM, s * 11, -8, 0.7); add(new THREE.BoxGeometry(1.2, 1.4, 16), hedgeM, s * 4.5, -16, 0.7); }
  add(new THREE.CylinderGeometry(2.6, 3, 0.8, 24), wallM, 0, -14, 0.4); add(new THREE.CylinderGeometry(0.5, 0.6, 2.6, 12), goldM, 0, -14, 1.6);
  // facade over the hall entrance
  add(new THREE.BoxGeometry(44, 18, 1), wallM, 0, -0.6, 9);
  for (let i = 0; i < 8; i++) add(new THREE.CylinderGeometry(0.6, 0.7, 12, 16), wallM, -17.5 + i * 5, -2.5, 6);
  add(new THREE.BoxGeometry(44, 1.2, 4), goldM, 0, -2, 12.5);
  add(new THREE.SphereGeometry(7, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), goldM, 0, 20, 12.2);
  // gates (animated)
  const gate = new THREE.Group(); gate.userData.halves = [];
  for (const s of [-1, 1]) {
    const half = new THREE.Group();
    for (let k = 0; k < 9; k++) { const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 4.2, 8), goldM); bar.position.set(s * (0.25 + k * 0.42), 2.1, 0); bar.castShadow = true; half.add(bar); }
    const top = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.18, 0.12), goldM); top.position.set(s * 1.9, 4.1, 0); half.add(top);
    const crest = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.06, 8, 20), goldM); crest.position.set(s * 1.9, 2.6, 0); half.add(crest);
    gate.add(half); gate.userData.halves.push({ half, s });
  }
  for (const s of [-1, 1]) { const pillar = new THREE.Mesh(new THREE.BoxGeometry(1, 5.2, 1), wallM); pillar.position.set(s * 4.4, 2.6, 0); pillar.castShadow = true; gate.add(pillar); const cap = new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 8), goldM); cap.position.set(s * 4.4, 5.5, 0); gate.add(cap); }
  gate.position.copy(P2W(ox, oy - 22, 0));
  g.add(gate);
  for (const s of [-1, 1]) { add(new THREE.BoxGeometry(26, 3.4, 0.6), wallM, s * 17.6, -22, 1.7); }
  return { group: g, colliders, gate, bounds: [ox - 17, oy - 40, ox + 17, oy + 73] };
}

export function setGate(gate, open01) {
  for (const { half, s } of gate.userData.halves) half.position.x = s * open01 * 3.6;
}

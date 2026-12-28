// REAL — street kit: bus shelters with a route sign, fire hydrants, mailboxes, cafe tables and street lamps.
// Original models (tools/sculta-street/kit.sculta). Each item is one instanced mesh with its colours and shine baked
// into the vertices, plus its glass and its lamp light, so a whole district costs about ten draw calls.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { loadGLB } from './world.js';

const URL_KIT = 'assets/props/streetkit.glb.gz';
const FACE = { N: Math.PI, S: 0, E: Math.PI / 2, W: -Math.PI / 2 };   // which way an item's front looks on the plan
/** colliders for the items that did not have one in the same place before */
const SOLID = { hydrant: 0.2, mailbox: 0.36, cafe: 1.0, sign: 0.08 };

let kitP = null, body = null, glass = null, glow = null;
function materials() {
  body = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1 }); body.name = 'MAT_K_Body';
  body.onBeforeCompile = (sh) => {   // roughness and metalness come from the vertices, so one material does wood, paint and steel
    sh.vertexShader = 'attribute vec2 rm; varying vec2 vRM; varying float vKH;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vRM = rm; vKH = position.y;');
    sh.fragmentShader = 'varying vec2 vRM; varying float vKH;\n' + sh.fragmentShader.replace('#include <roughnessmap_fragment>', 'if (vKH > 1.95 && length(vViewPosition) < 2.4) discard;   // canopies never fill the view\n float roughnessFactor = vRM.x;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vRM.y;');
  };
  body.customProgramCacheKey = () => 'streetkit';
  glass = new THREE.MeshStandardMaterial({ color: 0xa8d4e2, transparent: true, opacity: 0.28, roughness: 0.05, metalness: 0.2, depthWrite: false, side: THREE.DoubleSide }); glass.name = 'MAT_K_Glass';
  glow = new THREE.MeshStandardMaterial({ color: 0xfff0c8, emissive: 0xffd08a, emissiveIntensity: 2.2 }); glow.name = 'MAT_K_LampEmit'; glow.userData.lamp = 2.2;
}
function flat(o) {   // one part -> plain float geometry in item space, with its material's colour and shine per vertex
  const src = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry, m = o.material, n = src.attributes.position.count, g = new THREE.BufferGeometry();
  const col = new Float32Array(n * 3), rm = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) { col.set([m.color.r, m.color.g, m.color.b], i * 3); rm.set([m.roughness, m.metalness], i * 2); }
  for (const k of ['position', 'normal']) { const a = src.attributes[k], f = new Float32Array(n * 3); for (let i = 0; i < n; i++) f.set([a.getX(i), a.getY(i), a.getZ(i)], i * 3); g.setAttribute(k, new THREE.BufferAttribute(f, 3)); }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('rm', new THREE.BufferAttribute(rm, 2));
  return g.applyMatrix4(o.matrixWorld);
}
export function loadStreetKit() {
  return kitP || (kitP = loadGLB(URL_KIT).then((gltf) => {
    materials(); gltf.scene.updateMatrixWorld(true);
    const parts = {};
    gltf.scene.traverse((o) => {
      if (!o.isMesh) return;
      let nm = o; while (nm && !/__/.test(nm.name)) nm = nm.parent; if (!nm) return;
      const item = nm.name.split('__')[0], kind = /Glass/.test(o.material.name) ? 'glass' : /LampEmit/.test(o.material.name) ? 'glow' : 'body', k = (parts[item] = parts[item] || {});
      (k[kind] = k[kind] || []).push(flat(o));
    });
    for (const it of Object.values(parts)) for (const k of Object.keys(it)) it[k] = mergeGeometries(it[k], false);
    return parts;
  }));
}

/** draw a list of [item, x, y, face] ; adds colliders, returns the group (group.userData.lampMat = the lamp light) */
export async function placeKit(P2W, ground, coll, list) {
  const kit = await loadStreetKit(), group = new THREE.Group(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1), q = new THREE.Quaternion(), M = new THREE.Matrix4();
  group.name = 'streetkit'; group.userData.lampMat = glow;
  for (const item of new Set(list.map((l) => l[0]))) {
    const at = list.filter((l) => l[0] === item); if (!kit[item]) continue;
    for (const [kind, geo] of Object.entries(kit[item])) {
      const im = new THREE.InstancedMesh(geo, kind === 'body' ? body : kind === 'glass' ? glass : glow, at.length);
      at.forEach(([, x, y, f], i) => im.setMatrixAt(i, M.compose(P2W(x, y, ground(x, y)), q.setFromAxisAngle(up, FACE[f]), one)));
      im.computeBoundingSphere(); im.castShadow = im.receiveShadow = kind === 'body'; im.name = 'kit_' + item + '_' + kind; group.add(im);
    }
    if (SOLID[item]) for (const [, x, y, , had] of at) if (!had) coll.items.push({ t: 'circle', x, y, r: SOLID[item], cos: 1, sin: 0, n: 'kit_' + item });
  }
  return group;
}

// ------------------------------------------------------------------------------------------ Starting District
// The city file's own lamps, hydrants and bus stop keep their places and colliders: only their look is replaced.
const OLD = /^PROP_(StreetLight|Hydrant|BusStop)_/;
/** take the old models out before the city is merged; they stay on screen until the new ones have loaded */
export function holdOldStreet(root) {
  const g = new THREE.Group(), list = []; g.name = 'oldstreet'; root.updateMatrixWorld(true);
  root.traverse((o) => { if (OLD.test(o.name) && !(o.parent && OLD.test(o.parent.name))) list.push(o); });
  for (const o of list) g.attach(o);
  return g;
}
export const CITY_KIT = [
  ['shelter', 21.7, -5.95, 'N'], ['sign', 24.7, -4.9, 'N'],
  ['mailbox', -11, 4.9, 'S'], ['mailbox', 26, -4.9, 'N'], ['mailbox', 50, 4.9, 'S'], ['mailbox', -40, -4.9, 'N'], ['mailbox', 4.9, 26, 'W'], ['mailbox', -4.9, -40, 'E'],
  ['hydrant', 38, -4.8, 'N'], ['hydrant', -52, 4.8, 'S'],
  ['cafe', -38.6, 8.75, 'N'], ['cafe', -41.4, 8.8, 'N'], ['cafe', -26, -8.75, 'N'],
];
export function cityKit(colliders) {
  const out = CITY_KIT.slice(), toRoad = (c) => (Math.abs(c.y) < Math.abs(c.x) ? (c.y > 0 ? 'S' : 'N') : c.x > 0 ? 'W' : 'E');
  for (const c of colliders) if (c.n === 'PROP_StreetLight') out.push(['lamp', c.x, c.y, toRoad(c)]);
  return out.concat([['hydrant', 4.7, 20, 'W', 1], ['hydrant', -4.7, -26, 'E', 1]]);
}

// ------------------------------------------------------------------------------------------ the other districts
/** lamps where they stood, a shelter over the bus-stop bench, and mailboxes and hydrants along the curb between lamp and tree */
export function avenueKit(ox, ave, lamps, points) {
  const out = lamps.map((l) => { const s = l.x > ox ? 1 : -1; return ['lamp', l.x + s * 0.85, l.y, s > 0 ? 'W' : 'E']; });
  out.push(['shelter', ox + ave.walk - 1, 2, 'W']);
  let k = 0;
  for (const s of [-1, 1]) for (let y = ave.y0 + 24; y < ave.y1 - 6; y += 16) {
    const x = ox + s * (ave.half + 0.45); k++;
    if (Math.abs(y - ave.crossY) < 12 || points.some((p) => Math.hypot(p.x - x, p.y - y) < 3.6)) continue;
    out.push([k % 2 ? 'mailbox' : 'hydrant', x, y, s > 0 ? 'W' : 'E']);
  }
  return out;
}

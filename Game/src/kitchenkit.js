// REAL — real kitchens and dining rooms: stoves, fridges, tables and food from KayKit Restaurant Bits by Kay Lousberg
// (CC0, github.com/KayKit-Game-Assets). A whole room is merged into one mesh with one small texture: a single draw call.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { P2W, loadGLB } from './world.js';

export const KITCHEN_ROOMS = new Set(['kitchen', 'diner', 'cafe']);
let kitP = null;
/** the models by name, or null when they can not load (the rooms then keep their plain furniture) */
export function loadKitchenKit() {
  return kitP || (kitP = loadGLB('assets/props/kitchenkit.glb.gz').then(({ scene }) => {
    const geo = {}; let mat = null;
    scene.traverse((o) => { if (o.isMesh) { geo[o.name] = o.geometry; mat = o.material; } });
    return { geo, mat };
  }).catch((e) => { console.warn('kitchen models off', e && e.message); kitP = null; return null; }));
}

const S = 0.9, WALL = 13.05;   // furniture scale; middle of the row along the back wall
// a row along the back wall: [model, x, height]
const ROW = {
  kitchen: [['fridge_A_decorated', -7], ['stove_multi_decorated', -5.2], ['extractorhood', -5.2], ['kitchencounter_straight_decorated', -3.4], ['kitchencounter_sink', -1.6], ['kitchencounter_straight_A_decorated', 0.2], ['stove_single', 2], ['oven', 3.8], ['fridge_B', 5.6]],
  diner: [['fridge_B', -4.5], ['stove_multi_decorated', -2.7], ['kitchencounter_straight_decorated', -0.9], ['kitchencounter_sink', 0.9], ['kitchencounter_straight_A_decorated', 2.7], ['oven', 4.5]],
  cafe: [['fridge_B', -4.5], ['kitchencounter_straight_B', -2.7], ['kitchencounter_sink', -0.9], ['kitchencounter_straight_A', 0.9], ['stove_single', 2.7], ['oven', 4.5]],
};
const TABLES = {
  kitchen: [[4, 3.2], [5.8, 5.6], [3.2, 6.4], [-4.6, 3.2], [-5.8, 6]],
  cafe: [[3.4, 3], [6, 3.4], [4.8, 6], [-4.4, 3.8], [-5.8, 6.6]],
  diner: [],
};
// food and small things on top of the serving counter (its top is at 1.11): [model, x, y, scale, turn]
const TOP = {
  kitchen: [['food_burger', -1.9, 9.6, 0.42], ['food_dinner', -1.2, 9.65, 0.42, 0.5], ['food_stew', 1.3, 9.6, 0.42], ['menu', 2.1, 9.5, 0.45]],
  diner: [['food_burger', -1.9, 9.6, 0.42], ['food_vegetableburger', -1.3, 9.6, 0.42], ['ketchup', 1.5, 9.65, 0.4], ['mustard', 1.7, 9.65, 0.4], ['menu', 2.1, 9.5, 0.45]],
  cafe: [['jar_A_medium', -2.2, 9.7, 0.5], ['jar_B_medium', -1.95, 9.7, 0.5], ['menu', 2.3, 9.5, 0.45]],
};

/** furnish a room; coll = its collider list. Returns one mesh. */
export function dressRoom(kit, type, ox, coll) {
  const parts = [], M = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  const put = (n, x, y, z = 0, s = S, r = 0) => { const g = kit.geo[n]; if (g) parts.push(g.clone().applyMatrix4(M.compose(P2W(x, y, z), q.setFromAxisAngle(up, r), new THREE.Vector3(s, s, s)))); };
  const block = (x, y, hx, hy) => coll.push({ t: 'box', x: ox + x, y, hx, hy, r: 0, n: 'furn' });
  for (const [n, x] of ROW[type]) put(n, x, n === 'extractorhood' ? 13.93 : WALL);
  const xs = ROW[type].map((r) => r[1]), x0 = Math.min(...xs) - 0.9, x1 = Math.max(...xs) + 0.9;
  block((x0 + x1) / 2, WALL, (x1 - x0) / 2, 0.95);
  for (const [n, x, y, s, r] of TOP[type]) put(n, x, y, 1.11, s, r || 0);
  for (const [x, y] of TABLES[type]) {
    put('table_round_A_small_decorated', x, y, 0, 0.78); put('chair_A', x + 0.95, y, 0, 0.85, -Math.PI / 2); put('chair_A', x - 0.95, y, 0, 0.85, Math.PI / 2);
    coll.push({ t: 'circle', x: ox + x, y, r: 0.62, n: 'table' });
  }
  if (type === 'kitchen') {
    put('kitchentable_A_large_decorated', -5, 11, 0, 0.8); block(-5, 11, 1.2, 0.8);
    [['crate_tomatoes', 7.2, 8.4], ['crate_lettuce', 7.2, 9.7], ['crate_buns', 7.2, 11]].forEach(([n, x, y]) => put(n, x, y, 0, 0.6)); block(7.2, 9.7, 0.6, 1.95);
    put('shelf_papertowel_decorated', 0.2, 13.98, 1.72, 0.8);
  }
  if (type === 'diner') for (const y of [3.4, 6.2]) for (const x of [-5.4, 5.4]) { put('food_burger', x - 0.65, y, 0.75, 0.42); put('food_stew', x + 0.6, y, 0.75, 0.42); put('ketchup', x - 0.08, y + 0.25, 0.75, 0.38); put('mustard', x + 0.08, y + 0.25, 0.75, 0.38); }
  const m = new THREE.Mesh(mergeGeometries(parts, false), kit.mat); parts.forEach((g) => g.dispose());
  m.position.x = P2W(ox, 0).x; m.name = 'kitchenkit'; m.receiveShadow = true; m.castShadow = true;
  return m;
}

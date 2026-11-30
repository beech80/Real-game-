// REAL — street props from Poly Haven (CC0): painted wooden benches, metal trash cans and planter boxes along the
// Starting District's sidewalks. Spots were chosen to stay clear of doors, buildings, trees, lamps and people
// (see SPOTS: [x, y on the plan, rotation in degrees facing the road, kind]). Each prop is solid, like a lamp post.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import bench from './props/painted_wooden_bench.glb';
import bin from './props/metal_trash_can.glb';
import planter from './props/planter_box_01.glb';

const SPOTS = [[-5.4,-66,90,"bench"],[-66,-5.4,0,"planter"],[-5.4,-48,90,"bin"],[-48,-5.4,0,"bench"],[-5.4,-36,90,"planter"],[-5.4,-18,90,"bin"],[-5.4,18,90,"bench"],[18,-5.4,0,"planter"],[-5.4,36,90,"bin"],[36,-5.4,0,"bench"],[-5.4,48,90,"planter"],[48,-5.4,0,"bin"],[-5.4,66,90,"bench"],[66,-5.4,0,"planter"],[5.4,-66,-90,"bin"],[-66,5.4,180,"bench"],[5.4,-48,-90,"planter"],[-48,5.4,180,"bin"],[5.4,-36,-90,"bench"],[-36,5.4,180,"planter"],[5.4,-18,-90,"bin"],[-18,5.4,180,"bench"],[5.4,18,-90,"planter"],[18,5.4,180,"bin"],[5.4,36,-90,"bench"],[36,5.4,180,"planter"],[5.4,48,-90,"bin"],[48,5.4,180,"bench"],[5.4,66,-90,"planter"],[66,5.4,180,"bin"]];
const FILES = { bench, bin, planter };
const RADIUS = { bench: 0.75, bin: 0.4, planter: 0.55 };

/** add the props to the scene once; returns the group (hidden indoors with the rest of the city) */
let protoP = null;
function loadProtos() {
  if (protoP) return protoP;
  const loader = new GLTFLoader(), proto = {};
  return (protoP = Promise.all(Object.entries(FILES).map(([k, url]) => new Promise((res) => loader.load(url, (g) => {
    const o = g.scene; o.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
    proto[k] = o; res();
  }, undefined, (e) => { console.warn('prop failed to load', k, e && e.message); res(); })))).then(() => proto));
}
/** benches, bins and planters for a district's sidewalks: a spot every 16 m, clear of doors and stops */
export function districtSpots(ox, ave, points) {
  const out = [], kinds = ['bench', 'planter', 'bin'];
  let k = 0;
  for (const s of [-1, 1]) for (let y = ave.y0 + 8; y < ave.y1 - 2; y += 16) {
    if (Math.abs(y - ave.crossY) < 11) continue;
    const x = ox + s * (ave.walk - 0.45);
    if (points.some((p) => Math.hypot(p.x - x, p.y - y) < 4.5)) continue;
    out.push([x, y, s < 0 ? 90 : -90, kinds[k++ % 3]]);
  }
  return out;
}
export async function addStreetProps(scene, P2W, ground, coll, SPOT_LIST = SPOTS) {
  const proto = await loadProtos();
  const group = new THREE.Group(); group.name = 'streetprops'; group.userData.benches = [];
  for (const [x, y, rot, k] of SPOT_LIST) {
    if (!proto[k]) continue;
    const o = proto[k].clone(); o.position.copy(P2W(x, y, ground(x, y))); o.rotation.y = THREE.MathUtils.degToRad(rot);
    group.add(o);
    if (k === 'bench') group.userData.benches.push({ x, y, z: ground(x, y), rot: THREE.MathUtils.degToRad(rot) });
    coll.items.push({ t: 'circle', x, y, r: RADIUS[k], cos: 1, sin: 0, n: 'prop_' + k });
  }
  scene.add(group);
  return group;
}

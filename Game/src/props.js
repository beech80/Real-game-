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
let SPOT_LIST = SPOTS;
export const setSpots = (list) => { SPOT_LIST = list; };

/** add the props to the scene once; returns the group (hidden indoors with the rest of the city) */
export async function addStreetProps(scene, P2W, ground, coll) {
  const loader = new GLTFLoader(), proto = {};
  await Promise.all(Object.entries(FILES).map(([k, url]) => new Promise((res) => loader.load(url, (g) => {
    const o = g.scene; o.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
    proto[k] = o; res();
  }, undefined, (e) => { console.warn('prop failed to load', k, e && e.message); res(); }))));
  const group = new THREE.Group(); group.name = 'streetprops';
  for (const [x, y, rot, k] of SPOT_LIST) {
    if (!proto[k]) continue;
    const o = proto[k].clone(); o.position.copy(P2W(x, y, ground(x, y))); o.rotation.y = THREE.MathUtils.degToRad(rot);
    group.add(o);
    coll.items.push({ t: 'circle', x, y, r: RADIUS[k], cos: 1, sin: 0, n: 'prop_' + k });
  }
  scene.add(group);
  return group;
}

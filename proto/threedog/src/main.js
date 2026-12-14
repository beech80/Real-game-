// ThreeDog prototype: every interactable in knowledge/data/interactables.json, built from the shared assets,
// the shared state machine (interactable.js) and the single-source panel shader (run as-is in WebGL2).
import { createEngine, THREE } from 'threedog';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Interactable } from './interactable.js';
import { GlslPanel } from './glslpanel.js';
import data from '../../../knowledge/data/interactables.json';
import manifest from './manifest.json';   // written by build.mjs from the asset registry

const headless = new URLSearchParams(location.search).has('threedog-headless');
const engine = createEngine({ canvas: document.getElementById('view'), headless, autoExposure: false });
engine.input.define('interact', { label: 'Interact', keys: ['KeyE'] });

const scene = engine.scene;
const camera = engine.camera;
camera.position.set(0, 1.6, 3.2);
camera.lookAt(0, 0.6, 0);
scene.background = new THREE.Color(0x10131a);
scene.add(new THREE.HemisphereLight(0xbfd4ff, 0x202020, 1.6));
const sun = new THREE.DirectionalLight(0xffffff, 2.5); sun.position.set(2, 4, 3); scene.add(sun);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), new THREE.MeshStandardMaterial({ color: 0x30343c, roughness: 0.9 }));
floor.rotation.x = -Math.PI / 2; scene.add(floor);

const player = new THREE.Vector3(0, 0, 1.0);  // stand-in player position (prototype: fixed spot in front)
const loader = new GLTFLoader();
const things = [];
const panels = [];
const log = [];

function hingePivot(part, pivot) {
  // move the part's origin to its hinge edge (glTF is Y-up: the "back" (+Y in Z-up) edge is -Z here)
  const box = new THREE.Box3().setFromObject(part);
  const h = new THREE.Vector3((box.min.x + box.max.x) / 2, box.min.y, (box.min.z + box.max.z) / 2);
  if (pivot === 'hinge_back') h.set((box.min.x + box.max.x) / 2, box.min.y, box.min.z);
  if (pivot === 'hinge_left') h.set(box.min.x, box.min.y, (box.min.z + box.max.z) / 2);
  if (pivot === 'hinge_right') h.set(box.max.x, box.min.y, (box.min.z + box.max.z) / 2);
  const g = new THREE.Group(); g.position.copy(h); part.parent.add(g);
  part.position.sub(h); g.add(part);
  return g;
}

async function spawn(cfg, x) {
  const m = manifest.meshes[cfg.mesh.asset_id];
  if (!m) throw new Error(`no mesh for ${cfg.mesh.asset_id} in the asset registry`);
  const gltf = await loader.loadAsync(m);
  const root = gltf.scene; root.position.set(x, 0, 0); scene.add(root);
  let moving = root.getObjectByName(cfg.mesh.moving_part);
  const hinge = moving ? hingePivot(moving, cfg.pivot) : null;
  root.traverse(o => {
    if (!o.isMesh) return;
    const shader = cfg.material_overrides?.[o.material.name];
    if (shader && manifest.shaders[shader]) {
      const p = new GlslPanel(manifest.shaders[shader], 256, 144);
      panels.push(p);
      o.material = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xffffff, emissiveMap: p.texture, emissiveIntensity: 2.0 });
    }
  });
  const sm = new Interactable(cfg);
  things.push({ cfg, sm, root, hinge });
}

function playSound(id) {
  const url = manifest.sounds[id];
  if (!url) return;
  log.push(`sound:${id}`);
  engine.audio.play(url, {}).catch(() => {});   // no audio device in headless tests: the event log is the evidence
}

function nearest() {
  let best = null;
  for (const t of things) {
    const d = player.distanceTo(new THREE.Vector3(t.root.position.x, 0, t.root.position.z));
    if (!best || d < best.d) best = { t, d };
  }
  return best;
}

function interact() {
  const n = nearest(); if (!n) return [];
  const ev = n.t.sm.interact(n.d);
  for (const e of ev) {
    log.push(`${n.t.cfg.id}:${e}`);
    if (e === 'open_started') playSound(n.t.cfg.sounds.open);
    if (e === 'close_started') playSound(n.t.cfg.sounds.close || n.t.cfg.sounds.open);
    if (e === 'locked' && n.t.cfg.sounds.locked) playSound(n.t.cfg.sounds.locked);
  }
  return ev;
}

engine.onFixed((dt) => {
  if (engine.input.pressed('interact')) interact();
  for (const t of things) {
    for (const e of t.sm.tick(dt)) log.push(`${t.cfg.id}:${e}`);
    if (t.hinge) {
      const a = THREE.MathUtils.degToRad(t.sm.angle);
      const axis = { x: 'x', y: 'z', z: 'y' }[t.cfg.open_axis];   // Z-up data -> Y-up three.js
      t.hinge.rotation.set(0, 0, 0);
      t.hinge.rotation[axis] = t.cfg.pivot === 'hinge_back' ? -a : -a;
    }
  }
});
let shaderTime = 0;  // seconds of game time for the panel shader (engine.time is an API object, not a number)
engine.onFrame((dt) => { shaderTime += dt || 1 / 60; for (const p of panels) p.render(shaderTime, things[0]?.sm.progress ?? 0); });

const list = data.interactables;
await Promise.all(list.map((cfg, i) => spawn(cfg, (i - (list.length - 1) / 2) * 2.2)));
player.set(things[0].root.position.x, 0, 0.9);
Object.assign(window, { engine, proto: { things, log, interact, player, panels, ready: true } });
await engine.start();

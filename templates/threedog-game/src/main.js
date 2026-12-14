// Web build of the game: the same data as the Godot project (../data, Z-up metres), assembled for ThreeDog.
import { createEngine, THREE } from 'threedog';
import cfg from '../../data/game.json';
import level from '../../data/level_01.json';

const headless = new URLSearchParams(location.search).has('threedog-headless');
const engine = createEngine({ canvas: document.getElementById('view'), headless, autoExposure: false });
engine.input.define('forward', { label: 'Forward', keys: ['KeyW', 'ArrowUp'] });
engine.input.define('back', { label: 'Back', keys: ['KeyS', 'ArrowDown'] });
engine.input.define('left', { label: 'Left', keys: ['KeyA', 'ArrowLeft'] });
engine.input.define('right', { label: 'Right', keys: ['KeyD', 'ArrowRight'] });
engine.input.define('jump', { label: 'Jump', keys: ['Space'] });
engine.input.define('interact', { label: 'Interact', keys: ['KeyE'] });

const pal = cfg.palette || {};
const v = (a) => new THREE.Vector3(a[0], a[2], -a[1]);         // data Z-up -> three.js Y-up (same as Godot)
const size = (a) => new THREE.Vector3(a[0], a[2], a[1]);
const scene = engine.scene;
scene.background = new THREE.Color(pal.sky || '#1b2030');
scene.add(new THREE.HemisphereLight(0xbfd4ff, 0x202020, 1.4));
const sun = new THREE.DirectionalLight(0xffffff, 2.2); sun.position.set(3, 6, 4); scene.add(sun);
const box = (pos, sz, color) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(sz.x, sz.y, sz.z), new THREE.MeshStandardMaterial({ color }));
  m.position.copy(pos); scene.add(m); return m;
};
const fs = level.floor_size_m || [20, 20];
box(new THREE.Vector3(0, -0.25, 0), new THREE.Vector3(fs[0], 0.5, fs[1]), pal.floor || '#3a3f4b');
const blocks = (level.blocks || []).map(b => box(v(b.position_m), size(b.size_m), b.color || '#8a8f9b'));

const p = cfg.player || {};
const speed = p.speed_mps ?? 4, jump = p.jump_mps ?? 4.5, g = 9.8;
const player = new THREE.Mesh(new THREE.CapsuleGeometry(0.5, 1, 4, 12), new THREE.MeshStandardMaterial({ color: pal.player || '#f2b84b' }));
player.position.copy(v(level.player_start_m || [0, 0, 1]));
scene.add(player);
const vel = new THREE.Vector3();
const half = 1.0; // capsule half height

engine.onFixed((dt) => {
  const ax = (engine.input.down('right') ? 1 : 0) - (engine.input.down('left') ? 1 : 0);
  const az = (engine.input.down('back') ? 1 : 0) - (engine.input.down('forward') ? 1 : 0);
  const d = new THREE.Vector3(ax, 0, az); if (d.lengthSq() > 1) d.normalize();
  vel.x = d.x * speed; vel.z = d.z * speed;
  const grounded = player.position.y <= half + 1e-3;
  if (grounded && engine.input.pressed('jump')) vel.y = jump;
  else if (!grounded) vel.y -= g * dt;
  player.position.addScaledVector(vel, dt);
  if (player.position.y < half) { player.position.y = half; vel.y = 0; }
});
const camOffset = v(cfg.camera_offset_m || [0, -6, 4]);
const firstPerson = cfg.camera === 'first_person';
player.visible = !firstPerson;
engine.onFrame(() => {
  engine.camera.position.copy(player.position).add(camOffset);
  if (firstPerson) engine.camera.lookAt(engine.camera.position.clone().add(new THREE.Vector3(0, 0, -1)));
  else engine.camera.lookAt(player.position);
});
Object.assign(window, { engine, game: { ready: true, cfg, level, player, blocks } });
await engine.start();

// LIGHTWELL renderer. The only place Z-up (sim) is converted to three.js Y-up: everything lives in `zup`, a group rotated -90 deg about X.
// Two quality tiers (visual.quality in the tunables):
//   high: HDR scene target with MSAA -> bloom -> grade (grain, vignette, ACES, sRGB) | ambient embers/motes, sparks, PBR walls
//   low : direct render with three's ACES + sRGB, CSS vignette, no bloom/grain/ambient particles/sparks, Lambert walls, dpr <= lowDprCap
import { WebGLRenderer, Scene, PerspectiveCamera, Group, Color, FogExp2, HemisphereLight, SpotLight, Object3D, Vector3, ACESFilmicToneMapping, SRGBColorSpace } from 'three';
import { installFog } from './gfx/glsl.js';
import { noiseTexture } from './gfx/textures.js';
import { createWell } from './gfx/well.js';
import { createZombies } from './gfx/zombies.js';
import { createFx } from './gfx/fx.js';
import { createPost } from './gfx/post.js';

export const toThree = (x, y, z) => [x, z, -y];
const CAP = 200;

export function createView(canvas, cfg, flags, vis) {
  const L = cfg.look, Wl = cfg.well, VP = vis.post, V = {};
  const calm = !!flags.calm;
  const renderer = new WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', alpha: false, stencil: false });
  renderer.setClearColor(new Color('#150b12'));
  renderer.toneMapping = ACESFilmicToneMapping; renderer.toneMappingExposure = VP.exposure; renderer.outputColorSpace = SRGBColorSpace;
  renderer.info.autoReset = false; // count every pass of the frame (scene + post), not just the last one
  installFog(vis);
  const aniso = Math.min(vis.quality.anisotropy, renderer.capabilities.getMaxAnisotropy());
  const scene = new Scene(); scene.fog = new FogExp2(new Color(L.fog), L.fogDensity);
  const zup = new Group(); zup.rotation.x = -Math.PI / 2; scene.add(zup);
  const camera = new PerspectiveCamera(95, 1, 0.1, 220);
  const U = { uTime: { value: 0 } };
  const noise = noiseTexture(256);

  // ---- lights: headlamp (also the muzzle light) + warm hemisphere uplight ----
  const hemi = new HemisphereLight(new Color(L.hemiSky), new Color(L.hemiGround), L.hemiIntensity); hemi.position.set(0, 0, 1); zup.add(hemi);
  const lampCol = new Color(L.headlamp), muzCol = new Color(L.muzzle);
  const spot = new SpotLight(lampCol.clone(), L.headlampIntensity, L.headlampDistance, (L.headlampAngleDeg * Math.PI) / 180, L.headlampPenumbra, 2);
  spot.position.set(0, 0, cfg.camera.z); const target = new Object3D(); target.position.set(0, 0, -Wl.depth); zup.add(spot, target); spot.target = target;

  const well = createWell(zup, cfg, vis, noise, aniso, U);
  const zom = createZombies(zup, cfg, vis, noise, CAP);
  const fx = createFx(zup, cfg, vis, U);
  const post = createPost(renderer, vis);

  // ---- quality ----
  const forced = flags.low ? 'low' : flags.high ? 'high' : null;
  V.quality = forced || vis.quality.default; V.scale = vis.quality.renderScale;
  V.setScale = (s) => { V.scale = s; if (V.cam) V.resize(V.cam.w, V.cam.h, V.cam); };
  V.setQuality = (q) => {
    if (q !== 'low' && q !== 'high') return;
    V.quality = q; well.setQuality(q); fx.setQuality(q);
    document.documentElement.classList.toggle('q-low', q === 'low');
    if (V.cam) V.resize(V.cam.w, V.cam.h, V.cam);
  };

  // ---- feel hooks: screen flash, FOV punch, hit flinch ----
  let shotT = -1e9, killT = -1e9, killFlashT = -1e9, punchT = -1e9, punchA = 0, frameN = 0;
  V.onShot = (now) => { shotT = now; fx.muzzle.rotation.z = Math.random() * Math.PI; if (!calm) { punchA = Math.max(punchA * Math.max(0, 1 - (now - punchT) / VP.fovPunchMs), VP.fovPunchShot); punchT = now; } };
  V.onHit = (id, now, p, outN, killed, brute) => {
    zom.hit(id, now);
    if (p) fx.sparks(p[0], p[1], p[2], killed ? vis.fx.sparksKill : vis.fx.sparksHit, outN);
    if (killed) {
      killT = now;
      if (!calm && now - killFlashT >= 1000 / VP.flashMaxHz) killFlashT = now;   // big flashes never exceed flashMaxHz
      if (!calm) { const a = brute ? VP.fovPunchBrute : VP.fovPunchKill; punchA = Math.max(punchA * Math.max(0, 1 - (now - punchT) / VP.fovPunchMs), a); punchT = now; }
    }
  };
  V.burst = (x, y, z, n, outN) => fx.burst(x, y, z, n, outN);
  V.tracer = (a, b, now) => fx.tracer(a, b, now);

  // ---- sizing / camera ----
  V.cam = null; V.dpr = 1;
  V.resize = (w, h, cam) => {
    V.cam = cam; V.dpr = Math.min(window.devicePixelRatio || 1, V.quality === 'low' ? Math.min(L.dprCap, vis.quality.lowDprCap) : L.dprCap);
    renderer.setPixelRatio(V.dpr); renderer.setSize(w, h, false);
    const bw = Math.round(w * V.dpr), bh = Math.round(h * V.dpr); post.setSize(bw, bh, V.scale);
    camera.aspect = w / h; camera.fov = cam.fovDeg; V.baseFov = cam.fovDeg; camera.updateProjectionMatrix();
    camera.position.set(...toThree(0, 0, cfg.camera.z)); camera.up.set(...toThree(cam.up[0], cam.up[1], 0)); camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld(); V.baseQuat = camera.quaternion.clone();
    fx.setPx((bh * 0.5) / cam.tanH);
    fx.muzzle.position.set(...cam.atDepth(w / 2, h * 1.02, 1.6)); fx.muzzle.scale.setScalar(vis.fx.muzzleScale);
    V.gunPoint = cam.atDepth(w / 2, h * 1.03, 1.6);
  };
  V.threeProject = (x, y, z) => { const p = new Vector3(...toThree(x, y, z)).project(camera); return { x: ((p.x + 1) / 2) * V.cam.w, y: ((1 - p.y) / 2) * V.cam.h }; };
  V.drawCalls = () => renderer.info.render.calls;
  V.triangles = () => renderer.info.render.triangles;

  // close-up camera for evidence shots (#test hook only)
  let close = null; const closeCam = new PerspectiveCamera(30, 1, 0.05, 220);
  V.closeup = (o) => { close = o || null; if (close) { closeCam.aspect = V.cam.w / V.cam.h; closeCam.fov = o.fov || 30; closeCam.updateProjectionMatrix(); closeCam.position.set(...toThree(...o.eye)); closeCam.up.set(0, 1, 0); closeCam.lookAt(new Vector3(...toThree(...o.at))); } };

  // render one frame. st: { rt, dt, alpha, nowMs, flashUntil: Map(id->ms), tip (0..1), muzzleUntil, frozen }
  V.render = (sim, st) => {
    renderer.info.reset(); frameN++;
    const a = st.alpha, now = st.nowMs;
    U.uTime.value = st.rt;
    zom.begin();
    for (const z of sim.zombies) {
      const depth = z.prevDepth + (z.depth - z.prevDepth) * a;
      zom.add(z, depth, { rt: st.rt, nowMs: now, flash: (st.flashUntil.get(z.id) || 0) > now });
    }
    zom.end();
    const dt = st.frozen ? 0 : Math.min(0.05, st.dt || 0.016);
    fx.update(dt, st.rt); fx.updateTracers(now);
    fx.muzzle.visible = st.muzzleUntil > now;

    // headlamp doubles as the muzzle light: a short warm spike on every shot
    const mk = Math.max(0, 1 - (now - shotT) / 70);
    spot.intensity = L.headlampIntensity * (1 + vis.fx.muzzleLight * mk); spot.color.copy(lampCol).lerp(muzCol, mk * 0.6);

    // camera: game-over tip about the local X, FOV punch on shots and kills
    camera.quaternion.copy(V.baseQuat);
    if (st.tip > 0) camera.rotateX(-st.tip * (cfg.camera.tipDeg * Math.PI) / 180);
    const pk = punchA * Math.pow(Math.max(0, 1 - (now - punchT) / VP.fovPunchMs), 2);
    const fov = V.baseFov * (1 - pk);
    if (Math.abs(camera.fov - fov) > 1e-6) { camera.fov = fov; camera.updateProjectionMatrix(); }

    const flash = calm ? 0 : VP.flashShot * Math.max(0, 1 - (now - shotT) / 60) + VP.flashKill * Math.max(0, 1 - (now - killFlashT) / VP.flashKillMs);
    const cam = close ? closeCam : camera;
    if (V.quality === 'high') { renderer.setRenderTarget(post.rtScene); renderer.render(scene, cam); post.render(flash, frameN); }
    else { renderer.toneMappingExposure = VP.exposure * (1 + flash); renderer.setRenderTarget(null); renderer.render(scene, cam); }
    V.muzzleShown = fx.muzzle.visible;
    void killT;
  };
  V.renderer = renderer; V.camera = camera; V.post = post; V.zombies = zom; V.scene = scene; V.well = well;
  V.setQuality(V.quality);
  return V;
}

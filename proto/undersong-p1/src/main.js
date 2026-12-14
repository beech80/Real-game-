// UNDERSONG P1: one black room, one tap, one ring of light, one honest echo.
import * as THREE from 'three';
import cfg from '../data/p1.json';
import { computeEchoes, delayFor } from './echo.js';
import { buildRoom } from './room.js';
import { createAudio } from './audio.js';
import * as S from './shaders.js';

THREE.ColorManagement.enabled = false;           // palette hex values are used as-is (display-referred)
const H = location.hash || '';
const FLAG = { debug: /debug/.test(H), nobloom: /nobloom/.test(H), bloom: /(^|[#&,])bloom/.test(H), manual: /manual/.test(H), stress: /stress/.test(H) };
const bloomOn = FLAG.nobloom ? false : (FLAG.bloom ? true : cfg.bloom.enabled);
const C = cfg.speedOfSound, P = cfg.pulse, LK = cfg.look, PAL = cfg.palette;
const col = (h) => new THREE.Color(h);
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: FLAG.manual });
renderer.setClearColor(0x000000, 1);
renderer.autoClear = true; renderer.info.autoReset = false;
let DPR = Math.min(window.devicePixelRatio || 1, LK.pixelRatioCap);
renderer.setPixelRatio(DPR);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(cfg.camera.fov, 1, cfg.camera.near, cfg.camera.far);
camera.position.fromArray(cfg.camera.position); camera.lookAt(new THREE.Vector3().fromArray(cfg.camera.target)); camera.updateMatrixWorld();
const camRight = new THREE.Vector3(), camUp = new THREE.Vector3(), camFwd = new THREE.Vector3();
const ORIGIN = new THREE.Vector3().fromArray(cfg.origin);

// ---- shared uniforms ----
const NP = 4, mkV4 = () => Array.from({ length: NP }, () => new THREE.Vector4(0, 0, 0, -1e6));
const U = {
  uTime: { value: 0 }, uC: { value: C }, uP: { value: mkV4() }, uQ: { value: Array.from({ length: NP }, () => new THREE.Vector4()) },
  uR: { value: Array.from({ length: NP }, () => new THREE.Vector4()) }, uK: { value: new THREE.Vector4(P.frontExponent, P.settledFalloff, P.fadeExponent, 0) },
  uDot: { value: ORIGIN.clone() }, uGlow: { value: 0 },
};
const palU = () => ({ uCore: { value: col(PAL.core) }, uNear: { value: col(PAL.near) }, uFar: { value: col(PAL.far) }, uFill: { value: col(PAL.fill) }, uStone: { value: col(PAL.stone) }, uGlass: { value: col(PAL.glass) }, uBronze: { value: col(PAL.bronze) }, uBronzeFar: { value: col(PAL.bronzeFar) }, uDotRim: { value: col(PAL.dotRim) } });

// ---- the room ----
const built = buildRoom(cfg.room);
const fg = new THREE.BufferGeometry();
fg.setAttribute('position', new THREE.BufferAttribute(built.faces.pos, 3));
fg.setAttribute('normal', new THREE.BufferAttribute(built.faces.nrm, 3));
fg.setAttribute('aUv', new THREE.BufferAttribute(built.faces.uv, 2));
fg.setAttribute('aMat', new THREE.BufferAttribute(built.faces.mat, 1));
fg.setIndex(new THREE.BufferAttribute(built.faces.idx, 1));
const faceMat = new THREE.ShaderMaterial({
  vertexShader: S.FACE_VERT, fragmentShader: S.FACE_FRAG, side: THREE.DoubleSide, extensions: { derivatives: true },
  polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 2,
  uniforms: { ...U, ...palU(), uFillGain: { value: LK.fillGain }, uRimGain: { value: LK.rimGain }, uMasonry: { value: LK.masonryGain }, uFront: { value: LK.frontGain }, uGlassHz: { value: LK.glassShimmerHz }, uGlassDepth: { value: LK.glassShimmerDepth }, uBronzeLinger: { value: LK.bronzeLinger }, uPoolR: { value: LK.poolRadius }, uPoolGain: { value: LK.poolGain } },
});
const faces = new THREE.Mesh(fg, faceMat); faces.frustumCulled = false; scene.add(faces);

const lg = new THREE.InstancedBufferGeometry();
lg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3));
lg.setAttribute('corner', new THREE.BufferAttribute(new Float32Array([0, -1, 1, -1, 1, 1, 0, 1]), 2));
lg.setIndex([0, 1, 2, 0, 2, 3]);
lg.setAttribute('iA', new THREE.InstancedBufferAttribute(built.edges.a, 3));
lg.setAttribute('iB', new THREE.InstancedBufferAttribute(built.edges.b, 3));
lg.setAttribute('iMat', new THREE.InstancedBufferAttribute(built.edges.mat, 1));
lg.instanceCount = built.edges.count;
const resU = { uRes: { value: new THREE.Vector2(1, 1) }, uDpr: { value: DPR } };
const lineMat = new THREE.ShaderMaterial({
  vertexShader: S.LINE_VERT, fragmentShader: S.LINE_FRAG, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: true, side: THREE.DoubleSide,
  uniforms: { ...U, ...palU(), ...resU, uW: { value: LK.lineWidthPx }, uWFar: { value: LK.farLineWidthPx }, uWFadeNear: { value: LK.widthFadeNear }, uWFadeFar: { value: LK.widthFadeFar }, uBias: { value: 0.0006 }, uLineGain: { value: LK.lineGain }, uFront: { value: LK.frontGain }, uFrontPx: { value: LK.frontWidthPx }, uGlassHz: { value: LK.glassShimmerHz }, uGlassDepth: { value: LK.glassShimmerDepth }, uBronzeLinger: { value: LK.bronzeLinger }, uDFNear: { value: LK.depthFadeNear }, uDFFar: { value: LK.depthFadeFar }, uDFMin: { value: LK.depthFadeMin } },
});
const lines = new THREE.Mesh(lg, lineMat); lines.frustumCulled = false; lines.renderOrder = 1; scene.add(lines);

// ---- marine snow (capped, GPU-animated, lit only by the ring) ----
{
  const n = Math.min(cfg.particles.count, 2000), seed = new Float32Array(n * 4);
  let s = 12345; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < n * 4; i++) seed[i] = rnd();
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4));
  const m = new THREE.ShaderMaterial({ vertexShader: S.SNOW_VERT, fragmentShader: S.SNOW_FRAG, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    uniforms: { ...U, uPx: { value: cfg.particles.sizePx * DPR }, uHeight: { value: cfg.particles.height }, uFall: { value: cfg.particles.fall }, uWander: { value: cfg.particles.wander }, uGain: { value: cfg.particles.gain }, uBox: { value: new THREE.Vector3(cfg.room.length, cfg.particles.height, cfg.room.width) }, uCol: { value: col(PAL.near) } } });
  const pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.renderOrder = 2; scene.add(pts); var snowMat = m;
}

// ---- the singer (placeholder dot) and the inward shimmer ----
const dotMat = new THREE.ShaderMaterial({ vertexShader: S.DOT_VERT, fragmentShader: S.DOT_FRAG, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: true,
  uniforms: { uSize: { value: LK.dotGlowRadius * 2.2 }, uRim: { value: col(PAL.dotRim) }, uCoreC: { value: col(PAL.dotCore) }, uCoreR: { value: LK.dotRadius / (LK.dotGlowRadius * 2.2) }, uGlowR: { value: LK.dotGlowRadius / (LK.dotGlowRadius * 2.2) }, uLevel: { value: LK.dotIdle }, uFlick: { value: 0 } } });
const dot = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), dotMat); dot.position.copy(ORIGIN); dot.frustumCulled = false; dot.renderOrder = 4; scene.add(dot);
const shimE = Array.from({ length: 16 }, () => new THREE.Vector4(0, 0, 0, 0));
const shimMat = new THREE.ShaderMaterial({ vertexShader: S.DOT_VERT, fragmentShader: S.SHIMMER_FRAG, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false,
  uniforms: { uSize: { value: LK.shimmerRadius }, uTime: U.uTime, uGain: { value: LK.shimmerGain }, uLead: { value: LK.shimmerLead }, uE: { value: shimE } } });
const shim = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), shimMat); shim.position.copy(ORIGIN); shim.frustumCulled = false; shim.renderOrder = 5; scene.add(shim);

// ---- optional bloom (wavefront and warm lights only: high threshold) ----
const post = (() => {
  const mk = (frag, uniforms) => new THREE.ShaderMaterial({ vertexShader: S.FS_VERT, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false });
  const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const mesh = new THREE.Mesh(tri, null); mesh.frustumCulled = false;
  const fsScene = new THREE.Scene(); fsScene.add(mesh); const fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const rtOpt = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false };
  const sceneRT = new THREE.WebGLRenderTarget(4, 4, { ...rtOpt, depthBuffer: true }), a = new THREE.WebGLRenderTarget(4, 4, rtOpt), b = new THREE.WebGLRenderTarget(4, 4, rtOpt);
  const mBright = mk(S.BRIGHT_FRAG, { tex: { value: sceneRT.texture }, uThr: { value: cfg.bloom.threshold }, uTexel: { value: new THREE.Vector2() } });
  const mBlur = mk(S.BLUR_FRAG, { tex: { value: null }, uDir: { value: new THREE.Vector2() } });
  const mComp = mk(S.COMPOSE_FRAG, { tex: { value: sceneRT.texture }, bloom: { value: a.texture }, uStrength: { value: cfg.bloom.strength } });
  const pass = (m, target) => { mesh.material = m; renderer.setRenderTarget(target); renderer.render(fsScene, fsCam); };
  return {
    enabled: bloomOn,
    resize(w, h) { sceneRT.setSize(w, h); const bw = Math.max(2, Math.round(w * cfg.bloom.scale)), bh = Math.max(2, Math.round(h * cfg.bloom.scale)); a.setSize(bw, bh); b.setSize(bw, bh); mBright.uniforms.uTexel.value.set(0.5 / w, 0.5 / h); this.bw = bw; this.bh = bh; },
    render() {
      renderer.setRenderTarget(sceneRT); renderer.render(scene, camera);
      pass(mBright, a);
      mBlur.uniforms.tex.value = a.texture; mBlur.uniforms.uDir.value.set(1 / this.bw, 0); pass(mBlur, b);
      mBlur.uniforms.tex.value = b.texture; mBlur.uniforms.uDir.value.set(0, 1 / this.bh); pass(mBlur, a);
      mBlur.uniforms.tex.value = a.texture; mBlur.uniforms.uDir.value.set(1.5 / this.bw, 0); pass(mBlur, b);
      mBlur.uniforms.tex.value = b.texture; mBlur.uniforms.uDir.value.set(0, 1.5 / this.bh); pass(mBlur, a);
      pass(mComp, null);
    },
  };
})();

function resize() {
  const w = Math.max(1, window.innerWidth), h = Math.max(1, window.innerHeight);
  DPR = Math.min(window.devicePixelRatio || 1, LK.pixelRatioCap); renderer.setPixelRatio(DPR); renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  const bw = renderer.domElement.width, bh = renderer.domElement.height;
  resU.uRes.value.set(bw, bh); resU.uDpr.value = DPR; snowMat.uniforms.uPx.value = cfg.particles.sizePx * DPR;
  post.resize(bw, bh);
  camRight.setFromMatrixColumn(camera.matrixWorld, 0); camUp.setFromMatrixColumn(camera.matrixWorld, 1); camera.getWorldDirection(camFwd);
}
window.addEventListener('resize', resize); window.addEventListener('orientationchange', resize); resize();

// ---- audio, pulses, echoes ----
const audio = createAudio(cfg);
let T = 0, pulseSeq = 0, glow = 0, flick = 0, voice = null, down = null, lastTapEvt = null, tapToDraw = null, lastVib = -1;
const pulses = [], echoLog = [];
const maxLinger = Math.max(1, LK.bronzeLinger);
const hapticTick = () => { try { if (navigator.vibrate && T - lastVib > 0.05) { navigator.vibrate(6); lastVib = T; } } catch (e) { /* iOS: none */ } };

// listener space for audio: camera yaw only (right, up, forward)
function listenerDir(dir) {
  const f = new THREE.Vector3(camFwd.x, 0, camFwd.z).normalize(), r = new THREE.Vector3().crossVectors(f, new THREE.Vector3(0, 1, 0));
  const d = new THREE.Vector3(dir[0], dir[1], dir[2]);
  return [d.dot(r), d.y, -d.dot(f)];
}

function startPulse(kind, p) {
  const res = computeEchoes(cfg.room, cfg.origin, { c: C, count: cfg.rays.count, binSize: cfg.rays.binSize, maxVoices: cfg.rays.maxVoices, probeWeight: cfg.rays.probeWeight });
  const id = ++pulseSeq, ctxT0 = audio.now();
  const pu = { id, kind, t0: T, ctxT0, reach: p.reach, band: p.band, afterglow: p.afterglow, fade: p.fade, dissolve: p.dissolve, freq: p.freq, rays: res.rays, hits: res.hits, groups: res.groups, echoes: [] };
  const lat = audio.latency();
  for (let i = 0; i < res.echoes.length; i++) {
    const e = res.echoes[i];
    const echo = { ...e, index: i, returnT: T + e.delay, visualT: T + e.delay + lat, fired: false, ctxWhen: null };
    echo.ctxWhen = ctxT0 === null ? null : audio.echo(e, ctxT0 + e.delay, p.freq, i, listenerDir(e.dir));
    pu.echoes.push(echo);
    echoLog.push({ pulse: id, kind, material: e.material, distance: e.distance, expectedDelay: delayFor(e.distance, C), scheduledDelay: echo.returnT - T, audioDelay: echo.ctxWhen === null ? null : echo.ctxWhen - ctxT0, surfaces: e.surfaces.join('+'), dir: e.dir.map((x) => +x.toFixed(3)) });
  }
  pulses.push(pu); while (pulses.length > P.maxPulses) pulses.shift();
  glow = 1; if (kind === 'tap') flick = 0;
  return pu;
}
const tapParams = (freq) => ({ ...P.tap, freq });
function holdParams(h, freq) {
  const u = Math.min(1, Math.max(0, (h - P.hold.noteMin) / (P.holdMax - P.hold.noteMin)));
  return { reach: P.hold.reachMin + (P.hold.reachMax - P.hold.reachMin) * u, band: P.hold.bandMin + (P.hold.bandMax - P.hold.bandMin) * u, afterglow: P.hold.afterglow, fade: P.hold.fade, dissolve: P.hold.dissolve, freq };
}

function onDown(e) {
  if (e.isPrimary === false || down) return;
  if (e.cancelable) e.preventDefault();
  lastTapEvt = e.timeStamp;
  audio.unlock();                                  // the first tap unlocks audio and sings
  const x = e.clientX / window.innerWidth, y = e.clientY / window.innerHeight, f = audio.noteFreq(x, y);
  down = { id: e.pointerId, t: T, f, hold: false };
  startPulse('tap', tapParams(f));
  voice = audio.startNote(f);
  try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* optional */ }
}
function fireHold() {
  const h = Math.min(P.holdMax, T - down.t);
  startPulse('hold', holdParams(h, down.f)); if (voice) voice.release(0); voice = null; down = null;
}
function onUp(e) {
  if (!down || (e.pointerId !== undefined && e.pointerId !== down.id)) return;
  if (e.cancelable) e.preventDefault();
  if (down.hold) fireHold(); else { if (voice) voice.release(Math.max(0, P.tap.noteLength - (T - down.t))); voice = null; down = null; }
}
window.addEventListener('pointerdown', onDown, { passive: false });
window.addEventListener('pointerup', onUp, { passive: false });
window.addEventListener('pointercancel', onUp, { passive: false });
for (const ev of ['touchstart', 'touchmove', 'touchend']) window.addEventListener(ev, (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false });
for (const ev of ['contextmenu', 'gesturestart', 'gesturechange', 'dragstart', 'selectstart']) window.addEventListener(ev, (e) => e.preventDefault());

// ---- update / render ----
function packPulses() {
  for (let i = 0; i < NP; i++) {
    const p = pulses[i] || null;
    if (!p) { U.uQ.value[i].set(0, 0, 0, 0); U.uP.value[i].set(0, 0, 0, -1e6); continue; }
    U.uP.value[i].set(ORIGIN.x, ORIGIN.y, ORIGIN.z, p.t0);
    U.uQ.value[i].set(p.reach, p.band, p.afterglow, p.fade);
    U.uR.value[i].set(P.flashDuration, P.flashGain, p.dissolve, 0);
  }
}
function update(dt) {
  T += dt; U.uTime.value = T;
  if (down && !down.hold && T - down.t >= P.holdThreshold) down.hold = true;
  if (down && down.hold && T - down.t >= P.holdMax) fireHold();
  for (let i = pulses.length - 1; i >= 0; i--) { const p = pulses[i]; if (T > p.t0 + p.reach / C + (p.afterglow + p.fade) * maxLinger + 0.3 && p.echoes.every((e) => e.fired)) pulses.splice(i, 1); }
  flick *= Math.exp(-dt / 0.07);
  for (const p of pulses) for (const e of p.echoes) if (!e.fired && T >= e.visualT) { e.fired = true; flick = 1; hapticTick(); }
  glow = Math.max(0, glow - dt / 0.6);
  const hold = down && down.hold ? Math.min(1.5, T - down.t) / 1.5 : 0;
  const breath = Math.pow(0.5 + 0.5 * Math.sin((T / LK.dotBreathPeriod) * Math.PI * 2 - Math.PI / 2), 3);
  const level = LK.dotIdle * (0.55 + 0.45 * breath) + glow * 0.9 + hold * 0.6;
  dotMat.uniforms.uLevel.value = level; dotMat.uniforms.uFlick.value = flick; U.uGlow.value = Math.min(1.4, glow + hold);
  packPulses();
  // shimmer list: nearest-in-time echoes still converging
  const list = [];
  for (const p of pulses) for (const e of p.echoes) if (e.visualT > T - 0.02 && e.visualT < T + LK.shimmerLead + 0.05) list.push(e);
  list.sort((a, b) => a.visualT - b.visualT);
  for (let i = 0; i < 16; i++) {
    const e = list[i]; if (!e) { shimE[i].set(0, 0, 0, 0); continue; }
    let sx = e.dir[0] * camRight.x + e.dir[1] * camRight.y + e.dir[2] * camRight.z, sy = e.dir[0] * camUp.x + e.dir[1] * camUp.y + e.dir[2] * camUp.z;
    const l = Math.hypot(sx, sy); if (l < 0.05) { sx = 0; sy = -1; } else { sx /= l; sy /= l; }
    shimE[i].set(sx, sy, e.visualT, e.size);
  }
}

const frames = [];
let lastReal = 0, dbgAcc = 0;
function render() {
  renderer.info.reset();
  if (post.enabled) post.render(); else { renderer.setRenderTarget(null); renderer.render(scene, camera); }
  if (lastTapEvt !== null) { tapToDraw = performance.now() - lastTapEvt; lastTapEvt = null; }
}
function stats() {
  if (!frames.length) return null;
  const s = [...frames].sort((a, b) => a - b), q = (p) => s[Math.min(s.length - 1, Math.floor(p * s.length))];
  const avg = frames.reduce((a, b) => a + b, 0) / frames.length;
  return { frames: frames.length, avgMs: avg, avgFps: 1000 / avg, p50: q(0.5), p95: q(0.95), p99: q(0.99), maxMs: s[s.length - 1], over33: frames.filter((x) => x > 33.4).length };
}
let stressAcc = 0;
function frame(now) {
  requestAnimationFrame(frame);
  if (FLAG.manual) return;
  const real = now / 1000, dt = lastReal ? Math.min(0.1, real - lastReal) : 1 / 60; lastReal = real;
  if (frames.length >= cfg.debug.frameWindow) frames.shift(); frames.push(dt * 1000);
  if (FLAG.stress) { stressAcc += dt; if (stressAcc >= cfg.debug.stressInterval) { stressAcc = 0; startPulse('tap', tapParams(audio.noteFreq(Math.random(), Math.random()))); } }
  update(dt); render();
  if (FLAG.debug) { dbgAcc += dt; if (dbgAcc > 0.25) { dbgAcc = 0; showDebug(); } }
}
const dbgEl = document.getElementById('dbg');
function showDebug() {
  const s = stats(), ai = audio.info();
  dbgEl.style.display = 'block';
  dbgEl.textContent = [
    s ? `fps ${s.avgFps.toFixed(1)}  frame ${s.avgMs.toFixed(1)}ms  p95 ${s.p95.toFixed(1)}  p99 ${s.p99.toFixed(1)}  max ${s.maxMs.toFixed(1)}  >33ms ${s.over33}` : 'fps ...',
    `bloom ${post.enabled ? 'on' : 'off'}  dpr ${DPR}  calls ${renderer.info.render.calls}  pulses ${pulses.length}${FLAG.stress ? '  STRESS' : ''}`,
    ai ? `audio ${ai.state}  base ${(ai.baseLatency * 1000 || 0).toFixed(0)}ms  out ${(ai.outputLatency * 1000 || 0).toFixed(0)}ms` : 'audio: locked (tap)',
    `tap->draw ${tapToDraw === null ? '-' : tapToDraw.toFixed(1) + 'ms'}  vibrate ${navigator.vibrate ? 'yes' : 'no'}`,
  ].join('\n');
}
if (FLAG.debug) showDebug();

// ---- test and measurement hooks ----
function advance(total, sub = 1 / 60) { let t = 0; while (t < total - 1e-9) { const d = Math.min(sub, total - t); update(d); t += d; } render(); }
window.__p1 = {
  cfg, flags: FLAG, C, audio,
  get T() { return T; }, get pulses() { return pulses; }, echoLog, get tapToDrawMs() { return tapToDraw; },
  advance, step(dt) { update(dt); render(); }, stats, resetStats() { frames.length = 0; },
  setBloom(on) { post.enabled = !!on; },
  state() { return { T, pulses: pulses.map((p) => ({ id: p.id, kind: p.kind, t0: p.t0, reach: p.reach, band: p.band, rays: p.rays, hits: p.hits, groups: p.groups, echoes: p.echoes.length, freq: p.freq })), audio: audio.info(), draws: renderer.info.render.calls, triangles: renderer.info.render.triangles, dpr: DPR, size: [canvas.width, canvas.height], bloom: post.enabled, edgeSegments: built.stats.edgeSegments }; },
  frameStats() {
    render(); const gl = renderer.getContext(), w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, px = new Uint8Array(w * h * 4);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
    let black = 0, warm = 0, sum = 0; const n = w * h;
    for (let i = 0; i < px.length; i += 4) { const r = px[i], g = px[i + 1], b = px[i + 2], m = Math.max(r, g, b); if (m <= 8) black++; if (r > b + 30 && r > 90) warm++; sum += m; }
    return { w, h, blackFraction: black / n, warmPixels: warm, meanMax: sum / n };
  },
  echoesFor(origin, max = 1000) { return computeEchoes(cfg.room, origin, { c: C, count: cfg.rays.count, binSize: cfg.rays.binSize, maxVoices: max, probeWeight: cfg.rays.probeWeight }); },
};
requestAnimationFrame(frame);

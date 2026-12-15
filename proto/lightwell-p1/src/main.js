// LIGHTWELL P1: input, loop, UI, hooks. Flags are #hash only.
import cfgMain from '../data/lightwell.tunables.json';
import cfgAlt from '../data/lightwell.tunables.alt.json';
import { Sim, mulberry32 } from './sim.js';
import { makeCamera } from './camera.js';
import { pickAssist } from './aim.js';
import { Gun, HitStop, Trauma } from './feel.js';
import { createAudio } from './audio.js';
import { createView } from './render.js';

const flags = {}; for (const tok of location.hash.split(/[#&]/).filter(Boolean)) { const [k, v] = tok.split('='); flags[k] = v === undefined ? true : v; }
const cfg = structuredClone(flags.tune === 'alt' ? cfgAlt : cfgMain);
const seed = Number.isFinite(+flags.seed) && flags.seed !== undefined ? +flags.seed : 1;
const $ = (id) => document.getElementById(id);
const canvas = $('c'), stage = $('stage');
const calm = !!flags.calm, haptics = !flags.nohaptic && typeof navigator !== 'undefined' && 'vibrate' in navigator;

const sim = new Sim(cfg, { seed, stress: !!flags.stress });
const gun = new Gun(cfg.gun), hs = new HitStop(cfg.feel), trauma = new Trauma({ ...cfg.feel }, calm); trauma.f.kickDegHint = cfg.gun.kickDeg;
const audio = createAudio(cfg, flags);
// visual tunables: the alt tuning file only changes gameplay, so it falls back to the main visual block (cfg itself is never mutated)
const vis = cfg.visual || cfgMain.visual;
const view = createView(canvas, cfg, flags, vis);
let cam = null, W = 0, H = 0;

// ---------- state ----------
let frameIndex = 0, lastMs = performance.now(), acc = 0, rt = 0, paused = false, manual = false, titleUp = !flags.stress, runIndex = 0;
let frozenMs = 0, tip = 0, overRealMs = 0, cardShownMs = 0, lastHit = null, muzzleUntil = 0, pendingFlash = null, shotSeq = 0;
let best = 0; try { best = +(localStorage.getItem('lightwell.best') || 0) || 0; } catch (e) { /* sandboxed: keep in memory */ }
let prevBest = best;
const flashUntil = new Map(), pointers = new Map(), counters = new Map(), inputLog = [], flashLog = [], frames = [], frameTimes = [];
const gunRng = mulberry32(seed * 31 + 5);
const hooksOn = !!flags.test;

// ---------- layout ----------
function layout() {
  W = window.innerWidth; H = window.innerHeight; cam = makeCamera(W, H, cfg); view.resize(W, H, cam); sim.setThumbWall(cam.thumbWall);
}
window.addEventListener('resize', layout); window.addEventListener('orientationchange', layout); layout();

// ---------- UI ----------
const el = { score: $('score'), best: $('best'), lives: $('lives'), ammo: $('ammo'), title: $('title'), ring: $('ring'), hint: $('hint'), card: $('card'), paused: $('paused'), reticle: $('reticle'), dbg: $('dbg') };
const edges = { top: $('e-top'), bottom: $('e-bottom'), left: $('e-left'), right: $('e-right') };
let lastScore = -1, lastLives = -1, lastBest = -1;
const place = (n, x, y) => { n.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; };
function updateHud() {
  if (sim.score !== lastScore) { el.score.textContent = sim.score; if (lastScore >= 0 && sim.score > lastScore) { el.score.classList.remove('bump'); void el.score.offsetWidth; el.score.classList.add('bump'); } lastScore = sim.score; }
  const b = Math.max(best, sim.score); if (b !== lastBest) { el.best.textContent = 'BEST ' + b; lastBest = b; }
  if (sim.lives !== lastLives) { el.lives.innerHTML = Array.from({ length: cfg.lives }, (_, i) => `<i class="${i < sim.lives ? '' : 'off'}"></i>`).join(''); lastLives = sim.lives; }
  const ak = gun.reloading ? -1 : gun.ammo;
  if (ak !== lastAmmo) {
    if (!el.ammo.children.length) el.ammo.innerHTML = '<i></i>'.repeat(cfg.gun.magazine);
    el.ammo.classList.toggle('rl', ak < 0); [...el.ammo.children].forEach((n, i) => n.classList.toggle('off', ak >= 0 && i >= ak)); lastAmmo = ak;
  }
}
let lastAmmo = -2;
function showChain(ev) {
  let c = counters.get(ev.chain);
  if (!c) { const free = [...document.querySelectorAll('.cnt')].find((n) => !n.dataset.chain || performance.now() > +n.dataset.until); if (!free) return; c = { n: free }; counters.set(ev.chain, c); free.dataset.chain = ev.chain; const p = cam.project(ev.x, ev.y, -ev.depth); c.x = p.x; c.y = p.y; }
  c.n.firstChild.textContent = 'x' + ev.links; c.n.style.display = 'block';
  c.n.classList.toggle('big', ev.links >= 5 && ev.links < 8); c.n.classList.toggle('huge', ev.links >= 8);
  c.n.classList.remove('pop'); void c.n.offsetWidth; c.n.classList.add('pop'); c.n.dataset.until = performance.now() + cfg.fall.counterSeconds * 1000; c.t0 = performance.now();
}
function updateCounters(now) {
  for (const [id, c] of counters) {
    const age = (now - c.t0) / 1000;
    if (now > +c.n.dataset.until) { c.n.style.display = 'none'; c.n.dataset.chain = ''; counters.delete(id); continue; }
    place(c.n, c.x, c.y - 40 - age * 28); c.n.style.opacity = Math.min(1, (+c.n.dataset.until - now) / 300);
  }
}

// ---------- shooting ----------
function vib(ms) { if (haptics) { try { navigator.vibrate(ms); } catch (e) { /* ignore */ } } }
function shoot(x, y, spread, kind, nowMs) {
  const r = cam.ray(x, y); let d = r.d;
  if (spread > 0) {
    const a = gunRng() * Math.PI * 2, m = Math.tan((spread * Math.PI) / 180) * Math.sqrt(gunRng());
    const nd = [d[0] + Math.cos(a) * m, d[1] + Math.sin(a) * m, d[2]], n = Math.hypot(...nd); d = nd.map((v) => v / n);
  }
  const assist = pickAssist(sim.zombies, cam, x, y, cfg.gun, cfg.zombies);
  const res = sim.shoot(r.o, d, assist);
  view.tracer(view.gunPoint, res.point, nowMs);
  muzzleUntil = nowMs + 70; pendingFlash = ++shotSeq; view.onShot(nowMs);
  trauma.add(cfg.feel.traumaShot); trauma.addKick(cfg.gun.kickDeg);
  audio.gunshot();
  inputLog.push({ type: 'shot', seq: shotSeq, t: nowMs, kind, x, y, hit: res.hit, part: res.part || null, frame: frameIndex });
  return res;
}
function onGun(res, nowMs) {
  if (!res) return;
  if (res.dry) { audio.dry(); return; }
  if (res.fired) { shoot(res.x, res.y, res.spread, res.kind, nowMs); if (res.reload) audio.reload(); }
}

// ---------- sim events -> feel ----------
let whooshes = [];
sim.on((ev) => {
  const now = performance.now();
  switch (ev.e) {
    case 'hit': {
      lastHit = ev.p; const z = sim.zombies.find((q) => q.id === ev.id);
      if (!ev.killed) { flashUntil.set(ev.id, now + cfg.feel.flashMs); }
      if (ev.part === 'head') audio.headHit(); else audio.bodyHit();
      if (z && ev.p && !ev.killed) view.burst(ev.p[0], ev.p[1], ev.p[2], 6, [z.nx, z.ny]);
      view.onHit(ev.id, now, ev.p, z ? [z.nx, z.ny] : null, ev.killed, ev.type === 'brute');
      break;
    }
    case 'kill': {
      const head = ev.part === 'head', brute = ev.type === 'brute';
      audio.kill(); vib(12);
      trauma.add(brute ? cfg.feel.traumaBrute : head ? cfg.feel.traumaHead : cfg.feel.traumaKill);
      hs.request(brute ? cfg.feel.hitstopBruteMs : head ? cfg.feel.hitstopHeadMs : cfg.feel.hitstopBodyMs, now, 'kill:' + ev.type + ':' + ev.part);
      const p = lastHit || [ev.x, ev.y, -ev.depth], z = sim.zombies.find((q) => q.id === ev.id);
      view.burst(p[0], p[1], p[2], head ? cfg.feel.dustHead : cfg.feel.dustKill, z ? [z.nx, z.ny] : null);
      flashUntil.set(ev.id, now + cfg.feel.flashMs);
      break;
    }
    case 'fall': {
      whooshes = whooshes.filter((t) => now - t < 150);
      if (whooshes.length < 2) { whooshes.push(now); const z = sim.zombies.find((q) => q.id === ev.id); audio.whoosh(z ? (cam.project(z.x, z.y, -z.depth).x / W) * 2 - 1 : 0); }
      break;
    }
    case 'knock': break;
    case 'thud': audio.thud(ev.delay, ev.at, ev.id); break;
    case 'chain': {
      showChain(ev);
      const z = sim.zombies.find((q) => q.chain && q.chain.id === ev.chain);
      audio.chainLink(ev.links, z ? (cam.project(z.x, z.y, -z.depth).x / W) * 2 - 1 : 0);
      if (ev.links === 3) hs.request(cfg.feel.hitstopChain3Ms, now, 'chain3');
      break;
    }
    case 'grab': audio.grabStart(); break;
    case 'screech': audio.screech(); break;
    case 'lifeLost': audio.lifeLost(); trauma.add(cfg.feel.traumaLife); vib(40); break;
    case 'over': {
      overRealMs = now; best = Math.max(best, sim.score);
      try { localStorage.setItem('lightwell.best', String(best)); } catch (e) { /* ignore */ }
      el.card.classList.toggle('newbest', ev.score > 0 && ev.score >= best && ev.score > prevBest);
      $('c-time').textContent = ev.held.toFixed(1) + ' s'; $('c-drop').textContent = ev.dropped; $('c-chain').textContent = 'x' + ev.bestChain; $('c-score').textContent = ev.score; $('c-best').textContent = best;
      break;
    }
    default: break;
  }
});

// ---------- input ----------
function pos(e) { return { x: e.clientX, y: e.clientY }; }
function restart() {
  runIndex++; sim.reset(seed + runIndex); gun.reset(); hs.remaining = 0; acc = 0; tip = 0; overRealMs = 0; cardShownMs = 0;
  el.card.style.display = 'none'; el.card.classList.remove('show'); prevBest = best; canvas.style.opacity = '1'; lastScore = lastLives = lastBest = -1; flashUntil.clear(); lastHit = null;
  inputLog.push({ type: 'restart', t: performance.now(), frame: frameIndex });
}
function onDown(e) {
  e.preventDefault(); audio.unlock();
  const now = performance.now(), p = pos(e);
  inputLog.push({ type: 'pointerdown', t: now, frame: frameIndex, x: p.x, y: p.y });
  if (paused) { paused = false; el.paused.style.display = 'none'; audio.resume(); lastMs = performance.now(); return; }
  if (sim.phase === 'over') { if (cardShownMs && now - cardShownMs >= cfg.feel.restartLockMs) restart(); return; }
  if (sim.phase === 'ready') { sim.start(); titleUp = false; el.title.style.display = 'none'; }
  pointers.set(e.pointerId, { x: p.x, y: p.y, downT: now, holding: false });
  onGun(gun.tap(now, p.x, p.y), now);
}
function onMove(e) { const q = pointers.get(e.pointerId); if (q) { q.x = e.clientX; q.y = e.clientY; } }
function onUp(e) { pointers.delete(e.pointerId); el.reticle.style.display = 'none'; audio.unlock(); }
canvas.addEventListener('pointerdown', onDown); canvas.addEventListener('pointermove', onMove);
canvas.addEventListener('pointerup', onUp); canvas.addEventListener('pointercancel', onUp);
el.card.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); audio.unlock(); const now = performance.now(); if (sim.phase === 'over' && cardShownMs && now - cardShownMs >= cfg.feel.restartLockMs) restart(); });
for (const t of ['touchstart', 'touchmove', 'gesturestart', 'contextmenu', 'dblclick']) document.addEventListener(t, (e) => e.preventDefault(), { passive: false });
function pause() { if (sim.phase !== 'running' || paused) return; paused = true; el.paused.style.display = 'block'; audio.suspend(); pointers.clear(); }
$('pause').addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); pause(); });
document.addEventListener('visibilitychange', () => { if (document.hidden || document.visibilityState === 'hidden') { pause(); audio.suspend(); } });

// ---------- loop ----------
function advance(dtReal) {
  if (sim.phase === 'ready') return;
  let d = dtReal; const used = hs.consume(d); frozenMs += used * 1000; d -= used;
  acc += d; let n = 0; const step = cfg.sim.step;
  while (acc >= step && n < cfg.sim.maxCatchupSteps) { sim.step(); acc -= step; n++; }
  if (n === cfg.sim.maxCatchupSteps) acc = 0;
}
let dbgNext = 0;
function frame() {
  requestAnimationFrame(frame);
  const nowMs = performance.now(); let dt = Math.min(0.1, (nowMs - lastMs) / 1000); lastMs = nowMs; frameIndex++;
  if (!paused) rt += dt;
  frameTimes.push(dt * 1000); if (frameTimes.length > 4000) frameTimes.shift();
  // gun: queued tap, reload, hold auto-fire at the reticle 64 px above the finger
  if (!paused) {
    for (const r of gun.update(nowMs)) { if (r.fired) onGun(r, nowMs); }
    let holdShown = false;
    for (const p of pointers.values()) {
      if (!p.holding && nowMs - p.downT >= cfg.gun.holdThresholdMs) p.holding = true;
      if (p.holding && sim.phase === 'running') {
        const ry = p.y - cfg.gun.reticleOffsetPx; holdShown = true; place(el.reticle, p.x, ry); el.reticle.style.display = 'block';
        onGun(gun.hold(nowMs, p.x, ry), nowMs);
      }
    }
    if (!holdShown) el.reticle.style.display = 'none';
  }
  if (!paused && !manual) advance(dt);
  trauma.update(paused ? 0 : dt);
  if (!paused && sim.phase === 'running') audio.maybeGroan(rt, sim.zombies, cam);
  if (hooksOn) { frames.push({ rt: nowMs, sim: sim.time, frame: frameIndex, hs: hs.remaining }); if (frames.length > 3000) frames.shift(); }

  // game over: tip the camera forward (fade under #calm), then the card
  if (sim.phase === 'over' && overRealMs) {
    const k = Math.min(1, (nowMs - overRealMs) / (cfg.camera.tipSeconds * 1000));
    if (calm) canvas.style.opacity = String(1 - 0.6 * k); else tip = k;
    if (k >= 1 && !cardShownMs) { cardShownMs = nowMs; el.card.style.display = 'block'; el.card.classList.add('show'); }
  }
  // shake / kick -> canvas transform (all zero under #calm)
  const off = trauma.offset(), kickPx = trauma.kick > 0 ? cam.f * Math.tan((trauma.kick * Math.PI) / 180) : 0;
  V.off = { x: off.x, y: off.y + kickPx, rot: off.rot, kickPx };
  canvas.style.transform = (off.x || off.y || kickPx || off.rot) ? `translate(${off.x.toFixed(2)}px,${(off.y + kickPx).toFixed(2)}px) rotate(${off.rot.toFixed(3)}deg) scale(1.04)` : '';

  view.render(sim, { rt, dt: paused ? 0 : dt, alpha: sim.phase === 'ready' ? 1 : acc / cfg.sim.step, nowMs, flashUntil, tip, muzzleUntil, frozen: hs.remaining > 0 });
  autoQuality(dt);
  if (pendingFlash) { flashLog.push({ seq: pendingFlash, frame: frameIndex, t: nowMs }); pendingFlash = null; }
  if (frameIndex === 2) { document.documentElement.dataset.ready = '1'; }

  // UI
  updateHud(); updateCounters(nowMs);
  const marked = sim.zombies.find((z) => z.id === sim.markedId);
  const showMark = marked && marked.state === 'climb' && sim.phase !== 'over' && sim.time < 4 && !paused;
  if (showMark) { const hp = cam.project(marked.x, marked.y, -(marked.depth + cfg.zombies.climber.headR)); el.ring.style.left = hp.x.toFixed(1) + 'px'; el.ring.style.top = hp.y.toFixed(1) + 'px'; el.ring.style.display = 'block'; if (sim.phase === 'ready' && !titleUp) { el.hint.style.left = hp.x.toFixed(1) + 'px'; el.hint.style.top = hp.y.toFixed(1) + 'px'; el.hint.style.display = 'block'; } else el.hint.style.display = 'none'; }
  else { el.ring.style.display = 'none'; el.hint.style.display = 'none'; }
  const inten = { top: 0, bottom: 0, left: 0, right: 0 };
  if (!calm && sim.phase !== 'over') for (const z of sim.zombies) if (z.state === 'grab') { const k = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(z.grabT * Math.PI * 4 - Math.PI / 2)); const e = cam.edgeOf(z.wall); inten[e] = Math.max(inten[e], k); }
  for (const k in edges) edges[k].style.opacity = String(inten[k]);
  if (flags.debug && nowMs > dbgNext) { dbgNext = nowMs + 250; el.dbg.style.display = 'block'; el.dbg.textContent = perfText(); }
}
// ---------- quality tier: #low / #high force it; otherwise drop to low if fps stays under autoLowFps for autoLowSeconds ----------
// Off under #test (so evidence and tests see a fixed tier) unless #autoq is also set.
const autoOn = !flags.low && !flags.high && (!hooksOn || !!flags.autoq);
let emaFps = 60, underFor = 0, armT = 0; const qLog = [];
function autoQuality(dt) {
  if (!autoOn || view.quality === 'low' || paused || document.hidden || dt <= 0) return;
  armT += dt; if (armT < vis.quality.autoArmAfterSeconds) return;
  emaFps += (1 / Math.max(dt, 1e-3) - emaFps) * Math.min(1, dt / 0.5);
  underFor = emaFps < vis.quality.autoLowFps ? underFor + dt : 0;
  if (underFor >= vis.quality.autoLowSeconds) {
    // step 1: drop the internal render scale (keeps bloom and grade); step 2: the low tier
    if (view.scale > vis.quality.autoScale) { qLog.push({ t: performance.now(), fps: emaFps, from: 'high@1', to: 'high@' + vis.quality.autoScale }); view.setScale(vis.quality.autoScale); }
    else { qLog.push({ t: performance.now(), fps: emaFps, from: 'high@' + view.scale, to: 'low' }); view.setQuality('low'); }
    underFor = 0; armT = 0;
  }
}
function pct(a, p) { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; }
function perfStats(n = 600) {
  const a = frameTimes.slice(-n), avg = a.reduce((x, y) => x + y, 0) / (a.length || 1);
  return { frames: a.length, avgMs: avg, fps: 1000 / avg, p50: pct(a, 0.5), p95: pct(a, 0.95), p99: pct(a, 0.99), drawCalls: view.drawCalls(), triangles: view.triangles(), alive: sim.alive() };
}
function perfText() {
  const s = perfStats(), l = audio.latency();
  return `fps ${s.fps.toFixed(1)}  frame p50 ${s.p50.toFixed(1)} p95 ${s.p95.toFixed(1)} p99 ${s.p99.toFixed(1)} ms\ndraws ${s.drawCalls} tris ${s.triangles}  alive ${s.alive}  dpr ${view.dpr}  q ${view.quality}\naudio base ${l ? l.baseLatency?.toFixed(4) : '-'} out ${l ? l.outputLatency?.toFixed(4) : '-'}\nwave ${sim.nextWave - 1}  t ${sim.time.toFixed(1)}  seed ${seed}`;
}
const V = { off: { x: 0, y: 0, rot: 0, kickPx: 0 } };

// ---------- test hooks (#test only) ----------
if (hooksOn) {
  window.__lightwell = {
    sim, cfg, hs, gun, audio, view,
    get frame() { return frameIndex; }, get frozenMs() { return frozenMs; },
    tunables: () => cfg, state: () => ({ phase: sim.phase, time: sim.time, lives: sim.lives, score: sim.score, paused, titleUp, cardVisible: el.card.style.display === 'block', best, bestChain: sim.bestChain, dropped: sim.dropped, markedId: sim.markedId, alive: sim.alive(), runIndex, orientation: cam.landscape ? 'landscape' : 'portrait', fovDeg: cam.fovDeg }),
    log: () => sim.log, inputLog: () => inputLog, flashLog: () => flashLog, frames: () => frames, hitstopLog: () => hs.log, shotLog: () => gun.shotLog,
    zombies: () => sim.zombies.map((z) => ({ id: z.id, type: z.type, state: z.state, depth: z.depth, hp: z.hp, col: z.col, link: z.link, wall: z.wall })),
    screenOf: (id, part = 'head') => { const z = sim.zombies.find((q) => q.id === id); if (!z) return null; const g = sim.geom(z); const c = part === 'head' ? g.head.c : part === 'arm' ? g.arms[1].c.map((v, i) => (i === 2 ? v + g.arms[1].h[2] * 0.8 : v)) : g.body.c; const p = cam.project(...c); return { x: p.x, y: p.y, s: p.s }; },
    rim: () => [[-1, -1], [-1, 1], [1, -1], [1, 1]].map(([a, b]) => { const p = cam.project(a * 3.2, b * 7, 0); return { x: p.x, y: p.y }; }),
    threeRim: () => [[-1, -1], [-1, 1], [1, -1], [1, 1]].map(([a, b]) => view.threeProject(a * 3.2, b * 7, 0)),
    manual: (on) => { manual = !!on; }, advance: (sec) => { const n = Math.round(sec * 60); for (let i = 0; i < n; i++) sim.step(); },
    cameraOffset: () => ({ ...V.off, tip, trauma: trauma.v }),
    perf: (n) => perfStats(n), clearPerf: () => { frameTimes.length = 0; },
    pauseButton: () => { const r = $('pause').getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; },
    audioState: () => audio.state(), thudLog: () => audio.thudLog, latency: () => audio.latency(), drawCalls: () => view.drawCalls(),
    setTrauma: (v) => { trauma.v = v; }, resetRun: () => restart(),
    quality: () => view.quality, setQuality: (q) => view.setQuality(q), qualityLog: () => qLog, visual: () => vis,
  };
}
requestAnimationFrame(frame);

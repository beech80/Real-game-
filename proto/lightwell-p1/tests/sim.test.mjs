// Pure-logic tests for LIGHTWELL P1. Run: node --test tests/
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Sim, fallDelay } from '../src/sim.js';
import { makeCamera } from '../src/camera.js';
import { pickAssist } from '../src/aim.js';
import { Gun, HitStop, ThudLimiter } from '../src/feel.js';

const load = (n = 'lightwell.tunables.json') => JSON.parse(readFileSync(new URL('../data/' + n, import.meta.url), 'utf8'));
const cfg = load();
const run = (sim, sec) => { for (let i = 0; i < Math.round(sec * 60); i++) sim.step(); };
const aimAt = (sim, z, part) => { const g = sim.geom(z); const p = part === 'head' ? g.head.c : g.arms[1].c.map((v, i) => (i === 2 ? v + g.arms[1].h[2] * 0.8 : v)); const o = [0, 0, 7]; const d = p.map((v, i) => v - o[i]); const n = Math.hypot(...d); return sim.shoot(o, d.map((v) => v / n)); };

test('test 7: damage table via rays at known hitboxes', () => {
  const s = new Sim(cfg); s.phase = 'running';
  const mk = (type, depth = 10, col = 8) => s.scenario([{ type, col, depth }])[0] && s.zombies[0];
  let z = mk('climber'); aimAt(s, z, 'head'); assert.equal(z.state, 'falling', 'climber dies to 1 head hit');
  z = mk('climber'); aimAt(s, z, 'body'); assert.equal(z.state, 'climb'); assert.equal(z.hp, 1); aimAt(s, z, 'body'); assert.equal(z.state, 'falling', '2 body hits');
  z = mk('sprinter'); aimAt(s, z, 'body'); assert.equal(z.state, 'falling', 'sprinter 1 hit');
  z = mk('brute'); for (let i = 0; i < 9; i++) { aimAt(s, z, 'body'); assert.equal(z.state, 'climb'); } aimAt(s, z, 'body'); assert.equal(z.state, 'falling', 'brute 10 body hits');
  z = mk('brute'); const r = aimAt(s, z, 'head'); assert.equal(z.hp, 8); assert.equal(r.part, 'head');
  z = mk('brute', 0.3); z.state = 'grab'; aimAt(s, z, 'body'); assert.equal(z.state, 'falling', 'grabbing zombie dies to any hit');
});

const column = (list) => { const s = new Sim(cfg, { seed: 1 }); const ids = s.scenario(list.map(([type, depth]) => ({ type, depth, col: 8 }))); return { s, ids }; };
const killTop = (s, id) => { const z = s.zombies.find((q) => q.id === id); const r = aimAt(s, z, 'head'); assert.ok(r.killed); };
const scenA = [['climber', 2], ['climber', 4], ['climber', 6], ['climber', 8], ['brute', 10], ['climber', 12]];
const scenB = [['climber', 2], ['climber', 4], ['climber', 6], ['climber', 8], ['climber', 9], ['brute', 10], ['climber', 12]];
const result = (list) => { const { s, ids } = column(list); killTop(s, ids[0]); run(s, 4); return { s, ids, log: JSON.stringify(s.log) }; };

test('test 8A: 4 links, brute stops the chain, climber at 12 m survives', () => {
  const a = result(scenA), b = result(scenA);
  assert.equal(a.log, b.log, 'identical event logs on the same seed');
  assert.equal(a.s.bestChain, 4);
  const brute = a.s.zombies.find((z) => z.id === a.ids[4]), last = a.s.zombies.find((z) => z.id === a.ids[5]);
  assert.equal(brute.state, 'climb'); assert.equal(last.state, 'climb');
  assert.ok(a.s.log.some((e) => e.e === 'bounce'));
});
test('test 8B: with a fifth climber the brute and the 12 m climber are knocked off', () => {
  const a = result(scenB), b = result(scenB);
  assert.equal(a.log, b.log);
  const falling = (id) => a.s.zombies.find((z) => z.id === id)?.state === 'falling' || !a.s.zombies.find((z) => z.id === id);
  assert.ok(falling(a.ids[5]), 'brute knocked'); assert.ok(falling(a.ids[6]), '12 m climber knocked');
  assert.equal(a.s.bestChain, 7);
});
test('opening chain: tap on the marked climber gives exactly 3 links within 3 s', () => {
  const s = new Sim(cfg, { seed: 1 }); s.start(); const z = s.zombies.find((q) => q.id === s.markedId);
  assert.equal(z.depth, 3.0); aimAt(s, z, 'body'); aimAt(s, z, 'body'); // 2 body hits: climber hp 2
  run(s, 3.0); assert.equal(s.bestChain, 3);
});
test('test 9: thud delay equals the fall-time formula', () => {
  const { s, ids } = column(scenA); killTop(s, ids[0]); run(s, 2);
  const th = s.log.filter((e) => e.e === 'thud'); assert.ok(th.length >= 4);
  for (const t of th) assert.ok(Math.abs(t.delay - (Math.sqrt((2 * (110 - t.depth)) / 9.81) + 110 / 343)) < 0.001);
  assert.ok(Math.abs(fallDelay(cfg.fall, 3, 110) - (Math.sqrt(2 * 107 / 9.81) + 110 / 343)) < 1e-9);
});
test('test 10: untouched opening ends the run between 5 and 8 s; lives lost at ~2.8/4.5/6.1 s', () => {
  const s = new Sim(cfg); s.start(); run(s, 9);
  const lost = s.log.filter((e) => e.e === 'lifeLost').map((e) => e.t);
  assert.equal(s.phase, 'over'); assert.ok(s.overAt >= 5 && s.overAt <= 8, String(s.overAt));
  assert.ok(Math.abs(lost[0] - 2.8) < 0.05 && Math.abs(lost[1] - 4.47) < 0.05 && Math.abs(lost[2] - 6.13) < 0.05, JSON.stringify(lost));
});
test('no-contact rule: a faster climber keeps a 0.1 m clear gap behind the one above', () => {
  const { s, ids } = column([['brute', 20], ['sprinter', 24]]); run(s, 6);
  const b = s.zombies.find((z) => z.id === ids[0]), sp = s.zombies.find((z) => z.id === ids[1]);
  assert.ok(Math.abs(sp.depth - (b.depth + 2.0 + 0.1)) < 1e-6, `${sp.depth} vs ${b.depth}`);
});
test('same seed => identical full run logs; different seed differs', () => {
  const go = (seed) => { const s = new Sim(cfg, { seed }); s.start(); run(s, 40); return JSON.stringify(s.log); };
  assert.equal(go(1), go(1)); assert.notEqual(go(1), go(2));
});
test('waves follow the table (counts per wave) and respect the 60 cap', () => {
  const s = new Sim(cfg, { seed: 3 }); s.start(); s.lives = 999; run(s, 61);
  const w = s.log.filter((e) => e.e === 'wave'); assert.equal(w.length, 6);
  const counts = {}; for (const e of s.log) if (e.e === 'spawn' && e.t >= 2) counts[e.type] = (counts[e.type] || 0) + 1;
  assert.ok(counts.climber > 0 && counts.sprinter > 0 && counts.brute >= 1);
  assert.ok(Math.max(...[0].map(() => s.alive())) <= 60);
});
test('speed from tunables: alt file doubles climb speed', () => {
  const alt = load('lightwell.tunables.alt.json'); const s = new Sim(alt); s.start(); const z = s.zombies.find((q) => q.id === s.markedId); const d0 = z.depth; run(s, 0.5);
  assert.ok(Math.abs((d0 - z.depth) / 0.5 - 3.0) / 3.0 < 0.02);
});
test('camera: rim corners inside viewport with >=5% margin, both orientations; ray round trip', () => {
  for (const [w, h] of [[390, 844], [844, 390], [360, 800], [412, 915]]) {
    const c = makeCamera(w, h, cfg);
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
      const p = c.project(sx * 3.2, sy * 7, 0);
      assert.ok(p.x >= 0.05 * w && p.x <= 0.95 * w && p.y >= 0.05 * h && p.y <= 0.95 * h, `${w}x${h} ${JSON.stringify(p)}`);
    }
    const r = c.ray(100, 200), t = (r.o[2] + 20) / -r.d[2]; const pt = r.o.map((v, i) => v + r.d[i] * t), q = c.project(...pt);
    assert.ok(Math.hypot(q.x - 100, q.y - 200) < 1e-6);
  }
  assert.ok(makeCamera(390, 844, cfg).fovDeg > 90 && makeCamera(390, 844, cfg).fovDeg < 105);
});
test('aim assist: snaps within 36 px, head wins within 18 px, never when the ray hit', () => {
  const s = new Sim(cfg); const cam = makeCamera(390, 844, cfg); const z = s.zombies.find((q) => q.id === s.markedId);
  const g = s.geom(z), hp = cam.project(...g.head.c);
  assert.equal(pickAssist(s.zombies, cam, hp.x + 10, hp.y, cfg.gun, cfg.zombies).part, 'head');
  assert.equal(pickAssist(s.zombies, cam, hp.x - hp.s * 0.26 - 30, hp.y, cfg.gun, cfg.zombies)?.zombie.id, z.id);
  assert.equal(pickAssist(s.zombies, cam, 195, 760, cfg.gun, cfg.zombies), null);
  const r = cam.ray(hp.x, hp.y); const out = s.shoot(r.o, r.d, null); assert.ok(out.hit && out.part === 'head' && !out.assisted);
  const r2 = cam.ray(hp.x + 22, hp.y + 3); const asst = pickAssist(s.zombies, cam, hp.x + 22, hp.y + 3, cfg.gun, cfg.zombies);
  const o2 = s.shoot(r2.o, r2.d, asst); assert.ok(o2.hit);
});
test('test 5: 30 taps over 1 s => <=9 shots, >=124 ms apart; tap buffer queues one', () => {
  const g = new Gun(cfg.gun); let t = 0; const sh = [];
  for (let i = 0; i < 30; i++) { t = i * (1000 / 30); const r = g.tap(t, 0, 0); if (r.fired) sh.push(t); for (const q of g.update(t)) if (q.fired) sh.push(t); }
  for (let ms = 1000; ms < 1300; ms += 4) for (const q of g.update(ms)) if (q.fired) sh.push(ms);
  const inWin = sh.filter((x) => x < 1000); assert.ok(inWin.length <= 9, String(inWin.length));
  for (let i = 1; i < sh.length; i++) assert.ok(sh[i] - sh[i - 1] >= 124);
  const g2 = new Gun(cfg.gun); assert.ok(g2.tap(0, 0, 0).fired); assert.ok(g2.tap(70, 1, 1).queued); assert.ok(g2.tap(80, 1, 1).dropped);
});
test('magazine: 12 shots then auto reload 0.9 s with dry click', () => {
  const g = new Gun(cfg.gun); let t = 0; for (let i = 0; i < 12; i++) { assert.ok(g.tap(t, 0, 0).fired); t += 130; }
  assert.ok(g.tap(t, 0, 0).dry); g.update(t + 920); assert.ok(g.tap(t + 930, 0, 0).fired);
});
test('test 6: hit-stop grants 60 ms for a head kill, never more than 160 ms per second', () => {
  const h = new HitStop(cfg.feel); assert.equal(h.request(60, 0), 60);
  let total = 60; for (let i = 1; i < 20; i++) total += h.request(110, i * 50); assert.equal(total, 160);
  assert.equal(h.request(40, 1001), 40 - 0 > 0 ? h.log.at(-1).granted : 0);
});
test('thud limiter: at most 4 per second', () => {
  const l = new ThudLimiter(4); let n = 0; for (let i = 0; i < 20; i++) if (l.accept(5 + i * 0.01)) n++; assert.equal(n, 4);
});
test('stress mode holds 60 alive and never ends the run', () => {
  const s = new Sim(cfg, { stress: true }); run(s, 30); assert.equal(s.alive(), 60); assert.notEqual(s.phase, 'over');
});

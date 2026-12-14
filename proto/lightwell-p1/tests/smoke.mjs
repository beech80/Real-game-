// LIGHTWELL P1 acceptance run (browser part). Serves dist/, Playwright Chromium, isMobile touch viewport, real touch events.
// Frame times printed here come from headless Chromium on a software GL stack. They are NOT phone numbers.
// Logic-only tests live in tests/sim.test.mjs (node --test). Nothing here is weakened to pass: failures are reported as failures.
import { createServer } from 'node:http';
import { readFileSync, existsSync, mkdirSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { extname, join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { deepStrictEqual } from 'node:assert';

const here = dirname(fileURLToPath(import.meta.url)), dist = join(here, '..', 'dist'), out = join(here, 'out');
mkdirSync(out, { recursive: true });
const types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json' };
const srv = createServer((req, res) => {
  const p = join(dist, decodeURIComponent(req.url.split('?')[0].split('#')[0]).replace(/^\/$/, '/index.html'));
  if (!existsSync(p)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': types[extname(p)] || 'application/octet-stream' }); res.end(readFileSync(p));
}).listen(0, '127.0.0.1');
await new Promise((r) => srv.once('listening', r));
const base = `http://127.0.0.1:${srv.address().port}/`;
const req = createRequire(import.meta.url);
let chromium; try { ({ chromium } = req('playwright')); } catch { ({ chromium } = req('/opt/node-tools/node_modules/playwright')); }
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'] });
const result = { engine: 'headless Chromium + software GL (NOT a phone)', checks: [], metrics: {}, errors: [] };
const check = (name, ok, detail) => { result.checks.push({ name, ok: !!ok, detail }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail !== undefined ? '  ' + JSON.stringify(detail) : ''}`); };
const ignorable = (t) => /GL Driver Message|GPU stall|ReadPixels|Automatic fallback to software WebGL/.test(t);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const PORTRAIT = { width: 390, height: 844 }, LAND = { width: 844, height: 390 };

async function open(hash, vp = PORTRAIT, dsf = 1) {
  const ctx = await browser.newContext({ viewport: vp, isMobile: true, hasTouch: true, deviceScaleFactor: dsf });
  const page = await ctx.newPage(); const o = { requests: [], errors: [] };
  page.on('pageerror', (e) => o.errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error' && !ignorable(m.text())) o.errors.push(m.text()); });
  page.on('request', (r) => o.requests.push(r.url()));
  await page.goto(base + hash);
  await page.waitForFunction(() => window.__lightwell && document.documentElement.dataset.ready === '1', null, { timeout: 30000 });
  return { ctx, page, cdp: await ctx.newCDPSession(page), ...o, o };
}
const L = (page, fn, arg) => page.evaluate(fn, arg);
const state = (page) => page.evaluate(() => window.__lightwell.state());
async function tapAt(page, x, y) { await page.touchscreen.tap(x, y); }
const head = (page, id) => page.evaluate((i) => window.__lightwell.screenOf(i, 'head'), id);

try {
  // ================= 1. Load (both orientations) + 15. Payload =================
  for (const [name, vp] of [['portrait', PORTRAIT], ['landscape', LAND]]) {
    const s = await open('#test#seed=1', vp);
    const html = await s.page.content();
    check(`1 load ${name}: ready, zero console errors`, s.o.errors.length === 0, s.o.errors);
    check(`1 load ${name}: every request same-origin, no query string`, s.o.requests.every((u) => u.startsWith(base) && !u.includes('?')), s.o.requests);
    if (name === 'portrait') {
      check('1 page has <title> and claude:search meta (2-4 sentences)', /<title>LIGHTWELL<\/title>/.test(html) && /<meta name="claude:search" content="[^"]+\.[^"]+\.[^"]+/.test(html));
      check('1 viewport-fit=cover paired with env(safe-area-inset-*) padding', /viewport-fit=cover/.test(html) && /env\(safe-area-inset-top\)/.test(html));
      const js = readFileSync(join(dist, 'main.js'), 'utf8');
      check('1 no alert()/confirm() in the bundle', !/\balert\(|\bconfirm\(/.test(js));
      check('1 no external hosts in the bundle or page', !/https?:\/\/(?!127\.0\.0\.1)/.test(html) && !/fetch\(|XMLHttpRequest|importScripts|WebAssembly/.test(js));
    }
    await s.page.screenshot({ path: join(out, `01-start-${name}.png`) });
    await s.ctx.close();
  }
  const sizes = readdirSync(dist).map((f) => statSync(join(dist, f)).size); const total = sizes.reduce((a, b) => a + b, 0);
  check('15 payload under 3 MB uncompressed, own files only', total < 3 * 1024 * 1024, { bytes: total, files: readdirSync(dist) });
  result.metrics.payloadBytes = total;

  // ================= 2/3/4/9: audio gate, opening chain, input->flash, honest thud =================
  {
    const s = await open('#test#seed=1'); const { page } = s;
    const a0 = await page.evaluate(() => window.__lightwell.audioState());
    check('2 audio: no AudioContext (or suspended) before the first tap', a0 === null || a0 === 'suspended', a0);
    const id = (await state(page)).markedId, p = await head(page, id);
    const f0 = await page.evaluate(() => window.__lightwell.frame);
    await tapAt(page, p.x, p.y);
    await page.waitForFunction((f) => window.__lightwell.frame >= f + 2, f0);
    const z = await page.evaluate((i) => window.__lightwell.zombies().find((q) => q.id === i), id);
    check('3 opening: marked climber is falling within 2 frames of the tap', z.state === 'falling', z);
    await page.waitForFunction(() => window.__lightwell.state().time >= 3.0, null, { timeout: 15000 });
    const chain = await page.evaluate(() => window.__lightwell.log().filter((e) => e.e === 'chain' && e.t <= 3.0).map((e) => e.links));
    const st = await state(page);
    check('3 opening: chain reaches exactly 3 links within 3.0 s of game time', Math.max(...chain) === 3 && st.bestChain === 3, { chain, bestChain: st.bestChain });
    await page.waitForFunction(() => window.__lightwell.audioState() === 'running', null, { timeout: 3000 }).catch(() => {});
    const a1 = await page.evaluate(() => window.__lightwell.audioState());
    check('2 audio: AudioContext is running after touchscreen.tap', a1 === 'running', a1);
    const il = await page.evaluate(() => window.__lightwell.inputLog()), fl = await page.evaluate(() => window.__lightwell.flashLog());
    const dn = il.find((e) => e.type === 'pointerdown'), sh = il.find((e) => e.type === 'shot'), fs = fl[0];
    check('4 input->flash: muzzle flash frame minus pointerdown frame <= 1', fs && dn && fs.frame - dn.frame <= 1 && fs.frame - dn.frame >= 0, { pointerdown: dn?.frame, flash: fs?.frame, shotInHandler: sh?.t - dn?.t });
    const thuds = await page.evaluate(() => window.__lightwell.log().filter((e) => e.e === 'thud')), tl = await page.evaluate(() => window.__lightwell.thudLog());
    let worst = 0, n = 0;
    for (const t of thuds) { const l = tl.find((x) => x.id === t.id && !x.dropped); if (!l) continue; n++; const exp = Math.sqrt((2 * (110 - t.depth)) / 9.81) + 110 / 343; worst = Math.max(worst, Math.abs(l.scheduledDelay - exp) * 1000); }
    check('9 honest thud: scheduled delay == sqrt(2(110-d)/g)+110/343 within 1 ms (audio schedule)', n >= 3 && worst <= 1, { thudsChecked: n, worstErrMs: worst, firstThudDelay_s: thuds[0]?.delay });
    await sleep(100);
    await s.ctx.close();
  }

  // ================= 5. Fire-rate cap with real touch events =================
  {
    const s = await open('#test#seed=1'); const { page, cdp } = s;
    await page.evaluate(() => window.__lightwell.manual(true));
    // fire-and-forget on a timer so the cadence is not throttled by CDP round trips; the span is verified from the page's own pointerdown timestamps
    const t0 = Date.now(), sends = [];
    for (let i = 0; i < 30; i++) {
      const due = t0 + i * (1000 / 30); const w = due - Date.now(); if (w > 0) await sleep(w);
      sends.push(cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 195, y: 700, id: 1 }] }), cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }));
    }
    await Promise.all(sends);
    const sent = (await page.evaluate(() => window.__lightwell.inputLog().filter((e) => e.type === 'pointerdown').map((e) => e.t))).map((t, _, a) => t - a[0]);
    await sleep(400);
    const shots = await page.evaluate(() => window.__lightwell.shotLog());
    const first = shots[0], rel = shots.map((t) => t - first), within = rel.filter((r) => r < 1000);
    let minGap = Infinity; for (let i = 1; i < shots.length; i++) minGap = Math.min(minGap, shots[i] - shots[i - 1]);
    check('5 fire-rate cap: 30 taps over ~1.0 s give <= 9 shots, none closer than 124 ms', within.length <= 9 && minGap >= 124 && sent.length === 30 && sent.at(-1) <= 1150, { pointerdownsSeen: sent.length, pointerdownSpanMs: Math.round(sent.at(-1)), shotsInFirstSecond: within.length, totalShots: shots.length, minGapMs: minGap });
    await s.ctx.close();
  }

  // ================= 6. Hit-stop =================
  {
    const s = await open('#test#seed=1'); const { page } = s;
    await page.evaluate(() => { const L = window.__lightwell; L.sim.scenario([{ type: 'climber', wall: 'L', lat: 0, depth: 9 }]); });
    const id = 1, p = await head(page, id);
    const r0 = await page.evaluate(() => ({ rt: performance.now(), sim: window.__lightwell.sim.time, fz: window.__lightwell.frozenMs }));
    await tapAt(page, p.x, p.y);
    await sleep(500);
    const r1 = await page.evaluate(() => ({ rt: performance.now(), sim: window.__lightwell.sim.time, fz: window.__lightwell.frozenMs, log: window.__lightwell.hitstopLog() }));
    const head1 = r1.log.find((l) => /kill:climber:head/.test(l.why));
    const lagMs = (r1.rt - r0.rt) - (r1.sim - r0.sim) * 1000 - (r1.fz - r0.fz) * 0; // real elapsed minus simulated elapsed
    check('6 hit-stop: head kill granted 60 ms and the sim clock froze for it (+-1 frame)', head1?.granted === 60 && Math.abs(r1.fz - r0.fz - 60) <= 17, { granted: head1?.granted, frozenMs: r1.fz - r0.fz });
    // 1-second burst of head kills on sprinters
    await page.evaluate(() => { const L = window.__lightwell; L.manual(true); L.sim.scenario(Array.from({ length: 10 }, (_, i) => ({ type: 'sprinter', col: i, depth: 6 + (i % 3) * 2 }))); L.hs.remaining = 0; L.hs.log.length = 0; L.hs.grants.length = 0; L.hs.total = 0; });
    const t0 = Date.now();
    for (let i = 1; i <= 10; i++) { const due = t0 + (i - 1) * 100; const w = due - Date.now(); if (w > 0) await sleep(w); const q = await head(page, i); if (q.x > 0) await tapAt(page, q.x, q.y); }
    await sleep(300);
    const bl = await page.evaluate(() => ({ log: window.__lightwell.hitstopLog().filter((l) => /^kill/.test(l.why)), total: window.__lightwell.hs.total }));
    let maxWin = 0; for (const a of bl.log) { const w = bl.log.filter((b) => b.t >= a.t && b.t < a.t + 1000).reduce((x, b) => x + b.granted, 0); maxWin = Math.max(maxWin, w); }
    check('6 hit-stop: scripted burst of kills never exceeds 160 ms in any 1 s window', maxWin <= 160 && bl.log.length >= 5, { kills: bl.log.length, maxWindowMs: maxWin, total: bl.total });
    await s.ctx.close();
  }

  // ================= 7/8. Damage table + chain rules in the real page (same sim, browser build) =================
  {
    const s = await open('#test#seed=1'); const { page } = s;
    const r = await page.evaluate(() => {
      const L = window.__lightwell, sim = L.sim, o = [0, 0, 7], res = {};
      const aim = (z, part) => { const g = sim.geom(z); const c = part === 'head' ? g.head.c : g.arms[1].c.map((v, i) => (i === 2 ? v + g.arms[1].h[2] * 0.8 : v)); const d = c.map((v, i) => v - o[i]); const n = Math.hypot(...d); return sim.shoot(o, d.map((v) => v / n)); };
      const mk = (type, depth = 10) => { sim.scenario([{ type, wall: 'L', lat: 0, depth }]); return sim.zombies[0]; };
      let z = mk('climber'); aim(z, 'head'); res.climberHead = z.state;
      z = mk('climber'); aim(z, 'body'); const mid = z.state; aim(z, 'body'); res.climberBody = [mid, z.state];
      z = mk('sprinter'); aim(z, 'body'); res.sprinter = z.state;
      z = mk('brute'); let early = false; for (let i = 0; i < 9; i++) { aim(z, 'body'); if (z.state !== 'climb') early = true; } const at9 = z.state; aim(z, 'body'); res.brute = { early, at9, at10: z.state };
      z = mk('climber', 0.3); z.state = 'grab'; aim(z, 'body'); res.grab = z.state;
      const run = (list) => { sim.scenario(list.map(([type, depth]) => ({ type, depth, wall: 'L', lat: 0 }))); const top = sim.zombies[0]; aim(top, 'head'); for (let i = 0; i < 240; i++) sim.step(); return { log: JSON.stringify(sim.log), best: sim.bestChain, byId: sim.zombies.map((q) => [q.id, q.state]) }; };
      const A = [['climber', 2], ['climber', 4], ['climber', 6], ['climber', 8], ['brute', 10], ['climber', 12]], B = [['climber', 2], ['climber', 4], ['climber', 6], ['climber', 8], ['climber', 9], ['brute', 10], ['climber', 12]];
      const a1 = run(A), a2 = run(A), b1 = run(B), b2 = run(B);
      res.A = { same: a1.log === a2.log, best: a1.best, brute: a1.byId.find((x) => x[0] === 5)?.[1], last: a1.byId.find((x) => x[0] === 6)?.[1] };
      res.B = { same: b1.log === b2.log, best: b1.best, brute: b1.byId.find((x) => x[0] === 6)?.[1] ?? 'removed', last: b1.byId.find((x) => x[0] === 7)?.[1] ?? 'removed' };
      return res;
    });
    check('7 damage table: climber 1 head hit / 2 body hits, sprinter 1 hit, brute 10 body hits, grabber any hit', r.climberHead === 'falling' && r.climberBody[0] === 'climb' && r.climberBody[1] === 'falling' && r.sprinter === 'falling' && !r.brute.early && r.brute.at9 === 'climb' && r.brute.at10 === 'falling' && r.grab === 'falling', r);
    check('8A chain rules: 4 links, brute stops it, climber at 12 m survives, identical logs on rerun', r.A.same && r.A.best === 4 && r.A.brute === 'climb' && r.A.last === 'climb', r.A);
    check('8B chain rules: fifth climber -> brute and 12 m climber knocked off, identical logs on rerun', r.B.same && r.B.best === 7 && r.B.brute !== 'climb' && r.B.last !== 'climb', r.B);
    await s.ctx.close();
  }

  // ================= 10. Fail and restart (real time) =================
  {
    const s = await open('#test#seed=1'); const { page } = s;
    await page.evaluate(() => { window.__marker = 'same-page'; });
    await tapAt(page, 195, 422);   // centre: hits nothing
    const st1 = await state(page);
    await page.waitForFunction(() => window.__lightwell.state().phase === 'over', null, { timeout: 20000 });
    const over = await state(page);
    await page.waitForFunction(() => window.__lightwell.state().cardVisible, null, { timeout: 5000 });
    await page.screenshot({ path: join(out, '05-summary-portrait.png') });
    check('10 fail: untouched run ends between 5.0 and 8.0 s of game time with the summary card visible', over.time >= 5 && over.time <= 8 && over.cardVisible !== undefined, { gameTime: over.time, shotsHit: st1.phase });
    const lost = await page.evaluate(() => window.__lightwell.log().filter((e) => e.e === 'lifeLost').map((e) => e.t));
    result.metrics.lifeLostAt = lost;
    await sleep(450);
    const t0 = Date.now(); await tapAt(page, 195, 422);
    await page.waitForFunction(() => window.__lightwell.state().phase !== 'over', null, { timeout: 1000 });
    const dt = Date.now() - t0, st2 = await state(page), marker = await page.evaluate(() => window.__marker);
    check('10 restart: one tap starts a new run in < 1.0 s, score 0, 3 lives, no navigation', dt < 1000 && st2.score === 0 && st2.lives === 3 && marker === 'same-page' && st2.runIndex === 1, { ms: dt, phase: st2.phase, score: st2.score, lives: st2.lives, sameDocument: marker });
    const open2 = await page.evaluate(() => window.__lightwell.zombies().filter((z) => z.state === 'climb').map((z) => z.depth));
    check('10 restart: same guaranteed opening (3 + 2 climbers at 3/5.5/8 and 9/11 m)', JSON.stringify(open2) === JSON.stringify([3, 5.5, 8, 9, 11]), open2);
    await s.ctx.close();
  }

  // ================= 11. No hard-coding =================
  {
    const s = await open('#test#seed=1'); const { page } = s;
    const live = await page.evaluate(() => window.__lightwell.tunables()), file = JSON.parse(readFileSync(join(here, '..', 'data', 'lightwell.tunables.json'), 'utf8'));
    let eq = true; try { deepStrictEqual(live, file); } catch (e) { eq = false; }
    check('11 live tunables deep-equal data/lightwell.tunables.json', eq);
    await s.ctx.close();
    const a = await open('#test#seed=1#tune=alt'); const alt = JSON.parse(readFileSync(join(here, '..', 'data', 'lightwell.tunables.alt.json'), 'utf8'));
    const m = await a.page.evaluate(() => { const L = window.__lightwell; L.manual(true); L.sim.scenario([{ type: 'climber', wall: 'L', lat: 0, depth: 20 }]); const z = L.sim.zombies[0]; const d0 = z.depth; L.advance(1.0); return { speed: d0 - z.depth, cfgSpeed: L.tunables().zombies.climber.speed }; });
    check('11 #tune=alt (climber 3.0 m/s): measured climb speed over 1 s (climber placed at 20 m so it does not reach the rim) within 2% of 3.0', alt.zombies.climber.speed === 3 && m.cfgSpeed === 3 && Math.abs(m.speed - 3) / 3 <= 0.02, m);
    await a.ctx.close();
  }

  // ================= 12. Interruption =================
  {
    const s = await open('#test#seed=1'); const { page } = s;
    await tapAt(page, 195, 422); await sleep(300);
    await page.waitForFunction(() => window.__lightwell.audioState() === 'running', null, { timeout: 3000 });
    await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); document.dispatchEvent(new Event('visibilitychange')); });
    const t0 = (await state(page)).time; await sleep(600); const t1 = (await state(page)).time, aud = await page.evaluate(() => window.__lightwell.audioState());
    check('12 interruption: hidden visibilitychange stops the sim clock and suspends audio', t1 === t0 && aud === 'suspended' && (await state(page)).paused, { t0, t1, audio: aud });
    await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' }); document.dispatchEvent(new Event('visibilitychange')); });
    await sleep(300); const t2 = (await state(page)).time;
    await tapAt(page, 195, 600); await sleep(600);
    const t3 = (await state(page)).time, aud2 = await page.evaluate(() => window.__lightwell.audioState());
    check('12 interruption: visible alone does not resume; visible + tap resumes sim and audio', t2 === t1 && t3 > t2 + 0.3 && aud2 === 'running', { t2, t3, audio: aud2 });
    await s.ctx.close();
  }

  // ================= 13. Layout in both orientations =================
  for (const [name, vp] of [['portrait', PORTRAIT], ['landscape', LAND]]) {
    const s = await open('#test#seed=1', vp); const { page, cdp } = s;
    const r = await page.evaluate(() => ({ rim: window.__lightwell.rim(), three: window.__lightwell.threeRim(), pb: window.__lightwell.pauseButton(), ta: getComputedStyle(document.getElementById('c')).touchAction, css: [...document.styleSheets[0].cssRules].find((x) => x.selectorText === '#pause')?.cssText, vw: innerWidth, vh: innerHeight, fov: window.__lightwell.state().fovDeg }));
    let minMargin = 1; for (const p of r.rim) minMargin = Math.min(minMargin, p.x / r.vw, 1 - p.x / r.vw, p.y / r.vh, 1 - p.y / r.vh);
    check(`13 layout ${name}: projected rim corners inside viewport with margin >= 5%`, minMargin >= 0.05, { minMargin: +minMargin.toFixed(3), fovDeg: +r.fov.toFixed(1) });
    let drift = 0; r.rim.forEach((p, i) => { drift = Math.max(drift, Math.hypot(p.x - r.three[i].x, p.y - r.three[i].y)); });
    check(`13 layout ${name}: pure projection matches the three.js camera (within 1.5 px)`, drift < 1.5, { maxDriftPx: +drift.toFixed(3) });
    check(`13 layout ${name}: pause button >= 48x48 CSS px, env(safe-area-inset-*) positioning`, r.pb.w >= 48 && r.pb.h >= 48 && /safe-area-inset-top/.test(r.css) && /safe-area-inset-right/.test(r.css), { w: r.pb.w, h: r.pb.h });
    check(`13 layout ${name}: canvas touch-action none`, r.ta === 'none', r.ta);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 200, y: 300, id: 1 }] });
    for (let i = 1; i <= 6; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 200, y: 300 - i * 40, id: 1 }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    const sc = await page.evaluate(() => ({ y: window.scrollY, x: window.scrollX, top: document.scrollingElement.scrollTop }));
    check(`13 layout ${name}: a swipe does not scroll the page`, sc.y === 0 && sc.x === 0 && sc.top === 0, sc);
    await s.ctx.close();
  }

  // ================= 14. Calm mode =================
  for (const calm of [true, false]) {
    const s = await open(calm ? '#test#seed=1#calm' : '#test#seed=1'); const { page } = s;
    const mx = await page.evaluate(async () => {
      const L = window.__lightwell, sim = L.sim; sim.scenario([{ type: 'brute', wall: 'L', lat: 0, depth: 12 }, { type: 'climber', wall: 'R', lat: 0, depth: 0.35 }]);
      const brute = sim.zombies[0]; for (let i = 0; i < 10; i++) sim.hitZombie(brute, 'body', [0, 0, 0]);   // scripted brute kill
      let m = 0; const t0 = performance.now(); L.manual(true);
      await new Promise((res) => { const tick = () => { for (let i = 0; i < 2; i++) sim.step(); const o = L.cameraOffset(); m = Math.max(m, Math.abs(o.x), Math.abs(o.y), Math.abs(o.rot), Math.abs(o.tip), o.kickPx); performance.now() - t0 > 1800 ? res() : requestAnimationFrame(tick); }; tick(); });
      return { max: m, lives: sim.lives, lifeLost: sim.log.some((e) => e.e === 'lifeLost') };
    });
    if (calm) check('14 calm: camera offset stays 0 through a brute kill and a lost life', mx.max === 0 && mx.lifeLost, mx);
    else check('14 control: without #calm the same scripted events DO move the camera (test is sensitive)', mx.max > 0 && mx.lifeLost, mx);
    await s.ctx.close();
  }

  // ================= 16. Perf sanity (stress: 60 alive) + screenshots =================
  {
    const s = await open('#test#seed=1#stress#debug', PORTRAIT, 2); const { page } = s;
    await tapAt(page, 195, 700); await page.waitForTimeout(1500);
    await page.evaluate(() => window.__lightwell.clearPerf());
    const t0 = Date.now(); let taps = 0, aliveSamples = [];
    while (Date.now() - t0 < 20000) {
      const target = await page.evaluate(() => { const L = window.__lightwell; const z = L.zombies().filter((q) => q.state === 'climb').sort((a, b) => a.depth - b.depth)[Math.floor(Math.random() * 6)]; return z ? { id: z.id, p: L.screenOf(z.id, 'head') } : null; });
      if (target) { await tapAt(page, target.p.x, target.p.y); taps++; }
      if (taps % 8 === 0) aliveSamples.push(await page.evaluate(() => window.__lightwell.state().alive));
      await sleep(60);
    }
    const p = await page.evaluate(() => window.__lightwell.perf(5000));
    await page.screenshot({ path: join(out, '07-stress-60alive.png') });
    result.metrics.perf = { label: 'headless software-GL sanity check, not a phone number', dpr: 2, viewport: '390x844', durationS: 20, taps, aliveMin: Math.min(...aliveSamples), aliveMax: Math.max(...aliveSamples), ...p };
    console.log('INFO  perf (headless software-GL sanity check, NOT a phone number):', JSON.stringify(result.metrics.perf));
    check('16 perf sanity: draw calls <= 80 (frame times logged, no fps pass/fail)', p.drawCalls <= 80, { drawCalls: p.drawCalls, p50: +p.p50.toFixed(1), p95: +p.p95.toFixed(1), p99: +p.p99.toFixed(1), alive: p.alive });
    await s.ctx.close();
  }

  // ================= Screenshots, both orientations =================
  for (const [name, vp] of [['portrait', PORTRAIT], ['landscape', LAND]]) {
    const s = await open('#test#seed=1', vp, 2); const { page } = s;
    await page.waitForTimeout(300);
    await page.screenshot({ path: join(out, `01-open-${name}.png`) });
    const id = (await state(page)).markedId, p = await head(page, id);
    await tapAt(page, p.x, p.y); await page.waitForTimeout(900);
    await page.screenshot({ path: join(out, `02-chain-midfall-${name}.png`) });
    await page.evaluate(() => { const L = window.__lightwell; L.manual(true); L.sim.lives = 99; L.advance(40); });
    const brute = await page.evaluate(() => window.__lightwell.zombies().some((z) => z.type === 'brute' && z.state === 'climb'));
    await page.waitForTimeout(500); await page.screenshot({ path: join(out, `03-wave3-brute-40s-${name}.png`) });
    result.metrics[`bruteOnScreenAt40s_${name}`] = brute;
    await page.evaluate(() => { const L = window.__lightwell; L.sim.scenario([{ type: 'climber', wall: 'L', lat: 0, depth: 0.45 }, { type: 'climber', wall: 'N', lat: 0, depth: 6 }]); L.advance(0.5); });
    await page.waitForTimeout(450); await page.screenshot({ path: join(out, `04-grab-warning-${name}.png`) });
    await page.evaluate(() => { const L = window.__lightwell; L.sim.reset(1); L.sim.start(); L.advance(9); });
    await page.waitForFunction(() => window.__lightwell.state().cardVisible, null, { timeout: 5000 });
    await page.screenshot({ path: join(out, `05-summary-${name}.png`) });
    await s.ctx.close();
  }
} catch (e) {
  console.error('HARNESS ERROR', e); result.errors.push(String(e && e.stack || e)); check('harness completed without exception', false, String(e));
}
await browser.close(); srv.close();
const failed = result.checks.filter((c) => !c.ok);
result.summary = { passed: result.checks.length - failed.length, failed: failed.length, failedNames: failed.map((f) => f.name) };
writeFileSync(join(out, 'smoke.json'), JSON.stringify(result, null, 2));
console.log(`\n${result.summary.passed} passed, ${result.summary.failed} failed`);
process.exit(failed.length ? 1 : 0);

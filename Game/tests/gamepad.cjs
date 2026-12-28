// Console-style controller play: a simulated Xbox/PlayStation pad opens the phone with Start, moves between buttons
// with the D-pad, chooses with A, goes back with B, walks with the left stick, and the screen shows button hints.
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const DIST = path.join(__dirname, '..', 'dist-hosted');
const OUT = process.env.SHOTS || path.join(__dirname, 'shots');
const types = { '.txt': 'text/plain', '.html': 'text/html; charset=utf-8', '.json': 'application/json' };
const wrap = (f, b) => (f.endsWith('index.html') ? Buffer.concat([Buffer.from('<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"></head><body>'), b, Buffer.from('</body></html>')]) : b);
const srv = http.createServer((q, r) => { const f = path.join(DIST, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); r.end(wrap(f, b)); }); }).listen(0);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await b.newContext({ viewport: { width: 1280, height: 720 } });
  // a fake controller the page reads like a real one: 17 buttons, 4 axes, and a rumble motor that counts its effects
  await ctx.addInitScript(() => {
    const pad = { id: 'Xbox Wireless Controller (simulated)', index: 0, connected: true, mapping: 'standard', timestamp: 0,
      buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })), axes: [0, 0, 0, 0],
      vibrationActuator: { type: 'dual-rumble', playEffect: () => { window.__rumbles = (window.__rumbles || 0) + 1; return Promise.resolve('complete'); } } };
    window.__pad = pad;
    navigator.getGamepads = () => [pad, null, null, null];
  });
  const p = await ctx.newPage(); const errors = []; p.on('pageerror', (e) => errors.push(e.message));
  const ev = (f, a) => p.evaluate(f, a);
  const bad = []; const fail = (m) => { bad.push(m); console.log('FAIL', m); };
  const shot = (n) => p.screenshot({ path: path.join(OUT, `pad_${n}.png`), timeout: 240000 });
  // hold until the game's own timer has run a few times: a slow test machine can draw for a whole second without looking at the pad
  const seen = () => ev(() => new Promise((r) => { let n = 0; const id = setInterval(() => { if (++n >= 3) { clearInterval(id); r(); } }, 40); }));
  const tap = async (i) => { await ev((k) => { const b = window.__pad.buttons[k]; b.pressed = true; b.value = 1; }, i); await seen(); await ev((k) => { const b = window.__pad.buttons[k]; b.pressed = false; b.value = 0; }, i); await seen(); await sleep(500); };
  await p.goto(`http://localhost:${srv.address().port}/index.html`, { timeout: 240000, waitUntil: 'domcontentloaded' });
  await ev(() => { try { localStorage.clear(); } catch (e) {} });
  await p.waitForFunction(() => window.REAL && window.REAL.mode === 'title', null, { timeout: 180000 });
  await ev(() => window.REAL.quality('low'));
  await p.click('#btn-new'); await p.waitForSelector('#cr-loading', { state: 'hidden', timeout: 120000 });
  await p.fill('#cr-name', 'Kai'); await p.click('#cr-go');
  await p.waitForFunction(() => window.REAL.mode === 'play', null, { timeout: 180000 });
  await ev(() => window.REAL.devJump('hired')); await sleep(1500);
  await ev(() => { for (let i = 0; i < 20 && !document.querySelector('#dialog').hidden; i++) { const x = document.querySelector('#dialog .d-next, #dialog .d-choice'); if (x) x.click(); } window.REAL.state.quest = 'free'; });
  await sleep(800);
  const R = {};
  // touching the pad turns on button hints
  await tap(4); R.padMode = await ev(() => document.body.classList.contains('pad-mode'));
  // left stick walks
  const a0 = await ev(() => window.REAL.playerPos());
  await ev(() => { window.__pad.axes[1] = -1; });   // hold the stick until the player has clearly moved (slow test machines draw few frames)
  for (let t = 0; t < 24; t++) { await sleep(500); const q = await ev(() => window.REAL.playerPos()); R.walked = +Math.hypot(q.x - a0.x, q.y - a0.y).toFixed(2); if (R.walked > 1) break; }
  await ev(() => { window.__pad.axes[1] = 0; }); await sleep(300);
  await shot('1_world_hints');
  // Start opens the phone; the D-pad moves between apps; A opens one; B goes back
  await tap(9); await p.waitForSelector('#modal .app', { timeout: 15000 }).catch(() => {}); R.phoneOpened = await p.isVisible('#modal .app');
  const f0 = await ev(() => document.activeElement && document.activeElement.textContent.trim().slice(0, 20));
  await tap(15); await tap(13);
  const f1 = await ev(() => document.activeElement && document.activeElement.textContent.trim().slice(0, 20));
  R.dpadMoved = f0 !== f1 && !!f1; R.focus = [f0, f1];
  await shot('2_phone_focus');
  // A opens the focused app (the D-pad landed on one above)
  const target = await ev(() => (document.activeElement && document.activeElement.textContent || '').trim());
  await tap(0); await sleep(800);
  R.openedWithA = await ev(() => { const m = [...document.querySelectorAll('#modal .modal')].pop(); return !!m && !m.querySelector('.ph-grid'); });
  R.opened = target; await shot('3_app');
  // B closes screens until we're back in the world
  for (let i = 0; i < 4 && await p.isVisible('#modal .modal'); i++) await tap(1);
  R.closedWithB = !(await p.isVisible('#modal .modal'));
  // rumble on a reward sound
  await ev(() => window.REAL.game().sfx('good')); await sleep(200); R.rumbles = await ev(() => window.__rumbles || 0);
  // Settings has the console options
  console.log('so far', JSON.stringify(R));
  await tap(9); R.phoneAgain = await p.waitForSelector('#modal .app', { timeout: 15000 }).then(() => true, () => false);
  await p.$$eval('#modal .app', (els) => { const x = els.find((e) => /Settings/.test(e.textContent)); if (x) x.click(); });
  await p.waitForSelector('#set-camspeed', { timeout: 15000 }).catch(() => {});
  R.settings = await ev(() => ['set-camspeed', 'set-invert', 'set-rumble'].every((id) => !!document.getElementById(id)));
  await p.click('#set-invert').catch(() => {}); await sleep(400);
  R.invertSaved = await ev(() => JSON.parse(localStorage.getItem('real.controls') || '{}').invert === true);
  await p.$eval('.howto-ctl', (e) => { e.open = true; e.scrollIntoView(); }).catch(() => {}); await sleep(300); await shot('4_settings');
  console.log(JSON.stringify(R, null, 1));
  if (!R.padMode) fail('using the pad did not show button hints');
  if (!(R.walked > 0.5)) fail('the left stick did not walk');
  if (!R.phoneOpened) fail('Start did not open the phone');
  if (!R.dpadMoved) fail('the D-pad did not move between buttons');
  if (R.openedWithA !== true) fail('A did not open the focused app: ' + R.openedWithA);
  if (!R.closedWithB) fail('B did not close the screens');
  if (!(R.rumbles > 0)) fail('no rumble on a reward');
  if (!R.settings || !R.invertSaved) fail('the control settings are missing or not saved');
  console.log('page errors', errors.length, errors.slice(0, 3)); if (errors.length) fail('page errors');
  console.log(bad.length ? 'GAMEPAD FAILED' : 'GAMEPAD PASSED');
  await b.close(); srv.close(); process.exit(bad.length ? 1 : 0);
})().catch((e) => { console.error('FAIL', e.message.split('\n')[0]); process.exit(2); });

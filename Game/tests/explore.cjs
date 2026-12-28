// Movement feel and the Explore collection: jump, wall glide, stars, viewpoints, side goals, street moments and the scooter,
// with an older save that has no explore data. Logic is stepped directly, so a slow machine gives the same answers.
const { chromium, devices } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const DIST = path.join(__dirname, '..', 'dist-hosted'), OUT = process.env.SHOTS || path.join(__dirname, 'shots');
const types = { '.html': 'text/html; charset=utf-8', '.json': 'application/json', '.txt': 'text/plain' };
const wrap = (f, b) => (f.endsWith('index.html') ? Buffer.concat([Buffer.from('<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"></head><body>'), b, Buffer.from('</body></html>')]) : b);
const srv = http.createServer((q, r) => { const f = path.join(DIST, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); r.end(wrap(f, b)); }); }).listen(0);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await b.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 1 }), p = await ctx.newPage(), errors = [], bad = [];
  p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => { if (/explore off/.test(m.text())) errors.push(m.text()); });
  const ev = (f, a) => p.evaluate(f, a), ok = (c, m) => { console.log(c ? 'ok  ' : 'FAIL', m); if (!c) bad.push(m); };
  await p.goto(`http://localhost:${srv.address().port}/index.html`, { timeout: 240000, waitUntil: 'domcontentloaded' });
  await ev(() => { try { localStorage.clear(); } catch (e) {} });
  await p.waitForFunction(() => window.REAL && window.REAL.mode === 'title', null, { timeout: 180000 });
  await ev(() => window.REAL.quality('low'));
  await ev(() => document.querySelector('#btn-new').click()); await p.waitForSelector('#cr-loading', { state: 'hidden', timeout: 120000 });
  await p.fill('#cr-name', 'Kai'); await ev(() => document.querySelector('#cr-go').click());
  await p.waitForFunction(() => window.REAL.mode === 'play', null, { timeout: 180000 });
  await ev(() => window.REAL.devJump('hired')); await sleep(1200);
  await ev(() => { for (let i = 0; i < 20 && !document.querySelector('#dialog').hidden; i++) { const x = document.querySelector('#dialog .d-next, #dialog .d-choice'); if (x) x.click(); } const s = window.REAL.state; delete s.explore; s.quest = 'free'; window.REAL.teleportXY(-20, 6); });
  await p.waitForFunction(() => window.REAL.explore() && window.REAL.explore().area === 'start', null, { timeout: 60000 });
  ok(await ev(() => !!window.REAL.state.explore && window.REAL.state.explore.goals.length === 3), 'a save without explore data gets an empty collection');
  // stepped movement against fake walls
  const mv = await ev(() => {
    const P = window.REAL.player(), keep = { pos: { ...P.pos }, h: P.heading, air: P.air }, out = {}, inp = (x, y, sprint) => ({ sprint, read: () => ({ x, y }) }), cam = { yaw: 0 }, none = { resolve: (q) => q }, run = (n, i, c) => { for (let k = 0; k < n; k++) P.update(1 / 60, i, cam, c, () => 0); };
    const wall = { resolve: (q) => { if (q.y > 10) q.y = 10; return q; } }, pole = { resolve: (q, r) => { const dx = q.x, dy = q.y - 12, d = Math.hypot(dx, dy), m = 0.3 + r; if (d < m) { q.x = d < 1e-5 ? m : dx / d * m; q.y = 12 + (d < 1e-5 ? 0 : dy / d * m); } return q; } };
    P.pos = { x: 0, y: 0 }; P.vel.set(0, 0); run(90, inp(0, 1, true), none); out.top = P.vel.length(); run(15, inp(0, 0), none); out.stop = P.vel.length();
    P.pos = { x: 0, y: 9.9 }; P.vel.set(0, 0); run(60, inp(0.7, 0.7, true), wall); out.slide = P.pos.x; out.into = P.vel.y;
    P.pos = { x: 0, y: 8 }; P.vel.set(0, 0); run(150, inp(0, 1), pole); out.pole = P.pos.y;
    P.vel.set(0, 0); P.jump(); let hi = 0; for (let k = 0; k < 60; k++) { P.update(1 / 60, inp(0, 0), cam, none, () => 0); hi = Math.max(hi, P.air); } out.hop = hi; out.land = P.air;
    P.jump(); for (let k = 0; k < 26; k++) P.update(1 / 60, inp(0, 0), cam, none, () => 0); P.jump(); let again = 0; for (let k = 0; k < 20; k++) { P.update(1 / 60, inp(0, 0), cam, none, () => 0); again = Math.max(again, P.vz); } out.buffered = again; for (let k = 0; k < 60; k++) P.update(1 / 60, inp(0, 0), cam, none, () => 0);
    P.vel.set(0, 0); P.pos = keep.pos; P.heading = keep.h; P.apply(); return out;
  });
  console.log(JSON.stringify(mv));
  ok(mv.top > 5.2 && mv.stop < 0.3, 'runs at full speed and stops in a quarter second'); ok(mv.slide > 2.5 && Math.abs(mv.into) < 0.5, 'glides along a wall'); ok(mv.pole > 13, 'walks round a pole met head on');
  ok(mv.hop > 0.3 && mv.hop < 0.6 && mv.land === 0, 'jumps and lands'); ok(mv.buffered > 1, 'a jump pressed just before landing counts');
  // the end of a street is a border, not something to slide along; and opening a talk in mid-jump still lands you
  const rv = await ev(() => { const P = window.REAL.player(), keep = { ...P.pos }, cam = { yaw: 0 }, none = { resolve: (q) => q }, i = { sprint: false, read: () => ({ x: 0, y: 1 }) }, edge = (q) => { if (q.y > 10) q.y = 10; };
    P.pos = { x: 0, y: 9 }; P.vel.set(0, 0); for (let k = 0; k < 180; k++) P.update(1 / 60, i, cam, none, () => 0, edge); const drift = Math.abs(P.pos.x);
    P.vel.set(0, 0); P.jump(); for (let k = 0; k < 10; k++) P.update(1 / 60, i, cam, none, () => 0); const up = P.air; for (let k = 0; k < 60; k++) P.rest(1 / 60); const down = P.air, lock = P.ch.lock; P.pos = keep; P.apply(); return { drift, up, down, lock: !!lock }; });
  ok(rv.drift < 0.05, 'no sideways slide at the end of a street ' + rv.drift.toFixed(2)); ok(rv.up > 0.1 && rv.down === 0 && !rv.lock, 'a jump finishes when a talk opens ' + JSON.stringify(rv));
  const gs = await ev(() => { const s = window.REAL.state, E = window.REAL.explore(), e = s.explore, was = e.goals.map((g) => ({ ...g })); s.settings = s.settings || {}; s.settings.calm = true; let n = 0; for (let i = 0; i < 40; i++) { E.nextGoal(e, e.goals[0], { steps: 0, stars: 0, views: 0, places: 0, jumps: 0, ride: 0, moments: 0, goals: 0 }); if (!E.canDo('moments')) n++; } s.settings.calm = false; e.goals = was; return [n, E.canDo('moments')]; });
  ok(gs[0] === 40 && gs[1], 'street-moment goals are left out when motion is reduced');
  // every star and viewpoint of the first district can be stood on
  const st = await ev(() => { const E = window.REAL.explore(); return E.items.map((i) => [i.kind, i.id, +i.x.toFixed(1), +i.y.toFixed(1), i.high]); }); ok(st.filter((x) => x[0] === 'star').length === 8 && st.filter((x) => x[0] === 'view').length === 2, '8 stars and 2 viewpoints are out');
  const first = st.find((x) => x[0] === 'star' && !x[4]), high = st.find((x) => x[4]);
  await ev((q) => window.REAL.teleportXY(q[2], q[3]), first); await p.waitForFunction((id) => window.REAL.state.explore.stars[id], first[1], { timeout: 30000 }).catch(() => {});
  ok(await ev((id) => !!window.REAL.state.explore.stars[id], first[1]), 'walking to a star collects it');
  await ev((q) => window.REAL.teleportXY(q[2], q[3]), high); await sleep(2500); ok(await ev((id) => !window.REAL.state.explore.stars[id], high[1]), 'a floating star needs a jump');
  await ev(() => { const P = window.REAL.player(); P.air = 0.4; P.vz = 0.1; const E = window.REAL.explore(), i = E.items.findIndex((x) => x.high && Math.hypot(x.x - P.pos.x, x.y - P.pos.y) < 1.1); if (i >= 0) E.update(0.016, { s: window.REAL.state, G: window.REAL.game(), playing: true, area: 'start', ox: 0, coll: { resolve: (q) => q }, ground: () => 0.13, bounds: () => {} }); });
  ok(await ev((id) => !!window.REAL.state.explore.stars[id], high[1]), 'jumping collects it');
  const view = st.find((x) => x[0] === 'view'); await ev((q) => window.REAL.teleportXY(q[2], q[3]), view); ok(await ev(() => (window.REAL.explore().interaction() || {}).label) === 'Enjoy the view', 'a viewpoint offers its view');
  // rides
  await ev(() => { const e = window.REAL.state.explore; for (let i = 0; i < 6; i++) e.stars['start' + i] = 1; window.REAL.teleportXY(-12, 6.2); }); await sleep(1500);
  for (const [kind, set] of [['kick', 'delete s.vehicle; delete s.aid'], ['bike', 's.vehicle = { type: "bike" }'], ['seat', 's.vehicle = { type: "scooter" }']]) {
    await ev(([k, code]) => { const s = window.REAL.state; new Function('s', code)(s); const E = window.REAL.explore(); E.ride(false); E.ride(true); window.REAL.player().heading = 1.1; window.REAL.player().apply(); window.REAL.cam(-0.2, 0.18, 2.6); }, [kind, set]);
    await sleep(3500); ok(await ev(() => window.REAL.player().ride) === kind, 'rides: ' + kind); await p.screenshot({ path: path.join(OUT, `explore_${kind}.png`), timeout: 120000 });
  }
  const v = await ev(() => { const P = window.REAL.player(), k = { ...P.pos }; P.vel.set(0, 0); for (let i = 0; i < 240; i++) P.update(1 / 60, { sprint: false, read: () => ({ x: 0, y: 1 }) }, { yaw: 0 }, { resolve: (q) => q }, () => 0); const r = P.vel.length(); P.pos = k; P.vel.set(0, 0); window.REAL.explore().ride(false); return [r, P.ride, P.ch.lock, P.ch.currentName]; });
  ok(v[0] > 6 && !v[1] && !v[2], 'riding is faster than running, and getting off works ' + JSON.stringify(v));
  await ev(() => { const s = window.REAL.state; delete s.vehicle; }); ok(await ev(() => { const s = window.REAL.state; s.aid = 'chair'; const E = window.REAL.explore(); E.G.hooks.setAid('chair'); E.ride(true); const r = window.REAL.player().ride; E.ride(false); delete s.aid; E.G.hooks.setAid(null); return r; }) === 'power', 'wheelchair players get a power boost');
  // a street moment, start to finish
  const mo = await ev(() => { const R = window.REAL, E = R.explore(), s = R.state, P = R.player(), c = { s, G: R.game(), playing: true, area: 'start', ox: 0, coll: { resolve: (q) => q }, ground: () => 0.13, bounds: () => {} }; s.event = null; s.mission = null; E.startMoment(c); if (!E.moment) return 'none'; const back = { ...P.pos }; for (const q of [...E.moment.left]) { P.pos = { x: q.x, y: q.y }; E.momentFrame(c, s.explore); } P.pos = back; return [!!E.moment, s.explore.c.moments]; });
  ok(mo[0] === false && mo[1] === 1, 'a street moment can be finished ' + JSON.stringify(mo));
  await p.waitForFunction(() => !document.getElementById('btn-jump').hidden, null, { timeout: 20000 }).catch(() => {});   // it checks twice a second
  const nb = await ev(() => { const R = (id) => { const e = document.getElementById(id); if (!e || e.hidden) return null; const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; }; return ['btn-jump', 'btn-ride', 'btn-sprint', 'btn-interact', 'btn-phone', 'minimap'].map((i) => [i, R(i)]); });
  const live = nb.filter((x) => x[1] && x[1][2] > x[1][0]), hit = []; for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) { const A = live[i][1], C = live[j][1]; if (A[0] < C[2] - 1 && C[0] < A[2] - 1 && A[1] < C[3] - 1 && C[1] < A[3] - 1) hit.push(live[i][0] + '/' + live[j][0]); }
  ok(!hit.length && live.some((x) => x[0] === 'btn-jump'), 'touch buttons do not overlap ' + hit.join());
  await ev(() => { const G = window.REAL.game(); G.hooks && document.querySelector('#btn-phone').click(); }); await sleep(1500);
  await ev(() => { const a = [...document.querySelectorAll('#modal .app')].find((x) => /Explore/.test(x.textContent)); if (a) a.click(); }); await sleep(1500);
  ok(await ev(() => /Hidden stars/.test((document.querySelector('#modal') || {}).textContent || '')), 'the Explore app opens'); await p.screenshot({ path: path.join(OUT, 'explore_page.png'), timeout: 120000 });
  ok(!errors.length, 'no errors ' + errors.slice(0, 3).join(' | '));
  console.log(bad.length ? 'EXPLORE FAILED' : 'EXPLORE PASSED'); await b.close(); srv.close(); process.exit(bad.length ? 1 : 0);
})().catch((e) => { console.error('FAIL', e.message); process.exit(2); });

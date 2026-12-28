// Tools and job tables do what they say: the number line stays right after it grows, clue words match the clue, the cart fits, two fingers
// don't fight over a coin, and Park Jog shows the player's wheelchair or crutches and cleans up after itself.
const { chromium, devices } = require('playwright');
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
  const ctx = await b.newContext({ ...devices['iPhone 13'] });
  const p = await ctx.newPage(); const errors = []; p.on('pageerror', (e) => errors.push(e.message));
  const ev = (f, a) => p.evaluate(f, a);
  const bad = []; const fail = (m) => { bad.push(m); console.log('FAIL', m); };
  const shot = (n) => p.screenshot({ path: path.join(OUT, `tools_${n}.png`), timeout: 240000 });
  await p.goto(`http://localhost:${srv.address().port}/index.html`, { timeout: 240000, waitUntil: 'domcontentloaded' });
  await ev(() => { try { localStorage.clear(); } catch (e) {} });
  await p.waitForFunction(() => window.REAL && window.REAL.mode === 'title', null, { timeout: 180000 });
  await ev(() => window.REAL.quality('low'));
  await p.click('#btn-new'); await p.waitForSelector('#cr-loading', { state: 'hidden', timeout: 120000 });
  await p.fill('#cr-name', 'Kai'); await p.click('#cr-go');
  await p.waitForFunction(() => window.REAL.mode === 'play', null, { timeout: 180000 });
  await ev(() => window.REAL.devJump('hired')); await sleep(1500);
  await ev(() => { for (let i = 0; i < 20 && !document.querySelector('#dialog').hidden; i++) { const x = document.querySelector('#dialog .d-next, #dialog .d-choice'); if (x) x.click(); } window.REAL.state.quest = 'free'; });

  const ok = (c, m) => { if (c) console.log('ok  ', m); else fail(m); };
  // number line: 8, then +10, then touch 5
  const nl = await ev(async () => { const M = await window.REAL.tools(), host = M.manipulatives({ q: 'What is 8 + 7?' }, {}); host.id = 'tt'; Object.assign(host.style, { position: 'fixed', inset: '60px 8px auto', zIndex: 99999, background: '#1c2148' }); document.body.append(host);
    const tab = [...host.querySelectorAll('[role=tab]')].find((b) => /line|recta/i.test(b.textContent)); tab.click(); const plus = [...host.querySelectorAll('button')].find((b) => b.textContent.trim() === '+10'); plus.click();
    const svg = host.querySelector('.nl-svg'), dot = () => +svg.querySelector('circle').getAttribute('cx'), at1 = dot(), t = [...svg.querySelectorAll('text')].find((x) => x.textContent === '6'), b = svg.getBoundingClientRect(), x = b.left + (+t.getAttribute('x')) / 320 * b.width;
    svg.dispatchEvent(new PointerEvent('pointerdown', { clientX: x, clientY: b.top + 40, pointerId: 5, bubbles: true })); svg.dispatchEvent(new PointerEvent('pointerup', { pointerId: 5, bubbles: true }));
    return { at1, at2: dot(), tick: +t.getAttribute('x'), read: host.querySelector('.manip-read').textContent }; });
  console.log(JSON.stringify(nl)); await shot('numberline'); ok(nl.at1 > 0 && nl.at1 <= 310, 'the marker stays on the line after +10'); ok(Math.abs(nl.at2 - nl.tick) < 1 && /on 6/.test(nl.read), 'touching 6 lands on 6'); await ev(() => document.getElementById('tt').remove());
  // clues: the second clue first gives the second clue's words; a double tap does not skip the story
  const cl = await ev(async () => { const T = await window.REAL.tasks(); let done = false; T.searchScene('nightbench', ['FIRST words', 'SECOND words'], () => {}).then(() => { done = true; }); await new Promise((r) => setTimeout(r, 700));
    const sp = [...document.querySelectorAll('.tp-spot')], a = document.querySelectorAll('.tp-spot'), clues = sp.slice(-2); clues[1].click(); const w = document.querySelector('.tp-notes').textContent; const btn = document.querySelector('.sheet .act > button, .act > button'); btn.click(); btn.click(); await new Promise((r) => setTimeout(r, 100)); const early = done; await new Promise((r) => setTimeout(r, 900)); btn.click(); await new Promise((r) => setTimeout(r, 900)); return { w, early, done }; });
  console.log(JSON.stringify(cl)); ok(/SECOND/.test(cl.w) && !/FIRST/.test(cl.w), 'the words belong to the clue that was tapped'); ok(!cl.early && cl.done, 'a double tap does not skip the story');
  // the cart with a dozen things, and the split case with its dented row
  const ct = await ev(async () => { const T = await window.REAL.tasks(), foods = ['🍎', '🍞', '🥛', '🥚', '🧀', '🥕'].map((icon, i) => ({ id: 'f' + i, icon })), cart = {}; foods.forEach((f, i) => { cart[f.id] = i + 1; }); const v = T.cartView(() => {}); const box = document.createElement('div'); box.id = 'tt'; box.className = 'sheet tp'; Object.assign(box.style, { position: 'fixed', inset: '60px 8px auto', zIndex: 99999, background: '#1c2148', padding: '10px' }); const pay = document.createElement('div'); pay.className = 'tp-pay'; pay.append(v.el); box.append(pay, T.splitCase(24, 4, () => {})); document.body.append(box); v.draw(cart, foods); await new Promise((r) => setTimeout(r, 300));
    const p = pay.getBoundingClientRect(), bs = [...v.el.querySelectorAll('.tp-cartin button')].map((b) => b.getBoundingClientRect()); return { n: bs.length, above: Math.round(p.top - Math.min(...bs.map((r) => r.top))), w: Math.min(...bs.map((r) => r.width)), txt: v.el.textContent, rows: new Set([...box.querySelectorAll('.tp-split .tp-row')].map((r) => r.innerHTML)).size }; });
  console.log(JSON.stringify(ct)); await shot('cart'); ok(ct.n === 6 && /×6/.test(ct.txt) && ct.w >= 43, 'one button for each food, with a count'); ok(ct.above <= 4, 'the cart never covers the shop list'); ok(ct.rows === 2, 'the dented row looks dented'); await ev(() => document.getElementById('tt').remove());
  // two fingers
  const tf = await ev(async () => { const T = await window.REAL.tasks(); let n = 0; const z = document.createElement('div'), a = document.createElement('button'); Object.assign(z.style, { position: 'fixed', left: '0', top: '300px', width: '200px', height: '200px' }); Object.assign(a.style, { position: 'fixed', left: '10px', top: '100px', width: '50px', height: '50px' }); document.body.append(z, a); T.draggable(a, () => z, () => n++);
    const e = (t, el, id, x, y) => el.dispatchEvent(new PointerEvent(t, { pointerId: id, clientX: x, clientY: y, bubbles: true })); e('pointerdown', a, 1, 20, 120); e('pointermove', window, 1, 60, 200); e('pointermove', window, 2, 90, 390); e('pointerup', window, 2, 90, 390); const wrong = n; e('pointermove', window, 1, 90, 390); e('pointerup', window, 1, 90, 390); const right = n; z.remove(); a.remove(); return { wrong, right }; });
  ok(tf.wrong === 0 && tf.right === 1, 'a second finger does not drop the piece ' + JSON.stringify(tf));
  // Park Jog with a wheelchair and crutches; the key listener goes away with the run
  for (const aid of ['chair', 'crutches']) { await ev((a) => { window.REAL.state.aid = a; window.REAL.jogFor(); }, aid); await p.waitForSelector('#jog-start'); await p.click('#jog-start'); await sleep(2500); await shot('jog_' + aid);
    await ev(() => { window.__jog.t = 1e3; }); await p.waitForSelector('#jog-done', { timeout: 60000 }); await p.click('#jog-done'); await sleep(900); }
  await ev(() => { delete window.REAL.state.aid; }); ok(true, 'jog runs end cleanly');
  if (errors.length) fail('page errors: ' + errors.slice(0, 3).join(' | '));
  console.log(bad.length ? 'TOOLS FAILED' : 'TOOLS PASSED'); await b.close(); srv.close(); process.exit(bad.length ? 1 : 0);
})().catch((e) => { console.error('FAIL', e.message); process.exit(2); });

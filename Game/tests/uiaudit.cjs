// UI audit on an iPhone: every tappable control on the main screens is at least 40×40 (Apple asks for 44 points; 40 is
// our floor for secondary controls), no text is smaller than 12px, and nothing sticks out past the screen.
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
  await p.goto(`http://localhost:${srv.address().port}/index.html`, { timeout: 240000, waitUntil: 'domcontentloaded' });
  await ev(() => { try { localStorage.clear(); } catch (e) {} });
  await p.waitForFunction(() => window.REAL && window.REAL.mode === 'title', null, { timeout: 180000 });
  await ev(() => window.REAL.quality('low'));
  const audit = (name) => ev((name) => {
    try { document.getAnimations().forEach((a) => a.finish()); } catch (e) {}   // measure the finished layout, not mid pop-in
    const W = innerWidth, out = [];
    const vis = (e) => { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && !e.closest('[hidden]') && r.bottom > 0 && r.top < innerHeight; };
    const top = [...document.querySelectorAll('#modal .modal')].pop() || document;
    for (const e of top.querySelectorAll('button, a[href], [role="button"], select, summary')) {
      if (!vis(e)) continue; const r = e.getBoundingClientRect();
      if (r.width < 40 || r.height < 40) out.push(`small tap target ${Math.round(r.width)}×${Math.round(r.height)}: ${(e.id ? '#' + e.id + ' ' : '') + (e.className || '').toString().slice(0, 30)} “${(e.textContent || e.getAttribute('aria-label') || '').trim().slice(0, 24)}”`);
      if (r.right > W + 1 || r.left < -1) out.push(`off screen: ${(e.textContent || '').trim().slice(0, 30)}`);
    }
    for (const e of top.querySelectorAll('p, span, small, b, li, label, button, h3, h4')) {
      if (!vis(e) || !(e.textContent || '').trim() || e.children.length > 3) continue;
      const fs = parseFloat(getComputedStyle(e).fontSize); if (fs < 12) out.push(`tiny text ${fs}px: “${e.textContent.trim().slice(0, 30)}”`);
    }
    return [...new Set(out)].map((x) => `${name}: ${x}`);
  }, name);
  const all = [];
  all.push(...await audit('title'));
  await p.click('#btn-new'); await p.waitForSelector('#cr-loading', { state: 'hidden', timeout: 120000 });
  all.push(...await audit('creator'));
  await p.fill('#cr-name', 'Kai'); await p.click('#cr-go');
  await p.waitForFunction(() => window.REAL.mode === 'play', null, { timeout: 180000 });
  await ev(() => window.REAL.devJump('hired')); await sleep(1500);
  await ev(() => { for (let i = 0; i < 20 && !document.querySelector('#dialog').hidden; i++) { const x = document.querySelector('#dialog .d-next, #dialog .d-choice'); if (x) x.click(); } window.REAL.state.quest = 'free'; });
  await sleep(800);
  all.push(...await audit('hud'));
  const closeAll = async () => { for (let i = 0; i < 6 && await p.isVisible('#modal .modal'); i++) { await p.$eval('#modal .modal:last-child .sh-x', (e) => e.click()).catch(() => {}); await sleep(300); } };
  const app = async (n) => { await closeAll(); await p.click('#btn-phone'); await p.waitForSelector('#modal .app', { timeout: 30000 }); await sleep(400); if (!n) return; await p.$$eval('#modal .app', (els, n) => { const x = els.find((e) => e.textContent.includes(n)); if (x) x.click(); }, n); await sleep(900); };
  await app(null); all.push(...await audit('phone')); await p.screenshot({ path: path.join(OUT, 'ui_phone.png') });
  for (const n of ['Story', 'Builder', 'Writing Lab', 'School', 'Settings', 'Bank', 'Goals']) { await app(n); all.push(...await audit(n)); await p.screenshot({ path: path.join(OUT, `ui_${n.replace(/\s/g, '')}.png`) }); }
  await closeAll();
  ev(() => { window.__pr = window.REAL.practice('math.add'); }); await sleep(1200); all.push(...await audit('lesson')); await p.screenshot({ path: path.join(OUT, 'ui_lesson.png') });
  console.log(all.join('\n') || 'no problems');
  console.log(`${all.length} problems`);
  await b.close(); srv.close(); process.exit(all.length ? 1 : 0);
})().catch((e) => { console.error('FAIL', e.message.split('\n')[0]); process.exit(2); });

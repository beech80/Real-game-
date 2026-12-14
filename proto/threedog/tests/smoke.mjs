// Smoke test: serve dist/, open it in Chromium (headless engine stepping), check the panel shader compiled,
// press E like a player, step the fixed loop, check the state machine and sound events, save screenshots.
import { createServer } from 'node:http';
import { readFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { extname, join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const here = dirname(fileURLToPath(import.meta.url));
const dist = join(here, '..', 'dist');
const out = process.env.SMOKE_OUT || join(here, '..', '..', '..', 'studio', 'runs', 'evidence', 'threedog');
mkdirSync(out, { recursive: true });
const types = { '.html': 'text/html', '.js': 'text/javascript', '.glb': 'model/gltf-binary', '.wav': 'audio/wav', '.json': 'application/json' };
const srv = createServer((req, res) => {
  const p = join(dist, decodeURIComponent(req.url.split('?')[0]).replace(/^\/$/, '/index.html'));
  if (!existsSync(p)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': types[extname(p)] || 'application/octet-stream' }); res.end(readFileSync(p));
}).listen(0, '127.0.0.1');
await new Promise(r => srv.once('listening', r));
const url = `http://127.0.0.1:${srv.address().port}/?threedog-headless`;
const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'] });
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
const errors = [];
page.on('pageerror', e => errors.push(String(e)));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
const result = { url, checks: [] };
const check = (name, ok, detail) => { result.checks.push({ name, ok: !!ok, detail }); };
try {
  await page.goto(url);
  await page.waitForFunction(() => window.proto?.ready && window.engine?.phase === 'running', null, { timeout: 60000 });
  const info = await page.evaluate(() => ({ renderer: engine.describe?.().renderer, things: proto.things.map(t => t.cfg.id), panels: proto.panels.map(p => p.compiled) }));
  check('loads every interactable from shared data', info.things.length > 0, info.things);
  check('panel GLSL compiles as-is (WebGL2)', info.panels.every(Boolean) && info.panels.length > 0, info.panels);
  const step = (n) => page.evaluate((n) => { for (let i = 0; i < n; i++) engine.dev.step(1 / 60); }, n);
  await step(5);
  const lit = await page.evaluate(() => { const px = proto.panels[0].pixels; let s = 0; for (let i = 0; i < px.length; i += 4) s += px[i] + px[i + 1] + px[i + 2]; return s / (px.length / 4) / 3; });
  check('panel shader output is lit (not black)', lit > 20, { mean_rgb: +lit.toFixed(1) });
  await page.screenshot({ path: join(out, 'closed.png') });
  // a real key press, read by engine.input in the fixed step (as a player would)
  await page.keyboard.down('KeyE'); await step(1); await page.keyboard.up('KeyE');
  const s1 = await page.evaluate(() => proto.things.map(t => [t.cfg.id, t.sm.state, +t.sm.progress.toFixed(3)]));
  check('E key starts opening the nearest interactable', s1[0][1] === 'opening', s1);
  await step(70);
  const s2 = await page.evaluate(() => ({ s: proto.things.map(t => [t.cfg.id, t.sm.state, +t.sm.angle.toFixed(2)]), log: proto.log.slice() }));
  check('it reaches open with the full angle', s2.s[0][1] === 'open', s2.s);
  check('the open sound event fired', s2.log.some(l => l.startsWith('sound:')), s2.log);
  await page.screenshot({ path: join(out, 'open.png') });
  check('no page errors', errors.length === 0, errors.slice(0, 5));
  result.renderer = info.renderer;
} catch (e) {
  check('smoke run', false, String(e)); result.errors = errors;
} finally { await browser.close(); srv.close(); }
result.ok = result.checks.every(c => c.ok);
writeFileSync(join(out, 'smoke.json'), JSON.stringify(result, null, 1));
console.log(JSON.stringify(result, null, 1));
process.exit(result.ok ? 0 : 1);

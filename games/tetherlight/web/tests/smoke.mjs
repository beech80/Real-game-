// Smoke test: serve dist/ on loopback, open it in Chromium (headless engine stepping), hold W like a player,
// check the player moved forward, save screenshots and smoke.json to SMOKE_OUT (default: tests/out).
import { createServer } from 'node:http';
import { readFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { extname, join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const here = dirname(fileURLToPath(import.meta.url));
const dist = join(here, '..', 'dist');
const out = process.env.SMOKE_OUT || join(here, 'out');
mkdirSync(out, { recursive: true });
const types = { '.html': 'text/html', '.js': 'text/javascript', '.glb': 'model/gltf-binary', '.wav': 'audio/wav', '.json': 'application/json', '.png': 'image/png' };
const srv = createServer((req, res) => {
  const p = join(dist, decodeURIComponent(req.url.split('?')[0]).replace(/^\/$/, '/index.html'));
  if (!p.startsWith(dist) || !existsSync(p)) { res.writeHead(404); return res.end(); }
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
const check = (name, ok, detail) => result.checks.push({ name, ok: !!ok, detail });
try {
  await page.goto(url);
  await page.waitForFunction(() => window.game?.ready && window.engine?.phase === 'running', null, { timeout: 60000 });
  const step = (n) => page.evaluate((n) => { for (let i = 0; i < n; i++) engine.dev.step(1 / 60); }, n);
  const pos = () => page.evaluate(() => game.player.position.toArray().map(x => +x.toFixed(3)));
  await step(5);
  const start = await pos();
  check('game boots from shared data', true, await page.evaluate(() => game.cfg.title));
  await page.screenshot({ path: join(out, 'start.png') });
  await page.keyboard.down('KeyW'); await step(60); await page.keyboard.up('KeyW');
  const end = await pos();
  check('holding W moves the player forward', end[2] - start[2] < -1, { start, end });
  check('the player stays on the floor', end[1] > 0, end);
  await page.screenshot({ path: join(out, 'moved.png') });
  check('no page errors', errors.length === 0, errors);
} catch (e) {
  check('smoke run completed', false, String(e));
}
await browser.close(); srv.close();
result.ok = result.checks.every(c => c.ok);
writeFileSync(join(out, 'smoke.json'), JSON.stringify(result, null, 1));
console.log(JSON.stringify(result));
process.exit(result.ok ? 0 : 1);

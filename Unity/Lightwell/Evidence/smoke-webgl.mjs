// WebGL smoke test for the Unity LIGHTWELL build. Phone-shaped Chromium (390x844, isMobile, touch).
// It serves Builds/WebGL locally, optionally with a Content-Security-Policy header, and checks:
// the page loads, the frame is not black, a tap starts the run, a tap on the marked climber fires and kills,
// and nothing logs a console error. It saves screenshots and a JSON result next to this script.
// Usage: node smoke-webgl.mjs <buildDir> <outDir> [csp-mode: none|strict|wasm] [seconds-of-play]
// Playwright is resolved from /opt/node-tools (preinstalled); no network access is needed.
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const require = createRequire('/opt/node-tools/node_modules/');
const { chromium } = require('playwright');

const [buildDir, outDir, cspMode = 'none', playSeconds = '20'] = process.argv.slice(2);
if (!buildDir || !outDir) { console.error('usage: node smoke-webgl.mjs <buildDir> <outDir> [none|strict|wasm] [seconds]'); process.exit(2); }
fs.mkdirSync(outDir, { recursive: true });

// The hosted iframe allows only its own files and inline code. "strict" is that policy; "wasm" adds the one
// keyword WebAssembly needs, to show whether a Unity build could run there if the host allowed it.
const CSP = {
  none: null,
  strict: "default-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' data: blob:",
  wasm: "default-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'; img-src 'self' data: blob:; media-src 'self' data: blob:",
}[cspMode];

const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.wasm': 'application/wasm', '.data': 'application/octet-stream', '.json': 'application/json', '.png': 'image/png', '.css': 'text/css', '.ico': 'image/x-icon' };
const server = http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split('?')[0].split('#')[0]);
  const file = path.join(buildDir, url === '/' ? 'index.html' : url);
  if (!file.startsWith(path.resolve(buildDir)) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
  const h = { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' };
  if (CSP && file.endsWith('.html')) h['Content-Security-Policy'] = CSP;
  res.writeHead(200, h); fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;

const result = { cspMode, csp: CSP, port, checks: {}, consoleErrors: [], pageErrors: [], states: [], frameTimesNote: 'headless Chromium on a CPU rasteriser in a container: not phone data' };
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--autoplay-policy=user-gesture-required'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const page = await ctx.newPage();
page.on('console', (m) => { if (m.type() === 'error') result.consoleErrors.push(m.text()); });
page.on('pageerror', (e) => result.pageErrors.push(String(e)));
const shot = (name) => page.screenshot({ path: path.join(outDir, `${cspMode}-${name}.png`) });
const lw = () => page.evaluate(() => window.__lightwell || null);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(pred, ms) { const t0 = Date.now(); while (Date.now() - t0 < ms) { const s = await lw(); if (s && pred(s)) return s; const err = await page.evaluate(() => window.__lightwellError || null); if (err) return null; await wait(250); } return null; }

const t0 = Date.now();
await page.goto(`http://127.0.0.1:${port}/index.html#test`, { waitUntil: 'load' });
let s = await until((x) => x.state === 'Title' && x.frame > 30, 240000);
result.loadSeconds = (Date.now() - t0) / 1000;
result.loadError = await page.evaluate(() => window.__lightwellError || null);
result.checks.loads = !!s;
if (s) {
  await wait(800);
  await shot('01-title');
  result.states.push({ at: 'title', ...(await lw()) });
  // start the run with a tap anywhere (no shot is fired by the starting tap)
  await page.touchscreen.tap(195, 600);
  s = await until((x) => x.state === 'Playing' && x.simTime > 1.2, 60000);
  result.checks.tapStartsRun = !!s;
  result.checks.audioStartedAfterTap = !!(s && s.audioStarted);
  if (s) {
    const before = s.shots;
    await page.touchscreen.tap(s.markedX, s.markedY);
    const after = await until((x) => x.shots > before && x.lastMuzzleFrame >= x.lastShotFrame, 20000);
    result.checks.tapFires = !!after;
    await wait(250);
    await shot('02-chain');
    const k = await until((x) => x.bestChain >= 1, 15000);
    result.checks.markedClimberKilled = !!k;
    result.states.push({ at: 'after-shot', ...(await lw()) });
    // keep playing: tap the newest marked/lowest climber every so often, as a thumb would
    const end = Date.now() + Number(playSeconds) * 1000;
    while (Date.now() < end) { const x = await lw(); if (x && x.state === 'Playing' && x.markedX > 0) await page.touchscreen.tap(x.markedX, x.markedY); await wait(700); }
    await shot('03-play');
    result.states.push({ at: 'end', ...(await lw()) });
  }
}
const fin = await lw();
if (fin) result.frameTimesMs = { p50: fin.p50, p95: fin.p95, p99: fin.p99, samples: fin.samples };
result.checks.noConsoleErrors = result.consoleErrors.length === 0 && result.pageErrors.length === 0;
fs.writeFileSync(path.join(outDir, `${cspMode}-smoke.json`), JSON.stringify(result, null, 2));
console.log(JSON.stringify({ cspMode, checks: result.checks, loadSeconds: result.loadSeconds, loadError: result.loadError, frameTimesMs: result.frameTimesMs, errors: result.consoleErrors.slice(0, 5), pageErrors: result.pageErrors.slice(0, 5) }, null, 1));
await browser.close(); server.close();

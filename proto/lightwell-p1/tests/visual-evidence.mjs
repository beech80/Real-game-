// LIGHTWELL visual-pass evidence (not a pass/fail test): zombie close-ups, the low tier, the auto-drop, and frame times
// for both tiers under the same 60-alive stress protocol as smoke test 16. Run after `node build.mjs`.
// Frame times come from headless Chromium on SwiftShader (software GL, CPU rasterised). They are NOT phone numbers.
import { createServer } from 'node:http';
import { readFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { extname, join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const here = dirname(fileURLToPath(import.meta.url)), dist = join(here, '..', 'dist'), out = join(here, 'out');
mkdirSync(out, { recursive: true });
const types = { '.html': 'text/html', '.js': 'text/javascript' };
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
const ev = { engine: 'headless Chromium + SwiftShader software GL (NOT a phone)', shots: [], perf: {}, autoDrop: null, errors: [] };
const PORTRAIT = { width: 390, height: 844 }, LAND = { width: 844, height: 390 };
async function open(hash, vp = PORTRAIT, dsf = 2) {
  const ctx = await browser.newContext({ viewport: vp, isMobile: true, hasTouch: true, deviceScaleFactor: dsf });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => ev.errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error' && !/GL Driver|GPU stall|ReadPixels/.test(m.text())) ev.errors.push(m.text()); });
  await page.goto(base + hash);
  await page.waitForFunction(() => window.__lightwell && document.documentElement.dataset.ready === '1', null, { timeout: 60000 });
  return { ctx, page };
}
const shot = async (page, name) => { await page.screenshot({ path: join(out, name) }); ev.shots.push(name); };

try {
  // ---- zombie close-ups: the three types side by side on the left wall (3/4 view), then the player's view zoomed ----
  {
    const { ctx, page } = await open('#test#seed=1', LAND);
    await page.evaluate(() => {
      const L = window.__lightwell; L.manual(true);
      L.sim.scenario([{ type: 'brute', wall: 'L', lat: -2.8, depth: 4.4 }, { type: 'climber', wall: 'L', lat: 0, depth: 4 }, { type: 'sprinter', wall: 'L', lat: 2.8, depth: 3.7 }]);
      L.advance(0.25); document.getElementById('title').style.display = 'none'; document.getElementById('ring').style.visibility = 'hidden';
      L.view.closeup({ eye: [0.9, 0, -2.2], at: [-2.85, 0, -4.9], fov: 58 });
    });
    await page.waitForTimeout(600); await shot(page, '08-zombie-closeup-3types.png');
    await page.evaluate(() => window.__lightwell.view.closeup({ eye: [-0.4, -0.5, -2.6], at: [-2.85, 0, -4.7], fov: 30 }));
    await page.waitForTimeout(400); await shot(page, '08-zombie-closeup-climber.png');
    await page.evaluate(() => window.__lightwell.view.closeup({ eye: [0, 0, 7], at: [-2.85, 0, -4.6], fov: 11 }));
    await page.waitForTimeout(400); await shot(page, '08-zombie-closeup-playerview.png');
    // slapstick fall: shoot the climber, step 0.35 s, look again
    await page.evaluate(() => { const L = window.__lightwell, z = L.sim.zombies[1]; L.sim.hitZombie(z, 'head', null); L.advance(0.35); L.view.closeup({ eye: [0.6, 0.3, -2.4], at: [-2.6, 0, -6.2], fov: 52 }); });
    await page.waitForTimeout(400); await shot(page, '08-zombie-fall-closeup.png');
    await ctx.close();
  }
  // ---- low tier screenshots (portrait + landscape, same moment as 03-wave3) ----
  for (const [name, vp] of [['portrait', PORTRAIT], ['landscape', LAND]]) {
    const { ctx, page } = await open('#test#seed=1#low', vp);
    await page.waitForTimeout(400);
    const id = (await page.evaluate(() => window.__lightwell.state())).markedId, p = await page.evaluate((i) => window.__lightwell.screenOf(i, 'head'), id);
    await page.touchscreen.tap(p.x, p.y); await page.waitForTimeout(500);
    await page.evaluate(() => { const L = window.__lightwell; L.manual(true); L.sim.lives = 99; L.advance(40); });
    await page.waitForTimeout(500); await shot(page, `09-low-tier-wave3-${name}.png`);
    await ctx.close();
  }
  // ---- auto-drop: #autoq arms the fps watchdog under #test; software GL runs well under 45 fps, so it must drop ----
  {
    const { ctx, page } = await open('#test#seed=1#autoq', PORTRAIT, 2);
    const t0 = Date.now(); let q = 'high';
    while (Date.now() - t0 < 15000 && q !== 'low') { await page.waitForTimeout(500); q = await page.evaluate(() => window.__lightwell.quality()); }
    ev.autoDrop = { quality: q, log: await page.evaluate(() => window.__lightwell.qualityLog()), msToDrop: Date.now() - t0, rule: 'drop to low when the smoothed fps stays under visual.quality.autoLowFps for autoLowSeconds (armed after autoArmAfterSeconds)' };
    console.log('auto-drop', JSON.stringify(ev.autoDrop));
    await ctx.close();
  }
  // ---- perf: both tiers, the smoke-16 protocol (60 alive, taps on climbers), 12 s each, dpr 2 ----
  for (const tier of ['high', 'low']) {
    const { ctx, page } = await open(`#test#seed=1#stress#${tier}`, PORTRAIT, 2);
    await page.touchscreen.tap(195, 700); await page.waitForTimeout(1500);
    await page.evaluate(() => window.__lightwell.clearPerf());
    const t0 = Date.now(); let taps = 0;
    while (Date.now() - t0 < 12000) {
      const tg = await page.evaluate(() => { const L = window.__lightwell; const z = L.zombies().filter((q) => q.state === 'climb').sort((a, b) => a.depth - b.depth)[Math.floor(Math.random() * 6)]; return z ? L.screenOf(z.id, 'head') : null; });
      if (tg) { await page.touchscreen.tap(tg.x, tg.y); taps++; }
      await page.waitForTimeout(60);
    }
    const p = await page.evaluate(() => window.__lightwell.perf(5000));
    ev.perf[tier] = { label: 'headless SwiftShader, NOT a phone number', dpr: 2, viewport: '390x844', durationS: 12, taps, ...p };
    console.log('perf', tier, JSON.stringify(ev.perf[tier]));
    if (tier === 'high') await shot(page, '07b-stress-60alive-high.png');
    await ctx.close();
  }
} catch (e) { ev.errors.push(String(e && e.stack || e)); console.error(e); }
await browser.close(); srv.close();
writeFileSync(join(out, 'visual-evidence.json'), JSON.stringify(ev, null, 2));
console.log('errors', ev.errors.length, ev.errors.slice(0, 3));

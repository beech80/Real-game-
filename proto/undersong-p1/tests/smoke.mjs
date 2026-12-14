// UNDERSONG P1 smoke test: serve dist/, phone viewport, real touch events via CDP, deterministic time stepping.
// Frame times printed here come from headless Chromium on SwiftShader (software GL). They are NOT phone numbers.
import { createServer } from 'node:http';
import { readFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { extname, join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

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
const result = { url: base, engine: 'headless Chromium + SwiftShader (software GL, NOT a phone)', viewport: '390x844 isMobile hasTouch', checks: [], metrics: {}, errors: [] };
const check = (name, ok, detail) => { result.checks.push({ name, ok: !!ok, detail }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail !== undefined ? '  ' + JSON.stringify(detail) : ''}`); };
const ignorable = (t) => /GL Driver Message|GPU stall|ReadPixels/.test(t);

async function open(hash, dsf = 2) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: dsf });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => result.errors.push(String(e)));
  page.on('console', (m) => { if ((m.type() === 'error') && !ignorable(m.text())) result.errors.push(m.text()); });
  await page.goto(base + hash);
  await page.waitForFunction(() => window.__p1, null, { timeout: 30000 });
  return { ctx, page, cdp: await ctx.newCDPSession(page) };
}
const touch = (cdp, type, x = 195, y = 520) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });

try {
  // ---------- deterministic run ----------
  const { page, cdp } = await open('#manual');
  const html = await page.content();
  check('page has <title>Undersong P1</title> then claude:search meta', /<title>Undersong P1<\/title>\s*<meta name="claude:search"/.test(html));
  check('viewport meta has viewport-fit=cover', /viewport-fit=cover/.test(html));
  await page.evaluate(() => __p1.step(1 / 60));
  const first = await page.evaluate(() => __p1.frameStats());
  await page.screenshot({ path: join(out, 'first-frame.png') });
  result.metrics.firstFrame = first;
  check('first frame is >= 95% true black (dot only)', first.blackFraction >= 0.95, first);
  const s0 = await page.evaluate(() => __p1.state());
  check('no pulse before the first tap', s0.pulses.length === 0);

  await touch(cdp, 'touchStart'); await touch(cdp, 'touchEnd');           // a real tap
  const s1 = await page.evaluate(() => ({ s: __p1.state(), log: __p1.echoLog.slice(), C: __p1.C, T: __p1.T }));
  const pulse = s1.s.pulses[0];
  check('ring started on the tap (reach 40 m, band 0.8 m, started at tap time)', pulse && pulse.kind === 'tap' && pulse.reach === 40 && pulse.band === 0.8 && pulse.t0 === s1.T, pulse);
  check('audio context created inside the tap gesture', s1.s.audio !== null, s1.s.audio);
  check('echoes scheduled (1..8 voices)', pulse.echoes >= 1 && pulse.echoes <= 8, pulse.echoes);
  let allExact = true, worst = 0;
  for (const e of s1.log) {
    const exp = (2 * e.distance) / s1.C;
    const errVisual = Math.abs(e.scheduledDelay - exp) * 1000, errAudio = e.audioDelay === null ? 0 : Math.abs(e.audioDelay - exp) * 1000;
    worst = Math.max(worst, errVisual, errAudio); if (errVisual > 1 || errAudio > 1) allExact = false;
  }
  check('every scheduled delay (visual and audio) equals 2*d/c within 1 ms', allExact && s1.log.length > 0, { worstErrorMs: worst });
  const near = s1.log.find((e) => e.distance === 6 && e.surfaces.includes('endwall-near'));
  check('known wall d=6 m is scheduled at 2*6/74 = 162.162 ms (within 1 ms)', near && Math.abs(near.scheduledDelay * 1000 - 162.162) < 1 && Math.abs((near.audioDelay ?? near.scheduledDelay) * 1000 - 162.162) < 1, near);
  const unc = await page.evaluate(() => __p1.echoesFor(__p1.cfg.origin).echoes.map((e) => ({ d: e.distance, delay: e.delay, m: e.material })));
  const far = unc.find((e) => e.d === 34);
  check('far wall d=34 m gives 2*34/74 = 918.919 ms (uncapped probe)', far && Math.abs(far.delay * 1000 - 918.919) < 1, far);
  check('materials voiced: stone, glass, bronze', ['stone', 'glass', 'bronze'].every((m) => s1.log.some((e) => e.material === m)), [...new Set(s1.log.map((e) => e.material))]);

  // screenshots at 0.2, 0.5, 1.0, 2.0 s after the tap
  let t = 0; result.metrics.tapFrames = {};
  for (const s of [0.2, 0.5, 1.0, 2.0]) {
    await page.evaluate((d) => __p1.advance(d), s - t); t = s;
    await page.screenshot({ path: join(out, `tap-${s.toFixed(1)}s.png`) });
    result.metrics.tapFrames[s] = await page.evaluate(() => __p1.frameStats());
  }
  const f = result.metrics.tapFrames;
  check('mid-echo frame (0.2 s) keeps >= 60% true black', f[0.2].blackFraction >= 0.6, f[0.2].blackFraction);
  check('dark returns: 2.0 s frame is mostly black again (>= 85%)', f[2.0].blackFraction >= 0.85, f[2.0].blackFraction);
  result.metrics.blackAt = Object.fromEntries(Object.entries(f).map(([k, v]) => [k, +v.blackFraction.toFixed(3)]));
  const shim = await page.evaluate(() => __p1.pulses.length);
  const drawn = await page.evaluate(() => __p1.state());
  result.metrics.drawCalls = drawn.draws; result.metrics.edgeSegments = drawn.edgeSegments; result.metrics.deviceSize = drawn.size;
  check('draw calls stay low (<= 12 incl. bloom passes)', drawn.draws <= 12, drawn.draws);

  // hold: long pulse, wider and softer
  await page.evaluate(() => __p1.advance(3.0));
  await touch(cdp, 'touchStart'); await page.evaluate(() => __p1.advance(1.0)); await touch(cdp, 'touchEnd');
  const st = await page.evaluate(() => __p1.state()), hp = st.pulses.find((p) => p.kind === 'hold');
  check('hold gives a long pulse: reach 50-70 m, band 1.5-3 m', hp && hp.reach >= 50 && hp.reach <= 70 && hp.band >= 1.5 && hp.band <= 3, hp);
  let th = 0;
  for (const s of [0.3, 0.8]) { await page.evaluate((d) => __p1.advance(d), s - th); th = s; await page.screenshot({ path: join(out, `hold-${s.toFixed(1)}s.png`) }); result.metrics['hold' + s] = await page.evaluate(() => __p1.frameStats()); }
  // material test: grayscale copy of the 0.8 s hold frame
  const png = readFileSync(join(out, 'hold-0.8s.png')).toString('base64');
  const gray = await page.evaluate(async (b64) => {
    const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode();
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const x = c.getContext('2d'); x.drawImage(img, 0, 0);
    const d = x.getImageData(0, 0, c.width, c.height); for (let i = 0; i < d.data.length; i += 4) { const l = 0.2126 * d.data[i] + 0.7152 * d.data[i + 1] + 0.0722 * d.data[i + 2]; d.data[i] = d.data[i + 1] = d.data[i + 2] = l; }
    x.putImageData(d, 0, 0); return c.toDataURL('image/png').split(',')[1];
  }, png);
  writeFileSync(join(out, 'material-test-gray.png'), Buffer.from(gray, 'base64'));
  const errBefore = result.errors.length;
  check('no page errors in the deterministic run', errBefore === 0, result.errors);
  writeFileSync(join(out, 'echo-log.json'), JSON.stringify(s1.log, null, 1));
  writeFileSync(join(out, 'echo-log.csv'), 'pulse,material,distance_m,expected_delay_s(2d/c),scheduled_visual_delay_s,scheduled_audio_delay_s,surfaces\n' + s1.log.map((e) => [e.pulse, e.material, e.distance.toFixed(4), e.expectedDelay.toFixed(6), e.scheduledDelay.toFixed(6), e.audioDelay === null ? '' : e.audioDelay.toFixed(6), e.surfaces].join(',')).join('\n') + '\n');
  await page.context().close();

  // ---------- frame times, free running, 4 overlapping pulses (#stress): SwiftShader, NOT a phone ----------
  result.metrics.headlessFrameTimes = { label: 'headless Chromium + SwiftShader software GL, dpr 1; says nothing about a phone' };
  for (const [name, hash] of [['bloom_on', '#debug&stress&bloom'], ['bloom_off', '#debug&stress&nobloom']]) {
    const o = await open(hash, 1);
    await o.page.waitForTimeout(500); await o.page.evaluate(() => __p1.resetStats()); await o.page.waitForTimeout(6000);
    const s = await o.page.evaluate(() => ({ stats: __p1.stats(), bloom: __p1.state().bloom, pulses: __p1.state().pulses.length, draws: __p1.state().draws }));
    result.metrics.headlessFrameTimes[name] = s; console.log(`frame times (SwiftShader, not a phone) ${name}:`, JSON.stringify(s));
    check(`free-running ${name}: frames rendered`, s.stats && s.stats.frames > 5, s.stats && s.stats.frames);
    await o.ctx.close();
  }
  check('no page errors anywhere', result.errors.length === 0, result.errors);
} catch (e) { check('smoke test ran to the end', false, String(e && e.stack || e)); }
finally {
  result.ok = result.checks.every((c) => c.ok);
  writeFileSync(join(out, 'smoke.json'), JSON.stringify(result, null, 2));
  await browser.close(); srv.close();
  console.log(`\nSMOKE ${result.ok ? 'PASS' : 'FAIL'}: ${result.checks.filter((c) => c.ok).length}/${result.checks.length} checks`);
  process.exit(result.ok ? 0 : 1);
}

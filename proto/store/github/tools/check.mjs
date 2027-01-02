// Tries games the way a visitor's phone would.
//   node tools/check.mjs <id> ...        these games
//   node tools/check.mjs --since <ref>   the games that changed since <ref>
//   node tools/check.mjs --all
import { mkdirSync, readFileSync, writeFileSync, appendFileSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, relative } from 'node:path';
import { allGames, files, root, slug, sizeOf } from './games.mjs';
import { makePlay } from './play.mjs';
import { serve, phone } from './browser.mjs';
const a = process.argv.slice(2), bad = [], warn = [], lines = [], say = (s) => { console.log(s); lines.push(s); };
let games = [], want = [];
try { games = allGames(); } catch (e) { bad.push(e.message); }
if (a[0] === '--all') want = games.map((g) => g.id);
else if (a[0] === '--since') {
  const ch = execFileSync('git', ['diff', '--name-only', '--no-renames', '-z', `${a[1]}...HEAD`], { cwd: root, encoding: 'utf8', maxBuffer: 1e8 }).split('\0').filter(Boolean), ids = new Set(), other = [];
  for (const f of ch) { const m = f.match(/^games\/([^/]+)\/./), d = f.match(/^drop\/([^/]+)\.html?$/i); m ? ids.add(m[1]) : d ? ids.add(slug(d[1])) : other.push(f); }
  want = games.filter((g) => ids.has(g.id)).map((g) => g.id); const gone = [...ids].filter((i) => !want.includes(i));
  if (ids.size > 1) warn.push(`This changes ${ids.size} games at once: ${[...ids].join(', ')}. One game at a time is easier to check.`);
  if (gone.length && !bad.length) warn.push(`This REMOVES a game from the store: ${gone.join(', ')}.`);
  if (other.length && ids.size) bad.push(`This changes a game and also the store itself (${other.slice(0, 6).join(', ')}). Send the game alone.`);
  else if (other.length) warn.push(`This changes how the store itself works (${other.slice(0, 6).join(', ')}). Ask Claude to look before you merge.`);
} else want = a;
for (const w of want) if (!games.some((g) => g.id === w)) bad.push(`there is no game called "${w}"`);
const work = join(root, '.work/check'), pics = join(root, '.work/shots'); mkdirSync(pics, { recursive: true });
// How much there is to see: the share of a small copy of the picture that differs from its most common colour.
async function busy(pg, png) { return pg.evaluate(async (b64) => { const b = await createImageBitmap(await (await fetch('data:image/png;base64,' + b64)).blob()), c = new OffscreenCanvas(64, 64), x = c.getContext('2d'); x.drawImage(b, 0, 0, 64, 64); const d = x.getImageData(0, 0, 64, 64).data, n = {}; for (let i = 0; i < d.length; i += 4) { const k = `${d[i] >> 4},${d[i + 1] >> 4},${d[i + 2] >> 4}`; n[k] = (n[k] || 0) + 1; } return 1 - Math.max(...Object.values(n)) / 4096; }, png.toString('base64')); }
async function tryGame(br, g) {
  const no = (s) => bad.push(`${g.title}: ${s}`), hm = (s) => warn.push(`${g.title}: ${s}`), dir = join(work, g.id);
  try { makePlay(g, join(dir, 'play')); } catch (e) { return no(e.message); }
  const list = files(join(dir, 'play')), mb = sizeOf(join(dir, 'play')) / 1e6, src = list.filter((f) => /\.(html?|m?js|css)$/i.test(f)).map((f) => readFileSync(f, 'utf8')).join('\n');
  if (mb > 60) no(`it is ${mb.toFixed(0)} MB; the most is 60 MB`); else if (mb > 25) hm(`it is ${mb.toFixed(0)} MB, a slow download on a phone`);
  for (const f of list) { if (!/\.(html?|m?js|css|json|jpe?g|png|webp|svg|gif|mp3|ogg|wav|m4a|glb|gltf|bin|wasm|woff2?|ttf|otf|txt|md|ktx2|hdr|basis|frag|vert|glsl)$/i.test(f)) no(`unexpected kind of file: ${relative(join(dir, 'play'), f)}`); if (statSync(f).size > 45e6) no(`${relative(join(dir, 'play'), f)} is too big`); }
  const html = readFileSync(join(dir, 'play/index.html'), 'utf8'); if (!/<title[^>]*>[^<]+<\/title>/i.test(html)) no('the page has no <title>'); if (!/name=["']viewport["']/i.test(html)) no('no viewport line, so it will look tiny on a phone');
  if (/type=["'](password|email|tel)["']/i.test(src)) no('it asks for a password, email or phone number'); if (/getUserMedia|geolocation\.|RTCPeerConnection|PaymentRequest/.test(src)) hm('it may use the camera, microphone, location, a connection to other people or payments: look before you merge');
  const s = await serve(dir);
  for (const [name, width, height] of [['upright', 390, 844], ['sideways', 844, 390]]) {
    const cx = await br.newContext({ viewport: { width, height }, hasTouch: true, isMobile: true, serviceWorkers: 'block' }), pg = await cx.newPage(), errs = new Set(), out = new Set();
    await cx.route((u) => !['localhost', '127.0.0.1'].includes(u.hostname), (r) => { const h = new URL(r.request().url()).hostname; if (!/^fonts\.(googleapis|gstatic)\.com$/.test(h)) out.add(h); return r.abort(); });
    pg.on('pageerror', (e) => errs.add(String(e.message || e).slice(0, 200))); pg.on('dialog', (d) => d.dismiss().catch(() => {}));
    pg.on('response', (r) => { if (r.status() >= 400 && !r.url().endsWith('/favicon.ico')) errs.add(`missing file: ${new URL(r.url()).pathname.replace('/playmoth/play/', '')}`); });
    pg.on('console', (m) => { const t = m.text(), x = t.match(/violates the following Content Security Policy|violates the document's Content Security Policy/) && t.match(/https?:\/\/([a-z0-9.-]+)/i); if (x && !/^fonts\./.test(x[1]) && x[1] !== 'localhost') out.add(x[1]); });
    try {
      await pg.goto(s.at + 'play/', { waitUntil: 'load', timeout: 60000 });
      let see = 0, png; for (const end = Date.now() + 45000; Date.now() < end && see < 0.03;) { await pg.waitForTimeout(1500); png = await pg.screenshot({ timeout: 60000 }); see = await busy(pg, png); if (errs.size) break; }
      for (const [x, y] of [[0.5, 0.5], [0.5, 0.85], [0.5, 0.65]]) { await pg.touchscreen.tap(width * x, height * y); await pg.waitForTimeout(1200); }
      await pg.waitForTimeout(3000); png = await pg.screenshot({ path: join(pics, `${g.id}-${name}.png`), timeout: 60000 }); if (see < 0.03) see = await busy(pg, png);
      if (see < 0.03) no(`held ${name}, the screen stays empty`);
      const t = await pg.evaluate(() => new Promise((f) => { let n = 0; const t0 = performance.now(), step = () => (++n > 5 ? f(performance.now() - t0) : requestAnimationFrame(step)); requestAnimationFrame(step); setTimeout(() => f(-1), 20000); })); if (t < 0) no(`held ${name}, the game froze`);
      const wide = await pg.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (wide > 4) hm(`held ${name}, the page is ${wide} pixels too wide`);
    } catch (e) { no(`held ${name}, it did not open: ${String(e.message).split('\n')[0]}`); }
    for (const e of errs) no(`held ${name}, error: ${e}`); for (const h of out) no(`it tries to reach another site: ${h}`); await cx.close();
  }
  s.close();
}
if (want.length && !bad.length) { const br = await phone(), q = games.filter((g) => want.includes(g.id)); for (const g of q) { const n = bad.length; await tryGame(br, g); say(`${bad.length > n ? 'FAILED' : 'ok    '} ${g.title}`); } await br.close(); }
const uniq = (l) => [...new Set(l)];
const md = [bad.length ? '## Not ready' : '## Ready to merge', ...(want.length ? [`Tried: ${want.join(', ')}`] : ['No game was changed.']), ...uniq(bad).map((b) => `- **Problem:** ${b}`), ...uniq(warn).map((b) => `- **Look at:** ${b}`), '', 'This only proves that a game opens, shows a picture and survives a few taps. It does not say whether the game is fun, fair or good-looking. Play it before you merge.'].join('\n');
writeFileSync(join(root, '.work/report.md'), md); if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, md + '\n'); console.log('\n' + md); process.exit(bad.length ? 1 : 0);

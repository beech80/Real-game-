// REAL game build: bundle (esbuild) -> dist/ (installable PWA) + dist/artifact.html (hosted page fragment).
import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { n8aoPlugin } from './tools/n8ao-plugin.mjs';

const root = path.dirname(new URL(import.meta.url).pathname);
const dist = path.join(root, 'dist');
fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(dist, { recursive: true });

await build({
  entryPoints: [path.join(root, 'src/main.js')], bundle: true, minify: true, format: 'esm', target: ['es2020', 'safari15'],
  outfile: path.join(dist, 'game.js'), legalComments: 'none', logLevel: 'warning', plugins: [n8aoPlugin],
});

const cursiveFont = `@font-face { font-family: 'Playwrite US Trad'; font-style: normal; font-weight: 400; font-display: swap; src: url(data:font/woff2;base64,${fs.readFileSync(path.join(root, 'src/fonts/playwrite-us-trad-latin-400-normal.woff2')).toString('base64')}) format('woff2'); }`;
const css = (fs.readFileSync(path.join(root, 'src/style.css'), 'utf8') + fs.readFileSync(path.join(root, 'src/ui-aaa.css'), 'utf8')).replace('/*__CURSIVE_FONT__*/', cursiveFont);
const frag = fs.readFileSync(path.join(root, 'src/index.html'), 'utf8').replace('/*__CSS__*/', css);
// Hosted artifact page: fragment only (the host adds doctype/head/body).
const bundle = fs.readFileSync(path.join(dist, 'game.js'), 'utf8').replace(/<\/script/gi, '<\\/script');
fs.writeFileSync(path.join(dist, 'artifact.html'), frag.replace('<script type="module" src="game.js"></script>', () => `<script>window.__REAL_B64 = true;</script><script type="module">${bundle}</script>`));
// Standalone installable app.
const full = `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover, user-scalable=no">
<link rel="manifest" href="manifest.webmanifest">
<link rel="icon" href="icons/favicon-32.png" sizes="32x32"><link rel="icon" href="icons/icon-192.png" sizes="192x192"><link rel="apple-touch-icon" href="icons/apple-touch-icon.png">
${frag}
<script>if ('serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));</script>
</body></html>`;
fs.writeFileSync(path.join(dist, 'index.html'), full);

const cp = (src, dst) => { fs.mkdirSync(path.dirname(dst), { recursive: true }); fs.cpSync(src, dst, { recursive: true }); };
cp(path.join(root, 'public'), dist);
// the big learning data, loaded at start instead of living in the game file (see src/learndata.js)
{ const ww = {}; for (const f of 'abcdefg') Object.assign(ww, JSON.parse(fs.readFileSync(path.join(root, 'src/ww', f + '.json'), 'utf8')));
  fs.writeFileSync(path.join(dist, 'assets', 'learn.json'), JSON.stringify({ ww, kb: JSON.parse(fs.readFileSync(path.join(root, 'src/heartkb.json'), 'utf8')) })); }
// service worker with a precache list (offline play after first load)
const files = [];
const walk = (d, rel = '') => { for (const f of fs.readdirSync(d)) { const p = path.join(d, f), r = rel + f; if (fs.statSync(p).isDirectory()) walk(p, r + '/'); else if (!/^(sw\.js|artifact\.html|REAL-offline\.html)$/.test(r) && !r.startsWith('voice/')) files.push(r); } };
walk(dist);
const version = Date.now().toString(36);
fs.writeFileSync(path.join(dist, 'sw.js'), `const C='real-${version}';const F=${JSON.stringify(['./', ...files])};
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(F)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C&&x!=='real-voice').map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||/\\/voice\\//.test(e.request.url))return;e.respondWith(caches.match(e.request).then(r=>r||fetch(e.request)));});`);   // Heart's voice: the game reads it from its own saved cache (Settings › Save Heart's voice)
// base64 text copies of the binary assets for the hosted (artifact) build
const hostedDir = path.join(root, 'dist-hosted');
fs.rmSync(hostedDir, { recursive: true, force: true });
const walkGz = (d) => { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); if (fs.statSync(p).isDirectory()) walkGz(p); else if (f.endsWith('.gz')) {
  const rel = path.relative(dist, p).replace(/\.gz$/, '.b64.txt'), out = path.join(hostedDir, rel);
  fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, fs.readFileSync(p).toString('base64')); } } };
walkGz(path.join(dist, 'assets'));
fs.copyFileSync(path.join(dist, 'artifact.html'), path.join(hostedDir, 'index.html'));
for (const f of ['world.json', 'learn.json']) fs.copyFileSync(path.join(dist, 'assets', f), path.join(hostedDir, 'assets', f));
if (fs.existsSync(path.join(dist, 'voice'))) {   // recorded narrator packs
  // The hosted page has a total size limit that both sets of packs together would pass, so once the clearer Opus packs exist it carries only those.
  const vd = path.join(dist, 'voice'), hv = path.join(hostedDir, 'voice'), man = JSON.parse(fs.readFileSync(path.join(vd, 'manifest.json'), 'utf8'));
  const opusOnly = man.o && Object.keys(man.o).length >= 0.9 * Object.keys(man.c).length;   // a few old lines exist only as MP3; the hosted page reads those with the device voice
  fs.mkdirSync(hv, { recursive: true });
  for (const f of fs.readdirSync(vd)) if (!(opusOnly && (/^p\d+\.mp3$/.test(f) || f === 'manifest.json'))) fs.cpSync(path.join(vd, f), path.join(hv, f), { recursive: true });
  if (opusOnly) fs.writeFileSync(path.join(hv, 'manifest.json'), JSON.stringify({ ...man, c: {} }));
}
for (const f of ['about.html', 'privacy.html', 'terms.html', 'about', 'icons', 'manifest.webmanifest']) if (fs.existsSync(path.join(dist, f))) fs.cpSync(path.join(dist, f), path.join(hostedDir, f), { recursive: true });   // product pages, icons
// one-file offline copy: the whole game and every asset in a single page you can save and open with no internet
{
  const pack = {};
  const walkPack = (d) => { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); if (fs.statSync(p).isDirectory()) walkPack(p); else if (f.endsWith('.gz')) pack[path.relative(dist, p).split(path.sep).join('/')] = fs.readFileSync(p).toString('base64'); } };
  walkPack(path.join(dist, 'assets'));
  for (const f of ['world.json', 'learn.json']) pack['assets/' + f] = fs.readFileSync(path.join(dist, 'assets', f), 'utf8');
  const packJs = `window.__REAL_PACK=${JSON.stringify(pack)};window.__REAL_OFFLINE=true;`.replace(/<\/script/gi, '<\\/script');
  const one = `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover, user-scalable=no">
<title>REAL (offline copy)</title>
${frag.replace('<script type="module" src="game.js"></script>', () => `<script>${packJs}</script><script type="module">${bundle}</script>`)}
</body></html>`;
  fs.writeFileSync(path.join(dist, 'REAL-offline.html'), one);
  fs.copyFileSync(path.join(dist, 'REAL-offline.html'), path.join(hostedDir, 'REAL-offline.html'));
}
const size = (f) => (fs.statSync(path.join(dist, f)).size / 1024).toFixed(0) + ' KB';
console.log('built', { game: size('game.js'), page: size('index.html'), files: files.length });

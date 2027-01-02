// Builds the whole site.  node tools/build.mjs <out dir>
import { readFileSync, writeFileSync, mkdirSync, rmSync, cpSync, existsSync, statSync } from 'node:fs';
import { join, resolve, relative } from 'node:path';
import { createHash } from 'node:crypto';
import { allGames, files, root, sizeOf } from './games.mjs';
import { makePlay } from './play.mjs';
const out = resolve(process.argv[2] || '_site'), mark = join(out, '.playmoth');
if (existsSync(out) && !existsSync(mark)) throw new Error(`${out} exists and is not a build: not touching it`);
rmSync(out, { recursive: true, force: true }); mkdirSync(join(out, 'art'), { recursive: true }); mkdirSync(join(out, 'store')); writeFileSync(mark, ''); writeFileSync(join(out, '.nojekyll'), '');
const site = JSON.parse(readFileSync(join(root, 'site.json'), 'utf8')), games = allGames(), esc = (s) => String(s).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
for (const g of games) {
  makePlay(g, join(out, 'g', g.id, 'play')); g.mb = Math.max(1, Math.round(sizeOf(join(out, 'g', g.id, 'play')) / 1e6)) + ' MB';
  const art = (n) => [g.dir, join(root, '.work/pictures', g.id)].filter(Boolean).map((d) => join(d, n)).find(existsSync);
  for (const n of ['cover.jpg', 'icon-180.png', 'icon-192.png', 'icon-512.png']) { const f = art(n); if (!f) throw new Error(`${g.id}: no ${n}. Run: npm run pictures`); cpSync(f, join(out, 'art', `${g.id}-${n}`)); }
  g.pics = []; for (let i = 1; i <= 6; i++) { const f = art(`shot${i}.jpg`); if (f) { cpSync(f, join(out, 'art', `${g.id}-shot${i}.jpg`)); g.pics.push('shot' + i); } }
}
const pub = { name: site.name, soon: site.soon || [], games: games.map((g) => ({ id: g.id, title: g.title, kind: g.kind, line: g.line, story: g.story, how: g.how, length: g.length, content: g.content, color: g.color, madeBy: g.madeBy, added: g.added || '2027-01-02', shots: g.pics, size: g.mb })) }, json = JSON.stringify(pub).replace(/</g, '\\u003c');
const html = ({ title, desc, base, page = '', head = '' }) => `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>${esc(title)}</title><meta name="description" content="${esc(desc)}"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">${head}<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@100..125,400..800&display=swap"><link rel="stylesheet" href="${base}store.css"></head><body><div id="app"></div><script>window.STORE={catalog:${json},page:${JSON.stringify(page)},mode:"site",base:${JSON.stringify(base)}}</script><script src="${base}store.js"></script></body></html>`;
for (const f of ['store.css', 'store.js']) cpSync(join(root, 'store', f), join(out, f));
writeFileSync(join(out, 'index.html'), `<!DOCTYPE html><html lang="en"><meta charset="utf-8"><title>${esc(site.name)}</title><meta http-equiv="refresh" content="0;url=store/"><a href="store/">${esc(site.name)}</a></html>`);
writeFileSync(join(out, 'store/index.html'), html({ title: site.name, desc: site.about, base: '../' }));
const icons = (b, id) => [192, 512].flatMap((s) => ['any', 'maskable'].map((purpose) => ({ src: `${b}art/${id}-icon-${s}.png`, sizes: `${s}x${s}`, type: 'image/png', purpose }))), sw = readFileSync(join(root, 'store/sw.js'), 'utf8');
for (const g of games) {
  const d = join(out, 'g', g.id), links = (b) => `<link rel="manifest" href="${b}manifest.webmanifest"><link rel="apple-touch-icon" href="${b}../../art/${g.id}-icon-180.png"><meta name="apple-mobile-web-app-title" content="${esc(g.title)}"><meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">`;
  writeFileSync(join(d, 'manifest.webmanifest'), JSON.stringify({ id: './', name: g.title, short_name: g.title, description: g.line, start_url: 'play/', scope: './', display: 'standalone', display_override: ['fullscreen', 'standalone'], background_color: '#000000', theme_color: g.color, categories: ['games'], icons: icons('../../', g.id) }));
  writeFileSync(join(d, 'index.html'), html({ title: g.title, desc: g.line, base: '../../', page: g.id, head: links('') }));
  const pf = join(d, 'play/index.html'); let p = readFileSync(pf, 'utf8').replace(/<meta name="(apple-)?mobile-web-app-capable"[^>]*>/g, ''); const at = p.indexOf('</title>'); if (at < 0) throw new Error(g.id + ': the page has no <title>');
  p = p.slice(0, at + 8) + links('../') + p.slice(at + 8) + `\n<script>if('serviceWorker'in navigator)addEventListener('load',()=>setTimeout(()=>navigator.serviceWorker.register('../sw.js',{scope:'../'}).catch(()=>{}),4000))</script>\n`; writeFileSync(pf, p);
  const all = files(join(d, 'play')).sort(), v = createHash('sha256'), list = all.map((f) => { v.update(readFileSync(f)); const r = 'play/' + relative(join(d, 'play'), f).split('\\').join('/'); return [r === 'play/index.html' ? 'play/' : r, statSync(f).size]; });
  writeFileSync(join(d, 'sw.js'), sw.replace('%GAME%', g.id).replace('%V%', v.digest('hex').slice(0, 10)).replace('%FILES%', () => JSON.stringify(list)));
}
const total = sizeOf(out) / 1e6; console.log(`${games.length} games, ${total.toFixed(1)} MB -> ${out}`); if (total > 950) throw new Error('the site is over 950 MB; GitHub Pages holds 1 GB');

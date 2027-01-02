// Turns one game into its finished play folder. Used by the site build and by the check, so the check tries exactly what goes live.
import { readFileSync, writeFileSync, mkdirSync, cpSync, existsSync, rmSync } from 'node:fs';
import { join, dirname, posix } from 'node:path';
import { files, root } from './games.mjs';
// The browser itself stops a game from sending or fetching anything outside the site (Google Fonts excepted).
export const CSP = "default-src 'self' data: blob:; script-src 'self' 'unsafe-inline' 'unsafe-eval' blob: data:; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' data: https://fonts.gstatic.com; connect-src 'self' data: blob: https://fonts.googleapis.com https://fonts.gstatic.com; worker-src 'self' blob:; frame-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'none'";
const three = join(root, 'node_modules/three');
const CDN = 'https://(?:cdn\\.jsdelivr\\.net/npm|unpkg\\.com|esm\\.sh|cdn\\.skypack\\.dev)/three(?:@[^/"\'\\s]+)?';
// three.js from a public address is swapped for the store's own copy, with the add-ons the game really uses.
function ownThree(out) {
  const todo = [], done = new Set(), want = (p) => { p = posix.normalize(p); if (p.startsWith('..')) throw new Error('bad three.js add-on path: ' + p); if (!done.has(p)) { done.add(p); todo.push(p); } };
  let used = false;
  for (const f of files(out)) if (/\.(html?|m?js)$/i.test(f)) {
    const s = readFileSync(f, 'utf8'), up = posix.relative(dirname(f).slice(out.length + 1) || '.', 'lib') || 'lib', at = (up.startsWith('.') ? '' : './') + up;
    const t = s.replace(new RegExp(CDN + '/(?:build/three\\.(?:module|webgpu|tsl)(?:\\.min)?\\.js|(?=["\']))', 'g'), (m) => { if (/webgpu|tsl/.test(m)) return m; used = true; return at + '/three.module.js'; })
      .replace(new RegExp(CDN + '/examples/jsm/', 'g'), () => { used = true; return at + '/addons/'; });
    if (t !== s) writeFileSync(f, t);
    if (used) for (const m of t.matchAll(/["'](?:three\/addons\/|three\/examples\/jsm\/|[./]*lib\/addons\/)([^"']+\.js)["']/g)) want(m[1]);
  }
  if (!used) return;
  if (!existsSync(three)) throw new Error('three.js is not installed: run npm ci'); mkdirSync(join(out, 'lib'), { recursive: true });
  for (const f of ['three.module.js', 'three.core.js']) cpSync(join(three, 'build', f), join(out, 'lib', f));
  while (todo.length) { const p = todo.pop(), from = join(three, 'examples/jsm', p); if (!existsSync(from)) throw new Error(`three.js has no add-on "${p}"`);
    const s = readFileSync(from, 'utf8'); mkdirSync(dirname(join(out, 'lib/addons', p)), { recursive: true }); writeFileSync(join(out, 'lib/addons', p), s);
    for (const m of s.matchAll(/(?:from|import)\s*\(?\s*['"](\.[^'"]+)['"]/g)) want(posix.join(posix.dirname(p), m[1])); }
}
export function makePlay(g, out) {
  rmSync(out, { recursive: true, force: true }); mkdirSync(out, { recursive: true });
  if (g.play) cpSync(g.play, out, { recursive: true }); else cpSync(g.file, join(out, 'index.html'));
  ownThree(out);
  const p = join(out, 'index.html'); let s = readFileSync(p, 'utf8'); const tag = `<meta http-equiv="Content-Security-Policy" content="${CSP}">`;
  if (/<head[^>]*>/i.test(s)) s = s.replace(/<head[^>]*>/i, (m) => m + tag);
  else if (/<html[^>]*>/i.test(s)) s = s.replace(/<html[^>]*>/i, (m) => `${m}<head>${tag}</head>`);
  else s = s.replace(/^\s*(<!doctype[^>]*>)?/i, (m) => `${m}${tag}`);
  writeFileSync(p, s);
}

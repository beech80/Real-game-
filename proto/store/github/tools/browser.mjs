// A phone-sized browser and a tiny local web server.
import { createServer } from 'node:http';
import { readFileSync, statSync, existsSync } from 'node:fs';
import { join, extname, resolve, sep } from 'node:path';
const T = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.jpg': 'image/jpeg', '.png': 'image/png', '.wasm': 'application/wasm', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.glb': 'model/gltf-binary', '.webp': 'image/webp' };
export async function serve(dir, prefix = '/playmoth/') {
  const top = resolve(dir), s = createServer((q, r) => { try { const u = decodeURIComponent(q.url.split('?')[0]); if (!u.startsWith(prefix)) throw 0; let p = resolve(join(top, u.slice(prefix.length))); if (p !== top && !p.startsWith(top + sep)) throw 0; if (statSync(p).isDirectory()) p = join(p, 'index.html'); const b = readFileSync(p); r.writeHead(200, { 'content-type': T[extname(p).toLowerCase()] || 'application/octet-stream' }); r.end(b); } catch { r.writeHead(404); r.end(); } });
  await new Promise((f) => s.listen(0, '127.0.0.1', f)); return { at: `http://localhost:${s.address().port}${prefix}`, close: () => { s.close(); s.closeAllConnections(); } };
}
export async function phone() {
  const { chromium } = await import('playwright'), own = '/opt/pw-browsers/chromium';
  return chromium.launch({ ...(existsSync(own) ? { executablePath: own } : {}), args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--mute-audio'] });
}

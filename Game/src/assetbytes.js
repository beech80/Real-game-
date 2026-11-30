// REAL — read an asset file the same way on every build: the one-file offline copy carries it inside the page,
// the hosted page serves it as base64 text, and the installable app fetches it. Files ship gzip-compressed (.gz).
import { gunzipSync } from 'fflate';

export async function gunzip(buf) {
  // Native inflate where available (Safari 16.4+, Chrome 80+); pure-JS fallback for older phones.
  if (typeof DecompressionStream !== 'undefined') {
    try {
      const ds = new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'));
      return new Uint8Array(await new Response(ds).arrayBuffer());
    } catch (e) { /* fall through */ }
  }
  return gunzipSync(buf);
}
const fromB64 = (txt) => { const bin = atob(txt); const b = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) b[i] = bin.charCodeAt(i); return b; };

/** the file's bytes, already inflated */
export async function loadBytes(url, onProgress) {
  const pack = typeof window !== 'undefined' && window.__REAL_PACK && window.__REAL_PACK[url];
  let buf;
  if (pack) { buf = fromB64(pack); if (onProgress) onProgress(1); }
  else {
    const b64 = typeof window !== 'undefined' && window.__REAL_B64 && url.endsWith('.gz');
    const resp = await fetch(b64 ? url.replace(/\.gz$/, '.b64.txt') : url);
    if (!resp.ok) throw new Error(`${url}: HTTP ${resp.status}`);
    const total = +resp.headers.get('content-length') || 0;
    if (resp.body && resp.body.getReader) {
      const reader = resp.body.getReader(), chunks = [];
      let got = 0;
      for (;;) {
        const { done, value } = await reader.read(); if (done) break;
        chunks.push(value); got += value.length;
        // servers that compress on the fly omit content-length: show an estimate instead of a frozen bar
        if (onProgress) onProgress(total ? Math.min(1, got / total) : Math.min(0.95, got / 3.5e6));
      }
      buf = new Uint8Array(got); let o = 0; for (const c of chunks) { buf.set(c, o); o += c.length; }
    } else buf = new Uint8Array(await resp.arrayBuffer());
    if (b64) buf = fromB64(new TextDecoder().decode(buf).trim());
  }
  if (buf[0] === 0x1f && buf[1] === 0x8b) buf = await gunzip(buf);
  return buf;
}
export const toArrayBuffer = (b) => (b.byteOffset === 0 && b.byteLength === b.buffer.byteLength ? b.buffer : b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));

const urls = {};
/** a blob: URL for an image (or any file), made once and shared */
export function assetURL(url, type = 'image/jpeg') {
  return urls[url] || (urls[url] = loadBytes(url).then((b) => URL.createObjectURL(new Blob([b], { type }))));
}

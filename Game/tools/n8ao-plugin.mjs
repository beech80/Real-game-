// esbuild plugin: ship only the part of n8ao (CC0) that REAL uses. The published file also holds a class for another
// post-processing library (which we don't have) and trained denoiser weights for modes we never turn on.
// n8ao is pinned in package.json; if its file changes shape the build stops here instead of shipping something broken.
import fs from 'node:fs';
function cut(src, re, to, what) { let n = 0; const out = src.replace(re, () => (n++, to)); if (n !== 1) throw new Error(`n8ao: expected one ${what}, found ${n}`); return out; }
export function trimN8AO(src) {
  src = cut(src, /import \{Pass as \$5Whe3\$Pass1\} from "postprocessing";/, '', 'postprocessing import');
  src = cut(src, /\nclass \$87431ee93b037844\$export\$2489f9981ab0fa82 [\s\S]*?\n\}\n/, '\n', 'N8AOPostPass class');
  src = cut(src, /, \$87431ee93b037844\$export\$2489f9981ab0fa82 as N8AOPostPass/, '', 'N8AOPostPass export');
  src = cut(src, /const \$1193f60a44983e43\$export\$baaf2c3f0847a921 = \[[\s\S]*?\n\];/, 'const $1193f60a44983e43$export$baaf2c3f0847a921 = [];', 'denoiser model list');
  let k = 0; src = src.replace(/JSON\.parse\('\{[^\n]*"attention-v3-pilot"[^\n]*'\)/g, () => (k++, '{}')); if (k !== 4) throw new Error('n8ao: expected 4 denoiser models, found ' + k);
  return src;
}
export const n8aoPlugin = { name: 'n8ao-trim', setup(b) { b.onLoad({ filter: /n8ao[\\/]dist[\\/]N8AO\.js$/ }, async (a) => ({ contents: trimN8AO(await fs.promises.readFile(a.path, 'utf8')), loader: 'js' })); } };

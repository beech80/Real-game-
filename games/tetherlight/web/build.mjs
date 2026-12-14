// Build games/<slug>/web into dist/: bundle src/ with the shared ../data/*.json and copy licensed assets from
// ../assets (only those with a record in knowledge/asset-registry/registry.json) into dist/assets.
import { build } from 'esbuild';
import { mkdirSync, readFileSync, writeFileSync, copyFileSync, existsSync, rmSync } from 'node:fs';
import { basename, dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const game = join(here, '..');
const root = process.env.STUDIO_ROOT || join(game, '..', '..');
const dist = join(here, 'dist');
rmSync(dist, { recursive: true, force: true });
mkdirSync(join(dist, 'assets'), { recursive: true });
const manifest = { assets: {} };
const regPath = join(root, 'knowledge/asset-registry/registry.json');
const reg = existsSync(regPath) ? JSON.parse(readFileSync(regPath, 'utf8')) : { assets: [] };
const gameRel = relative(root, game).split('\\').join('/');
for (const a of reg.assets) {
  for (const p of a.paths) {
    if (!p.startsWith(gameRel + '/assets/') || !existsSync(join(root, p))) continue;
    copyFileSync(join(root, p), join(dist, 'assets', basename(p)));
    manifest.assets[a.id] = `assets/${basename(p)}`;
  }
}
writeFileSync(join(here, 'src', 'manifest.json'), JSON.stringify(manifest, null, 1));
await build({ entryPoints: [join(here, 'src/main.js')], bundle: true, format: 'esm', target: 'es2022',
  outfile: join(dist, 'main.js'), loader: { '.json': 'json' }, logLevel: 'warning',
  nodePaths: [join(here, 'node_modules')] });
const cfg = JSON.parse(readFileSync(join(game, 'data', 'game.json'), 'utf8'));
writeFileSync(join(dist, 'index.html'), `<!doctype html><meta charset="utf-8"><title>${cfg.title}</title>
<style>html,body{margin:0;height:100%;background:#000}canvas{width:100%;height:100%;display:block}</style>
<canvas id="view"></canvas><script type="module" src="main.js"></script>`);
console.log(`built dist/ (${Object.keys(manifest.assets).length} licensed assets)`);

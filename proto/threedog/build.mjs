// Build the ThreeDog prototype into dist/: bundle src/, copy the meshes, sounds and generated shaders named by the
// asset registry, and write src/manifest.json (asset id / sound name / shader effect -> URL or source).
import { build } from 'esbuild';
import { mkdirSync, readFileSync, writeFileSync, copyFileSync, existsSync, rmSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', '..');
const dist = join(here, 'dist');
rmSync(dist, { recursive: true, force: true });
mkdirSync(join(dist, 'assets'), { recursive: true });

const reg = JSON.parse(readFileSync(join(root, 'knowledge/asset-registry/registry.json'), 'utf8'));
const manifest = { meshes: {}, sounds: {}, shaders: {} };
for (const a of reg.assets) {
  for (const p of a.paths) {
    const src = join(root, p);
    if (!existsSync(src)) continue;
    if (a.kind === 'mesh' && p.endsWith('.glb')) { copyFileSync(src, join(dist, 'assets', basename(p))); manifest.meshes[a.id] = `assets/${basename(p)}`; }
    if (a.kind === 'audio' && p.endsWith('.wav')) { copyFileSync(src, join(dist, 'assets', basename(p))); manifest.sounds[a.name] = `assets/${basename(p)}`; }
    if (a.kind === 'shader' && p.endsWith('.glsl')) {
      const effect = basename(p, '.glsl');
      const gen = join(dirname(src), 'generated');
      const meta = JSON.parse(readFileSync(join(gen, `${effect}.unreal.json`), 'utf8'));
      const uniforms = Object.fromEntries(Object.entries(meta.parameters).map(([k, v]) => [k, { default: v.default }]));
      manifest.shaders[effect] = { frag: readFileSync(join(gen, `${effect}.web.frag`), 'utf8'), uniforms, license: meta.license };
    }
  }
}
writeFileSync(join(here, 'src', 'manifest.json'), JSON.stringify(manifest, null, 1));
await build({ entryPoints: [join(here, 'src/main.js')], bundle: true, format: 'esm', target: 'es2022',
  outfile: join(dist, 'main.js'), loader: { '.json': 'json' }, logLevel: 'warning' });
writeFileSync(join(dist, 'index.html'), `<!doctype html><meta charset="utf-8"><title>REAL prototype (ThreeDog)</title>
<style>html,body{margin:0;height:100%;background:#000}canvas{width:100%;height:100%;display:block}</style>
<canvas id="view"></canvas><script type="module" src="main.js"></script>`);
console.log(`built dist/ (${Object.keys(manifest.meshes).length} meshes, ${Object.keys(manifest.sounds).length} sounds, ${Object.keys(manifest.shaders).length} shaders)`);

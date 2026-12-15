import { build } from 'esbuild';
import { mkdirSync, copyFileSync, statSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url)), dist = join(here, 'dist');
rmSync(dist, { recursive: true, force: true }); mkdirSync(dist, { recursive: true });
await build({ entryPoints: [join(here, 'src/main.js')], bundle: true, minify: true, format: 'iife', target: ['es2020', 'safari14'], outfile: join(dist, 'main.js'), nodePaths: [join(here, 'node_modules')], loader: { '.json': 'json', '.glsl': 'text' }, legalComments: 'none' });
copyFileSync(join(here, 'index.html'), join(dist, 'index.html'));
console.log('main.js', (statSync(join(dist, 'main.js')).size / 1024).toFixed(1), 'KB;', 'index.html', statSync(join(dist, 'index.html')).size, 'B');

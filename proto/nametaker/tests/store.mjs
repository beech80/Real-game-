// Store pictures from the real game, without the HUD.   node tests/store.mjs   -> tests/out/store_cover.jpg (1200x675), store_1..3.jpg (960x540)
import { open } from '../../kit/tests/page.mjs'; import { dirname, join } from 'node:path'; import { fileURLToPath } from 'node:url'; import { execFileSync } from 'node:child_process';
const D = join(dirname(fileURLToPath(import.meta.url)), '..'), only = process.argv.slice(2), argv = process.argv; process.argv = argv.slice(0, 2); const { PRE } = await import('./photoreal.mjs');
const start = (n, b, x, z) => [n, `await go(${b},${x},${z},0);await h.mum();h.spin(40,1/30);`], L = { cover: [1, 'h.title();h.spin(40);'], s1: start(5, 1, 0, 20), s2: start(3, 1, 0, 20), s3: start(6, 1, 0, 20) };
const p = await open(D, { w: 960, h: 540, dpr: 2 });
for (const k of Object.keys(L)) { if (only.length && !only.includes(k)) continue; const f = join(D, 'tests/out/store_' + k.replace('s', '')), [w, h] = k === 'cover' ? [1200, 675] : [960, 540];
  console.log(k, await p.pg.evaluate(`(async()=>{const h=__h;h.at=${L[k][0]};${PRE}${L[k][1]}h.snap();await h.folk.ready();await new Promise(r=>setTimeout(r,120));h.snap();return h.state+' '+Math.round(h.G.stats.tris/1000)+'k/'+h.G.stats.calls})()`));
  await p.shot(f + '.png'); execFileSync('python3', ['-c', `from PIL import Image\nImage.open('${f}.png').convert('RGB').resize((${w},${h}),1).save('${f}.jpg',quality=90)`]); execFileSync('rm', [f + '.png']); }
if (p.errs.length) console.log([...new Set(p.errs)].join('\n').slice(0, 600)); await p.close();

// Store pictures from the real game, without the HUD.   node tests/store.mjs [cover s1 s2 s3]  -> tests/out/store_cover.jpg (1200x675), store_1..3.jpg (960x540)
import { open } from '../../kit/tests/page.mjs'; import { dirname, join } from 'node:path'; import { fileURLToPath } from 'node:url'; import { execFileSync } from 'node:child_process'; import { PRE, SHOTS } from './photoreal.mjs';
const D = join(dirname(fileURLToPath(import.meta.url)), '..'), only = process.argv.slice(2), part = (s, k) => `h.S.cars[0].p.${s}={k:'${k}',hp:12,max:12,hot:0,cool:0};`;
const L = { cover: `await road(1);h.newRace({seed:5});${part('back', 'JET')}h.set({st:'story'});only0();h.set({cine:{n:'see',s:[0,[-2.5,1.45,-4.0],[-.25,1.02,0],33],t:0}});spin(40);`, s1: `await road(1);h.at(420,{wear:['JET']});h.run(64,1);`, s2: `await road(3);h.at(600,{wear:['HEADLIGHT']});h.run(70,1);`, s3: SHOTS.twins[1] };
const p = await open(D, { w: 960, h: 540, dpr: 2 });
for (const k of Object.keys(L)) { if (only.length && !only.includes(k)) continue; const f = join(D, 'tests/out/store_' + k.replace('s', '')), [w, h] = k === 'cover' ? [1200, 675] : [960, 540];
  console.log(k, await p.pg.evaluate(`(async()=>{const h=__h;${PRE}${L[k]}h.snap();await h.folk.ready();await nap(120);h.G.grade.fade=0;h.draw(0);h.snap();return Math.round(h.G.stats.tris/1000)+'k/'+h.G.stats.calls})()`));
  await p.shot(f + '.png'); execFileSync('python3', ['-c', `from PIL import Image\nImage.open('${f}.png').convert('RGB').resize((${w},${h}),1).save('${f}.jpg',quality=90)`]); execFileSync('rm', [f + '.png']); }
if (p.errs.length) console.log([...new Set(p.errs)].join('\n').slice(0, 600)); await p.close();

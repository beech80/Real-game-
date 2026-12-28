// node tests/stills.mjs <prefix> <w> <h> "<js>" "<js>" ...   one browser, one still per script -> tests/out/<prefix><n>.png
import { open } from '../../kit/tests/page.mjs'; import { resolve } from 'node:path';
const [pre, w, h, ...js] = process.argv.slice(2), p = await open(resolve('.'), { w: +w, h: +h }); let i = 0;
for (const s of js) { let r; try { r = await p.pg.evaluate(`(async()=>{const h=window.__h;${s};await new Promise(r=>setTimeout(r,500));h.snap();const S=h.S;return JSON.stringify(h.G.stats)+' t'+S.t.toFixed(0)+' ph'+S.phase+' foes'+S.foes.length+' tut:'+S.tut+' hint:'+JSON.stringify(S.hint)+' hp'+S.p.hp.toFixed(0)+' s'+S.p.s.toFixed(1)+' '+h.state;})()`); } catch (e) { r = e.message; } await p.shot(resolve('tests/out', pre + i + '.png')); console.log(pre + i++, r); }
console.log(p.errs.length ? [...new Set(p.errs)].join('\n').slice(0, 3000) : 'no errors'); await p.close();

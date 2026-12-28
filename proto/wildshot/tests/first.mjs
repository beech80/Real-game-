// A new player with two thumbs plays chapter 1 of the early build from the title to the "More chapters coming" card.
// node tests/first.mjs [portrait|land] [folder that holds dist/]    Only touches the screen; reads the state to know where to go.
import { open } from '../../kit/tests/page.mjs'; import { dirname, join } from 'node:path'; import { fileURLToPath } from 'node:url';
const D = join(dirname(fileURLToPath(import.meta.url)), '..'), land = process.argv[2] === 'land', dir = process.argv[3] || D, [w, h] = land ? [844, 390] : [390, 844], tag = land ? 'land' : 'portrait';
const p = await open(dir, { w, h, init: 'window.WILDSHOT_LAST=0' }), ev = (s) => p.pg.evaluate(s); let bad = 0; const ok = (c, n, x = '') => { console.log((c ? 'ok   ' : 'FAIL ') + n, x); if (!c) bad++; };
const run = (n) => ev(`__h.spin(${n})`), shot = async (n) => { await ev('__h.snap()'); await p.pg.waitForTimeout(450); await p.shot(join(D, `tests/out/first_${tag}_${n}.png`)); };
const box = (s) => ev(`(()=>{const e=document.querySelector(${JSON.stringify(s)});if(!e)return null;const r=e.getBoundingClientRect();return{x:r.left,y:r.top,w:r.width,h:r.height}})()`), at = (b) => [b.x + b.w / 2, b.y + b.h / 2];
const tap = async (x, y) => { await p.touch('touchStart', [[x, y, 5]]); await run(1); await p.touch('touchEnd', []); await run(1); };
ok(await ev('__h.ready&&__h.state') === 'title', 'the title appears'); ok(await ev('__h.save.easy') === true, 'Easy is the default'); await shot('title');
const mb = await box('#mB button'); ok(mb && mb.h >= 44, 'Begin is big enough', JSON.stringify(mb)); await tap(...at(mb)); await run(5); ok(await ev('__h.state') !== 'title', 'one tap starts the story');
const hud = await ev(`(()=>{const q=[...document.querySelectorAll('#hud button')].filter(b=>b.offsetParent||getComputedStyle(b).position==='fixed').map(b=>{const r=b.getBoundingClientRect();return[b.id||b.className,r.width|0,r.height|0,r.left|0,r.top|0,r.right|0,r.bottom|0]});return q})()`);
let fell = 0, places = 0, fits = [], last = '', pics = 0, small = new Set(), T0 = Date.now(), done = false, seen = new Set();
for (let i = 0; i < 900 && !done; i++) {
  const s = await ev(`(()=>{const S=__h.S,P=S&&S.P,st=__h.state;const v=e=>{const c=getComputedStyle(e);return c.display!=='none'&&c.visibility!=='hidden'&&+c.opacity>.3};
    const R=[...document.querySelectorAll('button')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&v(e)&&e.closest('#hud.on,#menu.on')}).map(e=>{const r=e.getBoundingClientRect();return[e.textContent.trim().slice(0,30)||e.className||e.id,r.left,r.top,r.right,r.bottom]});
    const T=[...document.querySelectorAll('#hint,#cap,#talk .line,#mT')].filter(e=>e.textContent.trim()&&e.getBoundingClientRect().width&&(e.classList.contains('on')||e.parentElement.classList.contains('on'))&&v(e)).map(e=>{const r=e.getBoundingClientRect();return[e.id||e.className,r.left,r.top,r.right,r.bottom,e.textContent.slice(0,60)]});
    let d=null,sg=null,look=0;if(S&&st==='play'){const E=S.E.filter(e=>!e.dead&&!e.memo&&e.st!=='wait').sort((a,b)=>Math.hypot(a.x-P.x,a.z-P.z)-Math.hypot(b.x-P.x,b.z-P.z))[0];const g=S.goal&&!(S.goal.fire>=0)?S.goal:null,q=g||E;sg=S.suggest();const f=sg||q;if(q){const dx=q.x-P.x,dz=q.z-P.z,l=Math.hypot(dx,dz)||1,k=g?1:l>16?.8:l<8?-.8:0;const yw=__h.cam.yaw,c=Math.cos(yw),s=Math.sin(yw),wx=dx/l*k-(k?0:dz/l*.6),wz=dz/l*k+(k?0:dx/l*.6);d=[c*wx-s*wz,s*wx+c*wz]}if(f){const a=Math.atan2(-(f.x-P.x),-(f.z-P.z));look=((a-__h.cam.yaw+Math.PI*3)%(2*Math.PI))-Math.PI}}
    return{st,beat:S&&S.beat,hp:P&&P.hp|0,R,T,d,k:sg&&sg.k,look,menu:document.getElementById('menu').className+'|'+document.getElementById('mT').textContent}})()`);
  for (const b of s.R) { if (b[3] - b[1] < 43.5 || b[4] - b[2] < 43.5) small.add(b[0] + ' ' + ((b[3] - b[1]) | 0) + 'x' + ((b[4] - b[2]) | 0)); if (b[1] < -1 || b[2] < -1 || b[3] > w + 1 || b[4] > h + 1) fits.push('button off screen: ' + b[0]); }
  for (const t of s.T) { if (t[1] < -1 || t[2] < -1 || t[3] > w + 1 || t[4] > h + 1) fits.push('text off screen: ' + t[5]); if (s.st === 'play') for (const b of s.R) if (t[1] < b[3] - 2 && t[3] > b[1] + 2 && t[2] < b[4] - 2 && t[4] > b[2] + 2) fits.push(t[0] + ' "' + t[5] + '" touches ' + b[0]); }
  const key = s.st + s.beat; if (!seen.has(key) && pics < 16) { seen.add(key); pics++; await shot(String(pics).padStart(2, '0') + '_' + key); }
  if (s.st === 'talk') { await tap(w * .5, h * .4); await run(8); }
  else if (s.st === 'play') { if (Math.abs(s.look) > .3) { const px = Math.max(-160, Math.min(160, -s.look / .0056)), x0 = w * .72, y0 = h * .45, x1 = Math.max(w * .5, Math.min(w - 5, x0 + px)); await p.touch('touchStart', [[x0, y0, 2]]); await p.touch('touchMove', [[x1, y0, 2]]); await p.touch('touchEnd', []); }
    if (s.d) { const x = w * .2, y = h * .72; await p.touch('touchStart', [[x, y, 1]]); await p.touch('touchMove', [[x + s.d[0] * 50, y + s.d[1] * 50, 1]]); await run(12); await p.touch('touchEnd', []); } else await run(12);
    if (s.k !== null && s.k !== undefined && i % 3 === 0) { await tap(...at(await box('#fire'))); places++; } }
  else if (/more chapters/i.test(s.menu)) { done = true; await shot('99_card'); }
  else if (/on/.test(s.menu.split('|')[0]) && s.R.length) { if (s.st === 'lost') fell++; const b = s.R.find((r) => /again|on|next|begin|keep/i.test(r[0])) || s.R[0]; await tap((b[1] + b[3]) / 2, (b[2] + b[4]) / 2); await run(5); }
  else { await run(15); if (s.st === 'letter' || i % 6 === 5) await tap(w * .5, h * .5); }
  last = s.st + ' beat ' + s.beat + ' ' + s.menu; if (Date.now() - T0 > 260000) break;
}
ok(done, 'chapter 1 is played to the last card with two thumbs', `${last}; fell ${fell}, ${places} place shots, ${((Date.now() - T0) / 1000) | 0} s`); ok(fell <= 2, 'a clumsy beginner falls at most twice', fell);
ok(!small.size, 'every button is at least 44 px', [...small].join(', ')); const F = [...new Set(fits)]; ok(!F.length, 'text and buttons stay clear and on the screen', F.slice(0, 8).join(' | '));
const E = [...new Set(p.errs)]; ok(!E.length, 'no console errors', E.join('|').slice(0, 400)); console.log(bad ? bad + ' FAILED' : 'first: all passed'); await p.close(); process.exit(bad ? 1 : 0);

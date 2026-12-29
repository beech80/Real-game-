// Shared by the browser tests: real thumbs on the real page. Game state is only READ to decide where to touch (tests that set a scene up say so). Frames are run by hand.
// FONTS=<dir with node_modules/@fontsource/...> loads the two real fonts (the harness blocks Google Fonts, so without it a wider fallback is measured).
import { open } from '../../kit/tests/page.mjs'; import { dirname, join } from 'node:path'; import { existsSync, readFileSync } from 'node:fs'; import { fileURLToPath } from 'node:url';
export const D = join(dirname(fileURLToPath(import.meta.url)), '..');
// what does not fit, what is covered, what lies on what: worked out from the letters themselves
const LOOK = `(()=>{const o=[],W=innerWidth,H=innerHeight,q=(s)=>document.querySelector(s);
 const vis=(e)=>{let a=1;for(let p=e;p&&p!==document.documentElement;p=p.parentElement){const s=getComputedStyle(p);if(s.display==='none'||s.visibility==='hidden'||p.id==='load')return false;a*=+s.opacity}return a>.4&&e.getBoundingClientRect().width>0};
 const top=q('.scr.on')||null,say=q('#say.on');
 const live=(e)=>vis(e)&&!(top&&!top.contains(e))&&!(say&&e.closest('#hud'))&&!e.closest('#hud:not(.on)'); // (a head-up display that is fading out takes no taps)

 const name=(e)=>e.id||(e.textContent.trim()||e.tagName).slice(0,20);
 const B=[...document.querySelectorAll('button,input')].filter(live);
 for(const b of B){const r=b.getBoundingClientRect();if(r.width<44||r.height<44)o.push('under 44 px: '+name(b)+' '+(r.width|0)+'x'+(r.height|0));if(r.left<-1||r.right>W+1||r.top<-1||r.bottom>H+1)o.push('off screen: '+name(b));else{const t=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);if(!t||!(t===b||b.contains(t)))o.push('covered: '+name(b)+' by '+(t?t.id||t.tagName:'nothing'))}}
 const T=[],n=document.createTreeWalker(document.body,4);for(let t;t=n.nextNode();){const e=t.parentElement;if(!t.textContent.trim()||/SCRIPT|STYLE/.test(e.tagName)||!live(e))continue;const g=document.createRange();g.selectNodeContents(t);
  for(const r of g.getClientRects()){if(r.width<1)continue;const cut=r.height*.16,k={e,own:e.closest('button,#pos,#say,li,#bark,#shout,h1,#ret')||e,t:t.textContent.trim().slice(0,24),x0:r.left,x1:r.right,y0:r.top+cut,y1:r.bottom-cut};if(e.closest('#ret'))continue;T.push(k);
   if(k.x0<-1||k.x1>W+1||k.y0<-1||k.y1>H+1)o.push('text off screen: '+k.t);
   const b=e.closest('button');if(b){const c=b.getBoundingClientRect();if(k.x0<c.left-1||k.x1>c.right+1)o.push('text cut by its button: '+k.t)}}
  if(e.scrollWidth>e.clientWidth+3&&e.clientWidth)o.push('text too wide: '+name(e))}
 const cross=(a,b)=>Math.min(a.x1,b.x1)-Math.max(a.x0,b.x0)>3&&Math.min(a.y1,b.y1)-Math.max(a.y0,b.y0)>3;
 T.forEach((a,i)=>{for(const b of T.slice(i+1))if(a.own!==b.own&&cross(a,b))o.push('text on text: '+a.t+' / '+b.t);
  for(const s of ['#pow','#pause','#map','#slots span.on','#skip']){for(const el of document.querySelectorAll(s)){if(!live(el)||el.contains(a.e))continue;const r=el.getBoundingClientRect();if(cross(a,{x0:r.left,x1:r.right,y0:r.top,y1:r.bottom}))o.push('text on '+s+': '+a.t)}}});
 return[...new Set(o)]})()`;
// the kit's own build knows nothing of the later races: put their files next to it when they are missing
if (!existsSync(join(D, 'dist/models_2.json'))) await (await import('../tools/pack.mjs')).pack(true);
export async function drive(shape, tag) {
  const land = shape === 'land', [w, h] = land ? [844, 390] : [390, 844], p = await open(D, { w, h }), ev = (s) => p.pg.evaluate(s); let bad = 0; const T0 = Date.now(), found = new Set();
  const fonts = async () => { if (!process.env.FONTS) return; const f = (fam, pkg, n) => `@font-face{font-family:"${fam}";font-weight:${n};src:url(data:font/woff2;base64,${readFileSync(join(process.env.FONTS, 'node_modules/@fontsource', pkg, `files/${pkg}-latin-${n}-normal.woff2`)).toString('base64')})}`; await p.pg.addStyleTag({ content: [600, 800, 900].map((n) => f('Big Shoulders Display', 'big-shoulders-display', n)).join('') + [500, 600, 700].map((n) => f('Barlow Semi Condensed', 'barlow-semi-condensed', n)).join('') }); await ev('Promise.all([...document.fonts].map(f=>f.load())).then(()=>__h.fitTitle())'); };
  await fonts();
  const ok = (c, n, x = '') => { console.log((c ? 'ok   ' : 'FAIL ') + n, x); if (!c) bad++; }, note = (s) => found.add(s);
  const wait = (ms) => p.pg.waitForTimeout(ms), state = () => ev('__h.state'), run = (n) => ev(`(__h.run(${n}),0)`);
  const snap = async (n) => { await ev('__h.snap()'); await wait(120); await p.shot(join(D, `tests/out/${tag}_${land ? 'land' : 'portrait'}_${n}.png`)); };
  const look = async (where) => (await ev(LOOK)).forEach((s) => note(where + ': ' + s));
  // the steering thumb (1) may stay down while another (2) taps
  let held = null; const ax = land ? 150 : 120, ay = land ? 280 : 700;
  const release = async () => { if (held) { held = null; await p.touch('touchEnd', []); } };
  const steer = async (v) => { if (!held) { await p.touch('touchStart', [[ax, ay, 1]]); held = [ax, ay, 1]; } held = [ax + Math.max(-1, Math.min(1, v)) * 62, ay, 1]; await p.touch('touchMove', [held]); };
  const tap = async (x, y) => { if (held) { await p.touch('touchStart', [held, [x, y, 2]]); await run(1); await p.touch('touchEnd', [[x, y, 2]]); } else { await p.touch('touchStart', [[x, y, 2]]); await run(1); await p.touch('touchEnd', []); } await run(1); };
  const mid = (sel) => ev(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});if(!e)return null;const r=e.getBoundingClientRect();return r.width?[r.x+r.width/2,r.y+r.height/2]:null})()`);
  // menus ignore taps for a moment after they open
  const press = async (sel) => { await wait(420); const c = await mid(sel); if (!c) { note('no button ' + sel); return false; } await tap(...c); await run(3); return true; };
  // lines of talk: a tap finishes the line, the next tap goes on
  const talk = async (name) => { let n = 0; for (let i = 0; i < 60 && await ev(`document.getElementById('say').classList.contains('on')`); i++) { if (name && i < 12) { await p.touch('touchStart', [[w / 2, h - 60, 3]]); await p.touch('touchEnd', []); await wait(40); await look(name); if (i === 1) await snap(name); } await tap(w / 2, h - 60); n++; await wait(60); } return n; };
  const until = async (st, max = 80) => { for (let i = 0; i < max; i++) { if (await state() === st) return true; await run(6); } return false; };
  const reload = async () => { await release(); await p.pg.reload(); await p.pg.waitForFunction('window.__h && __h.ready', null, { timeout: 55000 }); await fonts(); await run(3); };
  const done = async (name) => { await release(); for (const f of found) ok(false, f); ok(!found.size, 'buttons are 44 px and uncovered, no text is cut or lies on anything'); const E = [...new Set(p.errs)]; ok(!E.length, 'no page errors', E.join('|').slice(0, 400)); console.log(bad ? bad + ' FAILED' : name + ': all passed', ((Date.now() - T0) / 1000 | 0) + ' s'); await p.close(); process.exit(bad ? 1 : 0); };
  return { p, w, h, land, ev, ok, note, run, wait, state, snap, look, steer, release, tap, mid, press, talk, until, reload, done };
}

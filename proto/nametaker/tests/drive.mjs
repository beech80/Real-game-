// Shared by the browser tests: real thumbs on the real page. Game state is only READ to decide where to touch (tests that set a scene up say so). Frames are run by hand.
import { open } from '../../kit/tests/page.mjs'; import { dirname, join } from 'node:path'; import { fileURLToPath } from 'node:url';
import { DIST } from '../src/all.js'; import { BEATS, WAY } from '../src/district.js'; import { pack } from '../tools/places.mjs'; import { spawn } from 'node:child_process';
// a long test is played in parts, each its own browser and under two minutes: with no part named, all are run one after the other
export async function parts(file, list) { const [shape = 'portrait', one] = process.argv.slice(2); if (one) return one; let bad = 0; for (const q of list) { const c = await new Promise((ok) => spawn('node', [file, shape, q], { stdio: 'inherit' }).on('close', ok)); if (c) { bad++; console.log('FAILED part ' + q); if (/smoke/.test(file)) break; } } process.exit(bad ? 1 : 0); }
export const D = join(dirname(fileURLToPath(import.meta.url)), '..');
// everything on the screen, read in one go: what does not fit, and the word signs (worked out here from the camera, not taken from the game)
const LOOK = `(()=>{const h=__h,S=h.S,o=[],W=innerWidth,H=innerHeight;
 const vis=(e)=>{for(let q=e;q&&q!==document.body;q=q.parentElement){const s=getComputedStyle(q);if(s.display==='none'||s.visibility==='hidden')return false;if(q.id==='hud'&&!q.classList.contains('on'))return false;if(/^(hint|cap|talk|act)$/.test(q.id)&&!q.classList.contains('on'))return false;if(q.id==='menu'&&!q.classList.contains('on'))return false;if(q.id==='banner'||q.id==='load')return false;}return e.getBoundingClientRect().width>0};
 const name=(e)=>e.id||(e.textContent||e.tagName).slice(0,20);
 const menu=document.getElementById('menu').classList.contains('on'),talk=document.getElementById('talk').classList.contains('on');
 const B=[...document.querySelectorAll('button')].filter((e)=>vis(e)&&!((menu||talk)&&e.closest('#hud'))),T=[...document.querySelectorAll('#hint,#cap,#hp,#talk,#mT,#menu p')].filter((e)=>vis(e)&&e.textContent.length+(e.id==='hp')>0);
 for(const e of [...B,...T]){const r=e.getBoundingClientRect(),inList=e.closest('#mB');if(r.left<-1||r.right>W+1||(!inList&&(r.top<-1||r.bottom>H+1)))o.push('off screen: '+name(e));if(e.scrollWidth>e.clientWidth+3&&e.id!=='pause')o.push('text too wide: '+name(e));if(e.tagName==='BUTTON'&&(r.width<44||r.height<44))o.push('button under 44 px: '+name(e));}
 for(const t of T)for(const b of B){if(t.contains(b)||b.closest('#menu')&&t.closest('#menu'))continue;const a=t.getBoundingClientRect(),c=b.getBoundingClientRect();if(Math.min(a.right,c.right)-Math.max(a.left,c.left)>2&&Math.min(a.bottom,c.bottom)-Math.max(a.top,c.top)>2)o.push('text '+(t.id||t.tagName)+' on button '+name(b));}
 // word signs
 const L=[],hudOn=document.getElementById('hud').classList.contains('on')&&h.state==='play';
 if(hudOn&&S){const C=h.G.cam,M=(m,v)=>[0,1,2,3].map((i)=>m[i]*v[0]+m[4+i]*v[1]+m[8+i]*v[2]+m[12+i]*v[3]),at=(p)=>{const v=M(C.matrixWorldInverse.elements,[p[0],p[1],p[2],1]);if(v[2]>-.3)return null;const q=M(C.projectionMatrix.elements,v);return{x:(q[0]/q[3]+1)/2*W,y:(1-q[1]/q[3])/2*H,k:H/2*C.projectionMatrix.elements[5]/-v[2]}};
  const sign=(id,p,w,hh,c)=>{const a=at(p);if(!a||a.x<0||a.x>W||a.y<0||a.y>H)return;L.push({id,x0:a.x-w*c*a.k/2,x1:a.x+w*c*a.k/2,y0:a.y-hh*c*a.k,y1:a.y+hh*c*a.k});};
  for(const e of [...S.E,...S.O]){if(e.gone||e.of||!e.words||e.st==='wait'||(e.prop&&(!e.on||Math.hypot(e.x-S.P.x,e.z-S.P.z)>=26))||!e.cap)continue;if(e.boss&&S.t<0)continue;e.words.forEach((q,i)=>{if(h.W3[q.w])sign(e.id+':'+q.w,S.wpos(e,i),h.W3[q.w].w,.7,e.cap)});
   const n=!e.boss&&!e.prop&&h.B['n'+e.n];if(n){const f=e.off||[0,0,0];sign(e.id+':'+e.n,[e.x+f[0],S.top(e)+(e.hop||0)+.3+f[1],e.z+f[2]],n.w,.7,e.cap*.6)}}}
 const hud=hudOn?['#hp','#pause','#hint.on','#cap.on','#hop','#act.on','#bag .wd'].flatMap((s)=>[...document.querySelectorAll(s)]).map((e)=>{const r=e.getBoundingClientRect();return{id:e.id||e.textContent,x0:r.left,x1:r.right,y0:r.top,y1:r.bottom}}):[];
 const hit=[];const cross=(a,b)=>Math.min(a.x1,b.x1)-Math.max(a.x0,b.x0)>6&&Math.min(a.y1,b.y1)-Math.max(a.y0,b.y0)>6;
 L.forEach((a,i)=>{L.slice(i+1).forEach((b)=>{if(a.id.split(':')[0]!==b.id.split(':')[0]&&cross(a,b))hit.push('sign on sign '+a.id.split(':')[1]+' / '+b.id.split(':')[1])});for(const b of hud)if(cross(a,b))hit.push('sign under '+b.id+' '+a.id.split(':')[1])});
 const words={};for(const e of (S?S.E:[]))if(!e.gone&&!e.boss&&e.words.length>3)o.push('more than three words over one enemy');
 return{fit:o,hit,signs:L.length}})()`;
const STATE = `(()=>{const h=__h,S=h.S,P=S.P;return{mode:h.state,beat:S.beat,id:h.BEATS?'':'',P:{x:P.x,z:P.z,sc:P.sc,bag:[...P.bag],slots:P.slots,cap:P.cap},yaw:h.cam.yaw,fight:!!S.fight,E:S.E.filter((e)=>!e.gone&&e.st!=='wait').map((e)=>[e.x,e.z]),
 R:(S.R||[]).filter((q)=>!q.did).map((q)=>[q.x,q.z,q.r]),n:h.N,lead:(S.L.lead&&S.L.lead(S))||null,H:[...(S.H||[]).filter((q)=>!q.did&&q.t>.35).map((q)=>[q.x,q.z,q.r]),...(S.spit||[]).filter((q)=>q.t>.3&&!q.gone).map((q)=>[q.tx,q.tz,q.r])],tg:!!S.tg,boss:!!S.boss,soup:S.vars.soup||'',who:S.vars.who||'',won:!!S.vars.won,say:h.say.active,
 hint:(document.querySelector('#hint.on')||{}).textContent||'',mk:(()=>{const m=document.querySelector('#mk.on');if(!m)return null;const t=new DOMMatrix(getComputedStyle(m).transform);return[t.m41,t.m42]})()}})()`;
export async function drive(shape, tag, n = 1, storage = {}) { await pack(true); const DD = () => DIST[n];
  const land = shape === 'land', [w, h] = land ? [844, 390] : [390, 844], p = await open(D, { w, h }), ev = (s) => p.pg.evaluate(s); let bad = 0; const T0 = Date.now(), found = new Set(), streak = new Map();
  if (Object.keys(storage).length) { await ev(`Object.entries(${JSON.stringify(storage)}).forEach(([k,v])=>localStorage.setItem(k,v))`); await p.pg.reload(); await p.pg.waitForFunction('window.__h && __h.ready', null, { timeout: 55000 }); }
  const ok = (c, n, x = '') => { console.log((c ? 'ok   ' : 'FAIL ') + n, x); if (!c) bad++; }, note = (s) => found.add(s);
  const run = (n) => ev(`__h.spin(${n},1/15)`), wait = (ms) => p.pg.waitForTimeout(ms), state = () => ev(STATE);
  const snap = async (n) => { await ev('__h.snap()'); await wait(120); await p.shot(join(D, `tests/out/${tag}_${land ? 'land' : 'portrait'}_${n}.png`)); };
  // fingers: the walking thumb (1) may stay down while another (2) taps or drags
  let held = null; const ax = land ? 130 : 90, ay = land ? 270 : 640;
  const release = async () => { if (held) { held = null; await p.touch('touchEnd', []); await run(1); } };
  const walk = async (x, y) => { if (!held) { await p.touch('touchStart', [[ax, ay, 1]]); held = [ax, ay, 1]; } held = [ax + x * 52, ay + y * 52, 1]; await p.touch('touchMove', [held]); };
  const tap = async (x, y) => { if (held) { await p.touch('touchStart', [held, [x, y, 2]]); await run(1); await p.touch('touchEnd', [[x, y, 2]]); } else { await p.touch('touchStart', [[x, y, 2]]); await run(1); await p.touch('touchEnd', []); } await run(1); };
  const drag = async (x, y, x2, y2) => { const F = held ? [held] : []; await p.touch('touchStart', [...F, [x, y, 2]]); for (let i = 1; i <= 4; i++) { await p.touch('touchMove', [...F, [x + (x2 - x) * i / 4, y + (y2 - y) * i / 4, 2]]); await run(1); } await p.touch('touchEnd', held ? [[x2, y2, 2]] : []); await run(1); };
  const mid = (sel) => ev(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});if(!e)return null;const r=e.getBoundingClientRect();return r.width?[r.x+r.width/2,r.y+r.height/2]:null})()`);
  const button = (label) => ev(`(()=>{const e=[...document.querySelectorAll('#menu.on button')].find(b=>b.textContent.startsWith(${JSON.stringify(label)}));if(!e)return null;const r=e.getBoundingClientRect();return[r.x+r.width/2,r.y+r.height/2]})()`);
  // menus ignore taps for a moment after they open
  const press = async (label) => { await wait(240); const c = await button(label); if (!c) { note('no button ' + label); return false; } await tap(...c); return true; };
  const best = async () => { await wait(240); const c = await mid('#menu.on .mb.best') || await mid('#menu.on .mb'); if (c) await tap(...c); };
  const bagWord = async (word) => { const c = await ev(`(()=>{const e=[...document.querySelectorAll('#bag .wd')].find(b=>b.textContent===${JSON.stringify(word)});if(!e)return null;const r=e.getBoundingClientRect();return[r.x+r.width/2,r.y+r.height/2]})()`); if (c) await tap(...c); else note('no word button ' + word); };
  // lines of talk are tapped away where the pause button sits: the last tap must not press it
  const talk = async () => { await release(); await tap(w - 32, 32); await run(3); const m = await ev('__h.state'); if (m === 'pause' || m === 'tray') note('a tap that closed a line pressed the button under it (' + m + ')'); };
  // signs may cross for a moment while they slide; three looks in a row is a fault
  const look = async (where) => { const r = await ev(LOOK); r.fit.forEach((s) => note(where + ': ' + s)); const now = new Set(r.hit); for (const k of [...streak.keys()]) if (!now.has(k)) streak.delete(k); for (const k of now) { const n = (streak.get(k) || 0) + 1; streak.set(k, n); if (n === 4) note(where + ': ' + k); } return r; };
  const word = (v) => { const best = v.P.bag.find(Boolean); return best; };
  // the way a player would take: to the next goal, out of red circles, away from whatever is on top of her
  const later = (v) => { const P = v.P, danger = v.H.find((q) => Math.hypot(P.x - q[0], P.z - q[1]) < q[2] + .4), near = v.E.find((e) => Math.hypot(e[0] - P.x, e[1] - P.z) < 3), f = v.E[0], W = DD(); if (danger) return [P.x - danger[0] || .1, P.z - danger[1] || .1]; if (v.lead) return [v.lead[0] - P.x, v.lead[1] - P.z]; if (v.fight && f) { if (!v.tg) { const q = W.way(P, f); return [q[0] - P.x, q[1] - P.z]; } if (near) return [P.x - near[0], P.z - near[1]]; return [0, 0]; } const g = W.BEATS[v.beat]?.goal; if (!g) return [0, 0]; const q = W.way(P, g); return [q[0] - P.x, q[1] - P.z]; };
  // a ring of sound about to pass under her: hop
  const ring = (v) => v.R.some((q) => { const d = Math.hypot(v.P.x - q[0], v.P.z - q[1]) - q[2]; return d > 0 && d < 1.5; });
  const steer = (v) => { let x = 0, z = 0; const P = v.P, danger = v.H.find((q) => Math.hypot(P.x - q[0], P.z - q[1]) < q[2] + .4); const near = v.E.find((e) => Math.hypot(e[0] - P.x, e[1] - P.z) < 3);
    if (n > 1) [x, z] = later(v); else if (danger) { x = P.x - danger[0] || .1; z = P.z - danger[1] || .1; } else if (v.fight) { const f = v.E[0]; if (near) { x = P.x - near[0]; z = P.z - near[1]; } if (f && !v.tg) { x = f[0] - P.x; z = f[1] - P.z; } if (f && f[1] < 3 && P.z > -5) { x = -P.x; z = Math.abs(P.x) > 2 ? 6.5 - P.z : -6; } if (v.boss && P.z < -101) z = 1; }
    else { const g = BEATS[v.beat]?.goal; if (g) { const i = WAY.findIndex((q, i) => i === WAY.length - 1 || q[1] < P.z - 1.2), q = P.z > 4.2 && Math.abs(P.x) > 2.4 && P.z < 6 ? [0, 7] : Math.abs(P.x) > 11 ? [0, P.z > -8 ? -10 : P.z + 2] : WAY[i]; x = q[0] - P.x; z = q[1] - P.z; } }
    const l = Math.hypot(x, z); if (l < .3) return null; x /= l; z /= l; const c = Math.cos(v.yaw), s = Math.sin(v.yaw); return [c * x - s * z, s * x + c * z]; };
  const done = async (name) => { await release(); for (const f of found) ok(false, f); ok(!found.size, 'texts and buttons fit, signs never lie on each other or under the HUD'); const E = [...new Set(p.errs)]; ok(!E.length, 'no console errors', E.join('|').slice(0, 400)); console.log(bad ? bad + ' FAILED' : name + ': all passed', ((Date.now() - T0) / 1000 | 0) + ' s'); await p.close(); process.exit(bad ? 1 : 0); };
  return { p, w, h, land, ax, ay, ev, ok, note, run, wait, state, snap, walk, release, tap, drag, mid, button, press, best, bagWord, talk, look, steer, ring, done, to: (k) => { n = k; streak.clear(); }, storage: () => ev('Object.fromEntries(Object.entries(localStorage))'), secs: () => (Date.now() - T0) / 1000 };
}

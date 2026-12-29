// Shared by the browser tests: real thumbs (CDP touch) on the real page. Game state is only READ to decide where to touch (tests that set a scene up say so). Frames are run by hand.
import { open } from '../../kit/tests/page.mjs'; import { dirname, join } from 'node:path'; import { fileURLToPath } from 'node:url';
export const D = join(dirname(fileURLToPath(import.meta.url)), '..');
// everything on the screen read in one go: what is too small, covered, off the glass, cut or lying on something else
const LOOK = `(()=>{const h=__h,o=[],W=innerWidth,H=innerHeight,$=(i)=>document.getElementById(i);
 const vis=(e)=>{for(let q=e;q&&q!==document.body;q=q.parentElement){const s=getComputedStyle(q);if(s.display==='none'||s.visibility==='hidden'||q.hidden)return false;if(q.classList.contains('menu')&&!q.classList.contains('on'))return false;if((q.id==='hud'||q.id==='talkw'||q.id==='card'||q.id==='say')&&!q.classList.contains('on'))return false;if(q.id==='load')return false}return e.getBoundingClientRect().width>0};
 const name=(e)=>e.id||(e.textContent||e.tagName).trim().slice(0,24);
 const menu=!!document.querySelector('.menu.on'),talk=$('talkw').classList.contains('on');
 const B=[...document.querySelectorAll('button')].filter((e)=>vis(e)&&!((menu||talk)&&e.closest('#hud')));
 const T=[...document.querySelectorAll('#say,#mk b,#bub,#talk,#talk .who,#talk .line,#cn,#ct,#cs,#tt h1,#tt p,.warn,#lt,.mid h1,.mid p,.sheet h2,.o span,.o small,.h span,.h small')].filter((e)=>vis(e)&&e.textContent.trim()&&!((menu||talk)&&e.closest('#hud'))&&!(menu&&e.closest('#talkw,#card')));
 for(const e of [...B,...T]){const r=e.getBoundingClientRect();if(r.left<-1||r.right>W+1||r.top<-1||r.bottom>H+1)o.push('off screen: '+name(e));if(getComputedStyle(e).display!=='inline'&&e.id!=='pz'&&(e.scrollWidth>e.clientWidth+3||e.scrollHeight>e.clientHeight+4&&!e.matches('h1,b')))o.push('text cut: '+name(e));
  if(e.tagName==='BUTTON'){if(r.width<44||r.height<44)o.push('button under 44 px: '+name(e));const x=r.left+r.width/2,y=r.top+r.height/2,t=x>=0&&y>=0&&x<W&&y<H&&document.elementFromPoint(x,y);if(t&&t!==e&&!e.contains(t))o.push('button covered: '+name(e)+' by '+(t.id||t.className||t.tagName))}}
 const cross=(a,b)=>{const p=a.getBoundingClientRect(),q=b.getBoundingClientRect();return Math.min(p.right,q.right)-Math.max(p.left,q.left)>2&&Math.min(p.bottom,q.bottom)-Math.max(p.top,q.top)>2};
 const P=T.filter((e)=>!e.closest('#card'));
 for(const t of P)for(const b of B){if(t.contains(b)||b.contains(t)||t.closest('.menu')!==b.closest('.menu'))continue;if(cross(t,b))o.push('text '+(t.id||t.className||t.tagName)+' on button '+name(b))}
 P.forEach((a,i)=>{for(const b of P.slice(i+1))if(!a.contains(b)&&!b.contains(a)&&a.closest('.menu')===b.closest('.menu')&&cross(a,b))o.push('text on text: '+name(a)+' / '+name(b))});
 // every hole on the board can be reached by a thumb
 if(h.state==='play'&&!menu&&!talk&&!h.V8.turn&&!h.V8.turnTo)for(let r=1;r<=40;r++){const [x,y]=h.jackPx(r),t=document.elementFromPoint(x,y);if(!t||t.id!=='c')o.push('room '+r+' covered by '+(t?t.id||t.tagName:'the edge'))}
 return o})()`;
const STATE = `(()=>{const h=__h,W=h.W,S=h.S,$=(i)=>document.getElementById(i);return{mode:h.state,talk:h.talking||$('talkw').classList.contains('on'),turn:!!h.V8.turnTo,ask:h.ui.ask,mark:h.ui.mark,hour:$('cn').textContent,card:$('card').classList.contains('on'),menu:(document.querySelector('.menu.on')||{}).id||'',pause:$('set').classList.contains('on')&&!$('res').hidden,glow:$('r1').classList.contains('glow'),at:h.save.at,hurt:S?S.G.reduce((a,g)=>a+g.hits,0):0,
 W:W?{x:W.x,it:W.it.x,dir:W.dir,cover:W.cover,bell:!!W.bell,over:W.over,behind:h.Z.bells(W).behind,ahead:h.Z.bells(W).ahead,kind:W.kind||'',loud:W.loud,mine:!!W.mine,st:W.it.st,to:W.it.to}:null}})()`;
export async function drive(shape, tag, storage = {}) {
  const land = shape === 'land', [w, h] = land ? [844, 390] : [390, 844], p = await open(D, { w, h, storage }), ev = (s) => p.pg.evaluate(s); let bad = 0; const T0 = Date.now(), found = new Set();
  const ok = (c, n, x = '') => { console.log((c ? 'ok   ' : 'FAIL ') + n, x); if (!c) bad++; return c; }, note = (s) => found.add(s);
  const run = (n) => ev(`__h.run(${n},1/15)`), wait = (ms) => p.pg.waitForTimeout(ms), state = () => ev(STATE), look = async (where) => { let r = await ev(LOOK); if (r.some((s) => s.startsWith('room '))) { await run(15); r = await ev(LOOK); } /* the camera may still be coming back from behind: give it a second, then it counts */ r.forEach((s) => note(where + ': ' + s)); };
  const peak = { tris: 0, calls: 0 }; const snap = async (n) => { await ev('__h.snap()'); await wait(560); await ev('__h.snap()'); const q = await ev('({...__h.G.stats})'); peak.tris = Math.max(peak.tris, q.tris); peak.calls = Math.max(peak.calls, q.calls); await p.shot(join(D, `tests/out/${tag}_${land ? 'land' : 'portrait'}_${n}.png`)); };
  // fingers: 1 holds the picture to walk, 2 taps
  let held = null; const hold = async (x = w / 2, y = h * .45) => { if (!held) { await wait(345); held = [x, y, 1]; await p.touch('touchStart', [held]); } }, release = async () => { if (held) { held = null; await p.touch('touchEnd', []); } };
  const tap = async (x, y) => { if (held) { await p.touch('touchStart', [held, [x, y, 2]]); await p.touch('touchEnd', [[x, y, 2]]); } else { await p.touch('touchStart', [[x, y, 2]]); await p.touch('touchEnd', []); } };
  const mid = (sel) => ev(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});if(!e)return null;const r=e.getBoundingClientRect();return r.width?[r.x+r.width/2,r.y+r.height/2]:null})()`);
  // a button is pressed only if a thumb could: on the glass and on top. Screens and lines swallow taps for a third of a second.
  const press = async (sel, note_ = true) => { await wait(345); const c = await mid(sel); const free = c && await ev(`(()=>{const e=document.querySelector(${JSON.stringify(sel)}),t=document.elementFromPoint(${c[0]},${c[1]});return !!t&&(t===e||e.contains(t))})()`); if (!free) { if (note_) note('cannot press ' + sel + (c ? ' (covered)' : ' (not there)')); return false; } await tap(...c); return true; };
  const room = async (r) => { await wait(345); if ((await state()).talk) return; await tap(...await ev(`__h.jackPx(${r}).slice(0,2)`)); };
  const talk = async () => { await release(); await wait(345); const c = await mid('#talk'); if (c) await tap(...c); };
  const done = async (name) => { await release(); ok(peak.tris <= 330000 && peak.calls <= 85, 'every pictured scene stays under 330k triangles and 85 draw calls', `${peak.tris} triangles, ${peak.calls} calls`); for (const f of found) ok(false, f); ok(!found.size, 'texts and buttons fit, nothing is covered or lies on anything'); const E = [...new Set(p.errs)]; ok(!E.length, 'no page errors', E.join('|').slice(0, 400)); console.log(bad ? bad + ' FAILED' : name + ': all passed', ((Date.now() - T0) / 1000 | 0) + ' s'); await p.close(); process.exit(bad ? 1 : 0); };
  return { p, w, h, land, ev, ok, note, run, wait, state, look, snap, hold, release, tap, mid, press, room, talk, done, held: () => !!held, secs: () => (Date.now() - T0) / 1000 };
}

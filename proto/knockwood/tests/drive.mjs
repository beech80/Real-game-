// Shared by the browser tests: one real thumb on the real page. Game state is only READ, to decide where to touch. Frames are run by hand.
import { open } from '../../kit/tests/page.mjs'; import { dirname, join } from 'node:path'; import { fileURLToPath } from 'node:url';
export const D = join(dirname(fileURLToPath(import.meta.url)), '..');
export async function drive(shape, tag) {
  const land = shape === 'land', [w, h] = land ? [844, 390] : [390, 844], p = await open(D, { w, h }), ev = (s) => p.pg.evaluate(s); let bad = 0; const T0 = Date.now(), found = new Set();
  const ok = (c, n, x = '') => { console.log((c ? 'ok   ' : 'FAIL ') + n, x); if (!c) bad++; }, note = (s) => found.add(s);
  const run = (n) => ev(`__h.run(${n},1/15)`), shot = async (n) => p.shot(join(D, `tests/out/${tag}_${land ? 'land' : 'portrait'}_${n}.png`)), snap = async (n) => { await ev('__h.snap()'); await p.pg.waitForTimeout(450); await shot(n); };
  const tap = async (x, y) => { await p.touch('touchStart', [[x, y, 1]]); await run(1); await p.touch('touchEnd', []); await run(1); };
  const drag = async (x, y, x2, y2) => { await p.touch('touchStart', [[x, y, 1]]); await p.touch('touchMove', [[x, y - 30, 1]]); for (let i = 1; i <= 5; i++) { await p.touch('touchMove', [[x + (x2 - x) * i / 5, y - 30 + (y2 - y + 30) * i / 5, 1]]); await run(1); } await p.touch('touchEnd', []); await run(2); };
  const mid = (sel) => ev(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});if(!e)return null;const r=e.getBoundingClientRect();return r.width?[r.x+r.width/2,r.y+r.height/2]:null})()`);
  const button = (label) => ev(`(()=>{const e=[...document.querySelectorAll('.mb')].find(b=>b.offsetParent&&b.textContent.startsWith(${JSON.stringify(label)}));if(!e)return null;const r=e.getBoundingClientRect();return[r.x+r.width/2,r.y+r.height/2]})()`);
  const press = async (label) => { const c = await button(label); if (!c) { note('no button ' + label); return false; } await tap(...c); return true; };
  // what is under a point: '' for the world itself, else the id or class of what covers it
  const under = (x, y) => ev(`(()=>{if(${x}<0||${y}<0||${x}>innerWidth||${y}>innerHeight)return 'off screen';const e=document.elementFromPoint(${x},${y});if(!e||e.id==='c')return '';return (e.closest('.mk')?'mk:'+e.closest('.mk').dataset.id:e.closest('#tray')?'tray':e.id||e.className)})()`);
  const state = () => ev(`(()=>{const S=__h.S,g=S.goal();return{mode:__h.mode,day:S.day,ph:S.ph,id:g.id,piece:g.piece||'',at:g.at&&g.at[0],busy:!!(S.busy()||S.P.path.length||S.P.act),hung:!!S.hung,n:S.b.P.length,end:document.getElementById('end').classList.contains('on'),tip:(document.querySelector('#tip.on')||{}).textContent||'',marks:[...document.querySelectorAll('.mk.on')].map(b=>{const r=b.getBoundingClientRect();return{id:b.dataset.id,best:b.classList.contains('best'),x:r.x+r.width/2,y:r.y+r.height/2}})}})()`);
  // words on the screen: inside it, not on top of a button; buttons inside it and big enough for a thumb
  const fits = async (name) => { const r = await ev(`(()=>{const o=[],vis=(e)=>{for(let q=e;q&&q!==document.body;q=q.parentElement){const s=getComputedStyle(q);if(s.display==='none'||s.visibility==='hidden')return false;if(q.id!=='hud'&&q.id!=='card'&&!q.classList.contains('mk')&&+s.opacity===0&&!q.matches('#tip.on,#cap.on'))return false;if((q.id==='tip'||q.id==='cap')&&!q.classList.contains('on'))return false;}return e.getBoundingClientRect().width>0},name=(e)=>e.id||(e.dataset&&e.dataset.id)||(e.textContent||e.tagName).slice(0,18);
      const B=[...document.querySelectorAll('button')].filter(vis),W=[...document.querySelectorAll('#tip,#cap,#card b,#card span,#stock,#logo h1,#logo p,#end h2,#end p')].filter(e=>vis(e)&&!(e.closest('#card')&&+getComputedStyle(document.getElementById('card')).opacity<.2)&&!(e.closest('#hud')&&!e.closest('#hud.on')));
      for(const e of [...B,...W]){const r=e.getBoundingClientRect(),row=e.closest('#trow');if(!row&&(r.left<-1||r.right>innerWidth+1||r.top<-1||r.bottom>innerHeight+1))o.push('off '+name(e));if(row&&e.classList.contains('go')&&(r.left<-1||r.right>innerWidth+1))o.push('wanted piece off screen '+e.dataset.k);if(e.scrollWidth>e.clientWidth+2&&e.id!=='mb')o.push('wide '+name(e));if(e.tagName==='BUTTON'&&(r.width<44||r.height<44))o.push('small '+name(e));}
      for(const t of W)for(const b of B){const a=t.getBoundingClientRect(),c=b.getBoundingClientRect();if(b.closest('#trow')&&(c.left>=innerWidth||c.right<=0))continue;if(t.closest('#card')&&!b.matches('#pause,#undo'))continue;if(Math.min(a.right,c.right)-Math.max(a.left,c.left)>2&&Math.min(a.bottom,c.bottom)-Math.max(a.top,c.top)>2)o.push((t.id||t.tagName)+' over '+name(b));}
      return o})()`); r.forEach((s) => note(name + ': ' + s)); };
  // one move of a player who does what the screen asks. choice 'soup' | 'snare'; useDrag: drag from the tray instead of tap, tap
  const act = async (s, o = {}) => {
    if (s.hung) { await tap(w * .5, h * .5); await run(5); return 'swing'; }
    if (s.busy) { await run(12); return 'busy'; }
    if (s.ph === 'day' && s.piece) { await run(30); s = await state(); if (s.piece === '' || s.busy) return 'wait'; const k = s.id === 'choose' ? o.choice || 'soup' : s.piece; const a = await mid(`.pc[data-k=${k}]`); if (!a) { note('no tray piece ' + k); await run(15); return 'wait'; }
      if (a[0] < 0 || a[0] > w) { note('tray piece off screen ' + k); }
      let hint; const at = () => ev(`(()=>{const c=__h.hint;return c&&c.k===${JSON.stringify(k)}?__h.scr(c.x,c.k==='roof'||c.k==='beam'?2.1:0,c.z):null})()`);
      if (o.drag && s.id !== 'choose') { hint = await at(); if (!hint) { await run(15); return 'nohint'; } const u = await clear(at, under); if (u && !u.startsWith('mk:')) note(`day ${s.day}: the place for the ${k} is under ${u}`); hint = await at(); await drag(a[0], a[1], hint[0], hint[1] + 64); }
      else { await tap(...a); await run(3); hint = await at(); if (!hint) { await run(10); return 'nohint'; } const u = await clear(at, under); if (u) note(`day ${s.day}: the place for the ${k} is under ${u}`); hint = await at(); await tap(hint[0], hint[1]); }
      await run(8); return 'build ' + k; }
    if (s.ph === 'day' && s.id === 'walk') { const g = await ev('__h.scr(__h.S.P.x-1.5,0,__h.S.P.z+1)'); await tap(g[0], g[1]); await run(20); return 'walk'; }
    const M = s.marks, m = s.ph === 'day' ? M.find((q) => q.id === s.at) : (o.easy ? M.find((q) => q.best) : M.find((q) => q.id === 'berries') || M.find((q) => q.id === 'free') || M.find((q) => q.best)) || M[0];
    if (!m) { await run(12); return 'wait'; }
    await run(10); const m2 = (await state()).marks.find((q) => q.id === m.id); if (!m2) return 'wait'; const u = await under(m2.x, m2.y); if (u !== 'mk:' + m.id) { note(`day ${s.day} ${s.ph}: mark ${m.id} is under ${u}`); } await tap(m2.x, m2.y); await run(8); return 'mark ' + m.id; };
  // the camera may be showing her something first: give it a few seconds, then the place asked for must be in the open
  const clear = async (at, under) => { let u = ''; for (let i = 0; i < 8; i++) { const c = await at(); if (!c) return ''; u = await under(c[0], c[1]); if (!u) return ''; await run(15); } return u; };
  const done = async (name) => { for (const f of found) ok(false, f); ok(!found.size, 'words and buttons fit, nothing asked for is hidden'); const E = [...new Set(p.errs)]; ok(!E.length, 'no console errors', E.join('|').slice(0, 400)); console.log(bad ? bad + ' FAILED' : name + ': all passed', ((Date.now() - T0) / 1000 | 0) + ' s'); await p.close(); process.exit(bad ? 1 : 0); };
  return { p, w, h, land, ev, ok, note, run, shot, snap, tap, drag, mid, button, press, under, state, fits, act, done, secs: () => (Date.now() - T0) / 1000 };
}

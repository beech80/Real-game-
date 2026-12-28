// The easy bar: a brand-new player who only does what the screen asks finishes day and night 1; someone idle for 25 seconds is shown what to do.  node tests/easy.mjs [portrait|land]
import { drive } from './drive.mjs'; const T = await drive(process.argv[2] === 'land' ? 'land' : 'portrait', 'easy'), { ev, ok, run, snap, press, state, fits, act, note } = T;
ok(await ev('__h.save.easy') === true, 'Easy is the default'); await run(3); await press('Play'); ok((await state()).mode === 'play', 'one tap starts day 1');
// the next thing to do is on the screen: a short sentence and a glow (the wanted tray piece and its place, or an orange mark)
const shown = () => ev(`(()=>{const t=document.querySelector('#tip.on'),m=document.querySelector('.mk.best.on'),c=__h.hint,g=document.querySelector('.pc.go');return{tip:t?t.textContent:'',glow:!!(m||(g&&c))||__h.S.goal().id==='walk'}})()`);
const idle = async (where) => { await run(25 * 15); const q = await shown(); ok(q.tip && q.tip.length < 45 && q.glow, `idle for 25 seconds ${where}: the next step is offered`, JSON.stringify(q)); await fits('idle ' + where); };
await run(90); await idle('at the start'); await snap('1_idle');
let s, idled = 0, stuck = 0, last = '';
for (let i = 0; i < 250 && T.secs() < 95; i++) { s = await state(); if (s.day === 2) break;
  if (s.ph === 'day' && s.id === 'b_roof' && !(idled & 1)) { idled |= 1; await idle('while building'); await snap('2_roof'); continue; }
  if (s.ph === 'night' && !s.busy && s.marks.length && !(idled & 2)) { idled |= 2; await idle('at night'); await snap('3_night'); continue; }
  if (s.ph === 'night' && !s.busy && s.marks.length && await ev('!!__h.S.torch') && !(idled & 4)) { idled |= 4; const q = await shown(); ok(q.tip && q.glow, 'with a light in her hand the dark house glows', JSON.stringify(q)); await snap('4_torch'); }
  const did = await act(s, { easy: true, drag: true }), now = `${s.ph}${s.id}${s.n}`; if (now === last && did !== 'busy') stuck++; else stuck = 0; last = now; if (stuck > 60) { note(`stuck at ${s.ph} ${s.id}: ${did}`); break; } }
s = await state(); ok(s.day === 2, 'doing only what the screen asks finishes day and night 1', `day ${s.day} ${s.ph} ${s.id}`); ok(await ev('!!__h.save.days[2]'), 'and it is saved'); if (s.day === 2) await snap('5_day2');
await T.done('easy');

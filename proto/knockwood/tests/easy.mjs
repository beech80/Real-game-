// The easy bar: a brand-new player who only does what the screen asks gets through every day and night to the ending (A); someone idle for 25 seconds is shown what to do, by day, while building and at night.
// node tests/easy.mjs [portrait|land] [part]   (no part: all parts, one after the other)
import { drive, partsOf } from './drive.mjs'; const shape = process.argv[2] === 'land' ? 'land' : 'portrait', PARTS = [[1, 1], [2, 3], [4, 5], [6, 7], [8, 9], [10, 11]], part = await partsOf('tests/easy.mjs', shape, PARTS.length), [from, to] = PARTS[part - 1], T = await drive(shape, 'easy', part), { ev, ok, run, snap, press, state, fits, act, note, p } = T;
ok(await ev('__h.save.easy') === true, 'Easy is the default'); await run(3); await press(part === 1 ? 'Play' : 'Continue, day ' + from); const s0 = await state(); ok(s0.mode === 'play' && s0.day === from, 'one tap starts day ' + from);
// the next thing to do is on the screen: a short sentence and a glow (the wanted tray piece and its place, or an orange mark)
const shown = () => ev(`(()=>{const t=document.querySelector('#tip.on'),m=document.querySelector('.mk.best.on'),c=__h.hint,g=document.querySelector('.pc.go');return{tip:t?t.textContent:'',glow:!!(m||(g&&c))||__h.S.goal().id==='walk'}})()`);
const idle = async (where) => { await run(25 * 15); const q = await shown(); ok(q.tip && q.tip.length < 45 && q.glow, `idle for 25 seconds ${where}: the next step is offered`, JSON.stringify(q)); await fits('idle ' + where); };
if (part === 1) { await run(90); await idle('at the start'); await snap('1_idle'); }
let s, idled = 0, stuck = 0, last = ''; const been = new Set();
for (let i = 0; i < 900 && T.secs() < 112; i++) { s = await state(); if (s.end || s.day > to) break;
  if (part === 1) { if (s.ph === 'day' && s.id === 'b_roof' && !(idled & 1)) { idled |= 1; await idle('while building'); await snap('2_roof'); continue; }
    if (s.ph === 'night' && !s.busy && s.marks.length && !(idled & 2)) { idled |= 2; await idle('at night'); await snap('3_night'); continue; }
    if (s.ph === 'night' && !s.busy && s.marks.length && await ev('!!__h.S.torch') && !(idled & 4)) { idled |= 4; const q = await shown(); ok(q.tip && q.glow, 'with a light in her hand the dark house glows', JSON.stringify(q)); await snap('4_torch'); } }
  else { const k = s.day + s.ph; if (!s.busy && !s.shot && !s.hung && (s.ph === 'day' ? s.build || s.best : s.ph === 'night' && (s.build || s.marks.length)) && !been.has(k)) { been.add(k); await idle(`on ${s.ph === 'day' ? 'day' : 'night'} ${s.day}`); await snap(`${part}_idle_${k}`); continue; } }
  const did = await act(s, { easy: true, drag: true }), now = `${s.day}${s.ph}${s.id}${s.n}`; if (now === last && did !== 'busy') stuck++; else stuck = 0; last = now; if (stuck > 60) { note(`stuck at day ${s.day} ${s.ph} ${s.id}: ${did}`); break; } }
s = await state();
if (to < 11) { ok(s.day === to + 1, `doing only what the screen asks finishes day and night ${to}`, `day ${s.day} ${s.ph} ${s.id}`); ok(await ev(`!!__h.save.days[${to + 1}]`), 'and it is saved'); if (s.day === to + 1) await snap(`${part}_day${to + 1}`); await T.handOver(); }
else { ok(s.end, 'doing only what the screen asks reaches the ending', `day ${s.day} ${s.ph} ${s.id}`); ok(await ev('__h.S.fin') === 'A', 'the kind ending', await ev('__h.S.fin')); await p.pg.waitForTimeout(400); await run(45); await snap(`${part}_end`); await fits('end'); }
if (part > 1) for (let d = from; d <= to; d++) for (const h of d === 11 ? ['day'] /* the story ends before that night */ : ['day', 'night']) ok(been.has(d + h), `idle was tried on ${h} ${d}`);
await T.done('easy part ' + part);

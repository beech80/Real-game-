// The easy bar: a new player who only does what the screen asks gets through every hour to both endings, and one who stops is shown what to do. Then every control, by thumb.
//   node tests/easy.mjs [portrait|land]          everything, part after part;   node tests/easy.mjs [portrait|land] <1-4>   one part, under two minutes
import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url'; import { drive } from './drive.mjs';
const shape = process.argv[2] === 'land' ? 'land' : 'portrait', part = +process.argv[3] || 0;
if (!part) { let bad = 0; for (let i = 1; i <= 4; i++) { const r = spawnSync('node', [fileURLToPath(import.meta.url), shape, String(i)], { stdio: 'inherit' }); if (r.status) { bad++; console.log(`FAIL part ${i}`); } } console.log(bad ? bad + ' parts FAILED' : 'easy: all parts passed'); process.exit(bad ? 1 : 0); }
const far = { 2: [5, 7], 3: [7, 10], 4: [10, 12] }[part]; // hours, counted from 0
const T = await drive(shape, part === 1 ? 'easy' : 'easy' + part, far ? { itanswers1: JSON.stringify({ at: far[0], reach: far[0], kind: true }) } : {}), { p, w, h, ev, ok, run, wait, state, look, snap, hold, release, tap, mid, press, room, talk } = T;
if (far) await more(); else {
ok(await ev('__h.save.easy') === true, 'Easy is the default'); await run(3); await press('#go'); ok((await state()).mode === 'play', 'one tap starts');
let v, idled = false, shot = new Set(); const once = async (k) => { if (shot.has(k)) return; shot.add(k); await look(k); await snap(k); };
for (let i = 0; i < 2500 && T.secs() < 400; i++) {
  v = await state(); if (v.at >= 2) break; await run(3);
  if (v.talk) { await talk(); continue; }
  if (v.mode === 'lost') { await press('#again'); continue; }
  if (v.turn) continue;
  if (/Look behind/.test(v.ask)) { await press('#bk'); continue; }
  // stop doing anything in the lesson with the first guest: within 25 seconds a gold mark must say what to do
  if (!idled && v.at === 1 && /Lead it away/.test(v.ask)) { idled = true; await run(10 * 15); const q = await state(); ok(!!q.mark && !!q.mark.t, 'idle: a mark shows the next step', JSON.stringify([q.ask, q.mark])); await once('1_idle'); continue; }
  if (v.mark && i % 5 === 0) { await once(`2_mark${v.at}`); await room(v.mark.r); }
}
v = await state(); ok(v.at >= 2 && idled, 'doing only what the screen asks finishes the first two hours', `at ${v.at}, ${v.mode}, "${v.ask}" ${JSON.stringify(v.mark)}`);
// the corridor, SET UP by starting that hour from the game; every action is a thumb. Walk (hold) unless the words say otherwise or the button glows.
await ev('__h.play(3);0');
let waiting = false, rang = 0, both = 0;
for (let i = 0; i < 2500 && T.secs() < 700; i++) {
  v = await state(); if (v.at >= 4) break; await run(3);
  if (v.talk) { await talk(); continue; }
  if (v.mode === 'play') { if (v.mark && i % 5 === 0) await room(v.mark.r); continue; }
  const W = v.W; if (!W || W.over) { await release(); waiting = false; continue; }
  if (v.glow || /ring|Stand still|Let go/i.test(v.ask)) waiting = true;
  if (/Hold|Now\. Back/.test(v.ask) || (W.it - W.x) * W.dir < -.5) waiting = false;
  if (waiting) { await release(); if (v.glow || /ring/i.test(v.ask)) { await once('3_walk_ask'); if (!W.bell && W.behind && await press('#r1', false)) rang++; } } else await hold();
}
await release(); v = await state(); ok(v.at >= 4 && rang >= 2, 'holding, letting go and the one gold button get down the corridor and back', `at ${v.at}, ${v.mode}, ${rang} bells, W ${JSON.stringify(v.W)}`);

// ---- the controls, one by one
const to = async (i) => { await ev(`__h.play(${i});0`); await run(50); };
await to(0);
ok(await press('#pz') && (await state()).pause, 'Pause opens'); await look('pause'); await snap('4_pause');
const clock = await ev('__h.sc.arrive.length+"|"+__h.ui.ask'); await run(60); ok((await ev('__h.sc.arrive.length+"|"+__h.ui.ask')) === clock, 'and the night stands still');
for (let row = 1; row <= 5; row++) for (const n of [2, 1]) { const sel = `#sl .o:nth-child(${row}) .sg button:nth-child(${n})`; await press(sel); ok(await ev(`document.querySelector('${sel}').className`) === 'on', `setting ${row} takes choice ${n}`); }
await press('#sl .o:nth-child(5) .sg button:nth-child(1)'); await press('#res'); ok((await state()).menu === '' && (await state()).mode === 'play', 'Carry on goes on');
await press('#pz'); await press('#rst'); v = await state(); ok(!v.menu && v.mode === 'play' && v.at === 0, 'Start this hour again');
await press('#pz'); await press('#quit'); ok((await state()).mode === 'title', 'Leave the desk goes to the title');
await press('#tset'); await look('settings'); await snap('5_settings'); ok(await press('#sbk') && (await state()).menu === 'title', 'Settings and back');
await press('#tch'); await look('hours'); await snap('6_hours'); await press('#hl button:nth-child(2)'); ok((await state()).at === 1 && (await state()).mode === 'play', 'an hour can be chosen');
await to(0); await press('#bk'); await run(20); ok((await state()).turn, 'Look behind turns round'); await look('behind'); await press('#bk'); await run(20); ok(!(await state()).turn, 'and back to the board');
// finger on the board: the number is shown big, sliding changes it, a call lets go without ringing
await run(60); const at = (r) => ev(`__h.jackPx(${r}).slice(0,2)`), bub = () => ev("(()=>{const b=document.getElementById('bub');return b.hidden?'':b.querySelector('b').textContent})()"); await wait(345);
let a = await at(22), b = await at(36); await p.touch('touchStart', [[...a, 1]]); await run(2); const one = await bub(); await p.touch('touchMove', [[...b, 1]]); await run(2); const two = await bub(); await look('finger'); await snap('7_finger');
ok(one === '22' && two === '36', 'the bubble shows the hole under the finger', `${one} -> ${two}`);
await ev("window.dispatchEvent(new PointerEvent('pointercancel',{pointerId:__h.ui.finger.id,bubbles:true}))"); await run(2); ok((await bub()) === '' && !(await ev('__h.sc.bell')), 'a call in the middle lets go and rings nothing'); await p.touch('touchEnd', []);
for (const r of [1, 10, 31, 40]) { await wait(345); await p.touch('touchStart', [[...await at(r), 1]]); await run(1); ok((await bub()) === String(r), `the thumb finds corner room ${r}`); await p.touch('touchCancel', []); await run(1); }
// the corridor buttons
await to(3); await ev("__h.setW(__h.Z.walk({}))"); await run(30); await look('corridor'); await snap('8_corridor'); await press('#r2'); ok((await state()).W?.bell, 'the button ahead rings'); ok(await press('#pz') && (await state()).pause, 'Pause works in the corridor'); await press('#res'); ok((await state()).mode === 'walk', 'and goes on');
await T.done('easy part 1');
}

// the later hours: reads the words and the gold marks, holds or lets go when told, and looks at how near it is only with its own eyes
async function more() {
  let scares = 0; await run(3); await press('#go'); ok((await state()).at === far[0], 'the save goes on', `hour ${far[0] + 1}`); let v, talked = 0, rang = 0, answered = 0, idled = 0, lost = 0, looked = 0, ends = 0; const shot = new Set(), once = async (k) => { if (shot.has(k)) return; shot.add(k); await look(k); await snap(k); };
  for (let i = 0; i < 7000 && T.secs() < 300; i++) {
    v = await state(); if (part !== 4 && v.at >= far[1]) break; await run(3); if (i % 3 === 0) scares = Math.max(scares, await ev('__h.sc.shocks'));
    if (v.mode === 'end') { if (++ends === 2) break; await run(3); await press('#other'); continue; }
    if (v.mode === 'choice') { await press(ends ? '#cC' : '#cL'); await run(3); continue; }
    if (v.talk) { await talk(); continue; }
    if (v.mode === 'lost') { lost++; await press('#again'); continue; }
    if (v.mode === 'walk') { const W = v.W; if (/^Hold|Hold, to leave/.test(v.ask) || !W || W.over) { if (W && !W.over || /leave/.test(v.ask)) { await hold(); if (/leave/.test(v.ask)) { await run(24); await release(); } } else await release(); continue; }
      const d = Math.abs(W.it - W.x);
      if (W.mine) { await release(); if (await press('#r2', false)) answered++; continue; }
      if (/Quiet|Let go, and stand/.test(v.ask)) { await release(); continue; }
      if (W.kind === 'old' && d < 2.4) { await release(); continue; } // she comes near
      if (v.glow) { await release(); if (!W.bell && await press('#r1', false)) rang++; continue; }
      if (W.bell && /Stand still/.test(v.ask) || W.cover > .9 && W.bell && (W.it - W.x) * W.dir > -.5 && W.kind !== 'laundry') { await release(); continue; } // it is coming past
      await hold(); continue; }
    await release(); if (/Look behind/.test(v.ask)) { looked++; await press('#bk'); await run(25); continue; } if (v.turn) { if (!v.ask && v.mark) await press('#bk'); continue; }
    if (v.mark && v.mark.t === 'Talk' && !shot.has('talk')) await once('talk');
    if (v.mark && !idled && part === 2 && /true/.test(v.ask)) { idled = 1; await run(15 * 12); const q = await state(); ok(q.mark?.t === 'Talk' && q.mode === 'play', 'idle in the lesson: the mark waits, nothing goes wrong', JSON.stringify(q.mark)); continue; }
    if (v.mark && i % 5 === 0) { if (v.mark.t === 'Talk') talked++; await room(v.mark.r); }
  }
  await release(); v = await state(); const where = `at ${v.at}, ${v.mode}, "${v.ask}" mark ${JSON.stringify(v.mark)} W ${JSON.stringify(v.W)} talked ${talked}, rang ${rang}, answered ${answered}, lost ${lost}, ${T.secs() | 0} s`;
  ok(await ev('__h.save.kind') === true && scares === 0, 'with "less scary" on, no shock is played', `${scares}`);
  if (part === 4) ok(ends === 2, 'doing only what the screen asks reaches both endings', where); else ok(v.at >= far[1], `doing only what the screen asks finishes hours ${far[0] + 1} to ${far[1]}`, where);
  if (part === 2) ok(talked >= 1 && idled, 'and it was taught to hold the line'); if (part === 3) ok(looked >= 1, 'and to look behind for the lamp that lies');
  await T.done('easy part ' + part);
}

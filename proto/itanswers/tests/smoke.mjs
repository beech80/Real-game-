// Thumbs only, from the title to "The night goes on", with a reload half way. A picture of every new scene.  node tests/smoke.mjs [portrait|land]
import { drive } from './drive.mjs'; import { CH } from '../src/story.js';
const T = await drive(process.argv[2] === 'land' ? 'land' : 'portrait', 'smoke'), { p, ev, ok, run, state, look, snap, hold, release, tap, mid, press, room, talk, held } = T;
await run(3); await look('title'); await snap('00_title'); await press('#go'); ok((await state()).mode === 'play', 'one tap on Begin starts');
let v, reloaded = false, lines = 0, lost = 0, i = 0; const seen = new Set();
const once = async (k, n) => { if (seen.has(k)) return; seen.add(k); await look(k); await snap(n || k); };
for (; i < 6000 && T.secs() < 900; i++) {
  v = await state(); if (v.mode === 'end') break;
  await run(3);
  const hr = CH.findIndex((c) => c.t === v.hour) + 1;
  if (i % 4 === 0) await look(`hour ${hr}`);
  if (v.card) await once(`card${hr}`, `${hr}0_card`);
  if (!reloaded && hr === 3 && v.mode === 'play' && !v.talk && !v.card && /Two of them/.test(v.ask)) {
    reloaded = true; await release(); await p.pg.reload(); await p.pg.waitForFunction('window.__h && __h.ready', null, { timeout: 55000 }); await run(3);
    const lbl = await ev("document.getElementById('go').textContent"); await look('title after reload'); await press('#go'); await run(10); const n = await state();
    ok(lbl.includes(CH[2].t) && n.at === 2 && n.hour === CH[2].t && n.mode === 'play', 'a reload half way goes on at the same hour', `"${lbl}" hour ${n.hour}`); continue; }
  if (v.talk) { await once(`talk${hr}`, `${hr}1_talk`); await talk(); lines++; continue; }
  if (v.mode === 'lost') { lost++; await once('lost'); await press('#again'); continue; }
  if (v.mode === 'walk') { const W = v.W; if (!W || W.over) { await release(); continue; }
    const gap = (W.it - W.x) * W.dir, want = gap < -.5 || gap > 2.4 && !W.bell;
    if (want) await hold(); else { await release(); if (!W.bell && gap > -.5 && W.behind && W.cover > .9) await press('#r1', false); }
    if (i % 25 === 0) await once(`walk${W.dir > 0 ? 'out' : 'back'}`, `40_walk${W.dir > 0 ? 'out' : 'back'}`); continue; }
  await release();
  if (v.mode !== 'play') continue;
  if (v.turn) { await once(`behind${hr}`, `${hr}2_behind`); if (/Stay/.test(v.ask)) await press('#bk'); continue; }
  if (/Look behind/.test(v.ask)) { await press('#bk'); continue; }
  if (hr && !v.card && i % 6 === 0) await once(`board${hr}`, `${hr}3_board`);
  if (v.mark && i % 5 === 0) await room(v.mark.r);
}
v = await state(); ok(v.mode === 'end', 'thumbs reach "The night goes on"', `${v.mode}, hour ${v.hour}, "${v.ask}" mark ${JSON.stringify(v.mark)}, ${lines} taps on lines, lost ${lost}, ${i} steps`); ok(reloaded, 'the reload was tried');
if (v.mode === 'end') { await run(3); await look('end'); await snap('99_end'); ok((await ev("document.querySelector('#end h1').textContent")) === 'The night goes on', 'the card is up'); await press('#ehome'); ok((await state()).mode === 'title', 'and leads back to the title'); }
await T.done('smoke');

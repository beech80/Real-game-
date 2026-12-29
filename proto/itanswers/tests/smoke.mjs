// Thumbs only, from the title to both endings, with a reload half way. A picture of every new scene.
//   node tests/smoke.mjs [portrait|land]          the whole night, part after part: every part goes on from the save of the one before
//   node tests/smoke.mjs [portrait|land] <part>   one part (1-7), each under two minutes
import { spawnSync } from 'node:child_process'; import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs'; import { join } from 'node:path'; import { fileURLToPath } from 'node:url';
import { D } from './drive.mjs'; import { CH, END } from '../src/story.js';
const shape = process.argv[2] === 'land' ? 'land' : 'portrait', part = +process.argv[3] || 0, KEEP = join(D, `tests/out/save_${shape}.json`);
const PARTS = [[0, 2], [2, 4], [4, 6], [6, 8], [8, 10], [10, 12], [12, 'listen', 'cut']]; // hours, counted from 0; the last part plays the last hour twice, once to each ending
if (!part) { rmSync(KEEP, { force: true }); let bad = 0; for (let i = 1; i <= PARTS.length; i++) { const r = spawnSync('node', [fileURLToPath(import.meta.url), shape, String(i)], { stdio: 'inherit' }); if (r.status) { bad++; console.log(`FAIL part ${i}`); if (!existsSync(KEEP)) break; } } console.log(bad ? bad + ' parts FAILED' : 'smoke: the whole night passed'); process.exit(bad ? 1 : 0); }
const { drive } = await import('./drive.mjs'), [from, to, second] = PARTS[part - 1], last = !!second, seed = part > 1 ? existsSync(KEEP) ? readFileSync(KEEP, 'utf8') : JSON.stringify({ at: from, reach: from }) : null;
const T = await drive(shape, 'smoke', seed ? { itanswers1: seed } : {}), { p, ev, ok, run, state, look, snap, hold, release, tap, mid, press, room, talk, held } = T;
await run(3); await look('title'); if (part === 1) await snap('00_title'); await press('#go'); ok((await state()).mode !== 'title' && (await state()).at === from, part === 1 ? 'one tap on Begin starts' : `the save goes on at hour ${from + 1}`, JSON.stringify((await state()).at));
let v, reloaded = part !== 2, lines = 0, lost = 0, i = 0, talks = 0, rings = 0, ends = []; const seen = new Set(), pad = (n) => String(n).padStart(2, '0');
const once = async (k, n) => { if (seen.has(k)) return; seen.add(k); await look(k); await snap(n || k); };
for (; i < 6000 && T.secs() < 400; i++) {
  v = await state(); if (!last && v.at >= to) break;
  if (v.mode === 'end') { const k = ends.length ? second : to; ends.push(k); await run(3); await look('end ' + k); await snap(`99_end_${k}`); ok((await ev("document.querySelector('#eh').textContent")) === END[k].h, `thumbs reach the ending "${END[k].h}"`); if (ends.length === 2) break; ok(await press('#other'), 'the other choice is offered'); continue; }
  if (v.mode === 'choice') { await once('choice', '98_choice'); await press(ends.length ? '#cC' : '#cL'); await run(3); continue; }
  await run(3);
  const hr = v.at + 1;
  if (i % 4 === 0) await look(`hour ${hr}`);
  if (v.card) await once(`card${hr}`, `${pad(hr)}_0_card`);
  if (!reloaded && hr === 3 && v.mode === 'play' && !v.talk && !v.card && /Two of them/.test(v.ask)) {
    reloaded = true; await release(); await p.pg.reload(); await p.pg.waitForFunction('window.__h && __h.ready', null, { timeout: 55000 }); await run(3);
    const lbl = await ev("document.getElementById('go').textContent"); await look('title after reload'); await press('#go'); await run(10); const n = await state();
    ok(lbl.includes(CH[2].t) && n.at === 2 && n.mode === 'play', 'a reload half way goes on at the same hour', `"${lbl}" at ${n.at}`); continue; }
  if (v.talk) { await once(`talk${hr}`, `${pad(hr)}_1_talk`); await talk(); lines++; continue; }
  if (v.mode === 'lost') { lost++; await once('lost'); await press('#again'); continue; }
  if (v.mode === 'walk') { const W = v.W; if (/leave quietly/.test(v.ask)) { await release(); await once('sits', `${pad(hr)}_5_seen`); await hold(); await run(24); await release(); continue; } if (!W || W.over) { await release(); continue; }
    const gap = (W.it - W.x) * W.dir, d = Math.abs(gap), shotName = `walk${hr}${W.dir > 0 ? 'out' : 'back'}`; if (i % 12 === 0) await once(shotName, `${pad(hr)}_4_${shotName}`);
    if (W.kind === 'laundry') { if (['dash', 'wait'].includes(W.st) || !W.loud) await release(); else await hold(); if (W.loud && d < 1.6 && W.st !== 'wait' && !W.bell && W.behind) { await release(); if (await press('#r1', false)) rings++; } continue; }
    if (W.kind === 'old') { const toMe = W.to !== null && (W.to - W.it) * (W.x - W.it) > 0; if (d < (toMe ? 2.4 : 1)) { await release(); if (d < .7) await once('passes', `${pad(hr)}_5_seen`); } else await hold(); continue; }
    if (W.mine) { await release(); await once('mine', `${pad(hr)}_5_mine`); if (await press('#r2', false)) rings++; continue; }
    const want = gap < -.5 || gap > (W.kind ? 3.4 : 2.4) && !W.bell; if (want) await hold(); else { await release(); if (!W.bell && gap > -.5 && W.cover > .9) { if (W.behind) { if (await press('#r1', false)) rings++; } else if (W.kind && W.ahead) await press('#r2', false); } } continue; }
  await release();
  if (v.mode !== 'play') continue;
  if (v.turn) { await once(`behind${hr}`, `${pad(hr)}_2_behind`); if (/Stay/.test(v.ask)) await press('#bk'); continue; }
  if (/Look behind/.test(v.ask)) { await press('#bk'); continue; }
  if (hr && !v.card && i % 6 === 0) await once(`board${hr}`, `${pad(hr)}_3_board`);
  if (v.mark && i % 5 === 0) { if (v.mark.t === 'Talk') talks++; await room(v.mark.r); }
}
await release(); v = await state(); const where = `${v.mode}, at ${v.at}, "${v.ask}" mark ${JSON.stringify(v.mark)}, W ${JSON.stringify(v.W)}, ${lines} taps on lines, ${talks} true things, lost ${lost}, ${i} steps, ${T.secs() | 0} s`;
if (last) { ok(ends.length === 2, 'both endings', where); await press('#ehome'); ok((await state()).mode === 'title', 'and leads back to the title'); await press('#tch'); await run(2); await look('hours, all open'); await snap('99_hours'); ok((await ev("[...document.querySelectorAll('#hl button')].filter((b)=>!b.disabled).length")) === CH.length, 'every hour can be played again'); await ev("document.querySelector('#hl button:nth-child(8)').scrollIntoView({block:'center'})"); await press('#hl button:nth-child(8)'); ok((await state()).at === 7, 'and one is'); }
else { ok(v.at >= to, `thumbs finish hours ${from + 1} to ${to}`, where); await ev('__h.title();0'); writeFileSync(KEEP, await ev("localStorage.getItem('itanswers1')")); }
const shocks = await ev('__h.sc.shocks'); ok(shocks === (part === 4 || part === 5 ? 1 : 0), 'two shocks in the whole night: one with the sheet, one with the forty lamps', `${shocks} here`);
if (part === 2) ok(reloaded, 'the reload was tried');
await T.done(`smoke part ${part}`);

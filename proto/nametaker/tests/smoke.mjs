// Thumbs only, from the title to "More districts coming", with a reload in the middle. A picture of every new scene.  node tests/smoke.mjs [portrait|land]
import { drive } from './drive.mjs'; import { BEATS } from '../src/district.js';
const T = await drive(process.argv[2] === 'land' ? 'land' : 'portrait', 'smoke'), { p, ev, ok, note, run, state, snap, walk, release, press, best, bagWord, talk, look, steer, wait } = T;
await run(3); await snap('00_title'); await look('title'); await press('Begin'); ok((await state()).mode === 'play', 'one tap on Begin starts');
let beat = -1, reloaded = false, v, stuck = 0, last = '', talked = false, i = 0;
for (; i < 2500 && T.secs() < 150; i++) { v = await state();
  if (v.mode === 'end') break;
  if (v.beat !== beat && /play|talk/.test(v.mode)) { beat = v.beat; await run(v.mode === 'talk' ? 8 : 20); await look(BEATS[beat].id); await snap(String(beat + 1).padStart(2, '0') + '_' + BEATS[beat].id); v = await state(); if (process.env.TRACE) console.log(BEATS[beat].id, T.secs() | 0, 's'); }
  if (!reloaded && v.beat >= 6 && v.mode === 'play') { reloaded = true; await release(); const before = await ev('({beat:__h.save.run.beat,slots:JSON.stringify(__h.save.run.slots),bag:__h.save.run.bag.join()})'); await p.pg.reload(); await p.pg.waitForFunction('window.__h && __h.ready', null, { timeout: 55000 }); await run(3); await press('Go on'); await run(3); const now = await ev('({mode:__h.state,beat:__h.S.beat,slots:JSON.stringify(__h.S.P.slots),bag:__h.S.P.bag.join()})'); ok(/play|talk/.test(now.mode) && now.beat === before.beat && now.slots === before.slots && now.bag === before.bag, 'the save survives a reload in the middle', JSON.stringify([before, now])); beat = -1; continue; }
  if (v.say) { if (!talked) { talked = true; await run(20); await look('talk'); await snap('talk'); } await talk(); continue; }
  if (v.mode === 'tray') { await release(); if (beat === 1) { await look('tray'); await snap('tray'); } await best(); await run(2); continue; }
  if (v.mode === 'grow') { await release(); await look('grow'); await best(); await run(2); continue; }
  if (v.mode !== 'play') { await run(10); continue; }
  const free = v.P.bag.find((q) => !v.fight && ['gun', 'coat', 'boots'].some((it) => v.P.slots[it].length < v.P.cap[it])); if (free) { await bagWord(free); await run(2); if ((await ev('__h.state')) !== 'tray') note('tapping a pocket word did not open it: ' + await ev(`(()=>{const b=[...document.querySelectorAll('#bag .wd')].find(x=>x.textContent===${JSON.stringify(free)});if(!b)return 'gone';const r=b.getBoundingClientRect(),e=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return __h.state+' under '+(e.id||e.className)+' '+[r.x,r.y,r.width]})()`)); continue; }
  const s = steer(v); if (s) await walk(...s); else await release(); await run(7); if (i % 3 === 0) await look(BEATS[v.beat].id);
}
v = await state(); ok(v.mode === 'end' && v.won, 'thumbs reach "More districts coming"', `${v.mode}, scene ${BEATS[v.beat]?.id} at ${v.P.x.toFixed(1)},${v.P.z.toFixed(1)}`);
if (v.mode === 'end') { await wait(300); await run(3); await look('end'); await snap('99_end'); ok((await ev('document.getElementById("mT").textContent')) === 'More districts coming', 'the card is up'); }
await T.done('smoke');

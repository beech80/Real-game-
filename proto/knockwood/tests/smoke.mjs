// Days and nights 1 to 3 from the title to the last card, real touches only.  node tests/smoke.mjs [portrait|land]   (portrait sets out soup, land sets the snare)
import { drive } from './drive.mjs'; const T = await drive(process.argv[2] === 'land' ? 'land' : 'portrait', 'smoke'), { ev, ok, run, snap, tap, press, state, fits, act, note, land, p } = T, choice = land ? 'snare' : 'soup';
await run(3); await snap('00_title'); await fits('title'); ok(await press('Play'), 'Play is pressed'); ok((await state()).mode === 'play', 'the game starts');
const seen = new Set(); let n = 0, reloaded = false, paused = false, lined = false, dragged = false, hung = false;
const scene = async (name, wait = 0) => { if (seen.has(name)) return; seen.add(name); if (wait) await run(wait); await snap(String(++n).padStart(2, '0') + '_' + name); await fits(name); };
let s, stuck = 0, last = '';
for (let i = 0; i < 700 && T.secs() < 190; i++) { s = await state(); if (s.end) break;
  const key = `day${s.day}${s.ph}`; if (!seen.has(key)) { seen.add(key); if (s.ph === 'day') { await run(2); await scene(`card${s.day}`); } else if (s.ph === 'night') await scene(`night${s.day}`, 20); else if (s.ph === 'dusk') await scene(`dusk${s.day}`, 105); continue; }
  if (s.ph === 'day' && /b_|choose/.test(s.id)) await scene(`build${s.day}${s.id === 'choose' ? '_choose' : ''}`);
  if (s.ph === 'night' && /Light it|Sit down|Cut it|Eat|Feed|Hold out|Ring/.test(await ev("[...document.querySelectorAll('.mk.on span')].map(e=>e.textContent).join()"))) await scene('n' + s.day + '_' + (s.marks[0]?.id || '') , 0);
  if (s.hung) { hung = true; await scene('hung'); }
  if (s.day === 1 && s.n >= 1 && !paused) { paused = true; const b = await T.mid('#pause'); await tap(...b); await scene('pause'); await press('Settings'); await scene('settings'); await press('Back'); const world = '({n:__h.S.b.P.length,to:JSON.stringify(__h.S.P.path.at(-1)||null),act:(__h.S.P.act&&__h.S.P.act.k)||null})', k0 = await ev(world); await press('Go on'); ok((await state()).mode === 'play', 'pause, settings and back'); const k1 = await ev(world); ok(k1.n === k0.n && (k1.to === 'null' || k1.to === k0.to) && (!k1.act || k1.act === k0.act), 'the tap that closes a menu does nothing in the world behind it'); }
  if (s.day === 2 && s.ph === 'day' && s.n >= 1 && s.id !== 'crate' && !reloaded) { reloaded = true; const before = await ev('JSON.stringify(__h.save.days[2].b.P.map(p=>p.k).sort())'); await p.pg.reload(); await p.pg.waitForFunction('window.__h&&__h.ready', null, { timeout: 55000 }); await run(3); await scene('title_again'); await press('Continue'); await run(30); const q = await state(); ok(q.mode === 'play' && q.day === 2 && await ev('JSON.stringify(__h.S.b.P.map(p=>p.k).sort())') === before, 'a reload in the middle keeps the save: Continue starts day 2 with the house', 'day ' + q.day); continue; }
  if (!lined) { const c = await T.mid('#cap.on'); if (c) { lined = true; const u = await T.under(...c), k0 = await ev('__h.S.b.P.length+"/"+__h.mode'); await tap(...c); ok(u === '' && await ev('__h.S.b.P.length+"/"+__h.mode') === k0, 'a tap on a line of talk presses no button', u); } }
  const did = await act(s, { choice, drag: !dragged && s.id === 'b_wall' }); if (did.startsWith('build') && s.id === 'b_wall') dragged = true;
  const now = `${s.day}${s.ph}${s.id}${s.n}`; if (now === last && did !== 'busy') stuck++; else stuck = 0; last = now; if (stuck > 60) { note(`stuck at day ${s.day} ${s.ph} ${s.id}: ${did}`); break; } }
s = await state(); ok(s.end, 'the game reaches "More days coming"', `day ${s.day} ${s.ph} ${s.id}`); if (s.end) { await p.pg.waitForTimeout(600); await run(45); await scene('end'); }
ok(await ev('__h.save.days[4]') === 1, 'the finished game is saved'); if (land) ok(hung, 'the snare catches its setter');
if (s.end) { await press('Title'); ok((await state()).mode === 'title', 'Title goes home'); await press('Choose a day'); await scene('days'); }
await T.done('smoke');

// The easy bar: a new player who only slides one thumb and presses the big button when the game says so finishes the first race.  node tests/easy.mjs [portrait|land]
import { drive } from './drive.mjs';
const T = await drive(process.argv[2] === 'land' ? 'land' : 'portrait', 'easy'), { ev, ok, run, wait, state, snap, look, steer, release, tap, mid, press, talk, until, done } = T;
ok(await ev('__h.save.easy') === 1, 'Easy is the default'); await run(30); await press('#go'); ok(await until('story'), 'one tap starts'); await run(60); await press('#skip'); ok(await until('run'), 'Skip goes to the race');
const READ = `(()=>{const h=__h,m=h.S.me,q=document.querySelector('#hint.on');return{st:h.state,hint:q?q.textContent:'',x:m.x,full:!m.pw&&m.charge>=1,rank:m.rank,d:m.d,slots:Object.values(m.p).filter(Boolean).length}})()`;
const seen = [], shots = {}; let v, powers = 0, got = 0, t = 0;
// sits still for ten seconds first: the game waits and keeps saying what to do
await run(60 * 12); v = await ev(READ); ok(v.hint === 'Slide your thumb to steer', 'a player who does nothing is still told the next thing to do', JSON.stringify(v.hint)); await look('idle'); await snap('1_idle');
for (let i = 0; i < 900; i++) { v = await ev(READ); if (v.st !== 'run') break;
  if (v.hint && !seen.includes(v.hint)) { seen.push(v.hint); await wait(2000); await look('lesson'); await snap('2_lesson' + seen.length); }
  got = Math.max(got, v.slots);
  if (v.full && /Press it/.test(v.hint)) { await tap(...await mid('#pow')); powers++; await run(20); continue; }
  if (v.full && i % 5 === 0) { await tap(...await mid('#pow')); powers++; }
  // the first slide is a big one; after that the thumb just keeps her near the middle of the road
  await steer(i < 6 ? .8 * (i % 2 ? -1 : 1) : -v.x * .16); await run(30); if (i % 40 === 20) await look('racing'); }
await release(); v = await ev(READ); ok(v.st !== 'run', 'she crosses the line', `${v.st} at ${v.d | 0} m`);
ok(seen.length >= 3 && seen.every((s) => s.length < 56), 'the lesson is short sentences, one at a time', JSON.stringify(seen));
ok(got >= 1 && powers >= 1, 'she took a part and used her power', `${got} parts, ${powers} presses`); ok(await ev('__h.save.taught') === 1, 'the lesson is remembered');
ok(await until('res'), 'the results'); const place = await ev('__h.S.place'); ok(place <= 3, 'a beginner finishes in the top three', `place ${place}`);
// every setting by thumb
await press('#next'); if (await state() === 'give') { await press('#gl button:last-child'); await run(20); await talk(); } ok(await until('more'), 'keep or give, then More races coming'); await press('#home'); ok((await state()) === 'title', 'Title'); await press('#set');
for (const [id, val, key, want] of [['easy', 0, 'easy', 0], ['easy', 1, 'easy', 1], ['hand', 1, 'left', 1], ['snds', 0, 'sound', 0], ['snds', 1, 'sound', 1], ['gq', 3, 'q', 3], ['gq', -1, 'q', -1]]) { await press(`#${id} button[data-v="${val}"]`); ok(await ev(`__h.save.${key}`) === want, `setting ${id} = ${val}`); }
await look('settings left'); await press('#sback'); await press('#go'); ok(await until('run'), 'Race again goes straight to the grid'); await run(240); await look('left-handed'); await snap('3_lefty');
await done('easy');

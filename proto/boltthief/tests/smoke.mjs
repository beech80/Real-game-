// Thumbs only, from the title to "More races coming", with reloads. A picture of every scene.  node tests/smoke.mjs [portrait|land]
// The long middle of the race is driven by the page's own helper (__h.run with a driver); everything before and after is real touches.
import { join } from 'node:path'; import { drive, D } from './drive.mjs';
const T = await drive(process.argv[2] === 'land' ? 'land' : 'portrait', 'smoke'), { p, w, h, land, ev, ok, run, wait, state, snap, look, steer, release, tap, mid, press, talk, until, reload, done } = T;
await run(30); await wait(900); await snap('00_title'); await look('title');
await press('#set'); await look('settings'); await snap('01_settings'); await press('#sback'); ok((await state()) === 'title', 'Settings and Back');
await press('#go'); ok(await until('story'), 'one tap on Race starts'); await run(40); ok(await talk('02_story') >= 5, 'the story is tapped through'); ok(await until('run'), 'and the race begins');
await run(100); await look('grid'); await snap('03_grid'); await run(200);
for (let i = 0; i < 6; i++) { await steer(i % 2 ? -.8 : .8); await run(20); } await steer(0);
ok(await ev('__h.S.hold') === false, 'the thumb steers and the lesson moves on'); await look('race'); await snap('04_race');
// pause while the other thumb steers, settings, and on
await press('#pause'); await release(); ok(await ev(`document.getElementById('setm').classList.contains('on')`), 'pause opens'); await look('pause'); await snap('05_pause'); await press('#resume'); ok((await state()) === 'run' && !await ev(`document.getElementById('setm').classList.contains('on')`), 'and Carry on goes on');
await press('#pause'); await press('#quit'); ok((await state()) === 'title', 'Leave the race goes to the title'); await reload(); ok((await state()) === 'title', 'a reload comes back to the title');
await press('#go'); ok(await until('story'), 'Race again from a fresh page'); await talk(); ok(await until('run'), 'the race');
// the same words on every part, the longest ones: put on by the rules' own events (SET UP), read off the screen
await run(240); await wait(1000);
for (const [a, b, c] of [['JET', 'PLOUGH', 'COMET'], ['MAGNET', 'HARPOON', 'ANGLER'], ['MAGNET', 'WINGS', 'THUNDERHEAD'], ['LEGS', 'PLOUGH', 'STAMPEDE']]) { await ev(`__h.at(400,{wear:[${JSON.stringify(a)},${JSON.stringify(b)}]})`); await run(100); await ev(`__h.event({t:'clamp',c:__h.S.me,k:${JSON.stringify(b)},combo:__h.S.me&&${JSON.stringify(c)}})`); await run(2); await wait(420); await look('combo ' + c); if (c === 'THUNDERHEAD') await snap('06_longname'); }
// a real tap on a part picks it
await ev(`__h.at(400,{wear:['JET']})`); await ev(`(()=>{const S=__h.S,q=S.cars[1];q.d=S.me.d+14;q.x=S.me.x+1;q.p.back={k:'WINGS',hp:12,max:12,hot:0,cool:0};S.me.lock=null;S.hold=1})()`); await run(20); await ev('__h.snap()');
const at = await ev(`(()=>{const h=__h,c=h.C.view[1]?.part.WINGS;if(!c)return null;const v=h.G.cam.position.clone().set(...c).project(h.G.cam);return[(v.x+1)/2*innerWidth,(1-v.y)/2*innerHeight]})()`);
if (at) { await tap(...at); ok(await ev('!!__h.S.me.lock'), 'a tap on a part aims at it'); await steer(.2); await ev('__h.S.me.lock=null'); await ev('__h.snap()'); await tap(...at); ok(await ev('!!__h.S.me.lock'), 'also while the other thumb steers'); await release(); } else ok(false, 'a rival part is in view');
// the race to its end (SET UP: started just after the grid, wearing a part)
let n = 0; await ev(`__h.at(100,{wear:['JET']})`); while (await state() === 'run' && n++ < 60) { await ev('(__h.run(600,2),__h.run(0),0)'); if (n === 4) { await look('far'); await snap('07_far'); } }
ok((await state()) === 'done' || (await state()) === 'res', 'the race ends', `${await state()} after ${n}`); await run(40); await look('finish'); await snap('08_finish');
ok(await until('res'), 'the results come up'); await wait(500); await run(60); await look('results'); await snap('09_results');
const place = await ev('__h.S.place'), wear = await ev('__h.S.wear.length'); await press('#next');
ok((await state()) === 'give', '"Give one back?" is asked', `place ${place}, parts ${wear}`);
if ((await state()) === 'give') { await run(60); await look('give'); await snap('10_give'); await press('#gl button'); await run(30); ok(await talk('11_thanks') >= 1, 'the one who got it answers'); }
ok(await until('more'), '"More races coming" is up'); await run(60); await look('more'); await snap('12_more');
const kept = await ev('JSON.stringify([__h.save.races,__h.save.friends,__h.save.taught])'); await reload(); ok(await ev('JSON.stringify([__h.save.races,__h.save.friends,__h.save.taught])') === kept, 'the save survives a reload', kept); await wait(900); ok(await ev(`document.getElementById('go').textContent`) === 'Race again', 'the title offers Race again'); await look('title again');
// every later road: from the title by thumb, its story, its start, each of its short cuts (SET UP: placed on it, wearing the part), its end, and on to the next one
const LAST = await ev('__h.LAST');
for (let n = 2; n <= LAST; n++) {
  await press(n === 2 ? '#on' : '#onward'); for (let i = 0; i < 40 && await state() !== 'story'; i++) { await wait(150); await run(3); } ok(await ev('__h.RACE.n') === n && await state() === 'story', `road ${n} loads and starts with its story`); await run(40); ok(await talk(`2${n}_story`) >= 3, 'its story is tapped through'); ok(await until('run'), 'and it begins'); await run(150); await wait(500); await look(`road ${n}`); await snap(`3${n}a_start`);
  const most = [0, 0], cuts = await ev('__h.cuts.map((r)=>[r.id,r.part])'); ok(cuts.length >= 3, `road ${n} has three or more hidden roads`, cuts.map((c) => c.join(':')).join(' '));
  for (const [i, [id, part]] of cuts.entries()) { await ev(`(()=>{const h=__h,r=h.cuts[${i}];h.at(r.s0-70,{wear:[${JSON.stringify(part)}],teach:0});h.S.cars.forEach((c,j)=>{if(j)c.d+=300});h.S.me.x=(r.side||1)*3.5})()`); await run(20); await wait(300); await look(`before ${id}`); let on = false; for (let k = 0; k < 30 && !(on = await ev('!!__h.S.me.r')); k++) await ev('(__h.run(10,2),0)'); ok(on, `road ${n}: ${part} opens ${id}`); await ev('(__h.run(75,2),0)'); await look(id); await snap(`3${n}b_${id}`); const s = await ev('[__h.G.stats.tris,__h.G.stats.calls]'); s.forEach((v, j) => { most[j] = Math.max(most[j], v); }); let k = 0; while (await ev('!!__h.S.me.r') && k++ < 60) await ev('(__h.run(20,2),0)'); ok(k < 60 && await ev('!__h.S.me.lostT'), `and it comes back to the road`); }
  await ev(`__h.at(40,{wear:['JET','PLOUGH']})`); for (let k = 0; k < 12; k++) { await ev(`(__h.run(170,2),__h.snap())`); const s = await ev('[__h.G.stats.tris,__h.G.stats.calls]'); s.forEach((v, j) => { most[j] = Math.max(most[j], v); }); if (k % 4 === 2) { await wait(100); await p.shot(join(D, `tests/out/smoke_${land ? 'land' : 'portrait'}_3${n}c_${k}.png`)); await look(`road ${n} at ${k}`); } } ok(most[0] < 330000 && most[1] < 85, 'under 330k triangles and 85 calls', most.join(' '));
  let q = 0; while (await state() === 'run' && q++ < 60) await ev('(__h.run(600,2),__h.run(0),0)'); ok(await until('res'), 'its results come up', `place ${await ev('__h.S.place')}`); await wait(500); await run(60); await look(`results ${n}`); await snap(`3${n}d_results`); await press('#next'); if (await state() === 'give') { await run(40); await look(`give ${n}`); await press('#gl .q'); await run(30); await talk(`4${n}_keep`); } ok(await until('more'), 'and All roads is up'); await run(40); await look(`more ${n}`); if (n === LAST) await snap(`3${n}e_more`);
}
await done('smoke');

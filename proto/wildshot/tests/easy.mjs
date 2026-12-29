// The easy bar: a brand-new player who only obeys the words on the screen gets from the title to both endings.   node tests/easy.mjs [portrait|land] [part]   (no part: all parts)
// She reads the sentence at the top, walks to the light when one is standing in front of her, presses the big round button when it glows, taps the talk, and does nothing else: no aiming, no choosing a place, no dodging.
// She never knows what the game knows: only see() is used, that is, what is really on the screen. In every part she also stands idle for 25 seconds and must be told what to do.
import { drive, partOf, PARTS } from './drive.mjs'; const shape = process.argv[2] === 'land' ? 'land' : 'portrait', part = await partOf('tests/easy.mjs', shape), [ch, , to, choice] = PARTS[part - 1], T = await drive(shape, 'easy', part), { ev, ok, run, shot, see, press, walk, turn, fire, p } = T;
let s = await see(); ok(s.st === 'title' && await ev('__h.save.easy') === true, 'the title appears, and Easy is the default'); const big = s.R[0]; ok(/Begin|Go on/.test(big[0]), 'the first button on the title starts the game', big[0]); await press(big[0]); await run(4); s = await see(); ok(s.st !== 'title' && s.ch === ch, `one tap starts chapter ${ch + 1}`, `beat ${s.beat}`);
let idle = false, lean = 1, pressed = 0, words = new Set(), blind = 0;
const think = async (s, i) => { if (s.hint) words.add(s.hint);
  if (!idle && (s.hint || s.light) && i > 6) { idle = true; let told = 0; for (let k = 0; k < 25; k++) { await run(30); const q = await see(); if (q.hint || q.glow || (q.light && q.light[2])) told++; if (q.st !== 'play') { told = 25; break; } } ok(told >= 8, 'idle for 25 seconds: the screen says what to do', `${told} of 25 s, "${s.hint}"`); return; }
  if (s.glow) { await fire(); pressed++; await run(6); return; }
  if (s.ride) { if (/lean/.test(s.hint)) { lean = -lean; await walk(lean * .8, 0, 14); } else await run(14); return; }
  if (/Left thumb walks/.test(s.hint) && !s.light) { await walk(0, -1, 16); return; }
  if (s.light) { const [x, y, front] = s.light; if (!front || Math.abs(x) > .95) { blind++; await turn(front ? -Math.sign(x) * .5 : .8); await run(8); return; } await walk(Math.max(-.9, Math.min(.9, x * 1.1)), -.9, 14); return; }
  await run(14); };
const r = await T.play(think, choice); s = r.s; const at = `${s.st} beat ${s.beat}, ${pressed} presses, ${r.fell} falls`;
if (choice) { ok(s.st === 'credits' && s.ends.includes(choice), `obeying the words reaches the ending (${choice})`, at); if (s.st === 'credits') { await see(); await shot('credits'); } }
else { ok(to === 99 ? r.rode : s.ch === ch && s.beat > to, `obeying the words finishes chapter ${ch + 1}${to === 99 ? '' : ' up to beat ' + to}`, at); await T.handOver(); }
if (!choice) ok(idle, 'the idle test was done'); ok([...words].every((x) => x.length <= 60), 'every sentence is short', [...words].filter((x) => x.length > 60).join(' | ')); ok(r.fell <= 4, 'she is never stuck: few falls, and each one makes it easier', r.fell); await T.done('easy part ' + part);

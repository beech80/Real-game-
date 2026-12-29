// The easy bar: a new player who only does what the screen asks gets through the opening and the first quest, and one who stops is told what to do. Then every control, by thumb.  node tests/easy.mjs [portrait|land] [part]
// Part 1 is district 1 and every control. Parts 2 and up: somebody who arrives in that district and only follows the gold mark and the short lines gets past its new idea.
import { drive, parts } from './drive.mjs'; import { DIST } from '../src/all.js';
const part = +await parts('tests/easy.mjs', Object.keys(DIST)), T = await drive(process.argv[2] === 'land' ? 'land' : 'portrait', 'easy', part), { p, w, h, ev, ok, note, run, state, snap, walk, release, tap, drag, mid, press, best, bagWord, talk, look, wait, ax, ay } = T;
if (part > 1) await arrive(part);
ok(await ev('__h.save.easy') === true, 'Easy is the default'); await run(3); await press('Begin'); ok((await state()).mode === 'play', 'one tap starts');
let v, idled = false, seen = new Set(), threw = false;
for (let i = 0; i < 1200 && T.secs() < 60; i++) { v = await state(); if (v.soup) break;
  if (v.say) { await run(10); await talk(); continue; }
  if (v.mode === 'tray') { await release(); const throwIt = await ev(`[...document.querySelectorAll('#menu.on .mb')].some(b=>b.textContent.startsWith('THROW')&&b.textContent.includes("Pell"))`); if (v.beat === 6 && throwIt) { await look('throw'); await snap('2_throw'); await press('THROW'); await run(30); threw = true; } else await best(); await run(2); continue; }
  if (v.mode === 'grow') { await release(); await look('grow'); await best(); await run(2); continue; }
  if (v.mode !== 'play') { await run(10); continue; }
  if (v.hint) seen.add(v.hint);
  if (!idled && v.beat === 3 && !v.fight) { idled = true; await release(); await run(25 * 15); const q = await state(); ok(q.hint && q.hint.length < 48 && q.mk, 'idle for 25 seconds: a short line and a gold mark show the next step', JSON.stringify([q.hint, q.mk])); await look('idle'); await snap('1_idle'); continue; }
  const tapAsked = /^Tap (\w+)/.exec(v.hint);
  if (tapAsked && v.P.bag.includes(tapAsked[1])) { await bagWord(tapAsked[1]); await run(3); continue; }
  if (/Throw a word at his sign/.test(v.hint) && v.P.bag.length) { const d = Math.hypot(v.P.x + 7.4, v.P.z + 21.6); if (d < 9) { await release(); await bagWord(v.P.bag[0]); await run(3); continue; }
    const s = await ev(`(()=>{const C=__h.cam.yaw,dx=-6-__h.S.P.x,dz=-20-__h.S.P.z,l=Math.hypot(dx,dz),c=Math.cos(C),s=Math.sin(C);return[(c*dx-s*dz)/l,(s*dx+c*dz)/l]})()`); await walk(...s); await run(6); continue; }
  // otherwise: thumb toward the gold mark, and stand still when there is none (the gun aims by itself)
  if (v.mk) { const dx = (v.mk[0] - w / 2) / (w / 2), x = Math.max(-1, Math.min(1, dx)), y = -Math.sqrt(1 - x * x * .8), l = Math.hypot(x, y); await walk(x / l, y / l); } else await release();
  await run(7); if (i % 4 === 0) await look('quest'); }
await release(); v = await state(); ok(v.soup && threw, 'doing only what the screen asks finishes the opening and the first quest (a word thrown at Pell\'s sign)', `scene ${v.beat} at ${v.P.x.toFixed(1)},${v.P.z.toFixed(1)}, "${v.hint}" ${v.mode} mk=${v.mk} bag=${v.P.bag} seen=${[...seen].slice(-4)}`);
for (let i = 0; i < 20 && (v = await state()).mode !== 'play'; i++) { if (v.say) await talk(); else if (v.mode === 'tray') await best(); else await run(10); }

// ---- the controls, one by one. The scene is SET UP by writing to the game; every action is a thumb
const clean = (words = []) => ev(`(()=>{const h=__h,S=h.S,P=S.P;h.play();S.E=[];S.H=[];S.spit=[];S.W=[];S.safe=1;S.picks=0;S.beat=4;S.beatT=0;S.L.beats[4].done=()=>false;P.x=0;P.z=-10;P.fy=undefined;P.y=0;P.roll=P.dodge=0;P.bag=${JSON.stringify(words)};P.slots={gun:[],coat:[],boots:[]};P.cap={gun:1,coat:1,boots:1};S.refit();h.cam.yaw=0;h.cam.cut=true})()`);
const pos = () => ev('[__h.S.P.x,__h.S.P.z,__h.cam.yaw]');
await clean(); await run(5);
for (const [nm, sx, sy, fx, fz] of [['up', 0, -1, 0, -1], ['down', 0, 1, 0, 1], ['left', -1, 0, -1, 0], ['right', 1, 0, 1, 0]]) { await clean(); await run(3); const [x0, z0, yaw] = await pos(); await walk(sx, sy); await run(6); const [x1, z1] = await pos(); await release(); const c = Math.cos(yaw), s = Math.sin(yaw), dx = x1 - x0, dz = z1 - z0, rx = c * dx - s * dz, rz = s * dx + c * dz, l = Math.hypot(dx, dz); ok(l > .8 && (rx * fx + rz * fz) / l > .85, `stick ${nm} walks her ${nm}`, `${rx.toFixed(1)},${rz.toFixed(1)}`); }
await clean(); await run(3); let [, , y0] = await pos(); await drag(w * .6, h * .45, w * .6 + 90, h * .45); let [, , y1] = await pos(); ok(y1 < y0 - .2, 'drag right on the right half turns the view right', (y1 - y0).toFixed(2)); await drag(w * .8, h * .45, w * .8 - 90, h * .45); const [, , y2] = await pos(); ok(y2 > y1 + .2, 'drag left turns it back left', (y2 - y1).toFixed(2));
// walk and look at once
await clean(); await run(3); [, , y0] = await pos(); let z0 = (await pos())[1]; await walk(0, -1); await drag(w * .6, h * .45, w * .6 + 90, h * .45); await run(4); let q = await pos(); ok(q[2] < y0 - .2 && Math.hypot(q[0], q[1] - z0) > .6, 'one thumb walks while the other turns'); await release();
// hop, alone and while walking
const hopped = async () => { await ev('__h.S.P.roll=0,__h.S.P.dodge=0'); await tap(...await mid('#hop')); return ev('__h.S.P.roll>0'); };
await clean(); await run(3); ok(await hopped(), 'the Hop button hops'); await run(20); await clean(); await walk(0, -1); await run(3); ok(await hopped(), 'and hops while the other thumb walks'); await release();
// tapping a word picks it (walking or not)
const label = () => ev(`(()=>{const e=__h.S.E[0],C=__h.G.cam,v=C.position.clone().set(...__h.S.wpos(e,0)).project(C);return[(v.x+1)/2*innerWidth,(1-v.y)/2*innerHeight]})()`);
for (const walking of [false, true]) { await clean(); await ev(`(()=>{const S=__h.S,a=S.spawn('CRAB',['GIANT'],-2.5,-19,{wait:0}),b=S.spawn('CRAB',['FROZEN'],2.5,-19,{wait:0});S.hold=1;a.st=b.st='rest';a.cd=b.cd=99;a.spd=b.spd=0;S.lock=null})()`); await run(20); await ev('__h.S.lock=null'); if (walking) await walk(.01, .01); await tap(...await label()); ok(await ev('__h.S.lock?.q?.w') === 'GIANT', `tapping a word picks it${walking ? ' while walking' : ''}`); await release(); await ev('__h.S.hold=0'); }
// a thumb put down on a word still walks
await clean(); await ev(`(()=>{const S=__h.S,a=S.spawn('CRAB',['GIANT'],-.8,-16);S.hold=1;a.st='rest';a.cd=99})()`); await run(20); let c = await label(); z0 = (await pos())[1]; await p.touch('touchStart', [[c[0], c[1], 1]]); await p.touch('touchMove', [[c[0], c[1] - 52, 1]]); await run(6); const moved = z0 - (await pos())[1]; ok(c[0] < w / 2 && moved > .6, 'a thumb that starts on a word still walks', c[0] < w / 2 && moved > .6 ? '' : `at ${c.map(Math.round)} moved ${moved.toFixed(2)} ${await ev('__h.state+" lock "+!!__h.S.lock+" "+__h.S.P.down+" "+__h.S.P.slow')}`); await p.touch('touchEnd', []); await ev('__h.S.hold=0');
// a word on the gun, the coat and the boots
await clean(['LOUD', 'FROZEN', 'TINY']); await run(3);
for (const [word, item] of [['LOUD', 'gun'], ['FROZEN', 'coat'], ['TINY', 'boots']]) { await bagWord(word); await run(3); if (item === 'gun') { await look('tray'); await snap('3_tray'); } await press(item.toUpperCase()); await run(3); ok((await ev(`__h.S.P.slots.${item}.join()`)) === word && (await ev('__h.state')) === 'play', `${word} goes on the ${item}`); }
// throwing, and a pocket word tapped while the other thumb walks
await clean(['BURNING']); await ev(`(()=>{const S=__h.S,a=S.spawn('CRAB',[],1,-15);S.hold=1;a.st='rest';a.cd=99})()`); await run(20); await walk(0, .01); await bagWord('BURNING'); await run(3); ok((await ev('__h.state')) === 'tray', 'a pocket word opens while the other thumb walks'); await wait(240); const thr = await mid('#menu.on'); await press('THROW'); await run(2); ok(await ev('__h.S.P.bag.length===0&&(__h.S.T.length>0||__h.S.E.some(e=>e.add.BURNING>0)||__h.S.W.length>0)'), 'THROW throws it, with the walking thumb still down'); await release(); await ev('__h.S.hold=0');
// the worst case for word signs: monsters in a knot, seen in line with Pell's painted sign
for (const [where, px, pz, list] of [['in a knot', 0, -10, [[0, -17], [.3, -17.5], [-.3, -18], [.1, -19], [0, -20]]], ["in front of Pell's sign", -7.4, -13, [[-7.4, -18], [-7, -19], [-7.8, -20], [-7.4, -23]]]]) { await clean(['LOUD', 'TINY']); await ev(`(()=>{const S=__h.S;S.P.x=${px};S.P.z=${pz};S.hold=1;__h.cam.cut=true;${JSON.stringify(list)}.forEach(([x,z],i)=>{const e=S.spawn(['CRAB','TEAPOT','CROW'][i%3],[['GIANT'],['TWIN','BURNING'],['BOUNCING']][i%3],x,z);e.st='rest';e.cd=99;e.spd=0})})()`); await run(30); const r = await look(where); await run(1); const r2 = await ev('1') && await look(where); ok(r2.signs >= 6 && !r2.hit.length, `word signs stay apart: monsters ${where}`, `${r2.signs} signs ${r2.hit.slice(0, 3)}`); await snap(where.startsWith('in a') ? '5_knot' : '6_sign'); await ev('__h.S.hold=0'); }
// pause, settings, my words, while walking
await clean(); await walk(0, -1); await tap(...await mid('#pause')); await release(); ok((await ev('__h.state')) === 'pause', 'pause opens while walking'); await look('pause'); await press('Settings'); await look('settings'); await snap('4_settings'); await press('Back'); await press('My words'); await look('words'); await press('Back'); await press('Go on'); ok((await ev('__h.state')) === 'play', 'and Go on goes on');
await T.done('easy');

async function arrive(n) { const D = DIST[n], B = D.BEATS, stop = B.findIndex((b) => b.id === D.easyTo), seen = new Set(); await run(3); await ev(`__h.begin({slots:{gun:['GIANT'],coat:['FROZEN'],boots:['BOUNCING']},cap:{gun:2,coat:1,boots:1},bag:[],lvl:3,taken:${5 + 8 * n},picks:0,little:[],vars:{},max:6,beat:0},${n})`); for (let i = 0; i < 300 && await ev('__h.state') === 'load'; i++) await wait(100); let v, hop = 0;
  for (let i = 0; i < 1500 && T.secs() < 100; i++) { v = await state(); if (v.beat >= stop) break; if (v.say) { await run(10); await talk(); continue; } if (v.mode === 'tray') { await release(); await best(); await run(2); continue; } if (v.mode === 'grow') { await release(); await best(); await run(2); continue; } if (v.mode !== 'play') { await run(10); continue; } if (v.hint && !seen.has(v.hint)) { seen.add(v.hint); ok(v.hint.length < 52, 'a short line: ' + v.hint); await look('hint'); }
    if (v.mk) { const dx = (v.mk[0] - w / 2) / (w / 2), x = Math.max(-1, Math.min(1, dx)), y = -Math.sqrt(1 - x * x * .8), l = Math.hypot(x, y); await walk(x / l, y / l); } else await release();
    if (/Hop/i.test(v.hint) && T.ring(v)) { await tap(...await mid('#hop')); hop++; } await run(6); if (i % 4 === 0) await look('arrive'); }
  await release(); await snap('d' + n); ok(v.beat >= stop, `doing only what the screen asks gets past what is new in ${D.name} (scene ${D.easyTo})`, `scene ${B[v.beat]?.id} at ${v.P.x.toFixed(1)},${v.P.z.toFixed(1)}, "${v.hint}" mk=${v.mk}`); await T.done('easy ' + n); }

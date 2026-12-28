// Simulated players. skill 0: a beginner who walks badly, reacts late and presses the big button when it glows; 1: a careful player; 2: a good one.
import { createSim, CH } from '../src/sim.js'; import { buildGround } from '../src/ground.js';
const G = {}; const ground = (l) => G[l] ||= buildGround(l);
export function play(ch, skill, { seed = 7, easy = true, ease = 0, beat = 0, max = 900, dt = 1 / 30, log = false, noPlace = false } = {}) {
  const o = { ground: ground(CH[ch].land), seed, easy, ease, beat }, S = createSim(ch, o), P = S.P; const cp = beat ? CH[ch].beats[beat].cp : null; if (cp) { P.x = cp[0]; P.z = cp[1]; } let r = seed * 77 + 5; const R = () => (r = r * 16807 % 2147483647) / 2147483647; let wait = 0, mx = 0, mz = 0, think = 0, look = S.inp.yaw, talk = 0, t0 = Date.now(), fired = 0; const lag = [2.4, 1.0, .35][skill], cnt = {};
  while (!S.over && S.t < max) {
    if (S.wait === 'say') { talk += dt; if (talk > 1) { S.wait = null; talk = 0; } }
    const foes = S.E.filter((e) => !e.dead && !e.memo && e.st !== 'wait'), n = foes.sort((a, b) => Math.hypot(a.x - P.x, a.z - P.z) - Math.hypot(b.x - P.x, b.z - P.z))[0]; think -= dt;
    if (think <= 0) { think = [1.1, .6, .25][skill] * (.6 + R() * .8); let tx = 0, tz = 0; if (S.goal && !(S.goal.fire >= 0)) { tx = S.goal.x - P.x; tz = S.goal.z - P.z; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l; } else if (n && !S.ride) { const dx = n.x - P.x, dz = n.z - P.z, d = Math.hypot(dx, dz) || 1, want = skill ? 13 : 9; const f = d > want + 3 ? .8 : d < want - 4 ? -.8 : 0, sd = R() < .5 ? 1 : -1; tx = dx / d * f - dz / d * sd * .7 * (skill ? 1 : .5); tz = dz / d * f + dx / d * sd * .7 * (skill ? 1 : .5); } else if (S.ride) tx = R() * 2 - 1;
      if (skill === 0 && R() < .35 && !(S.goal && !(S.goal.fire >= 0))) { tx = R() * 2 - 1; tz = R() * 2 - 1; } if (skill === 0 && R() < .2) tx = tz = 0;
      const b = S.beams.find((b) => Math.hypot(b.x - P.x, b.z - P.z) < 6); if (b && skill && !S.shade(P.x, P.z)) { const q = S.Z[2]; if (q) { tx = q.x - P.x; tz = q.z - P.z; } else { tx = P.x - b.x; tz = P.z - b.z; } } if (S.stomp && skill && Math.hypot(S.stomp.x - P.x, S.stomp.z - P.z) < 4) { tx = P.x - S.stomp.x + .1; tz = P.z - S.stomp.z; } if (S.bolt?.p && skill) { tx = P.x - S.bolt.x + .1; tz = P.z - S.bolt.z; }
      mx = tx; mz = tz; const f = n || (S.goal && !(S.goal.fire >= 0) ? S.goal : null); if (f && (skill || R() < .75)) look = Math.atan2(-(f.x - P.x), -(f.z - P.z)) + (R() - .5) * [1.0, .4, .1][skill]; }
    const s = noPlace ? null : S.suggest(); if (s) { wait += dt; if (wait > lag && !(skill === 0 && !s.must && R() < .3)) { const k = s.k, a = S.aim(k); if (S.fire(k, a.x, a.z)) { fired++; cnt[k] = (cnt[k] || 0) + 1; } wait = 0; } } else wait = 0;
    if (S.quiet && S.bt > 3) S.up = 1; if (S.choice === 1 && S.bt > 1) S.choice = 2;
    S.step(dt, { mx, mz, yaw: look, look }); if (S.ev.some((e) => e.e === 'beat')) { talk = 0; if (log) console.log('  beat', S.beat, S.t.toFixed(0) + 's hp', P.hp.toFixed(0)); }
    if (Number.isNaN(P.x + P.y + P.z) || S.E.some((e) => Number.isNaN(e.x + e.y))) throw new Error('NaN at beat ' + S.beat); }
  return { over: S.over || 'time', t: S.t, beat: S.beat, hp: P.hp, dusted: S.dusted, spared: S.sparedNow, fired, cnt, S }; }
// plays with retries from the last checkpoint, the way the game does it
export function campaign(ch, skill, o = {}) { let ease = 0, beat = 0, t = 0, fails = 0, dust = 0, sp = 0; for (;;) { const r = play(ch, skill, { ...o, ease, beat, seed: (o.seed || 7) + ease * 13 }); t += r.t; dust += r.dusted; sp += r.spared; if (r.over !== 'lose') return { ...r, t, fails, dusted: dust, spared: sp }; fails++; ease++; let b = r.beat; while (b > 0 && !CH[ch].beats[b].cp) b--; beat = b; if (fails > 12) return { ...r, fails }; } }

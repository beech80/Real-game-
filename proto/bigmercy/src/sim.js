// The rules. No drawing, no DOM: tests/sim.test.mjs plays it with thousands of players.
// A giant is a graph of places. Trust is the only score. Nothing here can kill anybody.
export const cl = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
const D = (easy) => easy ? { shakeGap: 21, shakeLen: 2.0, warn: 3.0, auto: 1, clock: 300, slip: 3, roll: .62, drift: .35, win: .30, auto1: .55 } : { shakeGap: 14, shakeLen: 2.6, warn: 2.1, auto: 0, clock: 210, slip: 6, roll: 1, drift: 1, win: .19, auto1: 0 };
export const MODES = ['easy', 'full'];
export function rng(s) { return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; }
// map = { start, goal, nodes: { id: { kind, ... } }, links: { id: [{ to, len, leap, need }] } }
export function newClimb(ch, map, o = {}) {
  const d = { ...D(o.easy !== false) }; return { ch, map, d, R: rng(o.seed || 7), t: 0, node: map.start, prev: map.start, edge: null, u: 0, trust: o.trust ?? 32, fear: .25, phase: 'calm', pt: 0, next: o.lesson ? 1e9 : d.shakeGap * .8, help: 0, clock: d.clock, delays: 0, soothe: {}, seen: {}, fall: 0, stuck: 0, hold: false, done: false, slips: 0, shakes: 0, comfort: 0, lesson: !!o.lesson, ev: [], roll: null, rolls: 0, drift: 0, clap: 0, visited: { [map.start]: 1 }, far: 0 };
}
export const depth = (map) => { if (map.dist) return map.dist; const q = [map.goal], d = { [map.goal]: 0 }, back = {}; for (const a in map.links) for (const l of map.links[a]) if (!l.gift && map.nodes[l.to].kind !== 'sore') (back[l.to] ||= []).push(a); while (q.length) { const n = q.shift(); for (const a of back[n] || []) if (!(a in d)) { d[a] = d[n] + 1; q.push(a); } } return map.dist = d; };
export const open = (S, l) => l.gift ? S.trust >= l.gift : (l.when ? S.rolls >= l.when : true);
export const visible = (S, id) => S.ch !== 2 || S.seen[id] > 0 || S.map.nodes[id].plain;
export const links = (S) => (S.map.links[S.node] || []).filter((l) => open(S, l) && visible(S, l.to));
// the next thing to do: the kindest short way up
export function best(S) { const d = depth(S.map); let b = null, v = 1e9; for (const l of links(S)) { if (S.map.nodes[l.to].kind === 'sore') continue; const q = (d[l.to] ?? 99) - (l.gift ? 9 : 0); if (q < v) { v = q; b = l; } } return b && S.ch === 2 && v >= (d[S.node] ?? 99) ? null : b; } // never point back down: if she hides the way up, the answer is a warm hand
const say = (S, e, x) => S.ev.push([e, x]), feel = (S, dt, df = 0) => { S.trust = cl(S.trust + dt, 0, 100); S.fear = cl(S.fear + df); };
export const beatGap = (S) => 60 / (34 + 58 * cl(S.fear + (S.phase === 'shake' ? .35 : 0)));
export function go(S, id) { if (S.edge || S.fall > 0 || S.done || S.phase === 'shake') return false; const l = links(S).find((q) => q.to === id); if (!l) return false; S.edge = l; S.u = 0; S.drift = 0; S.stuck = 0; say(S, l.leap ? 'leap' : 'throw', id); return true; }
export function clapHands(S) { if (S.ch !== 2 || S.clap > 0) return false; S.clap = 1.2; feel(S, -1.5, .16); for (const l of S.map.links[S.node] || []) S.seen[l.to] = Math.max(S.seen[l.to] || 0, 7); say(S, 'clap'); return true; }
function slip(S, why) { S.fall = 2.4; S.slips++; S.help = Math.min(3, S.help + 1); feel(S, -S.d.slip * (1 - .25 * S.help), .10); S.edge = null; S.u = 0; say(S, 'slip', why); }
function arrive(S) {
  const l = S.edge, id = l.to, n = S.map.nodes[id]; if (l.leap && Math.abs(S.drift) > 1) { feel(S, -2, .04); say(S, 'caught'); S.help = Math.min(3, S.help + 1); } S.prev = S.node; S.node = id; S.edge = null; S.u = 0; S.stuck = 0; const first = !S.visited[id]; S.visited[id] = 1; say(S, 'land', id);
  if (n.kind === 'sore') { feel(S, -9, .28); say(S, 'sore', id); S.next = Math.min(S.next, 2.2); } else if (first) feel(S, 1.5); if (l.gift) { feel(S, 4, -.2); say(S, 'gift', id); } if (n.say && first) say(S, 'say', n.say); if (n.roll && S.rolls < n.roll && !S.roll) startRoll(S, n.roll); if (id === S.map.goal) { S.done = true; say(S, 'goal'); } }
// chapter 2: he rolls up and the ground turns. a = how far the plate underfoot has turned from the top (radians)
export function startRoll(S, k) { S.roll = { a: 0, w: 0, t: 0, n: 0, need: 7, hop: 0, k }; S.phase = 'calm'; S.pt = 0; S.edge = null; say(S, 'roll', k); }
export const PLATE = 2 * Math.PI / 7; // radians between plates
export function hop(S) { const r = S.roll; if (!r || r.hop > 0 || S.fall > 0 || r.t < 1.2 || r.a < .12) return false; r.hop = .42; say(S, 'hop'); return true; }
function stepRoll(S, dt, inp) {
  const r = S.roll; r.t += dt; const h = S.help * .13, tgt = (.44 + .05 * r.n * (S.d.auto ? .3 : 1)) * S.d.roll * (1 - h); r.w += (tgt - r.w) * Math.min(1, dt * 1.6); if (r.t < 1.2) return; const da = r.w * dt; r.phi = (r.phi || 0) + da; r.a += da;
  if (S.d.auto && r.a > .62 && r.hop <= 0) { const o = Math.max(0, r.a - .82); r.a -= o; r.phi -= o; r.wait = (r.wait || 0) + dt; if (r.wait > 5) { r.wait = 0; hop(S); } } else r.wait = 0; // easy: he slows down and waits for you
  if (r.hop > 0) { r.hop -= dt; if (r.hop <= 0) { r.a -= PLATE; r.n++; say(S, 'plate', r.n); feel(S, .8); if (r.n >= r.need) { S.rolls = r.k; S.roll = null; feel(S, 4, -.15); S.next = S.d.shakeGap; say(S, 'unroll', S.rolls); return; } } }
  if (r.a > 1.12) { r.a -= PLATE; r.n = Math.max(0, r.n); r.off = (r.off || 0) + 1; r.w *= .3; S.slips++; S.help = Math.min(3, S.help + 1); feel(S, -4, .05); say(S, 'under'); } }
export function step(S, dt, inp = {}) {
  if (S.done) return; S.t += dt; S.hold = !!inp.hold; S.clap = Math.max(0, S.clap - dt); if (S.lesson) S.fear = Math.min(S.fear, .4);
  if (!S.lesson) { S.clock -= dt; if (S.clock <= 0) { S.clock = 110; S.delays++; feel(S, -4, .12); say(S, 'deadline', S.delays); } } S.fear += (.12 - S.fear) * dt * .02; for (const k in S.seen) if (S.seen[k] < 90) S.seen[k] = Math.max(0, S.seen[k] - dt);
  if (S.fall > 0) { S.fall -= dt; if (S.fall <= 0) { say(S, 'back'); S.next = Math.max(S.next, 6); S.phase = 'calm'; S.pt = 0; } return; } if (S.roll) return stepRoll(S, dt, inp);
  // shakes: always announced, never while she trusts you completely
  if (S.phase === 'calm') { S.next -= dt * (S.trust > 80 ? .35 : 1) * (.7 + S.fear); if (S.next <= 0 && !(S.edge && S.edge.leap)) { S.phase = 'warn'; S.pt = S.d.warn + S.help * .5; say(S, 'warn'); } } else if (S.phase === 'warn') { S.pt -= dt; if (S.pt <= 0) { S.phase = 'shake'; S.pt = S.d.shakeLen * (S.trust > 70 ? .7 : 1); S.grace = .45 + S.help * .2; S.loose = 0; S.shakes++; say(S, 'shake'); } } else { S.pt -= dt; if (!S.hold && !S.d.auto && !S.lesson) { S.grace -= dt; if (S.grace <= 0) return slip(S, 'shake'); } if (S.pt <= 0) { S.phase = 'calm'; S.next = S.d.shakeGap * (1.25 - .5 * S.fear) * (.85 + .3 * S.R()); if (S.hold) feel(S, 2, -.08); S.help = Math.max(0, S.help - .5); say(S, 'still'); } }
  const n = S.map.nodes[S.node]; if (S.edge) { if (S.phase === 'shake') return; const l = S.edge; let v = l.leap ? (l.v || 13) : 4.6 * (S.hold ? 1.55 : 1.15); S.u += v * dt / l.len; if (l.leap && l.wind) { S.drift += (Math.sin(S.t * 1.1 + l.wind) * 1.7 * S.d.drift * (1 - S.help * .2) - (inp.steer || 0) * -2.6) * dt; if (S.d.auto) S.drift *= 1 - dt * 1.1; S.drift = cl(S.drift, -1.6, 1.6); } if (S.u >= 1) arrive(S); return; }
  S.stuck += dt;
  if (S.hold && S.phase !== 'shake') { const c = S.soothe[S.node] || 0; if (c < 9) { const g = Math.min(9 - c, dt * 4); S.soothe[S.node] = c + g; S.comfort += g; feel(S, g, -dt * .16); if (c < 5 && c + g >= 5) say(S, 'calmed', S.node); } else S.fear = Math.max(.05, S.fear - dt * .05); S.next += dt * .6; if (S.ch === 2) { S.warm = (S.warm || 0) + dt; if (S.warm > 1.3) { let k = 0; for (const l of S.map.links[S.node] || []) if (!(S.seen[l.to] > 90)) { S.seen[l.to] = 99; k = 1; } if (k) say(S, 'show'); } } } else S.warm = 0; }
// ---------------- treatments, one thumb each. All return { p: progress 0..1, done, hurt }
export function newTreat(k, easy = true, seed = 5) { const R = rng(seed * 77 + k); return { k, easy, R, t: 0, p: 0, miss: 0, done: false, ev: [], win: easy ? .30 : .19, ...[{ pull: 0, stage: 0 }, { x: .12, goal: .66, still: 0, stage: 0 }, { stage: 0, ask: 0, side: R() < .5 ? -1 : 1, wait: 1 }, { cut: 0, n: 8, open: [], phase: 0 }, { beat: 0, bpm: 62, last: -9, n: 0, good: 0, power: .08 }][k] }; }
export const breath = (T) => Math.sin(T.t * 2 * Math.PI / (T.easy ? 5.2 : 4.2)); // > 0 breathing out: the gum is loose
export const slack = (T, i) => Math.sin(T.t * 2 * Math.PI / (T.easy ? 3.6 : 2.7) + i * .9); // > 0 slack
const ev = (T, e, x) => T.ev.push([e, x]);
export function stepTreat(T, dt, inp = {}) {
  if (T.done) return; T.t += dt; const H = Math.min(3, T.miss) * .06, k = T.k;
  if (k === 0) { // inp.pull 0..1, how far the thumb has dragged the chain
    const b = breath(T), want = cl(inp.pull || 0); T.pull += (want - T.pull) * Math.min(1, dt * 8); if (T.pull > .3) { if (b > -.05 - H * 2) T.p += dt * .13 * Math.min(T.pull, want) * (T.easy ? 1.25 : 1) * (1 + H * 2); else if (T.pull > .55 && !T.easy) { T.sore = (T.sore || 0) + dt; if (T.sore > .55) { T.sore = 0; T.miss++; T.p = Math.max(0, T.p - .06); ev(T, 'hurt'); } } } else T.sore = 0; const s = Math.floor(T.p * 3); if (s > T.stage) { T.stage = s; ev(T, 'give', s); } }
  else if (k === 1) { // inp.x 0..1 where the clamp sits; the beating slows to nothing on the note
    if (inp.x !== undefined) T.x += (cl(inp.x) - T.x) * Math.min(1, dt * 9); T.off = Math.abs(T.x - T.goal); T.beats = T.off * 22; if (T.off < (T.easy ? .055 : .032) + H * .3) { T.still += dt; T.p = (T.stage + cl(T.still / 1.5)) / 3; if (T.still >= 1.5) { T.stage++; T.still = 0; ev(T, 'note', T.stage); T.goal = [.66, .27, .81][T.stage] ?? .5; T.p = T.stage / 3; } } else { T.still = Math.max(0, T.still - dt); if (T.t > 22 && T.easy) T.goal += (T.x - T.goal) * dt * .25; } }
  else if (k === 2) { T.wait = Math.max(0, T.wait - dt); if (T.step > 0) { T.step -= dt; if (T.step <= 0) { T.step = 0; if (T.right) { T.stage++; T.p = T.stage / 4; ev(T, 'fork', T.stage); } else { T.miss++; ev(T, 'lost'); } T.side = T.R() < .5 ? -1 : 1; T.ask = 0; T.wait = .3; } return; }
    if (inp.call && !T.wait) { T.ask = 1; T.wait = 1.1; ev(T, 'call', T.side); } if (inp.side && !T.step) { T.right = inp.side === T.side; T.step = 1.3; ev(T, 'walk', inp.side); } }
  else if (k === 3) { if (inp.cut !== undefined && !T.open.includes(inp.cut)) { if (slack(T, inp.cut) > (T.easy ? -.35 : 0) - H * 3) { T.open.push(inp.cut); T.p = T.open.length / T.n; ev(T, 'snip', inp.cut); } else { T.miss++; ev(T, 'taut', inp.cut); } } }
  else { const per = 60 / T.bpm; T.ph = (T.t - T.last) / per; if (inp.tap) { const e = Math.abs(((T.t + per / 2) % per) - per / 2) / per; if (e < T.win + H || T.easy && T.n < 3) { T.good++; T.power = cl(T.power + (T.easy ? .062 : .05)); ev(T, 'beat', T.good); } else { T.miss++; T.power = cl(T.power - (T.easy ? 0 : .03)); ev(T, 'off'); } T.n++; T.last = T.t; } T.power = cl(T.power - dt * (T.easy ? .003 : .012)); T.p = T.power; }
  if (T.p >= .999) { T.done = true; T.p = 1; ev(T, 'done'); } }
export const grade = (trust) => trust >= 80 ? 3 : trust >= 50 ? 2 : 1;

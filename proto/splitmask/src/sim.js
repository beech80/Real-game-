// SPLITMASK: every rule of the fight, without a screen. 60 steps a second, seeded, the same inputs always give the same fight.
// Inputs are bits. Positions are metres, speeds metres a second, times are steps. Frame data comes from data/frames.json.
import DATA from '../data/frames.json' with { type: 'json' };
export const L = 1, R = 2, U = 4, D = 8, P = 16, K = 32, M = 64, G = 128, T = 256, BTN = P | K | M | G | T | U;
export const FR = DATA, IDS = ['tarn', 'osk', 'sile', 'wick', 'pell', 'keeper'], MASKS = Object.keys(DATA.masks);
export const ARENAS = { lantern: { half: 6.2, lamps: [-4.1, -1.9, 1.9, 4.1] }, ledge: { half: 5.6 }, bell: { half: 5.2 }, carvery: { half: 5.6 } };
const DT = 1 / 60, GRAV = 21.5, ZONES = ['brow', 'cheek', 'chin', 'crown'], SCALE = [1, 1, .88, .75, .62, .5, .42, .35, .3, .26], clamp = (x, a, b) => x < a ? a : x > b ? b : x, abs = Math.abs;
export const JUGGLE = 6, COMBO_MAX = 11, FREE = new Set(['idle', 'walk', 'crouch', 'guard']);
export const moveOf = (S, i, n = S.f[i].mv) => n === 'mask' ? DATA.masks[S.f[i].mask].move : n === 'throw' ? DATA.common.throw : DATA.fighters[S.f[i].id].moves[n];
export const spec = (S, i) => DATA.fighters[S.f[i].id];

export function create({ ids = ['tarn', 'sile'], masks = [], arena = 'lantern', seed = 1, rounds = 2, time = 75, auto = [0, 0], power = [1, 1], hpK = [1, 1], training = false, meter = [0, 0] } = {}) {
  const S = { t: 0, seed: seed >>> 0 || 1, arena, half: ARENAS[arena].half, need: rounds, time0: time, auto, power, hpK, training, phase: 'intro', pt: 0, round: 1, wins: [0, 0], clock: time * 60, stop: 0, slow: 0, ev: [], shots: [], lamps: [], pick: null, winner: -1, last: -1, f: [0, 1].map((i) => ({ id: ids[i], mask: masks[i] || DATA.fighters[ids[i]].mask, meter: meter[i], in: 0, pin: 0 })) };
  reset(S); return S;
}
const rnd = (S) => { S.seed = (S.seed * 1664525 + 1013904223) >>> 0; return S.seed / 4294967296; };
function reset(S) {
  S.clock = S.time0 * 60; S.stop = 0; S.shots = []; S.pick = null; S.lamps = (ARENAS[S.arena].lamps || []).map(() => 1); S.picks = 0;
  S.f.forEach((f, i) => { const d = spec(S, i); Object.assign(f, { x: i ? 1.35 : -1.35, y: 0, vx: 0, vy: 0, face: i ? -1 : 1, st: 'idle', t: 0, mv: '', hp: Math.round(d.hp * S.hpK[i]), max: Math.round(d.hp * S.hpK[i]), bare: Math.round(d.bare * S.hpK[i]), bmax: Math.round(d.bare * S.hpK[i]), split: 0, stun: 0, jug: 0, combo: 0, cdmg: 0, hitc: 0, con: 0, inv: 0, tinv: 0, arm: 0, buf: null, gT: 99, gGap: 99, tap: 0, tapD: 0, wall: 0, crack: { brow: 0, cheek: 0, chin: 0, crown: 0 }, rx: null, op: '', stale: 0, shot: 0, back: 0, cr: 0, mercy: 0 }); });
}
const say = (S, t, o = {}) => S.ev.push({ t, ...o });
const go = (f, st, o) => { f.st = st; f.t = 0; f.mv = ''; f.con = 0; Object.assign(f, o); };
const fwd = (f) => f.face > 0 ? R : L, bwd = (f) => f.face > 0 ? L : R;

function start(S, i, n) { const f = S.f[i], m = moveOf(S, i, n); if (f.st !== 'atk') { if (f.op === n) f.stale = Math.min(6, f.stale + 1); else { f.stale = Math.max(0, f.stale - 3); f.op = n; } } f.st = 'atk'; f.t = 0; f.mv = n; f.con = 0; f.shot = 0; f.hits = 0; f.arm = 0; f.buf = null; if (!m.air) f.vx = 0; f.hist = (f.hist || 0) + 1; if (m.big) { f.meter = 0; S.stop = Math.max(S.stop, 34); say(S, 'big', { by: i, x: f.x, y: 1.3 }); } else if (m.sp) say(S, 'special', { by: i, x: f.x, n, fx: m.fx }); say(S, 'swing', { by: i, n, hard: m.hard ? 1 : 0, air: m.air ? 1 : 0 }); }
// which move a button means right now
function pickMove(S, i, b, dir) { const f = S.f[i], F = dir & fwd(f), dn = dir & D; if (f.y > 0) return b === P ? 'ap' : b === K ? 'ak' : ''; if (b === P) return dn ? 'cp' : F ? 'fp' : 'p1'; if (b === K) return dn ? 'ck' : F ? 'fk' : 'k1'; if (b === M) return dn && f.meter >= 100 ? 'big' : F && !f.split ? 'mask' : 's1'; return ''; }

function control(S, i) {
  const f = S.f[i], o = S.f[1 - i], d = spec(S, i), now = f.in, press = now & ~f.pin;
  // fresh presses go into the buffer with their direction
  for (const b of [U, P, K, M, G, T]) if (press & b) f.buf = (b === G && f.buf && f.buf.b !== U && f.buf.a < 5) ? (f.buf.b === M ? { b: 'big', dir: now, a: 0 } : f.buf) : { b: b === M && (now & G) ? 'big' : b, dir: now, a: 0 };
  if ((press & P && now & K) || (press & K && now & P)) f.buf = { b: T, dir: now, a: 0 };
  if (press & G && now & fwd(f) && abs(o.x - f.x) < 1.45 && f.y <= 0) f.buf = { b: T, dir: now, a: 0 };
  if (press & G) { f.gGap = f.gT; f.gT = 0; f.gUp = f.gRel; f.gRel = 0; } else if (f.gT < 999) f.gT++; if (!(now & G)) f.gRel = Math.min(99, (f.gRel || 0) + 1);
  if (f.tap > 0) f.tap--; let dash = 0; for (const [b, k] of [[fwd(f), 1], [bwd(f), -1]]) if (press & b) { if (f.tap > 0 && f.tapD === b) dash = k; f.tapD = b; f.tap = 13; }
  const B = f.buf; if (!f.hold && B && ++B.a > 9) f.buf = null;
  const can = FREE.has(f.st);
  if (can) {
    if (f.back > 0) f.back--; f.combo0 = 0; const side = o.x >= f.x ? 1 : -1; if (side !== f.face && f.t > 0) { f.face = side; say(S, 'turn', { by: i }); if (f.buf) f.buf.dir = now; }
    if (B) { if (B.b === T) { start(S, i, 'throw'); return; } if (B.b === 'big') { start(S, i, f.meter >= 100 ? 'big' : 's1'); return; } const n = B.b === U ? '' : pickMove(S, i, B.b, B.dir | (now & (L | R | D))); if (n) { start(S, i, n); return; } }
    if (now & U) { go(f, 'pre', { jx: now & fwd(f) ? 1 : now & bwd(f) ? -1 : 0 }); f.buf = null; return; }
    if (dash && !(now & G)) { go(f, dash > 0 ? 'dash' : 'bdash'); say(S, 'dash', { by: i, back: dash < 0 }); return; }
    const near = abs(o.x - f.x) < 2.1, threat = (o.st === 'atk' && near) || S.shots.some((s) => s.by !== i && abs(s.x - f.x) < 1.6), hb = !!(now & bwd(f)), g = (now & G) || (hb && threat);
    f.cr = now & D ? 1 : 0; const st = g ? 'guard' : f.cr ? 'crouch' : now & (L | R) ? 'walk' : 'idle'; if (st !== f.st) go(f, st); f.vx = 0; if (st === 'walk') f.vx = (now & fwd(f) ? d.walk : -d.back) * f.face * (f.split ? 1.07 : 1);
  } else if (f.st === 'atk') { const m = moveOf(S, i), B2 = f.buf; if (f.mv !== 'throw' && B2 && f.t >= m.s) { const late = m.s + m.a + Math.ceil(m.r * .55); if (f.con && f.t <= late && m.canc) { let n = ''; const c = m.canc; if (B2.b === P && c.P) n = (B2.dir & D && f.mv !== 'cp') ? 'cp' : c.P; else if (B2.b === K && c.K) n = (B2.dir & D) ? 'ck' : c.K; else if (B2.b === P && f.mv[0] === 'p' && B2.dir & D) n = 'cp'; else if ((B2.b === M || B2.b === 'big') && c.M) n = B2.b === 'big' ? (f.meter >= 100 ? 'big' : 's1') : pickMove(S, i, M, B2.dir); if (n && n !== f.mv) start(S, i, n); } else if (!f.con && f.t >= m.s + m.a + 3 && B2.b === P && m.canc?.P && !(B2.dir & D)) start(S, i, m.canc.P); } }
  else if (f.st === 'air' && B && (B.b === P || B.b === K)) start(S, i, pickMove(S, i, B.b, B.dir));
}

function advance(S, i) {
  const f = S.f[i], d = spec(S, i); f.t++; if (f.inv > 0) f.inv--; if (f.tinv > 0) f.tinv--; if (f.mercy > 0) f.mercy--;
  if (f.st === 'pre' && f.t >= 4) { go(f, 'air', { vy: d.jump[0], vx: f.jx * d.jump[1] * f.face * (f.jx < 0 ? .9 : 1), y: .01 }); say(S, 'jump', { by: i }); }
  else if (f.st === 'dash' || f.st === 'bdash') { const q = d[f.st], k = f.t / q[0]; f.vx = (f.st === 'dash' ? 1 : -1) * f.face * q[1] * (k < .2 ? .7 : k < .75 ? 1 : .35); if (f.st === 'bdash' && f.t < 8) f.inv = Math.max(f.inv, 1); if (f.t >= q[0]) go(f, 'idle', { vx: 0 }); else if (f.st === 'dash' && f.t > 7 && f.buf && f.buf.b !== U && f.buf.b !== G) { const b = f.buf; go(f, 'idle', { vx: 0 }); f.buf = b; control2(S, i); } }
  else if (f.st === 'atk') { const m = moveOf(S, i), n = m.s + m.a + m.r; if (!m.air) { f.vx = 0; for (const [a, b, v] of m.step || []) if (f.t >= a && f.t < b) f.vx = v * f.face; } if (m.inv && f.t >= m.inv[0] && f.t < m.inv[1]) f.inv = Math.max(f.inv, 1); if (m.arm) { if (f.t === m.arm[0]) f.arm = m.arm[2]; if (f.t === m.arm[1]) f.arm = 0; }
    if (m.hop) { const k = (f.t - m.hop[0]) / (m.hop[1] - m.hop[0]); f.y = k > 0 && k < 1 ? m.hop[2] * 4 * k * (1 - k) : 0; if (k >= 1 && f.t - m.hop[1] < 1) say(S, 'land', { by: i, x: f.x, hard: 1 }); }
    if (m.proj && f.t === m.s && !f.shot) { f.shot = 1; if (!S.shots.some((s) => s.by === i)) { S.shots.push({ by: i, x: f.x + f.face * .75, y: m.proj.y, vx: m.proj.vx * f.face, t: 0, life: m.proj.life, mv: f.mv, hw: m.proj.w, hh: m.proj.hh, lv: m.proj.lv, fx: m.fx }); say(S, 'shoot', { by: i, x: f.x + f.face * .7, y: m.proj.y, fx: m.fx }); } }
    if (f.t === m.s && m.fx === 'quake') say(S, 'quake', { by: i, x: f.x + f.face * .8 }); if (f.t >= n && !m.air) { f.arm = 0; f.y = 0; go(f, 'idle', { vx: 0 }); } }
  else if (f.st === 'hit' || f.st === 'bstun') { f.vx *= f.st === 'hit' ? .9 : .87; if (f.t >= f.stun) { f.mercy = f.st === 'hit' ? 8 : 0; f.tinv = 7; endCombo(S, i); go(f, 'idle', { vx: 0 }); } }
  else if (f.st === 'parry' || f.st === 'tech' || f.st === 'stag') { f.vx *= .9; if (f.t >= f.stun) { f.tinv = 6; go(f, 'idle', { vx: 0 }); } }
  else if (f.st === 'down') { f.vx *= .82; f.inv = 2; if (f.t >= 26) { endCombo(S, i); go(f, 'rise'); } }
  else if (f.st === 'rise') { f.vx = 0; f.inv = 2; if (f.t >= 24) { f.tinv = 9; f.inv = 0; go(f, 'idle'); } }
  else if (f.st === 'climb') { f.inv = 2; f.vx = 0; if (f.t >= 62) { f.y = 0; f.tinv = 9; f.inv = 16; endCombo(S, i); go(f, 'idle'); } }
  else if (f.st === 'throwing') { const o = S.f[1 - i], c = DATA.common.throw; f.vx = 0; if (f.t < 11 && o.st === 'thrown' && o.buf && (o.buf.b === T || o.buf.b === P || o.buf.b === G)) { o.buf = null; for (const [q, s] of [[f, -1], [o, 1]]) go(q, 'tech', { stun: 20, vx: 3.2 * f.face * s }); say(S, 'tech', { x: (f.x + o.x) / 2, y: 1.3 }); return; }
    if (o.st === 'thrown') { o.face = -f.face; const k = f.t / c.drop; o.x = clamp(f.x + f.face * (.62 + .1 * k) * (k > .55 ? 1 - (k - .55) * 1.2 : 1), -S.half, S.half); o.y = f.t > c.drop - 16 ? Math.max(0, 1.1 * Math.sin(Math.PI * clamp((f.t - c.drop + 16) / 20, 0, 1))) : 0; }
    if (f.t === c.drop && o.st === 'thrown') { const v = scaled(S, 1 - i, c.dmg * (f.split ? 1.25 : 1) * S.power[i]); go(o, 'launch', { vy: 2.4, vx: c.kb * f.face, y: Math.max(.25, o.y), jug: JUGGLE, rx: { zone: 'crown', hard: 1, lv: 'm' } }); o.inv = 2; f.meter = clamp(f.meter + 12, 0, 100); hurt(S, 1 - i, v, 'crown', { by: i, x: o.x, y: .7, hard: 1, fx: '', thrown: 1 }); S.stop = Math.max(S.stop, 10); } if (f.t >= c.len) go(f, 'idle'); }
  if (f.st === 'air' || f.st === 'launch' || (f.st === 'atk' && moveOf(S, i).air)) { f.vy -= GRAV * DT * (f.st === 'launch' ? .92 : 1); f.y += f.vy * DT; if (f.y <= 0) { f.y = 0; f.vy = 0; const hard = f.st === 'launch'; say(S, 'land', { by: i, x: f.x, hard: hard ? 1 : 0 }); if (hard) { go(f, 'down'); say(S, 'slam', { by: i, x: f.x }); } else { const rec = f.st === 'atk' ? 5 : 2; go(f, 'stag', { stun: rec, vx: 0, land: 1 }); } } }
  f.x += f.vx * DT;
}
const control2 = (S, i) => { const p = S.f[i].pin; S.f[i].pin = S.f[i].in; control(S, i); S.f[i].pin = p; };
const endCombo = (S, i) => { const f = S.f[i]; if (f.combo > 1) say(S, 'combo', { by: 1 - i, n: f.combo, dmg: f.cdmg }); f.combo = 0; f.cdmg = 0; f.jug = 0; f.wall = 0; };
const scaled = (S, i, d) => Math.max(1, Math.round(d * SCALE[Math.min(S.f[i].combo, SCALE.length - 1)]));

// boxes, all in world metres: [x0, y0, x1, y1]
export function hurtBoxes(S, i) { const f = S.f[i], d = spec(S, i), w = d.w, h = d.h; if (f.inv > 0 || ['down', 'rise', 'climb', 'thrown', 'throwing'].includes(f.st)) return []; const at = f.st === 'atk', m = at ? moveOf(S, i) : null, low = (f.cr && FREE.has(f.st)) || (f.st === 'bstun' && f.cr) || (m && m.hurtC && f.t < m.s + (f.mv === 'ck' ? 99 : 0)), B = [f.y > 0 || f.st === 'launch' ? [f.x - w * 1.1, f.y + .25, f.x + w * 1.1, f.y + h * .95] : [f.x - w, 0, f.x + w, low ? h * .61 : h * .96]];
  if (m && m.hit && m.hit[2] && !m.sp && f.t >= m.s && f.t < m.s + m.a + m.r * .4) { const q = m.hit; B.push(box(f, [q[0], q[1] + .08, q[2] - .22, q[3] - .08])); } return B; }
const box = (f, q) => f.face > 0 ? [f.x + q[0], f.y + q[1], f.x + q[2], f.y + q[3]] : [f.x - q[2], f.y + q[1], f.x - q[0], f.y + q[3]];
export function hitBox(S, i) { const f = S.f[i]; if (f.st !== 'atk') return null; const m = moveOf(S, i); if (!m.hit || !m.hit[2] || f.t < m.s || f.t >= m.s + m.a || f.hits) return null; if (m.hop) { const b = box(f, m.hit); b[1] -= f.y * .5; return b; } return box(f, m.hit); }
const cut = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];

function blocks(S, i, lv, ax) { const f = S.f[i]; if (!(FREE.has(f.st) || f.st === 'bstun') || f.y > 0) return false; const away = ax >= f.x ? L : R; if (!(f.in & (G | away))) return false; if (S.auto[i]) { f.cr = lv === 'l' ? 1 : lv === 'o' ? 0 : f.cr; return true; } const c = f.in & D; f.cr = c ? 1 : 0; return lv === 'l' ? !!c : lv === 'o' ? !c : true; }
function hurt(S, i, dmg, zone, e) { // damage to the mask, or to the bare face
  const f = S.f[i], A = S.f[e.by]; f.combo++; f.cdmg += dmg; if (!S.training) { f.meter = clamp(f.meter + dmg * .065, 0, 100); } A.meter = clamp(A.meter + (e.big ? 0 : dmg * .085), 0, 100); const z = ZONES.includes(zone) ? zone : zone === 'body' ? 'chin' : 'brow';
  if (!f.split) { f.hp -= dmg; f.crack[z] += dmg; e.zone = z; say(S, 'hit', { ...e, dmg, combo: f.combo, left: f.hp }); if (f.hp <= 0) { f.hp = 0; f.split = 1; f.arm = 0; f.meter = clamp(f.meter + 50, 0, 100); S.stop = Math.max(S.stop, 58); S.cut = 1; say(S, 'split', { who: i, by: e.by, x: f.x, y: f.y + 1.55, fx: e.fx }); f.jug = JUGGLE + 9; if (f.st !== 'launch' && f.st !== 'thrown') go(f, 'launch', { vy: 4.2, vx: 4.4 * (A.x < f.x ? 1 : -1), y: .05, rx: { zone: 'brow', hard: 1, lv: 'm' } }); } }
  else { f.bare -= dmg; say(S, 'hit', { ...e, dmg, combo: f.combo, left: f.bare, face: 1 }); if (f.bare <= 0) { if (S.training) f.bare = f.bmax; else { f.bare = 0; ko(S, e.by); if (f.st !== 'launch') go(f, 'launch', { vy: 4.6, vx: 4.2 * (A.x < f.x ? 1 : -1), y: .05, rx: { zone: 'brow', hard: 1, lv: 'm' } }); } } }
}
function ko(S, by) { if (S.phase !== 'fight') return; S.phase = 'ko'; S.pt = 0; S.last = by; if (by >= 0) S.wins[by]++; else { S.wins[0]++; S.wins[1]++; } S.stop = Math.max(S.stop, 26); say(S, 'ko', { by }); }

function strike(S, a, m, h, at) { // one blow lands on fighter 1-a. at: [x, y] of the contact
  const A = S.f[a], i = 1 - a, f = S.f[i], from = h.shot ? h.x - h.vx : A.x, dir = from <= f.x ? 1 : -1, big = m.big, hs = m.hs || 8, lv = h.lv || m.lv;
  if (f.arm > 0 && !big) { f.arm--; f.combo = 0; S.stop = Math.max(S.stop, 7); const v = Math.round(m.dmg * .5 * S.power[a]); hurt(S, i, v, m.zone, { by: a, x: at[0], y: at[1], hard: 0, fx: m.fx || '', armor: 1 }); f.combo = 0; f.cdmg = 0; return 'armor'; }
  const free = FREE.has(f.st) && f.y <= 0;
  if (free && f.in & G && f.gT < 8 && (f.gUp ?? 99) > 14 && !f.parryCd) { f.meter = clamp(f.meter + 14, 0, 100); go(f, 'parry', { stun: 13, vx: 0 }); f.inv = 8; S.stop = Math.max(S.stop, 13); if (!h.shot) { A.arm = 0; A.y = 0; go(A, 'stag', { stun: 30, vx: -2.6 * A.face, land: 0 }); A.face = A.x <= f.x ? 1 : -1; } say(S, 'parry', { who: i, by: a, x: at[0], y: at[1] }); return 'parry'; }
  if (blocks(S, i, lv, from)) { const chip = m.chip ? Math.min(Math.round(m.dmg * m.chip * S.power[a]), Math.max(0, (f.split ? f.bare : f.hp) - 1)) : 0; if (f.split) f.bare -= chip; else f.hp -= chip; const cr = f.cr; go(f, 'bstun', { stun: m.bst, vx: m.kb * .95 * dir, cr }); f.rx = { zone: m.zone, hard: m.hard ? 1 : 0, lv, open: m.r >= 19 && !h.shot ? 1 : 0 }; f.meter = clamp(f.meter + 3, 0, 100); A.meter = clamp(A.meter + 3, 0, 100); S.stop = Math.max(S.stop, Math.round(hs * .7)); if (!h.shot && abs(f.x) > S.half - .1) A.back = m.kb * .8; say(S, 'block', { who: i, by: a, x: at[0], y: at[1], hard: m.hard ? 1 : 0, lv, fx: m.fx || '' }); return 'block'; }
  const pw = (spec(S, a).pow || 1) * (1 - .07 * Math.max(0, A.stale - 1)), cnt = f.st === "atk" && f.t < moveOf(S, i).s + (moveOf(S, i).a || 0), air = f.y > 0 || f.st === 'launch', v = scaled(S, i, m.dmg * pw * (A.split ? 1.25 : 1) * (cnt ? 1.2 : 1) * S.power[a]); f.arm = 0; S.stop = Math.max(S.stop, hs + (cnt ? 3 : 0)); const rx = { zone: m.zone, hard: m.hard ? 1 : 0, lv, n: (f.rx?.n || 0) + 1, side: m.zone === 'cheek' ? 1 : 0 }, edge = abs(f.x) > S.half - .12;
  if (air) { f.jug += big ? 0 : m.sp || m.hard ? 2 : 1; go(f, 'launch', { vy: clamp((m.lift ? m.lift * .62 : 4.3) - f.combo * .22, 2.2, 7), vx: m.kb * .62 * dir, rx }); }
  else if (m.kd || m.lift || f.combo >= COMBO_MAX - 1) { f.jug += m.lift && !m.kd ? 1 : 3; if (f.combo >= COMBO_MAX - 1) f.jug = JUGGLE + 9; go(f, 'launch', { vy: (m.lift || 3.0) / Math.sqrt(spec(S, i).weight), vx: m.kb * .7 * dir, y: .02, rx }); }
  else { const st = Math.max(8, m.stun + (cnt ? 4 : 0) - Math.max(0, f.combo - 3) * 2); go(f, 'hit', { stun: st, vx: m.kb * 1.05 * dir / spec(S, i).weight, rx }); f.cr = 0; if (edge && !h.shot) A.back = m.kb * .9; if (m.hard && S.arena === 'bell' && abs(f.x + f.vx * .18) > S.half - .1 && !f.wall) { f.wall = 1; f.stun += 14; A.meter = clamp(A.meter + 10, 0, 100); say(S, 'bell', { x: Math.sign(f.x) * S.half, who: i }); } }
  f.face = -dir; hurt(S, i, v, m.zone, { by: a, x: at[0], y: at[1], hard: m.hard ? 1 : 0, fx: m.fx || '', big: big ? 1 : 0, sp: m.sp ? 1 : 0, cnt: cnt ? 1 : 0, air: air ? 1 : 0, lv, n: h.shot ? 'shot' : A.mv, kick: !h.shot && (A.mv[0] === 'k' || A.mv[1] === 'k') ? 1 : 0 }); return 'hit';
}

export function step(S, a = 0, b = 0) {
  S.t++; S.ev = []; const f = S.f; f[0].pin = f[0].in; f[1].pin = f[1].in; f[0].in = S.phase === 'fight' ? a : 0; f[1].in = S.phase === 'fight' ? b : 0;
  // opposite directions cancel out
  for (const q of f) { if ((q.in & 3) === 3) q.in &= ~3; if ((q.in & 12) === 12) q.in &= ~8; }
  S.pt++; if (S.phase === 'intro' && S.pt >= 84) { S.phase = 'fight'; S.pt = 0; say(S, 'start', { round: S.round }); }
  if (S.phase === 'ko' && S.pt >= 190 && !S.stop) { const w = S.wins, d = w[0] >= S.need || w[1] >= S.need; if (d) { S.phase = 'end'; S.pt = 0; S.winner = w[0] === w[1] ? S.last < 0 ? 0 : S.last : w[0] > w[1] ? 0 : 1; if (w[0] === w[1]) { S.need++; w[0] = w[1] = S.need - 1; S.phase = 'intro'; S.round++; reset(S); say(S, 'round', { round: S.round }); } else say(S, 'end', { by: S.winner }); } else { S.round++; S.phase = 'intro'; S.pt = 0; reset(S); say(S, 'round', { round: S.round }); } return S; }
  if (S.stop > 0) { S.stop--; for (const q of [0, 1]) { f[q].hold = 1; if (S.phase === 'fight') controlHold(S, q); } return S; }
  f[0].hold = f[1].hold = 0; S.cut = 0; if (S.phase === 'end') { for (const q of f) q.t++; return S; }
  const first = S.t & 1; for (const i of [first, 1 - first]) control(S, i); for (const i of [first, 1 - first]) advance(S, i);
  for (const q of f) if (q.back > 0 && q.st === 'atk') { q.x -= q.face * q.back * DT; q.back *= .88; if (q.back < .05) q.back = 0; }
  world(S); bodies(S);
  // blows: both are measured before either lands, so two blows on the same step trade
  const H = [0, 1].map((i) => { const h = hitBox(S, i); if (!h) return null; const B = hurtBoxes(S, 1 - i).find((q) => cut(h, q)); if (!B || f[1 - i].mercyJ) return null; if (f[1 - i].st === 'launch' && f[1 - i].jug >= JUGGLE && !moveOf(S, i).big) return null; if (f[1 - i].st === 'launch' && f[1 - i].jug >= JUGGLE + 4) return null; return [clamp(f[i].face > 0 ? Math.min(h[2], B[2] - .1) : Math.max(h[0], B[0] + .1), Math.min(h[0], h[2]), Math.max(h[0], h[2])), clamp((h[1] + h[3]) / 2, B[1] + .1, B[3] - .05)]; });
  const ms = [0, 1].map((i) => H[i] && moveOf(S, i)); for (const i of [0, 1]) if (H[i]) { const q = strike(S, i, ms[i], {}, H[i]); f[i].hits = 1; if (f[i].st === 'atk') f[i].con = q === 'hit' ? 2 : 1; }
  grab(S); shots(S); if (S.phase === 'fight' && !S.training && --S.clock <= 0) { const k = f.map((q) => (q.split ? q.bare / q.bmax * .34 : .34 + q.hp / q.max)); say(S, 'time'); ko(S, abs(k[0] - k[1]) < .002 ? -1 : k[0] > k[1] ? 0 : 1); }
  if (S.training && S.phase === 'fight') for (const q of f) if (FREE.has(q.st) && q.combo === 0) { if (S.trainHeal !== 0 && q.t > 40) { q.hp = q.max; q.split = 0; q.bare = q.bmax; q.crack = { brow: 0, cheek: 0, chin: 0, crown: 0 }; } if (S.trainMeter !== 0) q.meter = 100; }
  return S;
}
function controlHold(S, i) { const f = S.f[i], now = f.in, press = now & ~f.pin; for (const b of [P, K, M, T]) if (press & b) f.buf = { b: b === M && (now & G) ? 'big' : b, dir: now, a: 0 }; if ((press & P && now & K) || (press & K && now & P)) f.buf = { b: T, dir: now, a: 0 }; if (press & G) { f.gUp = f.gRel; f.gRel = 0; f.gT = 0; } if (!(now & G)) f.gRel = Math.min(99, (f.gRel || 0) + 1); }
function bodies(S) { const [a, b] = S.f, W = S.half, da = spec(S, 0).w, db = spec(S, 1).w, x = (i) => { const f = S.f[i]; if (f.st !== 'atk') return false; const m = moveOf(S, i); return m.cross && f.t >= m.cross[0] && f.t < m.cross[1]; }, thru = x(0) || x(1) || [a, b].some((f) => ['down', 'climb', 'thrown', 'throwing'].includes(f.st)) || abs(a.y - b.y) > 1.15; for (const f of [a, b]) f.x = clamp(f.x, -W, W);
  if (!thru) { const need = da + db, dx = b.x - a.x, o = need - abs(dx); if (o > 0) { const s = dx > 0 || (dx === 0 && a.face > 0) ? 1 : -1, fly = [a, b].map((f) => f.y > 0 ? 1 : 0), p = Math.min(o, .11); let ka = .5; if (fly[0] !== fly[1]) ka = fly[0] ? .7 : .3; a.x -= s * p * ka; b.x += s * p * (1 - ka); for (const [f, g] of [[a, b], [b, a]]) if (abs(f.x) > W) { const e = abs(f.x) - W; f.x = clamp(f.x, -W, W); g.x -= Math.sign(f.x) * e; } } }
  const far = 4.7, d = abs(a.x - b.x); if (d > far) { const c = (a.x + b.x) / 2, e = (d - far) / 2; for (const f of [a, b]) f.x += (f.x < c ? 1 : -1) * e; } for (const f of [a, b]) f.x = clamp(f.x, -W, W); }
function grab(S) { const c = DATA.common.throw, can = (i) => { const f = S.f[i], o = S.f[1 - i]; return f.st === 'atk' && f.mv === 'throw' && f.t >= c.s && f.t < c.s + c.a && (o.x - f.x) * f.face > 0 && abs(o.x - f.x) <= c.reach + spec(S, i).w - .3 + spec(S, 1 - i).w - .3 && o.y <= 0 && !o.tinv && o.inv <= 0 && (FREE.has(o.st) || (o.st === 'atk') || o.st === 'stag'); }, g = [can(0), can(1)]; if (g[0] && g[1]) { for (const i of [0, 1]) go(S.f[i], 'tech', { stun: 20, vx: -3.2 * S.f[i].face }); say(S, 'tech', { x: (S.f[0].x + S.f[1].x) / 2, y: 1.3 }); return; } for (const i of [0, 1]) if (g[i]) { go(S.f[i], 'throwing', { vx: 0 }); go(S.f[1 - i], 'thrown', { vx: 0, buf: null, arm: 0, y: 0 }); S.f[1 - i].combo = 0; say(S, 'grab', { by: i, x: S.f[1 - i].x }); } }
function shots(S) { const Q = S.shots; for (const s of Q) { s.t++; s.x += s.vx * DT; if (s.t > s.life || abs(s.x) > S.half + 1.5) s.dead = 1; }
  if (Q.length === 2 && abs(Q[0].x - Q[1].x) < Q[0].hw + Q[1].hw && abs(Q[0].y - Q[1].y) < Q[0].hh + Q[1].hh) { say(S, 'clash', { x: (Q[0].x + Q[1].x) / 2, y: (Q[0].y + Q[1].y) / 2 }); Q.forEach((s) => s.dead = 1); }
  for (const s of Q) { if (s.dead) continue; const i = 1 - s.by, h = [s.x - s.hw, s.y - s.hh, s.x + s.hw, s.y + s.hh], B = hurtBoxes(S, i).find((q) => cut(h, q)), f = S.f[i]; if (!B || (f.st === 'launch' && f.jug >= JUGGLE)) continue; s.dead = 1; strike(S, s.by, moveOf(S, s.by, s.mv), { shot: 1, lv: s.lv, x: s.x, vx: s.vx }, [s.x, clamp(s.y, B[1] + .1, B[3] - .05)]); } S.shots = Q.filter((s) => { if (s.dead && !s.gone) say(S, 'fizzle', { x: s.x, y: s.y, fx: s.fx }); return !s.dead; }); }
// the one thing each arena brings into the fight
function world(S) { const A = ARENAS[S.arena];
  for (const i of [0, 1]) { const f = S.f[i]; if (f.st !== 'launch') continue; const o = S.f[1 - i], wall = abs(f.x) >= S.half - .02 && abs(f.vx) > .8;
    if (S.arena === 'lantern' && f.y > .78 && f.jug < JUGGLE + 4) A.lamps.forEach((x, k) => { if (S.lamps[k] && abs(x - f.x) < .5) { S.lamps[k] = 0; say(S, 'lamp', { x, k, who: i }); f.vy = Math.max(f.vy, 3.4); f.jug = Math.max(0, f.jug - 1); hurt(S, i, scaled(S, i, 46), 'crown', { by: 1 - i, x, y: 2.1, hard: 1, fx: 'lamp' }); S.stop = Math.max(S.stop, 10); } });
    if (wall && !f.wall) { if (S.arena === 'bell') { f.wall = 1; f.vx *= -.35; f.vy = Math.max(f.vy, 3.9); f.jug = Math.max(0, f.jug - 2); o.meter = clamp(o.meter + 10, 0, 100); say(S, 'bell', { x: Math.sign(f.x) * S.half, who: i }); S.stop = Math.max(S.stop, 8); } else if (S.arena === 'ledge' && f.combo > 0 && S.phase === 'fight') { f.wall = 1; const s = Math.sign(f.x); hurt(S, i, scaled(S, i, 60), 'chin', { by: 1 - i, x: f.x, y: .4, hard: 1, fx: 'ledge' }); if (S.phase === 'fight') { go(f, 'climb', { vx: 0, vy: 0, y: 0, x: s * S.half }); say(S, 'ledge', { x: f.x, who: i }); o.pushed = 1; } } else if (S.arena === 'carvery') { f.wall = 1; say(S, 'shelf', { x: Math.sign(f.x) * S.half, who: i }); if (!S.pick && S.picks < 3) { S.picks++; S.pick = { x: Math.sign(f.x) * (S.half - 1.5 - rnd(S) * 1.2), t: 0 }; } } } }
  if (S.pick) { const p = S.pick; p.t++; for (const i of p.t > 45 ? [S.t & 1, 1 - (S.t & 1)] : []) { const f = S.f[i]; if (S.pick && f.y <= 0 && abs(f.x - p.x) < .4 && (FREE.has(f.st) || f.st === 'dash')) { S.pick = null; if (f.split) f.bare = Math.min(f.bmax, f.bare + 45); else f.hp = Math.min(f.max, f.hp + 110); say(S, 'mend', { who: i, x: f.x }); } } if (S.pick && p.t > 900) S.pick = null; }
}
// what anyone standing beside the fight could see (the machine player gets nothing else)
export const seen = (S, i) => { const f = S.f[i], m = f.st === 'atk' ? moveOf(S, i) : null; return { x: f.x, y: f.y, vx: f.vx, st: f.st, t: f.t, mv: f.mv, cr: f.cr, split: f.split, lv: m ? m.lv : '', ph: m ? (f.t < m.s ? 0 : f.t < m.s + (m.a || 0) ? 1 : 2) : -1, meter: f.meter }; };
export const hash = (S) => { const s = JSON.stringify([S.t, S.clock, S.wins, S.f.map((f) => [f.x, f.y, f.vx, f.hp, f.bare, f.st, f.t, f.mv, f.meter]), S.shots]); let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return (h >>> 0).toString(16); };

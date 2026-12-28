// ACCOMPLICE rules. Pure integers, no DOM, no engine, no clock, no random numbers: the same plans give the same minute, bit for bit.
// A minute is 600 ticks. A plan is what one self did: a list of [tick, kind, argument]. The state is one Int16Array, so a snapshot is a copy.
export const TPS = 10, LEN = 600, MAX = 5, MOVE = 1, ACT = 2, WHISTLE = 3;
export const H = { t: 0, why: 1, who: 2, other: 3, cause: 4, won: 5, dark: 6, n: 7, blind: 8, ls: 9, lt: 10, lm: 11, rmode: 12, rtgt: 13, chand: 14, live: 15, noise: 16, ncell: 17, liftc: 18, size: 20 };
export const S = { c: 0, f: 1, mt: 2, md: 3, dir: 4, pd: 5, act: 6, at: 7, hold: 8, fl: 9, eye: 10, dist: 11, wh: 12, ip: 13, by: 14, late: 15, idle: 16, seen: 17, ad: 18, size: 20 };
export const G = { c: 0, f: 1, mt: 2, md: 3, dir: 4, pd: 5, mode: 6, tm: 7, wp: 8, tgt: 9, dist: 10, look: 11, su: 12, hm: 17, size: 20 };
export const P = { st: 0, tm: 1, by: 2, tk: 3, size: 4 }, I = { at: 0, tk: 1, by: 2, pl: 3, size: 4 };
export const FL = { out: 1, hid: 2, worn: 4, sat: 8, ride: 16, argue: 32 }, GM = { walk: 0, wait: 1, notice: 2, hear: 3, look: 4, watch: 5, locked: 6, toSwitch: 7 };
export const WHY = { touch: 1, eye: 2, seen: 3, door: 4, gone: 5, rogue: 6, missed: 7, bump: 8 };
export const DX = [0, 1, 1, 1, 0, -1, -1, -1], DY = [-1, -1, 0, 1, 1, 1, 0, -1];
export const dirOf = (dx, dy) => { const sx = Math.sign(dx), sy = Math.sign(dy); if (Math.abs(dx) > 2 * Math.abs(dy)) return sx > 0 ? 2 : 6; if (Math.abs(dy) > 2 * Math.abs(dx)) return sy > 0 ? 4 : 0; for (let i = 0; i < 8; i++) if (DX[i] === sx && DY[i] === sy) return i; return 4; };
const WALK = 4, DIAG = 6, GW = 6, GD = 8;

export function parse(def, easy = false) {
  const M = def.map, h = M.length, w = M[0].length, n = w * h, tall = new Uint8Array(n), low = new Uint8Array(n), mark = {};
  M.forEach((r, y) => { if (r.length !== w) throw new Error(`${def.id} row ${y}: ${r.length} not ${w}`); [...r].forEach((c, x) => { const i = y * w + x; if (c === '#') tall[i] = 1; else if (c === 'o') low[i] = 1; else if (c === ' ') tall[i] = 2; else if (c !== '.') (mark[c] ||= []).push(i); }); });
  const at = (c) => { if (typeof c === 'number') return c; const m = mark[c]; if (!m) throw new Error(`${def.id}: no mark ${c}`); return m[0]; };
  const L = { ...def, easy, w, h, n, tall, low, mark, at, late: easy ? 40 : 15, alarm: def.masks ? (easy ? 90 : 60) : easy ? 60 : 28, notice: def.masks ? 30 : easy ? 16 : 10, eyeT: easy ? 25 : 12, rogueT: easy ? 24 : 10, fl: Int8Array.from({ length: n }, (_, i) => def.floors ? Math.floor((i / w | 0) / def.floors) : 0) };
  L.starts = def.starts.map(at); L.exits = def.exit.flatMap((c) => mark[c]); const pid = {}; L.props = def.props.map((p, i) => { pid[p.id] = i; return { delay: 0, dur: 6, ...p, i, c: p.at === undefined ? -1 : at(p.at), face: p.face ?? 0 }; });
  L.pid = pid; L.items = def.items.map((t, i) => ({ ...t, i, prop: pid[t.in] })); L.iid = Object.fromEntries(L.items.map((t) => [t.id, t.i]));
  L.doors = (def.doors || []).map((d, i) => ({ ...d, i, cells: mark[d.at], by: (d.by || []).map((k) => pid[k]) })); L.dc = new Int8Array(n).fill(-1); L.doors.forEach((d) => d.cells.forEach((c) => L.dc[c] = d.i));
  L.guards = def.guards.map((g, i) => ({ r: 5, slow: 0, ...g, i, way: g.way.map(([c, dir, wait]) => ({ c: at(c), dir, wait })) })); if (easy) L.guards.forEach((g) => g.r = Math.max(3, g.r - 1)); L.guests = (def.guests || []).map((g) => ({ ...g, path: g.path.map(at) }));
  if (def.lift) { L.lift = { ...def.lift, cars: def.lift.cars.map((c) => mark[c]) }; L.car = new Int8Array(n).fill(-1); L.lift.cars.forEach((cs, k) => cs.forEach((c) => L.car[c] = k)); }
  L.lootI = L.iid[def.loot]; L.go = H.size + MAX * S.size; L.po = L.go + L.guards.length * G.size; L.io = L.po + L.props.length * P.size; L.size = L.io + L.items.length * I.size; L.cache = new Map(); return L; }

export const sf = (i, k) => H.size + i * S.size + k, gf = (L, j, k) => L.go + j * G.size + k, pf = (L, p, k) => L.po + p * P.size + k, itf = (L, i, k) => L.io + i * I.size + k;
export function initial(L, n) { const W = new Int16Array(L.size); W[H.n] = n; for (let i = 0; i < MAX; i++) { const o = sf(i, 0); W[o + S.c] = W[o + S.f] = L.starts[i] ?? L.starts[0]; W[o + S.dir] = W[o + S.pd] = L.startDir ?? 0; if (i >= n) W[o + S.fl] = FL.out; }
  L.guards.forEach((g, j) => { const o = gf(L, j, 0), w = g.way[0]; W[o + G.c] = W[o + G.f] = w.c; W[o + G.dir] = W[o + G.pd] = w.dir; W[o + G.mode] = GM.wait; W[o + G.tm] = w.wait; }); L.items.forEach((t, i) => { W[itf(L, i, I.at)] = -1; W[itf(L, i, I.pl)] = t.prop; }); if (L.lift) W[H.lt] = L.lift.sched[0][1]; return W; }

// ---- the room
const out = (W, i) => W[sf(i, S.fl)] & FL.out;
// until her first step a self is still in the doorway: nobody sees her, nobody bumps into her
export const fresh = (W, i) => W[sf(i, S.dist)] === 0 && W[sf(i, S.hold)] === 0 && W[sf(i, S.act)] === 0 && W[sf(i, S.mt)] === 0;
export const heldBy = (L, W, p) => { for (let i = 0; i < W[H.n]; i++) if (!out(W, i) && W[sf(i, S.hold)] === p + 1) return i; return -1; };
export const plateOn = (L, W, p) => { const c = L.props[p].c; for (let i = 0; i < W[H.n]; i++) { const o = sf(i, 0); if (!out(W, i) && W[o + S.c] === c && W[o + S.mt] < 3) return true; } return false; };
export function doorOpen(L, W, d) { const D = L.doors[d];
  for (const c of D.cells) { for (let i = 0; i < W[H.n]; i++) if (!out(W, i) && (W[sf(i, S.c)] === c || (W[sf(i, S.mt)] > 0 && W[sf(i, S.f)] === c))) return true; for (let j = 0; j < L.guards.length; j++) if (W[gf(L, j, G.c)] === c || W[gf(L, j, G.f)] === c) return true; }
  if (D.until !== undefined && W[H.t] < D.until) return true; if (D.after !== undefined && W[H.t] >= D.after) return true;
  if (D.keep !== undefined && W[pf(L, L.pid[D.keep], P.st)]) return true; if (D.from !== undefined && W[H.t] < D.from) return false; if (D.all) return D.by.every((p) => W[pf(L, p, P.tm)] > 0); return D.by.some((p) => { const q = L.props[p].type; return q === 'plate' ? plateOn(L, W, p) : q === 'lock' || q === 'lever' ? W[pf(L, p, P.st)] : heldBy(L, W, p) >= 0; }); }
const carHere = (L, W, c) => !L.lift || L.car[c] < 0 || (W[H.lm] === 0 && L.lift.sched[W[H.ls]][0] === L.car[c]);
export const solid = (L, W, c, guard) => !!(L.tall[c] || L.low[c] || (guard && L.car && L.car[c] >= 0) || !carHere(L, W, c) || (L.dc[c] >= 0 && (guard || !doorOpen(L, W, L.dc[c]))));
const opaque = (L, W, c) => L.tall[c] || (L.dc[c] >= 0 && L.doors[L.dc[c]].tall && !doorOpen(L, W, L.dc[c]));
export function canStep(L, W, a, b, guard) { const w = L.w, ax = a % w, ay = a / w | 0, bx = b % w, by = b / w | 0, dx = bx - ax, dy = by - ay; if (b < 0 || b >= L.n || Math.abs(dx) > 1 || Math.abs(dy) > 1 || a === b || L.fl[a] !== L.fl[b] || solid(L, W, b, guard)) return false; if (dx && dy) return !solid(L, W, ay * w + bx, guard) && !solid(L, W, by * w + ax, guard) && !(L.car && (L.car[a] >= 0 || L.car[b] >= 0)); return true; }
export function clearLine(L, W, a, b) { const w = L.w, ax = a % w, ay = a / w | 0, dx = b % w - ax, dy = (b / w | 0) - ay, n = 2 * Math.max(Math.abs(dx), Math.abs(dy)); if (L.fl[a] !== L.fl[b]) return false; for (let i = 1; i < n; i++) { const x = ax + Math.floor((2 * i * dx + n) / (2 * n)), y = ay + Math.floor((2 * i * dy + n) / (2 * n)), c = y * w + x; if (c !== a && c !== b && opaque(L, W, c)) return false; } return true; }
export function inCone(L, a, dir, b, r) { const w = L.w, dx = b % w - a % w, dy = (b / w | 0) - (a / w | 0), d2 = dx * dx + dy * dy; if (d2 > r * r + 1) return false; if (!d2) return true; const dot = dx * DX[dir] + dy * DY[dir], cr = Math.abs(dx * DY[dir] - dy * DX[dir]); return dot > 0 && (d2 <= 2 || cr * 10 <= dot * 7); }
export function guardRange(L, W, j) { const m = W[gf(L, j, G.mode)]; if (m === GM.locked || W[H.blind] > 0 || m === GM.watch) return 0; return W[H.dark] > 0 ? 1 : L.guards[j].r; }
export const guardSees = (L, W, j, c) => { const r = guardRange(L, W, j); return r > 0 && inCone(L, W[gf(L, j, G.c)], W[gf(L, j, G.dir)], c, r) && clearLine(L, W, W[gf(L, j, G.c)], c); };
export function guestAt(g, t) { const n = g.path.length; if (n < 2 || !g.step) return { c: g.path[0], f: g.path[0], u: 1, k: 0 }; const k = Math.floor(t / g.step) + (g.off || 0); return { f: g.path[k % n], c: g.path[(k + 1) % n], u: (t % g.step) / g.step, k }; }
const cheb = (L, a, b) => Math.max(Math.abs(a % L.w - b % L.w), Math.abs((a / L.w | 0) - (b / L.w | 0)));
export const company = (L, W, i, t = W[H.t]) => { const c = W[sf(i, S.c)]; for (const g of L.guests) { const q = guestAt(g, t); if (cheb(L, q.c, c) <= 1 || cheb(L, q.f, c) <= 1) return true; } for (let k = 0; k < W[H.n]; k++) if (k !== i && !out(W, k) && cheb(L, W[sf(k, S.c)], c) <= 1) return true; return false; };
// shortest walk (cells after the start) or null.  avoid: cells to walk round if there is another way
export function route(L, W, from, to, guard = false, avoid = null) { if (from === to) return []; const D = new Int32Array(L.n).fill(1e6), B = new Int16Array(L.n).fill(-1), Q = [[from]]; D[from] = 0;
  for (let d = 0; d < Q.length; d++) for (const c of Q[d] || []) { if (D[c] !== d) continue; if (c === to) { const o = []; let k = to; while (k !== from) { o.unshift(k); k = B[k]; } return o; } for (let i = 0; i < 8; i++) { const x = c % L.w + DX[i], y = (c / L.w | 0) + DY[i], q = y * L.w + x; if (x < 0 || y < 0 || x >= L.w || y >= L.h || !canStep(L, W, c, q, guard)) continue; const e = d + (i & 1 ? DIAG : WALK) + (avoid && avoid.has(q) ? 40 : 0); if (e < D[q]) { D[q] = e; B[q] = c; (Q[e] ||= []).push(q); } } } return null; }
const guardStep = (L, W, from, to) => { let k = 0; for (const d of L.doors) if (d.auto === undefined && doorOpen(L, W, d.i)) k |= 1 << d.i; const key = (from * 160 + to) * 256 + k; let v = L.cache.get(key); if (v === undefined) { const r = route(L, W, from, to, true); v = r && r.length ? r[0] : -1; L.cache.set(key, v); } return v; };

// ---- what a self can do here and now
export const holds = (L, W, i, item) => W[itf(L, L.iid[item], I.at)] === i;
export const itemAt = (L, W, p) => { for (let k = 0; k < L.items.length; k++) if (W[itf(L, k, I.at)] === -1 && W[itf(L, k, I.pl)] === p) return k; return -1; };
// 0 = yes, otherwise the reason why not
export function whyNot(L, W, i, p) { const q = L.props[p], o = sf(i, 0), st = W[pf(L, p, P.st)];
  if (q.type === 'pocket') { const c = W[gf(L, q.guard, G.c)]; if (itemAt(L, W, p) < 0) return WHY.gone; return cheb(L, c, W[o + S.c]) === 1 && L.fl[c] === L.fl[W[o + S.c]] && !guardSees(L, W, q.guard, W[o + S.c]) && (!q.only || W[gf(L, q.guard, G.mode)] === q.only) ? 0 : WHY.missed; }
  if (W[o + S.c] !== q.c) return WHY.missed; if (q.type === 'take' && itemAt(L, W, p) < 0) return WHY.gone; if (q.when && heldBy(L, W, L.pid[q.when]) < 0) return WHY.door; if (q.needs && !holds(L, W, i, q.needs)) return WHY.gone; if (q.type === 'wear' || q.type === 'rope' || q.type === 'lock' || q.type === 'lever') return st ? WHY.gone : 0;
  if (q.type === 'seat') { if (q.wear && !(W[o + S.fl] & FL.worn)) return WHY.gone; return heldBy(L, W, p) >= 0 ? WHY.touch : 0; } if (q.type === 'hold' || q.type === 'dial') return heldBy(L, W, p) >= 0 ? WHY.touch : 0; if (q.type === 'chute') return q.takes.some((t) => holds(L, W, i, t)) ? 0 : WHY.gone; return 0; }
export const free = (W, i) => { const o = sf(i, 0); return W[o + S.mt] === 0 && W[o + S.act] === 0 && !(W[o + S.fl] & (FL.out | FL.ride)); };
const release = (W, o) => { W[o + S.hold] = 0; W[o + S.fl] &= ~(FL.hid | FL.sat); }, face = (W, o, d) => { if (W[o + S.dir] !== d) { W[o + S.pd] = W[o + S.dir]; W[o + S.dir] = d; } };
const toward = (L, a, b) => dirOf(b % L.w - a % L.w, (b / L.w | 0) - (a / L.w | 0));
function snap(W, why, who, other, cause) { if (W[H.why]) return; W[H.why] = why; W[H.who] = who; W[H.other] = other; W[H.cause] = cause ?? W[H.t]; }
// the cell a guard can reach that is closest to a noise
function nearest(L, W, from, c) { const seen = new Uint8Array(L.n), Q = [from]; seen[from] = 1; let b = from, bd = 1e6; for (let k = 0; k < Q.length; k++) { const a = Q[k], dx = a % L.w - c % L.w, dy = (a / L.w | 0) - (c / L.w | 0), d = dx * dx + dy * dy; if (d < bd) { bd = d; b = a; } for (let i = 0; i < 8; i++) { const x = a % L.w + DX[i], y = (a / L.w | 0) + DY[i], q = y * L.w + x; if (x < 0 || y < 0 || x >= L.w || y >= L.h || seen[q] || !canStep(L, W, a, q, true)) continue; seen[q] = 1; Q.push(q); } } return b; }
function noise(L, W, c, r) { W[H.noise] = W[H.t] + 1; W[H.ncell] = c; L.guards.forEach((g, j) => { const o = gf(L, j, 0); if (W[o + G.mode] === GM.locked || g.deaf || L.fl[W[o + G.c]] !== L.fl[c] || cheb(L, W[o + G.c], c) > r) return; const b = nearest(L, W, W[o + G.c], c); if (b < 0) return; W[o + G.mode] = GM.hear; W[o + G.tm] = 5; W[o + G.tgt] = b; W[o + G.hm] = 2; if (W[o + G.mt] === 0 && W[o + G.c] !== c) face(W, o, toward(L, W[o + G.c], c)); }); }

function complete(L, W, i, p) { const o = sf(i, 0), q = L.props[p], b = pf(L, p, 0), t = W[H.t]; W[b + P.by] = i; W[b + P.tk] = t;
  if (q.type === 'take' || q.type === 'pocket') { const k = itemAt(L, W, p); if (k < 0) { const z = L.items.findIndex((x) => x.prop === p || W[itf(L, x.i, I.pl)] === p); return snap(W, WHY.gone, i, W[itf(L, z, I.by)], W[itf(L, z, I.tk)]); } W[itf(L, k, I.at)] = i; W[itf(L, k, I.tk)] = t; W[itf(L, k, I.by)] = i; W[b + P.st] = 1; }
  else if (q.type === 'bell') { W[b + P.st] = 1; W[b + P.tm] = q.delay || 1; } else if (q.type === 'lock' || q.type === 'lever') W[b + P.st] = 1; else if (q.type === 'wear') { W[b + P.st] = 1; W[o + S.fl] |= FL.worn; } else if (q.type === 'hold' || q.type === 'dial' || q.type === 'play') W[o + S.hold] = p + 1; else if (q.type === 'seat') { W[o + S.hold] = p + 1; W[o + S.fl] |= FL.sat; } else if (q.type === 'hide') { W[o + S.hold] = p + 1; W[o + S.fl] |= FL.hid; }
  else if (q.type === 'switch') { W[H.dark] = q.lasts || 120; W[b + P.st] = 1; let bj = -1, bd = 1e6; L.guards.forEach((g, j) => { if (W[gf(L, j, G.mode)] === GM.locked) return; const r = route(L, W, W[gf(L, j, G.c)], q.c, true); if (r && r.length < bd) { bd = r.length; bj = j; } }); if (bj >= 0) { const g = gf(L, bj, 0); W[g + G.mode] = GM.toSwitch; W[g + G.tm] = 12; W[g + G.tgt] = p; W[g + G.hm] = 2; } }
  else if (q.type === 'chute') { for (const t2 of L.items) if (q.takes.includes(t2.id) && holds(L, W, i, t2.id)) { W[itf(L, t2.i, I.at)] = -3; W[itf(L, t2.i, I.tk)] = t; W[itf(L, t2.i, I.by)] = i; W[itf(L, t2.i, I.pl)] = L.pid[q.to]; } }
  else if (q.type === 'rope') { W[b + P.st] = 1; W[H.blind] = q.lasts || 90; W[H.chand] = t + 1; } }

function command(L, W, i, k, a) { const o = sf(i, 0);
  if (k === MOVE) { if (!canStep(L, W, W[o + S.c], a, false)) return WHY.door; for (let j = 0; j < L.guards.length; j++) if (W[gf(L, j, G.c)] === a && !L.masks) return WHY.bump; release(W, o); const c = W[o + S.c]; W[o + S.pd] = W[o + S.dir]; W[o + S.dir] = toward(L, c, a); W[o + S.f] = c; W[o + S.c] = a; W[o + S.md] = W[o + S.mt] = W[o + S.dir] & 1 ? DIAG : WALK; return 0; }
  if (k === ACT) { const w = whyNot(L, W, i, a); if (w) return w; release(W, o); const q = L.props[a]; W[o + S.act] = a + 1; W[o + S.at] = W[o + S.ad] = q.dur; face(W, o, q.type === 'pocket' ? toward(L, W[o + S.c], W[gf(L, q.guard, G.c)]) : q.face); return 0; }
  if (k === WHISTLE) { W[o + S.wh] = 8; noise(L, W, W[o + S.c], 6); } return 0; }

// Advance one tick.  plans[i] = { c: commands, rec: her film (for the clock), end: last cell }
export function step(L, W, plans) { if (W[H.why] || W[H.won] || W[H.t] >= LEN) return W; const t = W[H.t], n = W[H.n]; if (W[H.dark] > 0) W[H.dark]--; if (W[H.blind] > 0) W[H.blind]--;
  for (let p = 0; p < L.props.length; p++) { const q = L.props[p], b = pf(L, p, 0); if (q.type === 'bell') { if (W[b + P.st] === 1 && --W[b + P.tm] <= 0) { W[b + P.st] = 0; W[b + P.tm] = 0; W[b + P.tk] = t; noise(L, W, q.to ? L.props[L.pid[q.to]].c : q.c, q.r || 20); } } else if (q.type === 'dial') { if (heldBy(L, W, p) >= 0) W[b + P.tm] = q.lasts; else if (W[b + P.tm] > 0) W[b + P.tm]--; } else if (q.type === 'switch' && W[H.dark] === 0) W[b + P.st] = 0; else if (q.dims && heldBy(L, W, p) >= 0) W[H.dark] = 3; }
  for (let k = 0; k < L.items.length; k++) { const b = itf(L, k, 0); if (W[b + I.at] === -3 && t - W[b + I.tk] >= 20) { W[b + I.at] = -1; W[b + I.tk] = t; } }
  if (L.lift) lift(L, W, n);
  for (let i = 0; i < n; i++) { const o = sf(i, 0), pl = plans[i]; if (out(W, i)) continue;
    if (L.reverse && i !== W[H.live] && pl.rec) { reversed(W, o, pl.rec, t); continue; } if (L.rogue && i === 0 && W[H.live] !== 0 && t >= L.rogue.from) { rogue(L, W, plans); continue; }
    if (free(W, i)) { const cm = pl.c[W[o + S.ip]]; W[o + S.idle] = Math.min(9999, W[o + S.idle] + 1); if (cm && cm[0] <= t && !(W[o + S.fl] & FL.argue)) { const e = command(L, W, i, cm[1], cm[2]); if (!e) { W[o + S.ip]++; W[o + S.late] = 0; W[o + S.idle] = 0; } else if (++W[o + S.late] > L.late) { const q = cm[1] === ACT ? L.props[cm[2]] : null, k = q && e === WHY.gone ? L.items.findIndex((x) => x.id === q.needs || x.prop === cm[2] || W[itf(L, x.i, I.pl)] === cm[2]) : -1, src = k >= 0 ? itf(L, k, 0) : -1; if (src >= 0) snap(W, e, i, W[src + I.by], W[src + I.tk]); else if (e === WHY.gone) snap(W, e, i, W[pf(L, cm[2], P.by)], W[pf(L, cm[2], P.tk)]); else snap(W, e, i, e === WHY.touch && q ? heldBy(L, W, cm[2]) : 0); } } }
    if (W[o + S.mt] > 0) { W[o + S.mt]--; W[o + S.dist]++; if (W[o + S.mt] === 0) { W[o + S.f] = W[o + S.c]; W[o + S.pd] = W[o + S.dir]; if (L.exits.includes(W[o + S.c]) && (L.lootI === undefined ? L.goal && i === W[H.live] : W[itf(L, L.lootI, I.at)] === i)) W[H.won] = i + 1; } }
    if (W[o + S.act] > 0 && --W[o + S.at] <= 0) { const p = W[o + S.act] - 1; W[o + S.act] = 0; W[o + S.pd] = W[o + S.dir]; complete(L, W, i, p); } if (W[o + S.wh] > 0) W[o + S.wh]--; }
  guards(L, W, n); if (!W[H.won]) contact(L, W, n); W[H.t]++; return W; }

// The clock: a past self plays her film from the end to the beginning. Nothing stops her, but she can still be seen and touched.
function reversed(W, o, rec, t) { const r = rec[LEN - 1 - t], mv = r[2] > 0; W[o + S.c] = mv ? r[1] : r[0]; W[o + S.f] = r[0]; W[o + S.md] = r[3]; W[o + S.mt] = mv ? r[3] - r[2] : 0; W[o + S.pd] = W[o + S.dir] = r[4]; W[o + S.dist] = r[5]; W[o + S.hold] = r[6]; W[o + S.idle] = mv ? 0 : 20; }
export const film = (T, i) => Array.from({ length: LEN }, (_, t) => { const e = t + 1 < T.length, W = T[e ? t + 1 : T.length - 1], o = sf(i, 0); return [W[o + S.c], e ? W[o + S.f] : W[o + S.c], e ? W[o + S.mt] : 0, W[o + S.md], W[o + S.dir], W[o + S.dist], W[o + S.hold]]; });

function lift(L, W, n) { const A = L.lift; if (W[H.lm] > 0) { if (--W[H.lm] === 0) { W[H.lt] = A.sched[W[H.ls]][1]; for (let i = 0; i < n; i++) W[sf(i, S.fl)] &= ~FL.ride; } return; }
  const k = A.sched[W[H.ls]][0], br = A.brakes?.[k]; if (br && heldBy(L, W, L.pid[br]) >= 0) return; if (--W[H.lt] > 0) return; for (let i = 0; i < n; i++) { const o = sf(i, 0); if (!out(W, i) && W[o + S.mt] > 0 && (L.car[W[o + S.c]] >= 0 || L.car[W[o + S.f]] >= 0)) { W[H.lt] = 1; return; } }
  W[H.ls] = (W[H.ls] + 1) % A.sched.length; const nk = A.sched[W[H.ls]][0]; W[H.lm] = A.move * Math.abs(nk - k); W[H.liftc] = k; for (let i = 0; i < n; i++) { const o = sf(i, 0); if (!out(W, i) && L.car[W[o + S.c]] === k) { W[o + S.c] = W[o + S.f] = A.cars[nk][A.cars[k].indexOf(W[o + S.c])]; W[o + S.fl] |= FL.ride; } } }

// Your first self has her own plan now. She goes to the place where your newest self ends up, and argues with her there.
function rogue(L, W, plans) { const o = sf(0, 0); W[o + S.act] = 0; if (W[o + S.hold]) release(W, o); let nw = -1; for (let i = W[H.n] - 1; i > 0; i--) if (i !== W[H.live]) { nw = i; break; } W[H.rtgt] = nw; const goal = nw < 0 ? L.at(L.rogue.post) : plans[nw].end;
  if (W[o + S.mt] > 0) { W[o + S.mt]--; W[o + S.dist]++; if (!W[o + S.mt]) { W[o + S.f] = W[o + S.c]; W[o + S.pd] = W[o + S.dir]; } }
  if (W[o + S.mt] === 0) { const c = W[o + S.c], b = nw < 0 ? 0 : sf(nw, 0), near = nw >= 0 && W[b + S.c] === goal && cheb(L, c, goal) <= 1 && W[b + S.mt] === 0 && W[b + S.act] === 0 && W[b + S.ip] >= plans[nw].c.length;
    if (near) { if (c !== goal) { face(W, o, toward(L, c, goal)); release(W, b); face(W, b, toward(L, goal, c)); } W[o + S.fl] |= FL.argue; W[b + S.fl] |= FL.argue; W[H.rmode] = 2; }
    else { W[o + S.fl] &= ~FL.argue; W[H.rmode] = 1; const av = new Set(); for (let i = 1; i < W[H.n]; i++) if (!out(W, i)) av.add(W[sf(i, S.c)]); const r = c === goal || (nw >= 0 && cheb(L, c, goal) <= 1) ? [] : route(L, W, c, goal, false, av); if (r && r.length && !av.has(r[0])) { W[o + S.pd] = W[o + S.dir]; W[o + S.dir] = toward(L, c, r[0]); W[o + S.f] = c; W[o + S.c] = r[0]; W[o + S.md] = W[o + S.mt] = W[o + S.dir] & 1 ? 8 : 5; } else if (nw < 0 && c === goal) face(W, o, L.rogue.face); } }
  if (!(W[o + S.fl] & FL.argue)) { let any = 0; for (let i = 1; i < W[H.n]; i++) { const q = sf(i, 0); if (i === nw || W[q + S.fl] & (FL.out | FL.hid)) continue; if (inCone(L, W[o + S.c], W[o + S.dir], W[q + S.c], L.rogue.r) && clearLine(L, W, W[o + S.c], W[q + S.c])) { any = 1; if (++W[o + S.seen] > L.rogueT) snap(W, WHY.rogue, 0, i); } } if (!any && W[o + S.seen] > 0) W[o + S.seen]--; } else W[o + S.seen] = 0; }

function guards(L, W, n) { const full = L.table && L.table.every((p) => heldBy(L, W, L.pid[p]) >= 0);
  L.guards.forEach((g, j) => { const o = gf(L, j, 0); let m = W[o + G.mode]; if (m === GM.locked) return;
    const goTo = (to) => { const a = W[o + G.c]; if (a === to) return true; const q = guardStep(L, W, a, to); if (q < 0) return true; const d = toward(L, a, q); W[o + G.pd] = W[o + G.dir]; W[o + G.dir] = (d + (g.back ? 4 : 0)) % 8; W[o + G.f] = a; W[o + G.c] = q; W[o + G.md] = W[o + G.mt] = (d & 1 ? GD : GW) + g.slow; return false; };
    if (W[o + G.mt] > 0) { W[o + G.mt]--; W[o + G.dist]++; if (!W[o + G.mt]) { W[o + G.f] = W[o + G.c]; W[o + G.pd] = W[o + G.dir]; } }
    let mx = 0, who = -1; if (W[H.blind] === 0) for (let i = 0; i < n; i++) { const q = sf(i, 0), s = o + G.su + i; let up = 0; if (!fresh(W, i) && !(W[q + S.fl] & (FL.out | FL.hid | FL.sat | FL.ride)) && guardSees(L, W, j, W[q + S.c]) && !(L.masks && company(L, W, i))) { const d = cheb(L, W[o + G.c], W[q + S.c]); up = L.masks ? 2 : d <= 2 ? 6 : d <= 3 ? 4 : 2; } W[s] = up ? W[s] + up : Math.max(0, W[s] - 3); if (up && W[s] > mx) { mx = W[s]; who = i; } if (W[s] >= L.alarm) { W[q + S.by] = j + 1; snap(W, WHY.seen, i, j); } }
    W[o + G.look] = who + 1; if (W[H.why] || W[o + G.mt] > 0) return;
    if (full && g.table !== undefined && m !== GM.toSwitch) { if (m !== GM.watch && !goTo(L.at(g.table))) { W[o + G.mode] = GM.walk; W[o + G.hm] = 1; return; } W[o + G.mode] = GM.watch; face(W, o, g.tdir); return; } if (m === GM.watch) W[o + G.mode] = m = GM.walk;
    if (who >= 0 && mx >= L.notice && m !== GM.notice && !g.back) { W[o + G.mode] = GM.notice; W[o + G.tm] = 12; if (W[o + G.hm] < 2) W[o + G.hm] = 1; if (W[sf(who, S.c)] !== W[o + G.c]) face(W, o, toward(L, W[o + G.c], W[sf(who, S.c)])); return; }
    if (m === GM.notice) { if (who >= 0) { if (W[sf(who, S.c)] !== W[o + G.c]) face(W, o, toward(L, W[o + G.c], W[sf(who, S.c)])); W[o + G.tm] = 10; } else if (--W[o + G.tm] <= 0) W[o + G.mode] = GM.walk; return; }
    if (m === GM.hear) { if (W[o + G.tm] > 0) { W[o + G.tm]--; return; } if (goTo(W[o + G.tgt])) { W[o + G.mode] = GM.look; W[o + G.tm] = g.look || 30; } return; }
    if (m === GM.look) { const k = --W[o + G.tm]; if (k === 20 || k === 10) face(W, o, (W[o + G.dir] + (k === 20 ? 1 : 6)) % 8); if (k <= 0) W[o + G.mode] = GM.walk; return; }
    if (m === GM.toSwitch) { if (W[o + G.tm] > 0) { W[o + G.tm]--; return; } const q = L.props[W[o + G.tgt]]; if (goTo(q.c)) { face(W, o, q.face); if (W[o + G.tm]-- <= -14) { W[H.dark] = 0; W[o + G.mode] = GM.walk; W[o + G.tm] = 0; } } return; }
    const wp = g.way[W[o + G.wp]]; if (m === GM.wait) { if (g.way.length > 1 && --W[o + G.tm] <= 0) { W[o + G.wp] = (W[o + G.wp] + 1) % g.way.length; W[o + G.mode] = GM.walk; } return; } if (goTo(wp.c)) { face(W, o, wp.dir); W[o + G.mode] = GM.wait; W[o + G.tm] = wp.wait; W[o + G.hm] = 0; } }); }

function contact(L, W, n) { const w = L.w; for (let i = 0; i < n; i++) { const a = sf(i, 0); if (out(W, i) || fresh(W, i)) continue; if (!L.masks) for (let j = 0; j < L.guards.length; j++) { const o = gf(L, j, 0); if (!(W[a + S.fl] & (FL.sat | FL.hid)) && W[o + G.c] === W[a + S.c]) { W[a + S.by] = j + 1; snap(W, WHY.bump, i, j); } }
    let see = 0, kk = 0; for (let k = i + 1; k < n; k++) { const b = sf(k, 0); if (out(W, k) || fresh(W, k)) continue; const ca = W[a + S.c], cb = W[b + S.c]; if (L.rogue && i === 0 && k === W[H.rtgt] && W[H.t] >= L.rogue.from) continue; if (ca === cb || (W[a + S.mt] > 0 && W[b + S.mt] > 0 && W[a + S.f] === cb && W[b + S.f] === ca)) { snap(W, WHY.touch, i, k); continue; }
      if (L.masks || L.quiet || L.reverse || (L.rogue && i === 0) || (W[a + S.fl] | W[b + S.fl]) & (FL.hid | FL.sat | FL.ride) || W[H.dark] > 0 || W[a + S.mt] > 0) continue; // an earlier self must not see a later one: she would have remembered
      const dx = cb % w - ca % w, dy = (cb / w | 0) - (ca / w | 0), d = W[a + S.dir]; for (let r = 1; r <= 2; r++) if (dx === DX[d] * r && dy === DY[d] * r && clearLine(L, W, ca, cb)) { see = 1; kk = k; } } if (see) { if (++W[a + S.eye] > L.eyeT) snap(W, WHY.eye, i, kk); } else if (W[a + S.eye] > 0) W[a + S.eye]--; } }

// ---- whole minutes
export const plan = () => ({ c: [], end: -1, rec: null });
export function finish(L, p, i) { let e = L.starts[i]; for (const c of p.c) if (c[1] === MOVE) e = c[2]; p.end = e; return p; }
export function start(L, plans, live) { const W = initial(L, plans.length); W[H.live] = live; plans.forEach((p, i) => finish(L, p, i)); return W; }
export const last = (T) => T[T.length - 1], over = (W) => !!(W[H.why] || W[H.won] || W[H.t] >= LEN);
// tape[t] is the state at tick t.  from: keep the tape up to there
export function play(L, plans, live, to = LEN, tape = null, from = 0) { const T = tape ? tape.slice(0, from + 1) : [start(L, plans, live)]; if (tape) plans.forEach((p, i) => finish(L, p, i)); while (T.length <= to && !over(last(T))) T.push(step(L, last(T).slice(), plans)); return T; }
export const clonePlans = (ps) => ps.map((p) => ({ c: p.c.map((x) => [...x]), end: p.end, rec: p.rec }));
export function hash(W) { let h = 2166136261; for (let i = 0; i < W.length; i++) { h = Math.imul(h ^ (W[i] & 255), 16777619); h = Math.imul(h ^ (W[i] >> 8 & 255), 16777619); } return h >>> 0; }

// A walk through the minute that is about to happen: T is the coming tape, t0 the tick now. Steps round other selves and guards, waits for a gap if it must,
// and prefers to stay out of the light. Returns [first move or -1 to wait, ticks to the goal], or null.
const TN = 170, dist_ = new Int32Array(200 * TN), prev_ = new Int32Array(200 * TN);
export function walkTo(L, T, t0, me, from, goals, hug = 0) { const n = L.n, D = dist_, B = prev_; D.fill(1e6, 0, n * TN); const Q = [[from]], at = (k) => T[Math.min(t0 + k * 2, T.length - 1)], block = []; D[from] = 0; const occ = (k) => { if (block[k]) return block[k]; const a = new Uint8Array(n), W = at(k), p = at(Math.max(0, k - 1)); for (let i = 0; i < W[H.n]; i++) if (i !== me && !out(W, i) && !fresh(W, i)) { a[W[sf(i, S.c)]] |= 1; if (W[sf(i, S.mt)] > 0) a[W[sf(i, S.f)]] |= 1; a[p[sf(i, S.c)]] |= 1; } L.guards.forEach((g, j) => { a[W[gf(L, j, G.c)]] |= 2; a[W[gf(L, j, G.f)]] |= 2; if (guardRange(L, W, j) > 0) for (let c = 0; c < n; c++) if (!L.tall[c] && !(a[c] & 4) && guardSees(L, W, j, c)) a[c] |= 4; }); if (L.rogue && me !== 0 && W[H.t] >= L.rogue.from && !(W[sf(0, S.fl)] & FL.argue)) for (let c = 0; c < n; c++) if (!L.tall[c] && inCone(L, W[sf(0, S.c)], W[sf(0, S.dir)], c, L.rogue.r) && clearLine(L, W, W[sf(0, S.c)], c)) a[c] |= 4; return block[k] = a; };
  for (let d = 0; d < Q.length; d++) for (const s of Q[d] || []) { if (D[s] !== d) continue; const c = s % n, k = s / n | 0; if (goals.includes(c)) { let q = s; while (B[q] >= 0 && D[q] > 0 && B[q] !== from) q = B[q]; return s === from ? [-2, 0] : [q % n === from ? -1 : q % n, k * 2, D[s]]; } if (k + 3 >= TN) continue; const W = at(k), try_ = (q, kd) => { for (let z = 1; z <= kd; z++) { const o = occ(k + z); if (o[q] & 3 || (z === 1 && o[c] & 1 && q !== c)) return; } const e = d + kd * 2 + (occ(k + kd)[q] & 4 ? kd * (hug || 7) : 0) + (q === c ? 1 : 0), v = (k + kd) * n + q; if (e < D[v]) { D[v] = e; B[v] = s; (Q[e] ||= []).push(v); } };
    for (let i = 0; i < 8; i++) { const x = c % L.w + DX[i], y = (c / L.w | 0) + DY[i], q = y * L.w + x; if (x >= 0 && y >= 0 && x < L.w && y < L.h && canStep(L, W, c, q, false)) try_(q, i & 1 ? 3 : 2); } try_(c, 1); } return null; }

// ---- the player's hand: turns wishes ("go there", "use that") into commands, tick by tick, exactly as the game does
export class Hand { constructor(L, plans = [plan()], live = plans.length - 1) { this.L = L; this.plans = plans; this.live = live; this.t = 0; this.wish = null; this.stuck = null; this.ver = 0; this.tape = [start(L, plans, live)]; }
  get W() { return this.tape[this.t]; } get over() { return over(this.W); } get cell() { return this.W[sf(this.live, S.c)]; } get idle() { return !this.wish && free(this.W, this.live); }
  // forget what this self did from now on
  cut() { const p = this.plans[this.live], ip = this.W[sf(this.live, S.ip)]; if (p.c.length > ip) p.c.length = ip; this.tape.length = this.t + 1; }
  put(k, a) { this.cut(); this.plans[this.live].c.push([this.t, k, a]); if (k !== MOVE) this.ver++; }
  crowd() { const A = new Set(), W = this.W; for (let i = 0; i < W[H.n]; i++) if (i !== this.live && !out(W, i)) A.add(W[sf(i, S.c)]); this.L.guards.forEach((g, j) => A.add(W[gf(this.L, j, G.c)])); return A; }
  // the coming minute if she stands still; kept until she changes something
  coming() { if (!this.fut || this.futV !== this.ver) { this.fut = play(this.L, this.plans, this.live, LEN, this.tape, this.t); this.futV = this.ver; } return this.fut; }
  toward(goals) { return walkTo(this.L, this.coming(), this.t, this.live, this.cell, goals); }
  goTo(...to) { this.ver++; if (!to.includes(this.cell) && !this.toward(to) && !route(this.L, this.W, this.cell, to[0], false, this.crowd())) return false; this.wish = { to, patience: 25 }; return true; } follow(path) { this.wish = { path: [...path] }; } use(p) { this.ver++; this.wish = { prop: p, patience: 25 }; } whistle() { this.wish = { whistle: 1 }; }
  // one tick of time; false when the minute is over
  tick() { if (this.over) return false; const L = this.L, W = this.W, w = this.wish; this.stuck = null; if (w && free(W, this.live)) { const c = this.cell, near = (...to) => { const r = this.toward(to); if (!r) return false; if (r[0] >= 0) this.put(MOVE, r[0]); return true; }; let ok = true;
      if (w.whistle) { this.put(WHISTLE, 0); this.wish = null; }
      else if (w.prop !== undefined) { const q = L.props[w.prop]; if (!whyNot(L, W, this.live, w.prop)) { this.put(ACT, w.prop); this.wish = null; } else if (q.type === 'pocket') { const g = W[gf(L, q.guard, G.c)], d = W[gf(L, q.guard, G.dir)]; const to = []; for (let k = 0; k < 8; k++) { const x = g % L.w + DX[k], y = (g / L.w | 0) + DY[k], z = y * L.w + x; if (x >= 0 && y >= 0 && x < L.w && y < L.h && !inCone(L, g, d, z, 9) && !solid(L, W, z, false)) to.push(z); } ok = to.includes(c) ? false : near(...to); } else { ok = c !== q.c && near(q.c); } }
      else if (w.path) { if (!w.path.length) this.wish = null; else if (canStep(L, W, c, w.path[0], false)) { this.put(MOVE, w.path.shift()); if (!w.path.length) this.wish = null; } else ok = false; }
      else if (w.to.includes(c)) this.wish = null; else { ok = near(...w.to); }
      if (!ok) { w.wait = (w.wait || 0) + 1; if (w.wait > (w.patience ?? 0)) { this.stuck = w; this.wish = null; if (this.free1) return true; } } }
    if (this.t + 1 >= this.tape.length) { finish(L, this.plans[this.live], this.live); this.tape.push(step(L, W.slice(), this.plans)); } this.t++; if (this.W[sf(this.live, S.act)] === 0 && this.tape[this.t - 1][sf(this.live, S.act)] !== 0) this.ver++; return true; }
  seek(t) { this.ver++; while (this.tape.length <= t && !over(last(this.tape))) this.tape.push(step(this.L, last(this.tape).slice(), this.plans)); this.t = Math.max(0, Math.min(t, this.tape.length - 1)); this.wish = null; }
  // what happens if she does nothing more: the tape to the end, or to the snap
  future() { return play(this.L, this.plans, this.live, LEN, this.tape, this.tape.length - 1); }
  shoot() { this.plans[this.live].rec = film(this.future(), this.live); }
  // wind the watch back.  k: take the place of self k, else a new self
  wind(k = -1) { if (this.L.reverse) this.shoot(); if (k < 0) { if (this.plans.length >= (this.L.max || MAX)) return false; this.plans.push(plan()); k = this.plans.length - 1; } this.live = k; this.t = 0; this.ver++; this.tape = [start(this.L, this.plans, k)]; this.wish = null; return true; }
  // take over self k from this very second
  take(k) { if (k === this.live) return true; const t = this.t; if (this.L.reverse) this.shoot(); this.live = k; this.t = 0; this.tape = [start(this.L, this.plans, k)]; this.seek(t); return true; }
}

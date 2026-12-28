// LOW WATER rules. Pure: no DOM, no engine. Everything stands on a height grid; the sea stands on tide levels 0..4.
//  height(cell) >= tide  -> dry enough to walk on.   |difference| <= 1 -> can be climbed.
//  raft: floats, between the ends of its chain.      lift: hangs from a float by a rope over a wheel, so it goes the other way.
//  boat: floats, and its tow rope pulls it along a track as the tide turns (one mooring per level).
//  bell: a shut sluice limits the tide until it is rung.   The tide never rises above Pim's feet.
export const TOP = 4;
export function parse(def) {
  const rows = def.map, H = rows.length, W = rows[0].length, n = W * H, base = new Int8Array(n).fill(-1), kind = Array(n).fill('sea'), at = {}, L = { ...def, W, H, n, base, kind, lamps: [], bells: [], rafts: [], lifts: [], boats: [], start: -1, exit: -1 };
  const id = (x, y) => y * W + x;
  rows.forEach((r, y) => { if (r.length !== W) throw new Error(`${def.id} row ${y} is ${r.length} wide, not ${W}`); [...r].forEach((c, x) => { const i = id(x, y); if (c >= '0' && c <= '5') { base[i] = +c; kind[i] = 'rock'; } else if (c >= 'a' && c <= 'f') { base[i] = c.charCodeAt(0) - 97; kind[i] = 'wood'; } else if (c !== '.') { kind[i] = 'crag'; if (/[A-Z]/.test(c)) (at[c] ||= []).push(i); } }); });
  const pt = (p) => id(p[0], p[1]); L.start = pt(def.start); L.exit = pt(def.exit); L.lamps = def.lamps.map(pt); L.bells = (def.bells || []).map((b) => ({ p: pt(b.at), range: b.range }));
  for (const [k, o] of [['rafts', 'raft'], ['lifts', 'lift']]) for (const r of def[k] || []) { const p = pt(r.at); kind[p] = o; L[k].push({ p, min: r.min, max: r.max, sum: r.sum }); }
  for (const b of def.boats || []) L.boats.push({ track: b.track.map(pt) });
  L.mover = Array(n).fill(null); L.rafts.forEach((r) => (L.mover[r.p] = { ...r, t: 'raft' })); L.lifts.forEach((r) => (L.mover[r.p] = { ...r, t: 'lift' }));
  return L;
}
const cl = (x, a, b) => (x < a ? a : x > b ? b : x);
export const boatAt = (L, p, t) => L.boats.findIndex((b) => b.track[t] === p);
export function height(L, p, t) { if (boatAt(L, p, t) >= 0) return t; const m = L.mover[p]; if (m) return m.t === 'raft' ? cl(t, m.min, m.max) : cl(m.sum - t, m.min, m.max); return L.base[p]; }
export const initial = (L) => ({ p: L.start, t: L.tide, lit: 0, rung: 0 });
export const range = (L, s) => { let r = L.range || [0, TOP]; L.bells.forEach((b, i) => { if (s.rung >> i & 1) r = [Math.min(r[0], b.range[0]), Math.max(r[1], b.range[1])]; }); return r; };
export const open = (L, p, t) => height(L, p, t) >= t && height(L, p, t) >= 0;
export function neighbours(L, p) { const x = p % L.W, o = []; if (x) o.push(p - 1); if (x < L.W - 1) o.push(p + 1); if (p >= L.W) o.push(p - L.W); if (p < L.n - L.W) o.push(p + L.W); return o; }
export const canStep = (L, s, q) => open(L, q, s.t) && neighbours(L, s.p).includes(q) && Math.abs(height(L, q, s.t) - height(L, s.p, s.t)) <= 1;
export function touch(L, s) { let { lit, rung } = s; const a = L.lamps.indexOf(s.p), b = L.bells.findIndex((q) => q.p === s.p); if (a >= 0) lit |= 1 << a; if (b >= 0) rung |= 1 << b; return lit === s.lit && rung === s.rung ? s : { ...s, lit, rung }; }
export const step = (L, s, q) => (canStep(L, s, q) ? touch(L, { ...s, p: q }) : null);
// one tide level up (+1) or down (-1); null when something holds it. why(): what holds it
export function why(L, s, d) { const t = s.t + d, r = range(L, s); if (t < r[0] || t > r[1]) return 'sluice'; const b = boatAt(L, s.p, s.t); const p = b >= 0 ? L.boats[b].track[t] : s.p; if (height(L, p, t) < t) return 'feet'; return null; }
export function turn(L, s, d) { if (why(L, s, d)) return null; const b = boatAt(L, s.p, s.t); return touch(L, { ...s, t: s.t + d, p: b >= 0 ? L.boats[b].track[s.t + d] : s.p }); }
export const full = (L) => (1 << L.lamps.length) - 1;
export const won = (L, s) => s.p === L.exit && s.lit === full(L);
// shortest walk (tiles) from s to q at this tide
export function route(L, s, q) { if (q === s.p) return []; const prev = new Map([[s.p, -1]]), Q = [s.p]; for (let i = 0; i < Q.length; i++) { const c = Q[i]; for (const m of neighbours(L, c)) if (!prev.has(m) && canStep(L, { ...s, p: c }, m)) { prev.set(m, c); if (m === q) { const o = [q]; let k = c; while (k !== s.p) { o.unshift(k); k = prev.get(k); } return o; } Q.push(m); } } return null; }
const key = (s) => `${s.p},${s.t},${s.lit},${s.rung}`;
const moves = (L, s) => { const o = []; for (const q of neighbours(L, s.p)) { const n = step(L, s, q); if (n) o.push(['w', n, q]); } for (const d of [-1, 1]) { const n = turn(L, s, d); if (n) o.push([d < 0 ? 'd' : 'u', n]); } return o; };
// Fewest player actions (one drag of the tide, or one tap to walk, each counts one). 0-1 breadth-first search.
export function solve(L, from = initial(L)) {
  const s0 = touch(L, from), k0 = key(s0) + '|-', D = new Map([[k0, 0]]), P = new Map(), lv = [[[s0, '-']]]; const g = (m) => (m === 'w' ? 'w' : m);
  for (let c = 0; c < lv.length; c++) { const Q = lv[c] || []; for (let i = 0; i < Q.length; i++) { const [s, a] = Q[i], k = key(s) + '|' + a; if (D.get(k) !== c) continue; if (won(L, s)) { const acts = []; let q = k; while (P.has(q)) { const e = P.get(q); acts.unshift(e); q = e.from; } const out = []; for (const e of acts) { const l = out[out.length - 1]; if (l && l.kind === e.kind && !(e.kind === 'w' && l.mark)) { l.to = e.to; l.n++; l.mark = e.mark; } else out.push({ kind: e.kind, to: e.to, n: 1, mark: e.mark }); } /* a walk is split where it lights a lamp or rings a bell, so each act is one tap */ return { cost: c, acts: out }; }
      for (const [m, n, q] of moves(L, s)) { const kk = g(m), nc = c + (kk === a ? 0 : 1), nk = key(n) + '|' + kk; if (nc < (D.get(nk) ?? 1e9)) { D.set(nk, nc); P.set(nk, { from: k, kind: kk, to: kk === 'w' ? n.p : n.t, mark: n.lit !== s.lit || n.rung !== s.rung }); (lv[nc] ||= []).push([n, kk]); } } } if (!lv[c + 1] && lv.length <= c + 1) break; }
  return null;
}
// Every state the player can get into, and how many of them cannot reach the end (must be none).
export function audit(L) { const s0 = touch(L, initial(L)), id = new Map([[key(s0), 0]]), S = [s0], back = [[]]; for (let i = 0; i < S.length; i++) for (const [, n] of moves(L, S[i])) { const k = key(n); let j = id.get(k); if (j === undefined) { j = S.length; id.set(k, j); S.push(n); back.push([]); } back[j].push(i); }
  const ok = new Uint8Array(S.length), Q = []; S.forEach((s, i) => { if (won(L, s)) { ok[i] = 1; Q.push(i); } }); for (let i = 0; i < Q.length; i++) for (const j of back[Q[i]]) if (!ok[j]) { ok[j] = 1; Q.push(j); } return { states: S.length, dead: S.filter((_, i) => !ok[i]) }; }

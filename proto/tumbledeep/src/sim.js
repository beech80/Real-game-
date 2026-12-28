// TUMBLEDEEP rules. Pure: no DOM, no three.js. Cells are cubes; six downs; everything loose agrees with the stone.
export const D = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]], HOME = 3, ROPE = 4;
export function parse(def) {
  const [X, Y, Z] = def.size, n = X * Y * Z, sol = new Uint8Array(n), id = (x, y, z) => x < 0 || y < 0 || z < 0 || x >= X || y >= Y || z >= Z ? -1 : x + X * (y + Y * z), at = (c) => [c % X, (c / X | 0) % Y, c / X / Y | 0];
  for (const [x0, y0, z0, x1, y1, z1, k = 1] of def.fill) for (let z = Math.min(z0, z1); z <= Math.max(z0, z1); z++) for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++) for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) { const i = id(x, y, z); if (i >= 0) sol[i] = k; }
  const c = (p) => (p ? id(...p) : -1), L = { X, Y, Z, n, sol, id, at, def, start: c(def.start), exit: c(def.exit), g0: def.g ?? HOME, boats: (def.boats || []).map(c), spring: c(def.spring), seed: c(def.seed), grow: (def.grow || []).map(c), rope: !!def.rope, notes: (def.notes || []).map(c) };
  for (const q of [L.start, L.exit, L.spring, L.seed, ...L.boats, ...L.grow, ...L.notes]) if (q >= 0) sol[q] = 0;
  L.nb = new Int16Array(n * 6); for (let i = 0; i < n; i++) { const [x, y, z] = at(i); for (let d = 0; d < 6; d++) L.nb[i * 6 + d] = id(x + D[d][0], y + D[d][1], z + D[d][2]); } return L;
}
export const initial = (L) => settle(L, { p: L.start, g: L.g0, b: [...L.boats], w: 0, f: -1, h: 0 });
export const solid = (L, S, c) => L.sol[c] > 0 || (S.w && L.grow.includes(c)), next = (L, c, d) => L.nb[c * 6 + d];
export const far = (L, a, b) => { const p = L.at(a), q = L.at(b); return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); };
const free = (L, S, c) => c >= 0 && !solid(L, S, c) && !S.b.includes(c);
export const standing = (L, S, c = S.p) => { const u = next(L, c, S.g); return u >= 0 && (solid(L, S, u) || S.b.includes(u)); };
// a body at c falls along d. { c, k: land | hang | void }
function drop(L, S, c, d, rope) { for (;;) { const q = next(L, c, d); if (q < 0) return { c, k: 'void' }; if (solid(L, S, q) || S.b.includes(q)) return { c, k: 'land' }; if (rope && S.f >= 0 && far(L, q, S.f) > ROPE + .5) return { c, k: 'hang' }; c = q; } }
// the river: cells it runs through under this down
export function stream(L, S) { const o = []; if (L.spring < 0) return o; let c = L.spring; while (c >= 0 && !solid(L, S, c) && !S.b.includes(c)) { o.push(c); c = next(L, c, S.g); } return o; }
function settle(L, S) { let b = S.b; if (b.length) { const o = b.map((c, i) => i).sort((i, j) => depth(L, b[j], S.g) - depth(L, b[i], S.g)); b = [...b]; for (const i of o) { let c = b[i]; for (;;) { const q = next(L, c, S.g); if (q < 0 || solid(L, S, q) || q === S.p || b.some((e, j) => j !== i && e === q)) break; c = q; } b[i] = c; } S = { ...S, b }; } if (!S.w && L.seed >= 0 && stream(L, S).includes(L.seed)) S = { ...S, w: 1 }; return S; }
const depth = (L, c, d) => { const p = L.at(c), v = D[d]; return p[0] * v[0] + p[1] * v[1] + p[2] * v[2]; };
// one step sideways. Off an edge you drop; never into nothing. Returns { S, path: [cells], k } or null
export function step(L, S, d) { if (d >> 1 === S.g >> 1 || (S.f < 0 && !standing(L, S))) return null; const q = next(L, S.p, d); if (!free(L, S, q)) return null; if (S.f >= 0 && far(L, q, S.f) > ROPE + .5) return null; const r = drop(L, S, q, S.g, true); if (r.k === 'void') return null; if (r.k === 'hang' && !standing(L, S)) return null; const T = settle(L, { ...S, p: r.c }); return { S: T, k: r.k, path: r.c === q ? [q] : [q, r.c], drop: r.c !== q }; }
// throw the stone: everything falls. { S, k: land|hang|void|same, from, to }. void: the stone comes home by itself and nothing has changed
export function toss(L, S, d) {
  if (d === S.g) return { S, k: 'same' }; let T = { ...S, g: d, b: [...S.b] }; const items = [...S.b.map((c, i) => [c, i]), [S.p, -1]].sort((a, b) => depth(L, b[0], d) - depth(L, a[0], d)), done = []; let k = 'land', lost = false;
  for (const [c0, i] of items) { let c = c0; for (;;) { const q = next(L, c, d); if (q < 0) { lost = true; if (i < 0) k = 'void'; break; } if (solid(L, S, q) || done.includes(q)) break; if (i < 0 && S.f >= 0 && far(L, q, S.f) > ROPE + .5) { k = 'hang'; break; } c = q; } done.push(c); if (i < 0) T.p = c; else T.b[i] = c; }
  if (lost) return { S, k: 'void', g: d, own: k === 'void' }; T = settle(L, T); return { S: T, k, g: d };
}
// Finch: hold on / come here. If you are standing he comes to you; if you are hanging he hauls you back to where he sits
export function hold(L, S) { if (!L.rope) return null; if (S.f < 0) return standing(L, S) ? { ...S, f: S.p, h: S.g } : null; const T = { ...S, f: -1, h: 0 }; return standing(L, T) ? T : settle(L, { ...T, p: S.f, g: S.h }); }
export const won = (L, S) => S.p === L.exit && S.f < 0;
export const key = (S) => S.p + '|' + S.g + '|' + S.b.join() + '|' + S.w + '|' + S.f + '|' + S.h;
export function acts(L, S) { const o = []; for (let d = 0; d < 6; d++) { if (d >> 1 !== S.g >> 1) { const r = step(L, S, d); if (r) o.push({ k: 'w', d, S: r.S, c: 1 }); } if (d !== S.g) { const r = toss(L, S, d); if (r.k === 'land' || r.k === 'hang') o.push({ k: 't', d, S: r.S, c: 7 }); } } const h = hold(L, S); if (h) o.push({ k: 'h', S: h, c: 7 }); return o; }
// cheapest way out. ban(act, from) may forbid moves. Returns [{k, d, S}] or null
export function solve(L, S0, ban = null, goal = won, cap = 1e6) { const Q = [[[S0, null]]], seen = new Map(); let best = null; for (let c = 0; c < Q.length && !best; c++) for (const N of Q[c] || []) { const [S, par] = N, k = key(S); if (seen.has(k)) continue; seen.set(k, 1); if (seen.size > cap) return null; if (goal(L, S)) { best = N; break; } for (const a of acts(L, S)) if (!seen.has(key(a.S)) && !(ban && ban(a, S))) (Q[c + a.c] ||= []).push([a.S, N, a]); } if (!best) return null; const o = []; for (let n = best; n[2]; n = n[1]) o.unshift(n[2]); return o; }
// walking route to a cell in this down (steps only). Returns directions or null
export function route(L, S, to) { if (S.p === to) return []; const par = new Map([[S.p, null]]), Q = [S]; for (const s of Q) for (let d = 0; d < 6; d++) { const r = step(L, s, d); if (!r || par.has(r.S.p) || r.S.w !== S.w || r.k === 'hang') continue; par.set(r.S.p, [s.p, d]); if (r.S.p === to) { const o = []; for (let c = to; par.get(c); c = par.get(c)[0]) o.unshift(par.get(c)[1]); return o; } Q.push(r.S); } return null; }
// everything that can ever happen: every state, and whether each one still has a way out
export function survey(L, max = 4e5) { const S0 = initial(L), ids = new Map([[key(S0), 0]]), St = [S0], back = [[]]; for (let i = 0; i < St.length && St.length < max; i++) for (const a of acts(L, St[i])) { const k = key(a.S); let j = ids.get(k); if (j === undefined) { j = St.length; ids.set(k, j); St.push(a.S); back.push([]); } back[j].push(i); } const ok = new Uint8Array(St.length), q = []; St.forEach((s, i) => { if (won(L, s)) { ok[i] = 1; q.push(i); } }); for (const i of q) for (const j of back[i]) if (!ok[j]) { ok[j] = 1; q.push(j); } return { n: St.length, stuck: St.filter((_, i) => !ok[i]), states: St }; }

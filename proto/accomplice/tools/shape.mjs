// Small shape language that writes Sculta source: smooth tables, lofted rings, pleated sheets. All numbers in metres, Z up, +Y forward.
export const F = (x) => (Math.abs(x) < 5e-6 ? 0 : +x.toFixed(5)), D = Math.PI / 180, { sin, cos, exp, abs, min, max, hypot, atan2, PI } = Math;
export const ss = (a, b, x) => { const t = max(0, min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, g = (x, s) => exp(-x * x / (2 * s * s)), mix = (a, b, t) => a + (b - a) * t;
// smooth monotone table: rows [t, v0, v1, ...] ; T(rows)(t) -> [v0, v1, ...]
export function T(rows) { const n = rows.length, k = rows[0].length - 1, m = Array.from({ length: n }, () => Array(k).fill(0)); for (let c = 0; c < k; c++) { const d = []; for (let i = 0; i < n - 1; i++) d.push((rows[i + 1][c + 1] - rows[i][c + 1]) / (rows[i + 1][0] - rows[i][0])); for (let i = 0; i < n; i++) { if (!i) m[i][c] = d[0]; else if (i === n - 1) m[i][c] = d[n - 2]; else m[i][c] = d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]); } }
  return (t) => { t = max(rows[0][0], min(rows[n - 1][0], t)); let i = 0; while (i < n - 2 && t > rows[i + 1][0]) i++; const h = rows[i + 1][0] - rows[i][0], u = (t - rows[i][0]) / h, u2 = u * u, u3 = u2 * u; return m[i].map((_, c) => (2 * u3 - 3 * u2 + 1) * rows[i][c + 1] + (u3 - 2 * u2 + u) * h * m[i][c] + (3 * u2 - 2 * u3) * rows[i + 1][c + 1] + (u3 - u2) * h * m[i + 1][c]); }; }
export const lin = (a, b, n) => Array.from({ length: n }, (_, i) => a + (b - a) * i / (n - 1));
// loft from a function f(z, theta) -> [x, y]; zs = list of heights
export const loft = (zs, th, f) => `loft([${zs.map((z) => `(${F(z)},[${th.map((a) => { const p = f(z, a); return `(${F(p[0])},${F(p[1])})`; }).join()}])`).join()}])`;
export const ring = (n, dens = 0) => Array.from({ length: n }, (_, i) => { const a = i / n * 2 * PI; return a - dens * sin(a) * -1 * -1; }); // dens > 0 packs points towards the front (theta 0)
// limb: rows [z, cx, cy, rx, ry(front), ry(back)], f = extra radial offset (z, a) ; n rings
export function limb(rows, n = 14, seg = 24, off = null) { const t = T(rows), zs = lin(rows[0][0], rows[rows.length - 1][0], n); return loft(zs, ring(seg), (z, a) => { const [cx, cy, rx, rf, rb] = t(z), o = off ? off(z, a) : 0, s = sin(a), c = cos(a); return [cx - (rx + o) * s, cy + ((c > 0 ? rf : rb) + o) * c]; }); }
export const sheet = (rows, t, closed = false) => `sheet([${rows.map((r) => `[${r.map((p) => `(${p.map(F).join()})`).join()}]`).join()}],t=${t}${closed ? ',closed=true' : ''})`;
export const tube = (pts, r, segs = 8) => `tube([${pts.map((p) => `(${p.map(F).join()})`).join()}],r=${r},segs=${segs})`;
export const rev = (pts, segs = 24) => `revolve([${pts.map((p) => `(${p.map(F).join()})`).join()}],segs=${segs})`;
export const mv = (s, x, y, z) => `${s} | move(${F(x)},${F(y)},${F(z)})`, rot = (s, x, y, z) => `${s} | rot(${F(x)},${F(y)},${F(z)})`, uni = (a) => a.length === 1 ? a[0] : `union([${a.join()}])`;
export function sculpt(name) { const L = []; let k = 0; return { p(group, mat, expr, ang = 60) { L.push(`${name}${group}_${k++} = (${expr}) | smooth(${ang}) | mat("${mat}",color=(0.7,0.7,0.7))`); }, text: () => L.join('\n') + '\n' }; }
export const qmid = (pts, n) => { const t = T(pts.map((p, i) => [i, ...p])); return lin(0, pts.length - 1, n).map((x) => t(x)); };

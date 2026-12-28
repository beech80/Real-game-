// Clay for tools/sculpt.mjs: writes Sculta source from muscles (ellipsoids) and limbs (chains of them). Input in game axes, output in Sculta axes (Z up, +Y forward).
import { writeFileSync, existsSync, readFileSync, mkdirSync } from 'node:fs'; import { execFileSync } from 'node:child_process'; import { createHash } from 'node:crypto'; import { tmpdir } from 'node:os'; import { dirname, join } from 'node:path'; import { fileURLToPath } from 'node:url';
export const root = join(dirname(fileURLToPath(import.meta.url)), '..'), f = (x) => +x.toFixed(4); let sd = 11; const jit = () => ((sd = sd * 16807 % 2147483647) / 2147483647 - .5) * .013;
export const cr = (P, t) => { const n = P.length - 1, x = Math.min(n - 1e-6, Math.max(0, t * n)), i = Math.floor(x), u = x - i, a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(n, i + 2)]; return b.map((_, k) => .5 * (2 * b[k] + (c[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u * u + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * u * u * u)); };
export class Clay {
  constructor() { this.L = []; }
  // muscle: centre, radii (x,y,z), pitch / yaw / roll in degrees
  ball(x, y, z, rx, ry = rx, rz = rx, o = {}) { const big = Math.max(rx, ry, rz) > 5; this.L.push(() => `sphere(1,segs=${big ? 20 : 12},rings=${big ? 12 : 8})|scale(${f(rx + jit())},${f(rz + jit())},${f(ry + jit())})|rot(${f((o.p || 0) + jit())},${f((o.r || 0) + jit())},${f((o.y || 0) + jit())})|move(${f(x + jit())},${f(-z + jit())},${f(y + jit())})`); return this; }
  pair(x, ...a) { const o = typeof a[a.length - 1] === 'object' ? a.pop() : {}; this.ball(x, ...a, o); this.ball(-x, ...a, { ...o, y: -(o.y || 0), r: -(o.r || 0) }); return this; }
  // limb: points [x,y,z,rx,ry?]
  limb(P, step = .42) { P = P.map((p) => [p[0], p[1], p[2], p[3], p[4] ?? p[3]]); let L = 0, rm = 0; for (let i = 1; i < P.length; i++) L += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1], P[i][2] - P[i - 1][2]); for (const p of P) rm += p[3] / P.length; const n = Math.max(3, Math.ceil(L / (rm * step))); for (let i = 0; i <= n; i++) { const q = cr(P, i / n); this.ball(q[0], q[1], q[2], q[3], q[4], Math.max(q[3], q[4]) * .95); } return this; }
  limbs(P, step) { this.limb(P, step); return this.limb(P.map((p) => [-p[0], ...p.slice(1)]), step); }
  // the union must be exact: try other tiny jitters until Sculta accepts it (the answer is remembered in kit/cache)
  out(voxel, cuts = []) {
    const src = (q) => { sd = q; const L = this.L.map((g) => g()), g = []; for (let i = 0; i < L.length; i += 40) g.push(`union([${L.slice(i, i + 40).join(',')}])`); return `${g.length > 1 ? `union([${g.join(',')}])` : g[0]}${cuts.map((c) => ` | cut(${c})`).join('')} | remesh(${voxel}) | smooth(80)`; };
    const key = join(root, '../kit/cache', 'clay_' + createHash('sha1').update(src(11)).digest('hex').slice(0, 14) + '.txt'); if (existsSync(key)) return src(+readFileSync(key));
    for (let q = 11; q < 700; q += 23) { const t = join(tmpdir(), 'clay' + process.pid); writeFileSync(t + '.sculta', 'a_a = ' + src(q)); try { execFileSync('node', [process.env.SCULTA, 'eval', '--strict', '--scene', '--out', t + '.glb', t + '.sculta'], { stdio: 'pipe' }); writeFileSync(key, '' + q); return src(q); } catch (e) { const m = (e.stderr + '' + e.stdout); if (!/APPROX|manifold|invariant/i.test(m)) throw new Error(m.slice(0, 500)); } }
    throw new Error('no exact union found');
  }
}
export const cutBall = (x, y, z, rx, ry, rz) => `sphere(1,segs=14,rings=9)|scale(${f(rx)},${f(rz)},${f(ry)})|move(${f(x)},${f(-z)},${f(y)})`;
export const MATN = ['hide', 'fin', 'horn', 'eye', 'gum', 'shell', 'coat', 'skin', 'hair', 'brass', 'cloth', 'wall', 'conc', 'metal', 'stone', 'glow'];
export class Out { constructor() { this.s = []; this.n = {}; } p(group, mat, e) { if (!MATN.includes(mat)) throw new Error(mat); const i = this.n[group] = (this.n[group] ?? -1) + 1, c = .2 + MATN.indexOf(mat) * .04; this.s.push(`${group}_${i} = (${e}) | mat("${mat}",color=(${c.toFixed(2)},0.4,0.4))`); return this; } save(name) { writeFileSync(join(root, 'models', name + '.sculta'), `# Written by the clay tools in tools/. Z up, +Y forward, metres.\n` + this.s.join('\n') + '\n'); } }
export const sheet = (rows, t) => `sheet([${rows.map((r) => `[${r.map((p) => `(${f(p[0])},${f(-p[2])},${f(p[1])})`).join()}]`).join()}],t=${t}) | smooth(70)`;
export const tube = (P, r, segs = 8) => `tube([${P.map((p) => `(${f(p[0])},${f(-p[2])},${f(p[1])})`).join()}],r=${f(r)},segs=${segs}) | smooth(60)`;

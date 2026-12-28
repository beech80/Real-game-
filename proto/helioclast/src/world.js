// Collision world: boxes, vertical cylinders and tori (as sphere rings) built from data/arena.json.
import { clamp, sub, dot, len } from './vec.js';
export function buildWorld(A) {
  const boxes = [], cyls = [], balls = [];
  for (const [m, x, y, z, q, s] of A.place) for (const c of A.colliders[m] || []) {
    const rot = (px, pz) => q % 2 ? [pz, -px] : [px, pz];
    if (c[0] === 'box') { const a = rot(c[1] * s, c[3] * s), b = rot(c[4] * s, c[6] * s); boxes.push([x + Math.min(a[0], b[0]), y + c[2] * s, z + Math.min(a[1], b[1]), x + Math.max(a[0], b[0]), y + c[5] * s, z + Math.max(a[1], b[1])]); }
    else if (c[0] === 'cyl') cyls.push([x + c[1] * s, y + c[2] * s, z + c[3] * s, c[4] * s, c[5] * s]);
    else for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2, u = Math.cos(a) * c[4] * s; balls.push([x + (q % 2 ? 0 : u), y + Math.sin(a) * c[4] * s, z + (q % 2 ? u : 0), c[5] * s]); }
  }
  const W = { boxes, cyls, balls };
  // push a sphere out of everything; returns the contact normal or null
  W.push = (p, r) => {
    let hit = null;
    for (const b of boxes) {
      if (p[0] < b[0] - r || p[0] > b[3] + r || p[1] < b[1] - r || p[1] > b[4] + r || p[2] < b[2] - r || p[2] > b[5] + r) continue;
      const q = [clamp(p[0], b[0], b[3]), clamp(p[1], b[1], b[4]), clamp(p[2], b[2], b[5])], d = sub(p, q), l = len(d);
      if (l > r) continue;
      if (l > 1e-6) { const k = (r - l) / l; hit = [d[0] / l, d[1] / l, d[2] / l]; p[0] += d[0] * k; p[1] += d[1] * k; p[2] += d[2] * k; }
      else { const e = [p[0] - b[0], b[3] - p[0], p[1] - b[1], b[4] - p[1], p[2] - b[2], b[5] - p[2]], i = e.indexOf(Math.min(...e)), ax = i >> 1, sg = i & 1 ? 1 : -1; p[ax] += sg * (e[i] + r); hit = [0, 0, 0]; hit[ax] = sg; }
    }
    for (const c of cyls) {
      const dy = clamp(p[1], c[1], c[1] + c[4]), dx = p[0] - c[0], dz = p[2] - c[2], h = Math.hypot(dx, dz) || 1e-6;
      if (Math.abs(p[1] - dy) > r || h > c[3] + r) continue;
      if (p[1] === dy || h > c[3]) { const k = (c[3] + r) / h; p[0] = c[0] + dx * k; p[2] = c[2] + dz * k; hit = [dx / h, 0, dz / h]; } else { const s = p[1] > dy ? 1 : -1; p[1] = dy + s * r; hit = [0, s, 0]; }
    }
    for (const b of balls) { const d = sub(p, b), l = len(d) || 1e-6, R = b[3] + r; if (l < R) { hit = [d[0] / l, d[1] / l, d[2] / l]; for (let i = 0; i < 3; i++) p[i] = b[i] + hit[i] * R; } }
    return hit;
  };
  // distance along a unit ray to the first solid (or max)
  W.ray = (o, d, max) => {
    let best = max;
    for (const b of boxes) { let t0 = 0, t1 = best, ok = true; for (let i = 0; i < 3 && ok; i++) { if (Math.abs(d[i]) < 1e-8) { if (o[i] < b[i] || o[i] > b[i + 3]) ok = false; continue; } let a = (b[i] - o[i]) / d[i], c = (b[i + 3] - o[i]) / d[i]; if (a > c) [a, c] = [c, a]; if (a > t0) t0 = a; if (c < t1) t1 = c; if (t0 > t1) ok = false; } if (ok) best = t0; }
    for (const c of cyls) { const ox = o[0] - c[0], oz = o[2] - c[2], a = d[0] * d[0] + d[2] * d[2], bb = ox * d[0] + oz * d[2], cc = ox * ox + oz * oz - c[3] * c[3]; if (a > 1e-9) { const D = bb * bb - a * cc; if (D >= 0) { const t = Math.max(0, (-bb - Math.sqrt(D)) / a), y = o[1] + d[1] * t; if ((-bb + Math.sqrt(D)) / a > 0 && t < best && y > c[1] && y < c[1] + c[4]) best = t; } }
      for (const y of [c[1], c[1] + c[4]]) if (Math.abs(d[1]) > 1e-8) { const t = (y - o[1]) / d[1]; if (t > 0 && t < best) { const X = ox + d[0] * t, Z = oz + d[2] * t; if (X * X + Z * Z < c[3] * c[3]) best = t; } } }
    for (const b of balls) { const t = hitSphere(o, d, b, b[3]); if (t !== null && t < best) best = t; }
    return best;
  };
  W.clear = (a, b) => { const d = sub(b, a), l = len(d); return l < 1e-6 || W.ray(a, [d[0] / l, d[1] / l, d[2] / l], l) >= l - 1e-6; };
  return W;
}
export function hitSphere(o, d, c, r) { const m = sub(o, c), b = dot(m, d), q = dot(m, m) - r * r; if (q > 0 && b > 0) return null; const D = b * b - q; return D < 0 ? null : Math.max(0, -b - Math.sqrt(D)); }
export function slipCurve(P, n = 240) { // closed Catmull-Rom, sampled
  const o = []; for (let i = 0; i < n; i++) { const u = i / n * P.length, k = Math.floor(u), t = u - k, g = (j) => P[(k + j + P.length) % P.length], a = g(-1), b = g(0), c = g(1), d = g(2); o.push([0, 1, 2].map((q) => .5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t))); } return o;
}

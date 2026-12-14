// Pure echo maths for UNDERSONG P1: no DOM, no three.js. Used by the game and by tests/echo.test.mjs.
// Honest echo rule: delay = 2 * distance / c. Nothing else sets a delay.
export const delayFor = (d, c) => (2 * d) / c;

const hyp = Math.hypot;

// Pointed-arch vault. k = centre offset of each arc; half the vault is a circle of radius r = hw + k
// whose centre sits on the opposite side of the springline.
export function vaultParams(room) {
  const hw = room.width / 2, rise = room.apex - room.wallHeight;
  const k = (rise * rise - hw * hw) / (2 * hw);
  return { hw, rise, k, r: hw + k, h0: room.wallHeight };
}
export function archHeight(room, z) {
  const v = vaultParams(room);
  const az = Math.min(Math.abs(z), v.hw);
  return v.h0 + Math.sqrt(Math.max(0, v.r * v.r - (az + v.k) * (az + v.k)));
}

// Cast one ray (unit dir) against the analytic room. Returns { t, material, surface } or null.
export function castRay(room, o, d) {
  const L = room.length, v = vaultParams(room), hw = v.hw;
  let best = null;
  const take = (t, material, surface) => { if (t > 1e-4 && (!best || t < best.t)) best = { t, material, surface }; };
  // floor
  if (d[1] < -1e-9) {
    const t = -o[1] / d[1], x = o[0] + d[0] * t, z = o[2] + d[2] * t;
    if (x >= 0 && x <= L && Math.abs(z) <= hw) take(t, 'stone', 'floor');
  }
  // end walls (profile = rectangle + pointed arch); the rose window is glass
  if (Math.abs(d[0]) > 1e-9) {
    for (const X of [0, L]) {
      const t = (X - o[0]) / d[0];
      if (t <= 0) continue;
      const y = o[1] + d[1] * t, z = o[2] + d[2] * t;
      if (Math.abs(z) <= hw && y >= 0 && y <= archHeight(room, z)) {
        const g = room.glass;
        const isGlass = X === L && Math.hypot(z - g.center[1], y - g.center[0]) <= g.radius;
        take(t, isGlass ? 'glass' : 'stone', X === L ? 'endwall-far' : 'endwall-near');
      }
    }
  }
  // side walls
  if (Math.abs(d[2]) > 1e-9) {
    for (const s of [-1, 1]) {
      const t = (s * hw - o[2]) / d[2];
      if (t <= 0) continue;
      const x = o[0] + d[0] * t, y = o[1] + d[1] * t;
      if (x >= 0 && x <= L && y >= 0 && y <= v.h0) take(t, 'stone', 'sidewall');
    }
  }
  // vault: two circular arcs in the (z,y) plane, extruded along x
  for (const s of [-1, 1]) {
    const zc = -s * v.k, yc = v.h0;
    const oz = o[2] - zc, oy = o[1] - yc, dz = d[2], dy = d[1];
    const a = dz * dz + dy * dy;
    if (a < 1e-12) continue;
    const b = oz * dz + oy * dy, c = oz * oz + oy * oy - v.r * v.r;
    const disc = b * b - a * c;
    if (disc < 0) continue;
    const t = (-b + Math.sqrt(disc)) / a;
    if (t <= 0) continue;
    const x = o[0] + d[0] * t, y = o[1] + d[1] * t, z = o[2] + d[2] * t;
    if (x >= 0 && x <= L && y >= v.h0 - 1e-6 && z * s >= -1e-6) take(t, 'stone', 'vault');
  }
  // columns (vertical cylinders up to the vault)
  for (const [cx, cz] of room.columns) {
    const ox = o[0] - cx, oz = o[2] - cz, a = d[0] * d[0] + d[2] * d[2];
    if (a < 1e-12) continue;
    const b = ox * d[0] + oz * d[2], c = ox * ox + oz * oz - room.columnRadius * room.columnRadius;
    const disc = b * b - a * c;
    if (disc < 0) continue;
    const t = (-b - Math.sqrt(disc)) / a;
    const y = o[1] + d[1] * t;
    if (t > 0 && y >= 0 && y <= archHeight(room, cz)) take(t, 'stone', 'column');
  }
  // bell (sphere stand-in for the lathe bell)
  {
    const bl = room.bell, ox = o[0] - bl.center[0], oy = o[1] - bl.center[1], oz = o[2] - bl.center[2];
    const b = ox * d[0] + oy * d[1] + oz * d[2], c = ox * ox + oy * oy + oz * oz - bl.radius * bl.radius;
    const disc = b * b - c;
    if (disc >= 0) take(-b - Math.sqrt(disc), 'bronze', 'bell');
  }
  return best;
}

export function fibonacciDirections(n) {
  const out = [], ga = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < n; i++) {
    const y = 1 - (2 * (i + 0.5)) / n, r = Math.sqrt(1 - y * y), th = ga * i;
    out.push([Math.cos(th) * r, y, Math.sin(th) * r]);
  }
  return out;
}

const norm3 = (v) => { const l = hyp(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };

// The ray set: a Fibonacci sphere, the six axis rays, and "probe" rays aimed at the small features
// (bell, rose window, columns) that a sparse sphere would miss. Probes stand in for denser sampling.
export function buildRays(room, origin, count = 96, probeWeight = 3) {
  const w = (4 * Math.PI) / count, rays = fibonacciDirections(count).map((dir) => ({ dir, w, kind: 'sphere' }));
  for (const dir of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) rays.push({ dir, w: probeWeight * w, kind: 'axis' });
  const aim = (p, kind) => rays.push({ dir: norm3([p[0] - origin[0], p[1] - origin[1], p[2] - origin[2]]), w: probeWeight * w, kind });
  aim(room.bell.center, 'probe-bell');
  aim([room.length, room.glass.center[0], room.glass.center[1]], 'probe-glass'); // glass.center = [y, z]
  for (const [cx, cz] of room.columns) aim([cx, origin[1], cz], 'probe-column');
  return rays;
}

export function castAll(room, origin, rays) {
  const hits = [];
  for (const r of rays) {
    const h = castRay(room, origin, r.dir);
    if (h) hits.push({ d: h.t, material: h.material, surface: h.surface, dir: r.dir, w: r.w, kind: r.kind });
  }
  return hits;
}

const sector = (v) => {
  const ax = Math.abs(v[0]), ay = Math.abs(v[1]), az = Math.abs(v[2]);
  if (ax >= ay && ax >= az) return v[0] >= 0 ? '+x' : '-x';
  if (ay >= az) return v[1] >= 0 ? '+y' : '-y';
  return v[2] >= 0 ? '+z' : '-z';
};

// Group hits by (material, distance bin, direction sector). The group's distance is its NEAREST hit,
// so the echo's delay is exactly 2 * d / c for a distance a ray really measured.
export function groupHits(hits, binSize = 2) {
  const map = new Map();
  for (const h of hits) {
    const bin = Math.floor(h.d / binSize), sec = sector(h.dir), key = `${h.material}|${bin}|${sec}`;
    let g = map.get(key);
    if (!g) { g = { material: h.material, bin, sector: sec, d: h.d, weight: 0, count: 0, sum: [0, 0, 0], surfaces: new Set() }; map.set(key, g); }
    g.d = Math.min(g.d, h.d); g.weight += h.w; g.count++;
    g.sum[0] += h.dir[0] * h.w; g.sum[1] += h.dir[1] * h.w; g.sum[2] += h.dir[2] * h.w;
    g.surfaces.add(h.surface);
  }
  return [...map.values()].map((g) => ({ material: g.material, bin: g.bin, sector: g.sector, d: g.d, weight: g.weight, count: g.count, dir: norm3(g.sum), surfaces: [...g.surfaces] }));
}

// Voice at most `max` echoes: the nearest group, the farthest substantial group, the best of each
// material, then nearest-and-largest (score = weight / distance) until full. Returned sorted by delay.
export function selectEchoes(groups, max = 8) {
  if (!groups.length) return [];
  const score = (g) => g.weight / Math.max(g.d, 1);
  const chosen = new Set(), add = (g) => { if (g && chosen.size < max) chosen.add(g); };
  const byD = [...groups].sort((a, b) => a.d - b.d);
  add(byD[0]);
  const mean = groups.reduce((s, g) => s + g.weight, 0) / groups.length;
  add([...byD].reverse().find((g) => g.weight >= mean));
  for (const m of ['glass', 'bronze', 'stone']) add([...groups].filter((g) => g.material === m).sort((a, b) => score(b) - score(a))[0]);
  for (const g of [...groups].sort((a, b) => score(b) - score(a))) add(g);
  return [...chosen].sort((a, b) => a.d - b.d);
}

export function computeEchoes(room, origin, opts) {
  const { c, count = 96, binSize = 2, maxVoices = 8, probeWeight = 3 } = opts;
  const rays = buildRays(room, origin, count, probeWeight);
  const hits = castAll(room, origin, rays);
  const groups = groupHits(hits, binSize);
  const picked = selectEchoes(groups, maxVoices);
  const maxW = Math.max(...picked.map((g) => g.weight), 1e-9);
  return {
    rays: rays.length, hits: hits.length, groups: groups.length,
    echoes: picked.map((g) => ({ material: g.material, distance: g.d, delay: delayFor(g.d, c), dir: g.dir, size: g.weight / maxW, count: g.count, surfaces: g.surfaces })),
  };
}

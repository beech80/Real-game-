// LIGHTWELL simulation: pure logic, no DOM, no three.js. Z-up, metres, seconds. Fixed 60 Hz step, seeded.
export function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function buildColumns(well) {
  const cols = [], hx = well.sizeX / 2, hy = well.sizeY / 2, hang = well.hang;
  const add = (wall, lat) => {
    let x, y, nx, ny;
    if (wall === 'N') { x = lat; y = hy - hang; nx = 0; ny = -1; }
    else if (wall === 'S') { x = lat; y = -hy + hang; nx = 0; ny = 1; }
    else if (wall === 'L') { x = -hx + hang; y = lat; nx = 1; ny = 0; }
    else { x = hx - hang; y = lat; nx = -1; ny = 0; }
    cols.push({ id: cols.length, wall, lat, x, y, nx, ny });
  };
  for (const l of well.endColumns) add('N', l);
  for (const l of well.endColumns) add('S', l);
  for (const l of well.sideColumns) add('L', l);
  for (const l of well.sideColumns) add('R', l);
  return cols;
}

export const fallDelay = (fall, startDepth, wellDepth) =>
  Math.sqrt((2 * (wellDepth - startDepth)) / fall.g) + wellDepth / fall.speedOfSound;

const r4 = (v) => Math.round(v * 10000) / 10000;

export class Sim {
  constructor(cfg, opts = {}) {
    this.cfg = cfg; this.columns = buildColumns(cfg.well); this.listeners = []; this.opts = opts;
    this.thumbWall = 'S'; this.stress = !!opts.stress; this.runIndex = 0;
    this.reset(opts.seed ?? 1);
  }
  on(fn) { this.listeners.push(fn); }
  emit(e, data) {
    const ev = { t: r4(this.time), e, ...data };
    this.log.push(ev);
    for (const l of this.listeners) l(ev);
    return ev;
  }
  reset(seed) {
    this.seed = seed; this.rng = mulberry32(seed); this.fx = mulberry32(seed * 7919 + 13);
    this.tick = 0; this.time = 0; this.phase = 'ready'; this.lives = this.cfg.lives; this.score = 0;
    this.dropped = 0; this.bestChain = 0; this.zombies = []; this.nextId = 1; this.nextChain = 1;
    this.log = []; this.queue = []; this.nextWave = 1; this.wavesEnabled = true; this.shots = 0;
    this.chains = new Map(); this.overAt = null;
    const o = this.cfg.opening;
    this.markedId = null;
    for (const d of o.left.depths) { const z = this.spawn('climber', this.colAt(o.left.wall, o.left.lat), d); if (this.markedId === null) this.markedId = z.id; }
    for (const d of o.right.depths) this.spawn('climber', this.colAt(o.right.wall, o.right.lat), d);
    if (this.stress) { this.phase = 'running'; }
  }
  colAt(wall, lat) { return this.columns.find((c) => c.wall === wall && c.lat === lat).id; }
  start() { if (this.phase === 'ready') { this.phase = 'running'; this.emit('start', {}); } }
  setThumbWall(w) { this.thumbWall = w; }

  spawn(type, colId, depth, extra = {}) {
    const t = this.cfg.zombies[type], c = this.columns[colId];
    const z = {
      id: this.nextId++, type, col: colId, wall: c.wall, lat: c.lat, x: c.x, y: c.y, nx: c.nx, ny: c.ny,
      depth, prevDepth: depth, state: 'climb', hp: t.hp, speed: t.speed * (extra.speedMult ?? 1),
      grabT: 0, link: 0, chain: null, knock: false, fallStart: 0, fallT: 0, spin: 0, drift: 0, screeched: false,
      born: this.time,
    };
    this.zombies.push(z);
    this.emit('spawn', { id: z.id, type, col: colId, depth: r4(depth) });
    return z;
  }
  alive() { let n = 0; for (const z of this.zombies) if (z.state === 'climb' || z.state === 'grab') n++; return n; }

  // ---------- waves ----------
  waveDef(n) {
    const w = this.cfg.waves, e = this.cfg.endless;
    if (n <= w.length) return { ...w[n - 1], n, speedMult: 1 };
    const k = n - w.length, last = w[w.length - 1];
    return {
      n, start: e.firstStart + e.every * (k - 1),
      climbers: Math.round(last.climbers * Math.pow(e.growth, k)), sprinters: Math.round(last.sprinters * Math.pow(e.growth, k)),
      brutes: last.brutes + Math.floor(k / e.bruteEveryWaves), stack: e.stack,
      speedMult: 1 + Math.min(e.speedCap, e.speedPerWave * k),
    };
  }
  pickWall() {
    const w = this.cfg.well, walls = ['N', 'S', 'L', 'R'];
    const wt = walls.map((x) => (x === this.thumbWall ? w.thumbWallWeight : w.otherWallWeight));
    let r = this.rng() * wt.reduce((a, b) => a + b, 0);
    for (let i = 0; i < 4; i++) { r -= wt[i]; if (r <= 0) return walls[i]; }
    return 'L';
  }
  pickColumn() {
    const wall = this.pickWall(), cs = this.columns.filter((c) => c.wall === wall);
    return cs[Math.floor(this.rng() * cs.length)].id;
  }
  genWave(def) {
    const rng = this.rng, z = this.cfg.zombies, [lo, hi] = def.stack, stacks = [];
    let rem = def.climbers;
    while (rem > 0) { const s = Math.min(rem, lo + Math.floor(rng() * (hi - lo + 1))); stacks.push(Array(s).fill('climber')); rem -= s; }
    const order = stacks.map((_, i) => i);
    for (let b = 0; b < def.brutes; b++) {
      if (!stacks.length) { stacks.push([]); order.push(0); }
      const idx = order.splice(Math.floor(rng() * order.length), 1)[0] ?? 0;
      stacks[idx].splice(Math.floor(stacks[idx].length / 2), 0, 'brute');
      if (!order.length) for (let i = 0; i < stacks.length; i++) order.push(i);
    }
    const entries = stacks.map((types) => ({ types }));
    for (let s = 0; s < def.sprinters; s++) entries.push({ types: ['sprinter'] });
    for (let i = entries.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [entries[i], entries[j]] = [entries[j], entries[i]]; }
    entries.forEach((en, i) => {
      en.at = def.start + i * this.cfg.spawnStagger; en.col = this.pickColumn();
      en.depth = z.spawnDepthMin + rng() * (z.spawnDepthMax - z.spawnDepthMin); en.speedMult = def.speedMult; en.k = 0;
      this.queue.push(en);
    });
    this.emit('wave', { n: def.n, start: def.start, entries: entries.length });
  }
  updateWaves() {
    if (!this.wavesEnabled) return;
    for (;;) { const d = this.waveDef(this.nextWave); if (this.time + 1e-9 >= d.start) { this.genWave(d); this.nextWave++; } else break; }
  }
  processQueue() {
    const cap = this.cfg.zombies.maxAlive, sp = this.cfg.zombies.stackSpacing;
    while (this.queue.length && this.queue[0].at <= this.time + 1e-9 && this.alive() < cap) {
      const en = this.queue[0];
      while (en.k < en.types.length && this.alive() < cap) {
        const type = en.types[en.k]; let depth = en.depth + en.k * sp;
        for (const o of this.zombies) if (o.state === 'climb' && o.col === en.col) depth = Math.max(depth, o.depth + this.cfg.zombies[o.type].height + this.cfg.zombies.clearGap);
        this.spawn(type, en.col, depth, { speedMult: en.speedMult }); en.k++;
      }
      if (en.k >= en.types.length) this.queue.shift(); else break;
    }
  }
  stressTopUp() {
    const cap = this.cfg.zombies.maxAlive, z = this.cfg.zombies;
    while (this.alive() < cap) {
      const r = this.rng(), type = r < 0.1 ? 'brute' : r < 0.3 ? 'sprinter' : 'climber', col = this.pickColumn();
      let depth = z.spawnDepthMin + this.rng() * 14;
      for (const o of this.zombies) if (o.state === 'climb' && o.col === col) depth = Math.max(depth, o.depth + z[o.type].height + z.clearGap);
      this.spawn(type, col, depth);
    }
  }

  // ---------- tick ----------
  step() {
    if (this.phase === 'ready') return;
    const dt = this.cfg.sim.step;
    this.tick++; this.time = this.tick * dt;
    const over = this.phase === 'over';
    if (!over) { if (this.stress) this.stressTopUp(); else { this.updateWaves(); this.processQueue(); } }
    for (const z of this.zombies) z.prevDepth = z.depth;
    if (!over) { this.moveClimbers(dt); this.updateGrabs(dt); }
    this.updateFalls(dt);
    const rd = this.cfg.fall.removeDepth;
    if (this.zombies.some((z) => z.state === 'falling' && z.depth > rd)) this.zombies = this.zombies.filter((z) => !(z.state === 'falling' && z.depth > rd));
  }
  moveClimbers(dt) {
    const byCol = new Map(), zc = this.cfg.zombies;
    for (const z of this.zombies) if (z.state === 'climb') { let a = byCol.get(z.col); if (!a) byCol.set(z.col, (a = [])); a.push(z); }
    for (const arr of byCol.values()) {
      arr.sort((a, b) => a.depth - b.depth || a.id - b.id);
      let prev = null;
      for (const z of arr) {
        let nd = z.depth - z.speed * dt;
        // no-contact rule: stop with `clearGap` metres of clear space behind the climber above; never pushed backward
        if (prev) nd = Math.max(nd, Math.min(z.depth, prev.depth + zc[prev.type].height + zc.clearGap));
        z.depth = nd;
        if (z.type === 'sprinter' && !z.screeched && nd <= zc.sprinterScreechDepth) { z.screeched = true; this.emit('screech', { id: z.id }); }
        if (nd <= this.cfg.grab.rimDepth) {
          z.depth = this.cfg.grab.rimDepth; z.state = 'grab'; z.grabT = 0;
          this.emit('grab', { id: z.id, col: z.col });
        } else prev = z;
      }
    }
  }
  updateGrabs(dt) {
    for (const z of this.zombies) {
      if (z.state !== 'grab') continue;
      z.grabT += dt;
      if (z.grabT + 1e-9 >= this.cfg.grab.duration) {
        this.startFall(z, null, true);
        if (this.stress) { this.emit('lifeLost', { id: z.id, lives: this.lives }); continue; }
        this.lives--;
        this.emit('lifeLost', { id: z.id, lives: this.lives });
        if (this.lives <= 0 && this.phase === 'running') {
          this.phase = 'over'; this.overAt = this.time;
          this.emit('over', { held: r4(this.time), dropped: this.dropped, bestChain: this.bestChain, score: this.score });
        }
      }
    }
  }
  startFall(z, chain, shove = false) {
    const f = this.cfg.fall;
    z.state = 'falling'; z.fallStart = z.depth; z.fallT = 0; z.chain = chain; z.link = chain ? chain.links : 0; z.knock = !shove;
    z.spin = (f.spinMin + this.fx() * (f.spinMax - f.spinMin)) * (this.fx() < 0.5 ? -1 : 1);
    z.drift = this.fx() * f.driftMax;
    const delay = fallDelay(f, z.depth, this.cfg.well.depth);
    if (!shove) this.dropped++;
    this.emit('fall', { id: z.id, type: z.type, depth: r4(z.depth), link: z.link, shove });
    this.emit('thud', { id: z.id, depth: r4(z.depth), delay, at: r4(this.time + delay) });
  }
  updateFalls(dt) {
    const f = this.cfg.fall, g = f.g;
    for (const z of this.zombies) {
      if (z.state !== 'falling') continue;
      const prev = z.depth; z.fallT += dt; z.depth = z.fallStart + 0.5 * g * z.fallT * z.fallT;
      if (!z.knock || !z.chain) continue;
      const cand = [];
      for (const o of this.zombies) {
        if (o.state !== 'climb' || o.wall !== z.wall || Math.abs(o.lat - z.lat) > f.knockLateral) continue;
        if (o.depth >= prev - 0.03 && o.depth <= z.depth) cand.push(o);
      }
      cand.sort((a, b) => a.depth - b.depth || a.id - b.id);
      for (const o of cand) {
        const ch = z.chain;
        if (o.type === 'brute' && ch.mass < f.bruteStopMass) {
          z.knock = false; this.emit('bounce', { id: z.id, brute: o.id, mass: ch.mass, links: ch.links }); break;
        }
        ch.mass += o.type === 'brute' ? f.bruteAddMass : 1; ch.links++;
        this.score += this.cfg.score.perLink * ch.links;
        this.emit('knock', { id: o.id, by: z.id, chain: ch.id, link: ch.links, mass: ch.mass, depth: r4(o.depth) });
        this.startFall(o, ch);
        this.noteChain(ch);
      }
    }
  }
  noteChain(ch) {
    if (ch.links > this.bestChain) this.bestChain = ch.links;
    if (ch.links >= 2) this.emit('chain', { chain: ch.id, links: ch.links, x: ch.x, y: ch.y, depth: ch.depth, col: ch.col });
  }

  // ---------- shooting ----------
  geom(z) {
    const t = this.cfg.zombies[z.type], hr = t.headR, up = this.cfg.zombies.handsUp, alongX = z.wall === 'L' || z.wall === 'R';
    const torsoLen = t.height - 2 * hr, armLen = up + 0.5, armOff = t.width / 2 - 0.07;
    const box = (lat, thick, wid, zTop, len) => ({
      c: [z.x + (alongX ? 0 : lat), z.y + (alongX ? lat : 0), -(zTop + len / 2)],
      h: alongX ? [thick / 2, wid / 2, len / 2] : [wid / 2, thick / 2, len / 2],
    });
    // hitboxes: head sphere, torso box, two raised arm boxes (arms and torso are the "body" part)
    return {
      head: { c: [z.x, z.y, -(z.depth + hr)], r: hr },
      body: box(0, t.thickness, t.width, z.depth + 2 * hr, torsoLen),
      arms: [box(-armOff, t.thickness * 0.5, 0.14, z.depth - up, armLen), box(armOff, t.thickness * 0.5, 0.14, z.depth - up, armLen)],
    };
  }
  raycast(o, d) {
    let best = null;
    for (const z of this.zombies) {
      if (z.state !== 'climb' && z.state !== 'grab') continue;
      const g = this.geom(z), cand = [];
      const th = raySphere(o, d, g.head.c, g.head.r); if (th !== null) cand.push({ t: th, part: 'head' });
      for (const bx of [g.body, ...g.arms]) { const tb = rayBox(o, d, bx.c, bx.h); if (tb !== null) cand.push({ t: tb, part: 'body' }); }
      for (const c of cand) if (!best || c.t < best.t) best = { t: c.t, zombie: z, part: c.part };
    }
    if (best) best.point = [o[0] + d[0] * best.t, o[1] + d[1] * best.t, o[2] + d[2] * best.t];
    return best;
  }
  // assist = {zombie, part, point} chosen by aim.js; only used when the raw ray misses
  shoot(o, d, assist) {
    this.shots++;
    let hit = this.raycast(o, d), assisted = false;
    if (!hit && assist) { hit = { zombie: assist.zombie, part: assist.part, point: assist.point }; assisted = true; }
    if (!hit) return { hit: false, point: [o[0] + d[0] * 70, o[1] + d[1] * 70, o[2] + d[2] * 70] };
    const res = this.hitZombie(hit.zombie, hit.part, hit.point);
    return { hit: true, assisted, part: hit.part, point: hit.point, zombie: hit.zombie, ...res };
  }
  hitZombie(z, part, point) {
    const zc = this.cfg.zombies, wasGrab = z.state === 'grab';
    const dmg = wasGrab ? 99 : part === 'head' ? zc.headDamage : zc.bodyDamage;
    z.hp -= dmg;
    const killed = z.hp <= 0;
    this.emit('hit', { id: z.id, type: z.type, part, dmg, hp: Math.max(0, z.hp), killed, grab: wasGrab, p: point ? point.map(r4) : null });
    if (!killed) return { killed: false };
    const chain = { id: this.nextChain++, links: 1, mass: 0, x: z.x, y: z.y, depth: z.depth, col: z.col };
    this.chains.set(chain.id, chain);
    const gain = this.cfg.score.perLink + (part === 'head' ? this.cfg.score.head : 0);
    this.score += gain;
    if (this.bestChain < 1) this.bestChain = 1;
    this.emit('kill', { id: z.id, type: z.type, part, chain: chain.id, link: 1, gain, depth: r4(z.depth), x: z.x, y: z.y });
    this.startFall(z, chain);
    return { killed: true, chain };
  }

  // test/hook helper: replace the world with a scripted column; waves off
  scenario(list, o = {}) {
    this.zombies = []; this.queue = []; this.log = []; this.wavesEnabled = !!o.waves; this.nextId = 1; this.nextChain = 1;
    this.tick = 0; this.time = 0; this.phase = 'running'; this.lives = this.cfg.lives; this.score = 0; this.dropped = 0; this.bestChain = 0;
    this.chains = new Map(); this.rng = mulberry32(this.seed); this.fx = mulberry32(this.seed * 7919 + 13);
    const out = [];
    for (const s of list) out.push(this.spawn(s.type, s.col ?? this.colAt(s.wall ?? 'L', s.lat ?? 0), s.depth).id);
    return out;
  }
}

export function raySphere(o, d, c, r) {
  const ox = o[0] - c[0], oy = o[1] - c[1], oz = o[2] - c[2];
  const b = ox * d[0] + oy * d[1] + oz * d[2], cc = ox * ox + oy * oy + oz * oz - r * r, disc = b * b - cc;
  if (disc < 0) return null;
  const s = Math.sqrt(disc); let t = -b - s; if (t < 0) t = -b + s;
  return t >= 0 ? t : null;
}
export function rayBox(o, d, c, h) {
  let t0 = 0, t1 = Infinity;
  for (let i = 0; i < 3; i++) {
    const lo = c[i] - h[i], hi = c[i] + h[i];
    if (Math.abs(d[i]) < 1e-12) { if (o[i] < lo || o[i] > hi) return null; continue; }
    let a = (lo - o[i]) / d[i], b = (hi - o[i]) / d[i]; if (a > b) [a, b] = [b, a];
    t0 = Math.max(t0, a); t1 = Math.min(t1, b); if (t0 > t1) return null;
  }
  return t0;
}

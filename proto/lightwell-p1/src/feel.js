// Pure feel/gun logic: fire-rate cap + tap buffer + magazine, hit-stop limiter, trauma, thud limiter.
export class Gun {
  constructor(c) { this.c = c; this.reset(); }
  reset() { this.ammo = this.c.magazine; this.last = -1e9; this.reloading = false; this.reloadEnd = 0; this.queued = null; this.spread = this.c.spreadBase; this.t = 0; this.shotLog = []; }
  _fire(now, kind, x, y) {
    this.last = now;
    const spread = kind === 'tap' ? 0 : this.spread;
    if (kind !== 'tap') this.spread = Math.min(this.c.spreadMax, this.spread + this.c.spreadPerShot);
    this.ammo--; this.shotLog.push(now);
    let reload = false;
    if (this.ammo <= 0) { this.reloading = true; this.reloadEnd = now + this.c.reloadSeconds * 1000; this.queued = null; reload = true; }
    return { fired: true, kind, x, y, spread, reload };
  }
  tap(now, x, y) {
    if (this.reloading) return { dry: true };
    const gap = now - this.last;
    if (gap >= this.c.minGapMs) return this._fire(now, 'tap', x, y);
    if (gap >= this.c.minGapMs - this.c.tapBufferMs && !this.queued) { this.queued = { x, y }; return { queued: true }; }
    return { dropped: true };
  }
  hold(now, x, y) {
    if (this.reloading) return null;
    const interval = Math.max(1000 / this.c.holdRate, this.c.minGapMs);
    return now - this.last >= interval ? this._fire(now, 'hold', x, y) : null;
  }
  // returns list of shots that become due (queued tap)
  update(now) {
    const out = [];
    this.spread = Math.max(this.c.spreadBase, this.spread - this.c.spreadRecover * Math.max(0, now - this.t) / 1000); this.t = now;
    if (this.reloading && now >= this.reloadEnd) { this.reloading = false; this.ammo = this.c.magazine; out.push({ reloaded: true }); }
    if (this.queued && !this.reloading && now - this.last >= this.c.minGapMs) { const q = this.queued; this.queued = null; out.push(this._fire(now, 'tap', q.x, q.y)); }
    return out;
  }
}

export class HitStop {
  constructor(f) { this.f = f; this.remaining = 0; this.grants = []; this.total = 0; this.log = []; }
  request(ms, now, why = '') {
    this.grants = this.grants.filter((g) => now - g.t < 1000);
    const used = this.grants.reduce((a, g) => a + g.ms, 0);
    const g = Math.max(0, Math.min(ms, this.f.hitstopCapMs - used));
    if (g > 0) { this.grants.push({ t: now, ms: g }); this.remaining += g; this.total += g; }
    this.log.push({ t: now, ask: ms, granted: g, why });
    return g;
  }
  consume(dtSec) { const used = Math.min(this.remaining / 1000, dtSec); this.remaining = Math.max(0, this.remaining - used * 1000); return used; }
}

export class Trauma {
  constructor(f, calm) { this.f = f; this.calm = calm; this.v = 0; this.t = 0; this.kick = 0; }
  add(a) { if (!this.calm) this.v = Math.min(1, this.v + a); }
  addKick(deg) { if (!this.calm) this.kick = deg; }
  update(dt) { this.v = Math.max(0, this.v - this.f.traumaDecay * dt); this.t += dt; this.kick = Math.max(0, this.kick - (dt * 1000 / 90) * (this.f.kickDegHint || 0.35)); }
  offset() {
    if (this.calm) return { x: 0, y: 0, rot: 0 };
    const q = this.v * this.v, t = this.t;
    return { x: q * this.f.shakePx * Math.sin(t * 53) * Math.cos(t * 17), y: q * this.f.shakePx * Math.sin(t * 61 + 1.3) * Math.cos(t * 23), rot: q * this.f.shakeDeg * Math.sin(t * 47 + 2.1) };
  }
}

export class ThudLimiter {
  constructor(perSec) { this.max = perSec; this.arr = []; }
  accept(arrival) {
    let n = 0; for (const a of this.arr) if (Math.abs(a - arrival) < 1) n++;
    if (n >= this.max) return false;
    this.arr.push(arrival); if (this.arr.length > 200) this.arr.shift(); return true;
  }
}

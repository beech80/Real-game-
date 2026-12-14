// Port of knowledge/specs/interactable.md. Must pass interop/test_vectors/interactable.json (tests/vectors.mjs).
export const smoothstep = (p) => p * p * (3 - 2 * p);

export class Interactable {
  constructor(cfg) {
    this.range = cfg.interact_range_m;
    this.seconds = cfg.open_seconds;
    this.amount = cfg.open_amount;
    this.autoClose = cfg.auto_close_seconds || 0;
    this.locked = !!cfg.locked;
    this.state = 'closed';
    this.progress = 0;
    this.openTime = 0;
  }
  get angle() { return this.amount * smoothstep(this.progress); }
  interact(distance) {
    if (distance > this.range) return ['out_of_range'];
    if (this.locked) return ['locked'];
    if (this.state === 'closed') { this.state = 'opening'; return ['open_started']; }
    if (this.state === 'open') { this.state = 'closing'; return ['close_started']; }
    return ['ignored_busy'];
  }
  tick(dt) {
    if (this.state === 'opening') {
      this.progress = Math.min(1, this.progress + dt / this.seconds);
      if (this.progress >= 1) { this.state = 'open'; this.openTime = 0; return ['opened']; }
    } else if (this.state === 'closing') {
      this.progress = Math.max(0, this.progress - dt / this.seconds);
      if (this.progress <= 0) { this.state = 'closed'; return ['closed']; }
    } else if (this.state === 'open' && this.autoClose > 0) {
      this.openTime += dt;
      if (this.openTime >= this.autoClose) { this.state = 'closing'; return ['close_started']; }
    }
    return [];
  }
}

export function runVectors(data) {
  const fails = [];
  for (const c of data.cases) {
    const it = new Interactable(c.config);
    c.steps.forEach((st, i) => {
      const ev = st.op === 'interact' ? it.interact(st.distance) : it.tick(st.dt);
      const e = st.expect;
      const ok = it.state === e.state && Math.abs(it.progress - e.progress) <= data.tolerance &&
        JSON.stringify(ev) === JSON.stringify(e.events) && (e.angle === undefined || Math.abs(it.angle - e.angle) <= data.tolerance);
      if (!ok) fails.push(`${c.name} step ${i}: expected ${JSON.stringify(e)} got ${JSON.stringify({ state: it.state, progress: it.progress, angle: it.angle, events: ev })}`);
    });
  }
  return fails;
}

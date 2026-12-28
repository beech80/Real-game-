// HELIOCLAST rules: pilots, bots, machines, boss, modes. Pure and deterministic (seeded); emits events for the presentation layer.
import { add, sub, mul, mad, dot, len, norm, dist, clamp, lerp, fwd, right, wrap, angles, rng } from './vec.js';
import { buildWorld, hitSphere, slipCurve } from './world.js';
export const ME = 0;
export function createSim(G, A, opt) {
  const R = rng(opt.seed ?? 1), W = opt.world || buildWorld(A), slip = slipCurve(A.slip), mode = opt.mode, M = G.modes[mode], skill = G.bots[opt.skill || 'veteran'], F = G.flight, H = G.heat;
  const S = { mode, t: 0, light: 0, over: null, ev: [], pilots: [], shots: [], lances: [], machines: [], boss: null, cells: G.cells.at.map((p) => ({ p, up: true, t: 0 })), team: [0, 0], wave: 0, waveT: 2.5, lives: M.lives || 0, upgrades: [], choice: null, slip, world: W, left: M.time || 0, first: false };
  let uid = 100; const ev = (k, o = {}) => S.ev.push({ k, ...o });
  const mk = (id) => ({ id, name: id === ME ? 'YOU' : G.names[(id - 1) % G.names.length], team: mode === 'tdm' ? (id % 2) : mode === 'ffa' ? id : 0, bot: id !== ME || !!opt.allBots, p: [0, 0, 0], v: [0, 0, 0], yaw: 0, pitch: 0, hp: 100, max: G.pilot.hp, heat: 0, coolT: 0, stall: 0, fire: 0, firing: false, locks: [], lockT: 0, lancing: false, boost: false, roll: 0, rollC: 0, rollD: 1, alive: false, dead: 0, inv: 0, hurt: 9, kills: 0, deaths: 0, score: 0, streak: 0, slipping: 0, flash: 0, mods: { dmg: 1, cool: 1, lance: 1, speed: 1, siphon: 0, boostHeat: 1 }, ai: { goal: null, T: null, see: 0, str: [0, 0, 0], strT: 0, ex: 0, ey: 0, errT: 0, trig: 0, lk: 0, seed: R() * 99 } });
  for (let i = 0; i < (M.pilots || 1); i++) S.pilots.push(mk(i));
  const foes = (p) => [...S.pilots.filter((q) => q.alive && q !== p && q.team !== p.team && q.inv <= 0), ...(p.team === 0 && mode === 'assault' ? [...S.machines, ...bossParts()] : [])];
  const bossParts = () => !S.boss ? [] : S.boss.hinges.some((h) => h.hp > 0) ? S.boss.hinges.filter((h) => h.hp > 0) : S.boss.core.hp > 0 ? [S.boss.core] : [];
  const rad = (q) => q.r || 1.15, zero = [0, 0, 0];
  function spawn(p) {
    let best = null, bs = -1; for (const s of A.spawns) { let d = 60; for (const q of S.pilots) if (q.alive && q.team !== p.team) d = Math.min(d, dist(q.p, s)); for (const m of S.machines) d = Math.min(d, dist(m.p, s)); d += R() * 14; if (d > bs) { bs = d; best = s; } }
    Object.assign(p, { p: [best[0] + R() * 4 - 2, best[1], best[2] + R() * 4 - 2], v: [0, 0, 0], hp: p.max, heat: 0, stall: 0, alive: true, inv: G.pilot.invuln, locks: [], lancing: false, roll: 0, hurt: 9, slipping: 0, flash: 0 });
    const a = angles(sub([0, best[1], mode === 'assault' ? -60 : 0], p.p)); p.yaw = a[0]; p.pitch = 0; ev('spawn', { id: p.id, p: [...p.p] });
  }
  S.pilots.forEach(spawn);
  function award(src, pts) { const p = S.pilots[src]; if (p) p.score += pts; }
  function killPilot(p, src) {
    p.alive = false; p.dead = G.pilot.respawn; p.deaths++; p.streak = 0; p.locks = []; ev('die', { id: p.id, by: src, p: [...p.p], v: [...p.v] });
    const k = S.pilots[src]; if (k && k !== p) { k.kills++; k.streak++; k.score += 100; if (mode === 'tdm') S.team[k.team]++; if (k.mods.siphon) k.hp = Math.min(k.max, k.hp + k.mods.siphon); ev('kill', { by: src, id: p.id, streak: k.streak, first: !S.first }); S.first = true; }
    if (mode === 'assault' && p.id === ME) { S.lives--; if (S.lives <= 0) end(false); }
  }
  function hurtPilot(p, d, src, from) {
    if (!p.alive || p.inv > 0 || p.roll > 0 || S.over) return false;
    if (src !== p.id && S.pilots[src]?.bot) d *= p.bot ? 1.15 : skill.dmg; else if (!S.pilots[src]) d *= skill.foe; // machines scale with the skill setting too
    p.hp -= d; p.hurt = 0; p.flash = 1; ev('hurt', { id: p.id, d, src, from: from && [...from] }); if (p.hp <= 0) killPilot(p, src); return true;
  }
  function boom(p, r, big = 0) { ev('boom', { p: [...p], r, big }); }
  function killMachine(m, src) {
    m.dead = true; award(src, m.score); if (S.pilots[src]) { S.pilots[src].kills++; const k = S.pilots[src]; if (k.mods.siphon) k.hp = Math.min(k.max, k.hp + k.mods.siphon); } ev('mkill', { by: src, type: m.type, p: [...m.p] }); boom(m.p, m.type === 'mine' ? 5 : m.type === 'needle' ? 5 : 10, m.type === 'mine' ? 0 : 1);
    if (m.type === 'censer') for (const q of S.machines) if (q.type === 'mine' && !q.dead && dist(q.p, m.p) < 40) { q.dead = true; award(src, 10); boom(q.p, 5); }
    if (m.type === 'mine' || m.type === 'censer') blast(m.p, m.type === 'mine' ? 7 : 9, m.dmg, src);
  }
  function blast(p, r, d, src) { for (const q of S.pilots) if (q.alive) { const l = dist(q.p, p); if (l < r) { hurtPilot(q, d * (1 - l / r * .6), src === q.id ? -1 : -1, p); q.v = mad(q.v, norm(sub(q.p, p)), 18); } } }
  // o: {pierce, from}
  function hit(q, d, src, dir, at, pierce) {
    if (q.id !== undefined && q.alive !== undefined) { const ok = hurtPilot(q, d, src, sub(at, mul(dir, 20))); ev('hit', { at: [...at], src, ok, id: q.id, dir }); return; }
    if (q.type === 'bastion' && !pierce && q.open < .4 && dot(dir, fwd(q.yaw, q.pitch)) < -.25) { ev('block', { at: [...at], dir }); q.block = 1; return; }
    q.hp -= d * (q.type === 'bastion' && pierce ? 1.8 : 1); q.flash = 1; ev('hit', { at: [...at], src, ok: true, m: true, dir });
    if (q.hp <= 0 && !q.dead) { if (q.boss) bossPartDown(q, src); else killMachine(q, src); }
  }
  // ---- pilots
  function lookTarget(p, cone, range, needLos = true) { const f = fwd(p.yaw, p.pitch), e = p.p; let b = null, bs = 1e9; for (const q of foes(p)) { const d = sub(q.p, e), l = len(d); if (l > range) continue; const a = Math.acos(clamp(dot(f, d) / l, -1, 1)) - rad(q) / l; if (a > cone) continue; const s = a * 60 + l * .05; if (s < bs && (!needLos || W.clear(e, q.p) || q.boss)) { bs = s; b = q; } } return b; }
  S.lookTarget = lookTarget;
  function lead(from, q, sp) { const t = dist(from, q.p) / sp; return mad(q.p, sub(q.v || zero, zero), t); }
  function stepPilot(p, I, dt) {
    p.inv -= dt; p.hurt += dt; p.flash = Math.max(0, p.flash - dt * 5); p.rollC -= dt; if (p.roll > 0) p.roll -= dt;
    if (!p.alive) { p.dead -= dt; if (p.dead <= 0 && !S.over && !(mode === 'assault' && S.lives <= 0)) spawn(p); return; }
    p.yaw = wrap(I.yaw); p.pitch = clamp(I.pitch, -1.35, 1.35);
    const f = fwd(p.yaw, p.pitch), r = right(p.yaw), stalled = p.stall > 0; let hot = 0;
    if (stalled) { p.stall -= dt; p.heat = Math.max(0, p.heat - dt / H.stall); }
    if (I.roll && p.rollC <= 0 && !stalled) { p.roll = G.pilot.rollTime; p.rollC = G.pilot.rollCool; p.rollD = I.mx < 0 ? -1 : 1; p.v = mad(p.v, r, p.rollD * 26); ev('roll', { id: p.id }); }
    p.boost = !!I.boost && !stalled; let w = add(add(mul(f, I.my), mul(r, I.mx)), [0, I.up || 0, 0]); const wl = len(w); if (wl > 1) w = mul(w, 1 / wl);
    if (p.boost && wl < .2) w = f; const sp = (p.boost ? F.boost : F.speed) * p.mods.speed * (stalled ? .25 : 1); if (p.boost) { hot += H.boost * p.mods.boostHeat; if (wl >= .2) w = norm(add(w, mul(f, .001))); }
    const dv = sub(mul(w, sp), p.v), dl = len(dv), mx = F.accel * (wl > .05 || p.boost ? 1 : .55) * dt; p.v = dl <= mx ? add(p.v, dv) : mad(p.v, dv, mx / dl); if (stalled) p.v[1] -= 16 * dt;
    // slipstream: boost inside the lane and it carries you
    let bi = -1, bd = 7.5; for (let i = 0; i < slip.length; i += 2) { const d = dist(slip[i], p.p); if (d < bd) { bd = d; bi = i; } }
    if (bi >= 0 && I.my > -.3 && !stalled) { const n = slip[(bi + 5) % slip.length], pr = slip[(bi - 5 + slip.length) % slip.length], tan = norm(sub(n, pr)), s = dot(tan, p.v) >= 0 ? 1 : -1, aim = norm(sub(slip[(bi + s * 6 + slip.length) % slip.length], p.p)); if (dot(p.v, mul(tan, s)) > 14 || p.slipping > 0) { if (p.slipping <= 0) ev('slip', { id: p.id }); p.slipping = .25; p.v = add(mul(p.v, 1 - 5 * dt), mul(aim, 5 * dt * F.slip)); hot = Math.min(hot, 0); } }
    p.slipping -= dt;
    // soft borders
    const h = Math.hypot(p.p[0], p.p[2]); if (h > F.bounds) { p.v[0] -= p.p[0] / h * 140 * dt; p.v[2] -= p.p[2] / h * 140 * dt; } if (p.p[1] > F.ceil) p.v[1] -= 110 * dt;
    if (p.p[1] < F.floor) { p.v[1] += 120 * dt; p.storm = 1; hurtPilot(p, F.stormDps * dt, -1, null); if (!p.alive) return; } else p.storm = 0;
    p.p = mad(p.p, p.v, dt); const n = W.push(p.p, F.radius); if (n) { const vn = dot(p.v, n); if (vn < 0) { if (vn < -16) ev('scrape', { id: p.id, p: [...p.p] }); p.v = mad(p.v, n, -vn); } }
    // cannon
    p.firing = false; p.fire -= dt; if (I.fire && !stalled && !p.lancing) { p.firing = true; hot += H.fire; while (p.fire <= 0) { p.fire += 1 / G.cannon.rate; shoot(p, f, r, I); } } if (p.fire < 0) p.fire = 0;
    // lances: heat is the ammunition
    p.locks = p.locks.filter((q) => !q.dead && (q.alive === undefined || q.alive) && q.hp > 0);
    if (I.lance && !stalled) { p.lancing = true; p.lockT -= dt; const cap = Math.min(G.lance.max, Math.floor((p.heat - H.minLock) * 7) + 1); if (p.lockT <= 0 && p.locks.length < cap && p.heat >= H.minLock) { const c = foes(p).filter((q) => { const d = sub(q.p, p.p), l = len(d); return l < G.lance.range && Math.acos(clamp(dot(f, d) / l, -1, 1)) < G.lance.cone + rad(q) / l && (q.boss || W.clear(p.p, q.p)); }).sort((a, b) => p.locks.filter((x) => x === a).length - p.locks.filter((x) => x === b).length || dist(a.p, p.p) - dist(b.p, p.p))[0]; if (c) { p.locks.push(c); p.lockT = G.lance.every; ev('lock', { id: p.id, n: p.locks.length }); } } }
    else if (p.lancing) { p.lancing = false; if (p.locks.length) { const dmg = (G.lance.damage + G.lance.heatBonus * p.heat) * p.mods.lance, up = norm(add(mul(r, 0), [0, 1, 0])); p.locks.forEach((q, i) => { const a = (i / p.locks.length - .5) * 2.4, v = norm(add(mul(f, .55), add(mul(r, Math.sin(a)), mul(up, Math.cos(a) * .8)))); S.lances.push({ uid: uid++, src: p.id, team: p.team, p: mad(add(p.p, [0, .5, 0]), v, .8), v: mul(v, G.lance.speed * .5), q, dmg, life: G.lance.life }); }); p.heat = Math.max(0, p.heat - H.lanceVent); p.v = mad(p.v, f, -G.lance.recoil); p.v[1] += 7; ev('lance', { id: p.id, n: p.locks.length, p: [...p.p] }); p.locks = []; } p.lockT = 0; }
    if (hot > 0) { p.heat += hot * dt; p.coolT = H.delay; } else { p.coolT -= dt; if (p.coolT <= 0 && !p.lancing) p.heat = Math.max(0, p.heat - H.cool * p.mods.cool * dt); }
    if (p.heat >= 1 && !stalled) { p.heat = 1; p.stall = H.stall; p.lancing = false; p.locks = []; ev('stall', { id: p.id, p: [...p.p] }); }
    if (p.hurt > G.pilot.regenDelay) p.hp = Math.min(p.max, p.hp + G.pilot.regen * dt);
    for (const c of S.cells) if (c.up && dist(c.p, p.p) < 3 && (p.hp < p.max - 1 || p.heat > .5)) { c.up = false; c.t = G.cells.every; p.hp = Math.min(p.max, p.hp + G.cells.heal); p.heat = 0; ev('cell', { id: p.id, p: c.p }); }
  }
  function shoot(p, f, r, I) {
    const muz = add(p.p, add(mul(r, .35), add([0, .2, 0], mul(f, 1.1)))), q = I.aim === undefined ? lookTarget(p, G.cannon.assist, G.cannon.range, false) : I.aim; let d;
    if (q && !p.bot) d = norm(sub(lead(muz, q, G.cannon.speed), muz)); else { const far = W.ray(p.p, f, G.cannon.range); d = norm(sub(mad(p.p, f, Math.max(12, far)), muz)); }
    const s = G.cannon.spread * (p.boost ? 3 : 1); d = norm([d[0] + (R() - .5) * s * 2, d[1] + (R() - .5) * s * 2, d[2] + (R() - .5) * s * 2]);
    S.shots.push({ src: p.id, team: p.team, p: muz, d, sp: G.cannon.speed, life: G.cannon.range / G.cannon.speed, dmg: G.cannon.damage * p.mods.dmg, foe: false, uid: uid++ }); ev('shot', { id: p.id, p: muz, d });
  }
  const foeShot = (p, d, sp, dmg, big) => { S.shots.push({ src: -1, team: 9, p: [...p], d, sp, life: 170 / sp, dmg, foe: true, big, uid: uid++ }); ev('fshot', { p: [...p], big }); };
  function stepShots(dt) {
    for (const s of S.shots) {
      const L = s.sp * dt, far = W.ray(s.p, s.d, L); let bt = far, bq = null;
      for (const q of S.pilots) if (q.alive && q.id !== s.src && q.team !== s.team) { const t = hitSphere(s.p, s.d, q.p, s.foe ? .9 : q.bot ? 1.6 : 1); if (t !== null && t < bt) { bt = t; bq = q; } }
      if (!s.foe && mode === 'assault') { for (const q of S.machines) if (!q.dead) { const t = hitSphere(s.p, s.d, q.p, q.r); if (t !== null && t < bt) { bt = t; bq = q; } } for (const q of bossParts()) { const t = hitSphere(s.p, s.d, q.p, q.r); if (t !== null && t < bt) { bt = t; bq = q; } } }
      s.p0 = s.p; s.p = mad(s.p, s.d, bt); s.life -= dt;
      if (bq) { hit(bq, s.dmg, s.src, s.d, s.p, false); s.life = -1; } else if (far < L) { ev('wall', { at: [...s.p], d: s.d, foe: s.foe }); s.life = -1; }
    }
    S.shots = S.shots.filter((s) => s.life > 0);
    for (const l of S.lances) {
      const ok = l.q && !l.q.dead && l.q.hp > 0 && l.q.alive !== false; if (ok) { const want = norm(sub(l.q.p, l.p)), age = G.lance.life - l.life, sp = Math.min(G.lance.speed * 1.5, len(l.v) + 130 * dt), cur = norm(l.v), k = clamp(G.lance.turn * (1 + age * 4) * dt, 0, 1); l.v = mul(norm(add(mul(cur, 1 - k), mul(want, k))), sp); }
      const L = len(l.v) * dt, d = norm(l.v), far = l.q?.boss ? L : W.ray(l.p, d, L), t = ok ? hitSphere(l.p, d, l.q.p, rad(l.q) + .4) : null; l.life -= dt;
      if (t !== null && t < far) { l.p = mad(l.p, d, t); hit(l.q, l.dmg, l.src, d, l.p, true); boom(l.p, 2.4); l.life = -1; } else { l.p = mad(l.p, d, Math.min(far, L)); if (far < L || l.life <= 0) { boom(l.p, 2); l.life = -1; } }
    }
    S.lances = S.lances.filter((l) => l.life > 0);
  }
  // ---- bot pilots
  const DIRS = []; for (let i = 0; i < 16; i++) { const y = 1 - (i + .5) / 8, r = Math.sqrt(1 - y * y), a = i * 2.39996; DIRS.push([r * Math.cos(a), y, r * Math.sin(a)]); }
  function steer(p, want, look = 13) { if (W.ray(p.p, want, look) >= look) return want; let b = want, bs = -9; for (const d of DIRS) { const m = norm(add(want, mul(d, 1.1))), c = W.ray(p.p, m, look), s = dot(m, want) + c / look * 1.6; if (s > bs) { bs = s; b = m; } } return b; }
  function bot(p, dt) {
    const a = p.ai, I = { mx: 0, my: 0, up: 0, yaw: p.yaw, pitch: p.pitch, fire: false, boost: false, lance: false, roll: false }; if (!p.alive) { a.T = null; return I; }
    a.think = (a.think || 0) - dt; if (a.think <= 0) { a.think = .25 + R() * .15; let b = null, bs = 1e9; for (const q of foes(p)) { const d = dist(p.p, q.p), los = d < 130 && W.clear(p.p, q.p); const s = d + (los ? 0 : 60) - (q === a.T ? 18 : 0) + (q.id === ME && mode === 'ffa' ? 10 : 0); if (s < bs) { bs = s; b = q; a.los = los; } } if (b !== a.T) { a.T = b; a.see = 0; } if (!a.goal || dist(a.goal, p.p) < 9 || R() < .02) a.goal = A.nav[Math.floor(R() * A.nav.length)]; const low = p.hp < 38 && p.hurt < 4; if (low) { const c = S.cells.filter((c) => c.up).sort((x, y) => dist(x.p, p.p) - dist(y.p, p.p))[0]; if (c) a.goal = c.p; } a.low = low; }
    a.strT -= dt; if (a.strT <= 0) { a.strT = .6 + R() * 1.3; const u = R() * 6.28; a.str = [Math.cos(u), (R() - .45) * 1.1, Math.sin(u)]; } a.errT -= dt; if (a.errT <= 0) { a.errT = .35 + R() * .4; a.ex = (R() - .5) * 2 * skill.err; a.ey = (R() - .5) * 2 * skill.err; }
    const T = a.T, vis = T && a.los && T.hp > 0; let want, dirAim; a.see = vis ? a.see + dt : 0;
    if (T && !a.low) { const d = sub(T.p, p.p), l = len(d); want = norm(add(mul(d, (vis ? clamp((l - 34) / 30, -.8, 1) : 1) / l), mul(a.str, vis ? .95 : .25))); } else want = norm(sub(a.goal, p.p));
    want = steer(p, want); if (T && (vis || !a.low)) { const lp = lead(p.p, T, G.cannon.speed); dirAim = sub(lp, p.p); } else dirAim = want;
    const g = angles(dirAim), ey = vis ? a.ex * (1 + 1.2 * Math.max(0, 1 - a.see)) : 0, ep = vis ? a.ey : 0, dy = wrap(g[0] + ey - p.yaw), dp = g[1] + ep - p.pitch, mt = skill.turn * dt; I.yaw = p.yaw + clamp(dy * 9 * dt, -mt, mt); I.pitch = p.pitch + clamp(dp * 9 * dt, -mt, mt);
    const f = fwd(p.yaw, p.pitch), r = right(p.yaw); I.my = dot(want, f); I.mx = dot(want, r); I.up = want[1] - f[1] * I.my; const off = Math.acos(clamp(dot(f, norm(dirAim)), -1, 1)); a.burst = (a.burst ?? 0) - dt; if (a.burst < -1) { a.burst = 1.2 * skill.burst + R() * .6; }
    if (vis && a.see > skill.react && off < .13 && dist(p.p, T.p) < 120 && a.burst > -(1 - skill.burst)) I.fire = p.heat < .86; else if (p.heat > .5) a.burst = Math.min(a.burst, 0);
    if (a.lk > 0) { a.lk -= dt; I.lance = a.lk > 0; I.fire = false; } else if (vis && p.heat > .3 && a.see > .6 && R() < skill.lance * dt * 1.3) a.lk = .35 + R() * .5;
    I.boost = p.heat < .55 && ((!vis && T && dist(T.p, p.p) > 45) || a.low || (p.hurt < .5 && R() < .7)); if (p.hurt < .1 && R() < skill.lance * dt * 4) I.roll = true; return I;
  }
  // ---- machines
  function addMachine(type, p) { const c = G.machines[type], m = { uid: uid++, type, p, v: [0, 0, 0], yaw: 0, pitch: 0, hp: c.hp, max: c.hp, r: c.r, score: c.score, dmg: c.dmg, sp: c.speed, t: R() * 3, open: 0, flash: 0, block: 0, n: 0, phase: 0, grow: 0 }; S.machines.push(m); return m; }
  function stepMachine(m, dt) {
    const T = S.pilots[ME]; m.t += dt; m.flash = Math.max(0, m.flash - dt * 6); m.block = Math.max(0, m.block - dt * 5); m.grow = Math.min(1, m.grow + dt * 1.6); const tp = T.alive ? T.p : [0, 30, 0], d = sub(tp, m.p), l = len(d) || 1, u = mul(d, 1 / l); let want = u, sp = m.sp, face = u, acc = 2.4;
    if (m.type === 'needle') { if (m.phase === 0) { want = norm(add(u, mul(DIRS[m.uid % 16], clamp(l / 80, 0, .5)))); face = norm(m.v); if (l < 60 && dot(face, u) > .93 && T.alive && W.clear(m.p, tp)) { m.n -= dt; if (m.n <= 0) { m.n = .17; foeShot(mad(m.p, face, 2), norm(add(sub(lead(m.p, T, 95), m.p), [(R() - .5) * 3, (R() - .5) * 3, (R() - .5) * 3])), 95, m.dmg); } } if (l < 15) { m.phase = 1; m.out = norm(add(mul(m.v, .03), [R() - .5, R() * .8, R() - .5])); m.pt = 1.5 + R(); } } else { want = m.out; m.pt -= dt; face = norm(m.v); if (m.pt < 0) m.phase = 0; } acc = 2.2; }
    if (m.type === 'bastion') { want = l > 48 ? u : l < 30 ? mul(u, -1) : [Math.cos(m.t * .4 + m.uid), Math.sin(m.t * .7) * .4, Math.sin(m.t * .4 + m.uid)]; const c = m.t % 5.2, op = c > 3.2; m.open = clamp(m.open + (op ? 3 : -3) * dt, 0, 1); if (op && c > 3.7 && T.alive && l < 120) { m.n -= dt; if (m.n <= 0) { m.n = .28; const g = right(m.yaw), s = (m.k = -(m.k || 1)); const o = add(m.p, add(mul(g, s * 1.45), mul(face, 2.2))); foeShot(o, norm(add(sub(lead(o, T, 62), o), [(R() - .5) * 2, (R() - .5) * 2, (R() - .5) * 2])), 62, m.dmg, true); } } acc = 1.2; }
    if (m.type === 'lamprey') { if (m.phase > 0) { m.phase -= dt; want = mul(u, -1); } else { sp *= l < 28 ? 1.35 : 1; if (l < 3.6 && T.alive) { hurtPilot(T, m.dmg, -1, m.p); T.v = mad(T.v, u, 24); m.phase = 1.8; ev('bite', { p: [...m.p] }); } } face = u; acc = 1.7; }
    if (m.type === 'censer') { const over = add(tp, [Math.sin(m.uid) * 14, 17, Math.cos(m.uid) * 14]); want = norm(sub(over, m.p)); if (dist(over, m.p) < 6) sp *= .3; face = [Math.sin(m.t * .3), 0, Math.cos(m.t * .3)]; m.n -= dt; if (m.n <= 0 && l < 75 && S.machines.filter((q) => q.type === 'mine').length < 14) { m.n = 1.5; const q = addMachine('mine', add(m.p, [0, -2.4, 0])); q.v = [(R() - .5) * 12, -7, (R() - .5) * 12]; ev('mine', { p: [...q.p] }); } acc = 1; }
    if (m.type === 'mine') { want = l < 26 ? u : [0, 0, 0]; face = [Math.sin(m.t), 0, Math.cos(m.t)]; acc = .9; if (l < 3 && T.alive) { killMachine(m, -1); return; } if (m.t > 26) { m.dead = true; boom(m.p, 4); return; } }
    want = m.type === 'mine' ? want : steer(m, want, m.type === 'needle' ? 18 : 10); for (const q of S.machines) if (q !== m && q.type !== 'mine') { const e = sub(m.p, q.p), k = len(e); if (k < m.r + q.r + 2 && k > .01) want = mad(want, e, .8 / k); }
    m.v = add(m.v, mul(sub(mul(want, sp), m.v), clamp(acc * dt, 0, 1))); m.p = mad(m.p, m.v, dt); const n = W.push(m.p, m.r * .8); if (n) { const vn = dot(m.v, n); if (vn < 0) m.v = mad(m.v, n, -vn * 1.4); } if (m.p[1] < -22) m.v[1] += 60 * dt; const g = angles(face), k = clamp((m.type === 'needle' ? 9 : 3.5) * dt, 0, 1); m.yaw = wrap(m.yaw + wrap(g[0] - m.yaw) * k); m.pitch += (g[1] - m.pitch) * k;
  }
  // ---- boss: THE SHUTTER
  function startBoss() { const b = G.boss, c = b.at, hs = []; for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; hs.push({ boss: true, i, p: [c[0] + Math.sin(a) * 100 * b.scale, c[1] + Math.cos(a) * 100 * b.scale, c[2]], v: zero, hp: b.hinge, max: b.hinge, r: b.r, flash: 0 }); } S.boss = { t: 0, at: c, scale: b.scale, spin: 0, hinges: hs, core: { boss: true, core: true, p: [...c], v: zero, hp: b.core, max: b.core, r: 5, flash: 0 }, beam: null, next: 3, atk: 0, arm: 0, hp: 1 }; ev('boss'); }
  function bossPartDown(q, src) { q.hp = 0; award(src, q.core ? 3000 : 500); boom(q.p, q.core ? 60 : 22, 2); ev(q.core ? 'bossdead' : 'hinge', { p: [...q.p], i: q.i }); if (q.core) { S.machines.forEach((m) => { if (!m.dead) { m.dead = true; boom(m.p, 6, 1); } }); S.shots = S.shots.filter((s) => !s.foe); end(true); } else if (!S.boss.hinges.some((h) => h.hp > 0)) ev('core'); }
  function stepBoss(dt) {
    const b = S.boss, T = S.pilots[ME]; b.t += dt; const left = b.hinges.filter((h) => h.hp > 0).length; b.spin += dt * (.10 + (6 - left) * .035); b.arm = Math.min(1, b.arm + dt * .5); for (const h of [...b.hinges, b.core]) h.flash = Math.max(0, h.flash - dt * 6); b.hp = (b.hinges.reduce((s, h) => s + Math.max(0, h.hp), 0) + Math.max(0, b.core.hp)) / (6 * G.boss.hinge + G.boss.core);
    for (const h of b.hinges) { const a = h.i * Math.PI / 3 + b.spin; h.a = a; h.p = [b.at[0] + Math.sin(a) * 100 * b.scale, b.at[1] + Math.cos(a) * 100 * b.scale, b.at[2] + 1]; }
    if (b.beam) { const B = b.beam; B.t += dt; const want = norm(sub(T.p, b.at)); if (T.alive) B.d = norm(add(B.d, mul(sub(want, B.d), clamp((B.t < 1.5 ? 4 : .75) * dt, 0, 1)))); B.on = B.t > 1.7; if (B.on) { if (!B.said) { B.said = true; ev('beam'); } const far = W.ray(b.at, B.d, 260); B.end = mad(b.at, B.d, far); const s = hitSphere(b.at, B.d, T.p, 2.2); if (s !== null && s < far && T.alive) hurtPilot(T, 55 * dt, -1, b.at); } else B.end = mad(b.at, B.d, W.ray(b.at, B.d, 260)); if (B.t > 4.4) b.beam = null; return; }
    b.next -= dt; if (b.next > 0 || !T.alive) return; const k = b.atk++ % 3, src = b.hinges.filter((h) => h.hp > 0).map((h) => h.p); if (!src.length) src.push(b.at);
    if (k === 0) { b.vol = 12 + (6 - left) * 3; b.next = .0; b.atk--; b.mode = 1; if ((b.cnt = (b.cnt || 0) + 1) > b.vol) { b.cnt = 0; b.atk++; b.next = 1.4; } else { b.next = .13; const o = src[b.cnt % src.length]; foeShot(o, norm(add(sub(lead(o, T, 70), o), [(R() - .5) * 9, (R() - .5) * 9, (R() - .5) * 9])), 70, 9, true); } }
    else if (k === 1) { b.beam = { t: 0, d: norm(sub(T.p, b.at)), on: false, end: [...T.p] }; ev('charge', { p: b.at }); b.next = 1.2; }
    else { b.next = 2; if (S.machines.length < 7) { for (let i = 0; i < 3 + (left < 4 ? 1 : 0); i++) addMachine('needle', add(b.at, [(i - 1) * 9, -10, 12])); if (left <= 3) addMachine('lamprey', add(b.at, [0, -14, 14])); } }
  }
  function end(win, extra = {}) { if (S.over) return; S.over = { win, t: S.t, ...extra }; ev('over', { win }); }
  S.pick = (id) => { const p = S.pilots[ME], m = p.mods; S.upgrades.push(id); S.choice = null; S.waveT = 2.2; if (id === 'barrel') m.dmg += .3; if (id === 'vent') m.cool += .4; if (id === 'plate') { p.max += 40; p.hp = p.max; } if (id === 'lance') m.lance += .5; if (id === 'turbine') { m.speed += .2; m.boostHeat *= .75; } if (id === 'siphon') m.siphon += 12; ev('pick', { id }); };
  function assault(dt) {
    if (S.boss) { if (S.boss.core.hp > 0) stepBoss(dt); return; } if (S.choice) return;
    if (S.active) { if (S.queue.length) { S.qt -= dt; if (S.qt <= 0 && S.machines.filter((m) => m.type !== 'mine').length < 9) { S.qt = .55; const ty = S.queue.shift(), a = R() * 6.28, T = S.pilots[ME].p; let p = [Math.sin(a) * 100, 30 + R() * 45, Math.cos(a) * 100 - 10]; if (dist(p, T) < 50) p = [-p[0], p[1], -p[2]]; W.push(p, 3); addMachine(ty, p); ev('arrive', { p, type: ty }); } } else if (!S.machines.some((m) => m.type !== 'mine')) { S.active = false; S.machines.forEach((m) => { m.dead = true; boom(m.p, 4); }); ev('clear', { wave: S.wave }); if (G.waves[S.wave]) { const c = [...G.upgrades]; S.choice = [0, 1, 2].map(() => c.splice(Math.floor(R() * c.length), 1)[0]); } } }
    else { S.waveT -= dt; if (S.waveT <= 0) { const w = G.waves[S.wave++]; ev('wave', { n: S.wave }); if (w.boss) { startBoss(); return; } S.active = true; S.qt = 0; S.queue = []; const e = Object.entries(w).map(([k, n]) => [k, n]); while (e.some((x) => x[1] > 0)) for (const x of e) if (x[1]-- > 0) S.queue.push(x[0]); } }
  }
  S.step = (dt, input) => {
    if (S.choice && mode === 'assault') return; S.t += dt; if (S.over) { S.over.age = (S.over.age || 0) + dt; }
    for (const p of S.pilots) stepPilot(p, p.bot ? bot(p, dt) : S.over ? { ...input, fire: false, lance: false, boost: false } : input, dt);
    if (mode === 'assault') { if (!S.over) { assault(dt); for (const m of [...S.machines]) if (!m.dead) stepMachine(m, dt); S.machines = S.machines.filter((m) => !m.dead); } } stepShots(dt); S.machines = S.machines.filter((m) => !m.dead);
    for (const c of S.cells) if (!c.up) { c.t -= dt; if (c.t <= 0) c.up = true; }
    let prog = 0; if (mode === 'assault') prog = S.over?.win ? 1 : S.boss ? .72 + .22 * (1 - S.boss.hp) : clamp((S.wave - (S.active ? .6 : 0)) / G.waves.length, 0, 1) * .75;
    else { S.left = Math.max(0, S.left - dt); const top = mode === 'tdm' ? Math.max(...S.team) : Math.max(...S.pilots.map((p) => p.kills)); prog = Math.max(top / M.kills, 1 - S.left / M.time * 1); if (!S.over && (top >= M.kills || S.left <= 0)) { if (mode === 'tdm') end(S.team[0] > S.team[1], { draw: S.team[0] === S.team[1] }); else { const o = [...S.pilots].sort((a, b) => b.kills - a.kills || a.deaths - b.deaths); end(o[0].id === ME, { place: o.findIndex((p) => p.id === ME) + 1 }); } } }
    S.light = lerp(S.light, prog, clamp(dt * .8, 0, 1));
  };
  return S;
}

// REAL — reasons to wander: hidden stars, viewpoints, gentle side goals, little street moments, and something to ride.
//  * All of it is optional. Nothing here has a timer, a fail state or a penalty, and it never replaces a story or learning goal.
//  * Saved in state.explore (made on first use, so older saves simply start with an empty collection).
//  * Calm mode: no pop-up street moments and no spinning; the stars and viewpoints stay.
import * as THREE from 'three';
import { P2W } from './world.js';
import { h, UI } from './ui.js';
import { tr } from './i18n.js';
import { isCalm } from './calm.js';
import { celebrate } from './rewards.js';

// Each star: [x, y on the plan (districts: measured from the avenue), a short hint]. `up` stars float: jump to reach them.
const up = true;
export const AREAS = {
  start: { name: 'Starting District', icon: '🏘️', stars: [
    [-24, 26, 'Behind the Starter Apartments'], [-46, -24, 'Behind the shops on the west side'], [-16, 54, 'Between two buildings, up north'], [38, -44.5, 'By the fountain in Brighter Park', up],
    [28, -66, 'Deep in Brighter Park, near the trees'], [62, 18, 'Past Fresh Mart, going east'], [-66, 34, 'A quiet corner in the northwest'], [66, 66, 'As far northeast as you can go', up]],
    views: [[-66, -64, 'The quiet corner', 'Cities grow from the middle out. The streets downtown are often the oldest ones.'], [38, -32, 'Fountain view', 'A pump pushes the fountain water up. Gravity brings it back down, again and again.']] },
  wild: { name: 'The Old Road', icon: '🌾', stars: [
    [-14, -282, 'On the trail, not the road'], [28, -292, 'Where the road bends east'], [-3, -178, 'Near the end of the trail', up], [38, -225, 'The far bend of the old road']],
    views: [[0, -330, 'The fork', 'Hills far away look blue. The air between you and them scatters blue light.']] },
  midtown: { name: 'Midtown', icon: '🏙️', stars: [
    [-7.6, 122, 'The far end of the avenue'], [38, 66.5, 'East end of the cross street'], [-38, 53.5, 'West end of the cross street'], [7.4, 61, 'Beside the big crossing', up], [-7.8, 21.5, 'Between the couriers and the diner'], [8, 91.5, 'Between the shelter and the library', up]],
    views: [[0, 124, 'Down the avenue', 'Look down a long street: the two sides seem to meet. Artists call that the vanishing point.'], [-34, 60, 'Sunset street', 'The sun sets in the west, so this end of the street glows in the evening.']] },
  opportunity: { name: 'Opportunity District', icon: '🌆', stars: [
    [8, 23.5, 'Between two glass towers'], [-38, 66.5, 'West end of the cross street'], [38, 53.5, 'East end of the cross street', up], [-7.8, 109.5, 'Next to the Think Tank'], [7.8, 124, 'The far end of the avenue', up], [-7.6, -5, 'Near the welcome sign']],
    views: [[4, 12, 'Under the tower', 'Tall towers are built to sway a tiny bit in the wind. Bending a little keeps them strong.'], [0, 124, 'Glass street', 'Glass is made from melted sand. Every shiny tower here started at something like a beach.']] },
  heights: { name: 'The Heights', icon: '🌇', stars: [
    [30, 97, 'Behind the fountain in Overlook Park'], [16, 73, 'A corner of Overlook Park', up], [-38, 66.5, 'West end of the cross street'], [-7.8, 29.5, 'Between the college and the hospital'], [7.8, 124, 'The far end of the avenue'], [38, 53.5, 'East end of the cross street', up]],
    views: [[30, 85.5, 'Overlook Park', 'The higher you stand, the farther you see, because the Earth is round.'], [0, 122, 'The long view', 'City planners leave open spaces between tall buildings so sunlight can reach the street.']] },
};
const starId = (a, i) => a + i;
export const STAR_TOTAL = Object.values(AREAS).reduce((n, a) => n + a.stars.length, 0);
export const VIEW_TOTAL = Object.values(AREAS).reduce((n, a) => n + a.views.length, 0);
export const SCOOTER_AT = 6;   // stars that earn the kick scooter

// gentle side goals: three are always open, and a finished one is swapped for the next
const GOALS = [
  ['steps', 250, '👟 Walk 250 meters'], ['stars', 1, '⭐ Find a hidden star'], ['views', 1, '🔭 Visit a viewpoint'], ['jumps', 10, '🦘 Jump 10 times'],
  ['moments', 1, '🤝 Help in a street moment'], ['steps', 600, '👟 Walk 600 meters'], ['stars', 3, '⭐ Find 3 hidden stars'], ['ride', 300, '🛴 Ride 300 meters'], ['places', 2, '🗺️ Explore 2 different places'],
];
const MOMENTS = [
  { icon: '🍊', color: 0xff8a1f, n: 4, geo: 'ball', start: 'A shopping bag ripped! Pick up the oranges.', thanks: 'All the oranges are back. Thank you, neighbor!' },
  { icon: '✉️', color: 0xf3efe2, n: 5, geo: 'card', start: 'The wind took the mail! Gather the letters.', thanks: 'Every letter is safe. Thank you!' },
  { icon: '🎨', color: 0x4f7bff, n: 4, geo: 'stick', start: 'An artist dropped some paintbrushes. Can you find them?', thanks: 'Now the artist can finish the picture. Thank you!' },
  { icon: '🌼', color: 0xffd23a, n: 5, geo: 'ball', start: 'Seed bags for the town garden fell off a cart. Pick them up!', thanks: 'The garden will bloom because of you.' },
];

export function exploreState(s) {
  const e = s.explore = s.explore || {};
  e.stars = e.stars || {}; e.views = e.views || {}; e.c = e.c || {}; e.places = e.places || {};
  if (!Array.isArray(e.goals)) { e.next = 3; e.goals = [0, 1, 2].map((i) => ({ i, base: 0 })); }
  return e;
}
const counts = (e) => ({ steps: e.c.steps || 0, jumps: e.c.jumps || 0, ride: e.c.ride || 0, moments: e.c.moments || 0, stars: Object.keys(e.stars).length, views: Object.keys(e.views).length, places: Object.keys(e.places).length });

/** what this player can ride: a bike or electric scooter they bought, or the kick scooter earned with stars */
export function rideKind(s) {
  const own = s.vehicle && s.vehicle.type, got = Object.keys((s.explore || {}).stars || {}).length >= SCOOTER_AT;
  const any = own === 'bike' || own === 'scooter' || got; if (!any) return null;
  if (s.aid === 'chair') return 'power';        // the wheelchair gets a power boost: same speed, no transfer needed
  if (s.aid === 'crutches') return 'seat';      // a scooter with a seat
  return own === 'bike' ? 'bike' : own === 'scooter' ? 'seat' : 'kick';
}

// ------------------------------------------------------------------------------------------------------------ meshes
let G3 = null;
function geos() {
  if (G3) return G3;
  const sh = new THREE.Shape(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.13 : 0.3, a = i * Math.PI / 5 + Math.PI / 2; sh[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
  const star = new THREE.ExtrudeGeometry(sh, { depth: 0.07, bevelEnabled: true, bevelSize: 0.025, bevelThickness: 0.03, bevelSegments: 2 }); star.translate(0, 0, -0.035);
  return (G3 = { star, ball: new THREE.SphereGeometry(0.13, 14, 10), card: new THREE.BoxGeometry(0.3, 0.03, 0.2), stick: new THREE.CylinderGeometry(0.025, 0.035, 0.42, 8).rotateZ(Math.PI / 2.4), ring: new THREE.RingGeometry(0.62, 0.74, 40).rotateX(-Math.PI / 2),
    gold: new THREE.MeshStandardMaterial({ color: 0xffc53a, emissive: 0xffa010, emissiveIntensity: 0.55, metalness: 0.5, roughness: 0.3 }), blue: new THREE.MeshBasicMaterial({ color: 0x6ec1ff, transparent: true, opacity: 0.75, depthWrite: false }) });
}
/** the ride, built with its wheels on y = 0; `lift` is how far the rider is raised */
export function rideMesh(kind) {
  const g = new THREE.Group(); g.name = 'ride'; g.userData = { wheels: [], lift: 0, pose: null };
  if (kind === 'power') return g;
  const M = (c, r = 0.4, m = 0.4) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m }), paint = M(0x18a0a8), dark = M(0x1d2026, 0.85, 0.1), steel = M(0xb9c2cc, 0.3, 0.8);
  const add = (geo, m, x, y, z, p = g) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; p.add(o); return o; };
  const bar = (a, b, r, m) => { const d = new THREE.Vector3(...b).sub(new THREE.Vector3(...a)), o = add(new THREE.CylinderGeometry(r, r, d.length(), 10), m, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); return o; };
  const wheel = (R, z, w) => { const p = new THREE.Group(); p.position.set(0, R, z); g.add(p); add(new THREE.TorusGeometry(R - w, w, 8, 26).rotateY(Math.PI / 2), dark, 0, 0, 0, p); add(new THREE.CylinderGeometry(0.03, 0.03, 0.09, 10).rotateZ(Math.PI / 2), steel, 0, 0, 0, p);
    for (let k = 0; k < 4; k++) add(new THREE.BoxGeometry(0.012, (R - w) * 2, 0.012), steel, 0, 0, 0, p).rotation.x = k * Math.PI / 4; g.userData.wheels.push({ p, R }); };
  if (kind === 'bike') {
    const R = 0.27; wheel(R, 0.52, 0.025); wheel(R, -0.46, 0.025); g.userData.lift = 0.2; g.userData.pose = 'Drive';
    bar([0, 0.27, -0.46], [0, 0.24, 0], 0.018, paint); bar([0, 0.24, 0], [0, 0.55, -0.14], 0.022, paint); bar([0, 0.24, 0], [0, 0.58, 0.36], 0.024, paint); bar([0, 0.52, -0.12], [0, 0.6, 0.34], 0.02, paint); bar([0, 0.27, -0.46], [0, 0.5, -0.12], 0.014, paint);
    bar([0, 0.27, 0.52], [0, 0.88, 0.32], 0.018, steel); bar([-0.21, 0.89, 0.32], [0.21, 0.89, 0.32], 0.016, dark); add(new THREE.SphereGeometry(0.1, 14, 10).scale(0.9, 0.35, 1.3), dark, 0, 0.55, -0.12); add(new THREE.BoxGeometry(0.3, 0.02, 0.07), dark, 0, 0.2, 0.14);
  } else {
    const seat = kind === 'seat', lift = seat ? 0.14 : 0.15; wheel(0.11, 0.42, 0.03); wheel(0.11, -0.36, 0.03); g.userData.lift = lift; g.userData.pose = seat ? 'Drive' : 'Carry';
    add(new THREE.BoxGeometry(seat ? 0.26 : 0.17, 0.035, 0.62), paint, 0, lift - 0.02, 0); add(new THREE.BoxGeometry(seat ? 0.22 : 0.14, 0.01, 0.52), dark, 0, lift, 0);
    bar([0, 0.13, 0.42], [0, 0.95, 0.34], 0.02, steel); bar([-0.2, 0.95, 0.34], [0.2, 0.95, 0.34], 0.017, dark); add(new THREE.SphereGeometry(0.035, 10, 8), M(0xfff3c8, 0.2, 0), 0, 0.72, 0.38);
    if (seat) { bar([0, lift, -0.14], [0, 0.43, -0.14], 0.03, steel); add(new THREE.BoxGeometry(0.24, 0.07, 0.28), dark, 0, 0.45, -0.12); }
  }
  return g;
}

// ------------------------------------------------------------------------------------------------------------ the world side
export class Explore {
  constructor({ scene, player, sfx, tap }) {
    this.scene = scene; this.player = player; this.sfx = sfx; this.tap = tap; this.root = new THREE.Group(); this.root.name = 'explore'; scene.add(this.root);
    this.area = null; this.items = []; this.moment = null; this.wait = 70; this.t = 0; this.slow = 0; this.last = { x: 0, y: 0 }; this.lean = 0;
    this.css(); const hud = document.getElementById('hud'), btn = (id, cls, icon, label, fn) => { const b = h('button', { id, class: cls, 'aria-label': tr(label), hidden: true, onclick: fn }, icon); b.title = tr(label); hud.append(b); return b; };
    this.bJump = btn('btn-jump', 'move-btn jump-btn', '⤴', 'Jump', () => player.jump()); this.bRide = btn('btn-ride', 'move-btn ride-btn', '🛴', 'Ride', () => this.toggleRide());
  }
  css() {
    if (document.getElementById('explore-css')) return;
    const R = 'max(16px, env(safe-area-inset-right))', B = 'max(16px, env(safe-area-inset-bottom))';
    const s = document.createElement('style'); s.id = 'explore-css'; s.textContent = `
      .move-btn { position: absolute; width: 58px; height: 58px; border-radius: 50%; background: var(--panel); border: 1px solid rgba(255,255,255,.2); color: #fff; font-size: 24px; line-height: 1; display: grid; place-items: center; pointer-events: auto; touch-action: manipulation; }
      .move-btn[hidden], #hud.prologue .move-btn, .pad-mode .move-btn { display: none; } .move-btn.on { background: var(--gold); color: #241503; }
      .jump-btn { right: calc(${R} + 218px); bottom: calc(${B} + 18px); } .ride-btn { right: calc(${R} + 152px); bottom: calc(${B} + 84px); }
      @media (orientation: portrait) { .jump-btn { right: calc(${R} + 27px); bottom: calc(${B} + 194px); } .ride-btn { right: calc(${R} + 95px); bottom: calc(${B} + 126px); } }
      @media (min-width: 700px) and (min-height: 700px) and (orientation: landscape) { .jump-btn { right: calc(${R} + 252px); } .ride-btn { right: calc(${R} + 180px); bottom: calc(${B} + 96px); } }
      @media (min-width: 700px) and (min-height: 700px) and (orientation: portrait) { .jump-btn { bottom: calc(${B} + 218px); } .ride-btn { right: calc(${R} + 110px); bottom: calc(${B} + 144px); } }
      @media (pointer: fine) { .move-btn { display: none; } }
      .ex-bar { height: 8px; border-radius: 6px; background: rgba(128,128,128,.28); overflow: hidden; margin-top: 6px; } .ex-bar i { display: block; height: 100%; background: var(--gold); }
      .ex-stars { display: flex; flex-wrap: wrap; gap: 6px; margin: 6px 0; } .ex-stars span { font-size: 22px; } .ex-stars .no { filter: grayscale(1); opacity: .35; } .ex-hint { margin: 2px 0; }`;
    document.head.append(s);
  }
  /** put this area's stars and viewpoints out; `free` keeps a spot inside the walkable space and off anything solid */
  enter(area, ctx) {
    for (const it of this.items) this.root.remove(it.m); this.items.length = 0; this.endMoment(); this.area = area; if (!area) return;
    const e = exploreState(ctx.s), A = AREAS[area], g = geos();
    e.places[area] = 1;
    A.stars.forEach(([x, y, , high], i) => {
      const id = starId(area, i); if (e.stars[id]) return;
      const p = this.free(x + ctx.ox, y, ctx), m = new THREE.Mesh(g.star, g.gold); m.castShadow = true; const z = ctx.ground(p.x, p.y) + (high ? 1.75 : 0.85);
      m.position.copy(P2W(p.x, p.y, z)); this.root.add(m); this.items.push({ kind: 'star', id, m, x: p.x, y: p.y, z, high: !!high });
    });
    A.views.forEach(([x, y, name, fact], i) => {
      const p = this.free(x + ctx.ox, y, ctx), m = new THREE.Mesh(g.ring, g.blue); m.renderOrder = 2; m.position.copy(P2W(p.x, p.y, ctx.ground(p.x, p.y) + 0.04)); this.root.add(m);
      this.items.push({ kind: 'view', id: area + 'v' + i, m, x: p.x, y: p.y, name, fact });
    });
  }
  free(x, y, ctx) { const p = { x, y }; for (let k = 0; k < 3; k++) { ctx.coll.resolve(p, 0.4); ctx.bounds(p); } return p; }

  /** each frame. ctx: { s, playing, area, ox, coll, ground, bounds, G } ; area is null indoors and in cutscenes */
  update(dt, ctx) {
    const P = this.player, s = ctx.s, calm = isCalm() || !!(s.settings || {}).calm; this.G = ctx.G; this.t += dt;
    if (ctx.area !== this.area) { if (!ctx.area) this.ride(false); this.enter(ctx.area, ctx); this.last.x = P.pos.x; this.last.y = P.pos.y; }
    const show = ctx.playing && !!ctx.area; if (this.shown !== show) { this.shown = show; this.bJump.hidden = !show || !!P.ride || s.aid === 'chair' || s.aid === 'crutches'; this.slow = 0; if (!show) this.bRide.hidden = true; }
    if (!ctx.area) return;
    const e = exploreState(s), dx = P.pos.x - this.last.x, dy = P.pos.y - this.last.y, d = Math.hypot(dx, dy); this.last.x = P.pos.x; this.last.y = P.pos.y;
    if (ctx.playing && d < 3) { e.c.steps = (e.c.steps || 0) + d; if (P.ride) e.c.ride = (e.c.ride || 0) + d; }
    if (P.jumped) { P.jumped = false; e.c.jumps = (e.c.jumps || 0) + 1; }
    if (P.ride && this.rm) this.rideFrame(dt, calm);
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i], q = Math.hypot(it.x - P.pos.x, it.y - P.pos.y); it.m.visible = q < 55;
      if (it.kind !== 'star' || q > 55) continue;
      if (!calm) { it.m.rotation.y = this.t * 1.6 + i; it.m.position.y = it.z + Math.sin(this.t * 2 + i) * 0.06; }
      if (ctx.playing && q < 1.1 && (!it.high || s.aid || P.ride || P.air > 0.12)) this.take(it, i, e);
    }
    if (this.moment) this.momentFrame(ctx, e, calm);
    if ((this.slow -= dt) > 0) return; this.slow = 0.5;
    if (show) { this.bJump.hidden = !!P.ride || !!s.aid; const k = rideKind(s); this.bRide.hidden = !k; if (k !== this.rk) { this.rk = k; this.bRide.textContent = k === 'bike' ? '🚲' : k === 'power' ? '⚡' : '🛴'; } this.bRide.classList.toggle('on', !!P.ride); this.goals(e); }
    // street moments: only in free time, never on top of an event, mission or story goal, and never in calm mode
    if (show && !this.moment && !calm && ctx.area !== 'wild' && s.quest === 'free' && !s.event && !s.mission && (this.wait -= 0.5) < 0) this.startMoment(ctx);
  }
  take(it, i, e) {
    const G = this.G, s = G.state; this.items.splice(i, 1); this.root.remove(it.m); e.stars[it.id] = 1; this.tap(0.35, 40);
    const area = this.area, A = AREAS[area], n = A.stars.filter((_, k) => e.stars[starId(area, k)]).length, all = Object.keys(e.stars).length;
    s.mood = Math.min(100, (s.mood || 0) + 2);
    if (n === A.stars.length) { G.earn(10, 'Found every star'); celebrate(G, tr('Every star found!'), `${tr(A.name)} · +$10`); }
    else { this.sfx('reward'); UI.toast(`⭐ ${tr('Hidden star!')} ${n}/${A.stars.length} · ${tr(A.name)}`, 'gold', 2800); }
    if (all === SCOOTER_AT && !(s.vehicle && /bike|scooter/.test(s.vehicle.type))) { this.slow = 0; G.message('City Explorers', '🛴 You found 6 stars, so here is a kick scooter! Tap the scooter button outside, press R, or use the Explore app.'); UI.toast(tr('🛴 New: you can ride a scooter outside!'), 'gold', 4200); }
    G.save();
  }
  /** used by the world's "what can I do here" check when nothing else is near */
  interaction() {
    if (!this.area) return null; const P = this.player.pos;
    for (const it of this.items) if (it.kind === 'view' && Math.hypot(it.x - P.x, it.y - P.y) < 1.3) return { label: 'Enjoy the view', run: () => this.view(it) };
    return null;
  }
  async view(it) {
    const G = this.G, e = exploreState(G.state), first = !e.views[it.id];
    await UI.say('🔭 ' + tr(it.name), it.fact);
    if (first) { e.views[it.id] = 1; G.state.mood = Math.min(100, (G.state.mood || 0) + 4); this.sfx('good'); UI.toast(`🔭 ${tr('Viewpoint found')} ${Object.keys(e.views).length}/${VIEW_TOTAL}`, 'gold', 2800); G.save(); }
  }
  goals(e) {
    const c = counts(e), G = this.G, s = G.state;
    for (const g of e.goals) if (!this.canDo(GOALS[g.i % GOALS.length][0])) { this.nextGoal(e, g, c); return; }   // the player changed how they play: swap a goal that no longer fits
    for (const g of e.goals) {
      const D = GOALS[g.i % GOALS.length]; if (c[D[0]] - (g.base || 0) < D[1]) continue;
      e.paid = e.paid && e.paid.day === s.day ? e.paid : { day: s.day, n: 0 };
      const pay = e.paid.n < 4; e.paid.n++; e.c.goals = (e.c.goals || 0) + 1; if (pay) G.earn(2, 'Side goal'); s.mood = Math.min(100, (s.mood || 0) + 3);
      this.sfx('good'); UI.toast(`${tr(D[2])} ✓${pay ? ' +$2' : ''}`, 'good', 2800);
      this.nextGoal(e, g, c); G.save(); return;   // one at a time, so two never land on top of each other
    }
  }
  /** goals that depend on how this player plays */
  canDo(kind) { const s = this.G.state; return !((kind === 'jumps' && s.aid) || (kind === 'ride' && !rideKind(s)) || (kind === 'moments' && (isCalm() || (s.settings || {}).calm))); }
  /** swap a finished goal for the next one that is still possible for this player */
  nextGoal(e, g, c) {
    const s = this.G.state, open = new Set(e.goals.map((q) => GOALS[q.i % GOALS.length][0]).filter((k) => k !== GOALS[g.i % GOALS.length][0]));
    for (let k = 0; k < GOALS.length * 2; k++) {
      const i = e.next++ % GOALS.length, [kind, n] = GOALS[i];
      if (open.has(kind) || !this.canDo(kind) || (kind === 'stars' && c.stars + n > STAR_TOTAL) || (kind === 'views' && c.views + n > VIEW_TOTAL) || (kind === 'places' && c.places + n > Object.keys(AREAS).length)) continue;
      g.i = i; g.base = c[kind]; return;
    }
    g.i = 0; g.base = c.steps;
  }

  // ---------------------------------------------------------------------------------------------------------- street moments
  startMoment(ctx) {
    const D = MOMENTS[(this.mi = (this.mi ?? Math.floor(Math.random() * 4)) + 1) % MOMENTS.length], P = this.player.pos, g = geos(), a = Math.random() * Math.PI * 2, got = [];
    const cx = P.x + Math.cos(a) * 9, cy = P.y + Math.sin(a) * 9, mat = this.mm = new THREE.MeshStandardMaterial({ color: D.color, emissive: D.color, emissiveIntensity: 0.25, roughness: 0.6 });
    for (let k = 0; k < 24 && got.length < D.n; k++) {
      const b = Math.random() * Math.PI * 2, r = 0.8 + Math.random() * 3.4, p = this.free(cx + Math.cos(b) * r, cy + Math.sin(b) * r, ctx);
      if (Math.hypot(p.x - P.x, p.y - P.y) > 16 || ctx.ground(p.x, p.y) < 0.05 || got.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < 0.9)) continue;   // on the sidewalk, never in the road
      const m = new THREE.Mesh(g[D.geo], mat); m.castShadow = true; m.rotation.y = b; m.position.copy(P2W(p.x, p.y, ctx.ground(p.x, p.y) + 0.14)); this.root.add(m); got.push({ x: p.x, y: p.y, m });
    }
    if (got.length < 3) { for (const q of got) this.root.remove(q.m); mat.dispose(); this.wait = 12; return; }
    this.moment = { D, left: got, n: got.length, cx, cy }; UI.toast(`${D.icon} ${tr(D.start)}`, 'info', 4200);
  }
  momentFrame(ctx, e) {
    const M = this.moment, P = this.player.pos;
    if (ctx.s.event || ctx.s.mission || Math.hypot(M.cx - P.x, M.cy - P.y) > 45) return this.endMoment();   // walked away: that is fine, it just tidies itself up
    if (!ctx.playing) return;
    for (let i = M.left.length - 1; i >= 0; i--) {
      const q = M.left[i]; if (Math.hypot(q.x - P.x, q.y - P.y) > 0.85) continue;
      this.root.remove(q.m); M.left.splice(i, 1); this.sfx('coin'); this.tap(0.2, 20);
      if (M.left.length) UI.toast(`${M.D.icon} ${M.n - M.left.length}/${M.n}`, 'info', 1200);
      else { e.c.moments = (e.c.moments || 0) + 1; const s = ctx.s; s.mood = Math.min(100, (s.mood || 0) + 5); UI.toast(`${M.D.icon} ${tr(M.D.thanks)}`, 'good', 3400); this.sfx('good'); this.endMoment(); ctx.G.save(); return; }
    }
  }
  endMoment() { if (!this.moment) return; for (const q of this.moment.left) this.root.remove(q.m); if (this.mm) this.mm.dispose(); this.moment = null; this.wait = 150 + Math.random() * 90; }

  // ---------------------------------------------------------------------------------------------------------- riding
  toggleRide() { if (this.player.ride) return this.ride(false); if (!this.area || !this.shown) return UI.toast(tr('You can ride when you are outside.'), 'info'); if (!rideKind(this.G.state)) return UI.toast(`⭐ ${tr('Find 6 hidden stars to get a scooter.')}`, 'info'); this.ride(true); }
  ride(on) {
    const P = this.player, ch = P.ch; if (on === !!P.ride) return;
    if (on) {
      const kind = rideKind(this.G.state); this.rm = rideMesh(kind); this.hadAid = ch.aid;
      if (kind === 'seat' && ch.aid) ch.setAid(null);
      this.rm.position.y = -this.rm.userData.lift; ch.root.add(this.rm); P.ride = kind; P.lift = this.rm.userData.lift; this.pose(); this.tap(0.3, 30);
    } else {
      P.ride = null; P.lift = 0; ch.root.remove(this.rm); this.rm.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } }); this.rm = null; ch.root.rotation.z = 0;
      ch.lock = false; ch.play('Idle', 0.2); if (this.hadAid && !ch.aid) ch.setAid(this.hadAid);
    }
    this.bRide.classList.toggle('on', on); this.bJump.hidden = on || !this.shown || !!this.G.state.aid; P.apply();
  }
  pose() { const ch = this.player.ch, p = this.rm.userData.pose; if (p && ch.currentName !== p) ch.play(p, 0.2); if (p) ch.lock = true; }
  rideFrame(dt, calm) {
    const P = this.player, v = P.vel.length(); this.pose();
    for (const w of this.rm.userData.wheels) w.p.rotation.x += v / w.R * dt;
    this.lean += ((calm ? 0 : Math.max(-0.2, Math.min(0.2, (P.turn || 0) * v * 0.02))) - this.lean) * Math.min(1, dt * 7); P.ch.root.rotation.z = this.lean;
  }

  // ---------------------------------------------------------------------------------------------------------- the Explore app
  page(G, close) {
    const s = G.state, e = exploreState(s), c = counts(e), kind = rideKind(s), line = (t, a, b) => h('div', { class: 'bill' }, h('div', { style: { flex: 1 } }, h('b', {}, t), h('div', { class: 'ex-bar' }, h('i', { style: { width: Math.min(100, a / b * 100) + '%' } }))), h('span', {}, `${Math.min(b, Math.floor(a))}/${b}`));
    return h('div', { class: 'act' },
      h('p', { class: 'lead' }, 'Wander and find things'), h('p', { class: 'tip' }, 'Stars and viewpoints are hidden in every part of the city. There is no rush, and you can’t miss out.'),
      line('⭐ Hidden stars', c.stars, STAR_TOTAL), line('🔭 Viewpoints', c.views, VIEW_TOTAL),
      h('div', { class: 'tier-h' }, 'Side goals'),
      ...e.goals.map((g) => { const D = GOALS[g.i % GOALS.length]; return line(D[2], Math.max(0, c[D[0]] - (g.base || 0)), D[1]); }),
      h('div', { class: 'tier-h' }, 'Your ride'),
      kind ? h('div', { class: 'row' }, h('span', {}, kind === 'power' ? '⚡ Power boost for your wheelchair' : kind === 'bike' ? '🚲 City bike' : '🛴 Scooter'), h('button', { class: 'primary sm', id: 'ex-ride', onclick: () => { close && close(); setTimeout(() => this.toggleRide(), 350); } }, this.player.ride ? 'Get off' : 'Ride'))
        : h('p', { class: 'tip' }, 'Find 6 hidden stars to get a scooter.'),
      ...Object.entries(AREAS).map(([k, A]) => { const been = !!e.places[k], got = A.stars.map((_, i) => !!e.stars[starId(k, i)]), miss = A.stars.findIndex((_, i) => !got[i]);
        return h('div', {}, h('div', { class: 'tier-h' }, `${A.icon} ${tr(A.name)}`), h('div', { class: 'ex-stars', role: 'img', 'aria-label': `${got.filter(Boolean).length}/${got.length}` }, ...got.map((g) => h('span', { class: g ? '' : 'no' }, '⭐')), ...A.views.map((_, i) => h('span', { class: e.views[k + 'v' + i] ? '' : 'no' }, '🔭'))),
          !been ? h('p', { class: 'tip ex-hint' }, 'Go there to start finding things.') : miss < 0 ? h('p', { class: 'ok ex-hint' }, 'All stars found!') : h('p', { class: 'tip ex-hint' }, `💡 ${tr(A.stars[miss][2])}${A.stars[miss][3] ? ' · ' + tr('It floats: jump!') : ''}`)); }));
  }
}

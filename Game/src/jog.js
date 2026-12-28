// REAL — Park Jog: a running game through Brighter Park, seen from behind your runner. Three lanes; grab water, fruit and stars,
// hop over cones, puddles and logs, and keep a streak going for double and triple points. A magnet pulls treats to you and a
// bubble forgives one bump. Nobody loses: a bump is only a short stumble. 40 seconds a run, and the pace rises gently.
// Controls: swipe or tap left / right, swipe up (or tap the middle) to jump, or arrow keys / A, D, W, Space, or a game controller.
// Calm mode: slower, no camera sway, no logs across the path, longer gaps.
import { h, UI } from './ui.js';
import { tr } from './i18n.js';
import { isCalm } from './calm.js';

const LANES = 3, RUN_S = 40, W = 360, H = 520, RY = H - 70, HOR = 178, LW = 104;
const ITEMS = [
  { e: '💧', pts: 1, good: true, w: 5 }, { e: '🍎', pts: 1, good: true, w: 4 }, { e: '🍌', pts: 1, good: true, w: 3 },
  { e: '⭐', pts: 3, good: true, w: 1.2 }, { e: '🚧', good: false, w: 2.4 }, { e: '💦', good: false, w: 1.6, puddle: true },
  { e: '🧲', good: true, pts: 0, w: 0.35, power: 'magnet', from: 6 }, { e: '🫧', good: true, pts: 0, w: 0.35, power: 'shield', from: 4 },
];
const LOG = { e: '🪵', good: false, log: true };
const pickItem = (t) => { const L = ITEMS.filter((i) => !(i.from > t)), sum = L.reduce((a, i) => a + i.w, 0); let r = Math.random() * sum; for (const i of L) { if ((r -= i.w) < 0) return i; } return L[0]; };
const FUR = { Fox: ['#e8682a', '#fff4e6'], Cat: ['#8a8d96', '#e8e8ee'], Dog: ['#c98a4a', '#f3dfc4'], Horse: ['#7a5230', '#3a2618'], Bird: ['#2a9fd6', '#f5c84a'], Elephant: ['#9aa0ab', '#c9ced8'], Lion: ['#e0a83a', '#9a5a22'], Cow: ['#f1f1f1', '#2a2a2e'], Dolphin: ['#6fa8dc', '#dff0ff'], Jax: ['#e8682a', '#fff4e6'] };
const streakX = (n) => (n >= 12 ? 3 : n >= 5 ? 2 : 1);

// ---------------------------------------------------------------- drawing: everything is painted once per size and reused
const sprites = new Map();
function sprite(name, w, hh, fn) {
  let c = sprites.get(name); if (c) return c;
  c = document.createElement('canvas'); c.width = w * 2; c.height = hh * 2; const g = c.getContext('2d'); g.scale(2, 2); g.lineJoin = g.lineCap = 'round'; fn(g, w, hh); c.w = w; c.h = hh; sprites.set(name, c); return c;
}
const oval = (g, x, y, rx, ry, f) => { g.fillStyle = f; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill(); };
const rr = (g, x, y, w, hh, r, f) => { g.fillStyle = f; g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + hh, r); g.arcTo(x + w, y + hh, x, y + hh, r); g.arcTo(x, y + hh, x, y, r); g.arcTo(x, y, x + w, y, r); g.fill(); };
const grad = (g, x0, y0, x1, y1, ...c) => { const q = g.createLinearGradient(x0, y0, x1, y1); c.forEach((k, i) => q.addColorStop(i / (c.length - 1), k)); return q; };
const star = (g, x, y, r, f, s) => { g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.48 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); g.lineWidth = r * 0.16; g.strokeStyle = s; g.stroke(); g.fillStyle = f; g.fill(); };
const ART = {
  '💧': () => sprite('water', 60, 80, (g) => { rr(g, 22, 4, 16, 10, 3, '#2a5bd2'); rr(g, 12, 14, 36, 62, 11, grad(g, 12, 0, 48, 0, '#8fd3ff', '#4fb0f0', '#2f86d6')); rr(g, 12, 34, 36, 20, 2, '#fff'); g.fillStyle = '#2f86d6'; g.beginPath(); g.moveTo(30, 36); g.quadraticCurveTo(39, 47, 30, 51); g.quadraticCurveTo(21, 47, 30, 36); g.fill(); rr(g, 16, 20, 5, 48, 2.5, 'rgba(255,255,255,.6)'); }),
  '🍎': () => sprite('apple', 70, 76, (g) => { oval(g, 25, 45, 21, 25, grad(g, 0, 20, 70, 72, '#ff6a5a', '#d9281e', '#a31712')); oval(g, 45, 45, 21, 25, grad(g, 0, 20, 70, 72, '#ff5648', '#d9281e', '#98120e')); g.strokeStyle = '#6a3f1c'; g.lineWidth = 5; g.beginPath(); g.moveTo(35, 26); g.quadraticCurveTo(34, 14, 40, 7); g.stroke(); g.save(); g.translate(48, 13); g.rotate(-0.5); oval(g, 0, 0, 12, 6, '#4fae3c'); g.restore(); oval(g, 18, 36, 5, 9, 'rgba(255,255,255,.55)'); }),
  '🍌': () => sprite('banana', 80, 70, (g) => { g.strokeStyle = '#c79212'; g.lineWidth = 22; g.beginPath(); g.moveTo(15, 18); g.quadraticCurveTo(26, 58, 66, 48); g.stroke(); g.strokeStyle = '#ffd83d'; g.lineWidth = 17; g.stroke(); g.strokeStyle = '#fff0a0'; g.lineWidth = 4; g.beginPath(); g.moveTo(20, 20); g.quadraticCurveTo(31, 50, 62, 44); g.stroke(); oval(g, 14, 12, 5, 6, '#6a4a1c'); oval(g, 70, 48, 5, 5, '#6a4a1c'); }),
  '⭐': () => sprite('star', 80, 80, (g) => { star(g, 40, 42, 34, grad(g, 0, 8, 0, 76, '#fff2a0', '#ffc928', '#f29a12'), '#b86a08'); oval(g, 31, 32, 7, 4, 'rgba(255,255,255,.75)'); }),
  '🚧': () => sprite('cone', 76, 86, (g) => { rr(g, 4, 70, 68, 13, 5, '#c24a12'); g.fillStyle = grad(g, 14, 0, 62, 0, '#ff9a4a', '#f56a1c', '#c94a0c'); g.beginPath(); g.moveTo(32, 5); g.lineTo(44, 5); g.lineTo(62, 73); g.lineTo(14, 73); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(27, 25); g.lineTo(49, 25); g.lineTo(53, 40); g.lineTo(23, 40); g.fill(); g.beginPath(); g.moveTo(20, 52); g.lineTo(56, 52); g.lineTo(59, 63); g.lineTo(17, 63); g.fill(); }),
  '💦': () => sprite('puddle', 110, 40, (g) => { oval(g, 55, 22, 52, 15, '#2f6fa8'); oval(g, 55, 20, 47, 12, grad(g, 0, 8, 0, 34, '#a8dcff', '#4f9fd8')); oval(g, 38, 17, 14, 3, 'rgba(255,255,255,.75)'); oval(g, 74, 24, 9, 2, 'rgba(255,255,255,.5)'); }),
  '🧲': () => sprite('magnet', 80, 80, (g) => { oval(g, 40, 40, 38, 38, 'rgba(255,255,255,.35)'); g.lineCap = 'butt'; g.lineWidth = 16; g.strokeStyle = '#d9281e'; g.beginPath(); g.moveTo(22, 58); g.lineTo(22, 38); g.arc(40, 38, 18, Math.PI, 0); g.lineTo(58, 58); g.stroke(); g.fillStyle = '#f1f1f1'; g.fillRect(14, 54, 16, 12); g.fillRect(50, 54, 16, 12); }),
  '🫧': () => sprite('bubble', 80, 80, (g) => { oval(g, 40, 40, 34, 34, 'rgba(150,220,255,.45)'); g.lineWidth = 4; g.strokeStyle = '#eaffff'; g.beginPath(); g.arc(40, 40, 33, 0, 7); g.stroke(); oval(g, 28, 27, 9, 6, 'rgba(255,255,255,.9)'); }),
  '🪵': () => sprite('log', 330, 56, (g) => { rr(g, 6, 8, 318, 42, 20, grad(g, 0, 8, 0, 50, '#b07a48', '#8a5a30', '#5f3b1c')); g.strokeStyle = 'rgba(60,34,14,.5)'; g.lineWidth = 3; for (const [a, b, y] of [[40, 130, 20], [160, 260, 30], [70, 180, 40], [210, 300, 18]]) { g.beginPath(); g.moveTo(a, y); g.lineTo(b, y + 1); g.stroke(); } oval(g, 20, 29, 14, 20, '#e2bd8c'); g.strokeStyle = '#a87a48'; g.lineWidth = 2; for (const r of [4, 8]) { g.beginPath(); g.ellipse(20, 29, r, r * 1.4, 0, 0, 7); g.stroke(); } for (const x of [110, 235]) { oval(g, x, 9, 10, 5, '#5fae3c'); oval(g, x + 12, 11, 7, 4, '#4a962e'); } }),
};
const tree = (k) => sprite('tree' + k, 150, 220, (g) => { g.fillStyle = grad(g, 60, 0, 92, 0, '#8a6038', '#5a3c20'); g.beginPath(); g.moveTo(64, 218); g.lineTo(69, 110); g.lineTo(83, 110); g.lineTo(90, 218); g.fill(); const C = [['#2f7a35', '#46a046', '#6cc25a'], ['#3a8030', '#5aa83c', '#8ccf56'], ['#b8621c', '#e08a2a', '#f7b64a']][k]; for (const [i, c] of C.entries()) for (const [x, y, r] of [[48, 92, 40], [102, 92, 40], [75, 56, 46], [75, 100, 42]]) oval(g, x - i * 5, y - i * 9, r - i * 10, r - i * 11, c); });
const bush = () => sprite('bush', 100, 60, (g) => { for (const [x, y, r, c] of [[26, 40, 22, '#357f38'], [72, 40, 24, '#357f38'], [50, 32, 27, '#46a046'], [44, 26, 16, '#6cc25a']]) oval(g, x, y, r, r * 0.85, c); for (const [x, y, c] of [[24, 34, '#ff8fb0'], [64, 28, '#ffe07a'], [80, 40, '#ff8fb0'], [46, 44, '#fff']]) oval(g, x, y, 4, 4, c); });
const lamp = () => sprite('lamp', 40, 200, (g) => { rr(g, 17, 34, 6, 164, 3, '#2a2f3c'); rr(g, 11, 186, 18, 13, 4, '#2a2f3c'); rr(g, 10, 10, 20, 26, 6, '#ffe9b0'); rr(g, 7, 6, 26, 7, 3, '#2a2f3c'); });
const benchS = () => sprite('bench', 110, 64, (g) => { for (const y of [8, 20, 34]) rr(g, 4, y, 102, 9, 3, y === 34 ? '#b5793f' : '#a0672f'); for (const x of [14, 88]) rr(g, x, 8, 7, 54, 2, '#2a2f3c'); });
const backdrop = () => sprite('sky', W + 160, HOR + 20, (g, w) => {
  const y1 = HOR + 20; g.fillStyle = grad(g, 0, 0, 0, y1, '#4a9fe8', '#9fd4f7', '#ffe9c4'); g.fillRect(0, 0, w, y1);
  const s = g.createRadialGradient(385, 62, 6, 385, 62, 90); s.addColorStop(0, 'rgba(255,250,215,1)'); s.addColorStop(0.25, 'rgba(255,240,180,.65)'); s.addColorStop(1, 'rgba(255,240,180,0)'); g.fillStyle = s; g.fillRect(0, 0, w, y1);
  for (const [x, y, k] of [[70, 50, 1], [250, 34, 0.8], [455, 96, 0.7], [175, 92, 0.6]]) for (const [dx, dy, r] of [[-26, 4, 15], [0, -4, 21], [24, 3, 16], [0, 8, 24]]) oval(g, x + dx * k, y + dy * k, r * k * 1.3, r * k * 0.7, 'rgba(255,255,255,.8)');
  let q = 9; const rnd = () => (q = (q * 16807) % 2147483647) / 2147483647;
  for (let x = -5; x < w; x += 20 + rnd() * 14) { const hh = 28 + rnd() * 62, bw = 18 + rnd() * 16; g.fillStyle = ['#8fa6c8', '#9cb2d0', '#8199be'][Math.floor(rnd() * 3)]; g.fillRect(x, y1 - 16 - hh, bw, hh + 16); g.fillStyle = 'rgba(255,244,200,.55)'; for (let a = 4; a < bw - 4; a += 6) for (let b = 6; b < hh - 6; b += 9) if (rnd() > 0.45) g.fillRect(x + a, y1 - 16 - hh + b, 3, 4); }
  for (const [c, a, b] of [['#7fb77a', 26, 0.021], ['#5fa35a', 17, 0.034]]) { g.fillStyle = c; g.beginPath(); g.moveTo(0, y1); for (let x = 0; x <= w; x += 6) g.lineTo(x, y1 - a - Math.sin(x * b + a) * a * 0.4); g.lineTo(w, y1); g.fill(); }
});

/** the runner from behind: jacket, shorts, swinging arms and legs, and the ears and tail of your REAL */
function runner(g, kind, jacket, ph, air, stumble, aid) {
  const [fur, two] = FUR[kind] || FUR.Fox, sw = air ? 0.75 : Math.sin(ph), limb = (x0, y0, x1, y1, x2, y2, w, c) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(x1, y1, x2, y2); g.stroke(); };
  g.save(); g.lineCap = g.lineJoin = 'round'; if (stumble) g.rotate(Math.sin(ph * 1.7) * 0.12); g.translate(0, air ? 0 : -Math.abs(Math.cos(ph)) * 5);
  if (aid === 'chair') {   // a sports chair from behind: tilted wheels that turn, a low back, hands on the rims
    rr(g, -20, -40, 40, 12, 4, '#23283a');
    for (const s of [-1, 1]) { g.save(); g.translate(s * 25, -21); g.rotate(s * 0.1); g.strokeStyle = '#1b2030'; g.lineWidth = 5; g.beginPath(); g.ellipse(0, 0, 7, 21, 0, 0, 7); g.stroke(); g.strokeStyle = '#c9d2e2'; g.lineWidth = 1.6; for (let i = 0; i < 4; i++) { const a = ph * 0.6 + i * Math.PI / 4; g.beginPath(); g.moveTo(-Math.cos(a) * 6, -Math.sin(a) * 19); g.lineTo(Math.cos(a) * 6, Math.sin(a) * 19); g.stroke(); } g.restore(); }
  } else for (const s of [-1, 1]) { const k = sw * s, lift = Math.max(0, k); limb(s * 9, -32, s * 12, -18, s * 10, -4 - lift * 19, 12, '#23283a'); rr(g, s * 10 - 8, -7 - lift * 21, 16, 11 - lift * 2, 5, lift > 0.35 ? '#d23b2a' : '#fff'); }
  if (kind === 'Fox' || kind === 'Jax' || kind === 'Lion' || kind === 'Cat' || kind === 'Dog' || kind === 'Horse') { const t = Math.sin(ph * 0.5) * 10, big = kind === 'Fox' || kind === 'Jax' || kind === 'Horse'; limb(0, -34, 14 + t, -30, 21 + t, -50, big ? 15 : 7, kind === 'Horse' ? two : fur); if (kind !== 'Cat') oval(g, 21 + t, -52, big ? 8 : 6, big ? 9 : 7, two); }
  for (const s of [-1, 1]) { const k = -sw * s; limb(s * 17, -62, s * 29, -50, s * 24, -44 - k * 15, 11, jacket); oval(g, s * 24, -44 - k * 15, 6, 6, fur); if (aid === 'crutches') { limb(s * 24, -46 - k * 15, s * 28, -24 - k * 8, s * 31, -1 - Math.max(0, k) * 9, 4.5, '#c9d2e2'); oval(g, s * 31, -1 - Math.max(0, k) * 9, 4, 3, '#23283a'); } }
  rr(g, -19, -70, 38, 42, 13, jacket); rr(g, -19, -70, 11, 42, 9, 'rgba(255,255,255,.12)'); rr(g, -10, -57, 20, 5, 2.5, '#e8b23a'); rr(g, -16, -33, 32, 6, 3, '#fff');
  const hy = -88; const ear = (fn) => { for (const s of [-1, 1]) { g.save(); g.scale(s, 1); fn(); g.restore(); } };
  if (kind === 'Lion') oval(g, 0, hy, 30, 29, two);
  if (kind === 'Elephant') ear(() => oval(g, 25, hy, 14, 18, two));
  if (kind === 'Dog') ear(() => { g.save(); g.translate(20, hy + 2); g.rotate(-0.25); oval(g, 0, 0, 7, 15, '#8a5a2c'); g.restore(); });
  if (/Fox|Jax|Cat|Horse|Cow/.test(kind)) ear(() => { g.fillStyle = fur; g.beginPath(); g.moveTo(4, hy - 14); g.lineTo(kind === 'Cow' ? 32 : 17, hy - (kind === 'Cow' ? 10 : 37)); g.lineTo(21, hy - 6); g.fill(); if (/Fox|Jax/.test(kind)) { g.fillStyle = '#2a1a12'; g.beginPath(); g.moveTo(13, hy - 29); g.lineTo(17, hy - 37); g.lineTo(19, hy - 25); g.fill(); } });
  oval(g, 0, hy, 22, 21, fur); oval(g, 0, hy, 22, 21, grad(g, -20, hy - 20, 20, hy + 20, 'rgba(255,255,255,.16)', 'rgba(255,255,255,0)', 'rgba(0,0,0,.18)'));
  if (kind === 'Cow') { oval(g, -8, hy - 5, 9, 8, two); oval(g, 11, hy + 6, 6, 5, two); }
  if (kind === 'Horse') rr(g, -5, hy - 24, 10, 40, 5, two);
  if (kind === 'Bird') { g.fillStyle = two; g.beginPath(); g.moveTo(-6, hy - 18); g.lineTo(0, hy - 36); g.lineTo(7, hy - 18); g.fill(); }
  if (kind === 'Dolphin') { g.fillStyle = '#5a94ca'; g.beginPath(); g.moveTo(-3, hy - 17); g.quadraticCurveTo(2, hy - 35, 13, hy - 34); g.quadraticCurveTo(8, hy - 24, 10, hy - 14); g.fill(); }
  rr(g, -22, hy - 7, 44, 7, 3, '#d23b2a'); g.restore();
}

/** play one run; resolves { score, stars, bumps } (or null if closed before starting) */
export function parkJog(G) {
  const best = (G.state.stats && G.state.stats.jogBest) || 0;
  if (!document.getElementById('jog-css')) { const st = document.createElement('style'); st.id = 'jog-css'; st.textContent = '.jog-pads .jog-jump{flex:1.3;min-height:64px;font-size:20px;touch-action:none}.jog-mult{color:#ffb84a;font-size:1.1rem;min-width:3em;text-align:center}'; document.head.appendChild(st); }
  return UI.sheet('Park Jog', (close) => {
    const cv = h('canvas', { class: 'jog-cv', width: W * 2, height: H * 2, 'aria-label': tr('Running game: move left and right to collect water, fruit and stars') });
    const scoreEl = h('b', { id: 'jog-score' }, '0'), multEl = h('b', { class: 'jog-mult' }, ''), timeEl = h('span', { id: 'jog-time' }, `${RUN_S}s`);
    const hud = h('div', { class: 'jog-hud' }, scoreEl, multEl, timeEl);
    const startBtn = h('button', { class: 'primary', id: 'jog-start' }, '▶ ' + tr('Start running'));
    const intro = h('p', { class: 'lead' }, 'Grab 💧 🍎 🍌 and ⭐. Jump over 🚧 and 💦, or go around. Swipe left, right and up.');
    const lr = (d, lbl, id) => h('button', { class: 'ghost jog-lr', id, 'aria-label': tr(lbl), onpointerdown: (e) => { e.preventDefault(); move(d); } }, d < 0 ? '◀' : '▶');
    const pads = h('div', { class: 'jog-pads' }, lr(-1, 'Move left', 'jog-left'), h('button', { class: 'ghost jog-jump', id: 'jog-jump', onpointerdown: (e) => { e.preventDefault(); jump(); } }, '⬆ ' + tr('Jump')), lr(1, 'Move right', 'jog-right'));
    const wrap = h('div', { class: 'act jog' }, intro, hud, cv, pads, h('div', { class: 'row' }, h('small', { class: 'jog-best' }, best ? `${tr('Best')}: ${best}` : ''), startBtn));
    const g = cv.getContext('2d'); g.scale(2, 2);
    const S = { lane: 1, x: 1, items: [], t: 0, score: 0, stars: 0, fruit: 0, bumps: 0, slow: 0, combo: 0, top: 0, spawn: 0.6, dist: 0, z: 0, vz: 0, magnet: 0, shield: false, logT: 11, running: false, over: false, pop: [], bits: [], best: false };
    const calm = isCalm() || document.body.classList.contains('a11y-calm'), kind = G.state.species || 'Fox';
    const oc = G.state.outfit && G.state.outfit.jacket, jacket = typeof oc === 'number' && oc > 0x222222 ? '#' + oc.toString(16).padStart(6, '0') : '#2a5bd2';
    const move = (d) => { if (S.running) S.lane = Math.max(0, Math.min(LANES - 1, S.lane + d)); };
    const jump = () => { if (S.running && S.z <= 0) { S.vz = calm ? 300 : 340; S.z = 0.1; G.sfx('whoosh'); } };
    const key = (e) => {
      if (!wrap.isConnected) return document.removeEventListener('keydown', key);
      if (/ArrowLeft|^a$/i.test(e.key)) { move(-1); e.preventDefault(); } if (/ArrowRight|^d$/i.test(e.key)) { move(1); e.preventDefault(); }
      if (S.running && (e.key === 'ArrowUp' || e.key === ' ' || /^w$/i.test(e.key))) { jump(); e.preventDefault(); }
    };
    document.addEventListener('keydown', key);
    let from = null;
    cv.addEventListener('pointerdown', (e) => { from = [e.clientX, e.clientY]; e.preventDefault(); });
    // a swipe counts as soon as it is clear, not when the finger lifts (once per touch)
    cv.addEventListener('pointermove', (e) => { if (!from) return; const dx = e.clientX - from[0], dy = e.clientY - from[1]; if (dy < -24 && -dy > Math.abs(dx)) jump(); else if (Math.abs(dx) > 24) move(dx > 0 ? 1 : -1); else return; from = null; });
    cv.addEventListener('pointercancel', () => { from = null; });
    cv.addEventListener('pointerup', (e) => {
      if (!from) return; const r = cv.getBoundingClientRect(), dx = e.clientX - from[0], dy = e.clientY - from[1], u = (e.clientX - r.left) / r.width; from = null;
      if (dy < -24 && -dy > Math.abs(dx)) jump(); else if (Math.abs(dx) > 24) move(dx > 0 ? 1 : -1); else if (u > 0.36 && u < 0.64) jump(); else move(u < 0.5 ? -1 : 1);
    });
    let padPrev = 0, padUp = false;
    const pad = () => { try { const p = [...(navigator.getGamepads ? navigator.getGamepads() : [])].find(Boolean); if (!p) return; const on = (i) => !!(p.buttons[i] && p.buttons[i].pressed), x = p.axes[0] || 0, d = on(14) ? -1 : on(15) ? 1 : x < -0.5 ? -1 : x > 0.5 ? 1 : 0; if (d && d !== padPrev) move(d); padPrev = d; const u = on(0) || on(12) || (p.axes[1] || 0) < -0.6; if (u && !padUp) jump(); padUp = u; } catch (e) {} };
    // track place (lane, y) → screen: y runs from far (small) to the runner at RY
    const bend = () => (calm ? 0 : Math.sin(S.dist * 0.0011) * 70);
    const proj = (lane, y) => { const d = RY - y, s = 1 / (1 + Math.max(-60, d) / 150), far = Math.max(0, d) / 900; return { s, x: W / 2 + (lane - 1) * LW * s + bend() * far * far * 2.2 - (S.x - 1) * 14 * (1 - s), y: HOR + (RY + 12 - HOR) * s }; };
    const put = (sp, x, y, s, a = 1) => { if (s <= 0.02) return; g.globalAlpha = a; g.drawImage(sp, x - sp.w * s / 2, y - sp.h * s, sp.w * s, sp.h * s); g.globalAlpha = 1; };
    const quad = (l0, l1, y0, y1, c) => { const a = proj(l0, y0), b = proj(l1, y0), d = proj(l1, y1), e = proj(l0, y1); g.fillStyle = c; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.lineTo(d.x, d.y); g.lineTo(e.x, e.y); g.fill(); };
    const draw = () => {
      const b = bend(); g.drawImage(backdrop(), -80 - b * 0.7 - (S.x - 1) * 5, -4, W + 160, HOR + 20);
      g.fillStyle = grad(g, 0, HOR, 0, H, '#7cc06a', '#4c9a4a', '#3a8440'); g.fillRect(0, HOR + 10, W, H);
      // ground: mown stripes, a sandy path that bends into the distance, white edges and lane dashes, all moving with you
      const step = 90, o = S.dist % (step * 2), top = RY - 1500;
      for (let y = RY + 80 + o; y > top; y -= step * 2) quad(-14, 16, Math.max(top, y - step), Math.min(RY + 90, y), 'rgba(255,255,255,.07)');
      const seg = [90, -40, -160, -330, -600, -1000, -1500].map((v) => RY + v);
      for (let i = 0; i < seg.length - 1; i++) { quad(-0.72, 2.72, seg[i + 1], seg[i], '#f5ecd6'); quad(-0.64, 2.64, seg[i + 1], seg[i], '#dcb887'); quad(-0.1, 2.1, seg[i + 1], seg[i], 'rgba(255,240,210,.18)'); }
      for (let y = RY + 80 + S.dist % 84; y > RY - 900; y -= 84) for (const l of [0.5, 1.5]) quad(l - 0.025, l + 0.025, y - 40, Math.min(y, RY + 80), 'rgba(255,255,255,.7)');
      // things to draw, far to near: trees and lamps beside the path, treats and obstacles on it, and the runner
      const list = []; const gap = 130, n0 = Math.floor(S.dist / gap);
      for (let k = n0 + 10; k >= n0 - 1; k--) for (const s of [-1, 1]) { const y = RY + S.dist - k * gap - (s > 0 ? 50 : 0); if (y > RY + 60 || k < 0) continue; const q = (k * 7 + (s > 0 ? 3 : 0)) % 6; list.push({ y, l: 1 + s * (2.35 + (k * 5 % 4) * 0.35), sp: q === 1 ? lamp() : q === 3 ? bush() : q === 5 ? benchS() : tree(q === 4 ? 2 : k % 2), k: q === 1 ? 0.95 : q === 3 || q === 5 ? 0.9 : 1.25 }); }
      for (const it of S.items) list.push({ y: it.y, it }); list.push({ y: RY + 0.5, me: true }); list.sort((a, c) => a.y - c.y);
      for (const q of list) {
        if (q.me) {
          const p = proj(S.x, RY), sh = 1 - Math.min(0.55, S.z / 130); g.globalAlpha = 0.28 * sh; oval(g, p.x, p.y, 26 * sh, 7 * sh, '#000'); g.globalAlpha = 1;
          if (S.magnet > 0) { g.strokeStyle = 'rgba(255,90,70,.55)'; g.lineWidth = 3; for (let i = 0; i < 2; i++) { const r = calm ? 40 + i * 20 : 34 + ((S.t * 60 + i * 22) % 44); g.beginPath(); g.ellipse(p.x, p.y, r, r * 0.28, 0, 0, 7); g.stroke(); } }
          g.save(); g.translate(p.x, p.y - S.z); g.rotate((S.lane - S.x) * 0.16); g.scale(1.08, 1.08); runner(g, kind, jacket, calm ? S.dist * 0.045 : S.dist * 0.058, S.z > 0, S.slow > 0, G.state.aid); g.restore();
          if (S.shield) { g.globalAlpha = 0.85; put(ART['🫧'](), p.x, p.y + 12 - S.z, 1.75, 0.6); }
          continue;
        }
        const it = q.it, p = proj(it ? (it.k.log ? 1 : it.lx == null ? it.lane : it.lx) : q.l, q.y), fade = Math.min(1, (q.y - (RY - 1150)) / 200); if (fade <= 0) continue;
        if (!it) { g.globalAlpha = 0.16 * fade; oval(g, p.x, p.y, 46 * p.s, 9 * p.s, '#000'); put(q.sp, p.x, p.y, p.s * q.k, fade); continue; }
        const art = ART[it.k.e] && ART[it.k.e](); if (!art) continue;
        const float = it.k.good ? 12 + (it.high || 0) + (calm ? 0 : Math.sin(S.t * 4 + it.lane * 2) * 4) : 0; g.globalAlpha = 0.22; if (!it.k.puddle) oval(g, p.x, p.y, (it.k.log ? 150 : 20) * p.s, 6 * p.s, '#000'); g.globalAlpha = 1;
        if (it.k.good) { const r = 34 * p.s, a = g.createRadialGradient(p.x, p.y - (float + 28) * p.s, 1, p.x, p.y - (float + 28) * p.s, r); a.addColorStop(0, 'rgba(255,255,230,.65)'); a.addColorStop(1, 'rgba(255,255,230,0)'); g.fillStyle = a; g.fillRect(p.x - r, p.y - (float + 28) * p.s - r, r * 2, r * 2); }
        put(art, p.x, p.y - float * p.s + (it.k.puddle ? 14 * p.s : 0), p.s * (it.k.good ? 0.78 : it.k.log ? 1 : 0.86), fade);
      }
      for (const d of S.bits) { g.globalAlpha = Math.max(0, d.l / d.m); oval(g, d.x, d.y, d.r, d.r, d.c); } g.globalAlpha = 1;
      if (S.magnet > 0) { rr(g, W / 2 - 50, 14, 100, 8, 4, 'rgba(14,19,34,.4)'); rr(g, W / 2 - 50, 14, Math.max(8, 100 * S.magnet / 6), 8, 4, '#ff6a5a'); }
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
      for (const p of S.pop) { const u = p.t / 0.8, k = calm ? 1 : Math.min(1, 0.6 + u * 3); g.globalAlpha = Math.max(0, 1 - u * u); g.font = `800 ${Math.round((p.big ? 34 : 25) * k)}px "Barlow Condensed", system-ui, sans-serif`; g.lineWidth = 6; g.strokeStyle = 'rgba(20,26,44,.85)'; g.strokeText(p.s, p.x, p.y - p.t * 55); g.fillStyle = p.c; g.fillText(p.s, p.x, p.y - p.t * 55); }
      g.globalAlpha = 1;
    };
    const say = (s, c, big) => S.pop.push({ s, x: big ? W / 2 : proj(S.x, RY).x, y: big ? 150 : RY - 125 - S.pop.length * 24, t: 0, c, big });
    const spray = (n, colors, up) => { if (calm) return; const p = proj(S.x, RY); for (let i = 0; i < n; i++) S.bits.push({ x: p.x + (Math.random() - 0.5) * 30, y: p.y - up - Math.random() * 20, vx: (Math.random() - 0.5) * 170, vy: -60 - Math.random() * 130, r: 2 + Math.random() * 3, c: colors[i % colors.length], l: 0.5, m: 0.5 }); };
    let last = 0, raf = 0;
    const hit = (it) => {
      it.hit = true; const k = it.k;
      if (k.good) {
        if (k.power) { if (k.power === 'magnet') S.magnet = 6; else S.shield = true; say(tr(k.power === 'magnet' ? 'Magnet!' : 'Bubble!'), '#8fe0ff'); G.sfx('good'); return; }
        const m0 = streakX(S.combo); S.combo++; S.top = Math.max(S.top, S.combo); const m = streakX(S.combo), pts = k.pts * m; S.score += pts; if (k.e === '⭐') S.stars++; else S.fruit++;
        say('+' + pts, k.e === '⭐' ? '#ffd83d' : '#b8ff9a'); spray(k.e === '⭐' ? 12 : 6, ['#ffe07a', '#fff'], 40); G.sfx('coin'); if (m > m0) { say(`${tr('Streak')} ×${m}`, '#ffb84a', true); G.sfx('good'); }
        if (best && !S.best && S.score > best) { S.best = true; say('🏅 ' + tr('New best!'), '#ffe07a', true); }
      } else if (S.shield) { S.shield = false; say(tr('Pop! No bump'), '#8fe0ff'); spray(10, ['#dff6ff', '#8fe0ff'], 40); G.sfx('click'); }
      else { S.combo = 0; S.bumps++; S.slow = k.puddle ? 0.7 : 0.9; say(tr(k.puddle ? 'Splash!' : 'Oops!'), '#fff'); spray(9, k.puddle ? ['#8fd3ff', '#fff'] : ['#e8d3ae', '#cfae7e'], 4); G.sfx('click'); }
    };
    const spawn = () => {
      S.spawn = Math.max(0.42, 0.85 - S.t * 0.008) * (calm ? 1.25 : 1); const y = RY - 760;
      if (!calm && S.t > S.logT && S.t < RUN_S - 4) { S.logT = S.t + 8.5; S.spawn = 1.3; S.items.push({ k: LOG, lane: 1, y }); const lane = Math.floor(Math.random() * LANES); for (let i = -1; i < 2; i++) S.items.push({ k: ITEMS[3], lane, y: y + i * 60, high: 62 - Math.abs(i) * 22 }); return; }
      const lane = Math.floor(Math.random() * LANES), k = pickItem(S.t); if (S.items.some((i) => (i.lane === lane || i.k.log) && i.y < y + 90)) return;
      S.items.push({ k, lane, y }); if (k.good && !k.power && k.e !== '⭐' && Math.random() < 0.35) for (let i = 1; i < 3; i++) S.items.push({ k, lane, y: y - i * 62 });   // little lines of treats to follow
    };
    const frame = (now) => {
      if (!wrap.isConnected) { cancelAnimationFrame(raf); document.removeEventListener('keydown', key); return; }
      const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now; pad();
      if (S.running) {
        S.t += dt; S.slow = Math.max(0, S.slow - dt); S.magnet = Math.max(0, S.magnet - dt);
        const speed = (calm ? 200 : 260) + S.t * (calm ? 2 : 5), v = speed * (S.slow > 0 ? 0.5 : 1); S.dist += v * dt;
        S.x += (S.lane - S.x) * Math.min(1, dt * 13);
        if (S.z > 0) { S.z += S.vz * dt; S.vz -= (calm ? 760 : 960) * dt; if (S.z <= 0) { S.z = 0; spray(5, ['#e8d3ae', '#cfae7e'], 2); } }
        if ((S.spawn -= dt) <= 0) spawn();
        for (const it of S.items) {
          it.y += v * dt; const pull = S.magnet > 0 && it.k.good && it.y > RY - 230 && it.y < RY + 20;
          if (pull) it.lx = (it.lx == null ? it.lane : it.lx) + (S.x - (it.lx == null ? it.lane : it.lx)) * Math.min(1, dt * 9);
          if (it.hit || Math.abs(it.y - RY) >= 30) continue;
          if (pull || it.lane === S.lane || it.k.log) { if (!it.k.good && S.z > 14) { if (!it.over) { it.over = true; say(tr('Nice jump!'), '#b8ff9a'); } } else if (!it.over && !(it.high > 40 && S.z < 12)) hit(it); }
        }
        S.items = S.items.filter((i) => !i.hit && i.y < RY + 70);
        const m = streakX(S.combo); scoreEl.textContent = String(S.score); multEl.textContent = m > 1 ? `🔥 ×${m}` : ''; timeEl.textContent = `${Math.max(0, Math.ceil(RUN_S - S.t))}s`;
        if (S.t >= RUN_S) { S.running = false; S.over = true; document.removeEventListener('keydown', key); finish(); return; }
      } else if (!S.over && !calm) S.dist += dt * 90;   // the park drifts by while you read the rules
      for (const p of S.pop) p.t += dt; S.pop = S.pop.filter((p) => p.t < 0.8); for (const b of S.bits) { b.l -= dt; b.x += b.vx * dt; b.y += b.vy * dt; b.vy += 420 * dt; } S.bits = S.bits.filter((b) => b.l > 0);
      draw(); raf = requestAnimationFrame(frame);
    };
    const finish = () => {
      const res = { score: S.score, stars: S.stars, bumps: S.bumps }, newBest = S.score > best;
      G.sfx('good');
      wrap.replaceChildren(
        h('p', { class: 'lead' }, newBest && best ? `🏅 ${tr('New best!')} ${S.score}` : `${tr('Great run!')} ${S.score} ${tr('points')}`),
        h('div', { class: 'jog-sum' }, h('span', {}, `⭐ ${S.stars}`), h('span', {}, `💧🍎🍌 ${S.fruit}`), h('span', {}, `🔥 ${S.top}`), h('span', {}, `🚧 ${S.bumps}`)),
        h('p', { class: 'tip' }, 'Running is good for your heart and your mood. Drink water after you run.'),
        h('div', { class: 'row' }, h('button', { class: 'ghost', id: 'jog-again', onclick: () => close({ ...res, again: true }) }, '↻ ' + tr('Run again')), h('button', { class: 'primary', id: 'jog-done', onclick: () => close(res) }, tr('Done'))));
    };
    startBtn.onclick = () => { intro.hidden = true; startBtn.hidden = true; S.running = true; last = 0; };
    window.__jog = S;   // tests can see the run
    raf = requestAnimationFrame(frame);
    return wrap;
  }, { icon: '🏃' });
}

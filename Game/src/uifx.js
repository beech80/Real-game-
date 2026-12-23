// REAL — interface finish: the drawn icon set for the HUD, the district name card, and the map's frame, goal
// marker and player arrow. Looks live in ui-aaa.css. Everything here is original line art.
import { lang } from './i18n.js';

const svg = (d) => `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${d}</svg>`;
export const ICONS = {
  phone: svg('<rect x="6.5" y="2.5" width="11" height="19" rx="2.6"/><path d="M10.5 5.3h3"/><path d="M11.2 18.4h1.6"/>'),
  leaf: svg('<path d="M5 19c0-9 5-14 15-14.5C20 14.5 15 20 8 18.5"/><path d="M5 21c1.200-5 4.500-8.500 9-10.500"/>'),
  eye: svg('<path d="M2.5 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12Z"/><circle cx="12" cy="12" r="3"/>'),
};
/** swap the emoji on the round HUD buttons for crisp drawn icons (the labels for screen readers stay) */
export function installIcons() {
  for (const [id, k] of [['btn-phone', 'phone'], ['btn-calm', 'leaf'], ['btn-view', 'eye']]) { const b = document.getElementById(id); if (b) b.innerHTML = ICONS[k]; }
}

const LINES = {
  club: ['Where the story starts', 'Donde empieza la historia'], wild: ['The long road to the city', 'El largo camino a la ciudad'],
  start: ['Where every REAL begins', 'Donde empieza cada REAL'], midtown: ['Shops, jobs and big dreams', 'Tiendas, trabajos y grandes sueños'],
  opportunity: ['Build something of your own', 'Construye algo tuyo'], heights: ['The view from the top', 'La vista desde lo alto'],
};
/** the name of the place you just reached: a postcard, the name in large type and one line about it */
export function placeCard(place, name, art) {
  const old = document.querySelector('.arrive'); if (old) old.remove();
  const card = document.createElement('div'); card.className = 'arrive'; card.setAttribute('role', 'status');
  const text = document.createElement('div'); text.className = 'ar-text';
  const b = document.createElement('b'), line = document.createElement('span'); b.textContent = name; line.textContent = (LINES[place] || ['', ''])[lang() === 'es' ? 1 : 0];
  text.append(b, line); card.append(art, text); document.body.append(card);
  setTimeout(() => { card.classList.add('out'); setTimeout(() => card.remove(), 600); }, 3600);
}

// ------------------------------------------------------------------------------------------- the round map
const still = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)');
/** the goal: a gold dot with a soft ring that grows (or, when it is off the map, an arrow on the rim) */
export function mapGoal(g, x, y, R) {
  const d = Math.hypot(x, y), far = d > R;
  g.save();
  if (far) { g.translate(x * R / d, y * R / d); g.rotate(Math.atan2(y, x)); } else g.translate(x, y);
  g.strokeStyle = '#0b1020'; g.lineWidth = 3; g.fillStyle = '#ffd27a'; g.beginPath();
  if (far) { g.moveTo(9, 0); g.lineTo(-6, -8); g.lineTo(-3, 0); g.lineTo(-6, 8); g.closePath(); } else g.arc(0, 0, 7, 0, Math.PI * 2);
  g.stroke(); g.fill();
  if (!far && !(still && still.matches)) { const t = (performance.now() % 1600) / 1600; g.globalAlpha = 1 - t; g.strokeStyle = '#ffd27a'; g.lineWidth = 2.5; g.beginPath(); g.arc(0, 0, 8 + t * 15, 0, Math.PI * 2); g.stroke(); }
  g.restore();
}
/** you: a white arrow in front of a faint cone showing which way you face */
export function mapYou(g, heading) {
  g.rotate(heading);
  g.fillStyle = 'rgba(255,255,255,.16)'; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 44, -Math.PI / 2 - 0.5, -Math.PI / 2 + 0.5); g.closePath(); g.fill();
  g.fillStyle = '#fff'; g.strokeStyle = '#0b1020'; g.lineWidth = 3; g.lineJoin = 'round'; g.beginPath(); g.moveTo(0, -12); g.lineTo(9, 9); g.lineTo(0, 4); g.lineTo(-9, 9); g.closePath(); g.stroke(); g.fill();
}
/** the frame: dark ring, compass ticks and a gold N */
export function mapFrame(g, w) {
  const c = w / 2; g.save(); g.translate(c, c);
  g.strokeStyle = 'rgba(8,12,26,.92)'; g.lineWidth = 12; g.beginPath(); g.arc(0, 0, c - 6, 0, Math.PI * 2); g.stroke();
  g.strokeStyle = 'rgba(244,234,215,.55)'; g.lineWidth = 2; g.beginPath(); g.arc(0, 0, c - 1.5, 0, Math.PI * 2); g.stroke();
  g.lineWidth = 2.5; for (let i = 1; i < 16; i++) { g.save(); g.rotate(i * Math.PI / 8); g.globalAlpha = i % 4 ? 0.45 : 1; g.beginPath(); g.moveTo(0, -c + 3); g.lineTo(0, -c + (i % 4 ? 8 : 12)); g.stroke(); g.restore(); }
  const n = w * 0.105; g.fillStyle = '#0b1020'; g.beginPath(); g.arc(0, -c + n * 0.86, n * 0.84, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#ffd27a'; g.font = `700 ${n * 1.15}px "Barlow Condensed", system-ui`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('N', 0, -c + n * 0.92);
  g.restore();
}

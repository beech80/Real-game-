// REAL — hands-on job and adventure tasks: things to pick up, scan, cook, build and look for.
// These screens only change how a task is played. The questions, answers, skill records and pay stay with their owners
// (activities.js, adventures.js). Nothing here is timed. Everything that can be dragged can also be tapped or pressed
// with the keyboard, and every scene has one button that does the next step.
import { h, UI } from './ui.js';
import { isCalm } from './calm.js';

const still = () => isCalm() || (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);
const art = (html, cls = '') => h('div', { class: 'tp-art ' + cls, 'aria-hidden': 'true', html });
const svg = (w, hh, inner) => `<svg viewBox="0 0 ${w} ${hh}" xmlns="http://www.w3.org/2000/svg">${inner}</svg>`;

/** drag `el` onto the element `zone()` returns; a plain tap or key press still reaches el's own click */
export function draggable(el, zone, drop) {
  el.classList.add('tp-drag');
  el.addEventListener('pointerdown', (e) => {
    if (el.disabled || (e.button || 0) !== 0) return;
    const x0 = e.clientX, y0 = e.clientY; let g = null, moved = false;
    const over = (ev) => { const z = zone(); if (!z || !z.isConnected) return null; const r = z.getBoundingClientRect(), p = 14; return ev.clientX > r.left - p && ev.clientX < r.right + p && ev.clientY > r.top - p && ev.clientY < r.bottom + p ? z : null; };
    const move = (ev) => {
      if (ev.pointerId !== e.pointerId) return;   // a second finger never moves this piece
      if (!moved && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 8) return;
      if (!moved) { moved = true; const r = el.getBoundingClientRect(); g = el.cloneNode(true); g.classList.add('tp-ghost'); Object.assign(g.style, { width: r.width + 'px', height: r.height + 'px', left: r.left + 'px', top: r.top + 'px' }); document.body.append(g); el.classList.add('tp-lift'); }
      g.style.transform = `translate(${ev.clientX - x0}px, ${ev.clientY - y0}px) scale(1.06)`;
      const z = zone(); if (z) z.classList.toggle('tp-over', !!over(ev));
    };
    const end = (ev) => {
      if (ev.pointerId !== e.pointerId) return;
      removeEventListener('pointermove', move); removeEventListener('pointerup', end); removeEventListener('pointercancel', end);
      const z = zone(); if (z) z.classList.remove('tp-over'); el.classList.remove('tp-lift'); if (g) g.remove();
      if (!moved) return;
      if (ev.type === 'pointerup' && over(ev)) drop();   // before the guard below: drop() may press el itself
      const stop = (c) => { c.stopPropagation(); c.preventDefault(); }; el.addEventListener('click', stop, { capture: true, once: true }); setTimeout(() => el.removeEventListener('click', stop, { capture: true }), 60);
    };
    addEventListener('pointermove', move); addEventListener('pointerup', end); addEventListener('pointercancel', end);
  });
  return el;
}
/** a copy of `from` glides to `to` (only for show) */
export function fly(from, to) {
  if (still() || !from.animate || !to) return;
  const a = from.getBoundingClientRect(), b = to.getBoundingClientRect(); if (!a.width || !b.width) return;
  const g = from.cloneNode(true); g.classList.remove('gone'); g.classList.add('tp-ghost'); Object.assign(g.style, { width: a.width + 'px', height: a.height + 'px', left: a.left + 'px', top: a.top + 'px' }); document.body.append(g);
  const dx = b.left + b.width / 2 - a.left - a.width / 2, dy = b.top + b.height / 2 - a.top - a.height / 2;
  g.animate([{ transform: 'none' }, { transform: `translate(${dx * 0.5}px, ${dy * 0.5 - 34}px) scale(.9)`, offset: 0.5 }, { transform: `translate(${dx}px, ${dy}px) scale(.35)`, opacity: 0.4 }], { duration: 380, easing: 'ease-in-out' }).onfinish = () => g.remove();
  setTimeout(() => g.remove(), 700);
}

// ------------------------------------------------------------------------------------ Fresh Mart: checkout lane
const BAG = svg(120, 120, '<path d="M14 30h92l-7 84H21z" fill="#c99561"/><path d="M14 30h92l-2 14H16z" fill="#a87444"/><path d="M14 30l9 7 9-7 9 7 9-7 9 7 9-7 9 7 9-7 9 7 11-7" fill="none" stroke="#e6bd8c" stroke-width="4"/><circle cx="60" cy="78" r="17" fill="#2f8f5a"/><path d="M52 78l6 6 11-12" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>');
/** the lane around a belt of items: a glass scanner and a paper bag. `scan(btn)` rings one item up. */
export function checkoutLane(belt, icons) {
  const beam = h('div', { class: 'tp-scan', 'aria-hidden': 'true' }, h('i', {})), inBag = h('div', { class: 'tp-inbag', 'aria-hidden': 'true' }), bag = h('div', { class: 'tp-bag' }, inBag, art(BAG));
  const lane = h('div', { class: 'tp-lane' }, belt, h('div', { class: 'tp-counter' }, beam, bag));
  [...belt.children].forEach((b, i) => { draggable(b, () => lane.lastChild, () => b.click()); b.addEventListener('click', () => { fly(b, bag); beam.classList.remove('on'); void beam.offsetWidth; beam.classList.add('on'); inBag.append(h('em', {}, icons[i])); }); });
  return lane;
}
/** the cash drawer: tap or drag money onto the counter; tap money on the counter to take it back */
export function cashDrawer(tray, label, onChange, onTake) {
  const list = []; const mat = h('div', { class: 'given tp-mat', role: 'group', 'aria-label': 'Change on the counter' });
  const draw = () => { mat.replaceChildren(...list.map((v, i) => h('button', { class: 'tp-cash ' + (v >= 1 ? 'bill' : 'coin c' + Math.round(v * 100)), 'aria-label': 'Take it back', onclick: () => { list.splice(i, 1); onTake(); draw(); } }, label(v)))); onChange(list.reduce((a, v) => a + Math.round(v * 100), 0) / 100); };
  const add = (v) => { list.push(v); draw(); };
  const till = h('div', { class: 'tray tp-till' }, tray.map((v) => { const b = h('button', { class: 'cash ' + (v >= 1 ? 'bill' : 'coin c' + Math.round(v * 100)), onclick: () => { add(v); fly(b, mat); } }, label(v)); return draggable(b, () => mat, () => add(v)); }));
  return { mat, till, reset: () => { list.length = 0; draw(); } };
}

// ------------------------------------------------------------------------------------ Fresh Mart: stockroom
const CAN = (bad) => `<svg viewBox="0 0 24 30" aria-hidden="true"><rect x="3" y="4" width="18" height="23" rx="2" fill="${bad ? '#8d3c34' : '#d8473a'}"/><rect x="3" y="11" width="18" height="9" fill="#f6e7c8"/><circle cx="12" cy="15.5" r="3" fill="#d8473a"/><ellipse cx="12" cy="4.5" rx="9" ry="2.6" fill="#cfd5dd"/><ellipse cx="12" cy="26.5" rx="9" ry="2.2" fill="#9aa3ae"/>${bad ? '<path d="M22 7l-7 5 4 3-5 4 8 5z" fill="#10162c"/><path d="M15 12l4 3-5 4" fill="none" stroke="#fff" stroke-width="1.4"/>' : ''}</svg>`;
const press = (el, f) => { el.tabIndex = 0; el.setAttribute('role', 'button'); el.addEventListener('click', f); el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); f(); } }); return el; };
/** a shelf of cans: tap each one to mark it as counted (the number is still the player's to find) */
export function canShelf(n, per, sfx) {
  return h('div', { class: 'tp-shelf' }, h('div', { class: 'cangrid', style: { gridTemplateColumns: `repeat(${per}, 44px)` } }, [...Array(n)].map(() => { const c = h('span', { class: 'tp-can', html: CAN(), 'aria-label': 'Can', 'aria-pressed': 'false' }); return press(c, () => { sfx('click'); c.setAttribute('aria-pressed', String(c.classList.toggle('on'))); }); })), h('p', { class: 'tip' }, 'Tap a can to mark it as counted.'));
}
/** closed cases that open to show the cans inside, plus the loose ones */
export function caseStack(cases, per, loose, sfx) {
  return h('div', { class: 'tp-shelf' }, h('div', { class: 'tp-cases' }, [...Array(cases)].map(() => { const b = h('button', { class: 'tp-case', 'aria-expanded': 'false', 'aria-label': 'Open the case', onclick: () => { sfx('click'); b.setAttribute('aria-expanded', String(b.classList.toggle('open'))); } }, h('b', {}, String(per)), h('div', { class: 'tp-in', style: { gridTemplateColumns: `repeat(${per > 12 ? 6 : per / 2}, 1fr)` } }, [...Array(per)].map(() => h('i', {})))); return b; }), loose ? h('div', { class: 'tp-loose', html: CAN().repeat(loose) }) : null), h('p', { class: 'tip' }, 'Tap a case to look inside.'));
}
/** one case split into equal rows: move rows into the box that goes back */
export function splitCase(total, den, sfx) {
  const back = h('div', { class: 'tp-back' }, h('small', {}, 'Goes back')), keep = h('div', { class: 'tp-keep' }, h('small', {}, 'Good cans'));
  for (let r = 0; r < den; r++) { const row = h('button', { class: 'tp-row', html: CAN(r === den - 1).repeat(total / den), 'aria-label': 'Move this row', onclick: () => { sfx('click'); (row.parentNode === keep ? back : keep).append(row); } }); draggable(row, () => (row.parentNode === keep ? back : keep), () => row.click()); keep.append(row); }
  return h('div', { class: 'tp-shelf' }, h('div', { class: 'tp-split' }, keep, back), h('p', { class: 'tip' }, 'The case is in equal rows. Move the dented part to the box.'));
}

// ------------------------------------------------------------------------------------ groceries: a cart you can see
export function cartView(onRemove) {
  const items = h('div', { class: 'tp-cartin' });
  const el = h('div', { class: 'tp-cart', role: 'group', 'aria-label': 'Your cart' }, items, art(svg(260, 76, '<path d="M6 4h22l12 46h190l14-38H34" fill="none" stroke="#c9d2e2" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/><path d="M38 24h204M41 36h197M80 13l6 36M125 13l2 36M170 13l-2 36M212 13l-6 36" stroke="#8290ab" stroke-width="2"/><circle cx="70" cy="65" r="8" fill="#20283c" stroke="#c9d2e2" stroke-width="3"/><circle cx="206" cy="65" r="8" fill="#20283c" stroke="#c9d2e2" stroke-width="3"/>')));
  return { el, draw(cart, foods) { items.replaceChildren(...foods.filter((f) => cart[f.id]).map((f) => h('button', { 'aria-label': 'Remove one', onclick: () => onRemove(f.id) }, f.icon, cart[f.id] > 1 ? h('b', {}, '×' + cart[f.id]) : null))); } };
}

// ------------------------------------------------------------------------------------ the cook-off kitchen
const stove = (inner) => svg(320, 190, `<rect width="320" height="190" rx="14" fill="#2b3550"/><path d="M0 40h320M0 80h320M53 0v110M107 0v110M160 0v110M213 0v110M267 0v110" stroke="#36425f" stroke-width="2"/><rect y="104" width="320" height="86" fill="#59616f"/><rect y="104" width="320" height="6" fill="#8c95a5"/><ellipse cx="150" cy="150" rx="92" ry="26" fill="#22262f"/><g class="tp-flame"><path d="M78 152q8-20 12 0q6-22 13 0q7-24 14 0q7-24 14 0q7-24 14 0q7-24 14 0q7-24 14 0q7-22 13 0q5-18 11 0z" fill="#4aa8ff"/></g><path d="M228 128l74-20" stroke="#15181f" stroke-width="13" stroke-linecap="round"/><ellipse cx="150" cy="132" rx="88" ry="30" fill="#15181f"/><ellipse cx="150" cy="128" rx="80" ry="25" fill="#30353f"/>${inner}`);
const cake = (c, bubbles) => `<ellipse cx="150" cy="128" rx="56" ry="17" fill="#8a5426"/><ellipse class="tp-pour" cx="150" cy="124" rx="56" ry="17" fill="${c}"/>${bubbles ? [[128, 120], [146, 116], [166, 121], [140, 129], [176, 127], [156, 131], [118, 126]].map(([x, y], i) => `<circle class="tp-bub" style="animation-delay:${i * 90}ms" cx="${x}" cy="${y}" r="3.4" fill="#fff3cf" stroke="#c9a35e"/>`).join('') : ''}`;
const veg = (n, cooked) => [...Array(n)].map((_, i) => { const x = 96 + (i * 37) % 112, y = 116 + (i * 13) % 24, c = [cooked ? '#4f9a3a' : '#7ccf55', cooked ? '#c8442e' : '#ff6b4d', cooked ? '#d99a2a' : '#ffc94d'][i % 3]; return `<rect x="${x}" y="${y}" width="17" height="9" rx="4" fill="${c}" transform="rotate(${i * 47} ${x + 8} ${y + 4})"/>`; }).join('');
const KITCHEN = {
  cake: [['Pour the batter', stove('')], ['Flip it', stove(cake('#f3dc9c', true)), 'Bubbles on top mean the first side is done.'], ['Slide it onto the plate', stove(cake('#d3903f'))]],
  savory: [['Chop the vegetables', svg(320, 190, '<rect width="320" height="190" rx="14" fill="#2b3550"/><rect y="96" width="320" height="94" fill="#59616f"/><rect x="44" y="70" width="232" height="96" rx="12" fill="#c98f55"/><path d="M60 90h200M60 118h200M60 146h200" stroke="#b67b43" stroke-width="3"/><path d="M80 118q-14-30 18-34q36-2 32 26q-4 24-28 22z" fill="#ff6b4d"/><path d="M98 84q2-12 12-14" stroke="#3f9a4a" stroke-width="6" fill="none" stroke-linecap="round"/><ellipse cx="164" cy="126" rx="26" ry="15" fill="#ffc94d"/><path d="M196 104l60-22 6 14-56 26z" fill="#dfe6ee"/><path d="M256 82l26-10 6 14-26 10z" fill="#3a2a20"/>')], ['Stir the pan', stove(veg(16, false)), 'Cook them until the colors turn deep.'], ['Put it on the plate', stove(veg(16, true))]],
};
const PLATE = svg(320, 200, '<rect width="320" height="200" rx="14" fill="#7a4b2c"/><path d="M0 42h320M0 92h320M0 142h320" stroke="#6a3f24" stroke-width="3"/><ellipse cx="160" cy="112" rx="128" ry="74" fill="#0003"/><ellipse cx="160" cy="104" rx="126" ry="74" fill="#f7f4ec"/><ellipse cx="160" cy="104" rx="92" ry="52" fill="#fffdf7" stroke="#dcd5c6" stroke-width="2"/>');
const FOOD = {
  cake: svg(200, 110, [0, 1, 2].map((i) => `<ellipse cx="100" cy="${84 - i * 17}" rx="${72 - i * 3}" ry="21" fill="#8a5426"/><ellipse cx="100" cy="${78 - i * 17}" rx="${72 - i * 3}" ry="21" fill="#d9994a"/>`).join('')),
  tacos: svg(200, 110, [50, 100, 150].map((x) => `<path d="M${x - 40} 90a40 46 0 0180 0z" fill="#7ccf55"/><path d="M${x - 34} 92a36 40 0 0174 0z" fill="#f0b94c"/><circle cx="${x - 8}" cy="50" r="6" fill="#e0452f"/>`).join('')),
  noodles: svg(200, 110, '<path d="M30 40h140q-6 60-70 62q-64-2-70-62z" fill="#2f6fb8"/><ellipse cx="100" cy="40" rx="70" ry="20" fill="#f4d58a"/><path d="M44 40q14-14 28 0t28 0 28 0 28 0M50 48q14-12 28 0t28 0 28 0M56 32q14-12 28 0t28 0 28 0" stroke="#d9a94c" stroke-width="4" fill="none"/>'),
  sandwich: svg(200, 110, '<path d="M22 92L100 26l78 66z" fill="#c98a45"/><path d="M36 86L100 34l64 52z" fill="#f0cf95"/><path d="M20 92h160v10H20z" fill="#7ccf55"/><path d="M20 98h160v8H20z" fill="#e0452f"/>'),
};
/** cook the dish step by step; the button (or a tap on the picture) does each step when the food is ready */
export function cookDish(dish, sfx) {
  const steps = KITCHEN[dish === 'pancakes' || dish === 'grand' ? 'cake' : 'savory']; let i = 0;
  return UI.sheet('At the stove', (close) => {
    const pic = h('div', { class: 'tp-cook' }), tip = h('p', { class: 'tip readable', 'aria-live': 'polite' }), btn = h('button', { class: 'primary' }), dots = h('div', { class: 'tp-dots', 'aria-hidden': 'true' }, steps.map(() => h('i', {})));
    const show = () => { const [name, picture, note] = steps[i]; pic.replaceChildren(art(picture)); tip.textContent = ''; tip.append(...(note ? h('span', {}, note).childNodes : [])); btn.replaceChildren(...h('span', {}, name).childNodes); [...dots.children].forEach((d, k) => d.classList.toggle('on', k <= i)); };
    const go = () => { sfx('click'); if (++i >= steps.length) { sfx('good'); close(true); } else show(); };
    btn.onclick = go; pic.onclick = go; show();
    return h('div', { class: 'act' }, pic, dots, tip, btn);
  }, { icon: '🍳', noClose: true, cls: 'tp' });
}
/** finish the plate: a little on top looks best. Resolves to the number of toppings. */
export function platePlay(dish, sfx) {
  const sweet = dish === 'pancakes' || dish === 'grand', tops = sweet ? ['🍓', '🫐', '🍌', '🧈', '🌿'] : ['🌿', '🍋', '🥑', '🌶️', '🧀'], put = []; let asked = false;
  return UI.sheet('Plating', (close) => {
    const on = h('div', { class: 'tp-tops' }), plate = h('div', { class: 'tp-plate', role: 'group', 'aria-label': 'Your plate' }, art(PLATE), art(FOOD[sweet ? 'cake' : dish] || FOOD.noodles, 'tp-food'), on);
    const draw = () => on.replaceChildren(...put.map((t, i) => { const a = i * 2.4 + 0.6, r = i ? 10 + (i % 4) * 5 : 0; return h('button', { 'aria-label': 'Take it off', style: { left: 50 + Math.cos(a) * r + '%', top: 38 + Math.sin(a) * r * 0.55 + '%' }, onclick: () => { put.splice(i, 1); draw(); } }, t); }));
    const add = (t) => { if (put.length >= 12) return; put.push(t); sfx('click'); draw(); };
    return h('div', { class: 'act' }, h('p', { class: 'lead' }, 'Neat and bright, with a little bit on top'), plate,
      h('div', { class: 'tp-pick' }, tops.map((t) => draggable(h('button', { class: 'tp-top', 'aria-label': 'Add a topping', onclick: () => add(t) }, t), () => plate, () => add(t)))),
      h('div', { class: 'row' }, h('button', { class: 'ghost', onclick: () => { put.length = 0; draw(); } }, 'Reset'), h('button', { class: 'primary', onclick: () => { if (!put.length && !asked) { asked = true; UI.toast('Add a little on top first, or serve it plain.', 'info', 2600); return; } close(put.length); } }, 'Serve it')));
  }, { icon: '🍽️', noClose: true, cls: 'tp' });
}

// ------------------------------------------------------------------------------------ building: snap each piece into the plan
const W1 = '#c98f55', W2 = '#a86f3a', W3 = '#7c4e27', ST = '#7e8a9c';
const plank = (x, y, w, hh, c = W1) => `<rect x="${x}" y="${y}" width="${w}" height="${hh}" rx="3" fill="${c}"/><path d="M${x + 6} ${y + hh * 0.4}h${w * 0.55}M${x + w * 0.3} ${y + hh * 0.72}h${w * 0.5}" stroke="#0002" stroke-width="1.6"/>`;
const BUILDS = {   // each stage: [svg of the piece on the 320×200 plan]
  bench: [[`<path d="M78 128l-6 46h12l8-46zM100 128l4 46h12l-4-46z" fill="${ST}"/>`, `<path d="M208 128l-6 46h12l8-46zM230 128l4 46h12l-4-46z" fill="${ST}"/>`], [plank(56, 114, 208, 9) + plank(52, 124, 216, 11, W2)], [`<path d="M84 60h9v56h-9zM227 60h9v56h-9z" fill="${ST}"/>`, plank(56, 62, 208, 13) + plank(56, 81, 208, 13, W2)]],
  playground: [[`<path d="M60 60h9v116h-9zM131 60h9v116h-9z" fill="${W2}"/>`, plank(56, 96, 90, 11)], [`<path d="M138 92q46 6 66 60q5 14 24 14v12q-30 2-40-22q-16-44-50-52z" fill="#f0a72e"/>`, `<path d="M36 176l22-78h8l-22 78zM40 160h26M45 142h26M50 124h22M55 108h16" stroke="${ST}" stroke-width="5" fill="none"/>`], [`<path d="M46 62l54-36 54 36z" fill="#d8473a"/>`, `<path d="M214 60h84M222 60l-10 116M290 60l10 116" stroke="${W2}" stroke-width="8" stroke-linecap="round"/><path d="M242 62v72M270 62v72" stroke="${ST}" stroke-width="3"/><rect x="236" y="132" width="40" height="8" rx="3" fill="#2a77c9"/>`]],
  shed: [[plank(76, 164, 168, 12, W3)], [plank(82, 88, 156, 76, W1) + '<path d="M108 88v76M134 88v76M186 88v76M212 88v76" stroke="#a86f3a" stroke-width="2.5"/>', `<rect x="142" y="104" width="38" height="60" rx="3" fill="${W3}"/><circle cx="173" cy="136" r="3.4" fill="#ffd27a"/>`], ['<path d="M64 92l96-58 96 58z" fill="#3d6f8e"/><path d="M64 92l96-58 96 58-6 6-90-54-90 54z" fill="#2b5069"/>', '<rect x="194" y="106" width="28" height="26" fill="#bfe6ff" stroke="#fff" stroke-width="3.5"/><path d="M208 106v26M194 119h28" stroke="#fff" stroke-width="2.5"/>']],
};
/** put up one stage of the project (0, 1, 2); the earlier stages are already standing */
export function buildStage(key, stage, sfx) {
  const B = BUILDS[key]; if (!B) return Promise.resolve();
  const plan = '<rect width="320" height="200" rx="14" fill="#17406e"/><path d="' + [...Array(15)].map((_, i) => `M${(i + 1) * 20} 0v200`).join('') + [...Array(9)].map((_, i) => `M0 ${(i + 1) * 20}h320`).join('') + '" stroke="#2c5c91" stroke-width="1"/><path d="M12 177h296" stroke="#6fae4e" stroke-width="7" stroke-linecap="round"/>';
  return UI.sheet('Build it', (close) => {
    const todo = B[stage].map((s, i) => ({ s, i })), done = B.slice(0, stage).flat();
    const pic = h('div', { class: 'tp-plan' }), tray = h('div', { class: 'tp-pieces' }), btn = h('button', { class: 'primary' });
    const place = (p) => { const k = todo.indexOf(p); if (k < 0) return; todo.splice(k, 1); done.push(p.s); sfx('click'); draw(p.s); };
    const draw = (fresh) => {
      pic.replaceChildren(art(svg(320, 200, plan + todo.map((p) => `<g class="tp-want">${p.s}</g>`).join('') + done.map((s) => `<g class="${s === fresh ? 'tp-snap' : ''}">${s}</g>`).join(''))));
      tray.replaceChildren(...todo.map((p) => draggable(h('button', { class: 'tp-piece', 'aria-label': 'Place this piece', html: svg(320, 200, p.s), onclick: () => place(p) }), () => pic, () => place(p))));
      requestAnimationFrame(() => tray.querySelectorAll('svg').forEach((e) => { try { const b = e.getBBox(); if (b.width) e.setAttribute('viewBox', `${b.x - 6} ${b.y - 6} ${b.width + 12} ${b.height + 12}`); } catch (x) {} }));   // each piece fills its card
      btn.replaceChildren(...h('span', {}, todo.length ? 'Place the next piece' : 'Looks good').childNodes); btn.className = todo.length ? 'primary tp-soft' : 'primary';
    };
    btn.onclick = () => { if (todo.length) place(todo[0]); else { sfx('good'); close(true); } };
    draw();
    return h('div', { class: 'act' }, h('p', { class: 'lead' }, 'Drag each piece onto the plan, or tap it.'), pic, tray, btn);
  }, { icon: '🔨', noClose: true, cls: 'tp' });
}

// ------------------------------------------------------------------------------------ detective scenes: look around for the clues
const tree = (x, y, k, d) => `<path d="M${x - 5 * k} ${y}l${2 * k}-${44 * k}h${6 * k}l${2 * k} ${44 * k}z" fill="${d ? '#2a2433' : '#6d4a2e'}"/><circle cx="${x}" cy="${y - 62 * k}" r="${27 * k}" fill="${d ? '#1d3a3a' : '#3f8f43'}"/><circle cx="${x - 19 * k}" cy="${y - 47 * k}" r="${18 * k}" fill="${d ? '#193232' : '#35803a'}"/><circle cx="${x + 19 * k}" cy="${y - 49 * k}" r="${19 * k}" fill="${d ? '#22443f' : '#4ba04c'}"/>`;
const seat = (d) => `<g fill="${d ? '#4b3a38' : '#a86f3a'}"><rect x="92" y="96" width="140" height="11" rx="3"/><rect x="92" y="112" width="140" height="11" rx="3"/><rect x="84" y="134" width="156" height="12" rx="3"/></g><path d="M102 94v78M222 94v78" stroke="${d ? '#2b2e3b' : '#4c5564'}" stroke-width="7"/>`;
const park = (d) => `<rect width="320" height="210" fill="${d ? '#141a38' : '#a8d8f0'}"/>${d ? '<circle cx="268" cy="34" r="15" fill="#f5edc8"/><path d="M40 26h2M96 44h2M150 20h2M206 38h2M66 66h2M232 72h2" stroke="#fff" stroke-width="2.4"/>' : '<circle cx="272" cy="34" r="18" fill="#ffe28a"/><path d="M40 40q10-14 26-6q16-12 28 6z" fill="#fff"/>'}<path d="M0 112q80-26 170-6t150-6v110H0z" fill="${d ? '#1c3b35' : '#6cb653'}"/>${tree(34, 128, 1, d)}${tree(290, 132, 1.15, d)}`;
const cup = '<path d="M-9-12h18l-3 24h-12z" fill="#f6efe0"/><rect x="-10" y="-15" width="20" height="5" rx="2" fill="#5b3a26"/><rect x="-8" y="-4" width="16" height="8" fill="#c98a45"/>';
const SCENES = {
  stop: { bg: '<rect width="320" height="210" fill="#b9d9ea"/><path d="M0 52h70v80H0zM250 34h70v98h-70z" fill="#93a9ba"/><path d="M12 64h14v14H12zM40 64h14v14H40zM12 92h14v14H12zM264 50h16v16h-16zM292 50h16v16h-16zM264 82h16v16h-16z" fill="#dcefff"/><rect y="132" width="320" height="78" fill="#b9b4aa"/><rect y="184" width="320" height="26" fill="#4a4f58"/><rect x="66" y="36" width="190" height="11" rx="3" fill="#2f5f86"/><rect x="74" y="47" width="174" height="96" fill="#dff2ff99" stroke="#5f7f98" stroke-width="4"/><rect x="100" y="122" width="100" height="9" rx="3" fill="#a86f3a"/><path d="M110 131v20M190 131v20" stroke="#4c5564" stroke-width="5"/><rect x="104" y="58" width="58" height="50" fill="#fff" stroke="#2f5f86" stroke-width="3"/><path d="M110 68h46M110 77h46M110 86h30M110 95h40" stroke="#8ea6ba" stroke-width="3"/>',
    clues: [{ x: 41, y: 38, g: '<rect x="-15" y="-12" width="30" height="24" fill="#ffe27a" transform="rotate(-6)"/><path d="M-9-4h17M-9 2h13" stroke="#6b5a1e" stroke-width="2"/>' }], other: [{ x: 15, y: 78, t: 'Just a dry leaf.', g: '<path d="M-10 4q6-16 20-10q-2 14-20 10z" fill="#c9762c"/>' }, { x: 84, y: 76, t: 'A bin. No clues in here.', g: '<path d="M-12-16h24l-3 34h-18z" fill="#3f7f5a"/><rect x="-14" y="-20" width="28" height="6" rx="2" fill="#2f6246"/>' }] },
  bench: { bg: park(false) + seat(false), clues: [{ x: 58, y: 80, g: cup }], other: [{ x: 14, y: 84, t: 'A pretty rock. Not a clue.', g: '<path d="M-14 8q0-16 14-16t14 16z" fill="#98a0a8"/>' }, { x: 88, y: 82, t: 'A duck feather. Not a clue.', g: '<path d="M-12 8q8-20 24-18q-4 18-24 18zM-12 8l14-10" fill="#fff" stroke="#8aa0b0" stroke-width="1.5"/>' }] },
  pass: { bg: park(false) + seat(false), clues: [{ x: 74, y: 86, g: '<g transform="rotate(14)"><rect x="-15" y="-10" width="30" height="20" rx="3" fill="#2a6fd0"/><rect x="-15" y="-5" width="30" height="5" fill="#ffd27a"/></g><path d="M-18 14l4-14 3 14 5-11 3 11 5-12 3 12 5-10 3 10" fill="#4f9a3a"/>' }], other: [{ x: 26, y: 86, t: 'Only grass here.', g: '<path d="M-14 10l4-20 4 20 4-24 4 24 5-18 3 18z" fill="#4f9a3a"/>' }] },
  nightbench: { bg: park(true) + seat(true), clues: [{ x: 34, y: 88, g: '<rect x="-12" y="-6" width="22" height="12" rx="3" fill="#e0a93a"/><rect x="10" y="-3" width="4" height="6" fill="#c9d2e2"/><g fill="#8fa3c8"><ellipse cx="-24" cy="10" rx="3" ry="5"/><ellipse cx="-34" cy="4" rx="3" ry="5"/></g>' }, { x: 62, y: 62, g: '<rect x="-14" y="-11" width="28" height="22" fill="#f6efe0" transform="rotate(5)"/><path d="M-8-4h16M-8 2h12" stroke="#5b6480" stroke-width="2"/>' }], other: [{ x: 90, y: 86, t: 'A pretty rock. Not a clue.', g: '<path d="M-14 8q0-16 14-16t14 16z" fill="#59647f"/>' }] },
  path: { bg: park(false) + '<path d="M96 210q40-50 60-100h22q6 50 62 100z" fill="#d9c49a"/>', clues: [{ x: 72, y: 60, g: '<rect x="-3" y="0" width="6" height="42" fill="#7c4e27"/><rect x="-28" y="-26" width="56" height="30" rx="3" fill="#22305e"/><path d="M0-22l3 7 8 0-6 5 2 8-7-5-7 5 2-8-6-5 8 0z" fill="#ffd27a"/>' }], other: [{ x: 20, y: 80, t: 'Only grass here.', g: '<path d="M-14 10l4-20 4 20 4-24 4 24 5-18 3 18z" fill="#3f8a34"/>' }] },
};
/** look around a drawn place and find what the detective would. `texts` are the story lines, shown as clues turn up. */
export function searchScene(key, texts, sfx) {
  const S = SCENES[key]; let found = 0, readyAt = 0;
  const say = S.clues.length > 1 ? texts : [texts.join(' ')];
  return UI.sheet('Look for clues', (close) => {
    const notes = h('div', { class: 'tp-notes', 'aria-live': 'polite' }), btn = h('button', { class: 'primary tp-soft' }, 'Show me a clue'), tip = h('p', { class: 'tip', 'aria-live': 'polite' }, 'Tap anything that looks out of place.');
    const spot = (s, clue) => { const b = h('button', { class: 'tp-spot', 'aria-label': 'Look closer', style: { left: s.x + '%', top: s.y + '%' }, html: `<svg viewBox="-36 -30 72 76" xmlns="http://www.w3.org/2000/svg">${s.g}</svg>`, onclick: () => {
      if (b.classList.contains('found')) return;
      if (!clue) { sfx('click'); tip.replaceChildren(...h('p', {}, s.t).childNodes); b.classList.add('seen'); return; }
      b.classList.add('found'); sfx('good'); const k = S.clues.indexOf(s); if (say[k]) notes.append(h('p', { class: 'readable' }, say[k])); found++;   // the words belong to this clue
      if (found >= S.clues.length) { readyAt = Date.now() + 700; btn.className = 'primary'; btn.replaceChildren(...h('span', {}, 'Continue').childNodes); tip.hidden = true; }
    } }); return b; };
    const clues = S.clues.map((s) => spot(s, true)), other = S.other.map((s) => spot(s, false));
    btn.onclick = () => { if (Date.now() < readyAt) return; if (found >= S.clues.length) close(true); else clues.find((b) => !b.classList.contains('found')).click(); };
    return h('div', { class: 'act' }, h('div', { class: 'tp-scene' }, art(svg(320, 210, S.bg)), ...other, ...clues), notes, tip, btn);
  }, { icon: '🔍', noClose: true, cls: 'tp' });
}

// ------------------------------------------------------------------------------------ the inventor's bench: parts plug in as they are picked
export function inventBench(parts, chosen, now) {
  const ic = { sensor: '👁️', power: '🔋', action: '⚙️' };
  return h('div', { class: 'tp-bench', 'aria-hidden': 'true' }, Object.keys(parts).map((k) => h('div', { class: 'tp-slot' + (chosen[k] ? ' in' : '') + (k === now ? ' now' : '') }, h('em', {}, ic[k]), h('small', {}, chosen[k] ? chosen[k][0] : '?'))));
}

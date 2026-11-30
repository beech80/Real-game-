// REAL — photo mode: hide the screen buttons, turn the camera with a drag (or the right stick), strike a pose,
// pick a filter and take a picture to save or share. Nothing leaves the device unless the player shares it.
import { tr } from './i18n.js';

const FILTERS = [['Normal', 'none'], ['Warm', 'sepia(.25) saturate(1.25) brightness(1.05)'], ['Black & white', 'grayscale(1) contrast(1.12)'], ['Vivid', 'saturate(1.6) contrast(1.08)'], ['Dreamy', 'brightness(1.08) saturate(1.2) blur(.6px)'], ['Night', 'hue-rotate(195deg) saturate(.7) brightness(.85)']];
const POSES = [['Wave', 'Wave'], ['Talk', 'Talk'], ['Sit', 'Sit'], ['Stand', 'Idle']];
let open = false;

export const photoOpen = () => open;

/** opts: { canvas, render(), player, sfx(name), close() } */
export function photoMode(opts) {
  if (open) return; open = true;
  const { canvas } = opts;
  let f = 0, p = 0;
  document.body.classList.add('photo');
  const ui = document.createElement('div'); ui.id = 'photo-ui';
  ui.innerHTML = `<div class="pm-top"><b>📸 ${tr('Photo mode')}</b><small>${tr('Drag to turn the camera. Pinch or scroll to zoom.')}</small></div>
    <div class="pm-bar">
      <button class="pm-btn" data-k="pose">🕺<small>${tr('Pose')}</small></button>
      <button class="pm-btn" data-k="filter">🎨<small class="pm-f">${tr('Normal')}</small></button>
      <button class="pm-shoot" data-k="shoot" aria-label="${tr('Take a picture')}"></button>
      <button class="pm-btn" data-k="grid">▦<small>${tr('Grid')}</small></button>
      <button class="pm-btn" data-k="exit">✕<small>${tr('Done')}</small></button>
    </div><div class="pm-grid" hidden></div><div class="pm-flash"></div>`;
  document.body.appendChild(ui);
  const setFilter = () => { canvas.style.filter = FILTERS[f][1] === 'none' ? '' : FILTERS[f][1]; ui.querySelector('.pm-f').textContent = tr(FILTERS[f][0]); };
  const shoot = () => {
    opts.sfx('shutter');
    opts.render();   // draw a fresh frame and copy it right away, before the browser clears it
    const W = canvas.width, H = canvas.height, out = document.createElement('canvas'); out.width = W; out.height = H;
    const g = out.getContext('2d'); if (FILTERS[f][1] !== 'none') g.filter = FILTERS[f][1];
    g.drawImage(canvas, 0, 0); g.filter = 'none';
    const s = Math.max(14, Math.round(H * 0.045));
    g.font = `italic 900 ${s}px "Barlow Condensed", Arial`; g.fillStyle = 'rgba(255,255,255,.9)'; g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = Math.max(2, s / 10);
    g.strokeText('REAL ♛', s * 0.7, H - s * 0.7); g.fillText('REAL ♛', s * 0.7, H - s * 0.7);
    const fl = ui.querySelector('.pm-flash'); fl.classList.remove('go'); void fl.offsetWidth; fl.classList.add('go');
    out.toBlob((blob) => blob && preview(blob), 'image/jpeg', 0.9);
  };
  const preview = (blob) => {
    const url = URL.createObjectURL(blob), name = `REAL-photo-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.jpg`;
    const pv = document.createElement('div'); pv.className = 'pm-preview';
    pv.innerHTML = `<img alt="${tr('Your photo')}"><div class="pm-acts"><a class="primary" download="${name}">💾 ${tr('Save')}</a>${navigator.canShare ? `<button class="ghost pm-share">📤 ${tr('Share')}</button>` : ''}<button class="ghost pm-again">${tr('Take another')}</button></div>`;
    pv.querySelector('img').src = url; pv.querySelector('a').href = url;
    const sh = pv.querySelector('.pm-share');
    if (sh) sh.onclick = async () => { try { const file = new File([blob], name, { type: 'image/jpeg' }); if (navigator.canShare({ files: [file] })) await navigator.share({ files: [file], title: 'REAL' }); } catch (e) {} };
    pv.querySelector('.pm-again').onclick = () => { pv.remove(); URL.revokeObjectURL(url); };
    ui.appendChild(pv);
  };
  const exit = () => {
    open = false; canvas.style.filter = ''; document.body.classList.remove('photo'); ui.remove();
    document.removeEventListener('keydown', key, true); opts.player.ch.lock = false; opts.player.ch.play('Idle', 0.3); opts.close && opts.close();
  };
  const key = (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); exit(); } else if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); shoot(); } };
  document.addEventListener('keydown', key, true);
  ui.addEventListener('click', (e) => {
    const b = e.target.closest('[data-k]'); if (!b) return; const k = b.dataset.k;
    if (k === 'exit') exit();
    else if (k === 'shoot') shoot();
    else if (k === 'filter') { f = (f + 1) % FILTERS.length; setFilter(); opts.sfx('click'); }
    else if (k === 'grid') { const gr = ui.querySelector('.pm-grid'); gr.hidden = !gr.hidden; opts.sfx('click'); }
    else if (k === 'pose') {
      const [label, clip] = POSES[p++ % POSES.length]; const ch = opts.player.ch;
      ch.lock = false;
      if (clip === 'Wave') ch.oneShot('Wave'); else if (clip === 'Idle') ch.play('Idle', 0.3); else { ch.play(clip, 0.3); ch.lock = true; }
      b.querySelector('small').textContent = tr(label); opts.sfx('click');
    }
  });
  return exit;
}

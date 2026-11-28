// REAL — keyboard-only play. Everything a player can tap, they can also reach with the keyboard:
//  * Tab / Shift+Tab move between the buttons of the open screen (focus stays inside it), with a clear focus ring
//  * 1–9 (or A–D in dialogs) choose an answer; Enter continues; Escape closes the top screen
//  * on number pads, digit keys, “.”, Backspace and Enter work the pad
//  * in the world (no screen open): WASD / arrows move, E or Space to interact, P to open the phone
// A new screen focuses its first useful control, so screen readers and keyboard users land in the right place.
const FOCUSABLE = 'button:not([disabled]):not([hidden]), [href], input:not([disabled]), textarea:not([disabled]), select, [tabindex]:not([tabindex="-1"])';
const visible = (e) => !!(e && e.offsetParent !== null && !e.closest('[hidden]'));
const topLayer = () => {
  const card = document.querySelector('.wcard-wrap');
  if (card) return card;
  const dict = document.querySelector('.dictate');   // the "type your answer" box sits above everything: keep the cursor in it
  if (dict) return dict;
  const sheets = [...document.querySelectorAll('#modal .modal')];
  if (sheets.length) return sheets[sheets.length - 1];
  const d = document.getElementById('dialog'); if (d && !d.hidden) return d;
  for (const id of ['creator', 'title']) { const el = document.getElementById(id); if (el && !el.hidden) return el; }
  return null;
};
export const screenOpen = () => { const t = topLayer(); return !!t && !/^(title|creator)$/.test(t.id || ''); };
const focusables = (root) => [...root.querySelectorAll(FOCUSABLE)].filter(visible);
function focusFirst(root) {
  if (!root || root.contains(document.activeElement)) return;
  const pick = root.querySelector('.opt:not([disabled]), .d-choice, .d-next, .key, textarea, input, button.primary:not([hidden])') || focusables(root)[0];
  if (pick && visible(pick)) try { pick.focus({ preventScroll: true }); } catch (e) {}
}
export function installKeyboard() {
  document.body.classList.add('kbd-ready');
  // land focus in each new screen
  const obs = new MutationObserver(() => { const t = topLayer(); if (t && t.id !== 'title' && t.id !== 'creator') setTimeout(() => focusFirst(topLayer()), 30); });
  obs.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] });
  document.addEventListener('keydown', (e) => {
    const t = topLayer(); if (!t) return;
    const inText = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName);
    if (e.key === 'Tab') {   // keep focus inside the open screen
      const f = focusables(t); if (!f.length) return;
      const i = f.indexOf(document.activeElement);
      const n = i < 0 ? 0 : (i + (e.shiftKey ? -1 : 1) + f.length) % f.length;
      e.preventDefault(); e.stopPropagation(); f[n].focus(); return;
    }
    if (e.key === 'Escape') {
      const x = t.querySelector('.sh-x') || t.querySelector('.wcard button:last-child'); if (x) { e.preventDefault(); x.click(); }
      return;
    }
    if (inText) return;
    // number pads
    const pad = t.querySelector('.keypad, .keys');
    if (pad && /^[0-9.]$|^Backspace$|^Enter$/.test(e.key)) {
      const label = e.key === 'Backspace' ? ['⌫', '←', 'Del'] : e.key === 'Enter' ? null : [e.key];
      const k = e.key === 'Enter' ? t.querySelector('.key.ok') : [...t.querySelectorAll('.key')].find((b) => label.includes(b.textContent.trim()));
      if (k) { e.preventDefault(); e.stopPropagation(); k.click(); return; }
    }
    // answers: 1–9, or A–D for dialog choices
    const opts = [...t.querySelectorAll('.opt:not([disabled]), .d-choice, .wp-opt:not([disabled])')].filter(visible);
    const num = /^[1-9]$/.test(e.key) ? +e.key - 1 : /^[a-d]$/i.test(e.key) && t.id === 'dialog' ? e.key.toLowerCase().charCodeAt(0) - 97 : -1;
    if (num >= 0 && opts[num]) { e.preventDefault(); e.stopPropagation(); opts[num].focus(); opts[num].click(); return; }
    if (e.key === 'Enter' && !(document.activeElement && t.contains(document.activeElement) && document.activeElement.tagName === 'BUTTON')) {
      const go = [...t.querySelectorAll('.d-next, button.primary')].filter(visible).pop(); if (go) { e.preventDefault(); e.stopPropagation(); go.click(); }
    }
  }, true);
}

// ------------------------------------------------------------------------------------------ game controllers in menus
// Xbox / PlayStation / Switch pads drive every screen, like a console game:
//  D-pad or left stick: move between buttons (to the nearest one in that direction) · A / ✕: choose · B / ◯: back or close
//  right stick: scroll a long screen · Start / Options: the phone (in the world; handled by the player controls)
// While a pad is in use, body.pad-mode shows button hints (A on the main button, B on close) and a bright focus ring.
// Touch, mouse or keyboard input switches the hints off again.
const PREFS_KEY = 'real.controls';
export const controlPrefs = () => { try { return Object.assign({ sens: 1, invert: false, rumble: true }, JSON.parse(localStorage.getItem(PREFS_KEY) || '{}')); } catch (e) { return { sens: 1, invert: false, rumble: true }; } };
export const setControlPref = (k, v) => { const p = controlPrefs(); p[k] = v; try { localStorage.setItem(PREFS_KEY, JSON.stringify(p)); } catch (e) {} return p; };
/** a short buzz on the controller (and the phone, where it can): soft for taps, stronger for rewards and bumps */
export function rumble(strength = 0.4, ms = 60) {
  if (!controlPrefs().rumble) return;
  try { for (const g of navigator.getGamepads ? navigator.getGamepads() : []) if (g && g.vibrationActuator && g.vibrationActuator.playEffect) g.vibrationActuator.playEffect('dual-rumble', { duration: ms, strongMagnitude: strength, weakMagnitude: Math.min(1, strength + 0.2) }).catch(() => {}); } catch (e) {}
}
function padMode(on) { document.body.classList.toggle('pad-mode', on); }
/** the nearest focusable control in a direction from the current one (screen positions, so it works for any layout) */
function nearest(list, from, dx, dy) {
  const a = from.getBoundingClientRect(), ax = a.left + a.width / 2, ay = a.top + a.height / 2;
  let best = null, bs = Infinity;
  for (const el of list) {
    if (el === from) continue;
    const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, vx = x - ax, vy = y - ay;
    const along = vx * dx + vy * dy; if (along <= 4) continue;              // must lie in that direction
    const across = Math.abs(vx * dy - vy * dx);
    const s = along + across * 2.2; if (s < bs) { bs = s; best = el; }
  }
  return best;
}
export function installPadMenus() {
  const prev = {}; let held = null, nextAt = 0;
  for (const ev of ['pointerdown', 'keydown', 'touchstart']) addEventListener(ev, () => padMode(false), { passive: true, capture: true });
  const press = (i, g) => !!(g.buttons[i] && g.buttons[i].pressed);
  const loop = () => {   // read the pad on its own timer (not every drawn frame), so a slow frame never swallows a press
    const now = performance.now();
    let g = null; try { for (const x of navigator.getGamepads ? navigator.getGamepads() : []) if (x && x.connected) { g = x; break; } } catch (e) {}
    if (!g) return;
    const any = g.buttons.some((b) => b && b.pressed) || g.axes.some((v) => Math.abs(v) > 0.5);
    if (any && !document.body.classList.contains('pad-mode')) padMode(true);
    const t = topLayer(); if (!t) { for (const i of [0, 1]) prev[i] = press(i, g); return; }
    const inWorld = !screenOpen() && !/^(title|creator)$/.test(t.id || '');
    if (inWorld) { for (const i of [0, 1]) prev[i] = press(i, g); return; }
    // direction (with key-repeat after a short hold)
    const ax = g.axes[0] || 0, ay = g.axes[1] || 0;
    const dir = press(12, g) || ay < -0.6 ? [0, -1] : press(13, g) || ay > 0.6 ? [0, 1] : press(14, g) || ax < -0.6 ? [-1, 0] : press(15, g) || ax > 0.6 ? [1, 0] : null;
    const key = dir ? dir.join() : null;
    if (key && (key !== held || now >= nextAt)) {
      const list = focusables(t), cur = t.contains(document.activeElement) ? document.activeElement : null;
      const to = cur ? nearest(list, cur, dir[0], dir[1]) : list[0];
      if (to) { try { to.focus({ preventScroll: true }); to.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch (e) {} }
      nextAt = now + (key === held ? 140 : 380); held = key;
    } else if (!key) held = null;
    // right stick scrolls a long screen
    const sy = g.axes[3] || 0; if (Math.abs(sy) > 0.25) { const sc = t.querySelector('.sheet-body, .sheet, .modal-body') || t; sc.scrollTop += sy * 14; }
    // A: choose the focused control (or the screen's main button)
    const a = press(0, g), bb = press(1, g);
    if (a && !prev[0]) {
      const cur = t.contains(document.activeElement) ? document.activeElement : null;
      if (cur && cur.matches(FOCUSABLE)) { if (/^(TEXTAREA|INPUT)$/.test(cur.tagName)) cur.focus(); else cur.click(); }
      else { const go = t.querySelector('.d-next, .d-choice, .opt:not([disabled]), button.primary:not([hidden])'); if (go && visible(go)) go.click(); else focusFirst(t); }
      rumble(0.15, 30);
    }
    // B: back / close (the sheet's ✕, or a dialog's Continue so a story never gets stuck)
    if (bb && !prev[1]) {
      const x = t.querySelector('.sh-x') || t.querySelector('.wcard button:last-child');
      if (x && visible(x)) x.click(); else { const go = t.querySelector('.d-next'); if (go && visible(go)) go.click(); }
    }
    prev[0] = a; prev[1] = bb;
  };
  setInterval(loop, 33);
}

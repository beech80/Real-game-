// What real phones do to a game: slow chips, weak signal, calls in the middle of a drag, long presses, a graphics memory that vanishes in the background.
// Every game gets all of this through createGfx (guard, again) and loop (pacer). Nothing here changes how a game looks on a phone that keeps up.
const get = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const KEY = 'pace:' + (typeof document === 'undefined' ? '' : document.title);

// try a download again before giving up: one lost picture on a weak signal must not stop the game
export async function again(f, tries = 4, wait = 500) { for (let i = 1; ; i++) try { return await f(i); } catch (e) { if (i >= tries) throw e; await new Promise((r) => setTimeout(r, wait * i)); } }

// Picture level: 0..3 are the engine's tiers, 4..6 are tier 3 drawn with fewer pixels. Steps down after about two slow seconds, remembers what this phone can do,
// and tries one level better on another day (a phone can be slow just because it was hot). A phone that shows 30 frames whatever we draw (Low Power Mode) keeps its full picture.
export const SHARP = [1, 1, 1, 1, .84, .7, .58];
export function pacer(G, set) {
  let sum = 0, n = 0, slow = 0, rest = 1.2, level = 1, limit = 23.5, from = 0, cuts = 0; const m = get(KEY), saved = m && Number.isFinite(m.l) ? Math.max(1, Math.min(6, m.l - (Date.now() - m.t > 864e5 ? 1 : 0))) : 1;
  const P = { get level() { return level; }, best: saved, use(l) { level = l; G.sharp = SHARP[l]; set(Math.min(3, l)); sum = n = slow = 0; rest = 1.2; }, auto() { P.use(P.best); },
    // ms: time since the last frame. Returns true when it changed the picture
    step(ms) { if (rest > 0) { rest -= Math.min(ms, 100) / 1000; return false; } sum += Math.min(ms, 120); n++; if (sum < 1000) return false; const a = sum / n; sum = n = 0; slow = a > limit ? slow + (a > 40 ? 2 : 1) : 0; if (a <= limit) cuts = 0; if (slow < 2) return false; const even = a > 31 && a < 36; if (even && cuts >= 3) { limit = 37; cuts = 0; P.use(from); P.best = level; put(KEY, { l: level, t: Date.now() }); return true; } if (level >= 6) return false; if (even) { if (!cuts++) from = level; } else cuts = 0; P.use(level + (a > 50 && level < 5 ? 2 : 1)); P.best = level; put(KEY, { l: level, t: Date.now() }); return true; } }; return P;
}

const box = (text, label, act) => { if (document.getElementById('kitbox')) return; const d = document.createElement('div'), p = document.createElement('p'), b = document.createElement('button'); d.id = 'kitbox'; d.style.cssText = 'position:fixed;inset:0;z-index:9999;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;padding:28px;text-align:center;background:#0b1016;color:#f3ede2;font:18px/1.45 system-ui,sans-serif'; p.style.cssText = 'margin:0;max-width:22em'; p.textContent = text; d.append(p); if (label) { b.textContent = label; b.type = 'button'; b.style.cssText = 'min-height:52px;padding:0 28px;border:0;border-radius:12px;background:#f3ede2;color:#0b1016;font:600 18px system-ui,sans-serif'; b.onclick = act; d.append(b); } document.body.append(d); };
export function canDraw() { const c = document.createElement('canvas').getContext('webgl2'); if (c) { c.getExtension('WEBGL_lose_context')?.loseContext(); return true; } box('This browser cannot show 3D games. Please open the link in Safari or Chrome.'); return false; }
export const lostNet = () => box('The game could not finish downloading. Check the signal and try again.', 'Try again', () => location.reload());

// letting go of every finger: a call, a notification or a switched app never sends "finger up", and a stick would stay pushed
const down = new Map(), keys = new Map(); export function letGo() { for (const [code, key] of [...keys]) { keys.delete(code); dispatchEvent(new KeyboardEvent('keyup', { code, key, bubbles: true })); } for (const [id, t] of [...down]) { down.delete(id); try { (t.isConnected ? t : window).dispatchEvent(new PointerEvent('pointercancel', { pointerId: id, bubbles: true, cancelable: true, pointerType: 'touch' })); } catch {} } }
let on = false; export function guard(canvas) {
  if (on) return; on = true; const o = { capture: true };
  addEventListener('pointerdown', (e) => down.set(e.pointerId, e.target), o); for (const k of ['pointerup', 'pointercancel']) addEventListener(k, (e) => down.delete(e.pointerId), o);
  // the second finger: phones send no click for it, so Pause would be dead while a thumb is on the stick
  const two = new Map(); addEventListener('pointerdown', (e) => { if (!e.isPrimary && e.pointerType === 'touch') { const b = e.target.closest?.('button,[role=button]'); if (b) two.set(e.pointerId, b); } }, o); addEventListener('pointercancel', (e) => two.delete(e.pointerId), o);
  addEventListener('pointerup', (e) => { const b = two.get(e.pointerId); two.delete(e.pointerId); if (!b || b.disabled) return; const r = b.getBoundingClientRect(); if (e.clientX < r.left - 12 || e.clientX > r.right + 12 || e.clientY < r.top - 12 || e.clientY > r.bottom + 12) return; let real = false; const k = () => { real = true; }; b.addEventListener('click', k, { once: true, capture: true }); setTimeout(() => { b.removeEventListener('click', k, true); if (!real && b.isConnected) b.click(); }, 30); }, o);
  addEventListener('keydown', (e) => keys.set(e.code, e.key), o); addEventListener('keyup', (e) => keys.delete(e.code), o);
  document.addEventListener('visibilitychange', () => { if (document.hidden) letGo(); }); addEventListener('blur', letGo); addEventListener('pagehide', letGo); addEventListener('orientationchange', letGo);
  // no menus, magnifier, pinch or double-tap zoom while playing
  const field = (e) => e.target.closest?.('input,textarea,select,a[href]'); for (const k of ['contextmenu', 'selectstart', 'dragstart']) document.addEventListener(k, (e) => { if (!field(e)) e.preventDefault(); }); for (const k of ['gesturestart', 'dblclick']) document.addEventListener(k, (e) => e.preventDefault(), { passive: false });
  const s = document.createElement('style'); s.textContent = 'html,body{overscroll-behavior:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent}button{touch-action:manipulation;-webkit-user-select:none;user-select:none}'; document.head.prepend(s);
  // the phone took the graphics memory away (iPhones do it in the background): start again by itself; saves are kept by the games
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); letGo(); if (!document.hidden) { const m = get(KEY); put(KEY, { l: Math.min(6, (m?.l || 1) + 1), t: Date.now() }); } box('The phone paused the picture. Your progress is saved.', 'Carry on', () => location.reload()); let k = 0; try { k = +sessionStorage.kitlost || 0; sessionStorage.kitlost = k + 1; } catch { k = 9; } const go = () => { if (k < 3 && !document.hidden) location.reload(); }; document.hidden ? document.addEventListener('visibilitychange', go) : setTimeout(go, 600); });
}

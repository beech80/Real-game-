// Plays the whole third from the title with real pointer events: node tests/night.mjs 390 844 [normal: plays by its own judgement, not by the marks]
import { open } from '../../kit/tests/page.mjs';
const [w, h, mode] = [+process.argv[2] || 390, +process.argv[3] || 844, process.argv[4]];
const p = await open(new URL('..', import.meta.url).pathname, { w, h });
const out = await p.pg.evaluate(async (mode) => {
  const h = __h, log = [], z = (ms) => new Promise((r) => setTimeout(r, ms)), $ = (i) => document.getElementById(i); await z(900);
  if (mode === 'normal') h.save.easy = false;
  const ev = (e, k, x, y) => e.dispatchEvent(new PointerEvent(k, { pointerId: 7, clientX: x, clientY: y, bubbles: true, cancelable: true })), at = (x, y) => document.elementFromPoint(x, y);
  const tap = async (x, y) => { const e = at(x, y); ev(e, 'pointerdown', x, y); await z(5); ev(e, 'pointerup', x, y); if (e.closest('button')) e.closest('button').click(); return e.id; };
  const mid = (i) => { const r = $(i).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; };
  await tap(...mid('go')); let T = 0, last = '', lost = 0, taps = 0, held = false, lines = 0, covered = 0, t0 = 0; const ch = {};
  for (let i = 0; i < 9000 && h.state !== 'end'; i++) {
    h.run(3, 1 / 15); T += .2; await z(0); const c = document.getElementById('cn').textContent; if (c !== last) { if (last) ch[last] = Math.round(T - t0); last = c; t0 = T; }
    if (h.talking) { if (i % 6 === 0) { await z(340); await tap(innerWidth / 2, innerHeight - 90); lines++; T += 1.6; } continue; }
    if (h.state === 'lost') { lost++; await z(340); await tap(...mid('again')); continue; }
    if (h.state === 'play') { let m = h.ui.mark; if (mode === 'normal' && h.S && !h.S.over && !h.S.bell && !m) { const g = h.S.G.find((q) => (q.at === 'room' || q.at === 'cab') && h.Z.safeNow(h.S, q.id)), q = h.S.G.find((q) => q.at === 'room' || q.at === 'cab'); if (g) m = { r: g.at === 'cab' ? 40 + g.f : g.room }; else if (q && h.S.it.st !== 'go') m = { r: h.Z.bestBell(h.S, q.id) }; if (m && !m.r) m = null; } if (h.V8.turnTo) { if (/Stay/.test(h.ui.ask)) { await z(20); await tap(...mid('bk')); } continue; } if (/Look behind/.test(h.ui.ask)) { await tap(...mid('bk')); continue; } if (m && i % 5 === 0) { await z(340); if (h.talking) continue; const [x, y] = h.jackPx(m.r); if (at(x, y).id !== 'c') { covered++; log.push('covered ' + m.r + ' by ' + at(x, y).id); } await tap(x, y); taps++; } }
    if (h.state === 'walk' && h.W && !h.W.over) { const W = h.W, B = h.Z.bells(W), gap = (W.it.x - W.x) * W.dir, c = $('c'), want = gap < -.5 || gap > 2.4 && !W.bell; if (want !== held) { held = want; if (held) await z(330); ev(c, held ? 'pointerdown' : 'pointerup', innerWidth / 2, innerHeight * .45); } if (!want && !W.bell && gap > -.5 && B.behind && W.cover > .9) { ev($('r1'), 'pointerdown', ...mid('r1')); taps++; } } else if (held && h.state !== 'walk') { ev($('c'), 'pointerup', 9, 300); held = false; }
  }
  return JSON.stringify({ end: h.state, minutes: +(T / 60).toFixed(1), hours: ch, last, lines, taps, lost, covered, log: log.slice(0, 5), ask: h.ui.ask, mark: h.ui.mark, W: h.W && [h.W.x, h.W.it.x, h.W.over] });
}, mode).catch((e) => String(e).slice(0, 600));
console.log(out, p.errs.slice(0, 3).map((e) => String(e).slice(0, 300))); await p.pg.screenshot({ path: 'tests/out/night.png' }).catch(() => {}); await p.close();

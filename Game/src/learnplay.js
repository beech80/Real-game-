// REAL — how a question feels to play: a quest path through a set, answers that respond, a kind second try,
// notes that praise effort and strategy, a moment when a skill moves up, and chalk that draws itself in class.
// Looks only: nothing here reads or changes answers, grades, the learner's level or the save. Nothing is timed.
// Calm mode and “reduce motion” keep every message and drop the movement.
import { h } from './ui.js';
import { lang } from './i18n.js';
import { isCalm } from './calm.js';

const L = (en, es) => (lang() === 'es' ? es : en);
const still = () => isCalm() || document.body.classList.contains('a11y-calm') || matchMedia('(prefers-reduced-motion: reduce)').matches;

// ------------------------------------------------------------------------------------------- the quest path
// Sets are found from opts.quest ({ id, at, n, icons }) or from a title that ends in “2/3”. Anything else shows the last few answers.
const sets = {}; let recent = [], lastAt = 0;
const fresh = () => { if (Date.now() - lastAt > 10 * 60 * 1000) { recent = []; for (const k of Object.keys(sets)) delete sets[k]; } lastAt = Date.now(); };
/** one question's place in its set. `el` goes at the top of the activity; `mark(result)` fills the stone in ('first' | 'later' | 'learned'). */
export function questPath(title, quest) {
  fresh();
  const m = /^(.*?)(\d+)\s*\/\s*(\d+)\s*$/.exec(String(title || ''));
  const q = quest || (m && +m[3] > 1 && +m[3] <= 12 ? { id: m[1], at: +m[2] - 1, n: +m[3] } : null);
  const el = h('div', { class: 'lp-path' + (q ? '' : ' trail'), role: 'img' });
  if (q && (q.at === 0 || !sets[q.id])) sets[q.id] = [];
  const done = q ? sets[q.id] : recent;
  const SYM = { first: '★', later: '✓', learned: '●' };
  const draw = (now) => {
    const n = q ? q.n : done.length + (now ? 1 : 0), at = q ? q.at : done.length;
    const stones = [...Array(n)].map((_, i) => { const r = done[i]; return h('i', { class: 'lp-stone' + (r ? ' ' + r : '') + (now && i === at ? ' now' : '') + (!now && i === (q ? at : done.length - 1) ? ' just' : '') }, r ? SYM[r] : q && q.icons ? q.icons[i] : q ? String(i + 1) : '·'); });
    el.replaceChildren(...stones);
    el.setAttribute('aria-label', q ? L(`Question ${q.at + 1} of ${q.n}`, `Pregunta ${q.at + 1} de ${q.n}`) : L(`Questions finished in a row: ${done.length}`, `Preguntas seguidas terminadas: ${done.length}`));
    el.hidden = n < 2;
  };
  draw(true);
  return { el, mark(r) { if (q) done[q.at] = r; else { done.push(r); if (done.length > 7) done.shift(); } draw(false); } };
}

// ------------------------------------------------------------------------------------------- the note after an answer
let turn = 0, run = 0;   // run: questions in a row solved on the first try (this sitting only, never saved)
const say = (list) => { const x = list[turn++ % list.length]; return L(x[0], x[1]); };
const FIRST = [['You read it carefully and got it.', 'Leíste con cuidado y lo lograste.'], ['Clear thinking!', '¡Buen razonamiento!'], ['You knew how to start. That helps every time.', 'Supiste cómo empezar. Eso siempre ayuda.'], ['Your practice is showing.', 'Tu práctica se nota.'], ['You worked that out yourself.', 'Lo resolviste por tu cuenta.']];
const AGAIN = [['You didn’t give up. That is how people learn.', 'No te rendiste. Así se aprende.'], ['You changed your plan and it worked.', 'Cambiaste tu plan y funcionó.'], ['You used the clue. Smart move!', 'Usaste la pista. ¡Buena jugada!']];
const HELPED = [['You used help to learn. Good learners do that.', 'Usaste ayuda para aprender. Así aprenden los buenos estudiantes.'], ['First you looked at how. Then you did it.', 'Primero viste cómo. Luego lo hiciste.']];
const TOOL = [['You used a tool to think. Great strategy!', 'Usaste una herramienta para pensar. ¡Gran estrategia!'], ['You built it, then you solved it.', 'Lo armaste y luego lo resolviste.']];
const LEARNED = [['This one was hard. Now you have seen how it works.', 'Esta era difícil. Ahora ya viste cómo funciona.'], ['You tried hard. Read how it works. You’ll see it again.', 'Te esforzaste. Lee cómo funciona. La verás otra vez.']];
const LEVEL = { 2: ['Now you’re practicing this!', '¡Ya estás practicando esto!'], 3: ['You can do this on your own!', '¡Ya puedes hacerlo por tu cuenta!'], 4: ['You mastered this skill!', '¡Dominas esta habilidad!'] };
/** r: { ok, tries, helped, tool, check, before, after, name } → { el, result } */
export function answerNote(r) {
  const result = !r.ok ? 'learned' : r.tries <= 1 && !r.nearly ? 'first' : 'later';
  if (result === 'first') run++; else run = 0;
  const line = r.check ? (r.ok ? L('Got it.', 'Correcto.') : L('Thanks for trying. Here is how it works.', 'Gracias por intentarlo. Así funciona.'))
    : say(!r.ok ? LEARNED : r.tool ? TOOL : r.helped ? HELPED : r.tries > 1 || r.nearly ? AGAIN : FIRST);
  const up = !r.check && r.after > r.before && LEVEL[r.after];
  const el = h('div', { class: `lp-note ${result}`, role: 'status' }, h('span', { class: 'lp-ic', 'aria-hidden': 'true' }, result === 'learned' ? '💡' : result === 'first' ? '⭐' : '💪'), h('b', {}, line),
    !r.check && result === 'first' && run >= 3 ? h('span', { class: 'lp-run' }, L(`🔥 ${run} in a row`, `🔥 ${run} seguidas`)) : null,
    up ? h('div', { class: 'lp-up' }, h('span', { class: 'lp-pips', 'aria-hidden': 'true' }, ...[1, 2, 3, 4].map((k) => h('i', { class: k <= r.after ? (k > r.before ? 'on new' : 'on') : '' }))), h('span', {}, `${L(up[0], up[1])} `, h('small', {}, r.name || ''))) : null);
  return { el, result };
}
const RETRY = [['Not yet. Read the clue, then try again.', 'Todavía no. Lee la pista y prueba otra vez.'], ['Good try. One idea is gone, so you are closer.', 'Buen intento. Ya descartaste una idea: estás más cerca.'], ['Take your time. Look at the question once more.', 'Tómate tu tiempo. Mira la pregunta otra vez.']];
export const retryNote = (tries) => { const x = RETRY[Math.min(tries, RETRY.length) - 1]; return L(x[0], x[1]); };

/** a small puff of paper stars from the answer (skipped in calm mode) */
export function burst(from) {
  if (still() || !from || !from.animate || !from.isConnected) return;
  const b = from.getBoundingClientRect(), host = h('div', { class: 'lp-burst', 'aria-hidden': 'true', style: { left: b.left + b.width / 2 + 'px', top: b.top + b.height / 2 + 'px' } });
  document.body.append(host);
  for (let i = 0; i < 14; i++) {
    const s = h('i', { style: { background: ['#ffd27a', '#3fbf7a', '#5aa2ff', '#e96fa0'][i % 4] } }), a = (i / 14) * Math.PI * 2, d = 50 + (i % 3) * 28; host.append(s);
    s.animate([{ transform: 'translate(0,0) scale(.4)', opacity: 1 }, { transform: `translate(${Math.cos(a) * d * 1.5}px,${Math.sin(a) * d - 14}px) rotate(${a * 90}deg) scale(1)`, opacity: 1, offset: 0.6 }, { transform: `translate(${Math.cos(a) * d * 1.7}px,${Math.sin(a) * d + 26}px) rotate(${a * 180}deg) scale(.6)`, opacity: 0 }], { duration: 800, easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'forwards' });
  }
  setTimeout(() => host.remove(), 900);
}

// ------------------------------------------------------------------------------------------- chalk
const NS = 'http://www.w3.org/2000/svg';
const DOODLE = {
  math: ['M8 62 L52 62 L8 14 Z', 'M8 52 L18 52 L18 62', 'M66 24 H92 M79 11 V37', 'M66 56 H92 M66 66 H92'],
  reading: ['M50 22 C38 12 20 12 8 18 V62 C20 56 38 56 50 66 C62 56 80 56 92 62 V18 C80 12 62 12 50 22 Z', 'M50 22 V66', 'M18 28 H38 M18 38 H38 M62 28 H82 M62 38 H82'],
  writing: ['M14 64 L20 46 L68 8 L80 22 L32 60 Z', 'M20 46 L32 60', 'M44 68 C56 60 64 76 90 66'],
  science: ['M40 8 H60 M44 8 V30 L20 66 H80 L56 30 V8', 'M30 52 H70', 'M44 60 a3 3 0 1 0 .1 0 M58 57 a2 2 0 1 0 .1 0'],
  social: ['M50 8 a30 30 0 1 0 .1 0', 'M20 38 H80', 'M50 8 C30 24 30 52 50 68 C70 52 70 24 50 8'],
  finance: ['M50 8 a30 30 0 1 0 .1 0', 'M60 26 C46 18 38 30 50 37 C64 44 54 58 40 50', 'M50 18 V58'],
  star: ['M50 8 L60 30 L84 32 L66 48 L72 70 L50 58 L28 70 L34 48 L16 32 L40 30 Z'],
};
/** a chalk picture for a subject that draws itself, line by line */
export function chalkDoodle(subj) {
  const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('viewBox', '0 0 100 76'); svg.setAttribute('class', 'lp-doodle'); svg.setAttribute('aria-hidden', 'true');
  (DOODLE[Array.isArray(subj) ? subj[0] : subj] || DOODLE.star).forEach((d, i) => { const p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); p.setAttribute('pathLength', '1'); p.style.animationDelay = i * 0.55 + 's'; svg.append(p); });
  return svg;
}
/** a small chalkboard: lines appear one after another, as if written */
export function chalkBoard(lines, subj) {
  return h('div', { class: 'lp-chalk' }, h('div', { class: 'lp-lines' }, ...lines.filter(Boolean).map((t, i) => h('p', { class: 'readable', style: { animationDelay: 0.15 + i * 0.7 + 's' } }, t))), chalkDoodle(subj));
}

/** a soft tap sound for the math tools */
export const tick = (n = 'click') => { try { window.REAL.game().sfx(n); } catch (e) {} };

const CSS = `
.lp-path { display: flex; align-items: center; justify-content: center; gap: 0; padding: 2px 0; }
.lp-path[hidden] { display: none; }
.lp-stone { position: relative; width: 30px; height: 30px; margin-right: 22px; border-radius: 50%; display: grid; place-items: center; font-style: normal; font-weight: 700; font-size: 14px; color: #cfd6ee; background: #232d4d; border: 2px solid #56628c; }
.lp-stone:last-child { margin-right: 0; }
.lp-stone:not(:last-child)::after { content: ''; position: absolute; left: calc(100% + 4px); top: 50%; width: 18px; margin-top: -1.5px; border-top: 3px dotted #56628c; }
.lp-path.trail .lp-stone { width: 22px; height: 22px; margin-right: 14px; font-size: 11px; } .lp-path.trail .lp-stone:last-child { margin-right: 0; }
.lp-path.trail .lp-stone:not(:last-child)::after { width: 10px; }
.lp-stone.first { background: #e9a93a; border-color: #ffd27a; color: #241503; }
.lp-stone.later { background: #2f8f5a; border-color: #7fe0a5; color: #fff; }
.lp-stone.learned { background: #35599a; border-color: #9ec2ff; color: #fff; }
.lp-stone.now { border-color: #ffd27a; color: #ffd27a; box-shadow: 0 0 0 4px rgba(255,210,122,.2); }
.activity .opts { counter-reset: lp; }
.activity .opts .opt { position: relative; display: flex; align-items: center; gap: 12px; border-width: 2px; border-radius: 14px; box-shadow: 0 3px 0 rgba(0,0,0,.35); }
.activity .opts .opt::before { counter-increment: lp; content: counter(lp, upper-alpha); content: counter(lp, upper-alpha) / ''; flex: 0 0 28px; height: 28px; border-radius: 9px; display: grid; place-items: center; font: 700 14px/1 var(--f-head, sans-serif); color: #ffd27a; background: rgba(255,210,122,.12); }
.activity .orderbox .opt::before { content: '+'; content: '+' / ''; }
.activity .opts .opt:active { transform: translateY(3px); box-shadow: none; }
.activity .opt.wrong { border-color: #6f9fd8; }
.activity .opt.wrong::before { content: '↺'; content: '↺' / ''; color: #9ec2ff; background: rgba(111,159,216,.18); }
.activity .opt.right { border-color: #7fe0a5; opacity: 1; } .activity .opt.right::before, .activity .opt.lp-reveal::before { content: '✓'; content: '✓' / ''; color: #fff; background: rgba(0,0,0,.22); }
.activity .opt.lp-reveal { border-color: #9ec2ff; background: #28477f; opacity: 1; }
body.a11y-contrast .activity .opt::before { color: #000; background: #ddd; } body.a11y-contrast .activity .opt.right { background: #1d6b40; color: #fff; } body.a11y-contrast .activity .opt.lp-reveal { background: #28477f; color: #fff; }
.activity .orderlist li { border: 0; margin: 6px 0; padding: 9px 12px; border-radius: 10px; background: rgba(63,191,122,.14); }
.activity .bin { min-height: 72px; border-style: dashed; } .activity .opt.sel { outline-offset: 2px; }
.lp-note { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 10px; padding: 10px 12px; border-radius: 14px; line-height: 1.35; background: rgba(233,169,58,.15); border: 1px solid rgba(255,210,122,.55); }
.lp-note.later { background: rgba(63,191,122,.14); border-color: rgba(127,224,165,.5); } .lp-note.learned { background: rgba(90,162,255,.14); border-color: rgba(158,194,255,.5); }
.lp-note b { flex: 1 1 160px; } .lp-ic { font-size: 24px; }
.lp-run { padding: 3px 10px; border-radius: 999px; background: #e9a93a; color: #241503; font-weight: 700; white-space: nowrap; }
.lp-up { flex: 1 1 100%; display: flex; align-items: center; gap: 10px; font-weight: 700; color: #ffd27a; } .lp-up small { font-weight: 400; color: #cfd6ee; }
.lp-pips { display: flex; gap: 4px; } .lp-pips i { width: 18px; height: 10px; border-radius: 4px; background: rgba(255,255,255,.16); } .lp-pips i.on { background: #e9a93a; }
.lp-retry { margin: 0; padding: 9px 12px; border-radius: 12px; background: rgba(90,162,255,.14); border-left: 4px solid #9ec2ff; font-weight: 600; }
.lp-burst { position: fixed; z-index: 9999; pointer-events: none; } .lp-burst i { position: absolute; width: 9px; height: 9px; border-radius: 2px; }
.lp-chalk { display: flex; gap: 12px; align-items: center; background: #1f4d3a; border: 8px solid #7a5230; border-radius: 10px; color: #f4f1e6; padding: 12px 14px; }
.lp-lines { flex: 1; min-width: 0; } .lp-lines p { margin: 0 0 8px; font-size: 17px; line-height: 1.45; } .lp-lines p:last-child { margin: 0; }
.lp-doodle { flex: 0 0 84px; width: 84px; fill: none; stroke: #f4f1e6; stroke-width: 2.4; stroke-linecap: round; stroke-linejoin: round; opacity: .9; } .lp-doodle path { stroke-dasharray: 1; }
.cr-board { position: relative; } .cr-board > .lp-doodle { position: absolute; right: 12px; top: 8px; width: 72px; opacity: .8; }
.nl-svg { touch-action: none; cursor: grab; } .nl-svg:active { cursor: grabbing; }
.bt-cube { width: 16px; height: 16px; } .bt-rod { width: 11px; height: 56px; }
.bt-pile button { border: 0; padding: 0; background: none; display: inline-flex; } .bt-pile button:focus-visible { outline: 2px solid #ffd27a; }
.cm-tray .cm-piece { min-width: 48px; min-height: 48px; } .cm-tray .cm-piece:active { transform: translateY(3px) scale(.95); }
.fb-bar { touch-action: none; height: 44px; } .fb-part.on { background: linear-gradient(180deg, #c98a5a, #8b5a3c); }
.cel-card { box-shadow: 0 18px 50px rgba(0,0,0,.45); }
body.lp-move .activity .opts .opt { animation: lp-in .28s ease-out backwards; } body.lp-move .activity .opts .opt:nth-child(2) { animation-delay: .05s; } body.lp-move .activity .opts .opt:nth-child(3) { animation-delay: .1s; } body.lp-move .activity .opts .opt:nth-child(n+4) { animation-delay: .15s; }
body.lp-move .activity .opts .opt.wrong { animation: lp-sway .4s ease-out; } body.lp-move .activity .opts .opt.nope { animation: nope .35s; }
body.lp-move .activity .opts .opt.right { animation: lp-pop .4s ease-out; }
body.lp-move .lp-note, body.lp-move .lp-retry, body.lp-move .activity .orderlist li:last-child, body.lp-move .bt-pile .new, body.lp-move .cm-mat .new { animation: lp-pop .35s ease-out; }
body.lp-move .lp-stone.just { animation: lp-pop .45s ease-out; } body.lp-move .lp-pips i.new { animation: lp-pop .5s .25s ease-out backwards; }
body.lp-move .lp-doodle path { stroke-dashoffset: 1; animation: lp-draw .8s ease-in-out forwards; }
body.lp-move .lp-lines p { animation: lp-write .7s linear backwards; } body.lp-move.in-class .smh-step.now p { animation: lp-write .6s linear; }
body.lp-move .cr-marks li { animation: lp-in .35s ease-out backwards; }
body.lp-move .cel-card b { animation: lp-pop .5s .15s ease-out backwards; }
@keyframes lp-in { from { opacity: 0; transform: translateY(10px); } } @keyframes lp-pop { 0% { transform: scale(.8); opacity: .3; } 60% { transform: scale(1.05); opacity: 1; } 100% { transform: none; } }
@keyframes lp-sway { 30% { transform: translateX(-5px); } 65% { transform: translateX(4px); } } @keyframes lp-draw { to { stroke-dashoffset: 0; } } @keyframes lp-write { from { clip-path: inset(0 100% 0 0); } to { clip-path: inset(0 -2% 0 0); } }
@media (max-width: 380px) { .lp-doodle { flex-basis: 60px; width: 60px; } }
`;
/** put the styles on the page once, and turn movement on or off to match the player's settings */
export function dressUp() {
  if (!document.getElementById('lp-css')) { const s = document.createElement('style'); s.id = 'lp-css'; s.textContent = CSS; document.head.append(s); }
  document.body.classList.toggle('lp-move', !still());
}

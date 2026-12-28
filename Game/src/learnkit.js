// REAL — the activity runner. One reusable sheet for every kind of educational interaction:
// choice, number entry, ordering steps, sorting, open writing (rubric feedback), budget allocation, cursive tracing.
// Every answer gets a worked explanation ("why"), hints are free, nothing is timed, and struggling players
// are pointed back to a prerequisite. Read-aloud uses the device's own speech voice.
import { h, UI } from './ui.js';
import { SKILLS, SUBJECTS } from './edu.js';
import { Voice, matchOption, parseSpokenNumber, sampler } from './voice.js';
import { GEN } from './curriculum.js';
import { splitWords } from './glossary.js';
import { difficulty } from './readlevel.js';
import { say } from './readalong.js';
import { WW } from './ww/index.js';
import { likes } from './learnstyle.js';
import { manipulatives } from './manip.js';
import { heartOn, heartAnswer, heartSays, askHeart } from './heart.js';
import { skT, lang, translateQuestion } from './i18n.js';
import { questPath, answerNote, retryNote, burst, dressUp } from './learnplay.js';

/** Who answers a wrong pick: the person you were just talking to (Rosa at work, Mr. Okafor at the center…), else the coach. */
function coachName(G) {
  const L = UI.lastSpeaker; if (!L || Date.now() - L.t > 10 * 60 * 1000 || L.name === G.state.name) return '';
  return String(L.name).split(' · ')[0].replace(/^[^A-Za-z]+/, '').trim();
}
const num = (x) => { const m = String(x).replace(/−/g, '-').replace(/[$,]/g, '').match(/^\s*(-?\d+(?:\.\d+)?)\s*(%|°?[a-z]+)?\s*$/i); return m ? parseFloat(m[1]) : null; };
/** Reasons for the questions made from random numbers and words (each one is new, so the reason follows the rule). */
const SKILL_WHY = {
  'read.paragraph': (Q) => /^When /.test(Q.q) ? 'Find the line in the notice that tells the day and the time. Check both.' : null,
  'write.caps': () => 'Check each name, day and place. Each one needs a capital letter, and so does the first word.',
  'write.commas': (Q) => /date/i.test(Q.q) ? 'Look at where each comma sits. A comma goes after the day of the week, and between the date and the year.' : 'Look at where each comma sits. Commas go between the things in a list, not between other words.',
  'write.sentences': (Q) => /NOT/.test(Q.q) ? 'That one is a full sentence: it tells who and what they do. Find the one that is missing a part.' : 'That one is missing a part. A sentence tells who, and what they do.',
  'write.tense': () => 'Look for the time word in the sentence, like yesterday or tomorrow. It tells you when.',
  'write.grammar': (Q, o) => { const role = (Q.q.match(/\b(noun|verb|adjective|adverb)\b/) || [])[1]; const DEF = { noun: 'A noun names a person, place or thing.', verb: 'A verb is the action word.', adjective: 'An adjective tells what a thing is like.', adverb: 'An adverb tells how a thing is done.' }; return role ? `“${o}” is not the ${role}. ${DEF[role]}` : null; },
  'math.coords': (Q) => /first number/.test(Q.q) ? 'A point is written (across, up). Think about which way the first number moves you.' : 'Move across first: right adds to the first number. Then move up: that adds to the second number.',
  'tech.conditionals': () => 'Check the number against the IF test first. Only one branch runs: the first one whose test is true.',
  'soc.maps': () => 'Find the first place on the map. Then look which way you go to reach the other one. North is up, so east is to the right.',
  'fin.bills': () => 'Compare the day you paid with the due day. A fee only comes when you pay after the due day.',
  'read.contracts': () => 'Compare the day you paid with the due day in the lease. Then read what the lease says happens.',
  'math.time': () => 'Check both hands. The short hand shows the hour. The long hand shows the minutes.',
  'math.stats': () => 'Look for one number much bigger than the rest. It pulls the average up. So a middle number tells more about most days.',
  'math.statsadv': () => 'Look for the one day far from the rest. It pulls the mean, so the median describes a usual day better.',
  'math.probability': () => 'Chance = the number of ways you want ÷ all the things in the bag. Count both again.',
  'math.ratio': () => 'Find the price for one item in each deal, then compare those.',
  'fin.prices': () => 'Compare the dollars first, then the cents. The smaller price costs less.',
  'math.numbers': (Q, o) => /same|equal/i.test(o) ? 'Look at the tens digit in each number first. They are not the same.' : null,
  'math.place': (Q, o) => /same|equal/i.test(o) ? 'Look at the tens digit in each number first. They are not the same.' : /what does/i.test(Q.q) ? 'Look at where the digit sits. The left place is tens, the right place is ones.' : null,
};
/** Why this pick isn't it: the item's own reason, the written bank of reasons, else a reason worked out from the numbers. Never just “wrong”. */
export function reasonFor(Q, o, sk = {}) {
  const own = (Q.whyWrong && Q.whyWrong[o]) || (WW[Q.q + '|' + Q.a] && WW[Q.q + '|' + Q.a][String(o)]) || (WW[Q.q] && WW[Q.q][String(o)]);
  if (own) return own;
  const rule = SKILL_WHY[Q.skill] && SKILL_WHY[Q.skill](Q, String(o));
  if (rule) return rule;
  const a = num(Q.a), v = num(o);
  if (a !== null && v !== null && a !== v && Math.abs(v) === Math.abs(a)) return 'Check the sign. Did the amount go up past zero, or down below it?';
  if (a !== null && v !== null && a !== v) {
    const lvl = (sk.band || 1) <= 2;
    return `${o} is ${v > a ? (lvl ? 'too big' : 'too high') : (lvl ? 'too small' : 'too low')}. ` + (lvl ? 'Count again, one step at a time.' : 'Check each step: what does the question ask you to find?');
  }
  return `“${o}” doesn’t fit what the question asks. Read the question again and look for the clue that rules it out.`;
}

const shuffle = (a) => a.map((v) => [Math.random(), v]).sort((x, y) => x[0] - y[0]).map((x) => x[1]);
const fmt = (Q, v) => `${Q.prefix || ''}${Q.decimals ? Number(v).toFixed(2) : v}${Q.suffix ? ' ' + Q.suffix : ''}`;

export function speak(text) { return say(text); }
function clockSVG(hh, mm) {
  const NS = 'http://www.w3.org/2000/svg', el = (t, a) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); return e; };
  const svg = el('svg', { viewBox: '0 0 120 120', width: 150, height: 150, class: 'clock', role: 'img', 'aria-label': 'clock' });
  svg.append(el('circle', { cx: 60, cy: 60, r: 56, fill: '#fffaf0', stroke: '#1c2148', 'stroke-width': 4 }));
  for (let i = 1; i <= 12; i++) { const a = i / 12 * 2 * Math.PI; const t = el('text', { x: 60 + 44 * Math.sin(a), y: 60 - 44 * Math.cos(a) + 5, 'text-anchor': 'middle', 'font-size': 14, 'font-weight': 700, fill: '#1c2148' }); t.textContent = i; svg.append(t); }
  for (let i = 0; i < 60; i++) { const a = i / 60 * 2 * Math.PI, r0 = i % 5 ? 52 : 49; svg.append(el('line', { x1: 60 + r0 * Math.sin(a), y1: 60 - r0 * Math.cos(a), x2: 60 + 55 * Math.sin(a), y2: 60 - 55 * Math.cos(a), stroke: '#1c2148', 'stroke-width': i % 5 ? 1 : 2 })); }
  const hand = (ang, len, w, c) => svg.append(el('line', { x1: 60, y1: 60, x2: 60 + len * Math.sin(ang), y2: 60 - len * Math.cos(ang), stroke: c, 'stroke-width': w, 'stroke-linecap': 'round' }));
  hand(((hh % 12) + mm / 60) / 12 * 2 * Math.PI, 28, 6, '#1c2148'); hand(mm / 60 * 2 * Math.PI, 42, 4, '#d2552f');
  svg.append(el('circle', { cx: 60, cy: 60, r: 4, fill: '#1c2148' }));
  return h('div', { class: 'clockwrap' }, svg);
}
function visual(v) {
  if (!v) return null;
  if (v instanceof Node) return v;
  if (v.big) return h('div', { class: 'bigpic', 'aria-hidden': 'true' }, v.big);
  if (v.lines && v.lines.length >= 3 && v.lines.join(' ').length > 160) return h('div', { class: 'passage readable' }, v.title ? h('div', { class: 'doc-h' }, v.title) : null, ...v.lines.map((l) => h('p', { class: 'doc-l' }, ...String(l).split(' / ').flatMap((x, i) => i ? [h('br'), x] : [x]))));
  if (v.clock) return clockSVG(v.clock[0], v.clock[1]);
  if (v.row) return h('div', { class: 'row2' }, ...v.row.map(visual));
  return h('div', { class: 'doc' }, v.title ? h('div', { class: 'doc-h' }, v.title) : null, ...(v.lines || []).map((l) => h('div', { class: 'doc-l' }, l)));
}
function helpFor(G, id) {
  const sup = G.edu.support(id);
  const band = (SKILLS[id] || {}).band || 1, card = h('div', { class: 'wordcard', hidden: true });
  const box = h('div', { class: 'helpbox', hidden: sup !== 'guided' }, h('b', {}, '💡 '), h('span', {}, ...wordful(G, lang() === 'es' ? skT(SKILLS[id], G.edu.get(id).needsAlt ? 'alt' : 'explain') : G.edu.explain(id), band, card)));
  let used = false;
  const btn = h('button', { class: 'ghost sm', hidden: sup === 'guided', onclick: () => { box.hidden = false; btn.hidden = true; used = true; } }, 'Show a hint');
  return { box, btn, card, hinted: () => sup === 'guided' || used, show: () => { box.hidden = false; box.lastChild.replaceChildren(...wordful(G, lang() === 'es' ? skT(SKILLS[id], G.edu.get(id).needsAlt ? 'alt' : 'explain') : G.edu.explain(id), band, card)); } };
}

const RECENT = {};   // skill → keys of the last few questions shown
export const forgetRecent = () => { for (const k of Object.keys(RECENT)) delete RECENT[k]; };
/** text with the lesson's key words underlined; tapping one shows its meaning and adds it to the learner's words */
function wordful(G, text, band, card) {
  return splitWords(text, band).map((p) => typeof p === 'string' ? p : h('button', { class: 'gloss', type: 'button', onclick: (e) => {
    e.stopPropagation();
    const w = p.entry.base.toLowerCase(), words = G.state.words || (G.state.words = []);
    const fresh = !words.includes(w); if (fresh) words.push(w);
    card.hidden = false; card.replaceChildren(h('b', {}, `📖 ${p.word}`), ` — ${p.entry.meaning}`, fresh ? h('small', {}, ` · new word! You know ${words.length}`) : null);
  } }, p.word));
}
const sentences = (t) => String(t || '').split(/(?<=[.!?])\s+(?=[A-Z0-9“"$(])/).map((x) => x.trim()).filter(Boolean);
/** “Show me how”: work a problem like this one together, one step at a time, then it's your turn.
 *  The same routine for every subject: read it → find the clues → use the rule → work it out → check the others → answer. */
export function showMeHow(G, id, make, { title = 'Show me how' } = {}) {
  const sk = SKILLS[id] || { name: '', explain: '' };
  let W = null; try { W = make(); } catch (e) {}
  if (!W) return Promise.resolve();
  W.type = W.type || 'choice';
  const ans = W.type === 'number' ? fmt(W, W.a) : W.type === 'choice' ? String(W.a) : null;
  const nums = (String(W.q).match(/\$?\d[\d,.]*%?/g) || []).slice(0, 6);
  const steps = [];
  steps.push(['📖', 'Read it', [h('p', { class: 'lead readable' }, W.q), visual(W.v)], `First, read the question. ${W.q}`]);
  if (W.type === 'choice') steps.push(['🔎', 'Look at the choices', [h('div', { class: 'smh-opts' }, ...W.o.map((o) => h('span', { class: 'smh-chip' }, String(o))))], 'Next, look at each choice before you pick one.']);
  else if (nums.length) steps.push(['🔎', 'Find the numbers', [h('div', { class: 'smh-opts' }, ...nums.map((n) => h('span', { class: 'smh-chip' }, n)))], `Next, find the numbers: ${nums.join(', ')}.`]);
  if (sk.explain) steps.push(['🧠', 'Use the rule', [h('p', { class: 'readable' }, skT(sk, 'explain'))], skT(sk, 'explain')]);
  const work = W.type === 'order' ? W.items.slice() : W.type === 'sort' ? W.items.map(([t, b]) => `${t} → ${b}`) : W.type === 'budget' ? W.cats.filter((c) => c.min).map((c) => `${c.name} needs $${c.min} first.`) : W.type === 'write' ? [W.model].filter(Boolean) : [];
  if (work.length) steps.push(['✍️', W.type === 'write' ? 'Here is one way to write it' : 'Work it out', [h('ol', { class: 'smh-steps readable' }, ...work.map((t) => h('li', {}, t)))], work.join('. ')]);
  const why = sentences(W.why);
  why.forEach((t, i) => steps.push(['✍️', why.length > 1 ? `Work it out · step ${i + 1}` : (work.length ? 'Why it works' : 'Work it out'), [h('p', { class: 'readable' }, t)], t]));
  if (W.type === 'choice') {
    const others = W.o.filter((o) => String(o) !== String(W.a)).slice(0, 3);
    if (others.length) steps.push(['🧐', 'Why not the others?', [h('ul', { class: 'smh-why readable' }, ...others.map((o) => h('li', {}, h('b', {}, `${o}: `), reasonFor(W, o, sk))))], others.map((o) => `${o}: ${reasonFor(W, o, sk)}`).join(' ')]);
  }
  if (ans) steps.push(['✅', 'The answer', [h('p', { class: 'smh-ans' }, ans)], `The answer is ${ans}.`]);
  return UI.sheet(title, (close) => {
    let i = 0; const list = h('div', { class: 'smh' }), nav = h('div', { class: 'row' });
    const hear = likes(G, 'hear') || (G.state.settings || {}).readAloud || heartOn(G);
    const show = () => {
      list.replaceChildren(...steps.slice(0, i + 1).map(([ic, name, els, said], k) => h('div', { class: 'smh-step' + (k === i ? ' now' : '') },
        h('div', { class: 'smh-h' }, h('span', { class: 'smh-ic' }, ic), h('b', {}, name), h('button', { 'data-voice': 1, class: 'say-btn', 'aria-label': 'Read this step', onclick: () => speak(said) }, '🔊')), ...els.filter(Boolean))));
      nav.replaceChildren(i < steps.length - 1 ? h('button', { class: 'primary', onclick: () => { i++; show(); } }, 'Next step ›') : h('button', { class: 'primary', onclick: () => close(true) }, 'Now you try one!'),
        i < steps.length - 1 ? h('button', { class: 'ghost sm', onclick: () => { i = steps.length - 1; show(); } }, 'Show all steps') : null);
      if (hear) speak((i === 0 ? 'Let us do one together. ' : i === steps.length - 1 ? '' : '') + steps[i][3] + (i === steps.length - 1 && heartOn(G) ? ' Now you try one!' : ''));
      const last = list.lastChild; if (last && last.scrollIntoView) setTimeout(() => last.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 30);
    };
    show();
    return h('div', { class: 'act' }, h('p', { class: 'tip' }, `🧑‍🏫 Let’s do one together: ${sk.name}. Tap “Next step” when you’re ready.`), list, nav);
  }, { icon: '🧑‍🏫' });
}
/** a fresh problem like Q (same skill), for “Show me how” */
export function sibling(gen, Q) {
  const id = Q.skill, pool = typeof gen === 'function' ? gen : GEN[id] && (() => GEN[id][Math.floor(Math.random() * GEN[id].length)]());
  if (!pool) return null;
  for (let k = 0; k < 10; k++) { let n; try { n = pool(); } catch (e) { continue; } if (n && (!n.skill || n.skill === id) && n.q !== Q.q) return { skill: id, ...n }; }
  return null;
}

/** Run one activity. Resolves { ok: correct on the first try }. */
/** a skill at (or below) the player's own level in the same subject: the skill's own building blocks first, then the nearest easier skill */
export function skillAtLevel(G, id) {
  const sk = SKILLS[id]; if (!sk) return id;
  const lv = G.edu.band(sk.subj); if ((sk.band || 1) <= lv) return id;
  const seen = new Set(), queue = [...(sk.prereq || [])];
  while (queue.length) { const p = queue.shift(); if (seen.has(p) || !SKILLS[p]) continue; seen.add(p); if (SKILLS[p].band <= lv && SKILLS[p].subj === sk.subj && GEN[p]) return p; queue.push(...(SKILLS[p].prereq || [])); }
  const near = Object.values(SKILLS).filter((k) => k.subj === sk.subj && k.band <= lv && GEN[k.id]).sort((a, b) => b.band - a.band || G.edu.state(a.id) - G.edu.state(b.id));
  return near.length ? near[Math.floor(Math.random() * Math.min(3, near.length))].id : id;
}
export function runActivity(G, gen, ctx = 'world', title = 'Task', icon = '🧩', opts = {}) {
  const GENTLE = !!opts.gentle;
  let Q;
  try {
    Q = typeof gen === 'function' ? gen() : gen;
    // NPC side quests ask at the player's own level: a question from a skill above it is swapped for an easier one in the same subject
    if (GENTLE && gen && gen.fromBank && Q && Q.skill && GEN[Q.skill]) { const easier = skillAtLevel(G, Q.skill); if (easier !== Q.skill) { const gs = GEN[easier]; gen = () => gs[Math.floor(Math.random() * gs.length)](); Q = gen(); } }
    // practise the idea, not one memorised answer: avoid the last few questions this skill asked
    if (typeof gen === 'function' && Q && Q.skill) {
      const key = (q) => JSON.stringify([q.q, q.a, q.word, q.items]);
      const seen = RECENT[Q.skill] || (RECENT[Q.skill] = []);
      for (let tries = 0; tries < 8 && seen.includes(key(Q)); tries++) { const n = gen(); if (n && n.skill === Q.skill) Q = n; }
      // grow with the learner: easier versions while a skill is new, harder ones (more reading, bigger numbers,
      // more steps) as they get better. Draw a few fresh candidates and pick the one that fits.
      const st = G.edu.state(Q.skill); let pool = [Q];
      for (let k = 0; k < 6; k++) { const n = gen(); if (n && n.skill === Q.skill && !seen.includes(key(n)) && !pool.some((p) => key(p) === key(n))) pool.push(n); }
      // items written for a specific band (reading passages…) only go to learners within one band of it
      const lb = G.edu.band((SKILLS[Q.skill] || {}).subj || 'reading'), fits = pool.filter((p) => !p.band || Math.abs(p.band - lb) <= 1);
      if (fits.length) pool = fits; else for (let k = 0; k < 10 && pool.every((p) => p.band && Math.abs(p.band - lb) > 1); k++) { const n = gen(); if (n && n.skill === Q.skill && (!n.band || Math.abs(n.band - lb) <= 1)) pool = [n]; }
      if (GENTLE) { for (let k = 0; k < 8; k++) { const n = gen(); if (n && n.skill === Q.skill && !pool.some((p) => key(p) === key(n))) pool.push(n); } const easy = pool.filter((p) => !p.dok || p.dok <= 1); const ok2 = pool.filter((p) => !p.dok || p.dok <= 2); pool = easy.length ? easy : ok2.length ? ok2 : pool; }   // side quests: the simplest kind of question (recall, one step)
      if (pool.length > 1) {
        pool.sort((a, b) => difficulty(a) - difficulty(b));
        const at = GENTLE ? 0 : ctx === 'check' ? 0.5 : st <= 1 ? 0 : st === 2 ? 0.5 : 1;   // new → easiest, practising → middle, proficient+ → hardest; checks always middle
        Q = pool[Math.round(at * (pool.length - 1))];
      }
      seen.push(key(Q)); if (seen.length > 6) seen.shift();
    }
  } catch (e) { console.warn('activity', e); return Promise.resolve({ ok: true }); }
  Q.type = Q.type || 'choice';
  if (GENTLE && Q.type === 'number' && typeof Q.a === 'number' && G.edu.band((SKILLS[Q.skill] || {}).subj || 'math') <= 3) {   // young players: pick the number instead of typing it
    const a0 = Q.a, step = Math.max(1, Math.round(Math.abs(a0) * 0.2)), f = (v) => (Q.prefix === '$' ? '$' + (Q.decimals ? v.toFixed(2) : v) : String(v) + (Q.suffix ? ' ' + Q.suffix : ''));
    const wrong = [...new Set([a0 + step, a0 - step, a0 + 2 * step].filter((v) => v >= 0 && v !== a0))].slice(0, 2);
    Q = { ...Q, type: 'choice', a: f(a0), o: [f(a0), ...wrong.map(f)], why: Q.why };
  }
  if (GENTLE && Q.type === 'choice' && Array.isArray(Q.o) && Q.o.length > 3) { const wrong = Q.o.filter((o) => o !== Q.a); Q = { ...Q, o: [Q.a, ...wrong.slice(0, 2)] }; }   // side quests: three choices, not four
  window.__lastQ = Q;
  const id = Q.skill, sk = SKILLS[id] || { name: '', subj: 'thinking' };
  if (!Q.why && sk.explain) Q.why = sk.explain;   // every item ends with a worked explanation
  G.edu.discover(id);
  if (ctx !== 'check') G.state.stats.lessons = (G.state.stats.lessons || 0) + 1;
  const settings = G.state.settings || {};
  let tries = 0, usedExample = false, stuck = () => {}; const CHECK = ctx === 'check';
  dressUp(); const before = G.edu.state(id), path = questPath(title, opts.quest); let usedTool = false;   // looks only (see learnplay.js)
  return UI.sheet(title, (close) => {
    const note = h('div', { class: 'lp-slot' }), retry = h('p', { class: 'lp-retry readable', role: 'status', hidden: true });
    const hp = helpFor(G, id);
    const why = h('div', { class: 'whybox', hidden: true });
    const done = h('button', { class: 'primary', hidden: true }, 'Continue');
    const finish = (ok, nearly = false) => { retry.hidden = true; const N = answerNote({ ok, nearly, tries, helped: hp.hinted() || usedExample, tool: usedTool, check: CHECK, before, after: G.edu.state(id), name: sk.name }); note.replaceChildren(N.el); path.mark(N.result);
      if (body && Q.type === 'choice') { const r = [...body.querySelectorAll('.opt')].find((b) => b.textContent === String(Q.a)); if (r) { if (ok) burst(r); else r.classList.add('lp-reveal'); } } else if (ok) requestAnimationFrame(() => burst(N.el));
      if (body) body.querySelectorAll('button').forEach((b) => { if (!b.classList.contains('right')) b.disabled = true; }); why.hidden = false; why.replaceChildren(h('b', {}, ok ? '✓ ' : '💡 '), ...wordful(G, Q.why || (ok ? 'Nice work.' : ''), sk.band || 1, hp.card)); done.hidden = false; done.onclick = () => close({ ok: tries === 1 && ok }); if (heartOn(G) && !CHECK) heartAnswer(G, ok, { tries, why: Q.why && (settings.readAloud || (sk.band || 1) <= 2 || !ok) ? Q.why : '' }); else if (settings.readAloud && Q.why) speak(Q.why); };
    const attempt = (ok, err) => {
      tries++;
      if (CHECK) { G.sfx(ok ? 'good' : 'bad'); finish(ok); return ok; }   // pre/post check: one try, no help, not counted as practice
      G.edu.record(id, ok, { ctx, hinted: hp.hinted() || tries > 1 || usedExample, err });
      if (ok) { G.sfx('good'); finish(true); return true; }
      retry.hidden = false; retry.textContent = retryNote(tries);
      G.sfx('bad'); G.state.stats.mistakes = (G.state.stats.mistakes || 0) + 1; hp.show(); stuck();
      const pre = G.edu.struggling(id);
      if (pre) {   // step back to the skill this one builds on, right now, with one tap
        const g = GEN[pre];
        hint2.replaceChildren(`This builds on “${SKILLS[pre].name}”. `, g ? h('button', { class: 'ghost sm stepback', onclick: async (e) => { e.currentTarget.disabled = true; for (let i = 0; i < 2; i++) await runActivity(G, () => ({ skill: pre, ...g[Math.floor(Math.random() * g.length)]() }), ctx, SKILLS[pre].name, '🪜'); } }, `🪜 Practise “${SKILLS[pre].name}” first`) : 'You can practise it in 📚 Learn.');
        hint2.hidden = false;
      }
      if (tries >= (GENTLE ? 2 : 3) && Q.why) finish(false);   // after a few tries, show the worked solution and move on; mistakes teach
      return false;
    };
    const hint2 = h('p', { class: 'tip', hidden: true }), wwBox = h('p', { class: 'tip readable wwbox', hidden: true });
    const coach = coachName(G);
    const explainWrong = (text) => { wwBox.hidden = false; wwBox.replaceChildren(h('b', { class: 'ww-who' }, coach ? `🗨️ ${coach}: ` : '💡 '), h('span', { class: 'ww-say' }, text)); if (heartOn(G)) heartAnswer(G, false, { reason: text }); else if (settings.readAloud) speak(text); };
    // the person who asked: what they just said stays on screen above their question (so the question makes sense without remembering the conversation)
    const said = UI.lastSay && Date.now() - UI.lastSay.t < 90000 && !['school', 'check', 'assignment', 'practice', 'library'].includes(ctx) ? UI.lastSay : null;
    const saidBox = said ? h('div', { class: 'npc-said' }, h('b', {}, '💬 ' + said.speaker), h('p', { class: 'readable' }, said.text)) : null;
    const head = [saidBox, h('div', { class: 'lc-subj' }, `${SUBJECTS[sk.subj] ? SUBJECTS[sk.subj].icon + ' ' + SUBJECTS[sk.subj].name : ''} · ${sk.name || ''}`),
      visual(Q.v), Q.cursive ? h('div', { class: 'cursive-note' }, ...Q.cursive.map((l) => h('div', {}, l))) : null,
      h('div', { class: 'qrow' }, h('p', { class: 'lead', 'data-en': '1' }, ...wordful(G, Q.q, sk.band || 1, hp.card)), h('button', { 'data-voice': 1, class: 'ghost sm say', 'aria-label': 'Read aloud', onclick: () => speak(Q.decode ? Q.q.replace(/[:“].*$/, '') + (Q.say ? '. ' + Q.say : '') : (Q.say ? Q.say + '. ' : '') + Q.q + (Q.o ? '. ' + Q.o.join('. ') : '')) }, '🔊'))];
    let body, speakRow = null;
    if (Q.type === 'choice') {
      const optsShown = shuffle([...new Set(Q.o)]);
      const sayBtn = h('button', { class: 'ghost sm mic', 'aria-label': 'Say your answer', onclick: async () => {
        const said = await Voice.ask({ prompt: Q.decode ? 'Read the word out loud' : 'Say your answer' }); if (!said || !done.hidden) return;
        const btns = [...body.querySelectorAll('.opt')], i = matchOption(btns.map((b) => b.textContent), said);
        if (i == null || btns[i].disabled) { UI.toast(`I heard “${said}”. Which one did you mean? Say it again or tap it.`, 'info', 3600); return; }
        btns[i].click();
      } }, '🎤 Say it');
      speakRow = sayBtn;
      body = h('div', { class: 'opts' + (Q.decode ? ' decode' : '') }, optsShown.map((o) => h('button', { class: 'opt', 'data-noread': Q.decode ? '1' : null, onclick: (e) => { if (!done.hidden) return; const ok = o === Q.a; if (!attempt(ok, ok ? null : 'chose:' + String(o).slice(0, 24))) { e.currentTarget.classList.add('wrong'); e.currentTarget.disabled = true; if (!CHECK) explainWrong(reasonFor(Q, o, sk)); } else e.currentTarget.classList.add('right'); } }, o)));
    } else if (Q.type === 'number') {
      let val = '';
      const disp = h('div', { class: 'keypad-disp' }, fmt(Q, 0));
      const show = () => { disp.textContent = Q.prefix === '$' && Q.decimals ? '$' + (val ? (parseInt(val, 10) / 100).toFixed(2) : '0.00') : `${Q.prefix || ''}${val || '0'}${Q.suffix ? ' ' + Q.suffix : ''}`; };
      const value = () => (Q.decimals ? parseInt(val || '0', 10) / 100 : parseFloat(val || '0'));
      const key = (k) => h('button', { class: 'key', onclick: () => { if (k === '⌫') val = val.slice(0, -1); else if (k === '.' ) { if (!val.includes('.') && !Q.decimals) val += val ? '.' : '0.'; } else if (val.length < 9) val += k; show(); } }, k);
      speakRow = h('button', { class: 'ghost sm mic', 'aria-label': 'Say your answer', onclick: async () => {
        const said = await Voice.ask({ prompt: 'Say the number' }); if (!said || !done.hidden) return;
        const n = parseSpokenNumber(said); if (n == null) { UI.toast(`I heard “${said}”, but no number. Try “twenty five”.`, 'info', 3600); return; }
        val = Q.decimals ? String(Math.round(n * 100)) : String(n); show(); body.querySelector('.key.ok').click();
      } }, '🎤 Say it');
      body = h('div', {}, disp, h('div', { class: 'keypad' }, (Q.decimals || Number.isInteger(+Q.a) ? ['1', '2', '3', '4', '5', '6', '7', '8', '9', '⌫', '0'] : ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', '⌫']).map(key),   // the “.” only when the answer has one: four rows, so ✓ stays on screen
        h('button', { class: 'key ok', onclick: () => { if (!done.hidden) return; const v = value(); const ok = Math.abs(v - Q.a) < 0.005; if (!attempt(ok, ok ? null : (v === 0 ? 'blank' : Math.abs(v - Q.a) / Math.max(1, Math.abs(Q.a)) < 0.15 ? 'close' : 'far'))) { if (!CHECK && val) explainWrong(reasonFor({ ...Q, a: Q.a }, fmt(Q, v), sk)); val = ''; show(); } } }, '✓')));
    } else if (Q.type === 'order') {
      // simpler for side quests and younger learners: three steps (first, middle, last), and each tap is checked right away:
      // a step that isn't next just wiggles and stays, so the order is built one right step at a time
      const lvl = G.edu.band(sk.subj || 'reading'), guided = GENTLE || lvl <= 3;
      let items = Q.items;
      if ((GENTLE || lvl <= 2) && items.length > 3) { items = [items[0], items[Math.floor((items.length - 1) / 2)], items[items.length - 1]]; Q.items = items; }
      const pool = shuffle(items.map((t, i) => ({ t, i }))), chosen = []; let misses = 0;
      const list = h('ol', { class: 'orderlist' }), bank = h('div', { class: 'opts' });
      const render = () => {
        list.replaceChildren(...chosen.map((c) => h('li', {}, c.t)));
        bank.replaceChildren(...pool.filter((p) => !chosen.includes(p)).map((p) => h('button', { class: 'opt', onclick: (e) => {
          if (guided && p.i !== chosen.length) { misses++; const b = e.currentTarget; b.classList.remove('nope'); void b.offsetWidth; b.classList.add('nope'); G.sfx('click'); if (misses >= 2) { const nxt = [...bank.children].find((x) => x.textContent === items[chosen.length]); if (nxt) nxt.classList.add('next-hint'); } return; }
          chosen.push(p); render();
          if (chosen.length === items.length) { const ok = chosen.every((c, k) => c.i === k); if (guided) { if (misses) usedExample = true; attempt(true, null); return; } if (!attempt(ok, ok ? null : 'order')) { chosen.length = 0; setTimeout(render, 500); } }
        } }, p.t)));
      };
      render();
      body = h('div', { class: 'orderbox' }, h('p', { class: 'tip' }, guided ? 'Tap the first step. Then the next one.' : 'Tap the steps in order.'), list, bank, guided ? null : h('div', { class: 'row order-reset' }, h('button', { class: 'ghost sm', onclick: () => { chosen.length = 0; render(); } }, 'Start over')));
    } else if (Q.type === 'sort') {
      let sel = null; const placed = new Map();
      const items = shuffle(Q.items);
      const wrap = h('div', {});
      const render = () => {
        wrap.replaceChildren(
          h('div', { class: 'sort-items' }, items.filter((it) => !placed.has(it)).map((it) => h('button', { class: 'opt' + (sel === it ? ' sel' : ''), onclick: () => { sel = it; render(); } }, it[0]))),
          h('div', { class: 'sort-bins' }, Q.bins.map((b) => h('button', { class: 'bin', onclick: () => { if (!sel) return; placed.set(sel, b); sel = null; render(); if (placed.size === items.length) { const ok = [...placed].every(([it, bb]) => it[1] === bb); if (!attempt(ok, ok ? null : 'sort')) { for (const [it, bb] of [...placed]) if (it[1] !== bb) placed.delete(it); setTimeout(render, 400); } } } },
            h('b', {}, b), ...[...placed].filter(([, bb]) => bb === b).map(([it]) => h('small', { class: it[1] === b ? '' : 'bad' }, it[0]))))));
      };
      render(); body = h('div', {}, h('p', { class: 'tip' }, 'Tap an item, then tap where it belongs.'), wrap);
    } else if (Q.type === 'write') {
      const ta = h('textarea', { class: 'writebox', rows: 4, placeholder: 'Write here…', maxlength: 600 });
      const fb = h('ul', { class: 'rubric' }); let revised = false;
      body = h('div', {}, ta, fb, h('div', { class: 'row' }, h('button', { class: 'ghost sm', onclick: () => { ta.value = Q.model; usedExample = true; } }, 'See an example'),
        h('button', { class: 'primary sm', onclick: () => {
          if (!done.hidden) return;
          const t = ta.value.trim(), words = t.split(/\s+/).filter(Boolean).length;
          const checks = [['Long enough (' + Q.minWords + '+ words)', words >= Q.minWords], ['Starts with a big letter', /^[A-Z“"]/.test(t)], ['Ends with punctuation', /[.!?]["”]?$/.test(t)],
            ...Q.rubric.map(([label, test]) => [label, typeof test === 'function' ? test(t) : test.test(t)])];
          const starters = Object.fromEntries((Q.rubric || []).filter((r) => r[2]).map((r) => [r[0], r[2]]));
          fb.replaceChildren(...checks.map(([l, ok]) => h('li', { class: ok ? 'ok' : 'todo' }, (ok ? '✓ ' : '○ ') + l, !ok && starters[l] ? h('small', { class: 'starter' }, ` Try: “${starters[l]}”`) : null)));
          const passed = checks.filter((c) => c[1]).length, ok = passed === checks.length;
          if (!ok && !revised) { revised = true; UI.toast('Good start! Add what’s missing (○), then check again.', 'info', 3200); return; }   // one revision round before it counts
          if (ok || passed >= checks.length - 1) { tries++; G.edu.record(id, ok, { ctx, hinted: hp.hinted() || ta.value === Q.model }); G.sfx('good'); finish(true, !ok); why.firstChild.textContent = ok ? '✓ ' : '✓ Almost there. '; why.lastChild && why.append(h('div', { class: 'tip' }, 'Example: ' + Q.model)); }
          else { tries++; G.edu.record(id, false, { ctx, err: 'rubric' }); G.sfx('bad'); hp.show(); }
        } }, 'Check my writing')));
      Q.why = Q.why || 'Good writing says what you mean. Use whole sentences. Add the facts the reader needs.';
    } else if (Q.type === 'budget') {
      const vals = Q.cats.map((c) => c.min);
      const left = h('b', {}), rows = h('div', { class: 'budgetrows' });
      const render = () => {
        const rem = Q.total - vals.reduce((a, v) => a + v, 0); left.textContent = `Left to plan: $${rem}`; left.className = rem === 0 ? 'pos' : rem < 0 ? 'neg' : '';
        rows.replaceChildren(...Q.cats.map((c, i) => h('div', { class: 'brow' }, h('span', {}, c.name + (c.min ? ` (needs $${c.min})` : '')),
          h('button', { class: 'key sm', onclick: () => { vals[i] = Math.max(0, vals[i] - 10); render(); } }, '−'), h('b', {}, '$' + vals[i]), h('button', { class: 'key sm', onclick: () => { vals[i] += 10; render(); } }, '+'))));
      };
      render();
      body = h('div', {}, rows, left, h('button', { class: 'primary sm', onclick: () => { if (!done.hidden) return; const rem = Q.total - vals.reduce((a, v) => a + v, 0); const needsOk = Q.cats.every((c, i) => vals[i] >= c.min); const ok = rem === 0 && needsOk; if (!attempt(ok, ok ? null : rem !== 0 ? 'unbalanced' : 'needs')) UI.toast(rem !== 0 ? `Every dollar needs a job: $${rem} ${rem > 0 ? 'still unplanned' : 'too much planned'}.` : 'Cover every need first.', 'info'); } }, 'Check my plan'));
    } else if (Q.type === 'trace') {
      const pad = h('div', {});
      const mount = () => import('./activities.js').then((A) => pad.replaceChildren(A.cursivePad(G, Q.word, id, '', () => { tries = 1; finish(true); }, { style: Q.style })));
      mount();
      const typeAlt = h('button', { class: 'ghost sm', onclick: () => {   // accessible alternative: handwriting is never a barrier
        const inp = h('input', { class: 'writebox', placeholder: `Type “${Q.word}”` });
        pad.replaceChildren(h('p', { class: 'lead' }, 'Type the word instead. (Tracing practice can come later.)'), inp, h('button', { class: 'primary sm', onclick: () => { if (inp.value.trim().toLowerCase() === Q.word.toLowerCase()) { tries = 1; G.edu.record(id, true, { ctx, hinted: true }); finish(true); } else UI.toast(`Type exactly: ${Q.word}`, 'info'); } }, 'Done'));
      } }, '⌨️ Type instead');
      body = h('div', {}, pad, typeAlt);
      Q.why = Q.why || 'Cursive letters join with smooth upward swings. Neat comes before fast.';
    }
    if (settings.readAloud || likes(G, 'hear') || Voice.enabled() && Q.say) setTimeout(() => speak(Q.decode ? Q.q.replace(/[:“].*$/, '') + (Q.say ? '. ' + Q.say : '') : (Q.say ? Q.say + '. ' : '') + Q.q), 250);   // decoding items: only the instruction is read, never the word to decode
    const howBtn = h('button', { class: 'ghost sm how', onclick: async () => { howBtn.className = 'ghost sm how'; const shown = await showMeHow(G, id, () => sibling(gen, Q)); if (shown !== undefined) usedExample = true; } }, '🧑‍🏫 Show me how');
    if (!sibling(gen, Q)) howBtn.hidden = true;
    stuck = () => {
      if (likes(G, 'other') && sk.alt && tries === 1) { hp.box.hidden = false; hp.box.lastChild.replaceChildren(h('b', {}, '🔄 Another way: '), ...wordful(G, sk.alt, sk.band || 1, hp.card)); }
      if (howBtn.hidden) return; howBtn.className = 'ghost sm how pulse'; if (likes(G, 'steps') && tries === 1) howBtn.click();
    };
    // math you can move: number line, blocks, fraction bars, coins (thinking tools, not hints; allowed in checks too)
    const mathy = ['math', 'finance'].includes(sk.subj) && ['choice', 'number'].includes(Q.type) && /\d/.test(Q.q + ' ' + (Q.o || []).join(' ') + ' ' + JSON.stringify(Q.v || '')) && !Q.decode;
    const toolBox = h('div', { class: 'toolbox', hidden: true });
    const toolBtn = mathy ? h('button', { class: 'ghost sm tool', onclick: () => { if (!toolBox.firstChild) { const M = manipulatives(Q, { ...sk, id }); M.querySelector('.manip-stage').addEventListener('click', () => { usedTool = true; }); toolBox.append(M); } toolBox.hidden = !toolBox.hidden; toolBtn.textContent = toolBox.hidden ? '🧮 Use a tool' : '🧮 Hide the tool'; } }, '🧮 Use a tool') : null;
    if (mathy && likes(G, 'see') && (sk.band || 1) <= 3) setTimeout(() => toolBtn.click(), 0);   // picture learners start with the tool open
    // 🌎 the question in Spanish (Spanish players and English learners); English stays on screen to learn from
    const esBox = h('div', { class: 'esbox', hidden: true });
    const esBtn = lang() === 'es' && !Q.decode ? h('button', { class: 'ghost sm', onclick: async () => {
      if (!esBox.hidden) { esBox.hidden = true; return; }
      esBox.hidden = false; esBox.replaceChildren(h('small', {}, '🌎 …'));
      const T = await translateQuestion(Q, sampler);
      esBox.replaceChildren(...(T ? [h('p', { class: 'readable es-q' }, '🌎 ', T.q), T.o && T.o.length ? h('ul', { class: 'es-o' }, ...T.o.map((o) => h('li', {}, o))) : null, h('button', { 'data-voice': 1, class: 'say-btn', onclick: () => speak(T.q + ' ' + (T.o || []).join('. ')) }, '🔊')]
        : [h('p', { class: 'readable' }, '🌎 ', skT(sk, 'objective')), h('p', { class: 'readable' }, skT(sk, 'explain'))]));
    } }, '🌎 En español') : null;
    hp.btn.addEventListener('click', () => { if (heartOn(G)) heartSays(G, 'hint', hp.box.textContent.replace(/^💡\s*/, '')); });
    const askBtn = h('button', { class: 'ghost sm ask', onclick: () => askHeart(G, { q: Q.q, skill: id }) }, '✨ Ask Heart');
    if (CHECK) { hp.box.hidden = true; hp.btn.hidden = true; howBtn.hidden = true; askBtn.hidden = true; }
    return h('div', { class: 'act activity' + (sk.band === 1 ? ' lv1' : '') + (CHECK ? ' check' : '') }, CHECK ? h('p', { class: 'tip' }, '📋 Check: one try, no hints. Just do your best.') : null, path.el, ...head.filter(Boolean), hp.card, hp.box, body, retry, wwBox, hint2, note, why, done, h('div', { class: 'row' }, speakRow, toolBtn, esBtn, hp.btn, howBtn, askBtn), esBox, toolBox);
  }, { icon, noClose: true });
}

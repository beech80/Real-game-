// REAL — daily learning streak: answer 5 questions on a real-world day to keep your streak and earn a bonus that
// grows each day in a row (up to $50). Missing a day starts the streak again; nothing is ever taken away.
import { UI } from './ui.js';
import { tr } from './i18n.js';

export const STREAK_GOAL = 5;
const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const yesterday = () => { const d = new Date(); d.setDate(d.getDate() - 1); return dayKey(d); };
export const streakBonus = (n) => Math.min(50, 5 + (n - 1) * 5);

/** the learning streak's own place in the save. (1.18 kept it in s.streak, which belongs to the daily goals' calendar in
 *  rewards.js, and that stopped the daily goals reward: old saves are split into the two here, and nothing is lost.) */
export function ownStreak(s) {
  if (!s.qstreak) {
    const o = s.streak;
    s.qstreak = o && o.last ? { n: o.n || 0, best: o.best || 0, last: o.last, count: o.count || 0, paid: !!o.paid } : { n: 0, best: 0 };
    if (o) { for (const k of ['n', 'last', 'count', 'paid']) delete o[k]; if (!Array.isArray(o.days)) o.days = []; }
  }
  return s.qstreak;
}

/** the streak as it stands today (a broken streak shows as 0 until the first answer of the day) */
export function streakInfo(s) {
  const st = ownStreak(s), today = dayKey();
  const alive = st.last === today || st.last === yesterday();
  return { n: alive ? st.n || 0 : 0, best: st.best || 0, today: st.last === today ? st.count || 0 : 0, paid: st.last === today && !!st.paid, startedToday: st.last === today };
}

/** called for every answered question */
export function streakAnswer(G) {
  const s = G.state, today = dayKey();
  const st = ownStreak(s);
  if (st.last !== today) { st.n = st.last === yesterday() ? (st.n || 0) + 1 : 1; st.last = today; st.count = 0; st.paid = false; }
  st.count = (st.count || 0) + 1;
  if (!st.paid && st.count >= STREAK_GOAL) {
    st.paid = true; st.best = Math.max(st.best || 0, st.n);
    const bonus = streakBonus(st.n);
    G.earn(bonus, `Learning streak · day ${st.n}`);
    G.sfx('streak');
    UI.toast(`🔥 ${st.n} ${tr(st.n === 1 ? 'day streak' : 'days in a row')}! +$${bonus} ${tr('learning bonus')}`, 'gold', 4200);
    if ([3, 7, 14, 30, 100].includes(st.n)) G.message('City School', `🔥 ${st.n} ${tr('days of learning in a row. Keep it going tomorrow for an even bigger bonus!')}`);
  }
}

/** a friendly reminder when the game opens */
export function streakHello(s) {
  const i = streakInfo(s);
  if (i.paid) return;
  const next = streakBonus(i.startedToday ? i.n : i.n + 1);
  if (i.n > 0) UI.toast(`🔥 ${tr('Streak')}: ${i.n} · ${tr('Answer')} ${STREAK_GOAL - i.today} ${tr('more questions today to keep it')} (+$${next})`, 'info', 4500);
  else UI.toast(`🔥 ${tr('Answer')} ${STREAK_GOAL} ${tr('questions today to start a learning streak')} (+$5)`, 'info', 4500);
}

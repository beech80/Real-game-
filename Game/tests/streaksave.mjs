// The learning streak and the daily goals' calendar must keep separate places in the save, and saves from 1.18 must be
// split without losing either one.
import fs from 'fs';
const src = fs.readFileSync(new URL('../src/streak.js', import.meta.url), 'utf8');
const body = src.slice(src.indexOf('export function ownStreak')).replace(/^export /, ''), end = body.indexOf('\n}\n') + 2;
const ownStreak = new Function(body.slice(0, end) + '; return ownStreak;')();
const bad = [], same = (a, b, m) => { if (JSON.stringify(a) !== JSON.stringify(b)) bad.push(`${m}: ${JSON.stringify(a)}`); };
const old = { streak: { n: 4, best: 6, last: '2026-12-01', count: 5, paid: true } };
same(ownStreak(old), { n: 4, best: 6, last: '2026-12-01', count: 5, paid: true }, '1.18 streak kept'); same(old.streak, { best: 6, days: [] }, 'calendar repaired');
const mixed = { streak: { days: ['a', 'b'], best: 2, n: 1, last: 'b', count: 2, paid: false } }; ownStreak(mixed); same(mixed.streak, { days: ['a', 'b'], best: 2 }, 'calendar days kept');
const cal = { streak: { days: ['a'], best: 1 } }; same(ownStreak(cal), { n: 0, best: 0 }, 'older save starts fresh'); same(cal.streak.days, ['a'], 'older calendar kept');
const none = {}; ownStreak(none).n = 3; same(ownStreak(none).n, 3, 'stays the same object');
if (bad.length) { console.log('STREAK SAVE FAILED\n' + bad.join('\n')); process.exit(1); } console.log('STREAK SAVE PASSED');

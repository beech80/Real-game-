// the slow-phone logic by itself: node --test proto/kit/tests/pace.test.mjs
import test from 'node:test'; import assert from 'node:assert/strict';
const box = {}; globalThis.localStorage = { getItem: (k) => box[k] ?? null, setItem: (k, v) => { box[k] = v; } }; globalThis.document = { title: 'test' }; const { pacer } = await import('../src/phone.js');
const play = (cost, sec = 60, keep = false) => { if (!keep) for (const k in box) delete box[k]; const P = pacer({}, () => {}); P.auto(); const seen = [P.level]; let t = 0, seed = 7; const R = () => (seed = seed * 16807 % 2147483647) / 2147483647; while (t < sec * 1000) { const ms = cost(P.level, R); if (P.step(ms)) seen.push(P.level); t += ms; } return { P, seen, end: P.level }; };
test('a fast phone keeps its picture', () => assert.equal(play(() => 16.7).end, 1)); test('and at 120 frames too', () => assert.equal(play(() => 8.3).end, 1));
test('single hiccups change nothing', () => assert.equal(play((l, R) => R() < .008 ? 180 : 16.7).end, 1));
test('a middling phone gives up a little', () => { const r = play((l) => 30 - 5 * (l - 1)); assert.ok(r.end >= 2 && r.end <= 3, r.seen.join()); });
test('a slow phone gets to the lightest it needs', () => { const r = play((l) => 70 - 9 * l); assert.ok(r.end >= 5, r.seen.join()); });
test('Low Power Mode: 30 frames whatever we draw, so the picture comes back', () => { const r = play(() => 33.4); assert.equal(r.end, 1, r.seen.join()); assert.ok(r.seen.length <= 6); });
test('a phone held at 30 by a heavy picture reaches 60 with a lighter one', () => { const r = play((l) => l < 3 ? 33.4 : 16.7); assert.equal(r.end, 3, r.seen.join()); });
test('it remembers, and tries one better another day', () => { play((l) => 70 - 9 * l); const a = pacer({}, () => {}).best, k = Object.keys(box)[0], o = JSON.parse(box[k]); assert.ok(a >= 5); o.t -= 2 * 864e5; box[k] = JSON.stringify(o); assert.equal(pacer({}, () => {}).best, a - 1); });

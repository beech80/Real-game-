// Unit tests for the honest-echo maths: delay = 2d/c, ray grouping, voice cap. Run: node --test tests/echo.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { delayFor, castRay, buildRays, castAll, groupHits, selectEchoes, computeEchoes, archHeight, vaultParams } from '../src/echo.js';

const cfg = JSON.parse(readFileSync(new URL('../data/p1.json', import.meta.url), 'utf8'));
const room = cfg.room, C = cfg.speedOfSound, O = cfg.origin;

test('delay = 2 * distance / c, exactly', () => {
  assert.equal(delayFor(37, 74), 1);
  assert.ok(Math.abs(delayFor(6, C) - 0.16216) < 1e-4);
  assert.ok(Math.abs(delayFor(34, C) - 0.91892) < 1e-4);
  assert.ok(Math.abs(delayFor(5, C) - 0.1351) < 1e-3);      // art-direction example: column 5 m -> 0.14 s
  assert.ok(Math.abs(delayFor(30, C) - 0.8108) < 1e-3);     // vault 30 m -> 0.81 s
  assert.equal(C, 1480 / 20);                                // 1:20 scale of real water
});

test('known wall distances from the pulse origin', () => {
  assert.equal(castRay(room, O, [-1, 0, 0]).t, 6);           // near end wall
  assert.equal(castRay(room, O, [0, 0, 1]).t, 6);            // near side wall
  assert.equal(castRay(room, O, [1, 0, 0]).t, 34);           // far end wall
  assert.equal(castRay(room, O, [0, -1, 0]).t, O[1]);        // floor
  assert.equal(castRay(room, O, [-1, 0, 0]).material, 'stone');
});

test('materials: glass window, bronze bell, stone otherwise', () => {
  const toGlass = [room.length - O[0], room.glass.center[0] - O[1], room.glass.center[1] - O[2]];
  const l = Math.hypot(...toGlass), h = castRay(room, O, toGlass.map((x) => x / l));
  assert.equal(h.material, 'glass');
  const toBell = room.bell.center.map((x, i) => x - O[i]), lb = Math.hypot(...toBell), hb = castRay(room, O, toBell.map((x) => x / lb));
  assert.equal(hb.material, 'bronze');
  assert.ok(Math.abs(hb.t - (lb - room.bell.radius)) < 1e-9);
});

test('vault is a pointed arch reaching 20 m', () => {
  assert.ok(Math.abs(archHeight(room, 0) - room.apex) < 1e-9);
  assert.ok(Math.abs(archHeight(room, 8) - room.wallHeight) < 1e-9);
  assert.ok(vaultParams(room).k > 0);
});

test('grouping: same material + same 2 m bin + same side merge; others stay apart', () => {
  const hits = [
    { d: 6.0, material: 'stone', dir: [-1, 0, 0], w: 1, surface: 'a' },
    { d: 7.5, material: 'stone', dir: [-0.98, 0.1, 0], w: 1, surface: 'a' },     // same bin 3, same side -> merges
    { d: 6.1, material: 'stone', dir: [0, 0, 1], w: 1, surface: 'b' },           // other side -> separate
    { d: 6.2, material: 'glass', dir: [-1, 0, 0], w: 1, surface: 'c' },          // other material -> separate
    { d: 8.1, material: 'stone', dir: [-1, 0, 0], w: 1, surface: 'a' },          // next bin -> separate
  ];
  const g = groupHits(hits, 2);
  assert.equal(g.length, 4);
  const merged = g.find((x) => x.material === 'stone' && x.bin === 3 && x.sector === '-x');
  assert.equal(merged.count, 2);
  assert.equal(merged.d, 6.0, 'a group delay uses its nearest measured hit');
});

test('at most 8 voices; nearest first by delay; one of each material kept', () => {
  const r = computeEchoes(room, O, { c: C, count: cfg.rays.count, binSize: 2, maxVoices: 8, probeWeight: 3 });
  assert.ok(r.echoes.length > 0 && r.echoes.length <= 8);
  for (let i = 1; i < r.echoes.length; i++) assert.ok(r.echoes[i].delay >= r.echoes[i - 1].delay);
  for (const e of r.echoes) assert.ok(Math.abs(e.delay - (2 * e.distance) / C) < 1e-12);
  assert.ok(r.echoes.some((e) => e.material === 'glass') && r.echoes.some((e) => e.material === 'bronze') && r.echoes.some((e) => e.material === 'stone'));
  assert.ok(r.echoes.some((e) => e.distance === 6 && Math.abs(e.delay - 0.16216) < 1e-4), 'near wall echo at 6 m');
  const all = computeEchoes(room, O, { c: C, count: cfg.rays.count, binSize: 2, maxVoices: 1000, probeWeight: 3 });
  assert.ok(all.echoes.some((e) => e.distance === 34 && Math.abs(e.delay - 0.91892) < 1e-4), 'far wall echo at 34 m present uncapped');
});

test('every ray hits something inside the closed room', () => {
  const rays = buildRays(room, O, 96, 3), hits = castAll(room, O, rays);
  assert.equal(hits.length, rays.length);
  for (const h of hits) assert.ok(h.d > 0 && h.d < 60);
});

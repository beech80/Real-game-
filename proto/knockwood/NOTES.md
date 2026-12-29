# KNOCKWOOD, notes for the next hands
1. Playable from the title to three endings (A kind ring, B let it hang, C ring after unkind choices): days 1-11, then free building (day 12). `preview/` is the last build (git-ignored).
2. Rules: `src/build.js` (lattice, snap, load, sag, mirror, maze) and `src/sim.js` (days, nights, marks, saves). No drawing in them. Tests: `node --test tests/rules.test.mjs`.
3. Picture: `src/look.js` (materials, shader hooks, codes for p1), `src/grow.js` (roots, trees, land made in code), `src/world.js` (LIGHT table per day and hour, batches), `src/actors.js` (poses, raven).
4. Screen: `src/main.js` (thumb, tray, camera, events, menus), `src/story.js` (all words), `src/sound.js` (each piece has a note; dusk knocks are the last three notes built).
5. Models: `tools/pieces.mjs`, `tools/people.mjs` with Sculta, then `SCULTA=... sh tools/make.sh`. Build only: `node ../kit/tools/build.mjs .`
6. Stills: `node tests/look.mjs 844 390 name "bot(S=>S.day===2)"`; `bot(stop, 1)` picks the snare. `python3 tests/sheet.py out 390 a b c` makes one sheet.
7. Touch: `node tests/thumb.mjs port|land`; `tests/smoke.mjs <shape> [part]` (title to ending, 6 chained parts) and `tests/easy.mjs <shape> [part]` share `tests/drive.mjs`; a part goes on from the save the part before wrote. All checks: `node ../kit/tools/check.mjs .`
8. Late days: `src/late.js` (rules, step lists for days 4-11, endings), `src/lateview.js` (drawing), `src/beast.js` (bears, fish, mantle, all code). `S.shot` steers the camera. Every step needs words in `story.js`.
9. Budget (330k triangles, 85 calls) is asserted at every picture in `smoke.mjs`. Kept by: low root pieces `l_*` far off, bar shadows `rootS`, no mirror images on ice (`thrift` in main.js), far bears `g_*`. Peak seen 319k / 85.
10. Pieces of the bridge carry `born` times from the clock of that session: drop them on load (test 20).
11. Not done: real web fonts in the fit tests (blocked here), ears on the sound mix, a real phone, studio licence registry. Weak: near spruce edges at 1x, bear fur up close, ferns and grass repeat in spring.

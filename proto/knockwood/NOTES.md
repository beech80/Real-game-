# KNOCKWOOD, notes for the next hands
1. Playable from the title: days and nights 1-3, then a "More days coming" card. `preview/` is the last build (git-ignored).
2. Rules: `src/build.js` (lattice, snap, load, sag, mirror, maze) and `src/sim.js` (days, nights, marks, saves). No drawing in them. Tests: `node --test tests/rules.test.mjs`.
3. Picture: `src/look.js` (materials, shader hooks, codes for p1), `src/grow.js` (roots, trees, land made in code), `src/world.js` (LIGHT table per day and hour, batches), `src/actors.js` (poses, raven).
4. Screen: `src/main.js` (thumb, tray, camera, events, menus), `src/story.js` (all words), `src/sound.js` (each piece has a note; dusk knocks are the last three notes built).
5. Models: `tools/pieces.mjs`, `tools/people.mjs` with Sculta, then `SCULTA=... sh tools/make.sh`. Build only: `node ../kit/tools/build.mjs .`
6. Stills: `node tests/look.mjs 844 390 name "bot(S=>S.day===2)"`; `bot(stop, 1)` picks the snare. `python3 tests/sheet.py out 390 a b c` makes one sheet.
7. Touch: `node tests/thumb.mjs port|land` (walk, chop, drag, tap to place, lift, undo).
8. Not done: licence lines, long touch tests of all three nights, text fitting with the real web fonts (blocked in tests), ears on the sound mix, a real phone.
9. Weak: near spruces have jagged edges at 1x; the far side of the maze can hide marks; Neighbour's body is Wendeline's with bark, antlers read thin.
10. Next: days 4+ from the brief, using `Sim.dawn` tables, `LIGHT`, `DAYS` and `SAY`.

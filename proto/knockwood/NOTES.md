# Photoreal pass (newest first; play, story, controls and tests unchanged)

## Ten things that said "game" before the pass, worst first
1. Wendeline is a doll: dot eyes, tube arms, braid like a ball chain, felt hat with a pompom, spotless coat, bright red legs.
2. Trees are paper saws: flat serrated cards on bare poles; the hills carry a few lone cones.
3. Day 1 drowns in a beige haze without contrast; trees near the lens dissolve into a pink screen-door pattern over the whole picture.
4. The ground is one tiny speckle without litter, needles, moss or depth; grass is a few star tufts.
5. Snow is noisy blue plaster: no soft edge, no drifts.
6. Logs are even cylinders with cookie ends under yellow light.
7. The fire is a round glowing ball of blobs.
8. The river is plastic with white squiggles.
9. The forest's answers and the stones glow with neon cyan veins.
10. Mountains are smooth blobs, tree shadows are star stencils, the night is flat blue, lens effects show purple fringes.

## How it is done now
- `tools/needles.py` draws our own branch pictures needle by needle (`assets/needles_a/b.jpg`: shade, tint, leaf / slope, cover). `src/trees.js` hangs them on whorls (4 kinds, near and middle). While loading, `photograph()` takes pictures of the near trees from four sides; all trees beyond 30 m and the 2300 on the hills are one square each.
- A tree between lens and player loses its boughs one by one (p1 40.55 + .4 * lose); no screen-door.
- Shadows of trees have the gaps of the branch pictures (`SHF`, `shv` in look.js replace the shadow material of two batches).
- Ground: two scans, each twice with a turn; snow fills hollows first (height from noise and scan).
- `tests/photoreal.mjs <tag> [names]` = fixed cameras; `tools/go.sh <height> names` = build + pictures + sheet `tests/out/s.jpg`.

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

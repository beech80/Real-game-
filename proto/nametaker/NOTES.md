# NAMETAKER: where things are
1. Exists: title, the floating market (hub), district 1 (court, bridges, terrace, library), three quests, sentence boss The Overdue, epilogue, "More districts coming".
2. Rules, no screen: `src/words.js` (12 words, pairs), `src/sim.js` (fight, wear, throw), `src/district.js` (beats, talk, boss sentences).
3. Look: `src/look.js` (surfaces, water), `src/stage.js` (where things stand), `src/build.js` (bakes city; near and far copies), `src/words3d.js`, `src/cast.js`, `src/foliage.js`.
4. `src/main.js` draws and runs everything; `src/audio.js` makes all sound; `index.html` holds HUD and menus.
5. Models: `tools/town.mjs`, `beasts.mjs`, `people.mjs`; rebuild with `tools/models.sh`. Scans: `assets.json` through the kit.
6. Build and copy: `tools/preview.sh`. Stills: `tools/b.sh` or `tools/s.sh name w h "js"`; `h.go(beat,x,z)` jumps anywhere.
7. Tests: `node --test tests/*.test.mjs` (words, and bots at three skills through the whole district).
8. Done: touch tests (`tests/smoke.mjs`, `tests/easy.mjs`, shared `tests/drive.mjs`; use `node ../kit/tools/check.mjs .`), sign spreading (`layout` in main.js), `LICENSES.json`. Next: a run on a real phone.
9. Next for the lead: district 2, the Whispering Baths, where words are only sounds; then districts 3 to 6. Add one file like `district.js` each.
10. Mind: under 350k triangles and 90 calls; at most three words over an enemy; keep the open path free of solids.

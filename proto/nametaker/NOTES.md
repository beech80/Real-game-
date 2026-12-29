# NAMETAKER: where things are
1. Exists: title, the floating market (hub), district 1 (court, bridges, terrace, library), three quests, sentence boss The Overdue, epilogue, "More districts coming".
2. Rules, no screen: `src/words.js` (12 words, pairs), `src/sim.js` (fight, wear, throw), `src/district.js` (beats, talk, boss sentences).
3. Look: `src/look.js` (surfaces, water), `src/stage.js` (where things stand), `src/build.js` (bakes city; near and far copies), `src/words3d.js`, `src/cast.js`, `src/foliage.js`.
4. `src/main.js` draws and runs everything; `src/audio.js` makes all sound; `index.html` holds HUD and menus.
5. Models: `tools/town.mjs`, `beasts.mjs`, `people.mjs`; rebuild with `tools/models.sh`. Scans: `assets.json` through the kit.
6. Build and copy: `tools/preview.sh`. Stills: `tools/b.sh` or `tools/s.sh name w h "js"`; `h.go(beat,x,z)` jumps anywhere.
7. Tests: `node --test tests/*.test.mjs` (words, and bots at three skills through the whole district).
8. Done: touch tests (`tests/smoke.mjs`, `tests/easy.mjs`, shared `tests/drive.mjs`; use `node ../kit/tools/check.mjs .`), sign spreading (`layout` in main.js), `LICENSES.json`. Next: a run on a real phone.
9. Districts are data: `src/all.js` (rules, `d2.js`...), `src/views.js` (look, `v2.js`...), `src/s2.js` (where things stand), `places/N/` (scans, sky, models). `src/places.js` fetches one when it starts and frees the last. Models: `tools/pN.mjs`, `node tools/places.mjs models N`; `tools/tour.sh N w h beat,x,z ...` takes stills; `node tools/places.mjs` packs into dist (run after every build).
10. Mind: under 330k triangles and 85 calls (the smoke test checks it); at most three words over an enemy; keep the open path free of solids.
11. District 2, the Whispering Baths, is done: whispers must be heard before they can be shot, noise wakes the steam, GOSSIP throws sound rings, boss The Rumour. `vars.rum` (keep or free) must show in district 3. Tests are in parts: `node tests/smoke.mjs land 2b`.
12. Story thread: Ivo gains a word each time: "Nearly home." "Listen." "Look up." "You..." and at last "forgot him": the Editor was Tamar's other brother (hinted by the Rumour: 'i did not say which brother').
13. District 3, Lantern Heights, is done: `L.ride()` in stage.js moves a floor with everything on it; HEAVY and MAGNETIC; MOTH steals a pocket word; you throw FLYING at the staircase and ride it past the Moth Queen (no life bar: free it three times). `vars.lamp` (moths or city) must show in district 4. Lit windows: `lit: 1` in the view. `tools/tour2.sh` closes talk first.

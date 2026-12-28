# HELIOCLAST (prototype)

Jetpack arena shooter for phones: Assault (six waves, then a boss), Free for all, Team deathmatch. Opponents and teammates are bots.

Rules are in `src/sim.js` and `src/world.js`; drawing is `src/view.js` (what to draw) and `src/look.js` (materials, sky, cloud sea, wet decks) on the shared engine in `../kit`.

- `python3 -I ../kit/tools/assets.py .` -> `assets/` (scanned surfaces and skies named in `assets.json`)
- `node ../kit/tools/build-models.mjs .` -> `gen/` (from `models/*.sculta` and `models.config.mjs`; needs Sculta, set `SCULTA` to its CLI)
- `node ../kit/tools/build.mjs .` -> `dist/`
- `node --test tests/*.test.mjs`: rules, bots, balance
- `node tests/smoke.mjs <assault|ffa|tdm> <portrait|land>`: touch test in a browser
- `node tests/shot.mjs <name> <w> <h> "<js>"`: look-dev stills

Tunables are in `data/`.

Known limits: frame rate has not been measured on a real phone (Graphics: auto lowers detail when frames are slow); no online play; the title needs a trademark search.

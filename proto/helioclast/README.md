# HELIOCLAST (prototype)

Jetpack arena shooter for phones: Assault (six waves, then a boss), Free for all, Team deathmatch. Opponents and teammates are bots.

- `models/*.sculta` -> `node tools/build-models.mjs` -> `gen/models.js` (needs Sculta; set `SCULTA` to its CLI, otherwise npx is used)
- `python3 tools/textures.py` -> `assets/*.jpg`
- `node build.mjs` -> `dist/`
- `node --test tests/*.test.mjs`: rules, bots, balance
- `node tests/smoke.mjs <assault|ffa|tdm> <portrait|land>`: touch test in a browser
- `node tests/shot.mjs <name> <w> <h> "<js>"`: look-dev stills

`node_modules` is a symlink to `../threedog/node_modules`. Tunables are in `data/`.

Known limits: frame rate has not been measured on a real phone; no online play; the title needs a trademark search.

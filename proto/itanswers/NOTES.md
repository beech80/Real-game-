# IT ANSWERS, notes for the next hand
1. Built: hours 1 to 5 of the night (first third), title to "The night goes on". `node ../kit/tools/build.mjs .` builds; `preview/` holds a copy.
2. Rules: `src/sim.js` (hotel and walk), rosters in `src/night.js`, numbers per mode in MODES. All words are in `src/story.js`.
3. The night is written as async hours `ch0`..`ch4` in `src/main.js`. Time there is game time (`rest`, `until`), never setTimeout.
4. Scenes: `src/world.js` (desk, hotel model, corridor), `src/look.js` (materials, wall lamps, torch, the dark). uG2 is the dark.
5. Never set the sun colour to exactly 0 in setSky: the engine then draws the corridor black. Use .02.
6. Models: `node tools/rooms.mjs`, `node ../kit/tools/build-models.mjs .`, `node tools/pack.mjs` (needs SCULTA). People come from accomplice.
7. Tests: `node ../kit/tools/check.mjs .` (rules, `tests/smoke.mjs` and `tests/easy.mjs` by thumb, both shapes; `tests/drive.mjs` is shared) plus `../kit/tests/controls.mjs` both shapes; `tests/walk.sh`, `tests/st.sh` for stills.
8. Tightest budget: three guests behind the desk, about 316k triangles. Do not add there. The third guest uses the lighter model.
9. Helper done: touch tests, LICENSES.json, menus on a phone held sideways. Still open: asset registry entries, real phone and real ears, on the way back the r1 button can say "behind you" for a bell that is ahead (see `bells` in sim.js).
10. Next third: see SURPRISES.md. Rourke's lamp lights only while it stands still; keep that true in every new hour.

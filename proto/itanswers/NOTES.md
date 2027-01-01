# IT ANSWERS, notes for the next hand
1. Built: the whole night, 13 hours, title to both endings and any hour again. `node ../kit/tools/build.mjs .` builds; `preview/` holds a copy.
2. Rules: `src/sim.js` (hotel and walk), rosters in `src/night.js`, numbers per mode in MODES. All words are in `src/story.js`.
3. The night is written as async hours `ch0`..`ch12` in `src/main.js`. Time there is game time (`rest`, `until`), never setTimeout. `outing(my, kind)` is one walk away from the desk (laundry, garden, old).
4. Scenes: `src/world.js` (desk, hotel model, corridor), `src/places.js` (laundry, winter garden, the third floor in 1930), `src/look.js` (materials, wall lamps, torch, the dark; uG1.w is the scene). uG2 is the dark.
5. Never set the sun colour to exactly 0 in setSky: the engine then draws the corridor black. Use .02.
6. Models: `SCULTA=... tools/models.sh` does all three steps (rooms, build, pack). People come from `../kit/people` (recipes in `people/`, build with `../kit/people/tools/all.sh .`, colours of hair in `src/cast.js`); `gen/people.json` and `assets/ppl_*.jpg` are git-ignored and must be rebuilt on a fresh checkout. `src/rig.js` only poses them.
7. Tests: `node ../kit/tools/check.mjs .` (rules, `tests/smoke.mjs` in 7 parts and `tests/easy.mjs` in 4 parts, both shapes; one part: `node tests/smoke.mjs portrait 5`) plus `../kit/tests/controls.mjs` both shapes; `tests/shots.mjs` puts several stills on one sheet.
8. Tightest budget: guests behind the desk. Only the talker is drawn near when more than three are there; the board is not drawn when you look behind.
9. Helper done: touch tests, LICENSES.json, menus on a phone held sideways. Still open: asset registry entries, real phone and real ears, on the way back the r1 button can say "behind you" for a bell that is ahead (see `bells` in sim.js).
10. Step 2 (hours 6 to 9): holding the line, laundry, the lamp that lies, winter garden. Rourke's lamp and every lying lamp light only while it stands still: tested.
11. Step 3 (hours 10 to 13): the count, all the lamps, New Year's Eve, the choice. Two shocks in all (the sheet, the forty lamps); she is seen clearly three times (sheet, party, desk), and once from the back at the piano.
12. The easy test found a loop the other tests missed (standing at the key made noise). Keep a player who only obeys the words in every new hour.
13. `tests/photoreal.mjs <tag> [names]` takes the same people pictures every time; `znora` and so on is one face with a long lens. `tests/motion.mjs <tag> [talk_nora idle_tom walk_fell piano]` = 8 frames of a movement; `tests/compare.py` makes the left/right sheets. Textures of the six people: 24.2 MB (6.3 MB on the low picture setting, `setSmall`).
Peak in the touch tests: 287,403 triangles, 74 draw calls; build 12.86 MB.
14. Lips move only while the words come (`speech` in main.js); faces at rest: `MOOD` in cast.js; hands: `ACTS` in rig.js.
15. Winter garden: she plays the piano without a sound (act `keys`, `tools/rooms.mjs` group pian has real keys now). When the player holds to leave, or after 14 s, her hands sink into her lap (`she.lap`), so the line 'its hands in its lap' stays true.

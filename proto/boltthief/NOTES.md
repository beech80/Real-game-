1. BOLT THIEF: three laps of the Red Canyon, playable from the title. Rules are in src/sim.js (pure, tested), the road in src/track.js, words in src/story.js.
2. One thumb steers anywhere on the screen; the gun aims and shoots by itself; a tap on a part picks it; one big button uses the power.
3. Six parts, twelve named pairs, five side roads that open for WINGS, LEGS, MAGNET, PLOUGH and HARPOON.
4. Geometry: export SCULTA, then sh tools/models.sh (models, then the canyon with baked light). Always run both parts; it takes about a minute.
5. Easy has pacing: rivals ahead wait a little, rivals behind try harder, and the player gets a small push when below third (more on the last lap). Hard has none of it.
6. The first race holds the gun until the player has steered, then holds the lesson until the first theft and the first power.
7. Test page helpers: __h.at(metres, {wear: ['JET']}), __h.run(frames, skill 0 to 2), __h.snap(), __h.shot('kettle').
8. kit/tests/controls.mjs needs this in GAMES: boltthief: { s: (n) => `(__h.run(${n * 2}),0)`, stick: "document.getElementById('steer').classList.contains('on')?1:0" }
9. Licences to write: Poly Haven CC0 cliff_side, rock_face_03, sandstone_cracks, asphalt_04, sandy_gravel_02, rusty_metal_05, denim_fabric, weathered_planks, kloofendal_48d_partly_cloudy_puresky; fonts Big Shoulders Display and Barlow Semi Condensed (OFL). Models, land and sound are ours.
10. Next: real phone speed, race two (the Storm Sea), and the promise that friends you gave parts to ride with you in the last race (names are already saved).
11. Helper pass: tests/smoke.mjs, tests/easy.mjs (shared tests/drive.mjs; FONTS=<dir with @fontsource packages> measures the real fonts), LICENSES.json, preview/. check.mjs and controls (both shapes) pass. Busiest sampled frame 320k triangles (title, sideways, High), 83 draw calls (goal 80 not reached). Still open: plain dunes by the start, the LEGS road coming down.

12. Race 2, the Storm Sea: src/look2.js, src/w2.js, races/2 (own models and textures, 1.95 MB, loaded when it starts). AFTER every kit build run `node tools/pack.mjs` (add --preview to refresh preview/): the kit does not copy the later races' files. Four hidden roads (lighthouse swing, ship's keel, the hole, inside the wave). tests/races.test.mjs plays each race at three skills; tests/smoke.mjs plays the later roads by thumb. Busiest sampled frame 213k triangles, 70 draw calls (sideways).

13. Race 3, the Frozen City: src/look3.js, src/w3.js, races/3 (2.66 MB). The land, the fall and the trees are worked out when the race loads, so they cost no download. New part HEADLIGHT (in models/parts.sculta) with a melted gate that stays open 40 s for followers. Three hidden roads (melted street, ice wall, off the top). After changing models/ run tools/models.sh, never build-models alone: that drops the canyon's land. Busiest sampled frame 245k triangles, 77 draw calls (sideways). Race one's two leftovers (plain dunes, LEGS slab) are still open.

14. Race 4, the Jungle Railway: src/look4.js, src/w4.js, src/land.js (shared ground), races/4 (2.75 MB). Rain, a train to ride on, waterfalls, a viaduct. Three or more hidden roads.

15. Race 5, the Volcano: src/look5.js, src/w5.js, races/5 (0.64 MB). Lava lake and river, everything drawn in shaders on one scanned rock. Parts get hot here and boil over to the nearest car (RACE.heat); new parts DRILL and BALLOON. The last lap erupts.

16. Race 6, the Backs of Clouds: src/look6.js, src/w6.js, races/6 (0.25 MB). The clouds are our own bake (tools/clouds.py: five directions of light in two pictures) drawn as sprite kind 8, which src/level.js adds to the engine's sprite shader. The sun rises with the laps; a whale comes up beside the road on laps 2 and 3 (m 1560). Friends (save.friends) ride for you (RACE.friends).

17. The last bend, both endings, the free race: choose() and atBend() in src/sim.js (rivals wait at the last bend until she has decided), lastBend/decide/ending in src/main.js, words in src/story.js END. The free race opens after either ending: any won road, any starting part, no story.

18. tests/smoke.mjs <shape> [part]: one part per road, each under two minutes; without a part it runs them all. Evenness: RACE.ease and the Easy/Hard lines in step() of src/sim.js.

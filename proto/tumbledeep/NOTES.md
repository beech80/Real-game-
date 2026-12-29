1. TUMBLEDEEP: eight places, title to camp to the copper city to "More to come". Rules in src/sim.js, places in src/levels.js, light in src/light.js, everything you see in src/main.js and src/scene.js.
2. Build: node ../kit/tools/build.mjs . (models: export SCULTA=<path to sculta.mjs>, then node ../kit/tools/build-models.mjs .).
3. Tests: node tests/sim.test.mjs (rules, every place solvable); tests/play.mjs portrait|land (real taps); tests/see.mjs (people stand out, not too dark); tests/busy.mjs (triangles); tests/flow.mjs (camp to city to last card).
4. Controls test passes; for its deeper checks add this line in GAMES of kit/tests/controls.mjs: tumbledeep: { s: (n) => `(__h.sim_(${n}),0)` }.
5. Pictures: node tools/look.mjs <place> portrait|land; tools/film.mjs prints how fast the eye turns (keep under about 220 degrees a second).
6. The view after a throw is chosen by best() in main.js: it scores clear line, next step visible, rock in front of the glass.
7. A place may have flat ground only on its cells; keep gems off the solution cells (stage.way) or they hide the arch.
8. Part A done: one shaft of daylight, new water, leaf cards, clean cut instead of dots; the same eight views in tests/out/before_after.jpg.
9. Copper city done: doormats (mats), neighbours' doorbells (taken + bells), the great bell (bed + grow). New shapes come from tools/seek.mjs mat|bells|bell; city models from tools/city.mjs.
10. Weak: people look like good game figures, not photographs; Finch blurs when he holds on close to the lens; the last card draws 328k triangles, just under the limit; no real phone, no ear test.
11. Next: the violet dark, the white, the end of the story.

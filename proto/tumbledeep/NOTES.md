1. TUMBLEDEEP: five places, title to camp to "More to come". Rules in src/sim.js, places in src/levels.js, everything you see in src/main.js and src/scene.js.
2. Build: node ../kit/tools/build.mjs . (models: export SCULTA=<path to sculta.mjs>, then node ../kit/tools/build-models.mjs .).
3. Tests: node tests/sim.test.mjs (rules, every place solvable); node tests/play.mjs portrait|land (real taps from start to arch).
4. Controls test passes; for its deeper checks add this line in GAMES of kit/tests/controls.mjs: tumbledeep: { s: (n) => `(__h.sim_(${n}),0)` }.
5. Pictures: node tools/look.mjs <place> portrait|land; tools/film.mjs prints how fast the eye turns (keep under about 220 degrees a second).
6. The view after a throw is chosen by best() in main.js: it scores clear line, next step visible, rock in front of the glass.
7. A place may have flat ground only on its cells; keep gems off the solution cells (stage.way) or they hide the arch.
8. Weak: The Good Ship Constance has one dark portrait view (after the second throw); far tree crowns are plain up close; rare tiny off-colour specks.
9. Not done: licence file, long touch test on a real phone, sound heard by a person, text fitting on odd sizes.
10. Next: the copper city, the violet dark, the white; the moos should react more; a sketchbook of kept letters.

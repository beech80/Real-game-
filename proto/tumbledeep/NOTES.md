1. TUMBLEDEEP: eight places, title to camp to the copper city to "More to come". Rules in src/sim.js, places in src/levels.js, light in src/light.js, everything you see in src/main.js and src/scene.js.
2. Build: node ../kit/tools/build.mjs . (models: export SCULTA=<path to sculta.mjs>, then node ../kit/tools/build-models.mjs .).
3. Tests: node tests/sim.test.mjs (rules, every place solvable); tests/play.mjs portrait|land (real taps); tests/see.mjs (people stand out, not too dark); tests/busy.mjs (triangles); tests/flow.mjs (camp to city to last card).
4. Controls test passes; for its deeper checks add this line in GAMES of kit/tests/controls.mjs: tumbledeep: { s: (n) => `(__h.sim_(${n}),0)` }.
5. Pictures: node tools/look.mjs <place> portrait|land; tools/film.mjs prints how fast the eye turns (keep under about 220 degrees a second).
6. The view after a throw is chosen by best() in main.js: it scores clear line, next step visible, rock in front of the glass.
7. A place may have flat ground only on its cells; keep gems off the solution cells (stage.way) or they hide the arch.
8. Part A done: one shaft of daylight, new water, leaf cards, clean cut instead of dots; the same eight views in tests/out/before_after.jpg.
9. Copper city done: doormats (mats), neighbours' doorbells (taken + bells), the great bell (bed + grow). New shapes come from tools/seek.mjs mat|bells|bell; city models from tools/city.mjs.
10. Small repairs done: both people always sharp (focus() in main.js), the boat place closer, the bell no longer ends the game.
11. Violet dark done: The Lamp That Spilled (light falls, lilies open), The Oldest Traveller (ride a whale through the rock). Rules in sim.js (lit, whale, ride), looks in deep.js, models tools/deep.mjs, shapes tools/seek2.mjs. tex/x0-x2.jpg are fetched from place 7 on.
12. White done: Where Your Feet Are (round: corners change down), Nobody Lands Here (wrap: out at the bottom, in at the top). Ending: edge, away, choice, two epilogues (save.fin, save.end); stills with tools/fin.mjs portrait|land.
13. Shared tests: tests/smoke.mjs and tests/easy.mjs on tests/drive.mjs. The guide marks the edge when a walk ends in a long drop.
14. Weak: people look like good game figures, not photographs; the sky of the ending is soft and plain; letters in step, boat and hold are off the shortest way; no real phone, no ear test.

## PHOTOREAL PASS (2027-01-01). Newest state here
Cameras: `node tests/photoreal.mjs <tag> [names]` -> tests/out/pr_<name>_<tag>.jpg at 2x, 25 fixed views (GAME=<folder with dist/> pictures another build, TIER=3 low quality); contact sheets with tests/sheet.py. Before pictures: pr_*_before.jpg. Before numbers in those views: 70k to 276k triangles, 38 to 59 calls; dist 12.6 MB.
### The ten things that most say "game", ranked (looked at 2x, before any change)
1. People are one doll in five paint jobs: puffed shoulders, same painted face, hair of turned wood with horns. Mira and Constance do not read as women.
2. What you look at all game is their backs: Ibbe's cloak is a flat red board with a yellow rim, the professor's coat is a plastic bell, his books are bars of white soap.
3. The far cave is a smooth, blurred blue clay wall: no cracks, no ledges, no scale. It fills half of every picture.
4. Far trees are green paper balls and stars stuck to that wall; whole leaf cards seen edge on look like asterisks when falling.
5. The grass is the same tuft set out in a grid, one neon green, on moss of the same green; no soil, no dead blades.
6. Light: blue shade without bounce, objects glow (mushrooms, crystals, flowers) as if lit from inside; feet have no contact.
7. Colour: the violet dark and the gold are one flat dye each; the white is an overexposed white without any shade.
8. Water is a bundle of white threads with straight edges; no mist where it breaks.
9. The moo is a rubber toy with a tube for a tail; its coat is a noise on a ball.
10. Lens: veil of blur over everything behind and in front, halo round lamps, strong vignette, dark cut-away rock as flat black paper.
### State of the work
- People: recipes tools/recipes.py, build tools/people.sh (MH_CLONE, MH_111, PEOPLE_WORK), runtime src/folk.js; src/people.js keeps every pose and hands the 17 bones over. Doll models are gone (models/ibbe, finch). Turnarounds: `node tests/people.mjs <tag> [who] [pose=walk,sit]` (that tool draws the cloak on everybody; the game does not).
- World: look.js (far walls, soil, foliage, crystal, mushrooms, seed, moo coat, cloak), light.js (every colour of light goes part of the way to its grey), water.js, soft.js (cloak picture 29x25 with folds over the 9x9 cloth), scene.js (grass in company, moo locks), rope drawn on a smooth curve with turns.
- Low quality: main.js watches G.U.uLow and calls G.folk.slow(): people textures 5.4 MB instead of 20.4. G.tier is an object in the kit, never compare it with a number.
### Lessons
- Rewritten skin weights must add up to exactly 255: rounding to 256 wraps round to a spike across the face (sitSkirt in folk.js gives the rest to the largest weight).
- A skirt made for standing opens at the waist when its owner sits: sitSkirt keeps the band on the pelvis, the lap on the thighs, the hem on the shins. Only for somebody who never stands (Constance).
- The jacket of the field suit is cut for a flat chest: below male=.35 the shirt shows through as little holes.
- Far rock against the sun glitters when a bump turns a wall that faces away towards the light: fade the bump by dot(on, sun), lean it to the eye at a flat angle, but never on faces seen from behind (they light up).
- Leaf cards seen edge on look like asterisks: fade by the angle between the card and the eye.
- Rock seen from inside (cut away) must stay in shadow, .34 of its colour.
- Round two. Ibbe is male=0, age 14 in the same field suit: the holes came with the old fit, none seen now in turnarounds. Her bob is `locks` (tools/make.py, a wrapper of the kit's make.py); locks must rise from the scalp over the first steps or the crown shows blunt blocks.
- White smears on oilskin were the sky in a patchy roughness: one even roughness (.66), softened normal, f0 .017.
- The face light (KEY in folk.js SKINL, uKey from main.js key()) comes from the lens' upper left, hits only people, and is stronger on darker skin, as a photographer exposes for the face. Resting faces: `rest` in recipes; kind lines (words in talk()) add a small smile.
- Trees: limbs with own clouds of leaves; whole steps in the card's u say how deep in the shade it hangs (leaves.js tree()).
- A smoke run on a loaded machine can stop at its own 112 s clock in the 11th place; it passes when the machine is free. The limit was not touched.
### Still looks like a game
- Falling past a cut wall shows grass cards edge on; Ibbe's fringe is flat ribbons from the side and the seam to the forehead is hard; Upsby's moustache is a black brush; the whale and the lily light are fantasy; coats have little weight when sitting; far rock shows small blocks at a flat angle; mushrooms are smooth.
### Numbers (measured)
- Same views, before -> after: 70k-276k triangles, 38-59 calls -> 96k-291k, 42-67. Through whole places (tests/busy.mjs, all 12 places): most 293k triangles, 69 calls; limits 330k and 85.
- dist 12.6 MB -> 13.62 MB (limit 15). People textures 20.4 MB, low quality 5.4 MB (limit 25).
- Passed on this build: check.mjs (rules, smoke and easy in both shapes), controls.mjs both, play both, flow, see portrait (63 views; darkest 19.2% near black, limit 25), busy. Not measured: a real phone.
- Pictures: tests/out/photoreal_before_after.jpg, store_cover.jpg, store_1..3.jpg, face_sheet.jpg (tests/faces.mjs) (SIZE=960x540x1.25 node tests/photoreal.mjs store <names>). preview/ is a copy of dist/.

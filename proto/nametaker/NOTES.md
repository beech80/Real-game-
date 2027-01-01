# NAMETAKER: where things are
1. Exists: title, the floating market (hub), district 1 (court, bridges, terrace, library), three quests, sentence boss The Overdue, epilogue, "More districts coming".
2. Rules, no screen: `src/words.js` (12 words, pairs), `src/sim.js` (fight, wear, throw), `src/district.js` (beats, talk, boss sentences).
3. Look: `src/look.js` (surfaces, water), `src/stage.js` (where things stand), `src/build.js` (bakes city; near and far copies), `src/words3d.js`, `src/cast.js`, `src/foliage.js`.
4. `src/main.js` draws and runs everything; `src/audio.js` makes all sound; `index.html` holds HUD and menus.
5. Models: `tools/town.mjs`, `goods.mjs`, `beasts.mjs`; people: see PHOTOREAL PASS; rebuild with `tools/models.sh`. Scans: `assets.json` through the kit.
6. Build and copy: `tools/preview.sh`. Stills: `tools/b.sh` or `tools/s.sh name w h "js"`; `h.go(beat,x,z)` jumps anywhere.
7. Tests: `node --test tests/*.test.mjs` (words, and bots at three skills through the whole district).
8. Done: touch tests (`tests/smoke.mjs`, `tests/easy.mjs`, shared `tests/drive.mjs`; use `node ../kit/tools/check.mjs .`), sign spreading (`layout` in main.js), `LICENSES.json`. Next: a run on a real phone.
9. Districts are data: `src/all.js` (rules, `d2.js`...), `src/views.js` (look, `v2.js`...), `src/s2.js` (where things stand), `places/N/` (scans, sky, models). `src/places.js` fetches one when it starts and frees the last. Models: `tools/pN.mjs`, `node tools/places.mjs models N`; `tools/tour.sh N w h beat,x,z ...` takes stills; `node tools/places.mjs` packs into dist (run after every build).
10. Mind: under 330k triangles and 85 calls (the smoke test checks it); at most three words over an enemy; keep the open path free of solids.
11. District 2, the Whispering Baths, is done: whispers must be heard before they can be shot, noise wakes the steam, GOSSIP throws sound rings, boss The Rumour. `vars.rum` (keep or free) must show in district 3. Tests are in parts: `node tests/smoke.mjs land 2b`.
12. Story thread: Ivo gains a word each time: "Nearly home." "Listen." "Look up." "You..." and at last "forgot him": the Editor was Tamar's other brother (hinted by the Rumour: 'i did not say which brother').
13. District 3, Lantern Heights, is done: `L.ride()` in stage.js moves a floor with everything on it; HEAVY and MAGNETIC; MOTH steals a pocket word; you throw FLYING at the staircase and ride it past the Moth Queen (no life bar: free it three times). `vars.lamp` (moths or city) must show in district 4. Lit windows: `lit: 1` in the view. `tools/tour2.sh` closes talk first.
14. District 4, the Hall of Opposites, is done: `L.flip` turns every word into its opposite (`OPP`, `mean()` in words.js; `S.has`, `S.is`, the gun, pairs and thrown words all go through it). UMBRELLA (shut = shots slide off), INVISIBLE and BACKWARDS, boss The Contrary (always across the room; wear HEAVY to float, shoot UN off the sky). `vars.un` (keep or give) must show in the finale. Ivo's sentence is now "Nearly home. Listen. Look up. You... forgot...". Next: district 5, The Street That Was Written Wrong.
15. `thin()` in main.js keeps a crowd under the batch limit: falling letters, small shadows and far names go first. Shared shapes: `tools/gossip.mjs`, `tools/moth.mjs`.
16. Menu repairs: a menu is a solid card (`#mP`), words in the world and the HUD leave while it is open (`veil` in main.js), and `tests/drive.mjs` fails when a menu's text lies on page text or on any word drawn in the 3D scene (easy.mjs proves that the check has teeth). Talk close-ups: `close()` picks the side with nothing in the way (`blockers()`); the dots were a depth-of-field radius of 1, now .010. Rides in district 3 are gentler, district 4 harder.
18. District 6, the Margin, the twist, the last choice and both endings are done: rules `src/d6.js`, layout `src/s6.js`, look `src/v6.js`, models `tools/p6.mjs`. The white city is a shader switch (`uWat.w`: 1 = plaster, 1 to 2 = the colour runs out from Edi). The BLANK is an enemy with `wants`: only a gift ends it; inkwells (`k: 'well'`) always grow a word you do not own. After the end: `save.kit` (free play in every district with your words), `save.other` (the last question again), `save.ends`. Dead ends found by the player who only obeys (`obey()` in later.test.mjs) and by odd kits, all repaired in the game: gold marks that stopped short in district 1, LOUD guns aiming further than they reach, foes waiting out of reach, sticking head-on to round things (`walk()` in sim.js).
18. Plan for district 6, the Margin: a white salt flat, you cannot take from the blank, only give; the Editor's sentence is THE EDI TOR; last choice delete him or give him your best words; then free play.
19. Last full check: `check.mjs` all passed (95 rules tests, touch tests to both endings in both shapes), controls passed in both shapes, busiest 318k triangles and 82 calls, first download 7.90 MB, whole game 22.75 MB. preview/ is this build. Weak: see the look of faces, the Editor's plain face, no real phone tried yet.

## PHOTOREAL PASS (2027-01-01). Newest state here
Cameras: `node tests/photoreal.mjs <tag> [names]` -> tests/out/pr_<name>_<tag>.jpg at 2x (GAME=<folder> pictures another build); contact sheets with tests/sheet.py. Before pictures: pr_*_before.jpg.
### The ten things that most say "game", ranked (looked at 2x, before any change)
1. People are one doll in fourteen paint jobs: same egg face, puffed shoulders, mitten hands, cloth like painted foam. Wren wears a beard.
2. The Editor and the other bosses are toys: an egg with a hat, a cone for a body.
3. Colour: everything shouts. Saturation and contrast are pushed in the sky shader and again in the grade; yellow, turquoise and sky blue clip.
4. The stalls sell grey boxes and footballs: untextured cubes, faceted balls, in front of every close-up.
5. Light: no warmth bounced from the ground, white haloes round every bright edge, shade is one flat blue.
6. Walls: the same large plaster damage on every house, at one scale; windows are flat black signs without frame, glass or depth.
7. Water: the shallow court is covered in a glittering noise (caustics and foam), not a clear sheet of water over stone.
8. Plants: fat plastic leaves, one green, knife edges.
9. Things: crates, crabs, guns and lanterns have new, even, shiny surfaces and no wear on the edges.
10. Lens and air: pink confetti dots, dot pattern in soft backgrounds, red and blue edges, glow round every lamp.

Plan and progress: people are in `src/folk.js` (kit bodies fed from the bone table tBn, a crowd is one body drawn many times), recipes in `tools/recipes.py`, built by `tools/people.sh` (PEOPLE_WORK, MH_111; scratch is cleaned, so a rebuild starts from nothing); `tools/places.mjs` writes people_<id>.json into dist.
Done: 14 kit people with talk, walk, aim, eyes, fingers; the Editor is a person (slot 15) and the Blank too; the dolls and their tools are gone. Only Tamar and the nearest named person carry full pictures (`near1`), 15.7 MB at most, 7.3 MB on low. Our own cloth (`dress()` in folk.js) needs bone weights that add up to exactly 255 or hems tear. Colour, sky, walls, windows, leaves, water, market goods, grime redone in look.js; `key` in a district's view is the strength of the face light in talk.
Checks 2027-01-01: check.mjs all passed (787 s), busiest moment 326k triangles, 82 calls; controls.mjs portrait and land all passed.
Hint line: upright, a boss's word under the hint hides the hint (landscape had this rule already); without it the sign test failed now and then.
Before -> after at 2x: see tests/photoreal.mjs output. First download 7.90 -> 11.10 MB, whole game 22.75 -> 29.64 MB. Sheet: tests/out/photoreal_before_after.jpg.
Still says "game": hair is solid clumps close up; cloth is smooth and tight on the body, coat tails stiff; eyes a little wide and bright; houses are simple boxes far off; crabs and the clown king are toys by design but too clean; snow edge shows the pattern of the stones; the backs of small things on stalls are plain.

# WILDSHOT: hand-over notes
1. **State:** chapter 1 (Dry Harbour) is finished in look, story and difficulty. Chapters 2-6, the quiet lake and both endings exist as data and rules and are won by the simulated players, but nobody has looked at their pictures yet.
2. **Build and look:** `node ../kit/tools/build.mjs .`; stills `tools/b.sh name w h "js"` go to tests/out; `tools/preview.sh 0` copies the build to preview/ and stops it after chapter 1.
3. **Models:** export SCULTA, then `tools/models.sh`. Triangle budgets per model are KEEP and SLIM in tools/pack.mjs.
4. **Files:** src/sim.js rules (no drawing); chapters.js beats and words; main.js view, touch, camera, menus; look.js shaders; places.js the six places; world.js light and scenery per land; cast.js people and horse.
5. **Test handle:** `window.__h`: start(chapter, beat, ease), spin(steps), snap(), shootPlace(), say.skip(), state, S (the rules), tier, win(), choose(), fast (no waits, no opening shot).
6. **Tests here:** `node --test tests/sim.test.mjs` (27: three skill levels, all chapters, no-Easy, easier retries, 15 pairs, remembering).
7. **For the helper:** tests/smoke.mjs (`portrait`|`land`, title to ending by touch, other last choice in each), tests/easy.mjs, chapter hand-overs by touch, 44 px, settings and album at 844x390, targets not under the HUD, save and reload, text with fallback fonts.
8. **For the lead:** look at and polish chapters 2-6: June riding (2), noon light (3), City tram and dome (4), mesa derrick (5), well and endings (6). City and Home air were thinned but not looked at since.
9. **Budget:** busiest moment is five Dry plus the sea in chapter 1, beat 9. Keep it under 350k triangles and 90 calls.
10. **Never tested:** a real phone; sound has only been written, not heard.

## Log of the finishing pass
- Chapter 2 done (look, both shapes): new house on wheels with a lit porch, wheel tracks, buttes and boulders passing, horse coat and tail; the moment: after the third jungle the house ends up in four trees. src/lod.js now draws only what is seen, with light copies far away: chapter 2 went from 671k to 290k triangles.
- Chapter 3 done: black glass ground (uMx.z in look.js), glass shards make the canyon, the frozen wave can really be stood on (waveH in sim.js) with a wide shot, quiet lake framed with Biscuit and the remembered people. Most 290k/85.
- Look tools: `node tests/look.mjs <chapter 0-5|end:keep|end:grow> portrait|land` (sheet of a whole chapter), `node tests/shots.mjs portrait name "js" ...` (h.at, h.put, h.view, h.lod.cost()).
- Chapter 4 done: moonlit desert (less grey haze), warm lamps standing among the sunk roofs, a light on Juniper; the moment: when the Conductor yields, Lantern Street rises out of the sand with its windows lit (S.cityUp). The drawer now holds a budget (lod.js 'load'): small mirror pictures, small shadows and far detail go first in busy moments, so four places at once cost 318k/84 instead of 404k/108.
- Chapter 5 done: the storm; the moment: the derrick kneels and the storm opens into the one good day (S.fair, uMood.y 1 to 2). A gap only counts as crossed on firm ground.
- Chapter 6 and the endings done: when the Collector sits down the home stays for good (S.home), the kitchen door stands in the garden at dusk; Keep: the camera circles a dry town where one place after another is fired; Grow: all six places cover the land under a clear sky. A place fired into a gap now lies level with the rim (she used to sink 30 m).
- Tests done: tests/smoke.mjs and tests/easy.mjs (13 parts each, `node tests/smoke.mjs portrait|land [part]`; shared hands and eyes in tests/drive.mjs) play title to both endings; easy only obeys what is on the screen. check.mjs and controls.mjs all pass in both shapes; busiest 312k triangles, 81 calls; build 10 MB. preview/ is the full build. They found and fixed: speech bubbles over the bullet buttons, place names over menus, talk and letters, the camera inside a wreck.

## PHOTOREAL PASS (2027-01-01). Newest state here
Before pictures: `node tests/photoreal.mjs <tag> [names]` -> tests/out/pr_<name>_<tag>.jpg at 2x, 22 fixed cameras (GAME=<folder> pictures another build). tests/sheet.py makes contact sheets.
### The ten things that most say "game", ranked (looked at 2x, before any change)
1. People are one doll in nine paint jobs: same body, same painted face, shop-window hands, satin cloth without a fold.
2. Mesas are straight pillars with the same cliff scan stacked six times: pancakes, and no scree at the foot.
3. The Dry and the remembered wear one flat poster colour each, and rags cut with scissors.
4. Biscuit is turned wood: round tubes with visible joints, one colour, no mane or coat.
5. Ground scans are blown up to three times life size: cracks as wide as a boot, sand that is a blurred smear under the feet.
6. Glass dunes: every shard is the same clean six-sided prism.
7. Plants: leaf cards with a knife edge, one even green; the home lawn shows its tile.
8. Light has no bounce or contact: feet float, shaded sides are one flat tint, mist is a grey veil at all distances.
9. Lens: dot pattern of the dithering in every soft background, edges split into red and blue, blooming sun without a disc.
10. Buildings, boats, crates and hats have new, unworn edges; stars are big round dots.

Progress (kept current): people are in (src/folk.js: nine named from ../kit/people, the Dry = drya/dryb drawn many at a time; recipes in tools/recipes.py, built by tools/people.sh, needs PEOPLE_WORK, MH_CLONE, MH_111). The old doll geometry is no longer built (june/dry/coll.sculta unused), the rig and all poses are. Biggest single cause of the "game look" was ours: the blur radius was set to the whole picture (G.dof.set(..., 1)), which laid a grey veil and dot pattern over everything; it is .0065 now. Mesas are made at load time by src/mesa.js. Ground scans at true size, light bounced from the ground (bounce() in look.js), real sun disc, small stars, calmer lens. Next: horse (tools/horse.mjs), cloth and colours of the Dry, leaves, glass, licences, final checks.
Progress 2: horse grown by tools/horse.mjs (body, legs, mane, tail, bags, bedroll; runs from models.sh after pack.mjs), obsidian prisms and apple tree done, felt hats, duster tails start inside the jacket. Next: pose check, low tier, memory, busiest budget, licences, final checks.

Photoreal pass, state at the end (2027-01-01)
- People: 9 named + 2 bodies for the Dry. Rebuild after a change in the kit's hair or skin: `MH_CLONE=.. MH_111=.. PEOPLE_WORK=<scratch> tools/people.sh [ids]`, then `node ../kit/tools/build.mjs .`. Overlay cloth (duster tails, braid, scarves, rags of the Dry) is made in src/folk.js from the body's own girth.
- Textures of all people in memory: 23.6 MB at most (three full sets, chapter 2), 15.9 MB in most play, 13.4 MB or less on low quality (small sets only).
- Fixed cameras: tests/photoreal.mjs (26 pictures with poses and places; `low` is the low quality). Before pictures: tests/out/pr_*_before.jpg.
- dist is 14.98 MB of 15: anything new must replace something.
- Gale: her shirt pokes through her jacket (kit fit); coloured away in folk.js POKE. Real cure is in the kit's cloth step.
- Still a game: hair up close (short solid clumps), the big glass prisms look like stone more than glass, the edge lines and arrows of the play field (kept on purpose), leaves of the jungle (few, large), clean town walls, the horse's simple head.
- Final checks on this build: check.mjs all passed (926 s), controls portrait and land passed, preview = dist. Two earlier runs failed on triangles (up to 345k / 86 draws): mesas now go light beyond 125 m, lod.js aims lower (268k / 53), people out of the picture are skipped under load. Tightest scenes seen after that: 323k / 77 (chapter 4 fight, landscape), 320k / 82 (chapter 6). COST=1 with smoke.mjs or easy.mjs prints what each picture costs.
- tests/out/photoreal_before_after.jpg: 22 pairs. The talk camera chooses its own side, so some talk pairs are not the exact same angle.

### Round 2 (2027-01-01): Juniper, skin in coloured light, rags
- **The duster is one coat** (June, her mother, Gale: `duster: 1` in LOOK, src/folk.js). `fitCoat` takes the kit's jacket in at the waist and slims the sleeves at load time, `DUSTER` gives the jacket the coat's colour and cuts it off under the belt (`CUT` 1.06), `tails` draws the rest: two halves from belt to hem, closed to the seat, then the riding split; belt with two buttons on top.
- **Weights**: the kit's skinning shader skips weights under .002 without rescaling. Far from the world's origin that throws a vertex off by centimetres (spikes and dark blotches on every cloth). `Cloth.v` now drops weights under .006 before normalising. Keep it so.
- Riding (src/rig.js, `this.mount`): knees go outward, the coat's chains are kept outside the horse's barrel, so nothing goes through the saddle flap. The braid's chain is stiffer (it curled up while running).
- **Skin** (`SKINL`): light on skin and eyes is mixed toward its own brightness (34 % skin, 70 % eyes), very red skin is limited, for everybody and every scene. Eye veins are fainter.
- Rags: narrow ridges with dark valleys (`fold`, `dark`), hems with a seam and a light edge, two skirt layers that no longer cross.
- The flash of a hit on named people is a third of what it was (she turned solid white).
- New tools: `tests/june.mjs <tag> [turn face run aim roll hit ride zoom]` (8 pictures each), `tools/pack.py` (people.sh may now rebuild one person; the others stay).
- First check run failed (345k triangles in chapter 4, 334k in chapter 5): distant rags at .38 detail with half the folds, coat grid 30 x 14, src/lod.js target 246e3. Second run: check.mjs all passed (1064 s), controls portrait and land passed, highest 328k triangles / 84 draws, people textures max 23.6 MB, dist 14.99 MB, preview = dist.
- Still weak: the coat top is a little yellower than its skirt in some light; Gale's and the blue woman's hairline is choppy; the horse's hindquarters are lumpy; margins on triangles, draws and size are thin.

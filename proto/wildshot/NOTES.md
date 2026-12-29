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

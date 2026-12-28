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

# LATE POWDER: notes for whoever takes over

## What it is
Third person, about 1926. Ilka Vesely, a clock repairer, finds her brother Tomas stopped in the middle of a wave in the winter garden of the Silberrain. FIRE hangs a shot in the air, SNAP lets it go. Three rooms, one story: winter garden, long gallery with cloakroom, music salon with the head porter, the great clock, four o'clock. The plan and the rules are in BRIEF.md and SURPRISES.md.

## Where things are
| File | What |
|---|---|
| `src/place.js` | the rooms as numbers: walls, doors, furniture, lines of sight, things to use |
| `src/sim.js` | every rule, without a screen (Node can run it). 60 steps a second, seeded |
| `src/story.js` | all words, postcards, ranks |
| `src/main.js` | input, camera, menus, captions, saving, the start and the ending |
| `src/show.js`, `folk.js`, `rig.js`, `walk.js` | people: bodies from the kit, coats, silver, liveries, skeleton, walking |
| `src/world.js`, `look.js` | rooms on screen (one at a time), light, materials, paintings |
| `src/sound.js` | all sound, made in code |
| `tools/rooms.mjs` | builds and bakes the three rooms (4 to 8 minutes; each room is kept by its fingerprint in `tests/out/bake`) |
| `tools/build.mjs` | the everyday build in `dist/` |
| `tools/squeeze.py` | makes the picture layers smaller; run it after the kit's `assets.py` |
| `tools/single.mjs` | the one file `out/late-powder.html` |

On a fresh checkout: `node_modules` is a link to `../kit/node_modules`; `python3 ../kit/tools/assets.py .`, the people pack (see `proto/kit/people`), `python3 tools/squeeze.py`, `node tools/rooms.mjs`, `node tools/build.mjs`, `node tools/single.mjs`.

## Tests
- `node --test tests/*.test.mjs`: the rules, and a robot that knows the rules playing from the garden to four o'clock.
- `node tests/smoke.mjs portrait|land`: the whole game with real touches on the real page.
- `node tests/easy.mjs portrait|land`: a beginner who only does what the picture and the words say. `LOG=1` prints where it is.
- All of them: `node tools/build.mjs`, then from the repo root `node proto/kit/tools/check.mjs proto/latepowder --no-build`. The `--no-build` is needed: the kit's own build makes an old-style script, and this game is an ES module (it waits at the top level, as the shop's one-file form wants).

## What changed after playing
1. **Late powder.** The first rules let a shot fly at once. A robot then finished the whole game in 32 seconds: aim at somebody, FIRE, SNAP. Nobody had to plan. Now a shot needs 2.6 seconds to wake (3.3 in the short visit). That made the title true and made the fun: you leave a line where somebody is going to be.
2. **Doors go one way.** Guards from two rooms at once were unfair on a small screen. Each room is now a chapter, and you save at each door.
3. **A second shift** comes to the gallery through a door you did not expect. **The porter has three watches**: each time he wakes, the music restarts faster.
4. **The beginner robot found four real faults.** With nobody in sight the game said nothing: now an arrow points to the nearest person after 3 seconds. The porter could not be understood: now a sentence and an arrow say "Hush the piano" and then "His back is turned". With help on, one catch led to the next in three seconds: now a guard who has his minute is polite again. And walking sideways with the left thumb turned the camera away from the waiting line: that turn is now much slower while a shot hangs.
5. Two people with the same body in the gallery hid each other (the kit draws one figure per body): the second shift now has twins with their own pose and livery.

## The three passes after the game was complete
**Pass 1, play.** Worst thing: a beginner could neither find the next person nor understand the porter. Changed: the arrow after 3 seconds, the sentences about the piano and the porter's back, a guard who has his minute leaves you alone, slower camera turn while a shot hangs, more time at the winding hole with help on, people turn before they walk.
**Pass 2, picture.** Worst things, in the order found: all staff looked like the same three people (now liveries in three colours, caps, other hair, a real second figure where two share a body); lamp light was green and flat (lamps now stored apart from daylight, warmer); beds without earth (faces were the wrong way round); the cloakroom was an empty box (now a rack with parcels, trunks, hatboxes, coats you can tell apart); **skirting boards, rails and cornices along both long walls were upside down, half of them under the floor** (now right, and much of the "unfinished room" feeling went with it); the mirror, the gong and the garden windows showed the room you had just left (a fresh reflection picture per room now); the title stood with its back to the garden and was blurred (now Tomas in front of the whole glass wall).
**Pass 3, polish.** Keyboard and controller work in all menus with a visible focus; the game buttons fade while a menu is open; doors, ripe shots and crossings are heard; the ending card fits 360 x 800 up to a desktop and tells the truth about being shown out; Pause answers on lifting the finger; fern leaves near the lens dissolve; black fingertip, black specks at wall joints and a red scrap at the back of a white collar are gone.

What is still weakest: eyes look a little too bright in shade; the far floor tiles shimmer a little at low resolution; hair is made of cards and its parting shows in hard sun; the paintings in the gallery are variations of one idea.

## Limits of the kit that we worked around (not changed)
- One figure per body at a time: see `twin` in `src/folk.js`.
- One fingertip of every person is marked as the inside of the mouth and comes out black: corrected at load in `src/folk.js`.
- `check.mjs` builds in the old script form: use `--no-build`.
- CDP touches: with two fingers down, `touchEnd` must name the finger that leaves. `tests/drive.mjs` does this.

## Honest limits
- No real phone and no graphics chip here. Everything was drawn by SwiftShader on the processor. Frame rate on a phone is not known.
- Sound was measured (level and pitch of every effect), not heard.

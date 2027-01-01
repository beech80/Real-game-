# People: how to put a believable person in your game

A recipe (one JSON) becomes a dressed, skinned, animated person who holds up in a talk close-up: 14-20.5k triangles near, about 3k far, three small JPEGs. Proven in `proto/itanswers`; look at `proto/itanswers/tests/out/photoreal_round2.jpg`.

## Steps
1. **Recipe.** Copy the nearest one from `proto/itanswers/people/` to `<game>/people/<id>.json` (`nora` young woman, long hair; `rourke` pinned-up hair, dress with apron; `tom` shirt and braces; `fell` narrow, spectacles, suit; `aske` old and thin; `orsino` old and heavy, hat, moustache).
2. **Make the faces differ.** Small slider values make brothers. Use .5 to 1 on at least four of: `head/*`, `nose/*`, `chin/*`, `cheek/cheek-volume`, `ears/*`, and change `weight` and `age`. Then hairline (`front`, `recede`), brows, `skin.tone`, `skin.blood` (.4 calm, .8 drinker).
3. **Hair** is grown by us (`tools/hair.py`). Keys of `hair`, metres: `comb` part | back | crown | bun; `side` 1/-1 and `at` = the parting; `top`, `frontLen`, `sides`, `back` = lengths; `close`, `high`, `quiffUp` = how far it stands off; `front` (.049 to .062 is normal), `arch` (the hairline opens like a curtain from the parting, .02 for a woman with a side parting), `partline` (skin shows in the parting), `recede`, `sideburn`, `nape`, `peak` = the hairline over the eyes; `fall` = height under which long hair hangs; `aside`, `temple` [out, up, back], `guard` = which way the front is combed (default: back from the face), `edge` and `edgeLen` = how many short thin cards at the edge and how long, `feather` = width of the painted stubble; `wave`, `waveLen`, `curl`, `mess`, `stray`, `dense`, `width`, `segs`. Brows are short cards too: `brows` {cards, long, tall, light, fine: 1 for women, k = painted part under them}. `moustache` {long, wax}, `goatee` {long}. Its colour is set twice: `hair.color` in the recipe (scalp, sRGB) and `looks.<id>.hair` in the game (strands, linear rgb + gloss).
4. **Costume.** `wear[0].paint` puts detail with relief on a garment (`tools/wear.py`): cardigan, collar, rib, placket, buttons, braces, pullover, pocket, square, armband, apron. Solid: `glasses`, `bow`, `cap`, `book`, `hat`; `gloves` = a colour; `wear[0].front` {color} = a shirt front behind an open collar; `thumb` (.55) = how far the thumb lies along the hand. An empty `{}` is enough. Ask: does a stranger know the trade of this person at a glance?
5. **Bones.** Default rest pose `rigs/accomplice.json` (17 bones). Another skeleton: same form, name it in the recipe (`"rig"`).
6. **Build.** `PEOPLE_WORK=/some/scratch proto/kit/people/tools/all.sh <game>` (1 to 2 minutes a person, three at a time); one person: `tools/build.sh <game> <id>`. Needs Python with numpy and Pillow, and two MakeHuman data sets: the repository's data folder (`MH_CLONE`) and the official CC0 system assets pack (`tools/fetch.sh <folder>`, then `MH_111=<folder>/data`).
7. **Show.**
   ```js
   import { createPeople } from '../../kit/people/people.js'; import PEOPLE from '../gen/people.json';
   const P = await createPeople(G, PEOPLE, { looks: { nora: { hair: [.085, .026, .011, 1], eyeLight: 1 } }, lamps: LAMPS, small: quality === 'low' });
   P.begin(); P.add('nora', M, { near: true, talk, look: G.cam.position, face: { brow: .2 }, t, seed: 2, curl: [.5, .5] });  // every frame
   if (G.U.uLow.value) P.setSmall(true);   // slow phone: a quarter of the memory, may be switched at any time
   ```
   `M[0..16]` = world matrix of the bone times the inverse of its rest matrix. Blinks, eye jumps and lips run from `t`.
8. **Talk.** `talk` must fall to 0 when the words are over, or the mouth hangs open: copy `speech()` from `proto/itanswers/src/main.js`. Give each one a face at rest (`MOOD` in `src/cast.js`), something for the hands (`ACTS` in `src/rig.js`) and weight on one leg (`solve`, `sw`).
9. **Light.** The kit's six lamps, sun, sky and shadow light people already. Lamps of your room's own shader: pass the same code as `lamps`, or faces are darker than the wall behind them. The eyes have a small light of their own (`eyeLight`, 0 to 2).
10. **Look, still and moving.** Copy `tests/photoreal.mjs` (long lens on one face), `tests/motion.mjs` (8 frames of talk, idle, walk) and `tests/compare.py`.

## What one person costs
| | near | far |
|---|---|---|
| triangles | 14 100 - 20 500, hair drawn once more for its soft edge | 2 700 - 3 500 |
| draw calls | 2, plus 1 shadow | 1, plus 1 shadow |
| download | about 410 KB in the script, 110 - 150 KB pictures | |
| texture memory | 3.9 MB (`small`: 1.0 MB), plus 1.1 MB once for everybody | same |

Draw only the one who talks near when more than three are in view.

## Traps
- **Always dressed.** `make.py` cuts the body away under the clothes. Never take that out, never picture a body without clothes, not even in a test. Children get full everyday clothes, nothing else.
- **Dirty smears on a face** are the screen-space shadowing: give `createGfx` `aoStep: 4, aoQuant: .0015`.
- **Angry or pained faces:** `rest.brow` above .35, or `smile` below 0, turns to a sneer. Lift `mouth/mouth-angles` and `eyebrows/eyebrows-angle` first. Squint: raise `eyes/eye-scale`, lower `rest.blink`.
- **Doll cheeks:** `skin.blood` above .8. **Sick skin:** more mottling than `skin.py` has now.
- **Hair in the face:** raise `guard`; a hard shelf over the forehead means that hair is combed along the edge: lower `aside`; for long hair that should cover the ears lower `face` (60) and `sweep` (.12).
- **Hands on the chest:** if the forearm vanishes in the body, bring the target forward and give the act a sixth number (elbow depth).
- After changing `tools/hair.py`'s picture, delete `<game>/assets/ppl_strands.jpg` so that it is drawn again.
- MakeHuman skins `middleage_*`, `old_*` and anything uploaded by users are not cleared: do not use them. Its source code is AGPL: read its data with `tools/mh.py`, never copy its code. Write every used file into LICENSES.json (`used.json` in the work folder lists them), plus fflate (MIT).
- No recipe may aim at a real person.

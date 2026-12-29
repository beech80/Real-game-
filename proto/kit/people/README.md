# People: how to put a believable person in your game

A recipe (one JSON) becomes a dressed, skinned, animated person: 9-11k triangles near, about 2.6k far, three JPEGs. Proven in `proto/itanswers`.

## In under an hour
1. **Recipe.** Copy one from `proto/itanswers/people/` to `<game>/people/<id>.json`. Change `age`, `male`, `height`, `weight`, `ancestry`, `face`, `skin.tone`, `hair`, `wear`. Two people should differ in at least: age, hair, brows, head shape, clothes colour.
2. **Bones.** Default rest pose is `rigs/accomplice.json` (17 bones, arms 38 degrees from the body). Another skeleton: write its rest joints in the same form and name it in the recipe (`"rig": "name"`).
3. **Build.** `PEOPLE_WORK=/some/scratch proto/kit/people/tools/all.sh <game>` (about a minute a person, three at a time), or `tools/build.sh <game> <id>` for one. Maps go to `<game>/assets`, models to `<game>/gen/people.json`. Needs Python with numpy and Pillow, and the two MakeHuman data sets: `MH_CLONE` and `MH_111` (see `tools/mh.py`).
4. **Show.**
   ```js
   import { createPeople } from '../../kit/people/people.js'; import PEOPLE from '../gen/people.json';
   const P = await createPeople(G, PEOPLE, { looks: { nora: { hair: [.085, .026, .011, 1] } }, lamps: LAMPS });
   P.begin(); P.add('nora', M, { near: true, talk: 0, look: G.cam.position, t, seed: 2, curl: [.4, .3] });  // every frame
   ```
   `M[0..16]` = world matrix of the bone times the inverse of its rest matrix. Blinking, eye jumps and lips run by themselves from `t`; the body's breathing and weight shift come from your own pose code (`proto/itanswers/src/rig.js` `solve`).
5. **Light.** The six lamps, sun, sky and shadow of the kit light people already. If your room has lamps of its own in the material shader, pass the same code as `lamps` (`proto/itanswers/src/cast.js`), or faces will be darker than the wall behind them.
6. **Look.** `node proto/itanswers/tests/photoreal.mjs <tag> znora` puts a long lens on one face; copy it.

## What one person costs
| | near | far |
|---|---|---|
| triangles | 9 200 - 10 800 (hair drawn once more, soft edge) | 2 550 - 2 950 |
| draw calls | 2, plus 1 shadow | 1, plus 1 shadow |
| download | about 390 KB model in the script, 180-290 KB pictures | |
| texture memory | 8.4 MB with mipmaps, 2.1 MB with `small: true` | same |

Draw only the one who talks near when more than three are in view.

## Traps
- **Always dressed.** `make.py` cuts the body away under the clothes. Never take that out, never picture a body without clothes, not even in a test. Children get full everyday clothes, nothing else.
- **Dirty smears on a face** are the screen-space shadowing reading half-float depth. Give `createGfx` `aoStep: 4, aoQuant: .0015`.
- **Worried or angry faces.** `rest.brow` above .15 looks pained. Lift `mouth/mouth-angles` (.35 to .6) and `eyebrows/eyebrows-angle` (.3) first.
- **Hair is the weak part.** `short01`, `short04` and `ponytail01` hold up close; `short02` reads as a helmet without a hat; `bob01` and `bob02` cover an eye.
- **Women's blouse** needs `grow` .009, `hang` .8 and `shoulders` -.022, or it clings.
- Skins `middleage_*` and `old_*`, and anything uploaded by users, are not cleared: do not use them. Age is painted by `skin.py` from `age`, `lines`, `tired`.
- MakeHuman source code is AGPL. Read its data files with `tools/mh.py`; never copy its code. Write every used file into the game's LICENSES.json (`used.json` in the work folder lists them).
- No recipe may aim at a real person.

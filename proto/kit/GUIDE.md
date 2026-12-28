# Studio kit: how to make a game that looks like a console game on a phone

`proto/kit` is the shared engine (three.js, WebGL2). Look at `proto/kit-demo` first: it is the smallest complete example. A game is a folder `proto/<slug>/`:

| File | What it is |
|---|---|
| `assets.json` | CC0 Poly Haven scans: up to 6 material `layers` and 1-4 captured `skies` (`{"id","rot","exposure"}`). Ids: `https://api.polyhaven.com/assets?t=textures` or `?t=hdris` (prefer `*_puresky` skies). `python3 -I ../kit/tools/assets.py .` packs them into `assets/`. Look at the results before choosing. |
| `models/_lib.sculta`, `models/*.sculta` | All geometry, made in Sculta (never Meshy). Z-up, metres, **+Y forward**; in the game this becomes Y-up, **-Z forward**. `node $SCULTA spec` prints the language. Part names are `<group>_<detail>`; parts merge by group. |
| `models.config.mjs` | Material order, joint pivots, AO radius, `organic` (noise-displaced natural rock), `lod`. `node ../kit/tools/build-models.mjs .` (cached; set `SCULTA=<path>/bin/sculta.mjs`). |
| `src/sim.js` | Pure, seeded rules with no DOM or three.js, so Node tests can play the game. |
| `src/main.js`, `index.html` | Presentation. `node ../kit/tools/build.mjs .` makes `dist/`. |
| `tests/*.test.mjs`, `tests/smoke.mjs` | Rules tests, and a touch test built on `../kit/tests/page.mjs` (`open`, `touch`, `shot`). Stills: `node ../kit/tests/page.mjs . name w h "js"`. Expose `window.__h = { ready, G, snap(), ... }`; `window.__hold` stops the real-time loop so tests can step frames. |

Engine API: read `kit/src/gfx.js` (options at the top of `createGfx`), `glsl.js` (hooks), `audio.js`, `ui.js`, `vec.js`. Main points:
- `G.batch(model, max, { see: 'both'|'main'|'refl', shadow, double })`; every frame `reset()` then `add(matrix.elements, r,g,b, flash, emissive, p1, fade, seed)`. Leave static scenery alone after the first frame.
- `G.fx.sprite` / `G.fx.beam` queue particles each frame (they are soft-edged). `G.lights.push({p,r,c,pr})`: the six highest `pr` win. `G.setSky(a, optsA, b, optsB, mix)` fades between captured skies. `G.dof.set(focus, strength, deadzone, radius)`. `G.grade` holds the colour grade.
- `hooks.plane` is the water/ice/wet-floor pass: `mirror(uv)` = planar reflection, `opq(uv)` = scene behind (rgb, distance), so water has true depth, refraction and shoreline foam.
- `hooks.surf` edits a material per pixel (cracks, snow cover, wetness); `hooks.vert` moves vertices (cloth, sway). `uG0..uG3` are free vec4 uniforms (`G.U.uG0.value`).

## The look bar
Reference: a current Xbox game, not a mobile game. Before calling anything done, look at your own stills and be harsh:
1. One strong light idea per scene, long shadows, deep darks. Never flat, hazy or grey. Check contrast with the HUD hidden.
2. Silhouettes first. Nothing on screen may read as a plain box, cylinder or sphere: bevels, layered parts, trims, seams, damage, small detail at hand scale beside big forms.
3. Characters: believable proportions, layered costume, weight in the animation (anticipation, overshoot, settle), feet that do not slide.
4. Every action answers with light, sound, particles and a small camera move.
5. Foreground, middle and far detail in every shot. Air has particles in it.
6. HUD is minimal, readable at arm's length, and belongs to the world. Each game has its own font pair and colours.
Budget: at most 350k triangles and 90 draw calls a frame, 15 MB download, playable on tier 3.

## Rules
- Original work only: never copy another game's names, characters, levels, art, music or code. Repos may be used if the licence is MIT, Zlib, BSD, Apache-2.0 or CC0; keep the notice.
- No Meshy. No paid services. No loot boxes. No real people or brands.
- Never fake, skip or weaken a test. Say plainly what does not work.
- Do not edit `proto/kit` (others use it): put changes in your own hooks, or report what you need.
- Every asset gets a licence line in `proto/<slug>/LICENSES.json` (`name`, `source`, `license`, `author`, `paths`); the Producer merges them into the registry.
- Do not run git and do not publish: the Producer does both.
- Keep commands under a minute where possible, use at most one browser at a time, and close it.

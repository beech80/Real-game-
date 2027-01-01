# Photoreal people, working notes (newest state on top)

## Round three, hairline, brows, hands (done)
- Source is now the official CC0 pack (fetch.sh). Rebuilt all six: colour maps of Nora, Fell and Orsino differ from the old build by at most 3 of 255 in single pixels, so faces did not change. `used` in parts.json says 'clone' or 'pack'.
- Hairline: rounder temples (`Skull.line`), hair at the front combed back instead of along the edge (`comb_at`, `guard`, `temple`), three rows of thin short cards at the edge, and strands painted on the skin along the combing direction (skin.py, `feather`). `arch` + `partline` = a real side parting.
- Brows: `brows()` in hair.py, 44 to 54 cards each, carried by the face morphs.
- Clothes: the hem strip of the suit's own skirt was the 'broken crease' (dropped in cloth.py); `front` closes the open collar; an ankle strip that shares the hand's map was the 'ragged shoe top' (make.py).
- Thumb turned along the hand in make.py; looser curl in itanswers rig.js (`CURL.rest`, `CURL.walk`). Piano: act `keys` in rig.js, keys and turned-back sheet in tools/rooms.mjs.
- Checks: check.mjs all passed (586 s), controls portrait and land passed; build 13.45 MB; textures 24.2 MB (small 6.3).
- New defaults change the look of any recipe that is rebuilt; function names, file formats and people.js are unchanged.

## Round two, close-ups (done; checks at the end of this block)
- Hair is ours now: `tools/hair.py` grows strands on the skull (class Skull, function comb), recipe key `hair` = cut (comb part|back|crown|bun, lengths, lift, wave, recede). MakeHuman hair is no longer used. One shared map `ppl_strands.jpg`.
- Eyes are drawn by the shader (iris, pupil, white, catchlight), no picture. Colour: `iris` in the recipe.
- Maps per person: a 1024x512 colour, b 512x640 relief (2 channels), o 384 shade; places in `tools/layout.py`. `P.setSmall(true)` switches to quarter memory.
- Costume by paint: `wear[].paint` in the recipe (tools/wear.py: cardigan, collar, rib, pullover, braces, placket, armband, square, pocket, apron, buttons) with relief; solid things: `glasses`, `cap`, `book`, `bow`, `gloves`.
- Talk: main.js `speech()` closes the lips when the words are over; `MOOD` in cast.js is each face at rest. tests/motion.mjs = 8 frames of talk, idle, walk, piano.
- people.json is deflated inside its base64 (tools/build.sh packs, people.js inflates with fflate).
- Checks (end of round two): check.mjs all passed (558 s), controls portrait and land all passed; peak 287,403 triangles, 74 draw calls; build 12.86 MB; people textures 24.2 MB (small 6.3).
- Known weak spots: painted eyebrows have no strands of their own; Nora's side-swept front still reads as a short fringe; far hair is coarse; women's shoe tops are ragged below the hem; skin has no moving wrinkles; lips are five shapes, not real visemes.
- Scratch helpers: scratchpad/people/bld.sh ids..., shot.sh names... (CROP=1 C=4 puts face crops on one sheet s.jpg).
- Licence finding: 1.1.1 files carry an old AGPL header; the clone's LICENSE.md C says all bundled assets are CC0 (same holders, Sept 2020). Clone's plugins/8_asset_downloader/meshAssetSubdirs.py lists the core clothes, hair, brows, lashes, teeth, shoes. Skins named in the clone (apps/compat.py): only young_{african,asian,caucasian}_{female,male}. middleage_*/old_* skins are NOT named there: do not use them; age is painted by us.
- makehuman-assets repo is not reachable from this session.

## State (update as it goes)
- Pipeline, shaders and runtime work; six people built and standing in IT ANSWERS (src/cast.js, src/rig.js `who`). `tools/all.sh <game dir>` builds everyone.
- Dirty smears on faces were the screen AO reading half-float depth: createGfx now takes `aoStep`/`aoQuant` (off by default); set `aoStep: 4, aoQuant: .0015` in any game with close faces.
- Old dolls removed from models.bin and rig.js. LICENSES.json, README, sheet, preview done; check and controls pass. Open: registry entries (licence question first), hair up close, `small` maps for slow phones, commit.

## Licence evidence (producer, 2026-12-29)
- Community LICENSE.md section C: base mesh, targets, textures, clothes (any MHCLO asset), poses and expressions are released under CC0 1.0. Its packaging ships data/hair, data/skins and data/clothes with it.
- The 1.1.1 Ubuntu package's copyright file: data is AGPL-3, with exported characters under CC0 ("MH-output-exception").
- NOT proven: that the 1.1.1 files are byte for byte those of the community asset repository (makehumancommunity/makehuman-assets could not be reached from the cloud).
- Source again: http://archive.ubuntu.com/ubuntu/pool/universe/m/makehuman/makehuman-data_1.1.1-1_all.deb, sha256 881a79c3a6640e2ecc579093f6895d161fd902856504b123ef750e843f4304a7

## Licence settled (producer, 2027-01-01)
The official pack "makehuman_system_assets" (static.makehumancommunity.org/assets/assetpacks/makehuman_system_assets.html) lists its assets as CC0, and its files say "explicitly released as CC0 in september 2020". Compared with the 1.1.1 files used so far: of the seven folders sampled, the clothes, shoes and eyebrow textures are pixel identical; the .mhclo text differs (not studied further). Skins were not compared. The kit now reads this pack (MH_111, tools/fetch.sh); people must be rebuilt from it before release, and LICENSES.json must name it as the source.

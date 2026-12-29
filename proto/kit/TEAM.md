# Working on a game team

1. Read `proto/kit/GUIDE.md`, your game's `BRIEF.md`, `proto/kit-demo/`, then the kit source you use. `proto/helioclast/` is a finished game to learn structure from (input, HUD, menus, tests).
2. Order of work: rules (`sim.js`) with tests; models; first playable; look at stills; story and menus; sound and music; polish passes. Get to playable early, then use most of the effort on the look and feel.
3. **A finished game** has: title screen with a live 3D scene, all chapters with their story, pause, settings (sound, sensitivity or equivalent, quality Auto/High/Low), saved progress, chapter select once reached, an ending with credits, and works in portrait and landscape by touch, plus a keyboard fallback. Respect safe areas (`env(safe-area-inset-*)`). First input starts the audio.
4. **Proof:** Node rules tests pass; a touch smoke test plays the real page with no console errors in portrait 390x844 and landscape 844x390, reaches each chapter and the ending (test hooks may set the state, but input must be real touches for the core verbs); stills of every chapter in both shapes, which you have looked at critically and improved at least three times.
5. **Report to Studio HQ** (the director watches it live). Artifact slug `4e46dee3-eb49-43eb-810c-567e1d43f863`. Load the tools with ToolSearch `select:mcp__claude-artifacts__db_write,mcp__claude-artifacts__db_get,mcp__claude-artifacts__upload_asset`. At each real step (about every 10-15 minutes, not more often):
   - `db_write` with two ops: `merge` `agents/<id>` `{status: "working"|"blocked"|"done", task: "<what you are doing now, plain words, under 70 characters>", progress: <honest 0-100>, t: <epoch ms>}` with `ifVersion` from your last write or a `db_get`; and `set` `log/<id>-<3-digit number>` `{agent: "<id>", text: "<what was just finished, or what went wrong, one plain sentence>", t: <epoch ms>}`.
   - When you have a new still that you are proud of (real game image, no mock-ups): make a JPEG at most 960 px wide, `upload_asset`, then `merge` `{shot: "<opaque_id>"}` into both `agents/<id>` and `games/<id>`.
   - Before starting a new step, `db_list` or `db_get` for orders is not needed: the Producer passes on what the director asks.
   - Report only what is true. If something fails, write that. If HQ does not answer, carry on with the game.
6. Finish with a short report: what is done, test output, what does not work or is weak, download size, triangles and draw calls, and what you would do next. Your work is then reviewed by someone else.

## The surprise bar (director's order: "more interesting and creative")

Good looks and a working loop are not enough. Before you build, write `SURPRISES.md` in your game folder, and meet it in the finished game:

1. **The one-breath test.** The hook in one sentence that makes a stranger say "wait, what?". If the game still works without that idea, the idea is decoration: push it into the rules.
2. **Every chapter changes the rules once,** and has one moment players would tell a friend about. List them. No chapter may be the previous one with more enemies.
3. **The player causes it.** The best moments come from something the player does with the signature mechanic, not from a cutscene.
4. **Cut the first idea.** For each chapter write three ideas, throw away the obvious one, and build the strangest one that is still clear on a phone.
5. **People, not lore.** Characters want something, are funny, and react to what the player just did.
6. **One quiet moment** with nothing to win, that is worth staying for.
7. **Small secrets.** At least five things that reward poking at the world.
8. The first 30 seconds show the hook in play, without a page of text.

## The easy bar (director's order: "more easier to use")

- **Easy is the default** for a new player and can be switched off in settings.
- **One thumb is enough** to get through on Easy. At most one extra button on screen; the game aims, dodges trouble or steers a little for you.
- **No wall of text.** Teach inside play, one short sentence at a time ("Drag your left thumb to fly"), and move on only when the player has done it. Nothing can hurt them during the lesson.
- **Always show the next thing to do** on Easy: an arrow, a glow or a light. After about 25 seconds without progress, offer the next step by itself.
- Prove it with a test like `proto/helioclast/tests/easy.mjs`: a new player using only the easy controls finishes the first chapter.

## The production line (director's order: at least 5-7 games a day, sold through a store)

- **Mix:** each day about 2 big story games and 3-5 small surprises. A small one is a single brilliant idea, 10-20 minutes long, same console look, same tests. Small means short, never basic.
- **Never two alike in a row:** change genre, setting, camera, palette and mood from the last six games in `proto/store/catalog.json`.
- **Order:** idea and BRIEF.md, build, own tests, a critic from another discipline, fixes, tests again, licence records, private artifact, store entry.
- **A game goes in the store list only when** rules tests, an easy-mode test and touch playthroughs in both shapes pass, its stills meet the look bar, and `node proto/store/test.mjs` shows that it starts offline. A day with 3 good games beats a day with 7 weak ones: never lower the bar to hit the number, and report the real count.
- **Store entry:** `node proto/store/capture.mjs <game> cover 1200 675 "<js>"`, three landscape stills as `store/art/<game>-shot1..3.jpg`, an entry at the top of `catalog.json`, `python3 proto/store/icons.py`, `node proto/store/build.mjs <dir>`, then the test.

## Saving tokens (director's order: spend less, never on the graphics)

Where the look comes from: the engine, the scans, the models and the light, all on the player's phone. That costs no tokens. **Never save on:** models of heroes and faces, light, animation, sound, the look review, or any test. Save here:

1. **One command to check:** `node proto/kit/tools/check.mjs <game>` builds, runs every test and prints failures only, with one picture sheet per shape. `--quick` while coding (build and rules). Run the full check at the end of a chapter, not after each edit.
2. **Pictures cost much more than text.** Look at one sheet, then open at most two stills at full size: the weakest ones. Never look at the same picture twice.
3. **Copy, then change.** Start from the closest finished game: touch controls, lesson, settings, save, captions, sound engine, body rig, `tests/drive.mjs`, `tests/easy.mjs`, squeeze tools. Write from scratch only what makes this game itself.
4. **Read parts, not files.** Search, then read the lines you need. Print at most 40 short lines per command.
5. **Make things once.** Reuse scenery, props and crowd bodies through parameters; spend the effort on the one thing players will remember.
6. **Plan first:** BRIEF.md and SURPRISES.md are the plan. Build the signature mechanic, prove it, then one finished chapter, then the rest. No rewrites for taste after a chapter passes.
7. **Hand over early.** When a stage is finished, write ten lines in `NOTES.md` (what exists, where, what is next) so that a fresh teammate can go on without the whole history.

## Two kinds of hands (approved by the director)

- **Lead (best model):** idea, story, signature mechanic, models, faces, light, animation, sound, difficulty, and the critical look at the pictures.
- **Helper (Sonnet, started by the Producer with `model: "sonnet"`):** touch, easy and smoke tests, menus and settings, saves, text fitting, licence records, download size, store entry, and fixing whatever `check.mjs` reports. A helper changes nothing about look, story or difficulty, and never edits a check to make it pass.
- **Hand-over:** the lead stops when the game looks and plays right, writes `NOTES.md` (ten lines: what exists, where, what is missing) and reports. The helper reads only NOTES.md and this file. The Producer reviews the pictures and the diff of tests before a game is listed.

## Controls and real phones

The director's order: "make sure the game controls work" and that games "work smoothly with all the features". So, for every game:

- `node proto/kit/tests/controls.mjs proto/<game> portrait|land` must pass before the director sees it, besides check.mjs. It presses every button, uses two or three wild fingers, turns the phone, interrupts a drag with a call, loses a download, loses the graphics memory and pretends to be a slow phone. Add one line for your game to GAMES in that file (how to step it, and how to see that its stick is pushed); the Producer does this if you may not edit the kit.
- `kit/src/phone.js` does the phone part for you: use `createGfx` and `loop`, and handle `pointercancel` exactly like `pointerup`. A game with its own loop uses `pacer`.
- Never swallow taps for longer than 450 ms after a screen changes, keep every option on the screen in 844x390, and never lay a fixed button over a list.
- Stay under 330k triangles and 85 draw calls: a phone needs the room.

## The order of work (director, 2026-12-28)

"After you are done make sure these games look photorealistic but finish the games first that you are starting."

1. Finish the games already started, start to end: BOLT THIEF, TUMBLEDEEP, IT ANSWERS, NAMETAKER, KNOCKWOOD, WILDSHOT. No new games before that.
2. Then a photoreal pass over every game, one at a time, before and after pictures from the same camera: people first (skin, eyes, hair, cloth, how they move), then light (baked bounce light, contact shadows, true exposure), then surfaces (scans everywhere, wear, dirt, no plain colours), then air and lens. Same limits for triangles, draw calls and size; the phone must stay smooth.
3. Say plainly where a picture still looks like a game, and what it would take.

## Releases

Check and build a game for the site in a clean git worktree of the committed work (kit/node_modules and kit/cache linked, the game's ignored folders copied), never in the shared folder: another team's unfinished engine or game changes would go out with it. For the site, start from the files that are live and change only this game's.

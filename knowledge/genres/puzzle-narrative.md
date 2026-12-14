---
tags: [genre, puzzle-narrative]
aliases: [Puzzle & Narrative Adventure, Puzzle Adventure, Walking Sim]
genre_id: puzzle-narrative
kit: Unreal/REAL/Plugins/GenrePuzzleNarrative/
prototype: Unreal/REAL/Content/Prototypes/PuzzleNarrative/ (grey-box map) and proto/genres/puzzle-narrative/ (Godot or ThreeDog first)
status: module written; kit not started; prototype not started
---

# Puzzle & Narrative Adventure

> Players come here to understand something: a mechanism, a mystery, a person. The studio must master two things that fail in opposite ways. Puzzles must be provably solvable by logic the game has already taught (no moon logic), and stories must respond to choices without exploding into unshippable branches. Both need a net under them: a layered hint system so nobody is stuck for good, and a state model that can never soft-lock.
> Every system in this file is data-driven and reusable across games, never hard-coded for one game.

## Player fantasy
"I am clever, and the world is worth understanding." The player notices a pattern, forms a theory, tests it and is right. The story is something they uncover and shape, never something that happens at them. They are never punished for curiosity and never left with nothing to try.

## Core loop
- Moment to moment (seconds): observe an object or space, interact, see an immediate and legible reaction (light, sound, motion), update a theory.
- Session (minutes): a puzzle or scene arc of 5 to 15 minutes: notice, experiment, insight, solve, a story beat as the reward, a journal entry.
- Long term (hours): a chapter structure of 8 to 20 hours at most for full-price titles. Each chapter introduces one new rule, combines it with earlier rules, then pays it off in the story. Collectibles and the journal make progress visible and re-readable.

## Must-have systems
| System | Data (schema) | UE5 features | Proof test |
|---|---|---|---|
| Puzzle framework: a puzzle is a set of typed state variables, interactables that change them, a solved predicate, and a solution list. Supports multi-step and parallel sub-puzzles. | `genre_puzzle-narrative_puzzle.schema.json` (also reuses `interactable.schema.json`) | Data Assets for puzzle definitions, StateTree or a plain state machine for puzzle phases, Enhanced Input, Gameplay Tags for state keys | Solver test: a headless solver explores the state graph from the start state and must reach the solved predicate. Reports shortest solution length, count of dead ends and any unreachable solved state. |
| Solution proof and soft-lock detector: BFS or DFS over the declared state space, including every item pickup, drop and combination. | same schema (`solutions`, `irreversible` flags) | Editor-time commandlet (C++) running the same logic as the shared Python reference | CI fails if any puzzle has zero solutions, any reachable state with no path to solved (a dead state), or an irreversible action without a warning or a reset. |
| Persistent state and save: every puzzle, door, item and flag in a single serializable world-state dictionary. | `genre_puzzle-narrative_worldstate.schema.json` | SaveGame, Gameplay Tags, Data Layers for state-driven level changes | Save and load at every puzzle step in an automated walkthrough; the resulting state hash must match the pre-save hash. |
| Hint system: ladder of hints per puzzle (see below), driven by stuck detection. | `genre_puzzle-narrative_hints.schema.json` | Data Assets, Subsystem for the stuck timer, Common UI for the hint panel | Simulated player bot that makes no progress for N seconds must receive hint 1 at the configured time, hint 2 only after the next interval, and the final hint always reaches the solution. |
| Branching narrative: a graph of beats with conditions on world state, choices, and consequences that set flags. Includes reconvergence nodes. | `genre_puzzle-narrative_story.schema.json` | StateTree or custom graph runtime, Data Assets, Sequencer for authored cutscenes, Localization (String Tables) | Graph validator: no orphan beat, every choice reachable, every ending reachable, every flag read has a writer. A random-walk bot plays 10,000 paths and must always reach an ending. |
| Environmental storytelling tools: a story-beat actor (props, decals, audio log, light) placed from data, with a "discovered" trigger and a spoiler-safe ordering rule. | `genre_puzzle-narrative_envbeat.schema.json` | Actor with Gameplay Tags, Data Layers, Sequencer, Niagara for subtle cues, Lumen lighting cues | Level validator: every beat sits inside a space the player can reach before the beats that depend on it; every beat has a sightline and an interaction or look-at trigger. |
| Journal and collectibles: automatic entries when a fact is learned, re-readable, with a clue map. Collectibles are never required for the main path. | `genre_puzzle-narrative_journal.schema.json` | Data Assets, Common UI, SaveGame | Test: every journal entry's unlock condition is reachable; the journal contains enough facts to resolve every puzzle (a puzzle whose key fact is optional fails). |
| Accessibility for puzzles: colour-independent signalling, adjustable time, skip with consequence-free fallback. | `genre_puzzle-narrative_access.schema.json` | Common UI, Enhanced Input remapping, audio cues for every visual signal | Automated screenshot run in three colour-vision filters; a puzzle needing colour alone to distinguish states fails. |

### The hint ladder (hint system detail)
Each puzzle has a ladder, authored as data. [Defaults, director to confirm.]
1. **Nudge** (after [3 min] without progress): points attention to the relevant area ("Something about the lamps feels incomplete.") No solution content.
2. **Concept** (after [+3 min]): names the rule that applies ("Light travels in straight lines.").
3. **Method** (after [+3 min]): describes what to do without exact values ("Try moving the mirror until the beam hits the door.").
4. **Answer** (on explicit request only, never automatic): shows or performs the solution. Marked in the journal as "assisted" without penalty or shame.
The player can always request the next rung at any time; the timers only offer it. Stuck detection counts progress by state-variable change and new facts, not by time alone, so exploring is never mistaken for being stuck. The hint never spoils unrelated puzzles.

## Common pitfalls
- **Moon logic**: a solution that depends on an unstated or arbitrary rule (combine item A with item B because the designer thought it funny). Fix: every solution step must be justified by a fact the player has been shown; the proof file records that fact (`justified_by`).
- **Pixel hunting and hidden-object dead ends**: the key interactable is too small or unlit. Fix: interact highlights, a "look around" aid, and a sightline test.
- **Soft locks**: consuming a key item, or closing a door behind you, with no way to recover. Fix: the solver's dead-state check; an undo or reset per puzzle.
- **Backtracking tedium**: forced round-trips with no new content. Fix: fast-travel inside a chapter, items carried automatically.
- **Hints that spoil too early or never help**: Fix: ladder with tested timers and a bot test.
- **Branch explosion**: every choice splits the story. Fix: "bottleneck and branch" structure; choices change flavour, flags and a few outcomes; reconverge on shared beats.
- **Choice without consequence, or consequence without notice**: Fix: a "the world remembers" cue so players see their choices land.
- **Walls of text and lore dumps**: Fix: max [60 words] per journal entry or log; voice acted logs capped at [45 s].
- **Cutscene lock-in**: the player cannot skip or reread. Fix: skip, a replay in the journal, and subtitles.

## AAA quality bar
Measurable targets. Values in [brackets] are the director's to confirm.
- **Solvability**: 100% of puzzles have at least one solution found by the solver; 0 dead states; 0 puzzles whose key fact is optional.
- **No moon logic**: every solution step has a `justified_by` reference to a fact discoverable before the step. A reviewer from another discipline attempts blind playtests; target [at least 80%] of playtesters solve each puzzle without the final hint (answer rung), and [at least 95%] with all rungs up to method.
- **Stuck rate**: [fewer than 5%] of playtest sessions pause on a single puzzle for over [15 min] without having used the hint ladder.
- **Hint latency**: hint panel opens within [100] ms of request; no hint reveals more than its rung allows (reviewed by a tester).
- **Narrative integrity**: 100% of endings reachable; every choice either has a visible consequence by the end of the chapter or is explicitly marked as flavour in the data.
- **Input latency**: interaction response (highlight, sound) within one frame of input at 60 fps; [100] ms to the first visible reaction.
- **Frame rate**: 60 fps performance mode, 30 fps quality mode (see targets).
- **Saves**: autosave at every state change that matters; reload at any step reproduces state exactly; zero lost progress in the soak test.
- **Accessibility**: every visual signal has a non-visual or non-colour twin; subtitles with speaker names and size options; text size from [100% to 200%]; remappable controls; no timed puzzle without an off switch; photosensitivity safe.
- **Localization**: all text in String Tables; test pass with [pseudo-localization at +40% length].

## Reference games (principles only)
| Game | Principle studied | What we never copy |
|---|---|---|
| The Witness | Teach a rule wordlessly through a sequence of small, safe puzzles, then twist it | The island, panel designs, audio logs or puzzle layouts |
| Portal series | A new mechanic introduced, combined, then used in an escalating test chamber, with in-world voice for guidance | The portal device, GLaDOS, test chambers or dialogue |
| Return of the Obra Dinn | Deduction from evidence with a confirmation rule (the game only confirms correct sets) | The ship, the book, the 1-bit look or the characters |
| Outer Wilds | Knowledge as the only progression: facts logged in a ship's computer, usable in any order | The solar system, the loop, the characters or the ship log layout |
| What Remains of Edith Finch | Environmental and interactive vignettes that carry story through play | The house, family or vignettes |
| Disco Elysium | Choices and thoughts that change the story's texture, with failure that is interesting | Characters, skill names, dialogue or setting |
| Telltale-style episodic choice games | Choices that signal "they will remember this", with reconvergence | Any characters, plots or dialogue |
Never copy characters, stories, worlds, levels, art, music, names or trademarks.

## Performance targets
Per platform: 60 fps performance / 30 fps quality unless stated. Puzzles and narrative are light on simulation, so budget goes to lighting and atmosphere.
| Platform | Frame rate | Frame-time budget (ms): game / render / GPU | Memory | Load time |
|---|---|---|---|---|
| PC (mid-spec [director to confirm]) | 60 / 30 | 4 / 5 / 7 at 60 fps | [8] GB | [under 15 s] cold, [under 5 s] for chapter transitions |
| Console | 60 / 30 | 4 / 5 / 7 | per-platform budget | [under 15 s] |
| Mobile and web spin-off | see [[mobile-web]] | | | |
- Puzzle logic tick under [0.5] ms per frame for the largest puzzle (stress test with 200 state variables).
- The hint system and journal add [no more than 0.1] ms per frame and [under 5] MB.

## Tests that prove each system
- **Unit**: puzzle predicate evaluation; world-state serialization; hint ladder timing; condition evaluator for narrative graphs.
- **Solver and graph proofs**: all puzzle files run through the solver; all story graphs through the validator; run on every change in CI. Shared test vectors (`knowledge/schemas/test_vectors.schema.json`) hold the expected shortest solution length and the dead-state list for each puzzle, so the Godot or ThreeDog prototype and the UE version agree.
- **Functional (UE Automation or Gauntlet)**: scripted walkthrough of the prototype from start to finish; save and reload at each step; hint bot; random-walk narrative bot of 10,000 paths. BLOCKED here for Unreal (no UE install); the Godot or ThreeDog prototype runs the same vectors here.
- **Perf**: frame and memory capture on the grey-box map and the most complex room. BLOCKED here.
- **Soak**: 4 hours of automated play with random interactions; no soft lock, no memory growth over [5%].
- **Human playtests**: blind solve rate and stuck rate (from the targets). Humans decide; agents only report the data.

## Specialists
Index of ids from `knowledge/genres/index.json`.
- [[puzzle-designer]] Puzzle Designer (design) [LATER: prototype]. **The studio has no existing Puzzle Designer; this role is being added** (index.json id `puzzle-designer`). It owns puzzle framework data and solution proofs and is genre-agnostic, so it also serves [[roguelike]], [[stealth]] and [[platformer]] puzzle rooms.
- [[hint-system-designer]] Hint System Designer (design) [LATER: prototype]. Owns hint ladders.
- [[interactive-narrative-designer]] Interactive Narrative Designer (design) [LATER: prototype]. Owns branch graphs and environmental story beats.
Existing studio roles that also work here: [[game-designer]] (feature specs), [[dialogue-systems-engineer]] (graph runtime, when the [[rpg]] module is active), [[quest-systems-engineer]], [[lighting-mood-specialist]] (readable focal lighting), [[audio-scare-designer]] (spatial cues, in dark or suspense stories).

## Systems kit: GenrePuzzleNarrative
- **Plugin layout**: `Unreal/REAL/Plugins/GenrePuzzleNarrative/` with `Source/GenrePuzzleNarrativeRuntime` (puzzle state machine, world-state subsystem, hint subsystem, narrative graph runtime, journal subsystem) and `Source/GenrePuzzleNarrativeEditor` (puzzle solver commandlet, story graph validator, dead-state report, graph viewer). C++ classes (planned): `UPuzzleDefinition` (Data Asset), `UPuzzleSubsystem`, `APuzzleInteractable`, `UHintSubsystem`, `UNarrativeGraph`, `UNarrativeRunner`, `UJournalSubsystem`, `AEnvironmentalBeatActor`. Blueprint bases: `BP_PuzzleInteractable`, `BP_EnvBeat`, `WBP_Journal`, `WBP_HintPanel`.
- **JSON schemas**: `knowledge/schemas/genre_puzzle-narrative_puzzle.schema.json`, `..._worldstate`, `..._hints`, `..._story`, `..._envbeat`, `..._journal`, `..._access`. Engine-neutral, Z-up, metres.
- **Unreal MCP toolsets (Python) and Agent Skills**: a puzzle-scaffold toolset (spawn interactables from puzzle JSON, through the gateway's data spawn tool), a beat-placement skill, a grey-box puzzle room skill. All through `python -m studio.gw`; none of them can run here. BLOCKED here.
- **Status**: nothing built; the kit starts from the shared puzzle JSON and the Godot or ThreeDog solver.

## Starter prototype (5 to 10 minutes)
- **Where**: Godot or ThreeDog first at `proto/genres/puzzle-narrative/`, then a grey-box map at `Unreal/REAL/Content/Prototypes/PuzzleNarrative/` (BLOCKED here).
- **Minute by minute**: (0-1) a single room with three lamps and a door; player flicks a switch and sees one lamp react. (1-4) two puzzle steps: a light-direction rule is taught safely, then combined with a second rule. (4-5) the player is deliberately left stuck on step 3; the hint ladder is offered. (5-7) the solved puzzle unlocks a story beat (an environmental scene plus one journal entry). (7-9) a two-choice dialogue changes a flag, shown by a visible change in the room, then both branches reconverge. (9-10) the journal is opened and the clue map is shown.
- **What it proves**: the puzzle state machine, solver, hint ladder, branching graph, environmental beat and journal all run from data.
- **Automated tests**: solver finds the solution and proves no dead states; a bot with no input receives all hint rungs on schedule; a random-walk bot reaches both endings; save/load round trip at every step.
- **Performance capture**: frame times over a 10-minute loop. In the cloud container only the prototype runs; Unreal numbers are BLOCKED.

## Content recipes
1. **A puzzle**: write the puzzle JSON (state, interactables, solved predicate); run the solver; add `justified_by` facts; author the hint ladder; place interactables in the grey box (Unreal MCP spawn BLOCKED here); test with a blind playtest.
2. **A story beat**: write the beat (who, where, what the player sees, what they can infer); place props with MifBlender or Fab assets (Blender not installed here; Fab and Meshy disabled until access); light with a focal pool (see [[lighting-mood-specialist]]); add a journal fact; record the beat in the registry for licensing.
3. **A branching scene**: write a graph with bottlenecks; set flags; add a "world remembers" cue; validate reachability; pass to localization.
4. **A hint ladder**: draft three rungs from nudge to method; test with a person who has not seen the puzzle; adjust timers; add the optional answer rung.
5. **A collectible**: choose a fact it teaches; make it never required; add to the journal's collection page; check no collectible is missable permanently (or add a catch-up).
Sculta (GPL-3.0) is a pipeline tool only and is never bundled. Every asset needs a license record in `knowledge/asset-registry/registry.json`.

## Blending
- **[[horror]]**: dread plus puzzles. Conflict: timers and threats vs. calm reasoning. Resolve: threat only pauses or pressures, never blocks logical deduction; a safe-mode toggle.
- **[[stealth]]**: puzzle-like infiltration. Conflict: failure states vs. exploration. Resolve: checkpoint after each solved sub-puzzle.
- **[[rpg]]**: quest and dialogue systems overlap; reuse the dialogue and quest runtimes, keep puzzle proofs separate.
- **[[platformer]]**: physical puzzles. Conflict: skill vs. logic. Resolve: logic puzzle gates, skill optional.
- **[[roguelike]]**: procedural puzzles. Conflict: proofs vs. randomness. Resolve: generate from seeds and run the solver at generation time; reject unsolvable seeds.
- **[[rhythm]]**: pattern puzzles tied to music; keep timing forgiving.
- **[[vr-xr]]**: physical puzzles in hands; comfort and reach rules apply.
- **[[mobile-web]]**: short-session puzzle packs; touch-first controls.

## Licensing and ethics
- Real brands, music and celebrities need licenses from the director. Voice actors need contracts through the director.
- Puzzle concepts cannot be copied from a specific game's layout or distinctive mechanic; references are for feel only. Classic public-domain logic (sliding tiles, sequence locks) is fine, with a note in the decision log.
- No loot boxes; no pay-to-win; no paid hints that make the game harder to finish without paying; monetization never targets children (children's games are free or premium only). Hints are always free.
- Story beats are approved by the director before release. Sensitive themes need an explicit content-note and a skip option.

## Open questions for the director
1. Target audience and age range, which decides violence, theme and monetization limits.
2. Platform priority (PC, console, mobile, VR).
3. Hint timers: confirm [3 min / +3 min / +3 min] or choose per game.
4. Ending count: single, a few, or many (cost grows with branches).
5. Voiced or text-only narrative (voice cast needs a budget and licenses).
6. Is the first game a walking sim, a puzzle-box, or a point-and-click?

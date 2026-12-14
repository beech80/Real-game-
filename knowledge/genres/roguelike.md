---
tags: [genre, roguelike]
aliases: [Roguelike, Roguelite, Roguelike / Roguelite, Deckbuilder roguelite]
genre_id: roguelike
kit: Unreal/REAL/Plugins/GenreRoguelike/
prototype: Unreal/REAL/Content/Prototypes/Roguelike/ (grey-box map) and proto/genres/roguelike/ (Godot or ThreeDog first)
status: module written; kit not started; prototype not started
---

# Roguelike / Roguelite

> Roguelikes are games of variation and mastery: each run is a new puzzle assembled from a seed, and the player's knowledge, not just their stats, grows between runs. To reach AAA quality the studio must master reproducible seeded generation, item and upgrade pools whose synergies are discoverable, meta-progression that rewards without breaking balance, and automated simulation that proves the whole thing is balanced across thousands of runs. Every system in this file is data-driven and reusable across games, never hard-coded for one game. The core of this genre (generators, pools, simulation) is engine-neutral and runs headless here; Unreal verification is BLOCKED because Unreal is not installed in this container.

## Player fantasy
"This time I'll find the build that breaks the game, and I'll earn it." The player makes meaningful choices under uncertainty, discovers a synergy that feels like their own invention, and loses a run knowing exactly what they would change.

## Core loop
- Moment to moment (seconds): move, fight or solve, and pick up. The action is tight and readable, and every hit and pickup has instant feedback.
- Session (minutes): one run of [20 to 45 minutes]: enter a generated floor, clear rooms, choose from item or upgrade offers, face a boss or gate, die or win. The run ends with a summary of stats and unlocks.
- Long term (hours): meta-progression (unlocks that add options, not raw power), mastery of builds, harder modifiers, daily seeds and leaderboards, run history analysis.

## Must-have systems
| System | Data (schema) | UE5 features | Proof test |
|---|---|---|---|
| Seeded procedural levels | `genre_roguelike_levelgen.schema.json`: room templates (size, doors, tags), graph rules (critical path, branches, secrets), difficulty curve by depth, constraints (min and max counts) | PCG graph with seed input, Data Assets, World Partition off for small floors, seeded random streams (`FRandomStream`) | Seed test: same seed gives byte-identical layout across [1,000] runs and across platforms; every generated floor is solvable (path from start to exit) over [100,000] seeds |
| Separate random streams | `genre_roguelike_rng.schema.json`: named streams (layout, loot, combat, cosmetics), derivation from master seed | `FRandomStream` per stream, no global random in gameplay | Test: consuming extra combat rolls does not change layout or loot of later floors |
| Item and upgrade pools with synergies | `genre_roguelike_items.schema.json`: item, tags, rarity weight, stack rule, requirements; `genre_roguelike_synergies.schema.json`: tag pairs and set bonuses, caps | Gameplay Ability System effects and Gameplay Tags, Data Assets, Data Tables | Data validation: no item references missing tags; no uncapped multiplicative stack above [limit]; each tag has at least [3] items |
| Offer logic (fairness) | `genre_roguelike_offers.schema.json`: weights, pity rules, duplicates, reroll rules, "never offer nothing useful" | Subsystem with seeded streams | Simulation: probability of a run with zero viable offers in a floor under [0.1%] |
| Meta-progression | `genre_roguelike_meta.schema.json`: currencies, unlock tree, cost, effects (option unlocks, minor stat tiers with cap) | Save game subsystem, Common UI | Simulation: a player with all unlocks wins at most [X pp] more than a fresh player with equal skill; no required unlock for the first win |
| Run history and stats | `genre_roguelike_history.schema.json`: seed, build, per-floor events, cause of death, time | Save game, analytics events (local first; cloud adapters disabled until access) | Round-trip test; history file replays to the same final state |
| Daily seeds | `genre_roguelike_daily.schema.json`: seed derivation from UTC date and version, modifiers, rules for leaderboard validity | Seed derivation function; leaderboard adapter DISABLED until access | Test: all clients derive the same seed and layout; seed independent of locale or platform |
| Balance simulation harness | `genre_roguelike_sim.schema.json`: bot policies, run count, report metrics (win rate, build distribution, item pick rate, time) | Headless Unreal commandlet (BLOCKED here) and engine-neutral runner (runs here) | Runner produces report from [10,000] runs; same seed gives same report |
| Permadeath and run flow | `genre_roguelike_flow.schema.json`: death, retire, resume, modifiers (ascension), pause rules | Save game, GameMode state machine | Test: crash and resume mid-run reproduces state; no dupe via quit |

## Common pitfalls
- Randomness that feels unfair: stacked bad luck, no safe start. Use pity rules and guaranteed minimums.
- One dominant build: the simulator will show a pick rate above [35%] or a win rate far above the mean. Cap, nerf, or buff alternatives.
- Dead items: items that are never picked. Track pick and win-contribution.
- Opaque synergies: the player cannot tell why something worked. Show tags and bonus popups.
- Meta-progression as power creep that trivializes early game. Prefer sideways unlocks.
- Non-reproducible bugs: global RNG calls make seeds drift. Use named streams.
- Generation that sometimes produces unsolvable or boring floors. Validate every generated floor.
- Slow restarts: more than [5 s] from death to a new run kills the loop.
- Daily seeds that differ across platforms by floating-point or iteration order. Use integer RNG and sorted collections.
- Pay-to-win meta: never sell power. Cosmetics only, for adults.

## AAA quality bar
Values in [brackets] are the director's to confirm.
- Every run feels different but fair: at least [200] distinct layouts per depth tier, and [95%] of simulated runs by a competent bot should have at least one viable build path by floor 2.
- Determinism: same seed, same version, same platform class gives identical layout, offers and enemy spawns; cross-platform identical for integer-driven content.
- Balance: across [10,000] simulated runs per patch, no item above [35%] pick rate when offered, no build above [+15 pp] win rate over the median build of the same skill bot, win rate of the standard bot between [10% and 40%] at base difficulty.
- Discoverable builds: every synergy has a visible cue; [80%] of playtesters can describe one synergy they discovered.
- Restart speed: new run in [3 s] from death screen; load under [5 s].
- Input latency: one frame.
- Accessibility: assist options (damage reduction, slower enemies, skip modifiers), colorblind-safe rarity, readable text, remappable controls, daily seed alternative without leaderboards.
- Run history: complete and queryable.

## Reference games (principles only)
| Game | Principle studied | What we never copy |
|---|---|---|
| Hades | Narrative meta-progression, readable action, build variety from gods | Its characters, story, art, boons |
| Slay the Spire | Synergy discovery, readable choices, deck pools | Cards, characters, names |
| Dead Cells | Fast restarts, branching levels, weapon variety | Its items, enemies, levels |
| The Binding of Isaac | Item synergy depth, seeded runs | Its items, imagery, themes |
| Spelunky | Seeded levels with fairness rules, learnable hazards | Its levels, characters |
| Risk of Rain 2 | Scaling build power and co-op synergy | Its items, survivors |

Never copy characters, stories, worlds, levels, art, music, names or trademarks.

## Performance targets
Per platform: 60 fps performance and 30 fps quality unless stated.
- Level generation: under [200 ms] on PC and [500 ms] on console, done during loading or async; no frame hitch above [8 ms] in play.
- Frame time: game thread [6 ms], render [5 ms], GPU [12 ms] at 60 fps.
- Memory: [<= 6 GB] on console; item and pool data under [50 MB].
- Load: new run under [5 s].
- Simulation throughput: engine-neutral runner at least [1,000 runs per minute] per core; Unreal commandlet BLOCKED here.
- Daily seed: generation identical and under [1 s].

## Tests that prove each system
- Unit: RNG streams, generator constraints, pool validation, synergy caps, offer fairness.
- Property tests: for [100,000] seeds, every floor is solvable, within size bounds, with required rooms present.
- Determinism: golden hashes for [100] seeds stored in test vectors (`knowledge/schemas/test_vectors.schema.json`) run in Godot and Unreal builds alike.
- Simulation: [10,000] to [100,000] run balance report per change; fail the gate if a threshold in the quality bar is broken.
- Functional (UE automation, BLOCKED here): run flow, save and resume, PCG generation in PIE.
- Perf: generation time capture; frame capture on densest room.
- The headless prototype and simulation run here; Unreal PIE, packaging and perf are BLOCKED here.

## Specialists
- [[procedural-run-designer]] [LATER: prototype]: generators, seed tests.
- [[synergy-build-designer]] [LATER: prototype]: item pools, run simulations.
- Existing studio roles: [[systems-designer]], [[level-designer]], [[gameplay-engineer]], [[prototyper]], [[qa]], [[ui-ux-designer]], [[audio-designer]].

## Systems kit: GenreRoguelike
- Plugin layout: `Unreal/REAL/Plugins/GenreRoguelike/` with Runtime module `GenreRoguelike` (classes: `URunSubsystem`, `URunSeed`, `UNamedRandomStreams`, `ULevelGenerator`, `UItemPoolSubsystem`, `USynergyEvaluator`, `UMetaProgressionSubsystem`, `URunHistoryStore`) and Editor module `GenreRoguelikeEditor` (generator preview, pool tables, balance report viewer). Blueprint bases: `BP_RunGameMode`, `BP_RoomTemplate`, `BP_ItemPickup`.
- Engine-neutral simulator in `proto/genres/roguelike/` (reads the same JSON as Unreal).
- Schemas in `knowledge/schemas/genre_roguelike_*.schema.json`: levelgen, rng, items, synergies, offers, meta, history, daily, sim, flow.
- Unreal MCP toolsets (Python, through `python -m studio.gw`) and Agent Skills: generate N floors from seeds, run balance simulations, export reports, grey-box room templates. UE steps BLOCKED here.

## Starter prototype (5 to 10 minutes)
A 3-floor run with 8 room templates, a mini-boss, 30 items in 4 tag families and 6 synergies, a meta unlock screen and a daily seed button.
- Minute 0 to 2: start a run from a seed; combat and pickup loop.
- Minute 2 to 6: floor 1 and 2; choose upgrades; notice a synergy popup.
- Minute 6 to 8: boss; die or win; run summary.
- Minute 8 to 10: spend meta currency; start the daily seed and see the same layout as a second client.
Proves: seeded generation, pools, synergies, meta, history, daily seed.
Automated tests: [10,000]-run simulation report, seed golden hashes, solvability property test, save and resume test. Performance capture of generation time. Build first in Godot or ThreeDog at `proto/genres/roguelike/`, then in Unreal at `Unreal/REAL/Content/Prototypes/Roguelike/` (BLOCKED here).

## Content recipes
1. Room template: grey-box, doors and tags in data, validate counts, run solvability test.
2. Item: data row with tags, effect, rarity; icon from Unreal Canvas or approved art; run the balance sim; license record for art and audio.
3. Synergy: define tag pair, bonus, cap, popup text; sim check on pick rate.
4. Boss or elite: pattern data, phase tuning, test run.
5. Modifier or ascension: data row, difficulty sim.
MifBlender and Sculta for modular kits; Blender not installed here (BLOCKED); Fab and Meshy disabled until access.

## Blending
- [[stealth]], [[shooter]], [[platformer]], [[rpg]]: the moment-to-moment is borrowed; conflict of authored level design versus generated; resolve with templates that guarantee readable routes.
- [[strategy]]: deckbuilders and tactics roguelites; conflict of deterministic lockstep versus seeded randomness; resolve with named streams.
- [[survival]]: seeded survival runs; conflict between persistence and resets; resolve with a meta layer only.
- [[multiplayer-scale]]: shared daily seed and leaderboards; conflict of cheating and offline play; resolve with server-side validation of run replays (adapters disabled until access).
- [[puzzle-narrative]]: narrative meta; conflict of fixed story beats with random order; resolve with a story event queue.

## Licensing and ethics
No loot boxes; no pay-to-win; monetization never targets children. Randomized in-run items are earned through play, never sold. Real brands, music and likenesses need director-provided licenses. Gambling imagery and mechanics (slot machines, casino themes with real-money mechanics) are excluded. Leaderboard and cloud services are disabled until the director grants access.

## Open questions for the director
- Target run length [20 to 45 minutes] and platforms?
- Meta-progression style: sideways unlocks only, or capped power tiers?
- Co-op in runs?
- Daily seed leaderboards (needs an online adapter, disabled until access)?
- Permadeath severity and assist options?
- Is "Add-on B (live events)" desired for seasonal seeds? It does not exist in the studio yet: this is a gap.

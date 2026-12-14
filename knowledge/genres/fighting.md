---
tags: [genre, fighting]
aliases: [Fighting, Fighter, Platform Fighter, Versus]
genre_id: fighting
kit: Unreal/REAL/Plugins/GenreFighting/
prototype: Unreal/REAL/Content/Prototypes/Fighting/ (grey-box map) and proto/genres/fighting/ (Godot or ThreeDog first)
status: module written; kit not started; prototype not started
---

# Fighting

> Fighting games are a duel of reads at 60 frames per second. Players invest hundreds of hours because the rules are exact: every move has published frame data, every input is honored, and every loss is the player's own. The studio must master a deterministic fixed-tick simulation, frame data as the single source of truth, an input system with buffers and motion grammar, rollback netcode that feels offline, and balance proven by automated matchups.
> Every system in this file is data-driven and reusable across games, never hard-coded for one game.
> Unreal Engine is not installed in this container: UE builds, PIE, Replay, packaged netcode tests and Gauntlet runs are **BLOCKED** here. The simulation core is plain code with no engine dependency, so it can be built and tested here in Python/Godot/ThreeDog first.

## Player fantasy
"My skill decides the match." Mastering a character, reading the opponent, punishing a mistake and landing a hard-earned combo. Training builds mastery; ranked play proves it.

## Core loop
- Moment to moment (seconds): neutral spacing, a read, a hit or block, a confirm into a combo or a defensive escape.
- Session (minutes): best-of-3 rounds, adjust to the opponent, rematch; or a training session on one problem.
- Long term (hours): learn a character's move list and matchups, climb ranks, learn all matchups, enter tournaments and replay review.

## Must-have systems
Schemas live in `knowledge/schemas/genre_fighting_*.schema.json` (to be written by the kit task; none exist yet).

| System | Data (schema) | UE5 features | Proof test |
|---|---|---|---|
| Deterministic fixed-tick simulation at [60] Hz with integer/fixed-point math (no floats in the sim, no engine physics, no wall clock, seeded RNG) | `genre_fighting_sim.schema.json` (tick rate, stage bounds, gravity, pushbox sizes) | Custom C++ module outside of `UWorld` tick, driven by a single accumulator on `GameInstance`; no Chaos in sim | `Fighting.Determinism.Hash`: two runs and two platforms on the same input log produce identical per-frame state hashes for 10 000 frames |
| Hitboxes, hurtboxes, pushboxes, throw boxes as per-frame data, with priority and trade rules | `genre_fighting_framedata.schema.json` | Data Assets, Editor visualizer (debug draw) | `Fighting.Boxes.Overlap`: table of 200 box pairs with expected hit/block/whiff/trade results, tolerance 0 |
| Frame data tables: startup, active, recovery, hitstun, blockstun, hitstop, advantage, cancel windows, damage, meter, knockback | same | Data Assets, DataTable import from JSON (data stays in `knowledge/data`) | `Fighting.FrameData.Consistency`: advantage on hit/block equals (stun - remaining frames) for every move; no move with zero recovery without a rule |
| Input buffer, motion inputs, command grammar (quarter circle, charge, dash, double-tap), SOCD cleaning, leniency windows | `genre_fighting_inputs.schema.json` | Enhanced Input (device layer only); sim consumes a packed per-frame input word | `Fighting.Input.Motions`: 500 recorded sequences parse to the expected commands; a motion completed within [10] frames is accepted; buffered input of [4-6] frames before recovery end fires on the first possible frame |
| State machine per character (idle, walk, jump, attack, hit, block, knockdown, throw tech) with cancel rules | `genre_fighting_character.schema.json` | Data Assets, optional StateTree for training dummies only (not for the sim) | `Fighting.State.Reachability`: every state is reachable and every state can exit |
| Rollback netcode: save/restore sim snapshot each tick, input delay plus prediction, rollback up to [8] frames, resim in under [1] ms/tick budget | `genre_fighting_netcode.schema.json` (delay frames, max rollback, snapshot size) | Custom transport via sockets; keep Iris out of the sim; Online Subsystem disabled until access | `Fighting.Rollback.Equivalence`: with simulated latency of 0 to [150] ms RTT, jitter [15] ms and [2]% loss, both peers' state hashes match at frame N and match an offline run of the same inputs |
| Training mode: frame data overlay, hitbox display, record and playback dummy, input display, reset positions, save states | `genre_fighting_training.schema.json` | Common UI, UMG/Slate overlay, Enhanced Input | `Fighting.Training.Overlay`: displayed frame data equals table for every move; dummy playback is bit-identical to the recording |
| Replays: input log plus initial state plus version, deterministic playback, seek | `genre_fighting_replay.schema.json` | Sim-level replay (not UE Replay system for sim truth; UE Replay system only for camera or spectating) | `Fighting.Replay.Roundtrip`: replay of 100 recorded matches ends in the identical final hash |
| Ranked matchmaking: rating, region and ping bands, rematches, disconnect rules | `genre_fighting_ranked.schema.json` | Online Subsystem (disabled until access); see [[multiplayer-scale]] | `Fighting.Ranked.Sim`: simulation of 10 000 players converges to correct ordering within [2]% rank error; no match above the ping cap |
| Balance by data: matchup simulation with bots, win-rate matrix | `genre_fighting_balance.schema.json` | Headless run of the sim (commandlet) | `Fighting.Balance.Matrix`: every character's win rate against the field is in [45%, 55%] and every pair in [35%, 65%] in bot play (bot-limited; human data supersedes) |
| Camera, round and game rules, meter, super moves, UI | `genre_fighting_rules.schema.json` | Camera rigs, Common UI | `Fighting.Rules.RoundFlow`: timer, KO, double KO and draws give the expected state |

## Common pitfalls
- Using floats, engine physics or `DeltaTime` in the sim: breaks rollback and cross-platform determinism.
- Gameplay code reading render state (animation pose) to decide hits: hitboxes must come from data, animation follows data.
- Animation that ignores frame data: the move looks slower than the frames; author animation to hit startup and active frames.
- Input latency creep from engine tick order, vsync, triple buffering and display pipeline.
- Hitstop and screen shake applied in render only; hitstop is part of the sim.
- Balancing by feel: use data and matchup bots, then humans.
- Snapshots too large: rollback of 8 frames per tick must fit the budget; design state as flat POD structs.
- Unbounded infinite combos and unblockables; tools should detect them.
- Training mode as an afterthought; it is half of the game's retention.

## AAA quality bar
Values in [brackets] are the director's to confirm.
- Frame-perfect determinism: identical state hash on every platform and build for the same inputs (0 tolerance).
- Rollback online that feels offline at [150] ms RTT: no visible teleporting at up to [150] ms, rollback depth at most [8] frames, no more than [1] visible correction per round on a [100] ms link.
- Input latency: button to first frame of animation response at most [3] frames (50 ms at 60 Hz) end to end on target hardware; sim input to on-screen at most [2] frames of display chain.
- Locked 60 fps in all modes; the sim never skips a tick; resim cost under [1] ms for one tick, under [8] ms for a full 8-frame rollback.
- Readability: hitbox view in training matches visual; clear hit sparks, block indicators and frame advantage feedback.
- Accessibility: remappable and simplified controls option (assist inputs that stay data-driven and unranked unless the director allows), colorblind-safe player colors, visual cues for audio, input display.
- Every character balanced through data and matchup tests in CI.

## Reference games (principles only)
| Game | Principle studied | What we never copy |
|---|---|---|
| Street Fighter 6 (Capcom) | Readable frame data, training tools, accessible modes | Characters, moves, art, music, name |
| Guilty Gear Strive (Arc System Works) | Rollback quality, stylized presentation within a fixed sim | Characters, art style, music |
| Tekken 8 (Bandai Namco) | 3D movement and deep move lists with frame data | Characters, move lists, stages |
| Super Smash Bros. (Nintendo) | Platform fighter readability and shared rules across characters | Characters, items, franchise |
| Skullgirls (Lab Zero) | Training mode depth, unlimited-combo detection | Characters, assets |
| GGPO (Tony Cannon) | The rollback concept (public concept; own implementation) | Code, name |

Never copy characters, stories, worlds, levels, art, music, names or trademarks.

## Performance targets
Plan targets, unmeasured here; verify on a UE workstation (BLOCKED here).

| Platform | Frame rate | Frame-time budget (game / render / GPU) | Memory | Load time |
|---|---|---|---|---|
| PC mid | 60 locked (no 30 mode for competitive; quality mode off in ranked) | 16.6 ms: sim 1.0 (plus 8 ms worst rollback burst), game 3.0, render 4.0, GPU 10.0 | [4] GB RAM, [3] GB VRAM | Under [5] s to a match |
| Console current-gen [director to confirm] | 60 locked | Same | per platform cert | Under [5] s |
| Web/Godot/ThreeDog prototype | 60 | 16.6 ms total | Under [500] MB | Under [3] s |

Sim tick: [60] Hz fixed, decoupled from render by an accumulator; maximum [8] catch-up ticks per frame. Snapshot size target: under [8] KB per tick per match.

## Tests that prove each system
- Unit (runnable now in the prototype): frame data consistency, box overlap table, input parser vectors (`knowledge/data` test vectors per `test_vectors.schema.json`), determinism hash.
- Replay round-trip over 100 recorded matches and a fuzzed input corpus.
- Rollback harness with a simulated network (latency, jitter, loss, reordering): two instances compared per frame by hash. The harness runs now on the prototype; the UE version is BLOCKED here.
- Matchup simulation: all pairs, 1 000 matches each, with scripted bots; win-rate matrix report in CI.
- Gauntlet (BLOCKED here): packaged build, 2 clients over a network conditioner, 30-minute soak with no desync.
- Perf captures (BLOCKED here): Unreal Insights frame time over the worst-case rollback.
- Input latency measure with a high-speed camera or photodiode on a hardware rig (human task).

## Specialists
Tags from `knowledge/genres/index.json`.
- [[frame-data-designer]] Frame Data Designer, [LATER: prototype]: frame data tables, hitbox data.
- [[rollback-netcode-engineer]] Rollback Netcode Engineer, [LATER: vertical_slice]: rollback layer, determinism tests.
- [[combo-movelist-designer]] Combo & Move-List Designer, [LATER: prototype]: move lists, combo routes.
- [[character-balance-lead]] Character Balance Lead, [LATER: alpha]: matchup simulations, balance changes.
- [[training-mode-designer]] Training Mode Designer, [LATER: vertical_slice]: training mode, frame data overlay.
- Existing studio roles: [[game-designer]], [[gameplay-engineer]], [[network-engineer]], [[animator]], [[ui-ux-designer]], [[qa]], [[performance-engineer]], [[audio-designer]].
- [[combat-designer]]: a genre-agnostic role being added to the studio (it does not exist yet); here it advises on hit feel and combo rules while the five specialists own the data.

## Systems kit: Genre Fighting
- Plugin `Unreal/REAL/Plugins/GenreFighting/`: Runtime module `GenreFighting` (`FFightSim` pure C++ core with fixed-point types and no UObject dependencies, `FFightSnapshot`, `FFightInputWord`, `UFightMatchSubsystem` bridging to the engine, `UFightRollbackSession`, `UFightTrainingController`); Editor module `GenreFightingEditor` (frame data editor, hitbox visualizer, move validator). Blueprint bases: `BP_FightCharacterView` (view only), `BP_FightHUD`.
- JSON schemas in `knowledge/schemas/genre_fighting_*.schema.json` (sim, framedata, inputs, character, netcode, training, replay, ranked, balance, rules).
- Unreal MCP toolsets (Python): import frame data and generate Data Assets, spawn a stage and camera, capture box overlays. Agent Skills: "import fighter from data", "run determinism check", "balance matrix report". UE parts BLOCKED here.

## Starter prototype (5 to 10 minutes)
Grey-box in `Unreal/REAL/Content/Prototypes/Fighting/` and the first pass in `proto/genres/fighting/` (ThreeDog 2D plane first).
- Minute 0 to 2: training room with two grey boxes; move set of 8 normals, 1 fireball-style projectile, 1 throw, block.
- Minute 2 to 5: frame data overlay on; record dummy; punish a block string.
- Minute 5 to 8: best-of-3 versus a scripted bot.
- Minute 8 to 10: replay playback and a simulated-latency rollback demo with the debug view.
Proves: fixed-tick sim, boxes, frame data, buffer, training overlay, replays, rollback equivalence.
Tests: determinism hash, boxes table, input vectors, replay round trip, rollback harness at 150 ms RTT. Perf capture: frame time plus worst rollback burst (UE BLOCKED here).

## Content recipes
1. Character: write the character JSON with state machine and move list; fill frame data rows; validate with the consistency test; author animation to match startup and active frames (Blender and MifBlender BLOCKED here: Blender not installed); import to UE, bind view to sim state; license record for all assets.
2. Move: add a frame data row, hitbox per active frame, cancel window, input; run the box and consistency tests; check in training mode.
3. Stage: grey-box width and walls; blast zones if a platform fighter; background in Fab (disabled until director grants access) or generated.
4. Combo route: record in training; verify as data; run the infinite-combo detector.
5. Balance patch: edit data only; run the matchup matrix; compare to the previous matrix; changelog.

## Blending
- [[shooter]]: hero shooters or arena fighters need hitscan versus the box model; keep the fighting sim fixed-tick and put any ranged attacks in boxes.
- [[platformer]]: platform fighters share movement tuning ([[traversal-movement-designer]]); but the sim must use fixed-point, not Character Movement.
- [[rpg]]: story-mode progression can sit outside the sim; characters' unlocks never change competitive frame data.
- [[multiplayer-scale]]: ranked and matchmaking share services; the rollback layer stays separate from Iris replication.
- [[roguelike]]: run-based brawler modes; the same sim with seeded RNG.
Conflict: physics-driven combat versus deterministic rules. Resolve by using data-driven fixed-point physics in the sim and using Chaos only for cosmetic effects.

## Licensing and ethics
Real brands, characters, athletes, music and celebrities need licenses from the director; fighter names, stage names and move names must be original. No loot boxes; no pay-to-win (no purchasable stat advantages in ranked); monetization never targets children (cosmetics-only DLC for adult titles, children's titles free or premium only). Violence rating decided by the director.

## Open questions for the director
1. Fighting subgenre and camera: 2D, 2.5D, 3D, or platform fighter first?
2. Is [60] Hz and a [150] ms rollback target the right bar? Is crossplay in scope?
3. Roster size at launch and a balance-patching policy?
4. Assist or simplified control scheme allowed in ranked?
5. Is ranked online in scope given Online Subsystem is disabled until access?

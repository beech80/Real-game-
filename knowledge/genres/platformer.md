---
tags: [genre, platformer]
aliases: [Platformer, Action-Adventure, 3D Platformer, Character Action, Metroidvania]
genre_id: platformer
kit: Unreal/REAL/Plugins/GenrePlatformer/
prototype: Unreal/REAL/Content/Prototypes/Platformer/ (grey-box map) and proto/genres/platformer/ (Godot or ThreeDog first)
status: module written; kit not started; prototype not started
---

# Platformer & Action-Adventure

> Platformers and action-adventures are about the joy of moving well and the satisfaction of overcoming a challenge that was taught, not explained. Players feel mastery in the first thirty seconds and keep feeling it as abilities, levels and bosses raise the bar. The studio must master tight and tunable character movement, a camera that never fights the player, combat with readable timing and hit feel, level design that teaches without text, and bosses that are fair and spectacular.
> Every system in this file is data-driven and reusable across games, never hard-coded for one game.
> Unreal Engine is not installed in this container: Character Movement Component, Gameplay Ability System, camera rigs and UE perf captures are **BLOCKED** here. Movement presets, level pacing data and boss logic can be authored and tested here in Godot/ThreeDog first.

## Player fantasy
"My character moves exactly as I intend and every new ability opens the world." Mastering jumps and combos, discovering secrets, defeating a boss through pattern learning and a clean run.

## Core loop
- Moment to moment (seconds): run, jump, dodge, strike; read the next platform or enemy; land the move.
- Session (minutes): traverse a section with a teaching beat, a challenge, a rest and a reward; a checkpoint; perhaps a mini-boss.
- Long term (hours): gain abilities that unlock new routes (metroidvania) or move options, collect upgrades, beat bosses, return to earlier areas with new skills, optional mastery challenges (time trials, no-hit).

## Must-have systems
Schemas live in `knowledge/schemas/genre_platformer_*.schema.json` (to be written by the kit task; none exist yet).

| System | Data (schema) | UE5 features | Proof test |
|---|---|---|---|
| Character movement with tuning presets: jump arc (height, apex time, fall gravity multiplier), air control, variable jump height, coyote time, input buffering, ledge forgiveness, acceleration and turn rules | `genre_platformer_movement.schema.json` (presets: floaty, snappy, heavy, with units in metres, seconds) | Character Movement Component (custom movement modes), Enhanced Input, Data Assets for presets | `Platformer.Move.JumpArc`: for each preset, jump height within [2]% of data and apex time within [1] frame at 60 Hz; `Platformer.Move.Coyote`: a jump pressed up to [6] frames after leaving a ledge succeeds, [7] frames fails; `Platformer.Move.Buffer`: a jump pressed up to [6] frames before landing fires on the landing frame |
| Frame-rate independent movement (fixed sub-step for movement) | same | CMC sub-stepping, fixed tick option | `Platformer.Move.FrameIndependence`: jump apex height at 30, 60, 120 fps agrees within [1]% |
| Climbing and traversal set: ledge grab, mantling, wall slide and jump, ladders, ropes, swinging, gliding, dash, ground pound, grind rails | `genre_platformer_traversal.schema.json` | CMC custom modes or Mover plugin (study), Gameplay Tags, Smart Objects for climb points | `Platformer.Traversal.Reach`: bot reaches every authored target using only abilities unlocked at that point (see pacing graph) |
| Combat combos: light and heavy chains, cancels, air combos, dodge and parry windows, hit stop, enemy roles | `genre_platformer_combat.schema.json` | Gameplay Ability System, Gameplay Cues, Animation Montages with notifies | `Platformer.Combat.Combos`: combo graph has no dead ends; cancel windows in frames match data; hit stop duration within 1 frame |
| Lock-on and target selection | `genre_platformer_camera.schema.json` (lock-on cone, switch rules, break distance) | Enhanced Input, camera rigs (custom camera modes or Camera Rigs plugin), Spring Arm | `Platformer.LockOn.Switch`: with 5 enemies in a test arena, flick-switch picks the expected target in 100% of 200 cases; lock-on breaks on occlusion beyond [1.0] s |
| Camera that never fights the player: collision-safe, automatic framing, look-ahead, manual override, fixed-angle sections authored by volumes | `genre_platformer_camera.schema.json` | Camera rigs, Spring Arm with probe channel, Camera Modifiers | `Platformer.Camera.Clip`: automated run of the level with a bot, 0 frames with the player occluded for more than [0.3] s and 0 near-plane clips |
| Abilities and unlocks (gating by ability, key, or flag) with a dependency graph | `genre_platformer_abilities.schema.json` | Gameplay Ability System, Gameplay Tags, Data Layers | `Platformer.Abilities.Graph`: no soft locks: every gate is reachable with abilities obtainable before it; checked by a solver |
| Checkpoints and respawn: autosave, near hazards, minimal repetition | `genre_platformer_checkpoint.schema.json` | Save Game, Gameplay Tags | `Platformer.Checkpoint.Distance`: no segment between checkpoints longer than [90] s of expected play; respawn in under [2] s; save round trip exact |
| Collectibles and secrets: currency, items, hidden areas, completion tracking | `genre_platformer_collectibles.schema.json` | Data Assets, Save Game, World Partition for big maps | `Platformer.Collectibles.Persistence`: collected state survives save/load; count matches the level data |
| Boss framework: phases, attack patterns with telegraphs, arena rules, health gates, fail and retry | `genre_platformer_boss.schema.json` | StateTree, Gameplay Ability System, Sequencer for intros | `Platformer.Boss.Fair`: every attack has a telegraph of at least [0.5] s (tunable per difficulty) and at least one dodge window; bot with perfect inputs beats the boss, a stationary bot does not |
| Level pacing and teaching beats: introduce, practice, twist, test, rest; no text tutorials | `genre_platformer_pacing.schema.json` | Level tools, World Partition, PCG optional | `Platformer.Pacing.Beats`: every new mechanic has an introduction beat in a safe space before a test beat; rest beats at least every [3] challenge beats |
| Difficulty and assist options: slow time, extra health, invincibility, skip platforming section (unranked) | `genre_platformer_assist.schema.json` | Game User Settings, Gameplay Effects | `Platformer.Assist.Applied`: each option alters only its data and is recorded; completion remains possible on all |

## Common pitfalls
- Using default Character Movement values: floaty, imprecise; tune per preset and test in a measured test course.
- Coyote time and buffers hidden or inconsistent between jump and attack.
- Camera automation that fights input: auto-rotating when the player is steering. Camera yields to the player after any manual input for [1.5] s.
- Depth perception in 3D: weak shadows or no ground marker cause missed jumps; add a blob shadow, decal or ring.
- Combat without hit stop, sound or camera cue; feel dies.
- Invisible walls and unclear ledges; mark grabbable surfaces consistently.
- Gating that soft-locks the player (one-way drops without the needed ability); run a solver.
- Boss attacks with no telegraph, or health bar padding.
- Text tutorials in place of level design.
- Long runs after death: repetition punishes learning.

## AAA quality bar
Values in [brackets] are the director's to confirm.
- Tight, responsive movement: input to visible response within [1] frame; jump input to leaving the ground at most [2] frames (animation anticipation never delays the physics unless the preset says so); movement identical at 30, 60 and 120 fps within tolerance.
- Camera that never fights the player: no occlusion over [0.3] s, no motion that reverses against stick input, manual camera responds within one frame, rotation speed and invert options.
- Levels that teach without text: playtests show [80]% of new players use a new mechanic correctly on the first test beat without prompts (UI prompts only as an accessibility option).
- Frame rate: 60 fps performance, 30 fps quality; no hitches on streaming (World Partition) and no frame over [33] ms in combat.
- Hit feel: hit stop, camera kick, sound and VFX within the same frame as the hit event.
- Boss fairness: each attack has a readable telegraph; death-to-retry in under [5] s.
- Accessibility: assist options, remappable controls, hold/toggle, reduced screen shake, high contrast outlines for platforms and hazards, colorblind-safe hazard cues.

## Reference games (principles only)
| Game | Principle studied | What we never copy |
|---|---|---|
| Super Mario Odyssey / Super Mario 64 (Nintendo) | Movement as the toy; levels as playgrounds with teaching | Characters, worlds, moves as authored, music |
| Celeste (Maddy Makes Games) | Assist options, coyote and buffer forgiveness, short retry loops | Characters, story, levels |
| Hollow Knight (Team Cherry) | Metroidvania map and ability gating, boss pattern readability | Characters, world, art, music |
| Devil May Cry 5 / Bayonetta (Capcom, PlatinumGames) | Combo depth, cancels, style feedback | Characters, moves, music |
| God of War (2018) (Santa Monica Studio) | Camera and lock-on in close combat; unbroken shot | Characters, story, weapons |
| Prince of Persia: Sands of Time / Ori and the Blind Forest | Fluid traversal and readable rhythm | Characters, art, levels |
| Sekiro (FromSoftware) | Posture/parry timing windows and boss telegraphs | Bosses, world, art |
| Ratchet & Clank: Rift Apart (Insomniac) | Traversal plus weapon variety and camera work | Characters, weapons, art |

Never copy characters, stories, worlds, levels, art, music, names or trademarks.

## Performance targets
Plan targets, unmeasured here; verify on a UE workstation (BLOCKED here).

| Platform | Frame rate | Frame-time budget (game / render / GPU) | Memory | Load time |
|---|---|---|---|---|
| PC mid | 60 performance, 30 quality | 16.6 ms: game 5.0 (movement and combat under [1.5] ms), render 4.5, GPU 11.0 | [8] GB RAM, [6] GB VRAM | Under [10] s level load, respawn under [2] s |
| Console current-gen [director to confirm] | 60 / 30 | Same | per platform cert | Under [10] s |
| Web/Godot/ThreeDog prototype | 60 | 16.6 ms total | Under [1] GB | Under [4] s |

Movement tick: fixed sub-step [120] Hz for the movement solver; animation at render rate; combat hit detection at most [0.5] ms per frame for [20] active hitboxes.

## Tests that prove each system
- Unit tests (runnable now in the prototype): jump arc math per preset, coyote and buffer frame tests, frame-rate independence at 30, 60, 120 fps, combo graph validation, ability dependency solver, checkpoint spacing, pacing beat validation. Test vectors in `knowledge/data/` following `test_vectors.schema.json`.
- Bot tests: traversal reachability bot and boss bot (perfect and idle), camera occlusion over a recorded path (prototype now; UE BLOCKED here).
- UE automation (BLOCKED here): `Platformer.Move.*`, `Platformer.Camera.Clip`, `Platformer.Boss.Fair`.
- Perf captures (BLOCKED here): Unreal Insights in combat and streaming sections.
- Soak (BLOCKED here): 60-minute traversal bot with save/load every 5 minutes, no soft locks, no memory growth over [2]%.
- Human playtests: first-30-seconds feel, teaching comprehension without text, camera complaints, boss fairness.

## Specialists
Tags from `knowledge/genres/index.json`.
- [[traversal-movement-designer]] Traversal & Movement Designer, [LATER: prototype]: movement presets, traversal set.
- [[combat-designer]] Combat Designer, [LATER: prototype]: combo data, enemy roles, hit-feel tuning. **The studio has no existing Combat Designer; it is being added as a genre-agnostic role (index.json id `combat-designer`) used by every combat genre; this module extends its scope to platformer and character action.**
- [[level-pacing-designer]] Level Pacing Designer, [LATER: prototype]: pacing graphs, teaching beats.
- [[boss-designer]] Boss Designer, [LATER: vertical_slice]: boss framework data, boss phases.
- Existing studio roles: [[game-designer]], [[gameplay-engineer]], [[animator]], [[level-designer]], [[vfx-artist]], [[audio-designer]], [[ui-ux-designer]], [[technical-artist]], [[qa]], [[performance-engineer]].

## Systems kit: Genre Platformer
- Plugin `Unreal/REAL/Plugins/GenrePlatformer/`: Runtime module `GenrePlatformer` (`UPlatformerMovementComponent` extending CMC with presets, coyote and buffer, `UPlatformerTraversalComponent`, `UPlatformerComboComponent`, `UPlatformerLockOnComponent`, `UPlatformerCameraRig`, `UPlatformerAbilitySet`, `APlatformerCheckpoint`, `UPlatformerBossController`); Editor module `GenrePlatformerEditor` (jump arc visualizer, preset comparer, pacing graph viewer, boss phase editor). Blueprint bases: `BP_PlatformerCharacter`, `BP_Checkpoint`, `BP_Boss`.
- JSON schemas in `knowledge/schemas/genre_platformer_*.schema.json` (movement, traversal, combat, camera, abilities, checkpoint, collectibles, boss, pacing, assist).
- Unreal MCP toolsets (Python): spawn a movement test course from data, apply a preset, run a reachability bot. Agent Skills: "movement test course", "boss arena grey-box". UE parts BLOCKED here.

## Starter prototype (5 to 10 minutes)
Grey-box in `Unreal/REAL/Content/Prototypes/Platformer/` and the first pass in `proto/genres/platformer/` (ThreeDog 3D or Godot).
- Minute 0 to 1: a wordless tutorial room: run, jump over a gap, shown by level geometry only.
- Minute 1 to 3: jump arc and coyote tuning room with a preset switcher (floaty, snappy, heavy) for tuning.
- Minute 3 to 5: new ability (double jump or dash) introduced in a safe room, practiced, twisted, tested.
- Minute 5 to 7: combat arena with 3 enemy roles; lock-on; 3-hit combo.
- Minute 7 to 10: mini-boss with 2 phases, a checkpoint before it; collectible count and completion.
Proves: tuned movement, camera, combat, ability gating, checkpoints, boss.
Tests: jump arc and coyote vectors, frame independence, ability solver, boss bot, camera occlusion run. Perf capture: frame times in the arena (UE BLOCKED here).

## Content recipes
1. Movement preset: set height, apex time, fall multiplier, coyote and buffer frames; run the jump arc test; compare in the test course; playtest.
2. Level section: define teaching beat sequence in pacing data; grey-box; add checkpoints; run reachability and spacing tests; polish with Fab assets after access is granted (disabled until then).
3. Enemy: pick a role (rusher, ranged, shield, heavy), telegraph timing, hit reactions; ability set in GAS.
4. Combo: define the chain, cancel windows and hit stop; run the graph test; tune in a practice room with a hit-feel checklist.
5. Boss: write phases and attacks with telegraphs; arena grey-box; run the boss bots; add a Sequencer intro (BLOCKED here for UE).
6. Character art and animation: MifBlender and Blender (BLOCKED here: Blender not installed), animation notifies for hit frames and cancel windows; license record for every asset.

## Blending
- [[stealth]]: stealth action reuses traversal; conflict: camera control for peeking versus platforming; resolve by context camera modes.
- [[fighting]]: platform fighters need a fixed-point sim; share move-list grammar and frame data via [[combat-designer]] but keep CMC out of the competitive sim.
- [[rpg]]: action RPG progression on top; keep movement presets fixed regardless of stats to protect feel.
- [[puzzle-narrative]]: puzzles gate routes; share the ability dependency solver.
- [[roguelike]]: roguelite platformers need seeded room generation; keep teaching beats in hand-authored rooms.
- [[shooter]]: third-person shooting overlaps lock-on and camera; prefer aim assist from the shooter module.
- [[horror]]: action horror uses the combat framework with scarce abilities.
Conflict: physics-driven traversal versus precise authored movement. Resolve with kinematic movement for the player and physics only for props and cosmetics.

## Licensing and ethics
Real brands, music and voices need licenses from the director; no mascots or moves that resemble existing franchises. No loot boxes; no pay-to-win; monetization never targets children (children's titles are free or premium only). Avoid designs that exploit with timers or streak pressure on children.

## Open questions for the director
1. Which subgenre leads: 3D platformer, character action, or metroidvania?
2. Camera: fixed 2.5D, free third-person, or a mix?
3. Default movement preset feel: floaty, snappy, or heavy?
4. Are assist options and a skip-section feature acceptable for the brand?
5. Is the boss framework needed at the vertical slice, and how many bosses at launch?

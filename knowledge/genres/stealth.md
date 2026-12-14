---
tags: [genre, stealth]
aliases: [Stealth, Stealth action, Immersive sim]
genre_id: stealth
kit: Unreal/REAL/Plugins/GenreStealth/
prototype: Unreal/REAL/Content/Prototypes/Stealth/ (grey-box map) and proto/genres/stealth/ (Godot or ThreeDog first)
status: module written; kit not started; prototype not started
---

# Stealth

> Stealth is the genre of outsmarting people who are trying to find you. The player plans, watches, tests and acts. The studio must master one promise: AI behavior the player can read, predict and exploit, so that every failure feels earned and every success feels clever. That demands a perception model with clear feedback, spaces built for several solutions, and tools that combine systemically. Every system in this file is data-driven and reusable across games, never hard-coded for one game. Unreal Engine is not installed in this container, so every UE step is planned here and BLOCKED for verification.

## Player fantasy
"I am the shadow in the room, and I choose how this goes." The player observes patrol patterns, finds a route, uses a tool in a way the designers did not script, and slips out, or chooses to fight on their own terms. Being spotted is a recoverable story beat, not a punishment.

## Core loop
- Moment to moment (seconds): watch a guard's cone and sound radius, time a move, crouch or stay in shadow, take a step, throw a distraction, take down a target or hide. Detection meter, footstep ring and light gem respond within one frame.
- Session (minutes): scout a space (observe, mark, plan), pick a route or tool, execute, adapt when something goes wrong (alert, search, return to normal), reach the objective and exit.
- Long term (hours): new tools and gadgets, new AI types (dogs, cameras, heavies), harder spaces, optional challenges (ghost, no-kill), replays with different solutions.

## Must-have systems
| System | Data (schema) | UE5 features | Proof test |
|---|---|---|---|
| AI sight | `genre_stealth_perception.schema.json`: vision cones (angle, range, near and far fidelity), detection rate curve by distance, posture and light, peripheral rules | AI Perception sight sense, custom sight query with light level input, StateTree | Deterministic test: fixed positions give detection time within [0.05 s] of data; same result across 100 runs |
| AI hearing and noise | `genre_stealth_noise.schema.json`: noise event types (footstep per surface and speed, impact, door, gunshot, tool), loudness radius, falloff, occlusion rules | AI Perception hearing sense with `ReportNoiseEvent`, physical materials for surface audio | Unit test: every noise type produces the radius in data; occlusion reduces by data factor |
| Alert states | `genre_stealth_alert.schema.json`: states (unaware, suspicious, searching, alerted, combat, returning), thresholds, decay, per-archetype timers | StateTree, Gameplay Tags, shared blackboard of last known position | State machine test: all transitions legal; no state stuck for more than [60 s] without input |
| Light and shadow detection | `genre_stealth_light.schema.json`: light level thresholds, shadow cover values, dynamic light sampling method | Lumen-lit scenes; per-player light probe sample (cheap scene-capture or analytic sampling; test cost), Sequencer for test sweeps | Capture test: player in a measured light zone returns expected level band; matches the HUD light gem |
| Detection feedback | `genre_stealth_feedback.schema.json`: HUD elements (cone indicator, meter, sound ring), audio stingers, barks, accessibility alternatives | Common UI, MetaSounds, Niagara | UX test: [90%] of playtesters can state why they were detected |
| Distractions and tools | `genre_stealth_tools.schema.json`: tool, noise or light effect, radius, duration, AI response, count | Gameplay Ability System, Smart Objects (interactions), Niagara | Interaction matrix test: every tool versus every AI archetype has a defined outcome |
| Takedowns | `genre_stealth_takedown.schema.json`: types (silent, lethal, non-lethal), range, angle, time, noise, body handling | Gameplay Ability System, Motion Warping, Enhanced Input | Functional test: takedown from legal angles works; illegal angles are refused with feedback |
| Patrols and investigation | `genre_stealth_patrol.schema.json`: routes, wait points, schedules, investigation behavior (go to last noise, search radius, call for help, give up time) | StateTree, EQS, Smart Objects, Navigation | Simulation: every patrol loops without getting stuck over [1 hour] simulated; investigation ends within data time |
| Checkpoints and save scumming support | `genre_stealth_saves.schema.json`: quicksave policy, autosave triggers, checkpoint rules, ghost and no-save challenge flags | Save game subsystem, Data Layers for checkpoint states | Test: quick-save and load restore AI state, noise state and tool counts exactly |
| Systemic interaction layer | `genre_stealth_interactions.schema.json`: properties (flammable, conductive, noisy, breakable) and rule table | Gameplay Tags, Chaos, Smart Objects | Matrix test: each rule has an authored example; combinations tested via automation |

## Common pitfalls
- Invisible rules: AI sees the player through unclear conditions. Fix with visible cones in debug, consistent thresholds, tutorials.
- Cheating AI that knows where the player is without reason. Use last-known-position and honest searches.
- One-solution spaces. Require at least 3 routes or methods per space (see bar).
- Instant detection with no warning window. Use a meter with a minimum time.
- Over-sensitive light systems: light level flicker causing unfair detections. Smooth over [0.2 s].
- Patrols that desync after alert, leaving guards frozen. Test return-to-patrol from every state.
- Save scumming turning the game into trial and error. Offer checkpoint-based modes, and design for fast retries.
- Hearing through walls without feedback. Show sound rings and occlusion.
- Bodies and tool effects that break AI (guard falls through floor). Test combinations.
- Difficulty by AI buffs only: instead widen options and information.

## AAA quality bar
Values in [brackets] are the director's to confirm.
- Fair detection: minimum time-to-detect from first sight to alerted [1.0 s] at maximum range in full light and [0.3 s] at point blank; no instant fail from the periphery.
- Readable: every alert state has a distinct visual, audio and (optionally) haptic cue; [90%] of playtesters correctly predict a guard's next move in a scripted test.
- Multiple solutions: every designed space has at least [3] viable approaches (stealth route, tool-based, force), verified by route analysis.
- Determinism: same inputs produce the same detection; replays reproduce guard behavior for a fixed seed.
- Input latency: crouch, lean, takedown, throw respond in one frame.
- Accessibility: color-independent alert indicators, adjustable detection speed, visual sound rings, audio descriptions, hold versus toggle.
- Recovery: after being detected, the player can escape or fight in [30 s] or less; no unrecoverable states.
- Checkpoints: no more than [5 minutes] of replay after a failure.

## Reference games (principles only)
| Game | Principle studied | What we never copy |
|---|---|---|
| Metal Gear Solid (series) | Readable alert phases, guard communication | Characters, story, codec, item names |
| Thief (series) | Light and sound as core stealth resources | Its world, factions, sounds |
| Dishonored | Multiple solutions, systemic powers, non-lethal paths | Powers, world, art |
| Hitman (World of Assassination) | Sandbox levels, disguises, opportunities | Its levels, characters, disguises |
| Splinter Cell (series) | Light meter, lean, cover, tools | Character, gadgets, story |
| Deus Ex (series) | Immersive sim interactions | Story, factions, augments |

Never copy characters, stories, worlds, levels, art, music, names or trademarks.

## Performance targets
Per platform: 60 fps performance mode and 30 fps quality mode.
- Game thread budget [6 ms] at 60 fps including [64] active AI agents; AI perception tick under [1.5 ms] total; light sampling under [0.2 ms] per player.
- Render: Lumen at [high] in quality mode; performance mode uses reduced settings while keeping gameplay light samples consistent (sample from analytic or baked proxy rather than render).
- GPU [12 ms] at 1440p PC, [14 ms] console.
- Memory: AI blackboard and navigation within [500 MB].
- Load time under [15 s] for a level; checkpoint reload under [3 s].
- AI scale: [100] guards in a streamed level with LOD for perception (far AI ticks at 2 Hz).

## Tests that prove each system
- Unit: noise falloff, detection curve, alert transitions, interaction matrix completeness.
- Functional (UE automation, BLOCKED here): vision cone raycasts, takedown rules, light-level sampling, quick-save restore.
- Simulation: headless Monte Carlo of [10,000] player paths through a space with bot scripts; confirm at least 3 distinct successful route classes; patrol soak.
- Perception regression: recorded replay of 20 scripted scenarios with expected detect time in golden files.
- Perf: Unreal Insights with 64 AI; stat AI.
- Usability: playtest "why was I seen" survey.
- Prototype logic tests run here via Godot or ThreeDog; Unreal compile, PIE and perf are BLOCKED here.

## Specialists
- [[ai-perception-designer]] [LATER: prototype]: perception tuning, alert states.
- [[stealth-level-designer]] [LATER: prototype]: stealth layouts, route analysis.
- [[systemic-interaction-designer]] [LATER: prototype]: interaction matrix, tool data.
- Existing studio roles: [[level-designer]], [[gameplay-engineer]], [[systems-designer]], [[audio-designer]], [[animator]], [[technical-artist]] (lighting), [[ui-ux-designer]], [[qa]].

## Systems kit: GenreStealth
- Plugin layout: `Unreal/REAL/Plugins/GenreStealth/` with Runtime module `GenreStealth` (classes: `UStealthPerceptionComponent`, `UNoiseEmitterComponent`, `ULightSampleComponent`, `UAlertStateComponent`, `UStealthToolAbility`, `UTakedownAbility`, `UInteractionRuleSubsystem`) and Editor module `GenreStealthEditor` (cone visualizer, route analysis tool, matrix editor). Blueprint bases: `BP_StealthGuard`, `BP_Camera`, `BP_StealthTool`, `BP_PatrolRoute`.
- Schemas in `knowledge/schemas/genre_stealth_*.schema.json`: perception, noise, alert, light, feedback, tools, takedown, patrol, saves, interactions.
- Unreal MCP toolsets (Python, through `python -m studio.gw`) and Agent Skills: grey-box a stealth space, place patrol routes from data, run route analysis, capture detection overlays. BLOCKED here.

## Starter prototype (5 to 10 minutes)
A grey-box compound with a courtyard, a warehouse, a roof route, a vent, and 4 guards with different patrols and one camera.
- Minute 0 to 2: tutorial corner; learn cones, noise ring and light gem.
- Minute 2 to 5: choose among three routes (shadow route, vent with tool, roof with distraction); each is viable.
- Minute 5 to 7: get detected deliberately; watch alert, search and return states.
- Minute 7 to 9: reach the objective, a silent takedown or a non-lethal alternative.
- Minute 9 to 10: checkpoint reload; AI state restored.
Proves: sight, hearing, alert state readability, multiple solutions, tools, investigation, checkpoint.
Automated tests: bot paths across all 3 routes succeed; replay golden files match. Performance capture with [20] AI. Build first in Godot or ThreeDog at `proto/genres/stealth/`, then in Unreal at `Unreal/REAL/Content/Prototypes/Stealth/` (BLOCKED here).

## Content recipes
1. Guard archetype: perception row, alert timers, patrol route, voice barks, animation set (Motion Warping for takedowns), interaction matrix row.
2. Tool: data row, ability, VFX and sound, matrix test against all archetypes.
3. Stealth space: grey-box with the level designer, 3 routes, light placement, noise surfaces, route analysis.
4. Light setup: place lights, run the sample test, tune thresholds.
5. Camera or alarm device: data row and tests.
Assets via MifBlender, Sculta, Fab and Unreal Canvas follow the license rule; Blender is not installed here (BLOCKED), Fab and Meshy are disabled until access. Voice barks need license or director-approved recording.

## Blending
- [[horror]]: perception that players fear; conflict of fairness and dread; resolve by clear tells even for creatures.
- [[survival]]: sneaking past wildlife; reuse the perception data model.
- [[rpg]]: skills and dialogue vs stealth; conflict of build locks; resolve by skill trees widening options.
- [[platformer]]: traversal-heavy stealth; conflict of movement speed and noise; resolve with movement noise table.
- [[shooter]]: combat fallback; conflict of cover shooting with stealth pace; resolve by distinct alert phases and weapon noise data.
- [[roguelike]]: procedurally generated stealth layouts; conflict of authored multi-solution design; resolve with room templates that guarantee routes.

## Licensing and ethics
No real brands, weapons licensed names, military organizations or celebrity likenesses without a director-provided license. No loot boxes; no pay-to-win; monetization never targets children. Violence and lethal takedowns are rated per the brief's audience; non-lethal options are default for younger audiences.

## Open questions for the director
- Target audience and rating (lethal takedowns, gore)?
- Lethal, non-lethal or both as default?
- Quick-save allowed, checkpoints only, or both with a challenge mode?
- Single-player only, or asymmetric multiplayer?
- Detection difficulty options exposed to the player?
- Dynamic light detection on all platforms or a simplified model on lower-end targets?

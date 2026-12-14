---
tags: [genre, horror]
aliases: [Horror, Survival Horror, Psychological Horror, Action Horror]
genre_id: horror
kit: Unreal/REAL/Plugins/GenreHorror/
prototype: Unreal/REAL/Content/Prototypes/Horror/ (grey-box map) and proto/genres/horror/ (Godot or ThreeDog first)
status: module written; kit not started; prototype not started
---

# Horror

> Horror is the genre of anticipation. The player pays to feel dread, then relief, then dread again, and trusts the game not to cheat. The studio must master pacing (a tension director that spends threat like a budget), a creature the player can learn and still fear, light and sound that frighten while staying readable, and a comfort layer that lets players choose their own intensity. Dread beats shock: a jump scare is a seasoning, never the meal.
> Every system in this file is data-driven and reusable across games, never hard-coded for one game.
> All Unreal work below is planned only. Unreal Engine is not installed in this container, so UE compile, PIE, Lumen, MetaSounds and package checks are **BLOCKED** here. Only the Godot/ThreeDog prototype logic and Python/JSON checks can run now.

## Player fantasy
"I am vulnerable, alone and resourceful, and something is out there that I do not fully understand." The player feels hunted but fairly so: every death traces to a mistake they can name. Subgenres change the dial, not the contract: survival horror (scarce resources, safe rooms), psychological (unreliable perception, sanity), action horror (empowered but outmatched).

## Core loop
- Moment to moment (seconds): listen, look, move quietly or bravely; read light and sound for threat; make a small risk call (open the door, use the lamp, hold breath).
- Session (minutes): explore toward an objective, build tension, a threat peak (encounter or chase), escape to a safe room, spend and restock limited resources, save.
- Long term (hours): learn the creature's rules, unlock routes and tools, uncover the story in environmental beats, escalate through acts with varied threat types and a deliberate quiet act before the finale.

## Must-have systems
Schemas live in `knowledge/schemas/genre_horror_*.schema.json` (to be written by the kit task; none exist yet). Per-game tuning values are data, never code.

| System | Data (schema) | UE5 features | Proof test |
|---|---|---|---|
| Tension director: tracks a 0..1 tension value from time since last threat, player stress, resources and distance to creature; picks "build", "peak", "release" phases and gates scare events | `genre_horror_tension.schema.json` (curves, phase min/max seconds, event cooldowns) | StateTree for phases, Data Assets, Gameplay Tags | `Horror.Tension.PhaseBounds`: over a 10 000-tick simulated run, no peak lasts over its max, release lasts at least its min, and no two scare events fire within their cooldown |
| Stalker / creature AI with learnable perception (sight cone, hearing radius by noise loudness, smell/trail optional, memory decay) | `genre_horror_creature.schema.json` (senses, alert states, search patterns, speeds, fairness limits) | AI Perception (sight, hearing), StateTree, EQS for search points, NavMesh | `Horror.Creature.PerceptionTable`: scripted noise of loudness L at distance d is detected iff the table says so (tolerance 0 on thresholds); `Horror.Creature.NoRubberBand`: creature never teleports to the player or reads player position without a sense |
| Fairness rules for the creature: telegraph before attack, no instant kill from outside view, minimum chase escape window | same schema, `fairness` block | StateTree guards, Gameplay Tags | `Horror.Creature.Telegraph`: every lethal attack has at least [0.4] s of audio or visual tell; checked over 1 000 simulated encounters |
| Limited resources (ammo, light fuel, healing, save items) with scarcity curve tied to difficulty | `genre_horror_resources.schema.json` | Data Assets, Gameplay Ability System attributes | `Horror.Resources.Solvable`: a level can always be completed with the guaranteed minimum drops (solver proves it for every difficulty) |
| Sanity / fear (optional per game): stress rises in darkness, near creature, on witnessed events; effects are perceptual (audio distortion, false cues) and never remove control | `genre_horror_sanity.schema.json` | Gameplay Effects, Post Process Volumes, MetaSounds parameters | `Horror.Sanity.NoControlLoss`: at max stress, input latency and move speed equal baseline; effects are bounded by data caps |
| Dynamic lighting and readable darkness: authored light budgets, flashlight/lamp rules, minimum navigation luminance, eye-adaptation tuning | `genre_horror_lighting.schema.json` (min luminance, lamp cone, flicker curves, exposure bounds) | Lumen (software and hardware), exposure volumes, Light Functions, Niagara for dust | `Horror.Light.Readable`: screenshot pass at 20 sampled path points; goal and next-step landmark must be above [luma 0.04 in sRGB-linear] on the SDR tonemap; automated via StudioToolsets screenshots |
| Spatial audio cues, stingers and silence; headphone (HRTF/binaural) and speaker mixes | `genre_horror_audio_cues.schema.json` (cue id, source, loudness, occlusion, mix profile) | MetaSounds, Audio Modulation, Submix and Spatialization plugins (binaural), Sound Attenuation | `Horror.Audio.MixProfiles`: loudness-render each cue at -23 LUFS-relative targets for headphone and speaker profiles; no cue exceeds [-1 dBTP]; the loudest stinger is at most [+9 LU] over the ambient bed |
| Chase sequences: scripted-assisted pursuit with route hints, doors and hiding spots, guaranteed survivable path | `genre_horror_chase.schema.json` | StateTree, Smart Objects (hide spots, doors), Sequencer for set pieces | `Horror.Chase.Survivable`: a bot following the intended route survives 100% of seeds; a bot standing still dies |
| Safe rooms: save, restock, music reset, creature cannot enter | `genre_horror_saferoom.schema.json` | Data Layers, Save Game, Gameplay Tags | `Horror.Saferoom.Rules`: creature perception never targets the interior; save/load round trip restores resources exactly |
| Comfort and content-warning layer: content notes at start, intensity presets (jump scare off, creature visibility assist, reduced shake, no flashing, subtitles with sound captions), pause anywhere | `genre_horror_comfort.schema.json` | Common UI, Enhanced Input, Game User Settings | `Horror.Comfort.AllPresets`: each preset boots, plays the first act headless without error and honors its toggles (flash rate under [3 Hz], shake amplitude scaled) |

## Common pitfalls
- Spamming jump scares: the player habituates in minutes and the genre turns into noise. Cap shock events per hour in data and require build-up.
- Black screens passed off as atmosphere: players cannot navigate, turn gamma up and the mood is lost. Author light, then darken the exposure within the readable limit.
- Creature that cheats (knows where you hide, snaps to you): reads as unfair, kills dread. Perception must be fair and learnable.
- Over-long chases or deaths with long reloads: punish the player for the scare. Keep respawn under [10] s.
- Scarcity that makes levels unwinnable or boring; resource solvers prevent it.
- Audio mixed on studio monitors only: stingers clip on laptops, whispers vanish on speakers. Test both profiles.
- Camera effects (heavy shake, head bob, motion blur, film grain) that cause motion sickness; ship them as toggles.
- Gore or distress used without content warnings, or targeting children's titles.

## AAA quality bar
Values in [brackets] are the director's to confirm.
- Input latency: controls respond within one frame; interaction (door, hide) starts in at most [100] ms.
- Frame rate: 60 fps performance, 30 fps quality; no frame-time spike over [33] ms during scare set pieces.
- Dread over cheap scares: at most [1] unearned shock event per 10 minutes of play; every scare has a preceding build-up of at least [20] s of tension rise (tension director enforces).
- Readable darkness: navigation landmarks readable at default brightness; brightness calibration screen at start; the creature is always visible or audible before it can attack.
- Audio: headphone and speaker mixes; dynamic range compression option; captions describe off-screen threats.
- Determinism where it matters: creature behaviors reproducible from a seed for debugging (seeded random streams).
- Accessibility: content warnings, intensity presets, flash and shake toggles, colorblind-safe UI, full remapping, hold/toggle options.

## Reference games (principles only)
| Game | Principle studied | What we never copy |
|---|---|---|
| Alien: Isolation (Creative Assembly) | A single stalker with two-layer AI: a director that knows, an agent that senses | Franchise, creature design, maps, audio |
| Resident Evil 2 (2019) and 7 (Capcom) | Safe rooms, resource scarcity, a pursuer in a known space | Characters, locations, puzzle layouts, music |
| Silent Hill 2 (Konami) | Psychological dread, fog and sound as the monster | Story, symbols, town, soundtrack |
| Amnesia: The Dark Descent (Frictional) | Sanity pressure and no combat; helplessness drives fear | Script, monster, lamp/oil design as authored |
| Dead Space (Motive/EA) | Action horror, diegetic UI, limbs-as-weak-points readable combat | Necromorph designs, ship layouts, UI art |
| Outlast (Red Barrels) | Hiding and chase readability | Asylum setting, assets |

Never copy characters, stories, worlds, levels, art, music, names or trademarks.

## Performance targets
No numbers here were measured; all are plan targets, to be verified on a UE workstation (BLOCKED here).

| Platform | Frame rate | Frame-time budget (game / render / GPU) | Memory | Load time |
|---|---|---|---|---|
| PC mid (6 cores, 8 GB VRAM) | 60 performance, 30 quality | 16.6 ms: game 5.0, render 4.5, GPU 11.0 (overlapped threads) | [8] GB RAM, [6] GB VRAM | Under [10] s level load, safe-room load under [3] s |
| Console current-gen [director to confirm] | 60 performance, 30 quality | Same split; Lumen software at 60 | per platform cert | Under [10] s |
| Web/Godot/ThreeDog prototype | 60 (prototype only, no Lumen) | 16.6 ms total | Under [1] GB | Under [5] s |

AI budget: creature perception tick at [10] Hz, StateTree at [30] Hz, under [0.3] ms per creature average. Audio: at most [64] active voices, under [1.5] ms audio thread.

## Tests that prove each system
- Unit and data tests (Python, runnable now): schema validation for every `genre_horror_*` JSON; tension director simulation in `Tests/studio/test_genre_horror_tension.py` (phase bounds, cooldowns); resource solver `test_genre_horror_resources.py`.
- Prototype tests (Godot/ThreeDog, runnable now): creature perception table, chase survivability bot, safe-room rule.
- UE automation (BLOCKED here): `Horror.Creature.*`, `Horror.Light.Readable` (screenshot luminance probe), `Horror.Audio.MixProfiles` (offline loudness render), `Horror.Comfort.AllPresets`.
- Gauntlet soak (BLOCKED here): 60-minute run with the creature and tension director, no memory growth over [2]% and no frame over [33] ms in more than [0.1]% of frames.
- Human playtest: five unfamiliar players; record where they get lost in darkness and where fear spikes; compare to the pacing curve.
- Perf captures: Unreal Insights traces at the set pieces (BLOCKED here).

## Specialists
Tags come from `knowledge/genres/index.json`.
- [[atmosphere-tension-designer]] Atmosphere & Tension Designer, [LATER: prototype]: tension director data, pacing curves.
- [[audio-scare-designer]] Audio Scare Designer, [LATER: prototype]: spatial cue library, scare mix.
- [[creature-ai-designer]] Creature AI Designer, [LATER: prototype]: creature behaviors, perception tuning.
- [[lighting-mood-specialist]] Lighting Mood Specialist, [LATER: prototype]: lighting setups, darkness readability tests.
- Existing studio roles that also work here: [[game-designer]], [[gameplay-engineer]], [[audio-designer]], [[technical-artist]], [[vfx-artist]], [[level-designer]], [[narrative]], [[qa]], [[ui-ux-designer]].
- [[combat-designer]] (genre-agnostic role being added to the studio, not yet existing) joins for action horror.

## Systems kit: Genre Horror
- Plugin `Unreal/REAL/Plugins/GenreHorror/`: Runtime module `GenreHorror` (`UHorrorTensionDirector` world subsystem, `UHorrorCreatureComponent`, `UHorrorSanityComponent`, `AHorrorSafeRoomVolume`, `UHorrorComfortSettings`); Editor module `GenreHorrorEditor` (tension curve preview, perception debug overlay). Blueprint bases: `BP_HorrorCreature`, `BP_HorrorDoor`, `BP_HorrorHideSpot`.
- JSON schemas in `knowledge/schemas/genre_horror_*.schema.json` (tension, creature, resources, sanity, lighting, audio_cues, chase, saferoom, comfort).
- Unreal MCP toolsets (Python, through the gateway only): spawn creature and hide spots from data, place lights from a lighting setup, capture luminance probe screenshots. Agent Skills: "horror grey-box room", "perception debug pass". All BLOCKED here.

## Starter prototype (5 to 10 minutes)
Grey-box map `Unreal/REAL/Content/Prototypes/Horror/` and the first pass in `proto/genres/horror/`.
- Minute 0 to 1: content note, brightness calibration, comfort preset choice.
- Minute 1 to 4: explore a dim house wing toward a key, tension rises, one sound cue from the creature (never seen).
- Minute 4 to 6: first encounter; creature investigates noises; the player hides or sneaks.
- Minute 6 to 8: chase to a safe room; the creature gives up at the threshold.
- Minute 8 to 10: restock, save, exit door opens (relief beat).
Proves: tension director phases, perception fairness, safe room, readable darkness, comfort presets.
Tests: perception table, tension bounds, chase survivability bot, luminance probe, comfort presets. Perf capture: frame times over the chase (UE BLOCKED here; prototype capture runs now).

## Content recipes
1. Creature: define the behavior row in the creature schema; block out a capsule proxy in Godot; tune senses with the debug overlay; (BLOCKED here) build the StateTree and AI Perception config in UE; model in Blender via MifBlender (Blender not installed here: BLOCKED), rig, animate with a telegraphed attack; add the license record in `knowledge/asset-registry/registry.json`.
2. Room: grey-box in the prototype; place hide spots, doors and two routes; add a light setup from data; run the luminance probe; dress with Fab assets after the director grants Fab access (disabled until then).
3. Scare event: write the event with a build-up in tension data, a cue from the audio cue library, and a cooldown; verify the cap per hour.
4. Safe room: volume plus save station plus resource refill; test creature exclusion.
5. Audio cue: author a MetaSound with distance, occlusion and a headphone/speaker profile; loudness-test offline. Use original or licensed audio only.

## Blending
- [[stealth]]: shares AI Perception and alert states; horror differs in having a creature that cannot be defeated; resolve by reusing the perception schema of the stealth module.
- [[survival]]: needs and crafting raise scarcity; conflict: grind kills dread, so cap crafting depth.
- [[shooter]]: action horror; conflict: strong weapons erase fear; resolve with weak, inaccurate or scarce weapons and enemies that resist.
- [[puzzle-narrative]]: puzzles and notes pace the calm phases; the tension director treats puzzle-solving as release.
- [[rpg]]: companions can dilute fear; keep them out or use as stress sources.
- [[vr-xr]]: intensity rises greatly; comfort options are mandatory.
- [[multiplayer-scale]]: asymmetric horror needs fairness for both sides.

## Licensing and ethics
Real brands, music, voices and celebrities need licenses from the director. No loot boxes; no pay-to-win; monetization never targets children; mature-rated horror is premium only. Do not use real tragedies or real people. Photosensitivity: no flashing above [3 Hz]. Clear content warnings, adjustable intensity and the option to skip or soften scenes.

## Open questions for the director
1. Target age rating and the strongest content allowed (gore, psychological themes)?
2. Is the creature killable, avoidable only, or both?
3. Is sanity a system, or is fear only environmental?
4. First-person, third-person fixed camera, or over-the-shoulder?
5. Is the [64] voice and [10] s respawn budget right, and are consoles in scope?

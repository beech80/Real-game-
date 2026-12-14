---
tags: [genre, survival]
aliases: [Survival & Crafting, Survival, Base building, Sandbox]
genre_id: survival
kit: Unreal/REAL/Plugins/GenreSurvival/
prototype: Unreal/REAL/Content/Prototypes/Survival/ (grey-box map) and proto/genres/survival/ (Godot or ThreeDog first)
status: module written; kit not started; prototype not started
---

# Survival & Crafting

> Survival games let the player turn a hostile, readable world into a home through their own decisions: manage needs, gather, craft, build, and grow from "barely alive" to "in command of the land". To make one at AAA quality the studio must master four things: needs that create pressure without punishment, recipe trees with no grind walls, a building system that snaps cleanly, obeys believable structural rules and saves reliably at very large sizes, and wildlife that reacts to the player. Every system in this file is data-driven and reusable across games, never hard-coded for one game. Unreal Engine 5 is the production engine; nothing here has been verified in UE, because Unreal is not installed in this container (see Tests and Open questions).

## Player fantasy
"I arrived with nothing. Now this valley is mine." The player feels vulnerable in the first 10 minutes, competent by hour 3, and in mastery (self-sufficient, shaping the ecosystem, helping friends in co-op) by hour 20+. Pressure is always understood: the player can say what is hurting them and what fixes it.

## Core loop
- Moment to moment (seconds): read the surroundings, gather a resource (strike, chop, forage), react to a need meter or a creature, place or repair a piece. Every hit on a resource gives audio, VFX and a counter tick within one frame of input.
- Session (minutes): pick a goal for the day (more water, a warmer shelter, a tool upgrade), gather, craft, build, survive the night or a storm, bank progress at a safe place. A session of 20 to 40 minutes ends with a visible gain (new recipe, new room, new tier).
- Long term (hours): tier progression (hand tools, workshop, forge or equivalent, automation), base growth, region expansion, ecosystem mastery, co-op projects. Mastery is a growing set of options, never a wall of repeated tasks.

## Must-have systems
| System | Data (schema) | UE5 features | Proof test |
|---|---|---|---|
| Needs (hunger, thirst, temperature, plus optional fatigue, health) | `genre_survival_needs.schema.json`: per need max, decay per game-minute, modifiers by activity, climate and clothing, thresholds with effects | Gameplay Ability System attributes and effects, Data Assets, Enhanced Input | Unit test: simulate 24 game-hours with fixed seed; decay matches data within 1%. Soft-fail test: no need can kill the player faster than [3 real minutes] from a standing start after the first warning |
| Gathering | `genre_survival_resources.schema.json`: node type, tool tier, yield table, respawn rule, regrowth seed | PCG for placement, World Partition for streaming, Chaos for felled trees and rocks, Data Layers per biome | Functional test: every resource tier is reachable by tier N-1 tools; node count per square km within data bounds; respawn time respected |
| Crafting with recipe data | `genre_survival_recipes.schema.json`: inputs, outputs, station, time, skill gate, unlocks, byproducts | Data Assets, Gameplay Tags, Common UI for craft menus | Graph test: no cycles, no unreachable item, no orphan recipe; grind analysis computes time-to-craft of every item from zero (see pitfalls) |
| Building with snapping and structural rules | `genre_survival_building.schema.json`: piece type, snap sockets (type, offset, normal), support rules (max span, stability per piece, ground contact), repair cost, decay | Custom snap-socket component, Chaos for collapse and debris, Hierarchical Instanced Static Meshes (HISM) for repeated pieces, Mass for large instance counts | Rule test with shared vectors: given a piece graph, stability values match the reference in `knowledge/` test vectors; placement returns the same accept or reject in every engine |
| Day and night, weather | `genre_survival_climate.schema.json`: day length, season table, weather states with transition probabilities, temperature curve, wetness and wind effects | Sky Atmosphere, Volumetric Clouds, Lumen, Niagara, Water plugin where relevant | Determinism test: weather schedule from seed repeats exactly; temperature curve unit-tested against data |
| Wildlife AI and ecosystem | `genre_survival_fauna.schema.json`: species, diet, fear, territory, daily schedule, population caps, reaction to player (fear, curiosity, aggression) | StateTree, AI Perception, Environment Query System (EQS), Mass for ambient herds, Smart Objects for dens and water | Simulation test: 7 game-days headless, populations stay within [0.5x, 2x] of target; no extinction, no explosion |
| Persistence of player-built structures | `genre_survival_save.schema.json`: chunked save format, per-piece compact record, version, migration steps | Save game system with chunked, delta-based writes, World Partition cells, async save on a worker thread | Soak test: bases of 1,000, 10,000 and [50,000] pieces save and load without loss; save hitch under [50 ms] on game thread; round trip hash equal; older save versions migrate |
| Co-op support | `genre_survival_coop.schema.json`: player cap, shared versus personal progress, ownership and permissions of structures, friendly-fire rule | Iris replication, dedicated or listen server, replicated Gameplay Ability System | Two to four client automation test: join mid-session, build, disconnect, rejoin; base state identical on every client |
| Progression and onboarding | `genre_survival_progression.schema.json`: tiers, unlock conditions, tutorial prompts, hint ladder | Data Assets, Common UI, Enhanced Input | Playtest script: scripted bot reaches tier 2 within [30 minutes] using hints only |
| Accessibility and difficulty | `genre_survival_difficulty.schema.json`: multipliers for need decay, damage, yield, plus hostile-wildlife toggle | Game user settings, Common UI | Settings test: every multiplier applies and persists; "relaxed" preset has no way to die from needs |

## Common pitfalls
- Grind walls: recipes needing hundreds of one resource, or a single rare drop gating all progress. Cap the cost of any recipe by data rule and show the alternate source.
- Needs as chores: if the player clicks "eat" every two minutes, the system is a tax. Make needs shape decisions (where to camp, what to carry), not interrupt flow.
- Death spirals: dying naked with no way back. Provide recovery caches or a soft respawn kit.
- Unreadable damage: temperature or hunger harming the player with no icon, sound or screen feedback.
- Building that lies: pieces that look supported but collapse, or float with no warning. Show stability as a color overlay while placing.
- Save bloat: serializing every piece as a full actor. Use compact records and instanced rendering.
- Physics-driven collapse that is non-deterministic across clients. Compute collapse in rules, use Chaos for visuals only.
- Wildlife that ignores the player or kills them with no counterplay.
- Server and client disagreement on placement in co-op; a builder who griefs others without permission rules.
- Loading hitches when a huge base streams in. Split bases into World Partition cells.

## AAA quality bar
Values in [brackets] are the director's to confirm.
- Input latency: gather, place and craft input acknowledged in one frame; build ghost updates every frame.
- Clear progression from survival to mastery: the first tool in [5 minutes], first shelter in [20 minutes], tier 2 in [2 hours], no tier takes more than [6 hours] of play.
- No grind walls: no recipe requires more than [3 minutes] of pure gathering per unit of output at its tier; every tier has at least two routes to its key resource.
- Stable saves with large player-built bases: [50,000] pieces per base, zero data loss in [1,000] automated save and load cycles, plus kill-during-save recovery from the previous good slot.
- Readability: every need, threat and structural weakness is communicated by at least two channels (visual and audio, or visual and haptic).
- Determinism: weather, resource layout and recipe graph reproducible from seed.
- Accessibility: all need meters have text and color-independent icons; hold-to-gather alternatives; subtitles for creature warnings; relaxed mode with no needs death.
- Co-op: join in progress under [10 seconds]; no duplicated or lost items on disconnect.

## Reference games (principles only)
| Game | Principle studied | What we never copy |
|---|---|---|
| Valheim | Tiered progression tied to biomes and bosses, forgiving but meaningful needs | Its world, creatures, names, art, Norse-themed content |
| Subnautica | Environment as guide, fear driven by readable depth and light | Its biomes, creatures, story, audio |
| The Forest and Sons of the Forest | Base defense under pressure, readable threat AI | Their enemies, maps, story |
| Rust (building and decay) | Snap grid, structural tiers, upkeep to prevent abandoned bases | Its tiers, raid rules, content |
| Minecraft | Simple, legible recipes, creative freedom in sandbox | Blocks, mobs, names, art, music |
| Project Zomboid | Needs depth and simulation transparency | Its setting, content |

Never copy characters, stories, worlds, levels, art, music, names or trademarks.

## Performance targets
Per platform: 60 fps performance mode and 30 fps quality mode unless the brief says otherwise.
- PC high: 60 fps at 1440p, game thread [6 ms], render thread [5 ms], GPU [12 ms]; base of [50,000] pieces in view radius holds budget using HISM and Nanite where valid.
- Console (current gen): 60 fps performance, 30 fps quality; GPU [14 ms] in performance mode; memory [<= 10 GB] total.
- Streaming: World Partition cell loads without hitch above [8 ms] game thread; fast travel load under [10 seconds].
- Save: async, under [50 ms] game thread; full save on [50,000]-piece base under [3 seconds] background.
- Server (co-op): up to [8] players at [30 Hz] server tick; bandwidth under [64 kbps] per client average.
- Wildlife: [200] active animals via Mass within [1.5 ms].

## Tests that prove each system
- Unit: needs decay, recipe graph validity, structural stability solver, save migration (schema versions).
- Functional (UE automation, BLOCKED here): place pieces in a test map and assert accept or reject; craft from inventory; sleep and wake with weather transitions.
- Simulation: headless 7-day ecosystem; grind analysis of recipe tree (time-to-tier report); 1,000 simulated bot players through tier 1 to 3 with outcome distribution (no player stuck).
- Soak: 8-hour session with building, saving every 5 minutes; memory growth under [2%] per hour.
- Perf capture: Unreal Insights traces on the large-base map; stat unit logs.
- Co-op: Gauntlet multi-client test.
- Godot or ThreeDog prototype tests run here; Unreal compile, PIE and package tests are BLOCKED here and run on a UE workstation (`Tools/unreal/build/build.py`, `UE_ROOT`).

## Specialists
- [[survival-systems-designer]] [LATER: prototype]: needs data, progression arc.
- [[crafting-recipe-designer]] [LATER: prototype]: recipe data, grind analysis.
- [[base-building-engineer]] [LATER: prototype]: building system, structure persistence.
- [[ecosystem-wildlife-ai-designer]] [LATER: vertical_slice]: wildlife AI, ecosystem rules.
- Existing studio roles: [[systems-designer]], [[gameplay-engineer]], [[level-designer]], [[network-engineer]] (co-op), [[performance-engineer]], [[audio-designer]], [[ui-ux-designer]], [[qa]].

## Systems kit: GenreSurvival
- Plugin layout: `Unreal/REAL/Plugins/GenreSurvival/` with Runtime module `GenreSurvival` (classes: `USurvivalNeedsComponent`, `UCraftingComponent`, `UBuildingComponent`, `ABuildPiece`, `UStructuralSolver`, `UEcosystemSubsystem`, `USurvivalSaveSubsystem`) and Editor module `GenreSurvivalEditor` (recipe graph validator, snap socket visualizer). Blueprint bases: `BP_SurvivalCharacter`, `BP_BuildPiece`, `BP_ResourceNode`, `BP_Creature`.
- Schemas in `knowledge/schemas/genre_survival_*.schema.json`: needs, resources, recipes, building, climate, fauna, save, coop, progression, difficulty.
- Unreal MCP toolsets (Python, through `python -m studio.gw`) and Agent Skills: spawn resource nodes from data, validate recipe graph, grey-box a biome, run building rule tests, capture large-base perf. All BLOCKED here until a UE workstation is attached.

## Starter prototype (5 to 10 minutes)
Grey-box island (about 500 m by 500 m) with one forest, one water source, a cold night and one predator species.
- Minute 0 to 2: gather wood and stone by hand, learn the needs meters.
- Minute 2 to 4: craft an axe and a campfire from recipe data.
- Minute 4 to 7: build a 3-wall shelter with snapping; the structural overlay shows an unsupported roof; fix it.
- Minute 7 to 9: night falls, temperature drops, wolf-like predator approaches; fire and shelter let the player survive.
- Minute 9 to 10: save, quit, reload; the shelter is identical.
Proves: needs pressure, recipes, snapping, structural rules, day and night, wildlife reaction, persistence.
Automated tests: scripted bot completes the 10 minutes in under [12 minutes] simulated; save hash equal. Performance capture: frame time with 2,000 pieces. Build first in Godot or ThreeDog at `proto/genres/survival/`, then in Unreal at `Unreal/REAL/Content/Prototypes/Survival/` (BLOCKED here).

## Content recipes
1. Resource node: data record, mesh from Fab or MifBlender (Blender not installed here: BLOCKED; Fab disabled until access), PCG placement graph, license record in `knowledge/asset-registry/registry.json`.
2. Recipe: add a record, run the graph validator, run the grind report, add icon and station.
3. Building piece: model with snap sockets, set structural values in data, add HISM variant, run the rule tests.
4. Creature: behavior from fauna data, StateTree, animation set, perception tuning, ecosystem sim run.
5. Biome: PCG layout, climate table, resource table, wildlife table, playtest with bot.
Every asset needs a license record; generated or bought assets are blocked until the director grants access to those services.

## Blending
- [[stealth]]: predators use perception; shared AI Perception setup, but survival AI favors territory over alertness. Resolve by separate StateTrees with shared perception data.
- [[roguelike]]: seeded runs of a survival island; conflict between persistent bases and per-run resets; resolve with a meta layer that carries only unlocks.
- [[multiplayer-scale]]: shared persistent worlds; conflict between large bases and replication cost; resolve with chunk-based interest management and server-authoritative building.
- [[rpg]]: skill trees and quests; conflict of skill gates with no-grind rule; resolve by skills that widen options rather than gate access.
- [[horror]]: darkness and dread; conflict between readability and fear; resolve with light sources as a core resource.
- [[strategy]]: automation and colony play; conflict of player agency with sim scale; resolve with Mass-based workers.

## Licensing and ethics
No real brands, animal trademarks or celebrity likenesses without a director-provided license. No loot boxes; no pay-to-win; monetization never targets children, and children's games are free or premium only. Cosmetic-only optional purchases for adult titles, with director approval. Real wildlife behavior should be treated accurately and respectfully; avoid gratuitous animal cruelty. Online services (for co-op sessions) use adapters that are disabled until the director grants access.

## Open questions for the director
- Target audience and rating (affects violence, gore and wildlife harm)?
- Co-op player cap [4] and whether dedicated servers are in scope?
- Maximum base size [50,000 pieces] and target platforms?
- Permadeath or soft death, and PvP or PvE only?
- Real-world realism level for needs (hunger and thirst) versus stylized?
- Is "Add-on B (live events)" needed for seasonal events? It does not exist in the studio yet: this is a gap.

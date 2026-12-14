---
tags: [genre, strategy]
aliases: [Strategy, Strategy & Simulation, RTS, 4X, City Builder, Management, Tactics]
genre_id: strategy
kit: Unreal/REAL/Plugins/GenreStrategy/
prototype: Unreal/REAL/Content/Prototypes/Strategy/ (grey-box map) and proto/genres/strategy/ (Godot or ThreeDog first)
status: module written; kit not started; prototype not started
---

# Strategy & Simulation

> Strategy games are about understanding a complex system and bending it to a plan. Players want scale (thousands of units or a living city), depth (meaningful decisions with visible consequences), and clarity (the UI makes the deep information readable). The studio must master a simulation tick separated from rendering, pathfinding and agents at scale, economies proven stable by simulation, AI opponents that play well and fairly, and information design that scales from a glance to a spreadsheet.
> Every system in this file is data-driven and reusable across games, never hard-coded for one game.
> Unreal Engine is not installed in this container: Mass Entity, navigation at scale, Common UI and UE perf captures are **BLOCKED** here. The simulation core, economy and AI logic can be built and tested here in Python and Godot/ThreeDog first.

## Player fantasy
"I am the mind behind a growing, working system." Commanding armies, running an empire or a city, outplaying an opponent through planning, scouting and adaptation, and watching a plan pay off.

## Core loop
- Moment to moment (seconds): select, command, react to an alert, adjust a build order or a placement.
- Session (minutes): expand, tech, manage economy, scout, fight or optimize, hit a decisive moment (battle, crisis, milestone).
- Long term (hours): campaigns or sandbox cities, multiple strategies, mastery of factions, mod and scenario tools, ranked or co-op.

## Must-have systems
Schemas live in `knowledge/schemas/genre_strategy_*.schema.json` (to be written by the kit task; none exist yet).

| System | Data (schema) | UE5 features | Proof test |
|---|---|---|---|
| Simulation tick separated from rendering: fixed [20] Hz sim (adjustable), interpolation in render, pause and speed 0.5x to 8x | `genre_strategy_sim.schema.json` (tick rate, speed steps, system order) | Custom sim subsystem on a dedicated thread or Mass processors in a fixed phase group, outside the frame tick | `Strategy.Sim.TickIndependence`: with render at 30, 60 and 144 fps the sim state hash after 6 000 ticks is identical |
| Unit selection and commands: click, box, groups, queue, formation, rally, hotkeys, context command | `genre_strategy_commands.schema.json` | Enhanced Input, Common UI, Mass Entity commands as fragments | `Strategy.Commands.Select`: selecting 2 000 units takes at most [2] ms of game thread; a command log replays to the same state |
| Pathfinding at scale and crowd movement: flow fields, hierarchical paths, local avoidance, formations | `genre_strategy_movement.schema.json` | Mass Entity, Mass AI, Mass Navigation, Navigation at scale (nav mesh, flow field), ZoneGraph | `Strategy.Path.Scale`: 5 000 units pathing across a test map with at most [3] ms mean pathing cost per tick and 0 units stuck over 10 minutes |
| Resource economy: sources, sinks, converters, upkeep, caps, diminishing returns | `genre_strategy_economy.schema.json` | Data Assets, Mass fragments for stockpiles | `Strategy.Economy.NoRunaway`: Monte Carlo of [1 000] scripted games shows no strategy exceeds [3x] the median resource income at minute 30 and no deadlock (cannot recover) states |
| Fog of war and vision: explored, visible, hidden; line of sight and height | `genre_strategy_vision.schema.json` | Mass processors for vision, render target for the fog texture, Niagara or material for display | `Strategy.Fog.Correct`: 200 test cases of unit sight against the map; hidden enemies are never exposed in UI or replication |
| Tech trees and production: prerequisites, costs, build times, upgrades | `genre_strategy_tech.schema.json` | Data Assets, Common UI tree view | `Strategy.Tech.Graph`: no cycles, every node reachable, every unit buildable in at least one path |
| Combat and balance model: damage types, armor, ranges, counters | `genre_strategy_combat.schema.json` | Mass processors, GAS optional for hero units | `Strategy.Balance.Matrix`: simulated unit-vs-unit and army-vs-army win matrix keeps each unit as a counter to at least one other and within [40%, 60%] when cost-adjusted among peer units |
| AI opponents with difficulty levels: build orders, scouting, army control, expansion, no cheating beyond a declared bonus | `genre_strategy_ai.schema.json` | StateTree or Behavior Tree at the strategic layer, EQS for positions, utility scoring | `Strategy.AI.Fair`: the AI uses only fog-limited information on Normal and below (checked by logging queries); `Strategy.AI.Ladder`: Hard beats Normal at least [80%], Normal beats Easy at least [80%], on 3 maps |
| Save/load of large simulations: snapshot of entities and systems, versioned, incremental | `genre_strategy_save.schema.json` | Mass serialization, SaveGame, async IO | `Strategy.Save.RoundTrip`: save at tick N, load, run to tick M: hash equals continuous run to M; 20 000 entity save under [2] s |
| Deterministic lockstep multiplayer: input commands only, per-tick checksum, desync detection | `genre_strategy_lockstep.schema.json` | Custom transport; Iris not used for sim state; fixed-point or deterministic-float rules | `Strategy.Lockstep.Desync`: 2 to 8 peers with simulated latency [200] ms play 30 minutes with 0 checksum mismatches across Windows and Linux builds |
| UI information design: minimap, overlays, tooltips, alert queue, tables and graphs, scalable from a glance to detail | `genre_strategy_ui.schema.json` | Common UI, UMG, Slate, Canvas | `Strategy.UI.Readable`: with 2 000 units on screen the UI hit-test and tooltip remain at most [1] ms; automated screenshots at 1080p and 4K pass a legibility check (minimum text height [14] px at 1080p) |
| Camera and input: pan, zoom, edge scroll, rotate, controller support if applicable | `genre_strategy_camera.schema.json` | Camera rigs, Enhanced Input | `Strategy.Camera.Bounds`: camera never leaves the map nor clips terrain |

## Common pitfalls
- Sim logic in actors on the game thread: per-actor overhead kills scale. Use Mass or data-oriented processors.
- Non-deterministic floats, unordered containers or threading in the sim: desyncs and failed replays. Pin an ordering and a math policy.
- Economy that snowballs: positive feedback without caps ends games early. Use sims and diminishing returns.
- AI that cheats silently or that is exploitable by simple tricks (kiting, walls): test with scripted exploits.
- UI clutter: too many panels; use progressive disclosure and overlays that can be toggled.
- Pathfinding stuck states, traffic jams at chokepoints.
- Save files tied to code layout; no versioning.
- Late-game performance cliff because early tests used few units.
- Tutorial that dumps information; teach through scenarios.

## AAA quality bar
Values in [brackets] are the director's to confirm.
- Scale at target frame rate: [5 000] simulated units (with [1 000] fully animated and visible) at 60 fps performance, [10 000] at 30 fps quality, on the mid PC target.
- Input latency: click to command acknowledgement (sound plus visual) within [100] ms; selection feedback within one frame.
- Determinism: lockstep desync rate of 0 in a 30-minute soak; replays reproduce exactly.
- Clear UI with deep information: any number the player sees can be traced to its cause with a tooltip in at most [2] clicks.
- AI that plays fairly and well: no hidden resource bonuses on Normal and below; Hard challenges experienced players per playtest.
- No runaway economies: verified by simulation per release.
- Accessibility: colorblind palettes for factions, scalable UI, rebindable hotkeys, game speed and pause with orders, difficulty options.

## Reference games (principles only)
| Game | Principle studied | What we never copy |
|---|---|---|
| Age of Empires II/IV (Microsoft, Relic) | Readable RTS economy and strong lockstep sim | Civs, units, art, music |
| StarCraft II (Blizzard) | Asymmetric balance, ladder, replays | Races, units, maps, names |
| Total War series (Creative Assembly) | Campaign plus real-time battle blending | Factions, maps, UI art |
| Civilization VI (Firaxis) | 4X turn flow, tech and civic trees, readable maps | Leaders, wonders, art |
| Cities: Skylines (Colossal Order) | City simulation, overlays, traffic | Assets, districts, UI art |
| XCOM 2 / Into the Breach | Tactics readability, chance display, deterministic puzzle-like tactics | Aliens, maps, UI art |
| Factorio (Wube) | Performance engineering of large sims | Items, art, factory layouts |
| Mass sample of Epic (study of the Mass Entity architecture) | Data-oriented crowds | Their sample assets |

Never copy characters, stories, worlds, levels, art, music, names or trademarks.

## Performance targets
Plan targets, unmeasured here; verify on a UE workstation (BLOCKED here).

| Platform | Frame rate | Frame-time budget (game / render / GPU) | Memory | Load time |
|---|---|---|---|---|
| PC mid | 60 performance, 30 quality | 16.6 ms: game thread 4.0 (sim runs on worker threads, up to [8] ms off-thread for the [20] Hz tick, budget 50 ms per tick), render 5.0, GPU 12.0 | [12] GB RAM, [6] GB VRAM at [5 000] units | Under [15] s map load; large save load under [10] s |
| Console current-gen [director to confirm] | 60 / 30 | Same split, [2 500] units at 60 | per platform cert | Under [15] s |
| Web/Godot/ThreeDog prototype | 60 | 16.6 ms total; [500] units | Under [1] GB | Under [5] s |

Sim tick budget: [20] Hz tick completes in at most [25] ms average and [40] ms p99 with [5 000] units. Network: lockstep command bandwidth under [20] KB/s per peer.

## Tests that prove each system
- Unit tests (runnable now): economy flow math, tech graph validation, fog LOS cases, command log replays, save round trip, hash determinism.
- Simulation tests (runnable now, headless): economy Monte Carlo, AI ladder, balance matrix, `Tests/studio/test_genre_strategy_*.py`.
- Lockstep harness with simulated latency and two instances (prototype now; UE BLOCKED here).
- Perf captures (BLOCKED here): Unreal Insights with Mass debugger at 1 000, 2 500, 5 000 and 10 000 units; memory snapshots.
- Soak (BLOCKED here): 60-minute AI-versus-AI game at 8x speed, no leaks over [2]% and no desync.
- Automated screenshots and UI legibility checks (BLOCKED here for UE; prototype now).
- Human playtests on tutorial comprehension and AI fairness.

## Specialists
Tags from `knowledge/genres/index.json`.
- [[simulation-engineer]] Simulation Engineer, [LATER: prototype]: sim tick, lockstep, save/load of large sims.
- [[ai-opponent-designer]] AI Opponent Designer, [LATER: prototype]: AI opponent behaviors, difficulty levels.
- [[economy-simulation-designer]] Economy Simulation Designer, [LATER: prototype]: economy data, economy simulations.
- [[ui-information-designer]] UI Information Designer, [LATER: prototype]: information UI, command UI.
- [[large-scale-performance-engineer]] Large-Scale Performance Engineer, [LATER: prototype]: Mass setup, scale perf captures.
- Existing studio roles: [[game-designer]], [[systems-designer]], [[gameplay-engineer]], [[network-engineer]], [[performance-engineer]], [[ui-ux-designer]], [[level-designer]], [[technical-artist]], [[qa]].
- [[combat-designer]]: genre-agnostic role being added to the studio (it does not exist yet); advises on tactical combat and unit roles.

## Systems kit: Genre Strategy
- Plugin `Unreal/REAL/Plugins/GenreStrategy/`: Runtime module `GenreStrategy` (`UStrategySimSubsystem`, Mass fragments and processors for movement, vision, production and economy, `UStrategyCommandQueue`, `UStrategyAIDirector`, `UStrategySaveService`, `UStrategyLockstepSession`); Editor module `GenreStrategyEditor` (tech tree editor, economy graph viewer, balance matrix report). Blueprint bases: `BP_StrategyUnitConfig`, `BP_StrategyBuilding`, `BP_StrategyHUD`.
- JSON schemas in `knowledge/schemas/genre_strategy_*.schema.json` (sim, commands, movement, economy, vision, tech, combat, ai, save, lockstep, ui, camera).
- Unreal MCP toolsets (Python): spawn units and buildings from data, run Mass debug captures, export the economy report. Agent Skills: "strategy grey-box map", "scale perf capture", "economy sim report". UE parts BLOCKED here.

## Starter prototype (5 to 10 minutes)
Grey-box in `Unreal/REAL/Content/Prototypes/Strategy/` and the first pass in `proto/genres/strategy/`.
- Minute 0 to 2: small base, 2 resources, workers gather; select and command with box and hotkeys.
- Minute 2 to 5: build a barracks and 1 upgrade (tech tree of 6 nodes); fog reveals as you scout.
- Minute 5 to 8: fight a scripted AI at Normal; mass of 500 units for scale demonstration.
- Minute 8 to 10: save, load, replay speed control; stress toggle to 5 000 units in the debug view.
Proves: sim separated from rendering, commands, economy, fog, tech, AI, save, scale.
Tests: tick independence hash, economy Monte Carlo, fog cases, AI ladder, save round trip. Perf capture: frame and tick times at 500 and 5 000 units (UE BLOCKED here).

## Content recipes
1. Unit: add a unit row (cost, stats, role, counters); check the balance matrix; art via MifBlender and Blender (BLOCKED here: Blender not installed) with an LOD chain for Mass instancing; license record.
2. Building: footprint, production list, tech prerequisites, resources; validate the tech graph.
3. Map: grey-box terrain, resource placement from a fairness template (mirror or rotational symmetry), start positions; run the economy and path tests; art via Fab (disabled until access).
4. AI personality: build order data, aggression curve, expansion timing; run the ladder test.
5. Scenario or tutorial: scripted objectives using StateTree and triggers.
6. Overlay: data source, color ramp, legend; legibility test.

## Blending
- [[rpg]]: hero units, quests in campaigns; keep hero state outside the deterministic sim or serialize it.
- [[survival]]: colony sims share needs, bases and Mass use; see [[survival]] for base building.
- [[multiplayer-scale]]: matchmaking, servers and anti-cheat; lockstep is separate from Iris replication.
- [[fighting]]: shares determinism practices (fixed tick, state hash, rollback is not used here).
- [[sports]]: management games reuse the economy and AI opponent systems.
- [[roguelike]]: roguelite tactics; seeded runs and run simulation.
Conflict: deterministic lockstep versus physics and cosmetic effects. Resolve by keeping physics, particles and animation cosmetic and out of the sim state.

## Licensing and ethics
Real brands, historical IP, music and celebrities need licenses from the director; original factions only. No loot boxes; no pay-to-win; monetization never targets children (children's titles are free or premium only). Avoid real-world political or war content without director approval.

## Open questions for the director
1. Which subgenre first: RTS, city builder, 4X, management or tactics?
2. Is deterministic lockstep multiplayer in scope, and how many players?
3. Target unit counts ([5 000] at 60 fps) and minimum PC spec?
4. Turn-based, real-time, or real-time with pause?
5. Campaign or sandbox first, and the AI difficulty ladder size (three or five levels)?

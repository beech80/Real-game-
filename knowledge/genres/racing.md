---
tags: [genre, racing]
aliases: [Racing, Arcade Racing, Sim Racing, Combat Racing]
genre_id: racing
kit: Unreal/REAL/Plugins/GenreRacing/
prototype: Unreal/REAL/Content/Prototypes/Racing/ (grey-box map) and proto/genres/racing/ (Godot or ThreeDog first)
status: module written; kit not started; prototype not started
---

# Racing

> Racing is the fantasy of speed and control. Players forgive a simple track and plain art, but not unstable physics, a car that feels disconnected from the pad, or AI that cheats or crashes. The studio must master a stable, tunable vehicle model (Chaos Vehicles), a believable tire and surface model, AI drivers that follow racing lines without ever leaving the track, and the sensation of speed through camera, FOV, blur and audio.
> Every system in this file is data-driven and reusable across games, never hard-coded for one game.

## Player fantasy
- Mastery of the line: braking later, rotating the car, hitting the apex.
- Raw speed: the world blurring, the engine rising, near misses.
- Arcade: drift, boost and power-ups with instant fun. Sim: a car that rewards precision. Combat racing: chaos with skill.
- Ownership: tuning and customizing a car that is yours.

## Core loop
- Moment to moment (seconds): read the corner, brake, turn in, throttle out; slipstream, overtake, use boost or item.
- Session (minutes): a 2 to 6 min race or time trial: qualify or grid, race, results, ghost and replay, retry in under 5 s.
- Long term (hours): championships, car unlocks and tuning, track mastery via ghosts, cosmetic customization, online ranking. No pay-to-win.

## Must-have systems
| System | Data (schema) | UE5 features | Proof test |
|---|---|---|---|
| Vehicle physics (engine, gearbox, drivetrain, suspension, aero) | `genre_racing_vehicle.schema.json` | Chaos Vehicles, physics sub-stepping, Chaos async physics at fixed 120 Hz | `Racing.Vehicle.Stability`: 10 cars at max speed for 10 min on the test track, no NaN, no tunneling, no energy gain; `Racing.Vehicle.Determinism`: same inputs give same lap time within 0.01 s on same hardware |
| Tire and surface model (grip curves, slip angle, temperature optional, surface table) | `genre_racing_tire.schema.json`, `genre_racing_surface.schema.json` | Chaos tire config, Physical Materials | `Racing.Tire.GripCurve`: measured peak slip angle and friction circle match data within 3% on the skid-pad test; surface lookup returns data for every physical material in the track |
| Handling presets (arcade, balanced, sim) with assists (traction control, ABS, steering assist, auto-brake) | `genre_racing_handling.schema.json` | Data Assets, Enhanced Input (analog steering curves, deadzones) | `Racing.Handling.Presets`: each preset completes the benchmark lap within its target window; assists on make a novice bot finish 95%+ of laps without a wall touch |
| AI drivers: racing line following, braking points, overtaking, difficulty and rubber-banding controls | `genre_racing_ai.schema.json`, `genre_racing_line.schema.json` | StateTree, spline-based lines, Mass optional for large grids | `Racing.AI.NoWalls`: 100 AI laps x 20 cars x 5 seeds, zero wall/out-of-bounds excursions longer than 2 s and none through geometry; `Racing.AI.Rubber`: rubber-banding off yields identical pace across positions within 1% |
| Lap and checkpoint system (ordered checkpoints, shortcut and cheat detection, wrong way) | `genre_racing_track.schema.json` | Actors with trigger volumes, Data Layers | `Racing.Lap.Order`: skipping any checkpoint invalidates the lap; teleport and reverse tests; split times accurate to 1 ms |
| Ghosts and replays | `genre_racing_ghost.schema.json` | Replay system, input-recorded deterministic ghost | `Racing.Ghost.Fidelity`: ghost replays within 0.05 s of recorded lap time and within 0.5 m of path at every second |
| Photo mode (free camera, DOF, exposure, filters, hide HUD) | `genre_racing_photo.schema.json` | Cine Camera, Post Process volumes | `Racing.Photo.Controls`: all controls clamp to valid ranges; pause freezes physics |
| Car customization (paint, livery, parts, tuning sliders; stat-neutral cosmetics) | `genre_racing_customize.schema.json` | Material instances, Data Assets | `Racing.Custom.Legal`: tuning stays inside class limits; cosmetics have zero stat delta |
| Camera and speed sensation (FOV curve, shake, motion blur, chase cam, cockpit) | `genre_racing_camera.schema.json` | Camera Modifiers, Niagara speed lines, MetaSounds | `Racing.Camera.FOV`: FOV is a smooth function of speed with no more than 0.5 deg/frame change; motion blur toggle works |
| Vehicle audio (engine layered by RPM and load, tire, wind, impacts, surface) | `genre_racing_audio.schema.json` | MetaSounds | `Racing.Audio.RPM`: engine pitch tracks RPM within 1 semitone; no pops on gear change at all RPMs |
| Race rules and modes (position, penalties, pit, catch-up items) | `genre_racing_mode.schema.json` | Game Mode, Game State | `Racing.Mode.Results`: position and time ties resolve deterministically |

## Common pitfalls
- Physics tuned only at a frame rate; running at 30 or 144 fps changes handling. Use fixed-step async physics.
- Tunneling or launch at high speed on mesh edges and curb seams; need continuous collision, smooth track collision, and clamped contact.
- Grip that cliffs (sudden snap oversteer) on analog sticks; use smooth slip curves.
- Rubber-banding that is visible and unfair; keep to bounded speed multipliers (default plus/minus [6]%, director to confirm) and expose controls.
- AI racing lines that ignore car class, or avoid corners by cutting through walls. Lines are data; AI also gets a physical corridor check.
- Camera that loses the car at the apex or causes motion sickness; FOV and blur sliders required.
- Track rhythm: too many equal-radius corners, or blind braking points.
- Real cars and brands without a license.

## AAA quality bar
- Stable physics at high speed: no explosions, no tunneling up to [350] km/h top speed (director to confirm); physics at fixed 120 Hz.
- Frame rate: 60 fps minimum on every target; 30 fps quality mode allowed on console only if the brief allows.
- Speed sensation: measured by the camera FOV range (plus [15] deg at top speed), motion blur strength, peripheral speed lines, wind and engine audio; playtest question "did it feel fast at 150 km/h?" at 90%+ yes.
- No AI driving through walls: automated gate `Racing.AI.NoWalls`.
- Input to steering response under 1 frame; analog steering linear within the deadzone.
- Restart in under 5 s; load under 15 s.
- Accessibility: full remap, steering assist and auto-brake, one-handed mode, colorblind-safe HUD, motion blur and camera shake off, reduced FOV change, audio cue for off-track.
- Determinism: ghosts reproduce; same seed gives same AI behavior in replay.

## Reference games (principles only)
| Game | Principle studied | What we never copy |
|---|---|---|
| Forza Horizon series | Open-world racing, accessible assists, car collection | Cars, brands, tracks, art, music |
| Gran Turismo series | Tire model, sim fidelity, photo mode, car culture | Cars, tracks, art |
| Mario Kart series | Catch-up design, readable items, tight tracks | Characters, items, tracks, names |
| Burnout series | Speed sensation, takedown spectacle | Crash art, tracks, names |
| Trackmania | Instant retry, ghosts, track rhythm | Maps, names, art |
| F-Zero / Wipeout style | Future racing speed language | Ships, tracks, names |
Never copy characters, stories, worlds, levels, art, music, names or trademarks.

## Performance targets
Frame-time budgets (60 fps = 16.67 ms; physics at fixed 120 Hz = 8.33 ms step).
| Platform | Frame rate | Game thread | Render thread | GPU | Memory | Load time |
|---|---|---|---|---|---|---|
| Console performance | 60 | 6.5 ms | 6.0 ms | 14.5 ms | platform budget minus 10% | track load under 15 s |
| Console quality | 30 | 12 ms | 12 ms | 30 ms | same | under 20 s |
| PC high | 120 | 3.5 ms | 3.5 ms | 7.5 ms | 10 GB RAM, 6 GB VRAM | under 10 s on SSD |
| PC low | 60 | 6.5 ms | 6.0 ms | 14.5 ms | 8 GB RAM, 4 GB VRAM | under 20 s |
Sub-budgets (game thread, 60 fps): vehicle physics per car 0.15 ms x 20 cars = 3.0 ms, AI 1.0 ms, audio 0.8 ms, camera and HUD 0.5 ms. Streaming: track sections stream with no hitch over 33 ms. Online: car state 30 Hz send, interpolation 100 ms.

## Tests that prove each system
- Unit: tire curve evaluation, gear ratio math, lap timing, checkpoint order, handling preset validation.
- Shared vectors: `knowledge/data/racing_lap_vectors.json` (position streams plus expected lap validity and times) run by Unreal and the prototype.
- Functional/Automation: full-grid race to completion; wrong-way detection; photo mode lifecycle.
- Simulation: 1,000 headless AI laps per track, assert off-track time and wall hits; lap-time spread by difficulty.
- Perf captures: Unreal Insights on a 20-car race; frame-time histogram; physics step time.
- Soak: 2 h of races, memory growth under 2% per hour.
- Playtest: speed sensation survey, assist comfort test.
- BLOCKED here: all UE tests (no install). Prototype tests run here.

## Specialists
- [[vehicle-physics-engineer]] [LATER: prototype]
- [[track-designer]] [LATER: prototype]
- [[ai-driver-engineer]] [LATER: prototype]
- [[vehicle-audio-designer]] [LATER: vertical_slice]
- [[licensing-coordinator]] [HUMAN]: real cars and brands; only the director provides licenses.
- Existing roles: [[gameplay-engineer]], [[level-designer]], [[audio-designer]], [[vfx-artist]], [[technical-artist]], [[performance-engineer]], [[qa]].

## Systems kit: GenreRacing
- Plugin layout: `Unreal/REAL/Plugins/GenreRacing/` Runtime module `GenreRacing` (URacingVehicleMovement extending Chaos wheeled vehicle, URacingTireModel, URacingLineFollower, ARacingCheckpoint, URacingLapTracker, URacingGhostRecorder, URacingCameraModifier, URacingRubberBand) and Editor module `GenreRacingEditor` (racing line editor, spline-to-track tool, handling debug HUD). Blueprint bases: `BP_RacingVehicle`, `BP_RacingGameMode`.
- Schemas: `knowledge/schemas/genre_racing_vehicle.schema.json`, `_tire`, `_surface`, `_handling`, `_ai`, `_line`, `_track`, `_ghost`, `_photo`, `_customize`, `_camera`, `_audio`, `_mode`.
- Unreal MCP toolsets (Python via `python -m studio.gw`): create track from spline, place checkpoints, bake racing line, spawn grid, run AI lap test. Agent Skills: "track grey-box", "tune handling preset".
- Status: BLOCKED for compile and PIE here.

## Starter prototype (5 to 10 minutes)
- Grey-box: `Unreal/REAL/Content/Prototypes/Racing/L_RaceBox` (an 800 m loop with a hairpin, a chicane, a long straight, a kerb, and a surface change) and `proto/genres/racing/` (ThreeDog).
- Minute by minute: 0-1 skid-pad and straight; 1-3 time trial with a ghost; 3-6 five-car race with AI; 6-8 switch handling presets and assists; 8-10 photo mode and results.
- Proves the core loop: brake, turn in, apex, throttle, overtake, finish, ghost retry. Automated tests: lap validity, AI no-walls, ghost fidelity, handling preset window. Performance capture: frame times at 5 and 20 cars.
- Prototype in ThreeDog first (runs here), then Unreal (BLOCKED).

## Content recipes
1. New car: JSON (class, mass, power curve, tire set) then handling preset then audio set (MetaSounds layers) then model in Blender via MifBlender (BLOCKED if Blender is not installed) with original design; license record for every asset.
2. New track: Track Designer sketches rhythm (corner sequence, braking points, overtaking zones) then spline grey-box then checkpoints and racing line then AI soak test then art pass. Sculta for terrain sections (GPL-3.0, pipeline only).
3. New surface: physical material, grip row, audio and particle mapping; test `Racing.Tire.GripCurve`.
4. New livery: material instance parameters; stat-neutral.
5. Fab and Meshy remain disabled until director grants access.

## Blending
- Racing + [[shooter]] (combat racing): items versus pure skill; resolve by item tiers that never decide a race alone (cap catch-up at bounded boost).
- Racing + [[rpg]] / open world: free roam with streaming (World Partition) vs track determinism; use authored tracks inside the open world.
- Racing + [[sports]]: motorsport leagues need licensing.
- Racing + [[multiplayer-scale]]: ghost-based async play avoids netcode risk; real-time needs prediction.
- Conflict: physics realism vs arcade fun. Resolve with handling presets and assists as data.

## Licensing and ethics
- Real cars, brands, tracks, leagues, drivers and music need licenses the director provides (Licensing Coordinator [HUMAN]). Until then, all cars and tracks are original.
- Original tire and car names; check against trademarks.
- No loot boxes; no pay-to-win (no purchasable performance); monetization never targets children.
- Reckless-driving content is stylized; rating is the director's call.

## Open questions for the director
- Arcade, sim or combat racing first? It sets the physics scope.
- Confirm [350] km/h, [6]% rubber-banding and 20-car grid.
- Do we plan real licensed cars (cost and legal)? Default is original cars.
- Online ghosts or real-time multiplayer?
- Open-world track network or authored circuits?
- Gap: no Lore Keeper role exists to check narrative consistency in career modes; do not invent one.

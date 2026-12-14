---
tags: [genre, shooter]
aliases: [Shooter, FPS, TPS, Extraction, Battle Royale]
genre_id: shooter
kit: Unreal/REAL/Plugins/GenreShooter/
prototype: Unreal/REAL/Content/Prototypes/Shooter/ (grey-box map) and proto/genres/shooter/ (Godot or ThreeDog first)
status: module written; kit not started; prototype not started
---

# Shooter

> Shooters (FPS, TPS, extraction, battle royale) are won or lost on feel and trust. The player must feel that the shot they took is the shot that landed, that every weapon has a job and a counter, and that they can read the fight at a glance. The studio must master four things: a data-driven weapon framework, recoil and spread that are learnable, hit registration that is consistent under latency, and maps whose sightlines and timings are designed rather than accidental.
> Every system in this file is data-driven and reusable across games, never hard-coded for one game.

## Player fantasy
- Competence under pressure: "I out-aimed, out-positioned and out-thought them."
- Power with a cost: every gun is strong at something and weak at something else.
- Fairness: deaths are explainable (killcam, damage log) and never feel like the game cheated.
- Variants: tight arena duels (FPS/TPS), risk-and-reward raids with loss on death (extraction), last-squad-standing tension (battle royale).

## Core loop
- Moment to moment (seconds): see target, aim, fire a burst, control recoil, take cover or reposition, reload at a safe moment. Decision rhythm of 0.5 to 2 s per choice.
- Session (minutes): one round or raid of 5 to 25 min: spawn, loadout use, pick fights using sightlines and timings, objective or extraction, then killcam, results and replay.
- Long term (hours): weapon mastery (recoil patterns learned), unlocks that add sidegrades not power, ranked skill rating, map knowledge, cosmetic collection. Never pay-to-win.

## Must-have systems
| System | Data (schema) | UE5 features | Proof test |
|---|---|---|---|
| Weapon framework (data-driven): fire modes, ammo, reload, ADS, swap, attachments | `genre_shooter_weapon.schema.json` | Gameplay Ability System (fire/reload/ADS as abilities, attributes for ammo), Data Assets, Enhanced Input | `Shooter.Weapon.DataRoundTrip`: every weapon JSON validates and builds an identical runtime object; `Shooter.Weapon.NoHardcode` greps C++ for literal damage values |
| Recoil and spread: deterministic pattern plus bounded random, per-weapon | `genre_shooter_recoil.schema.json` | Curve assets, seeded random stream shared by client and server | `Shooter.Recoil.Determinism`: same seed and inputs give identical 30-shot impact positions on client and server (tolerance 0.1 cm); `Shooter.Recoil.Bounds`: spread never exceeds data max |
| Hitscan and projectile (travel time, drop, penetration, ricochet) | `genre_shooter_ballistics.schema.json` | Chaos scene queries (async traces), physical materials for penetration | `Shooter.Ballistics.Vectors`: shared test vectors (origin, dir, material stack, expected hit list) pass in Unreal and the Godot/ThreeDog proto |
| Hit registration with lag compensation (server rewind of hitboxes) | `genre_shooter_hitreg.schema.json` (rewind window, tolerances) | Iris replication, server-side hitbox history buffer, Network Prediction concepts | `Shooter.Hitreg.Ping100`: at 100 ms RTT, 50 ms jitter, 1% loss, at least 98% of client-confirmed center-mass hits are server-confirmed over 10,000 shots (director to confirm the [100] ms and the 98% threshold) |
| Damage and armor (body-zone multipliers, armor tiers, falloff curves) | `genre_shooter_damage.schema.json` | GAS Gameplay Effects, Attribute Sets | `Shooter.Damage.Table`: expected time-to-kill matrix (weapon x range x armor) matches the design sheet within 1 frame |
| Loadouts and economy (slots, attachments, budget or pick-limit) | `genre_shooter_loadout.schema.json` | Data Assets, GAS ability grants | `Shooter.Loadout.Legal`: validator rejects illegal combinations; `Shooter.Loadout.NoPay2Win`: no item in the store table has a stat delta |
| Aim assist for controllers (slowdown, rotational assist, target stickiness) | `genre_shooter_aimassist.schema.json` | Enhanced Input modifiers, input device detection | `Shooter.AimAssist.Off`: zero assist on mouse; `Shooter.AimAssist.Strength`: bot-driven test keeps controller accuracy within [10]% of mouse at mid-range (director to confirm) |
| Killcam, damage log and replays | `genre_shooter_replay.schema.json` | Replay system (demo net driver), Iris replay support | `Shooter.Replay.Fidelity`: replayed kill positions match live within 5 cm and 1 tick; killcam starts in under 1 s |
| Camera and gunfeel feedback (kick, FOV punch, muzzle, hit marker, audio) | `genre_shooter_gunfeel.schema.json` | Camera modifiers, Niagara, MetaSounds | `Shooter.Gunfeel.Latency`: input-to-muzzle-flash within 1 game-thread frame (see quality bar) |
| Destruction (cover that breaks, bounded) | `genre_shooter_destruction.schema.json` | Chaos Destruction (Geometry Collection, fields) | `Shooter.Destruction.Budget`: worst-case blast stays inside the 1.5 ms Chaos budget and fragments clean up in 10 s |
| Matchmaking hooks (interfaces only; no live service until director grants access) | `genre_shooter_match.schema.json` | Online Subsystem interfaces (disabled until access) | `Shooter.Match.Mock`: mock backend fills lobbies by skill rating within the spread rule |
| Spawn and game-mode logic (spawn scoring, objectives, extraction timers, zone shrink) | `genre_shooter_mode.schema.json` | Game Mode, Game State, Data Layers for mode variants | `Shooter.Spawn.NoSpawnKill`: 1,000 simulated spawns, zero within enemy line of sight in 98%+ (director to confirm) |

## Common pitfalls
- Hard-coding weapon numbers in code or Blueprints; balancing then requires a rebuild.
- Random recoil players cannot learn; or fully fixed patterns so punishing that low-skill players quit. Use a learnable pattern plus small bounded noise.
- Hit registration tuned on LAN only. Test with injected latency, jitter and loss from day one.
- Favor-the-shooter rewind with no cap: "shot around the corner" deaths. Cap rewind at [200] ms and show the dying player a fair killcam.
- Aim assist that makes the controller strictly better than mouse, or none at all so it is unplayable on pad.
- Time-to-kill so short that reaction cannot matter, or so long that damage is meaningless. Design the TTK matrix first.
- Silhouette clutter: effects, foliage and skins that hide enemies. Readability is a gate, not a polish item.
- Spawn-killing and long uncontested sightlines on competitive maps.
- Uncapped GAS prediction keys and replication bandwidth in 100-player battle royale.

## AAA quality bar
Measurable targets. Values in [brackets] are the director's to confirm.
- Input to shot: under 1 frame of game-thread delay (at 120 fps <= 8.3 ms; at 60 fps <= 16.7 ms), measured from input event timestamp to first muzzle-flash frame, p99.
- Hit registration: consistent at [100] ms ping (see `Shooter.Hitreg.Ping100`); no hit that the client's crosshair clearly showed is rejected more than 2% of the time.
- Frame rate: 60+ fps on console performance mode and low-end PC, 120 fps on PC target hardware; 1% lows no worse than 90% of average.
- Determinism: recoil and spread reproduce from seed; server tick 60 Hz minimum, [120] Hz for competitive modes.
- Readability: enemy silhouette contrast test passes at 50 m on every map, in every lighting set, with every cosmetic (automated luminance-contrast capture, plus a human blind test).
- Accessibility: full input remap, aim-assist strength slider, toggle-vs-hold options, colorblind-safe team colors plus shape cues, hit/kill audio visualizers, subtitles, screen-shake and FOV-punch sliders, motion-sickness FOV range 70 to 120.
- Fairness: no pay-to-win; server authoritative for damage, ammo, position.

## Reference games (principles only)
| Game | Principle studied | What we never copy |
|---|---|---|
| Lyra (Epic's sample project, study for architecture) | Modular game features, GAS-based weapons, experience definitions, data-driven loadouts | Its assets, names and maps are not shipped; we study the architecture and rewrite |
| Counter-Strike series | Economy, readable sightlines, learnable spray, sound as information | Maps, weapon names, guns, characters, trademarks |
| Apex Legends / Titanfall | Movement as skill expression, readable abilities in chaos | Legends, abilities, names, maps |
| DOOM (2016) | Push-forward combat rhythm, glory-kill risk and reward | Demons, weapons, art, music |
| Escape from Tarkov / Hunt | Extraction tension, loss stakes, sound-driven play | Items, maps, factions |
| Halo series | Sandbox with equal starts, strong weapon roles, shield-health rhythm | Characters, weapons, art |
Never copy characters, stories, worlds, levels, art, music, names or trademarks.

## Performance targets
Frame-time budgets at 60 fps (16.67 ms) and 120 fps PC (8.33 ms). Target numbers are plans until measured on a UE workstation.
| Platform | Frame rate | Game thread | Render thread | GPU | Memory | Load time |
|---|---|---|---|---|---|---|
| Console performance | 60 | 8.0 ms | 6.0 ms | 14.5 ms | within platform budget minus 10% headroom | map load under 20 s |
| Console quality | 30 | 16.0 ms | 12.0 ms | 30 ms | same | under 25 s |
| PC high | 120 | 4.0 ms | 3.5 ms | 7.5 ms | 12 GB RAM, 8 GB VRAM | under 15 s on SSD |
| PC low | 60 | 8.0 ms | 6.0 ms | 14.5 ms | 8 GB RAM, 4 GB VRAM | under 25 s |
Sub-budgets (game thread, 60 fps): ability/GAS 0.8 ms, hit tracing 0.5 ms, character movement 1.5 ms, animation 2.0 ms, replication 1.0 ms, destruction 1.5 ms. Network: server tick 60 Hz, client send 60 Hz, bandwidth under 64 kbit/s per client for 12 players and under 128 kbit/s with interest management at 100 players.

## Tests that prove each system
- Unit: weapon JSON validation, damage math, recoil determinism, loadout legality (`python -m pipelines.content.validate_data`).
- Shared vectors: `knowledge/data/shooter_ballistics_vectors.json` run by Unreal automation and the Godot/ThreeDog prototype.
- Functional (UE Automation / Gauntlet): fire-to-hit round trip, ADS, reload cancel, swap, armor.
- Network simulation: `Net.PktLag`, `Net.PktLagVariance`, `Net.PktLoss` at 0/50/100/150 ms; assert hit acceptance, rubber-banding count (under 1 correction per 60 s at 100 ms), no desync over a 30 min soak with 12 bots (100 for BR).
- Perf capture: Unreal Insights trace of a 12-bot match; frame-time histogram per platform vs budget above; Chaos Destruction worst-case.
- Soak: 4 h bot match, no memory growth above 2% per hour, zero crashes.
- Playtest: blind TTK perception test, silhouette readability test, controller vs mouse accuracy comparison.
- All Unreal-dependent tests are BLOCKED in the cloud container (no UE install); they run on a UE workstation via `Tools/unreal/build/build.py tests`. The prototype tests run here.

## Specialists
- [[weapons-designer]] [LATER: prototype]: weapon roles, data tables, loadouts, damage and armor.
- [[ballistics-hitreg-engineer]] [LATER: prototype]: hitscan, projectiles, lag compensation.
- [[netcode-specialist]] [LATER: vertical_slice]: Iris replication, prediction, soak tests.
- [[recoil-gunfeel-tuner]] [LATER: prototype]: recoil, spread, aim assist, feedback.
- [[competitive-map-designer]] [LATER: prototype]: lanes, sightlines, timings, spawns.
- Existing studio roles that work here: [[gameplay-engineer]], [[network-engineer]], [[level-designer]], [[systems-designer]], [[animator]], [[audio-designer]], [[vfx-artist]], [[performance-engineer]], [[qa]].
- Cross-genre: [[multiplayer-scale]] for battle royale scale, servers, anti-cheat and matchmaking; [[horror]] for tension in extraction.

## Systems kit: GenreShooter
- Plugin layout: `Unreal/REAL/Plugins/GenreShooter/` with Runtime module `GenreShooter` (UShooterWeaponComponent, UShooterFireAbility, UShooterRecoilModel, UShooterHitValidator, UShooterRewindBuffer, UShooterAimAssistComponent, UShooterDamageCalculator, UShooterLoadoutComponent) and Editor module `GenreShooterEditor` (weapon data asset factory, ballistics debug visualizer). Blueprint bases: `BP_ShooterWeaponBase`, `BP_ShooterCharacter`, `BP_ShooterGameMode`.
- Schemas: `knowledge/schemas/genre_shooter_weapon.schema.json`, `_recoil`, `_ballistics`, `_hitreg`, `_damage`, `_loadout`, `_aimassist`, `_replay`, `_gunfeel`, `_destruction`, `_match`, `_mode` (all engine-neutral JSON, Z-up, metres, SI).
- Unreal MCP toolsets (Python, through `python -m studio.gw` only): spawn weapon from data, build firing-range grey-box, run a bot match in PIE and export hit logs, capture screenshots for silhouette tests. Agent Skills: "new weapon from data", "map sightline analysis", "hitreg soak".
- Status: BLOCKED for compile and PIE in the cloud container.

## Starter prototype (5 to 10 minutes)
- Grey-box: `Unreal/REAL/Content/Prototypes/Shooter/L_ShooterBox` (a 60 x 60 m arena with three lanes, one mid-height platform, two cover types, one breakable wall) and `proto/genres/shooter/` (ThreeDog web build, same map JSON).
- Minute by minute: 0-1 range with static targets (learn recoil); 1-3 three weapons (rifle, shotgun, marksman) against standing bots; 3-6 moving bots with armor tiers; 6-8 a 4 v 4 bot round with killcam; 8-10 end results screen with damage log.
- Proves the core loop: aim, burst, recoil control, reposition, kill, replay. Automated tests: weapon data round trip, recoil determinism, TTK matrix, and a bot that clears the course. Performance capture: frame-time histogram plus input-to-flash latency from a screen-capture run at 60 and 120 fps.
- Prototype first in ThreeDog (runs here), then Unreal (BLOCKED here).

## Content recipes
1. New weapon: Game Designer writes the JSON (role, TTK row, counter) then Recoil & Gunfeel Tuner sets the recoil curve then art. Blender model via MifBlender (BLOCKED if Blender is not installed here); animations; audio via MetaSounds; license record in `knowledge/asset-registry/registry.json` for every asset. Fab and Meshy stay disabled until the director grants access.
2. New map: Map Designer's whiteboard (lanes, timings table with seconds from spawn to every contested point) then grey-box via the grey-box Agent Skill (BLOCKED here) then sightline analysis then art pass with silhouette contrast check.
3. New attachment: schema entry with strictly sidegrade stat deltas; test `Shooter.Loadout.Legal`.
4. Destructible cover: Geometry Collection with Chaos fields; Sculta (GPL-3.0, pipeline tool only, never bundled) for generation; cap fragments at 200 per object.
5. Mode: data entry in `genre_shooter_mode`; Data Layers for per-mode props.

## Blending
- Shooter + [[horror]]: deterministic gunfeel vs scripted scares; resolve by a tension director that adjusts spawn/ammo, never aim.
- Shooter + [[rpg]]: loot and levels versus competitive fairness; keep PvP stat-normalized, allow RPG progression in PvE only.
- Shooter + [[multiplayer-scale]]: authority, interest management, anti-cheat.
- Shooter + [[stealth]] and [[survival]]: sound propagation, ammo scarcity; do not change the hitreg path.
- Conflict: physics-driven destruction versus server authority. Resolve by server-authoritative destruction events with client-side cosmetic debris only.

## Licensing and ethics
- Real gun makes, models and brand names need the director's license. Use original or generic weapon designs.
- Music, voice and any celebrity or athlete likeness need licenses from the director.
- No loot boxes; no pay-to-win (cosmetics only, no stat items); monetization never targets children, and children's games are free or premium only.
- Violence level and rating are the director's call; offer a stylized or non-gore setting by default for broad ratings.
- Anti-cheat and online connectors are disabled until the director grants access.

## Open questions for the director
- Confirm the [100] ms ping target, the 98% acceptance threshold and the [200] ms rewind cap.
- Which sub-genre first: arena FPS, TPS, extraction or battle royale? This sets scope (battle royale needs [[multiplayer-scale]]).
- Target ESRB/PEGI band and violence style.
- 120 fps on PC: confirm target hardware spec.
- PvP at launch or PvE first?
- Gap: no Lore Keeper role exists in the studio yet for lore consistency in story-driven shooters. Do not invent it; the director decides whether to add one.

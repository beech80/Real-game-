---
tags: [genre, multiplayer-scale]
aliases: [Multiplayer at Scale, MMO-lite, Battle royale, Large PvP, Live service]
genre_id: multiplayer-scale
kit: Unreal/REAL/Plugins/GenreMultiplayerScale/
prototype: Unreal/REAL/Content/Prototypes/MultiplayerScale/ (grey-box map) and proto/genres/multiplayer-scale/ (Godot or ThreeDog first)
status: module written; kit not started; prototype not started
---

# Multiplayer at Scale

> This module covers games where many players share one world or match: MMO-lite hubs, battle royale, large PvP and live-service games. Players want a game that is fast, fair and alive: a match that starts quickly, a server that holds its tick rate with the full crowd, no cheaters and no way to buy power. The studio must master server architecture, interest management and replication optimization (Iris), server authority and anti-cheat, matchmaking, parties and clans, and a protected live economy. Every system in this file is data-driven and reusable across games, never hard-coded for one game. Hard truth up front: this container has no Unreal Engine, no server fleet, no network of real players and no online service access, so everything here is planned, and every load, soak and network test is BLOCKED for verification here. Online service adapters (EOS, Steam, anti-cheat vendors) are disabled in `pipelines/disabled/registry.py` until the director grants access.

## Player fantasy
"I am one of many in a living world, and my skill and time are what count." The player joins quickly with friends, feels responsive combat or play even at 60 to 100 ms ping, trusts that opponents are not cheating, and sees the world change with live events.

## Core loop
- Moment to moment (seconds): play the genre's action (move, fight, trade, interact) with prediction so the input feels instant; see other players smoothly.
- Session (minutes): queue with a party, load into a match or zone, play a [20 to 30 minute] match or a [30 to 60 minute] zone session, get rewards and a clear result.
- Long term (hours): progression (cosmetic and sideways unlocks, ranks), guild or clan membership, seasonal live events, a stable economy where time and skill, never money, determine power.

## Must-have systems
| System | Data (schema) | UE5 features | Proof test |
|---|---|---|---|
| Dedicated server fleet | `genre_mp_fleet.schema.json`: regions, instance types, players per instance, scale rules, warm pool size, health checks | Dedicated server build target, container image, Unreal Insights, Gauntlet; orchestrator adapter DISABLED until access | Load test: simulate [N] bots per instance at target tick for [1 hour], no crash; fleet scales from 10 to [1,000] instances in a staging run (BLOCKED here) |
| Server meshing or sharding (only if needed) | `genre_mp_topology.schema.json`: shard or cell layout, handoff rules, border overlap, max entities per cell | World Partition, custom cell authority, Iris replication, Data Layers | Handoff test: a player and a projectile cross a border without loss or duplication over [10,000] crossings |
| Interest management | `genre_mp_relevancy.schema.json`: relevancy radius per class, priority, update rate tiers, fog-of-war rules | Iris replication filters and prioritizers, Replication Graph study, Mass for crowds | Bandwidth test: per-client average under budget at [N] players; enemy beyond relevancy invisible (no leaks to wallhack) |
| Replication optimization (Iris) | `genre_mp_replication.schema.json`: per-class update frequency, quantization, delta compression, priority | Iris, Network Prediction, quantized vectors, push model | Profile: server net time per frame under budget; bytes per player per second recorded in captures |
| Server authority | `genre_mp_authority.schema.json`: list of server-owned state (health, inventory, position validation), sanity bounds | Server RPC validation, Character Movement server correction, Gameplay Ability System | Audit test: every client RPC has a validator; fuzz test sends [1M] malformed or out-of-range RPCs without crash or state change |
| Anti-cheat | `genre_mp_anticheat.schema.json`: server-side checks (speed, rate of fire, impossible aim, resource creation), vendor adapter config | Server-side heuristics here; vendor adapter (for example Easy Anti-Cheat) DISABLED until access | Synthetic cheat bots (speedhack, teleport, aimbot-like) detected at [99%] server-side in staging; false positive rate under [0.01%] on recorded human play |
| Matchmaking | `genre_mp_matchmaking.schema.json`: queues, skill rating (Glicko-2 or equivalent), party rules, latency limits, widening schedule, backfill | Matchmaking service (custom or provider), Online Subsystem DISABLED until access | Simulation: [1,000,000] synthetic players; median wait under [30 s] at peak and [60 s] off-peak; skill spread within [data] bounds; party fairness |
| Parties, guilds and clans | `genre_mp_social.schema.json`: party size, invites, guild ranks, permissions, rosters, chat rules | Online Subsystem social interfaces DISABLED until access; local mock for tests | Functional test with mock service: join, leave, kick, promote, permissions enforced |
| Live economy | `genre_mp_economy.schema.json`: currencies, sinks, sources, price tables, trade rules, caps, anti-dupe, audit log | Server-side ledger (transaction log with idempotency keys), Data Assets | Simulation: [1 year] of synthetic players; inflation under [x%] per month; dupe fuzz test finds no duplication; every transaction idempotent |
| No pay-to-win policy | `genre_mp_monetization.schema.json`: allowed item classes (cosmetic only), forbidden classes (stats, power, loot boxes) | Data validator | Validator test: gate fails if any purchasable item changes gameplay stats; director approval for any monetization |
| Live events (Add-on B) | `genre_mp_events.schema.json` (placeholder): schedule, modifiers, rewards | Data-driven event system | GAP: Add-on B does not exist in the studio yet; see Open questions |
| Telemetry and ops | `genre_mp_telemetry.schema.json`: events, privacy rules, retention | Insights, structured logging; cloud adapters DISABLED until access | Test: no personal data in events; schema validated |

## Common pitfalls
- Designing for [N] players without measuring. Set budgets per player for CPU, bandwidth and memory first.
- Trusting the client: any value from the client is hostile. Validate and bound.
- Wallhack data leaks: replicating enemies outside relevancy. Use interest management for secrecy as well as bandwidth.
- Hit registration complaints at 100 ms ping: use lag compensation with bounded rewind (see [[ballistics-hitreg-engineer]] and [[netcode-specialist]] from [[shooter]]).
- Matchmaking tradeoffs: fast versus fair. Widen skill window by schedule, and show the player what is happening.
- Economy exploits: duplication, bot farming, inflation. Server ledger, idempotency, caps, monitoring.
- Pay-to-win creep: monetization that sells advantage; forbidden.
- Live events that break saves or the economy; ship them with a kill switch and a rollback plan.
- Content cadence with no pipeline: live service dies without a content plan.
- Disconnect and reconnect bugs: persist a reconnect token and the state for [N] minutes.
- Toxicity and harassment: reporting, mute and moderation tools needed from the start.

## AAA quality bar
Values in [brackets] are the director's to confirm.
- Players per server: [N = 100] players per server instance (battle royale) or [N = 200] per zone (MMO-lite), at a server tick of [30 Hz] (combat-heavy [60 Hz]); server frame under [33 ms] (or [16 ms]) at the 95th percentile with full load.
- Client: 60 fps performance mode and 30 fps quality mode; input acknowledged in one frame through prediction; correction visible under [1% of frames].
- Bandwidth: under [64 kbps] average and [128 kbps] peak per client downstream; [16 kbps] upstream.
- Latency: playable up to [100 ms] RTT with lag compensation; region assignment so [90%] of players are under [80 ms].
- Matchmaking: median wait under [30 s] at peak; match quality score above [data threshold]; backfill under [10 s].
- No pay-to-win: [100%] of purchasable items cosmetic; audited by validator.
- Protected economy: zero known duplication exploits in release; every transaction logged and reversible by support tooling.
- Availability: [99.9%] monthly for matchmaking and login; graceful degradation.
- Security: server-authoritative for all gameplay state; anti-cheat detections measured in staging.
- Accessibility: text chat alternatives, voice-to-text, ping system, color-blind modes, report tools.

## Reference games (principles only)
| Game | Principle studied | What we never copy |
|---|---|---|
| Fortnite | Large match flow, live events as shared moments, Iris-scale replication | Its map, characters, items, brand |
| Apex Legends | Ping system, squad play, fast matchmaking | Legends, weapons, names |
| PUBG | Large-map battle royale loop, ballistics | Its map, items, names |
| Guild Wars 2 | Event-driven open zones, no gear treadmill | Its world, professions, lore |
| EVE Online | Player-driven economy, single shard ambition, economy governance | Its universe, factions |
| Destiny 2 | Live-service cadence, activity design | Its worlds, characters |
| Final Fantasy XIV | Fair subscription model, queue and role systems | Its content, characters |

Never copy characters, stories, worlds, levels, art, music, names or trademarks.

## Performance targets
Per platform: 60 fps performance and 30 fps quality unless stated.
- Client game thread [6 ms], render [5 ms], GPU [12 ms] at 60 fps at [100] visible players in a worst-case scene; networking budget [1 ms] client.
- Server: [N=100] at [30 Hz]: tick [33 ms] budget, average [20 ms]; net serialization under [8 ms]; memory [<= 8 GB] per instance, [<= 2 vCPU] target per match (to confirm).
- Load into match: under [20 s] on console; matchmaking-to-spawn under [60 s] median.
- Replication: Iris with quantization; budget per player [<= 1 kB/s] average per observed entity class (to measure).
- Fleet: cost per player-hour tracked; warm pool covers [95%] of demand spikes.

## Tests that prove each system
- Unit: matchmaking rating math, economy ledger idempotency, authority validators, relevancy filters.
- Functional (UE automation, BLOCKED here): multi-client PIE tests, handoff test, reconnect test.
- Bot soak: [N] headless bots on a dedicated server for [1 hour], then [24 hours], with crash, memory leak and tick regressions tracked (BLOCKED here).
- Network emulation: packet loss [2%], latency [150 ms] jitter [30 ms]; gameplay remains correct.
- Simulation: matchmaking and economy at synthetic scale (can run here in Python as engine-neutral simulation; results are model-based and do not prove production behavior).
- Security: RPC fuzzing, cheat bot library, replay review of flagged sessions.
- Perf: Unreal Insights server and client captures.
- Mock only: the studio's mocks label themselves MOCK. Nothing here claims a real fleet test.

## Specialists
- [[server-architecture-engineer]] [LATER: vertical_slice]: server architecture, fleet scaling tests.
- [[anti-cheat-specialist]] [LATER: alpha]: server authority audits, anti-cheat integration (adapters disabled until access).
- [[matchmaking-engineer]] [LATER: alpha]: matchmaking service, skill rating.
- [[live-economy-analyst]] [LATER: beta]: economy dashboards, exploit detection.
- Existing studio roles: [[network-engineer]], [[gameplay-engineer]], [[performance-engineer]], [[systems-designer]], [[build-release]], [[engine-tools-engineer]], [[qa]], [[producer]]. Also [[netcode-specialist]] from [[shooter]] for prediction and [[large-scale-performance-engineer]] from [[strategy]].

## Systems kit: GenreMultiplayerScale
- Plugin layout: `Unreal/REAL/Plugins/GenreMultiplayerScale/` with Runtime module `GenreMultiplayerScale` (classes: `UServerAuthorityComponent`, `URelevancyPolicy`, `UMatchmakingClient` (interface only), `UPartySubsystem` (interface and mock), `UEconomyLedger`, `UMonetizationValidator`, `URateLimiter`) and Editor module `GenreMultiplayerScaleEditor` (relevancy visualizer, bandwidth report). Blueprint bases: `BP_MatchGameMode`, `BP_LobbyState`.
- Server-side services (outside the game binary) under `Tools/` as engine-neutral code: matchmaking simulator, economy simulator, bot swarm.
- Schemas in `knowledge/schemas/genre_mp_*.schema.json`: fleet, topology, relevancy, replication, authority, anticheat, matchmaking, social, economy, monetization, events, telemetry.
- Unreal MCP toolsets (Python, through `python -m studio.gw`) and Agent Skills: configure Iris filters, run dedicated-server PIE smoke, capture net profile, grey-box a test arena. BLOCKED here. Online adapters stay disabled until the director grants access.

## Starter prototype (5 to 10 minutes)
A grey-box arena with [8 to 16] bot players on a local dedicated server (loopback only), relevancy zones and a mock matchmaking queue and party.
- Minute 0 to 2: create a party and queue against a mock service; match forms by rating.
- Minute 2 to 6: play in the arena; bots join and leave; replication under packet-loss emulation.
- Minute 6 to 8: a scripted cheater bot is detected by the server and removed.
- Minute 8 to 10: match ends, economy ledger grants cosmetic reward, replay of a transaction is rejected.
Proves: server authority, relevancy, prediction, matchmaking logic, ledger idempotency, anti-cheat heuristics.
Automated tests: bot soak of [10 minutes]; fuzz test; matchmaking simulation of [100,000] synthetic players. Performance capture of server tick and per-client bandwidth. Build first in Godot or ThreeDog at `proto/genres/multiplayer-scale/` (logic and simulations), then in Unreal at `Unreal/REAL/Content/Prototypes/MultiplayerScale/` (BLOCKED here).

## Content recipes
1. Zone or map: grey-box, relevancy grid, spawn data, border handoff markers, bot test run.
2. Live event (Add-on B GAP): until Add-on B exists, author events as data rows and test locally.
3. Cosmetic item: art via MifBlender, Sculta, Fab (disabled until access), license record, validator confirms no gameplay effect.
4. Economy item and sink: ledger row, price curve, simulation run.
5. Matchmaking queue: data row, simulation, latency map.
Blender is not installed here (BLOCKED); Fab and Meshy disabled until access; UE steps BLOCKED.

## Blending
- [[shooter]]: battle royale and extraction; conflict of lag compensation with scale; resolve with shared netcode specialists and bounded rewind.
- [[survival]]: persistent shared worlds; conflict of large bases with replication cost; resolve with chunked persistence and relevancy.
- [[rpg]]: MMO-lite; conflict of quest state with shard handoff; resolve with server-authoritative world state.
- [[roguelike]]: shared daily seeds and leaderboards; conflict of offline play; resolve with replay validation.
- [[racing]], [[sports]], [[fighting]]: lobby and ranked ladders; conflict of rollback or fixed-tick netcode with a server fleet; resolve by choosing a per-mode network model.
- [[strategy]]: large persistent worlds; conflict of lockstep and authoritative servers; resolve per mode.

## Licensing and ethics
No loot boxes; no pay-to-win; monetization never targets children, and children's games are free or premium only and have no open chat or unmoderated social features. Any monetization needs the director's approval. Real brands, music and likenesses need director-provided licenses. Player data: minimal collection, no personal data in telemetry, compliance with child privacy and data law is a director and legal decision. Anti-cheat vendors, EOS, Steam and store connectors are disabled in `pipelines/disabled/registry.py` until the director grants access. Anti-cheat must be proportionate and privacy-respecting; kernel-level tools need director approval. Toxicity tooling (reporting, mute, moderation) is required.

## Open questions for the director
- Target [N] players per server (100? 200? more?) and target tick rate [30 Hz or 60 Hz]?
- Game form: battle royale, MMO-lite hub, or large PvP? Persistent world or match-based?
- Regions and hosting budget (cloud provider, cost per player-hour)? Providers need director access.
- Which online services and anti-cheat vendor (EOS, Steam, other)? All disabled until access is granted.
- Business model: premium, free with cosmetics (adults only), or subscription? Needs director approval.
- Add-on B (live events) does not exist in the studio yet: this is a gap. Should it be specified and built, and when?
- Moderation and age policy (open chat, voice)?
- Cross-play and cross-progression targets?

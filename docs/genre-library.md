# Genre library

Each genre has a module (`knowledge/genres/<id>.md`), specialists (`agents/`), a systems kit (`Unreal/REAL/Plugins/Genre<Name>/`) and a starter prototype (`Unreal/REAL/Content/Prototypes/<Genre>/`, first in `proto/genres/<id>/`). Generated from `knowledge/genres/index.json` by `python -m studio genres sync`.

| Genre | Module | Specialists | Kit | Prototype | Known gaps |
|---|---|---|---|---|---|
| [[shooter]] Shooter | written | Weapons Designer [LATER: prototype], Ballistics & Hit-Registration Engineer [LATER: prototype], Netcode Specialist [LATER: vertical_slice], Recoil & Gunfeel Tuner [LATER: prototype], Map Designer (competitive layouts) [LATER: prototype] | not started | not started | UE verification BLOCKED (no UE workstation) |
| [[racing]] Racing | written | Vehicle Physics Engineer [LATER: prototype], Track Designer [LATER: prototype], AI Driver Engineer [LATER: prototype], Vehicle Audio Designer [LATER: vertical_slice], Licensing Coordinator [HUMAN] | not started | not started | UE verification BLOCKED (no UE workstation) |
| [[sports]] Sports | written | Sports Simulation Designer [LATER: prototype], Player Animation Lead (motion matching) [LATER: vertical_slice], Commentary & Presentation Designer [LATER: vertical_slice], Team AI Engineer [LATER: prototype], Licensing Coordinator [HUMAN] | not started | not started | UE verification BLOCKED (no UE workstation) |
| [[rpg]] RPG / Open World | written | Quest Systems Engineer [LATER: prototype], Dialogue Systems Engineer [LATER: prototype], Itemization Designer [LATER: prototype], Companion AI Designer [LATER: vertical_slice], Open-World Content Planner [LATER: vertical_slice], Character Progression Designer [LATER: prototype] | not started | not started | UE verification BLOCKED (no UE workstation) |
| [[horror]] Horror | written | Atmosphere & Tension Designer [LATER: prototype], Audio Scare Designer [LATER: prototype], Creature AI Designer [LATER: prototype], Lighting Mood Specialist [LATER: prototype] | not started | not started | UE verification BLOCKED (no UE workstation) |
| [[fighting]] Fighting | written | Frame Data Designer [LATER: prototype], Rollback Netcode Engineer [LATER: vertical_slice], Combo & Move-List Designer [LATER: prototype], Character Balance Lead [LATER: alpha], Training Mode Designer [LATER: vertical_slice] | not started | not started | UE verification BLOCKED (no UE workstation) |
| [[strategy]] Strategy & Simulation | written | Simulation Engineer [LATER: prototype], AI Opponent Designer [LATER: prototype], Economy Simulation Designer [LATER: prototype], UI Information Designer [LATER: prototype], Large-Scale Performance Engineer [LATER: prototype] | not started | not started | UE verification BLOCKED (no UE workstation) |
| [[platformer]] Platformer & Action-Adventure | written | Traversal & Movement Designer [LATER: prototype], Combat Designer [LATER: prototype], Level Pacing Designer [LATER: prototype], Boss Designer [LATER: vertical_slice] | not started | not started | UE verification BLOCKED (no UE workstation) |
| [[survival]] Survival & Crafting | written | Survival Systems Designer [LATER: prototype], Crafting & Recipe Designer [LATER: prototype], Base Building Engineer [LATER: prototype], Ecosystem & Wildlife AI Designer [LATER: vertical_slice] | not started | not started | UE verification BLOCKED (no UE workstation) |
| [[stealth]] Stealth | written | AI Perception Designer [LATER: prototype], Stealth Level Designer [LATER: prototype], Systemic Interaction Designer [LATER: prototype] | not started | not started | UE verification BLOCKED (no UE workstation) |
| [[multiplayer-scale]] Multiplayer at Scale | written | Server Architecture Engineer [LATER: vertical_slice], Anti-Cheat Specialist [LATER: alpha], Matchmaking Engineer [LATER: alpha], Live Economy Analyst [LATER: beta] | not started | not started | UE verification BLOCKED (no UE workstation) |
| [[roguelike]] Roguelike / Roguelite | written | Procedural Run Designer [LATER: prototype], Synergy & Build Designer [LATER: prototype] | not started | not started | UE verification BLOCKED (no UE workstation) |
| [[puzzle-narrative]] Puzzle & Narrative Adventure | written | Puzzle Designer [LATER: prototype], Hint System Designer [LATER: prototype], Interactive Narrative Designer [LATER: prototype] | not started | not started | UE verification BLOCKED (no UE workstation) |
| [[rhythm]] Rhythm & Music | written | Rhythm Systems Engineer [LATER: prototype], Chart/Beatmap Designer [LATER: prototype], Music Licensing Coordinator [HUMAN] | not started | not started | UE verification BLOCKED (no UE workstation) |
| [[vr-xr]] VR / XR (future) | written | VR Interaction Designer [LATER: prototype], Comfort & Motion Specialist [LATER: prototype], XR Performance Engineer [LATER: prototype] | not started | not started | UE verification BLOCKED (no UE workstation) |
| [[mobile-web]] Mobile & Web Spin-offs | missing | Mobile UX Designer [LATER: prototype], Mobile Performance Engineer [LATER: prototype] | not started | not started | UE verification BLOCKED (no UE workstation) |

## Build order

1. Modules for all 16 genres (done when every row says written).
2. The director picks the first [3] genres; each gets its kit and starter prototype, one at a time, shown to the director before the next.

## Blends

When a brief mixes genres, every matching module loads and these known conflicts are listed in the game's plan:

| Blend | Conflict | Resolution |
|---|---|---|
| fighting + platformer | frame-perfect deterministic combat vs physics-driven movement and combat | run combat on the deterministic fixed tick; keep physics cosmetic (ragdolls, debris) |
| fighting + multiplayer-scale | rollback needs full determinism; large servers rely on authority + interest management | rollback only for small matches; server authority for the hub |
| strategy + shooter | lockstep determinism vs client-predicted shooting | separate the simulation layer (lockstep) from the player avatar layer (predicted, server-authoritative) |
| horror + multiplayer-scale | authored tension pacing vs many players breaking it | per-group tension director; scares scale with group size |
| roguelike + rpg | permadeath and short runs vs long persistent progression and quests | meta-progression carries character growth; quests live in the hub, runs stay short |
| survival + horror | resource scarcity grind vs dread pacing | the tension director also paces scarcity; no grind walls in calm phases |
| rhythm + shooter | audio-locked timing vs network latency | judge timing locally with latency calibration; the server validates results, not timing |
| racing + sports | physics vehicles vs rules-engine sports outcomes | rules engine owns scoring; physics owns motion |
| vr-xr + platformer | forced camera motion vs comfort | comfort options first: teleport/snap turn, no camera shake |
| mobile-web + multiplayer-scale | thermal and battery budgets vs constant networking and high tick rates | low-rate updates, session-based play, server authority |

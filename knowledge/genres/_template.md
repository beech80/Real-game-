---
tags: [genre, <genre-id>]
aliases: [<Genre name>]
genre_id: <genre-id>
kit: Unreal/REAL/Plugins/Genre<Name>/
prototype: Unreal/REAL/Content/Prototypes/<Genre>/ (grey-box map) and proto/genres/<genre-id>/ (Godot or ThreeDog first)
status: module written; kit not started; prototype not started
---

# <Genre name>

> One paragraph: what this genre is for players, and what the studio must master to make it at AAA quality.
> Every system in this file is data-driven and reusable across games, never hard-coded for one game.

## Player fantasy
## Core loop
- Moment to moment (seconds):
- Session (minutes):
- Long term (hours):
## Must-have systems
For each system: what it does, the data it reads (schema name in `knowledge/schemas/`), the UE5 features used, and the test that proves it works.
| System | Data (schema) | UE5 features | Proof test |
|---|---|---|---|
## Common pitfalls
## AAA quality bar
Measurable targets: input latency, frame rate, determinism, readability, accessibility. Values in [brackets] are the director's to confirm.
## Reference games (principles only)
| Game | Principle studied | What we never copy |
|---|---|---|
Never copy characters, stories, worlds, levels, art, music, names or trademarks.
## Performance targets
Per platform: frame rate (60 performance / 30 quality unless stated), frame-time budget split (game, render, GPU), memory, load time.
## Tests that prove each system
Automated tests (unit, functional, Gauntlet/automation), perf captures, soak tests, simulations.
## Specialists
Links to the specialist agent files, with their tags [NOW], [LATER: milestone] or [HUMAN]. Existing studio roles that also work in this genre.
## Systems kit: Genre<Name>
- Plugin layout (Runtime and Editor modules, C++ classes, Blueprint base classes).
- JSON schemas in `knowledge/schemas/genre_<id>_*.schema.json`.
- Unreal MCP toolsets (Python) and Agent Skills for building content in this genre.
## Starter prototype (5 to 10 minutes)
The grey-box map, what the player does minute by minute, how it proves the core loop, its automated tests and its performance capture. Prototype first in Godot or ThreeDog where faster, then in Unreal.
## Content recipes
Step-by-step recipes for the genre's typical content (for example a weapon, a track, a quest, a boss, a level) with MifBlender, Sculta, GLSL Studies, Fab and Unreal Canvas. Mark steps that are BLOCKED here (no UE workstation, Blender not installed, Fab/Meshy disabled until access).
## Blending
Common blends with other genres, the conflicts (for example deterministic rules vs physics-driven combat) and how to resolve them. Links to the other modules.
## Licensing and ethics
Real brands, cars, leagues, athletes, music and celebrities need licenses from the director. No loot boxes; no pay-to-win; monetization never targets children.
## Open questions for the director

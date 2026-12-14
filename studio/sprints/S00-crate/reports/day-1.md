# S00 daily report: day 1 of 4

Sprint goal: Add a sci-fi supply crate with a glowing panel and an open animation

## Done today (merged into `sprint/S00`)

- **CRATE-002** Model the crate in Sculta (body, glowing panel, hinged lid) (owner artist-3d, reviewed by technical-artist)
- **CRATE-003** Port a GLSL Studies hex-grid glow to the panel shader (owner technical-artist, reviewed by artist-3d)
- **CRATE-004** Crate open sound (owner audio-designer, reviewed by game-designer)

## Sent back today

- nothing

## Held or blocked

- **CRATE-001** merge held: vectors.unreal could not run here (approval requests APR-80b3280b)

## Gates that fired today

| gate | ok | fail | blocked |
|---|---|---|---|
| asset_validation | 2 | 0 | 0 |
| docs | 1 | 0 | 0 |
| license | 3 | 0 | 0 |
| perf | 1 | 0 | 0 |
| vectors.python | 1 | 0 | 0 |
| vectors.unreal | 0 | 0 | 1 |
| warnings.python | 2 | 0 | 0 |

## Budget

Sprint spend so far: $0.00 of $150.00 (0%); the Producer pauses work and asks you at 80%.
- Replay sprint: the agents' work was replayed from recorded steps, so no model tokens were spent; tools, gates, reviews and merges ran for real.

## Waiting for you

- `APR-80b3280b` gate_waiver for CRATE-001:vectors.unreal: Studio.Interactable.SharedVectors needs UnrealEditor-Cmd; no engine on this machine

## Status

| task | owner | status |
|---|---|---|
| CRATE-001 | game-designer | blocked |
| CRATE-002 | artist-3d | done |
| CRATE-003 | technical-artist | done |
| CRATE-004 | audio-designer | done |
| CRATE-005 | prototyper | todo |
| CRATE-006 | gameplay-engineer | todo |
| CRATE-007 | engine-tools-engineer | todo |
| CRATE-008 | qa | todo |
| CRATE-009 | build-release | todo |

## Plan for tomorrow

- CRATE-007: Import, material and placement in Unreal through Unreal MCP (engine-tools-engineer)

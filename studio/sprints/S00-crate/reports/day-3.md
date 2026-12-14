# S00 daily report: day 3 of 5

Sprint goal: Add a sci-fi supply crate with a glowing panel and an open animation

## Done today (merged into `sprint/S00`)

- **CRATE-005** Crate in the Godot and ThreeDog prototypes from the same data (owner prototyper, reviewed by engine-tools-engineer)

## Sent back today

- nothing

## Held or blocked

- **CRATE-006** merge held: perf, unreal.compile.Win64, unreal.compile.Linux, unreal.automation could not run here (approval requests APR-840b2448, APR-fc3f7495, APR-b7ae69f4, APR-d7cc31a4)
- **CRATE-007** merge held: unreal.editor could not run here (approval requests APR-ab1a9f02)

## Gates that fired today

| gate | ok | fail | blocked |
|---|---|---|---|
| data_refs | 1 | 0 | 0 |
| docs | 3 | 0 | 0 |
| perf | 0 | 0 | 1 |
| smoke.godot | 2 | 0 | 0 |
| smoke.threedog | 2 | 0 | 0 |
| unreal.automation | 0 | 0 | 1 |
| unreal.compile.Linux | 0 | 0 | 1 |
| unreal.compile.Win64 | 0 | 0 | 1 |
| unreal.editor | 0 | 0 | 1 |
| vectors.godot | 2 | 0 | 0 |
| vectors.python | 2 | 0 | 0 |
| vectors.threedog | 2 | 0 | 0 |
| warnings.godot | 1 | 0 | 0 |

## Budget

Sprint spend so far: $0.00 of $150.00 (0%); the Producer pauses work and asks you at 80%.
- Replay sprint: the agents' work was replayed from recorded steps, so no model tokens were spent; tools, gates, reviews and merges ran for real.

## Waiting for you

- `APR-840b2448` gate_waiver for CRATE-006:perf: asset budgets ok (0 meshes); frame-time capture needs an Unreal build on the perf machine
- `APR-fc3f7495` gate_waiver for CRATE-006:unreal.compile.Win64: no Unreal Engine 5.9 install found (set UE_ROOT); nothing was built or tested
- `APR-b7ae69f4` gate_waiver for CRATE-006:unreal.compile.Linux: no Unreal Engine 5.9 install found (set UE_ROOT); nothing was built or tested
- `APR-d7cc31a4` gate_waiver for CRATE-006:unreal.automation: no Unreal Engine 5.9 install found (set UE_ROOT); nothing was built or tested
- `APR-ab1a9f02` gate_waiver for CRATE-007:unreal.editor: import/placement/PIE were exercised only against the MOCK Unreal MCP server; needs a UE 5.9 editor to verify

## Status

| task | owner | status |
|---|---|---|
| CRATE-001 | game-designer | done |
| CRATE-002 | artist-3d | done |
| CRATE-003 | technical-artist | done |
| CRATE-004 | audio-designer | done |
| CRATE-005 | prototyper | done |
| CRATE-006 | gameplay-engineer | blocked |
| CRATE-007 | engine-tools-engineer | blocked |
| CRATE-008 | qa | todo |
| CRATE-009 | build-release | todo |

## Plan for tomorrow

- CRATE-008: Playtest the crate (qa)

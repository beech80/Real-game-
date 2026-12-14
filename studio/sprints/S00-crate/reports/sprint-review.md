# S00 sprint review

**Goal:** Add a sci-fi supply crate with a glowing panel and an open animation

> **How this sprint ran.** The agents' work was replayed from recorded steps written in this session, starting from a base branch with the sprint's outputs removed. Every tool, gate, review check and git merge in this report actually ran. Nothing marked BLOCKED was run.

## Tasks

| task | owner | reviewer | attempts | status | merge commit |
|---|---|---|---|---|---|
| CRATE-001 Spec and shared data for the supply crate | game-designer | systems-designer | 1 | done | f06b9cdb15 |
| CRATE-002 Model the crate in Sculta (body, glowing panel, hinged lid) | artist-3d | technical-artist | 1 | done | 8527297893 |
| CRATE-003 Port a GLSL Studies hex-grid glow to the panel shader | technical-artist | artist-3d | 1 | done | 0d49e3a6af |
| CRATE-004 Crate open sound | audio-designer | game-designer | 1 | done | 72ee391379 |
| CRATE-005 Crate in the Godot and ThreeDog prototypes from the same data | prototyper | engine-tools-engineer | 1 | done | d4c459bce6 |
| CRATE-006 AStudioInteractable and interactor in Unreal C++ | gameplay-engineer | engine-tools-engineer | 1 | blocked |  |
| CRATE-007 Import, material and placement in Unreal through Unreal MCP | engine-tools-engineer | gameplay-engineer | 1 | blocked |  |
| CRATE-008 Playtest the crate | qa | producer | 1 | done | 8c7a57831b |
| CRATE-009 Packaged Unreal build | build-release | engine-tools-engineer | 0 | todo |  |

## Acceptance criteria

- [x] CRATE-001: crate row in knowledge/data validates against the interactable schema (met)
- [x] CRATE-001: shared test vectors pass in Python (met)
- [x] CRATE-002: watertight parts, pivot at base, lid hinge at the back (met)
- [x] CRATE-002: passes content validation (met)
- [x] CRATE-002: license record exists (met)
- [x] CRATE-003: source effect is MIT and attributed (met)
- [x] CRATE-003: web, Godot and Unreal variants generated from one source (met)
- [x] CRATE-004: 48 kHz WAV, peak below 0 dBFS, license record (met)
- [x] CRATE-005: E opens the crate in both engines (met)
- [x] CRATE-005: panel shader renders lit (met)
- [x] CRATE-005: vectors pass in JS and GDScript (met)
- [ ] CRATE-006: C++ port passes the shared vectors as an automation test (not verified here)
- [ ] CRATE-006: compiles for Win64 and Linux (not verified here)
- [ ] CRATE-007: assets validated before import (not verified here)
- [ ] CRATE-007: M_REAL_CratePanel built from the generated Custom node (not verified here)
- [ ] CRATE-007: crate placed in L_StudioTest from level data (not verified here)
- [ ] CRATE-007: PIE screenshot (not verified here)
- [x] CRATE-008: real E press opens the crate in each engine, screenshots attached (met)
- [ ] CRATE-009: Win64 Shipping package builds and launches (todo)

## Gates over the sprint

| gate | ok | fail | blocked |
|---|---|---|---|
| asset_validation | 2 | 0 | 0 |
| data_refs | 2 | 0 | 0 |
| docs | 4 | 0 | 0 |
| license | 3 | 0 | 0 |
| perf | 1 | 0 | 1 |
| smoke.godot | 2 | 0 | 0 |
| smoke.threedog | 2 | 0 | 0 |
| unreal.automation | 0 | 0 | 1 |
| unreal.compile.Linux | 0 | 0 | 1 |
| unreal.compile.Win64 | 0 | 0 | 1 |
| unreal.editor | 0 | 0 | 1 |
| vectors.godot | 2 | 0 | 0 |
| vectors.python | 3 | 0 | 0 |
| vectors.threedog | 2 | 0 | 0 |
| warnings.godot | 1 | 0 | 0 |
| warnings.python | 2 | 0 | 0 |

## Things the loop caught

- nothing

## Waiting for you

- `APR-840b2448` gate_waiver for CRATE-006:perf
- `APR-fc3f7495` gate_waiver for CRATE-006:unreal.compile.Win64
- `APR-b7ae69f4` gate_waiver for CRATE-006:unreal.compile.Linux
- `APR-d7cc31a4` gate_waiver for CRATE-006:unreal.automation
- `APR-ab1a9f02` gate_waiver for CRATE-007:unreal.editor
- `APR-4e7a63fe` milestone_gate for S00

## What could not be verified here

- Unreal compile (Win64, Linux), the C++ automation test, import/placement/PIE in a real editor and the packaged build: no Unreal Engine in this environment. CRATE-006 and CRATE-007 are held, not merged; CRATE-009 never started because it depends on them.
- Unreal results in CRATE-007 come from the MOCK server (screenshot stamped MOCK).

Milestone gate: the Producer asked you to accept this sprint (`APR-4e7a63fe`); run `python -m studio approve APR-4e7a63fe --by <your name>` or reject it.

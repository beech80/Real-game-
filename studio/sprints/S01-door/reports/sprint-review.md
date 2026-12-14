# S01 sprint review

**Goal:** Add a door that opens with an interact key and plays a sound

> **How this sprint ran.** The agents' work was replayed from recorded steps written in this session, starting from a base branch with the sprint's outputs removed. Every tool, gate, review check and git merge in this report actually ran. Nothing marked BLOCKED was run.

## Tasks

| task | owner | reviewer | attempts | status | merge commit |
|---|---|---|---|---|---|
| DOOR-001 Door feature spec and data row | game-designer | systems-designer | 2 | done | f409cbb4fe |
| DOOR-002 Model the test door (frame and leaf hinged on the left) | artist-3d | technical-artist | 1 | done | a16ac4388d |
| DOOR-003 Door open and close sounds | audio-designer | game-designer | 2 | done | 96ca463a81 |
| DOOR-004 Door in the Godot and ThreeDog prototypes | prototyper | engine-tools-engineer | 1 | done | f5b5afb854 |
| DOOR-005 Door in L_StudioTest through Unreal MCP | engine-tools-engineer | gameplay-engineer | 1 | blocked |  |
| DOOR-006 Playtest: open and close the door with the interact key | qa | producer | 1 | done | 796a5ec39f |
| DOOR-007 Packaged Unreal build with the door | build-release | engine-tools-engineer | 0 | todo |  |

## Acceptance criteria

- [x] DOOR-001: door row validates and follows the spec (range 1.2 to 2.0 m) (met)
- [x] DOOR-001: open and close sounds named in data (met)
- [x] DOOR-002: leaf pivot on the hinge edge, no intersection with the frame (met)
- [x] DOOR-002: passes content validation (met)
- [x] DOOR-002: license record (met)
- [x] DOOR-003: two WAVs that pass audio validation (met)
- [x] DOOR-003: license records for both (met)
- [x] DOOR-004: the door loads from data in both engines (met)
- [x] DOOR-004: prototype manifest includes the door mesh and sounds (met)
- [ ] DOOR-005: door assets validated before import (not verified here)
- [ ] DOOR-005: door placed from level data (not verified here)
- [ ] DOOR-005: PIE screenshot (not verified here)
- [x] DOOR-006: E opens the door to 90 degrees and plays SND_Door_Open (met)
- [x] DOOR-006: E again closes it and plays SND_Door_Close (met)
- [x] DOOR-006: screenshots in every engine that can run here (met)
- [ ] DOOR-007: Win64 Shipping package builds and launches (todo)

## Gates over the sprint

| gate | ok | fail | blocked |
|---|---|---|---|
| asset_validation | 2 | 1 | 0 |
| data_refs | 6 | 0 | 0 |
| docs | 4 | 0 | 0 |
| license | 2 | 1 | 0 |
| perf | 1 | 0 | 0 |
| smoke.godot | 7 | 0 | 0 |
| smoke.threedog | 7 | 0 | 0 |
| unreal.editor | 0 | 0 | 1 |
| vectors.godot | 3 | 0 | 0 |
| vectors.python | 3 | 0 | 0 |
| vectors.threedog | 3 | 0 | 0 |

## Things the loop caught

- DOOR-003: gates ['license', 'asset_validation']
- DOOR-001: review by systems-designer: Interact range 3.0 m breaks the spec (1.2 to 2.0 m): the door would open through the wall of a 2 m corridor. Use the design value 1.5 m.

## Waiting for you

- `APR-61326cb1` gate_waiver for DOOR-005:unreal.editor
- `APR-2341b94f` milestone_gate for S01

## What could not be verified here

- The door in Unreal: DOOR-005 ran only against the MOCK Unreal MCP server and is held; DOOR-007 (packaging) never started because it depends on it. A UE 5.9 workstation run, or your waiver, releases them.
## Seeded defects

- DOOR-001 first draft used a 3.0 m interact range (spec: 1.2 to 2.0 m); the systems-designer review sent it back.
- DOOR-003 first submission had no license record for SND_Door_Close.wav; the license gate failed it.
These two mistakes were put in the replayed work on purpose so the sprint shows the loop catching and fixing defects.

Milestone gate: the Producer asked you to accept this sprint (`APR-2341b94f`); run `python -m studio approve APR-2341b94f --by <your name>` or reject it.

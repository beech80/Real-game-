# Live-mode test: "Lantern Hop" (throwaway clone, 2026-12-14)

A pipeline test of `studio new-game` and the live `studio task` loop. It ran in a scratch clone so no test
branches or approvals entered the real repo. The game is a sample brief, not a director's game.

- `new-game` scaffolded games/lantern-hop (web + Godot), 6 tasks, and requested the concept gate.
- LANTER-001 (game-designer work, scripted by the Producer to test the pipeline): gates passed (data, Godot unit
  tests, Godot smoke, web smoke, docs), reviewed by systems-designer, merged. The owner's own review was refused.
- **LANTER-003 ran fully live.** A real `level-designer` subagent built the level, and a real `game-designer`
  subagent reviewed it and rejected attempt 1 (CHANGELOG under the wrong sprint, blocks overhanging the floor).
  The same owner fixed both, the gates passed again, and the reviewer re-verified and approved before the merge.
- `sprint land` refused: the sprint was not accepted by the director.
- A brief with paid cosmetics for a children's game was refused.

Files: day reports, sprint ledger, state, the merged level data, and a Godot smoke screenshot from the gates.
Cost recorded: $1.11 of the $150 sprint budget (from reported token counts).

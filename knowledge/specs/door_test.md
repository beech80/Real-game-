# Feature: test door (Door_Test_01)

Owner: game-designer. Data: `knowledge/data/interactables.json` row `Door_Test_01`. Behaviour: `interactable.md`.

- A 1.1 x 2.2 m door leaf in a frame, hinged on the left edge (pivot at the hinge, rotation about Z).
- The interact key (E / IA_Interact) opens it 90 degrees in 1.0 s and plays `SND_Door_Open`; pressing again closes
  it and plays `SND_Door_Close`. No auto-close; not locked.
- **Interaction range must be between 1.2 m and 2.0 m** (reachable from a step away, but not through a wall in a
  standard 2 m corridor). Design value: 1.5 m.
- Telemetry event `door_opened`.

Acceptance: QA opens and closes the door with a real E press in every prototype engine, hears (logs) both sounds,
and captures closed/open screenshots. Unreal PIE is verified on a UE workstation.

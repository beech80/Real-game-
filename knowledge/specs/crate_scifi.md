# Feature: sci-fi supply crate (Crate_SciFi_01)

Owner: game-designer. Data: `knowledge/data/interactables.json` row `Crate_SciFi_01`. Behaviour: `interactable.md`.

- A 1.0 x 0.72 x 0.5 m supply crate with a glowing hex-grid panel on the front (shader `crate_panel`, from GLSL
  Studies fn-068 hexGrid, MIT) that turns from cyan to amber while the lid opens.
- Interact key (E / IA_Interact) within 1.2 m opens the lid 110 degrees about its back hinge in 0.8 s, playing
  `SND_Crate_Open`. It stays open (auto_close 0) and a second press closes it.
- Telemetry event `crate_opened`. Not a hero asset. Placeholder audio is synthesised (studio-owned).

Acceptance: the shared test vectors pass in every engine; in each prototype a real E press opens the crate to 110
degrees and fires the open sound; the panel shader renders lit; meshes and sounds have license records.

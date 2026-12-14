# Godot 4.7 prototype

Loads every interactable from `knowledge/data` at runtime (glTF via GLTFDocument, WAV via AudioStreamWAV, the
generated `.gdshader`). Tests: `tests/run_vectors.gd` (headless) and `tests/smoke.gd` (needs a renderer; under
Xvfb + lavapipe in CI). Live editor control uses the Godot AI plugin (see pipelines/connectors/godot_ai); never
commit the plugin's edits to project.godot.

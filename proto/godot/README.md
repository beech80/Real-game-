# Godot 4.7 prototype

Loads every interactable from `knowledge/data` at runtime (glTF via GLTFDocument, WAV via AudioStreamWAV, the
generated `.gdshader`). Tests: `tests/run_vectors.gd` (headless) and `tests/smoke.gd` (needs a renderer; under
Xvfb + lavapipe in CI). Live editor control uses the Godot AI plugin (see pipelines/connectors/godot_ai); never
commit the plugin's edits to project.godot.

On a fresh checkout run `godot --headless --path proto/godot --import` once: it builds the gitignored
`.godot` class cache that the typed scripts need (the gates and the playtest runner do this automatically).

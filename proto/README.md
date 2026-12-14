# Prototypes

Both prototypes are built from the same engine-neutral data as the Unreal game: `knowledge/data` (behaviour and
placement), `knowledge/asset-registry` (meshes, sounds, licenses) and `shaders/*/generated` (ported GLSL). Nothing
in them is hand-tuned game data. The shared state machine is tested with `interop/test_vectors` in every engine.

- `threedog/`: web (ThreeDog on three.js). `npm ci && node build.mjs`, then `node tests/vectors.mjs` and
  `node tests/smoke.mjs` (set `SMOKE_TARGET=<id>` to play one interactable: open, close, sounds, screenshots).
- `godot/`: Godot 4.7. `godot --headless --path proto/godot -s res://tests/run_vectors.gd`; smoke under a display:
  `godot --path proto/godot -s res://tests/smoke.gd -- <out_dir> [<id>]`.

`python -m studio.loop.playtest_runner` runs both for QA. See `CHANGELOG.md` for what each sprint changed.

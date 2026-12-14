# Godot project for {{TITLE}}

Playable prototype target. Built from `../data/*.json` (engine-neutral, Z-up metres); scripts only assemble it.

- Run: `godot --path games/{{SLUG}}/godot` (first time on a fresh checkout: add `--headless --import` once).
- Unit tests: `godot --headless --path games/{{SLUG}}/godot -s res://tests/run_tests.gd`.
- Smoke: `xvfb-run godot --path games/{{SLUG}}/godot -s res://tests/smoke.gd -- <out_dir>`.
- Assets go in `games/{{SLUG}}/assets/` and need a record in `knowledge/asset-registry/registry.json`.

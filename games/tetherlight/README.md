# Tetherlight

You are a spark of light lost in deep space. Hold anywhere to tether to the nearest planet and swing around it; let go to fling off along your orbit. Chain swings to gather stardust and reach the beacon before your light fades.

| | |
|---|---|
| Genre | one-thumb arcade orbit-slinger |
| Platforms | web |
| Builds | web |
| Art style | neon glow on deep-space black: luminous planets, soft bloom, particle trails, minimal geometric shapes |
| Audience | everyone |
| Scope | jam |
| Monetization | none |

- `brief.json`: the director's brief (only the director changes it).
- `GDD.md`, `art-bible.md`, `decisions.md`, `plan.md`: design, look, decision log, phase plan.
- `data/`: engine-neutral game data (Z-up, metres, SI units). Every build reads it; nobody hard-codes tuning.
- `godot/`, `web/`: playable builds with unit and smoke tests. `assets/`: licensed assets only (registry record each).
- `sprints/S<n>/`: sprint.json, tasks.json, state, ledger and daily reports.
- `playtests/`: QA playtest reports with screenshots.

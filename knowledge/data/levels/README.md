# Level layouts

Engine-neutral placement data for test and grey-box levels. Unreal builds the map from it with the
`studio-greybox-level` skill and `StudioDataSpawn`; the prototypes use the same positions. Units are metres, Z up,
front is -Y. `placements[].id` must exist in `knowledge/data/interactables.json`; `cameras[]` become `CAM_*` review
cameras used for screenshots. See `CHANGELOG.md` for what each sprint changed.

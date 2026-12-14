---
name: studio-greybox-level
description: Build a grey-box test level from a studio layout file: blockout geometry, PlayerStart, named review cameras, and gameplay actors placed from design data.
---
1. Read the layout from knowledge/data/levels/<level>.json. Create /Game/REAL/Maps/L_<Name> (World Partition) unless it exists; never overwrite an existing map without an approved task saying so.
2. Blockout: engine cube/plane meshes with the M_Greybox material, scaled in metres x100. Keep everything on the grid (10 cm).
3. Place PlayerStart where the layout says. Add review cameras as CameraActor labelled CAM_<Subject>_<View>.
4. Place gameplay actors with StudioDataSpawn.spawn_interactables, never by hand, so the level matches knowledge/data.
5. Save the level, then run StudioLevelStats.level_stats and attach the numbers to the task evidence.
6. Capture screenshots from every CAM_ camera with StudioScreenshot.capture_named_camera.

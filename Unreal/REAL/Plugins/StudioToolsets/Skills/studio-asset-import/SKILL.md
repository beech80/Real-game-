---
name: studio-asset-import
description: Import a validated studio asset (mesh, sound, shader material) into /Game/REAL with the right preset, naming and folder, and record it.
---
1. Only import assets whose record in knowledge/asset-registry/registry.json has status `validated` and a license. If either is missing, stop and report BLOCKED: no license record or not validated.
2. Stop PIE first if it is running. Save all dirty packages before a batch of more than 10 imports.
3. Meshes: glTF from assets/meshes/<id>/ via Interchange, preset from pipelines/content/import_presets/<kind>.json. Destination /Game/REAL/Meshes. Keep the source name (SM_REAL_*). Nanite on for static props over 5k triangles; collision as the preset says.
4. Sounds: WAV from assets/audio/ into /Game/REAL/Audio, names unchanged (SND_*).
5. Shader materials: call StudioShaderImport.import_glsl_custom_node with the effect id; never hand-edit the generated HLSL.
6. After importing, run StudioNaming.validate and StudioFolders.check on /Game/REAL and fix every finding before you report done.
7. Report: the package paths created, and the registry ids they came from.

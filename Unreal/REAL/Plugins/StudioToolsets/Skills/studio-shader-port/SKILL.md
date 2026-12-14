---
name: studio-shader-port
description: Bring a GLSL Studies effect into the project: search, licence check, port to one studio GLSL source, generate web/Godot/Unreal variants, import as a material.
---
1. Search with `python -m pipelines.connectors.glsl_studies search "<words>"`. Take only effects whose licence is in the allowlist (MIT today) and record the source URL at the pinned commit.
2. Write shaders/<effect>/<effect>.glsl with the header tags @effect, @source, @license, @uniform, @cost. Copy functions verbatim where you can; mark new code.
3. Run `python -m pipelines.connectors.glsl_studies port shaders/<effect>/<effect>.glsl`. Fix every lint error in the source, not in generated files.
4. Register the shader in the asset registry (source glsl-studies, license, attribution).
5. In Unreal, call StudioShaderImport.import_glsl_custom_node(<effect>) and compile the material. Report the instruction count from the material stats.

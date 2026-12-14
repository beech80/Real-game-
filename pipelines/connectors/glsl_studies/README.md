# GLSL Studies connector

**Status:** working here.
**Source:** `gokayfem/glsl-studies` at pinned commit `fbd8580b87b6b29578f3a4a0f9249128a7de64c9`. **MIT** license, attribution required, so it is recorded in the asset registry.
**Owner:** technical-artist.

- `GlslStudiesConnector().search("hex grid panel glow")` ranks studies by name and comments, then filters to allowed licenses.
- `python -m pipelines.connectors.glsl_studies.port shaders/<effect>/<effect>.glsl` lints one studio source and generates `generated/<effect>.web.frag|.web.vert` (ThreeDog / WebGL2), `.gdshader` (Godot), and `.unreal.hlsl` + `.unreal.json` (Unreal Custom node and material wiring).
- Lint refuses constructs that do not port cleanly: texture reads, matrices, swizzle writes, and single-scalar vector constructors.
- Tests: the generated files are compiled for real by the ThreeDog smoke test (WebGL2) and the Godot smoke test (Vulkan/lavapipe). **The HLSL compile is BLOCKED here** because DXC is not reachable and there is no Unreal. It runs at `StudioShaderImport.import_glsl_custom_node` on a UE workstation.

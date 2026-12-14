# Sculta connector

**Status:** working here. Contract test `Tests/studio/test_gateway.py::test_real_sculta_mcp`.
**Tool:** `sculta-3d@0.4.7` (npm). License **GPL-3.0**, so it is a **pipeline tool only**. It is never bundled in a build or linked into game code. Its exported meshes are studio-owned outputs.
**Owner:** artist-3d. **Reviewer:** technical-artist.

| | |
|---|---|
| Transport | stdio MCP (`npx -y -p sculta-3d@0.4.7 sculta-mcp`) through the editor gateway (queue, change log) |
| Input | `BuildRequest(script, out_glb, preview_png)`: a `.sculta` source kept in `assets/meshes/<id>/` so every mesh can be rebuilt |
| Output | `.glb` (Z-up source, metres) + preview PNG + Sculta's geometry report (watertight, manifold, bbox) |
| Success | a reply must start with `OK`; `ERR` fails. Anything else is ambiguous and also fails |
| Secrets | none |

Usage: `ScultaConnector(task_id="T-001").build(BuildRequest("assets/meshes/crate_scifi/crate_scifi.sculta", "assets/meshes/crate_scifi/SM_REAL_Crate_SciFi.glb"))`. Then run `python -m pipelines.content.validate`.

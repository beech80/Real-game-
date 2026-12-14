# MifBlender connector

**Status:** the MCP server works here (`uvx mifblender-mcp@1.5.5` lists `run_python`, `find_tools`, `mif_call`). **Blender itself is BLOCKED**: it is not installed, and download.blender.org is not on the network allowlist.
**Owner:** artist-3d.

- Tools need Blender running with the MifBlender addon listening on `127.0.0.1:8792`.
- Without Blender, MifBridge returns `isError: false` with `{"ok": false}`. The gateway's explicit-success rule treats that as a failure, and the connector reports it as `BLOCKED`. The contract test checks this.
- `run_python(code)` and `export_gltf(bpy_script, out_glb)` run the repo's bpy scripts (`Tools/*.py`) inside Blender.
- **Test:** `Tests/studio/test_connectors.py::test_mifblender_server_and_blocked_without_blender`. With Blender running, the same test asserts success.

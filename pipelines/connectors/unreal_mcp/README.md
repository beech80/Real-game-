# Unreal MCP connector

**Status:** EXPERIMENTAL. It is tested only against the labeled MOCK server (`studio/mocks/mock_unreal_mcp.py`), because no Unreal Engine runs in this environment. Every result that comes from the mock carries `mock: true` and never counts as Unreal evidence.
**Owner:** engine-tools-engineer.

- **Transport:** Streamable HTTP at `http://127.0.0.1:8000/mcp`, loopback only. The client refuses any other host and never uses a proxy. The server has no authentication, so never expose it and never add allowed origins without the user's OK.
- **Surface:** tool search (`list_toolsets` → `describe_toolset` → `call_tool`). Studio capabilities (save_all, stop_pie, import_asset, ...) are matched to live tools by regex from `Tools/unreal/capabilities.json`, never hard-coded.
- **Operations:** `catalog`, `import_assets` (refuses assets without a license record or not validated; chunks long imports; stops PIE and saves before and after bulk edits), `import_shader`, `place`, `naming`, `pie_smoke`, `run_tests`.
- **Locks:** each write takes asset locks for its task, so two tasks cannot touch the same map or folder at once.
- **First live session checklist:** `python -m studio unreal-catalog`; fix any capability reported missing in capabilities.json; run `python Tools/unreal/build/build.py toolset-tests`.
- **Contract test:** `Tests/studio/test_connectors.py::test_unreal_connector_flow_on_mock`.

# Unreal bridge

Agents never talk to the editor directly: everything goes through the studio gateway (`studio/gateway`).

- **Transport**: Unreal MCP over HTTP at `127.0.0.1:8000/mcp` (loopback only, no authentication; never expose it
  and never add allowed origins without the director). Meta-tools: `list_toolsets`, `describe_toolset`, `call_tool`.
- **Capabilities**: `Tools/unreal/capabilities.json` maps studio capabilities to toolset/tool regexes, resolved at
  connect time (`python -m studio unreal-catalog`).
- **Writes**: one FIFO write queue plus a cross-process lock; per-asset locks; explicit success required from every
  call; long jobs chunked; PIE stopped and `save_all` before and after bulk edits (the automatic backup rule).
- **Studio toolsets** (`Unreal/REAL/Plugins/StudioToolsets`): naming, folders, level stats, screenshots, data spawn,
  ability scaffold, smoke, shader import; Agent Skills for asset import, grey-box level, PIE smoke, shader port.
- **Builds**: `Tools/unreal/build/build.py locate|compile|tests|package` prints one JSON line; exit 0 pass,
  1 fail, 2 blocked. Set `UE_ROOT` on a UE workstation or self-hosted runner.

**Status**: every Unreal step is BLOCKED in the cloud container (no UE install). Connectors and gates are tested
against `studio/mocks/mock_unreal_mcp.py`, which labels itself MOCK in every response.

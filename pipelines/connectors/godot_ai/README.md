# Godot connector (Godot CLI + Godot AI MCP)

**Owner:** prototyper.

1. **Godot CLI** works here: Godot 4.7.1 runs headless, or under Xvfb with lavapipe Vulkan for screenshots. It runs `proto/godot/tests/run_vectors.gd` and `smoke.gd`. Contract test: `test_godot_cli_runs_shared_vectors`.
2. **Godot AI MCP** (`hi-godot/godot-ai`, MIT, plugin pinned at `618a0287`) provides live editor control.
   - The studio connects only through the stdio bridge `uvx godot-ai@4.6.1 attach --disable-telemetry`. Its HTTP endpoint needs a private credential.
   - **Telemetry:** Godot AI sends telemetry by default. The connector always disables it (`GODOT_AI_DISABLE_TELEMETRY=true`, `--disable-telemetry`), and its endpoint is not on the allowlist.
   - **Status: BLOCKED.** In this container, the plugin-spawned backend and the bridge both start, but a headless editor never registered a session over 2 attempts. Retry in a visible editor on a workstation: run `GodotConnector().install_plugin()`, open `proto/godot`, then `editor_call("editor_state")`.

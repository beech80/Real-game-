# Integrations

| Tool | Connector | State in the cloud container | Notes |
|---|---|---|---|
| Unreal Engine 5.9 + Unreal MCP | `pipelines/connectors/unreal_mcp` | **BLOCKED**: no engine; tested against the labeled mock server | loopback `127.0.0.1:8000`, no auth: never exposed |
| Studio toolsets/skills (UE plugin) | `Unreal/REAL/Plugins/StudioToolsets` | written, **not verified** in a real editor | |
| Godot 4.7.1 | `pipelines/connectors/godot_ai` | works (CLI, headless, xvfb + lavapipe) | |
| Godot AI MCP 4.6.1 | same | live editor link **BLOCKED** (headless editor never registered) | telemetry disabled; stdio bridge only |
| ThreeDog 3.2.0 | `pipelines/connectors/threedog` | works (WebGL2 via SwiftShader) | |
| Sculta 0.4.7 | `pipelines/connectors/sculta` | works | GPL-3.0: pipeline only, never bundled |
| MifBlender MCP 1.5.5 | `pipelines/connectors/mifblender` | **BLOCKED**: Blender not installed | |
| GLSL Studies | `pipelines/connectors/glsl_studies` | works (search, port to Unreal Custom node + web) | HLSL compile check BLOCKED (no DXC) |
| GitHub | `pipelines/connectors/github` | opening PRs needs your `publish` approval | |
| Meshy, Fab, Substance, Wwise, EOS, Steam, consoles, Sentry, localization, Perforce | `pipelines/disabled/registry.py` | **disabled** until you give access | |

Secrets only in environment variables or a vault; outbound hosts only from `studio.json` `allowed_hosts`.

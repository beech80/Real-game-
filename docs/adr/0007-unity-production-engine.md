# ADR 0007: Unity is the production engine

Date: 2026-12-15. Status: accepted by the director.

## Decision
The director chose Unity as the studio's production engine for every game ("Unity everywhere"), replacing Unreal Engine 5 (ADR 0001 named UE5). Godot and ThreeDog stay prototype-only.

## Context
- Unreal could not run in the cloud container, so every production task was BLOCKED.
- The Unity CLI installs and runs here: it covers sign-in, the free Personal licence, headless Editor and builds.
- The first Unity game is LIGHTWELL (`Unity/Lightwell/`), targeting Android and WebGL.

## Consequences
- **Replaced:** Unreal-specific roles, kits and docs (Unreal MCP, the GenreX plugins under `Unreal/REAL/Plugins`) are superseded. They will be ported to Unity packages and toolsets as each genre kit is built.
- **Still applies:** the AAA bar, the two sign-offs, the license registry and every hard rule apply unchanged.
- **Network:** the container's network allowlist gained the Unity hosts needed for sign-in, licensing, Editor and package downloads. The director approved each one.
- **Limits of the cloud container:** it is headless. Visual checks use batch-mode Play mode, screenshots and WebGL builds. Native iOS builds need a Mac with Xcode.

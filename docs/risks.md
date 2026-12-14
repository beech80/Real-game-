# Top 10 risks

| # | Risk | Likelihood | Impact | Mitigation | Owner |
|---|---|---|---|---|---|
| 1 | Unreal work never verified (no UE machine) | high | high | gates mark it BLOCKED, waivers are yours; get a UE workstation or self-hosted runner | engine-tools-engineer |
| 2 | Agents claim work they did not do | medium | high | real gates in a clean worktree, independent reviewer subagent, evidence kept per task | producer |
| 3 | Licensing: an unlicensed or copied asset ships | medium | high | license gate on every asset path, brief references are feel-only, reviewers check copying | technical-artist |
| 4 | Cost overrun | medium | medium | per-agent and sprint budgets, pause at 80% | producer |
| 5 | "Fun" can't be judged by tests | high | medium | playable builds and screenshots each sprint; you judge at sprint review | game-designer |
| 6 | Builds drift between Godot and web | medium | medium | shared data, the same smoke checks in both, one owner per port | prototyper |
| 7 | Editor bridge exposed on the network | low | high | loopback only, no new origins, allowlist of hosts | engine-tools-engineer |
| 8 | Smoke tests too shallow (move only) | high | medium | each sprint's QA task adds scripted playthroughs per GDD rule | qa |
| 9 | Third-party tool changes (Godot AI, ThreeDog, MCP) | medium | medium | versions pinned; connector tests | engine-tools-engineer |
| 10 | Children's audience: privacy, monetization | medium | high | brief policy refuses monetization aimed at children; no telemetry or accounts without approval | producer |

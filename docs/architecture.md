# REAL Studio architecture

```mermaid
flowchart LR
  D[Human director] -- game idea / approvals --> P[Producer: main Claude session]
  P -- brief --> NG[studio new-game]
  NG --> G[games/slug: GDD, data, builds, sprints]
  P -- task brief --> O[Owner role subagent]
  O -- edits in git worktree task/ID --> W[(task branch)]
  P -- task submit --> GT[Merge gates]
  GT -- real tools --> T1[Godot 4.7 headless + xvfb]
  GT --> T2[ThreeDog/three.js in Chromium]
  GT --> T3[pytest, validators, license registry]
  GT -. BLOCKED here .-> T4[Unreal 5.9 compile / PIE / package]
  P -- review brief --> R[Reviewer role subagent, never the owner]
  R -- verdict --> P
  P -- task merge --> IB[(integration branch game/slug/Sn)]
  IB -- sprint land after director approves --> MB[(working branch)]
  P --> L[(ledger.jsonl per sprint)] --> REP[daily reports, sprint review]
  AP[(knowledge/approvals)] --- D
  subgraph Editors [loopback only]
    U[Unreal MCP :8000] --- GW[studio gateway: write queue, locks, backups]
    GA[Godot AI stdio] --- GW
    MB2[MifBlender stdio] --- GW
    SC[Sculta stdio] --- GW
  end
  O -- connectors --> GW
```

## Pieces

| Path | What |
|---|---|
| `studio/` | orchestrator, task graph, ledger, approvals, budgets, roles, workspaces, gateway, CLI (`python -m studio`) |
| `studio/loop/` | pipeline (start, submit, review, merge), gates, review router, planner, daily report, playtest runner, nightly perf, replay runner |
| `studio/newgame.py`, `studio/live.py` | game intake and the live task/sprint CLI |
| `agents/` | one file per role (generated into `.claude/agents/` by `studio/sync_subagents.py`) |
| `knowledge/` | schemas, specs, shared data, asset registry, approvals, playtests |
| `pipelines/` | content pipeline plus one connector per tool (`pipelines/connectors/*`, each with README and test) |
| `templates/` | the Godot and web game starters |
| `games/<slug>/` | one folder per game |
| `proto/`, `Unreal/REAL`, `Tools/unreal` | the studio-proof prototypes, Unreal project, plugin, and build scripts |

## Flow of one task
`start` cuts `task/<ID>` from the sprint's integration branch into a sparse worktree. The owner subagent edits
there. `submit` commits, runs only the gates its paths need, restores the worktree and keeps the evidence. `review`
records an independent verdict. `merge` needs passing gates, an approved review of the latest attempt, and a
human waiver for each gate that could not run.

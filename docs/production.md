# Production

## Milestones and gates
Phases come from the brief's scope (`studio/newgame.py` `PHASES`): concept, (pitch), prototype, vertical slice,
(alpha), beta, release candidate. Each sprint is one week of agent work and ends with a **sprint review** whose
milestone gate the director approves before the sprint lands. Each phase ends with a **milestone gate**.

| Gate | Who approves | Evidence |
|---|---|---|
| Vision (chosen concept, then vision.md) | director | concepts.md, vision.md, moments.md, art-direction.md |
| Task merge | build-release (automatic) | gates pass, independent review approved, waivers for blocked gates |
| Gate waiver | director | why the gate could not run here |
| Sprint acceptance | director | sprint-review.md, daily reports, screenshots, playable builds |
| Concept / prototype / slice / beta / RC | director | phase goals in games/<slug>/plan.md |
| Hero art, story beats, monetization, publish, spend, delete | director | the request names it |

## How you approve
```
python -m studio approvals                       # what is waiting for you
python -m studio approve APR-xxxx --by <name>    # approve
python -m studio approve APR-xxxx --by <name> --reject --note "why"
```
Approvals refuse to run in an agent shell, so only you can make them (from your own terminal or CI with a human
actor).

## RACI (R does, A answers for it, C is consulted, I is informed)

| Work | R | A | C | I |
|---|---|---|---|---|
| Brief | director | director | creative-genius | producer |
| Vision: concepts, hook, emotional promise, signature mechanic, moments | creative-genius | director | creative-director, narrative | everyone |
| Creative review (keep / push further / cut) at each milestone | creative-genius | director | creative-director | producer |
| Sprint plan, reports, budgets | producer | producer | leads | director |
| GDD, rules, tuning | game-designer | creative-director | systems-designer | qa |
| Levels | level-designer | game-designer | qa | producer |
| Art bible, hero art | creative-director | director | technical-artist | artist-3d |
| Meshes, materials | artist-3d, technical-artist | technical-artist | creative-director | qa |
| Code (Godot, web, Unreal) | prototyper, gameplay-engineer | engine-tools-engineer | qa | producer |
| Audio | audio-designer | game-designer | creative-director | qa |
| Playtests, bugs | qa | producer | owners | director |
| Merges, builds, releases | build-release | build-release | qa | director |

## Budgets
Per agent and per sprint (`studio.json`). Cost is recorded from the token counts of each submit and review. At
80% the next `task start` pauses and asks you (`budget_overrun` approval).

# Studio HQ

A 3D studio you walk around in, on the shared engine (`proto/kit`). Every agent has a desk, and a wall screen with its real screenshot, task and progress. You can talk to agents and give orders.

- Data: the artifact's database. `agents/<id>` {name, role, game, status, task, progress, shot, t}, `games/<id>` {title, genre, pitch, status, link, shot, order}, `log/<id>` {agent, text, t}, `orders/<id>` {text, to, status: new|accepted|done, reply, t}.
- Agents write their own reports (see `proto/kit/TEAM.md`). A "working" agent with no report for 45 minutes is shown as not reporting.
- Conversations are written by Claude from the agent's log only. Talking changes nothing; orders do.
- Build: `node ../kit/tools/build-models.mjs . && node ../kit/tools/build.mjs .`  Test: `node tests/smoke.mjs portrait|land`.

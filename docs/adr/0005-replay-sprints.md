# ADR 0005: Replay sprints for demos and regression
Status: accepted. `studio/loop/sprint_runner.py` replays recorded agent work (work.json) through real tools, gates,
reviews and merges, on a simulated calendar. Live sprints (`studio task ...`) use real role subagents instead.

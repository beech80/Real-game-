"""Sprint planner (Producer): lays a task graph onto the days of a sprint.

Rules: dependencies first; each agent has `hours_per_day` of capacity (default 6); a task starts the day after its
last dependency's day; tasks too big for the sprint are flagged, never silently dropped. Output: {task_id: day} plus
warnings, used by the sprint runner (replay) and by the Producer in live mode.

    python -m studio.loop.sprint_planner <tasks.json> --days 5
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

from ..tasks import TaskGraph


def plan(g: TaskGraph, days: int, hours_per_day: float = 6.0) -> dict:
    load: dict[tuple[str, int], float] = {}
    day_of: dict[str, int] = {}
    warnings = []
    for tid in g.topo_order():
        t = g.tasks[tid]
        need = float(t.get("estimate_hours", 4))
        d = max([day_of[x] + 1 for x in t.get("depends_on", [])] or [1])
        while load.get((t["owner"], d), 0) + min(need, hours_per_day) > hours_per_day and d <= days:
            d += 1
        if d > days or need > hours_per_day * (days - d + 1):
            warnings.append(f"{tid} ({t['owner']}, {need}h) does not fit in the sprint: move it or cut scope")
        day_of[tid] = min(d, days)
        load[(t["owner"], day_of[tid])] = load.get((t["owner"], day_of[tid]), 0) + need
    return {"days": day_of, "warnings": warnings}


def main(argv=None) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("tasks"); ap.add_argument("--days", type=int, default=5); ap.add_argument("--hours", type=float, default=6)
    a = ap.parse_args(argv)
    out = plan(TaskGraph.load(Path(a.tasks)), a.days, a.hours)
    print(json.dumps(out, indent=1))
    return 0 if not out["warnings"] else 1


if __name__ == "__main__":
    sys.exit(main())

"""Task graph: tasks, owners, dependencies and acceptance criteria, validated against the JSON schema."""
from __future__ import annotations

import json
from dataclasses import dataclass, field
from pathlib import Path

from . import schemas

TERMINAL = {"done", "cancelled"}


class GraphError(ValueError):
    pass


@dataclass
class TaskGraph:
    id: str
    goal: str
    tasks: dict[str, dict] = field(default_factory=dict)
    milestone: str | None = None
    sprint: str | None = None
    created: str | None = None

    # ---- load / save -------------------------------------------------------------------------------------
    @classmethod
    def from_dict(cls, d: dict) -> "TaskGraph":
        problems = schemas.errors(d, "task_graph")
        if problems:
            raise GraphError("task graph does not match schema:\n  " + "\n  ".join(problems))
        g = cls(d["id"], d["goal"], {}, d.get("milestone"), d.get("sprint"), d.get("created"))
        for t in d["tasks"]:
            if t["id"] in g.tasks:
                raise GraphError(f"duplicate task id {t['id']}")
            g.tasks[t["id"]] = dict(t)
        g.check()
        return g

    @classmethod
    def load(cls, path: Path) -> "TaskGraph":
        return cls.from_dict(json.loads(Path(path).read_text(encoding="utf-8")))

    def to_dict(self) -> dict:
        d = {"id": self.id, "goal": self.goal, "tasks": list(self.tasks.values())}
        for k in ("milestone", "sprint", "created"):
            if getattr(self, k):
                d[k] = getattr(self, k)
        return d

    def save(self, path: Path) -> None:
        schemas.validate(self.to_dict(), "task_graph")
        Path(path).parent.mkdir(parents=True, exist_ok=True)
        Path(path).write_text(json.dumps(self.to_dict(), indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    # ---- structure -----------------------------------------------------------------------------------------
    def check(self) -> None:
        for t in self.tasks.values():
            for dep in t.get("depends_on", []):
                if dep not in self.tasks:
                    raise GraphError(f"{t['id']} depends on unknown task {dep}")
        self.topo_order()  # raises on cycles

    def topo_order(self) -> list[str]:
        indeg = {tid: 0 for tid in self.tasks}
        for t in self.tasks.values():
            for _ in t.get("depends_on", []):
                indeg[t["id"]] += 1
        order, ready = [], sorted(tid for tid, n in indeg.items() if n == 0)
        children: dict[str, list[str]] = {tid: [] for tid in self.tasks}
        for t in self.tasks.values():
            for dep in t.get("depends_on", []):
                children[dep].append(t["id"])
        while ready:
            tid = ready.pop(0)
            order.append(tid)
            for c in sorted(children[tid]):
                indeg[c] -= 1
                if indeg[c] == 0:
                    ready.append(c)
        if len(order) != len(self.tasks):
            stuck = sorted(set(self.tasks) - set(order))
            raise GraphError(f"dependency cycle among {stuck}")
        return order

    def add(self, task: dict) -> dict:
        schemas.validate(task, "task")
        if task["id"] in self.tasks:
            raise GraphError(f"duplicate task id {task['id']}")
        self.tasks[task["id"]] = dict(task)
        try:
            self.check()
        except GraphError:
            del self.tasks[task["id"]]
            raise
        return self.tasks[task["id"]]

    def next_id(self, prefix: str) -> str:
        n = [int(t.split("-")[1]) for t in self.tasks if t.startswith(prefix + "-")]
        return f"{prefix}-{(max(n) + 1) if n else 1:03d}"

    def ready(self) -> list[dict]:
        """Tasks whose dependencies are all done and that have not started."""
        out = []
        for tid in self.topo_order():
            t = self.tasks[tid]
            if t["status"] not in ("todo", "ready"):
                continue
            if all(self.tasks[d]["status"] == "done" for d in t.get("depends_on", [])):
                out.append(t)
        return out

    def set_status(self, tid: str, status: str, reason: str | None = None) -> None:
        t = self.tasks[tid]
        t["status"] = status
        if status == "blocked" and reason:
            t["blocked_reason"] = reason
        elif status != "blocked":
            t.pop("blocked_reason", None)
        schemas.validate(t, "task")

    def summary(self) -> dict[str, int]:
        out: dict[str, int] = {}
        for t in self.tasks.values():
            out[t["status"]] = out.get(t["status"], 0) + 1
        return out

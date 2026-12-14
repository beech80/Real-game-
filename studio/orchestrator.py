"""The Producer's orchestrator: goal -> task graph -> assign -> dispatch -> review -> (gates, merge in studio.loop).

The orchestrator never does discipline work itself. It plans, assigns owners and reviewers, enforces budgets,
records every step in the run ledger, and stops for humans where studio.json says it must.
"""
from __future__ import annotations

import json
from dataclasses import dataclass, field
from pathlib import Path

from . import approvals, roles
from .agents_runtime import AgentResult, AgentRunner
from .budgets import BudgetGuard
from .ledger import Ledger, utcnow
from .tasks import TaskGraph

PRODUCER = "producer"


@dataclass
class DispatchReport:
    started: list[str] = field(default_factory=list)
    finished: list[str] = field(default_factory=list)
    failed: list[str] = field(default_factory=list)
    blocked: list[str] = field(default_factory=list)
    paused: str | None = None


class Orchestrator:
    def __init__(self, ledger: Ledger, runner: AgentRunner, budget: BudgetGuard | None = None,
                 workspace_fn=None):
        self.ledger = ledger
        self.runner = runner
        self.budget = budget or BudgetGuard(ledger)
        self.workspace_fn = workspace_fn or (lambda task: Path("."))

    # ---- planning -----------------------------------------------------------------------------------------
    def plan(self, graph_id: str, goal: str, tasks: list[dict], milestone: str | None = None,
             sprint: str | None = None) -> TaskGraph:
        from .loop.review_router import pick_reviewer  # late import: loop depends on orchestrator
        d = {"id": graph_id, "goal": goal, "tasks": [], "created": utcnow()}
        if milestone:
            d["milestone"] = milestone
        if sprint:
            d["sprint"] = sprint
        g = TaskGraph(d["id"], goal, {}, milestone, sprint, d["created"])
        for t in tasks:
            t = {"status": "todo", **t}
            if sprint:
                t.setdefault("sprint", sprint)
            roles.get(t["owner"])
            t.setdefault("reviewer", pick_reviewer(t))
            g.add(t)
            self.ledger.record("task_created", PRODUCER, t["id"], "ok", title=t["title"], owner=t["owner"],
                               reviewer=t["reviewer"], depends_on=t.get("depends_on", []))
        return g

    def create_task(self, g: TaskGraph, title: str, owner: str, criteria: list[str], prefix: str = "T",
                    **extra) -> dict:
        from .loop.review_router import pick_reviewer
        roles.get(owner)
        t = {"id": g.next_id(prefix), "title": title, "owner": owner, "status": "todo",
             "acceptance_criteria": criteria, **extra}
        t.setdefault("reviewer", pick_reviewer(t))
        g.add(t)
        self.ledger.record("task_created", PRODUCER, t["id"], "ok", title=title, owner=owner, reviewer=t["reviewer"])
        return t

    def assign(self, g: TaskGraph, tid: str) -> None:
        t = g.tasks[tid]
        g.set_status(tid, "ready")
        self.ledger.record("task_assigned", PRODUCER, tid, "ok", owner=t["owner"], reviewer=t.get("reviewer"))

    # ---- execution -----------------------------------------------------------------------------------------
    def run_task(self, g: TaskGraph, tid: str) -> AgentResult | None:
        t = g.tasks[tid]
        owner = t["owner"]
        ok, why = self.budget.may_start(owner)
        if not ok:
            req = approvals.request("budget_overrun", f"{g.sprint or g.id}:{owner}", PRODUCER, why)
            self.ledger.record("budget", PRODUCER, tid, "blocked", reason=why, approval_request=req["id"])
            g.set_status(tid, "blocked", f"paused: {why}; waiting on human approval {req['id']}")
            return None
        for kind in t.get("approvals_required", []):
            if not approvals.is_approved(kind, tid):
                req = approvals.request(kind, tid, owner, t["title"])
                self.ledger.record("approval_request", owner, tid, "pending", kind=kind, request=req["id"])
                g.set_status(tid, "blocked", f"needs human approval: {kind} ({req['id']})")
                return None
        g.set_status(tid, "in_progress")
        self.ledger.record("task_started", owner, tid, "ok")
        ws = self.workspace_fn(t)
        try:
            res = self.runner.run(owner, t, ws)
        except Exception as e:  # an agent crash is a failed task, never a silent success
            res = AgentResult(False, f"agent raised {type(e).__name__}: {e}")
        t.setdefault("evidence", [])
        t["evidence"] = t["evidence"] + [e for e in res.evidence if e not in t["evidence"]]
        if res.blocked_reason:
            g.set_status(tid, "blocked", res.blocked_reason)
            self.ledger.record("task_blocked", owner, tid, "blocked", files_touched=res.files_touched,
                               tokens_in=res.tokens_in, tokens_out=res.tokens_out, usd=res.usd,
                               reason=res.blocked_reason, summary=res.summary)
        elif res.ok:
            g.set_status(tid, "in_review")
            self.ledger.record("task_finished", owner, tid, "ok", files_touched=res.files_touched,
                               tokens_in=res.tokens_in, tokens_out=res.tokens_out, usd=res.usd, summary=res.summary,
                               evidence=res.evidence)
        else:
            g.set_status(tid, "changes_requested")
            self.ledger.record("task_finished", owner, tid, "fail", files_touched=res.files_touched,
                               tokens_in=res.tokens_in, tokens_out=res.tokens_out, usd=res.usd, summary=res.summary)
        return res

    def dispatch(self, g: TaskGraph, limit: int | None = None) -> DispatchReport:
        """Run every ready task once (dependencies first). Review and merge happen in studio.loop."""
        rep = DispatchReport()
        for t in g.ready()[: limit or None]:
            self.assign(g, t["id"])
            rep.started.append(t["id"])
            res = self.run_task(g, t["id"])
            st = g.tasks[t["id"]]["status"]
            if st == "blocked":
                rep.blocked.append(t["id"])
                if res is None and "paused" in g.tasks[t["id"]].get("blocked_reason", ""):
                    rep.paused = g.tasks[t["id"]]["blocked_reason"]
                    break
            elif st == "in_review":
                rep.finished.append(t["id"])
            else:
                rep.failed.append(t["id"])
        return rep


def dummy_demo(ledger_path: Path) -> dict:
    """Stage-1 smoke: create a dummy task, assign it to a stub agent, record it in the ledger."""
    from .agents_runtime import StubAgent
    led = Ledger(ledger_path)
    orch = Orchestrator(led, StubAgent())
    g = orch.plan("DEMO", "prove the orchestrator", [{
        "id": "DEMO-001", "title": "Say hello from a stub agent", "owner": "gameplay-engineer",
        "acceptance_criteria": ["the stub agent acknowledges the task"]}])
    rep = orch.dispatch(g)
    return {"run_id": led.run_id, "graph": g.to_dict(), "report": rep.__dict__,
            "ledger": list(led.entries(led.run_id))}


if __name__ == "__main__":
    import sys
    print(json.dumps(dummy_demo(Path(sys.argv[1]) if len(sys.argv) > 1 else Path("studio/runs/ledger.jsonl")),
                     indent=2))

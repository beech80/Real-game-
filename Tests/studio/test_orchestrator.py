import json

import pytest

from studio import approvals, roles
from studio.agents_runtime import AgentResult, StubAgent
from studio.budgets import BudgetGuard
from studio.ledger import Ledger
from studio.loop.review_router import check_independent, pick_reviewer
from studio.orchestrator import Orchestrator, dummy_demo
from studio.tasks import GraphError, TaskGraph


def test_dummy_task_assigned_to_stub_and_ledgered(tmp_path, studio_root):
    out = dummy_demo(tmp_path / "ledger.jsonl")
    assert out["report"]["finished"] == ["DEMO-001"]
    events = [e["event"] for e in out["ledger"]]
    assert events == ["task_created", "task_assigned", "task_started", "task_finished"]
    t = out["graph"]["tasks"][0]
    assert t["status"] == "in_review" and t["reviewer"] != t["owner"]


def test_graph_rejects_cycles_and_unknown_deps():
    base = {"id": "G", "goal": "x", "tasks": [
        {"id": "A-001", "title": "aaa", "owner": "qa", "status": "todo", "acceptance_criteria": ["a"], "depends_on": ["A-002"]},
        {"id": "A-002", "title": "bbb", "owner": "qa", "status": "todo", "acceptance_criteria": ["b"], "depends_on": ["A-001"]}]}
    with pytest.raises(GraphError, match="cycle"):
        TaskGraph.from_dict(base)
    base["tasks"][1]["depends_on"] = ["Z-999"]
    with pytest.raises(GraphError, match="unknown"):
        TaskGraph.from_dict(base)


def test_dependencies_gate_ready_tasks(tmp_path, studio_root):
    led = Ledger(tmp_path / "l.jsonl")
    o = Orchestrator(led, StubAgent())
    g = o.plan("G", "goal", [
        {"id": "T-001", "title": "first", "owner": "game-designer", "acceptance_criteria": ["x"]},
        {"id": "T-002", "title": "second", "owner": "gameplay-engineer", "acceptance_criteria": ["y"], "depends_on": ["T-001"]}])
    assert [t["id"] for t in g.ready()] == ["T-001"]
    o.dispatch(g)
    assert g.tasks["T-001"]["status"] == "in_review" and g.tasks["T-002"]["status"] == "todo"
    g.set_status("T-001", "done")
    assert [t["id"] for t in g.ready()] == ["T-002"]


def test_agent_crash_is_a_failure_not_success(tmp_path, studio_root):
    def boom(task, ws):
        raise RuntimeError("tool exploded")
    led = Ledger(tmp_path / "l.jsonl")
    o = Orchestrator(led, StubAgent({"T-001": boom}))
    g = o.plan("G", "goal", [{"id": "T-001", "title": "crash", "owner": "qa", "acceptance_criteria": ["x"]}])
    rep = o.dispatch(g)
    assert rep.failed == ["T-001"] and g.tasks["T-001"]["status"] == "changes_requested"
    assert list(led.entries())[-1]["result"] == "fail"


def test_budget_pauses_at_80_percent_and_asks_human(tmp_path, studio_root):
    led = Ledger(tmp_path / "l.jsonl")
    led.record("task_finished", "qa", "X-001", "ok", usd=12.5)  # qa limit 15 -> 83%
    o = Orchestrator(led, StubAgent(), BudgetGuard(led))
    g = o.plan("G", "goal", [{"id": "T-001", "title": "more qa", "owner": "qa", "acceptance_criteria": ["x"]}])
    rep = o.dispatch(g)
    assert rep.paused and g.tasks["T-001"]["status"] == "blocked"
    assert any(r["kind"] == "budget_overrun" for r in approvals.pending())


def test_human_approval_gate_blocks_until_decided(tmp_path, studio_root, monkeypatch):
    led = Ledger(tmp_path / "l.jsonl")
    o = Orchestrator(led, StubAgent())
    g = o.plan("G", "goal", [{"id": "T-001", "title": "hero crate", "owner": "artist-3d",
                              "acceptance_criteria": ["x"], "approvals_required": ["hero_art"]}])
    o.dispatch(g)
    assert g.tasks["T-001"]["status"] == "blocked"
    req = approvals.pending()[0]
    monkeypatch.setenv("CLAUDECODE", "1")
    with pytest.raises(PermissionError):
        approvals.decide(req["id"], True, "agent")  # agents can never approve
    monkeypatch.delenv("CLAUDECODE")
    approvals.decide(req["id"], True, "director")
    g.set_status("T-001", "todo")
    o.dispatch(g)
    assert g.tasks["T-001"]["status"] == "in_review"


def test_reviewer_is_never_the_owner_and_is_the_domain_expert():
    for r in roles.roster().values():
        t = {"id": "T-001", "owner": r.id}
        rev = pick_reviewer(t)
        check_independent(t, rev)
        assert rev != r.id
    with pytest.raises(PermissionError):
        check_independent({"id": "T-1", "owner": "gameplay-engineer"}, "gameplay-engineer")
    assert pick_reviewer({"id": "T-2", "owner": "gameplay-engineer", "outputs": ["Unreal/REAL/Source/X.cpp"]}) == "engine-tools-engineer"
    assert pick_reviewer({"id": "T-3", "owner": "engine-tools-engineer", "outputs": ["studio/x.py"]}) == "gameplay-engineer"
    assert pick_reviewer({"id": "T-4", "owner": "artist-3d", "outputs": ["assets/meshes/a/a.glb"]}) == "technical-artist"


def test_ledger_rejects_unknown_events(tmp_path):
    with pytest.raises(ValueError):
        Ledger(tmp_path / "l.jsonl").record("made_up", "qa")

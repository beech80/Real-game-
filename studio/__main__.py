"""Studio command line: python -m studio <command>.

  demo                         create a dummy task, assign it to a stub agent, record it in the ledger
  validate <graph.json>        check a task graph against the schema (deps, cycles, owners)
  plan <graph.json>            load a task graph, assign reviewers, save it back
  ledger [--run RUN] [-n N]    print ledger entries
  dashboard [graph.json ...]   write studio/runs/dashboard.md and .html
  approvals                    list pending human approvals
  approve <id> --by NAME [--reject] [--note TEXT]   (humans only)
  unreal-catalog [--url URL]   list live Unreal MCP toolsets and resolved capabilities
  gates --task-id ID --files f1 f2 ...   run the merge gates for a set of changed files
  genres sync | match <brief.json>       genre library: specialists, org chart, table; which modules a brief loads
  quality-bar --sprint DIR               the six-question quality bar sheet run before any milestone gate
  new-game <brief.json> [--check]        turn a game brief into games/<slug>/ with a first sprint
  task <action> --sprint DIR [TID]       live task pipeline (see studio/live.py)
  sprint <day|review|land> --sprint DIR  live sprint days, review and landing
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

from . import approvals, dashboard, roles
from .config import load
from .ledger import Ledger
from .tasks import TaskGraph


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(prog="studio")
    sub = ap.add_subparsers(dest="cmd", required=True)
    sub.add_parser("demo")
    p = sub.add_parser("validate"); p.add_argument("graph")
    p = sub.add_parser("plan"); p.add_argument("graph")
    p = sub.add_parser("ledger"); p.add_argument("--run"); p.add_argument("-n", type=int, default=50)
    p = sub.add_parser("dashboard"); p.add_argument("graphs", nargs="*")
    sub.add_parser("approvals")
    p = sub.add_parser("approve"); p.add_argument("id"); p.add_argument("--by", required=True)
    p.add_argument("--reject", action="store_true"); p.add_argument("--note", default="")
    p = sub.add_parser("unreal-catalog"); p.add_argument("--url")
    p = sub.add_parser("gates"); p.add_argument("--task-id", required=True); p.add_argument("--files", nargs="+")
    p.add_argument("--no-ledger", action="store_true")
    sub.add_parser("roster")
    p = sub.add_parser("genres"); p.add_argument("action", choices=["sync", "match"]); p.add_argument("brief", nargs="?")
    p = sub.add_parser("quality-bar"); p.add_argument("--sprint", required=True)
    p = sub.add_parser("new-game"); p.add_argument("brief"); p.add_argument("--check", action="store_true")
    from . import live
    live.add_parsers(sub)
    a = ap.parse_args(argv)
    cfg = load()

    if a.cmd == "demo":
        from .orchestrator import dummy_demo
        out = dummy_demo(cfg.path("ledger"))
        print(json.dumps({"run_id": out["run_id"], "report": out["report"],
                          "task": out["graph"]["tasks"][0], "ledger": out["ledger"]}, indent=2))
        return 0 if out["report"]["finished"] == ["DEMO-001"] else 1
    if a.cmd == "validate":
        g = TaskGraph.load(Path(a.graph))
        for tid in g.topo_order():
            roles.get(g.tasks[tid]["owner"])
        print(f"ok: {len(g.tasks)} tasks, order {' > '.join(g.topo_order())}")
        return 0
    if a.cmd == "plan":
        from .loop.review_router import pick_reviewer
        g = TaskGraph.load(Path(a.graph))
        for t in g.tasks.values():
            t.setdefault("reviewer", pick_reviewer(t))
        g.save(Path(a.graph))
        print(json.dumps({t["id"]: [t["owner"], t["reviewer"]] for t in g.tasks.values()}, indent=1))
        return 0
    if a.cmd == "ledger":
        es = list(Ledger(cfg.path("ledger")).entries(a.run))[-a.n:]
        for e in es:
            print(json.dumps(e, ensure_ascii=False))
        return 0
    if a.cmd == "dashboard":
        print(dashboard.build([Path(g) for g in a.graphs]))
        return 0
    if a.cmd == "approvals":
        for r in approvals.pending():
            print(f"{r['id']}  {r['kind']:<18} {r['subject']}  ({r['detail']})  requested by {r['requested_by']}")
        return 0
    if a.cmd == "approve":
        print(json.dumps(approvals.decide(a.id, not a.reject, a.by, a.note)))
        return 0
    if a.cmd == "unreal-catalog":
        from .gateway import adapters
        gw = adapters.build("unreal", **({"url": a.url} if a.url else {}))
        cat = gw.catalog
        print(json.dumps({"toolsets": cat.toolsets, "tools": len(cat.tools), "capabilities": cat.capabilities,
                          "missing": sorted(set(json.loads(cat.capfile.read_text())["capabilities"]) - set(cat.capabilities))},
                         indent=1))
        gw.close()
        return 0
    if a.cmd == "gates":
        from .loop import gates
        rep = gates.run_all(a.task_id, a.files, None if a.no_ledger else Ledger(cfg.path("ledger")))
        print(json.dumps(rep, indent=1))
        return 0 if rep["mergeable"] else 1
    if a.cmd == "genres":
        from . import genres
        if a.action == "sync":
            print(json.dumps(genres.sync(), indent=1))
        else:
            print(json.dumps(genres.load_for(json.loads(Path(a.brief).read_text())), indent=1))
        return 0
    if a.cmd == "quality-bar":
        from . import quality_bar
        from .loop.pipeline import Sprint
        sp = Sprint(Path(a.sprint))
        f = quality_bar.sheet_path(sp.dir)
        if not f.exists():
            ms = next(iter(t.get("milestone") for t in sp.graph.tasks.values()), "?")
            f.write_text(json.dumps(quality_bar.template(ms), indent=1) + "\n")
            print(f"wrote {f}: answer each question yes/no with evidence, gaps, fix plan and cost")
            return 0
        print("\n".join(quality_bar.summary(sp.dir)[1]))
        return 0 if quality_bar.verdict(json.loads(f.read_text()))["met"] else 1
    if a.cmd == "new-game":
        from .newgame import BriefError, new_game
        try:
            print(json.dumps(new_game(Path(a.brief), a.check), indent=1))
        except BriefError as e:
            print(f"brief refused: {e}", file=sys.stderr)
            return 1
        return 0
    if a.cmd in ("task", "sprint"):
        from .loop.pipeline import PipelineError
        try:
            return live.main_task(a) if a.cmd == "task" else live.main_sprint(a)
        except (PipelineError, PermissionError) as e:
            print(f"{a.cmd} {a.action}: {e}", file=sys.stderr)
            return 3
    if a.cmd == "roster":
        for r in roles.roster().values():
            print(f"{r.id:<24} {r.discipline:<11} {r.model:<7} ${r.budget_usd:>5.0f}  {r.name}")
        return 0
    return 2


if __name__ == "__main__":
    sys.exit(main())

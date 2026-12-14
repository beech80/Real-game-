"""Live production: the Producer (the main Claude session) drives a sprint task by task, launching the owner role as a
subagent for the work and a different role as a subagent for the review. Tools, gates, reviews and merges are real.

    python -m studio task status  --sprint DIR
    python -m studio task start   --sprint DIR TID          worktree + the brief to hand the owner subagent
    python -m studio task prompt  --sprint DIR TID          print the owner brief again
    python -m studio task submit  --sprint DIR TID --summary TEXT [--tokens-in N --tokens-out N]
    python -m studio task review-prompt --sprint DIR TID [--as critic]   brief for the reviewer / the critic
    python -m studio task review  --sprint DIR TID --by ROLE (--approve | --reject) --notes TEXT
    python -m studio task merge   --sprint DIR TID
    python -m studio sprint day   --sprint DIR N (--begin | --end)   day markers; --end writes reports/day-N.md
    python -m studio sprint review --sprint DIR                    sprint review + milestone gate request
    python -m studio sprint land  --sprint DIR                     merge the integration branch into this branch

A sprint's integration branch is cut from HEAD the first time a task starts, so commit the game scaffold first.
"""
from __future__ import annotations

import json
import subprocess
from pathlib import Path

from . import approvals, workspace
from .config import load
from .loop import daily_report, sprint_planner
from .loop.pipeline import PipelineError, Sprint, brief_for_agent


def ensure_integration(sp: Sprint) -> str:
    br = sp.integration
    if workspace.git("branch", "--list", br):
        return f"{br} exists"
    game = sp.meta.get("game")
    if game and not workspace.git("ls-tree", "HEAD", f"games/{game}"):
        raise PipelineError(f"games/{game} is not committed yet: commit the scaffold before starting tasks")
    workspace.git("branch", br, "HEAD")
    sp.ledger.record("note", "producer", None, "ok", kind="integration_branch", branch=br,
                     base=workspace.git("rev-parse", "HEAD"))
    return f"created {br} at HEAD"


def _brief_of(sp: Sprint) -> dict:
    game = sp.meta.get("game")
    f = load().root / "games" / game / "brief.json" if game else None
    return json.loads(f.read_text()) if f and f.exists() else {}


def critique_brief(sp: Sprint, tid: str, critic: str) -> str:
    t = sp.graph.tasks[tid]
    b = _brief_of(sp)
    refs = ", ".join(b.get("references", [])) or "the best released games in this genre (name the ones you compare to)"
    ws = load().path("workspaces") / tid
    return (f"You are the studio's {critic}, a senior professional at a top studio, giving the cross-discipline "
            f"CRITIQUE of {tid} (owner {t['owner']}, another discipline). You did not make this work. Read it in {ws} "
            f"and its gate evidence in {sp.dir / 'evidence' / tid} (look at every screenshot); do NOT edit anything.\n"
            f"Game: {b.get('title', '?')} ({b.get('genre', '?')}), platforms {b.get('platforms')}, milestone "
            f"{t.get('milestone')}.\n{__import__('studio.vision', fromlist=['x']).brief_lines(sp.meta.get('game'))}"
            "Also judge: does this serve the vision? Reference games for the quality bar (feel only, nothing is copied): {refs}.\n"
            f"Task:\n{json.dumps({k: t[k] for k in ('id', 'title', 'acceptance_criteria', 'outputs')}, indent=1)}\n"
            f"Read {load().root / 'docs/quality-bar.md'}. Judge the work against the references and answer plainly: is this as good as "
            "the best game in this genre, for what this task is at this milestone? Name concrete gaps (what a player "
            "would notice), each with a fix and its rough cost, and say which gaps block this task and which are polish "
            "for later passes. Approve only if the work is the best this task can be at this milestone; first versions "
            "may be rough, but say so. Never pass something you could not check: say what you could not check.\n"
            "End with exactly one line: `VERDICT: APPROVE` or `VERDICT: CHANGES <what to fix>`, then the gap list.")


def review_brief(sp: Sprint, tid: str, reviewer: str) -> str:
    t = sp.graph.tasks[tid]
    st = sp.st(tid)
    gates = st["gates"][-1] if st["gates"] else {}
    diff = workspace.git("diff", "--stat", f"{sp.integration}...{workspace.branch_for(tid)}")
    ws = load().path("workspaces") / tid
    return (f"You are the studio's {reviewer}, reviewing {tid} (owner {t['owner']}). You did not write this work; "
            f"judge it only against the task. Read the files in {ws} (branch task/{tid}); do NOT edit anything.\n"
            f"Task:\n{json.dumps({k: t[k] for k in ('id', 'title', 'acceptance_criteria', 'outputs')}, indent=1)}\n"
            f"Changed files:\n{diff}\n"
            f"Gate results (attempt {gates.get('attempt')}): failed={gates.get('failed')} blocked={gates.get('blocked')}\n"
            f"Gate evidence: {sp.dir / 'evidence' / tid} (screenshots and smoke.json; look at the screenshots).\n"
            "Check each acceptance criterion and run any check you need (tests, builds, screenshots). Also check: no "
            "asset without a license record, nothing copied from another game or creator, no copyrighted names or "
            "music, nothing that targets children with monetization, no secrets.\n"
            "End with exactly one line: `VERDICT: APPROVE` or `VERDICT: CHANGES <what to fix>`, then one line per "
            "criterion with pass/fail and the evidence you used.")


def main_task(a) -> int:
    sp = Sprint(Path(a.sprint))
    if a.action == "status":
        plan = sprint_planner.plan(sp.graph, sp.meta.get("days", 5))
        for tid in sp.graph.topo_order():
            t = sp.graph.tasks[tid]
            waits = [d for d in t.get("depends_on", []) if sp.graph.tasks[d]["status"] != "done"]
            ready = t["status"] in ("todo", "ready", "changes_requested") and not waits
            crit = t.get("critic") or t.get("reviewer")
            so = sp.signoffs(tid) if t["status"] == "in_review" else {}
            print(f"{tid:<12} {t['status']:<18} day {plan['days'][tid]}  {t['owner']:<18} -> {t.get('reviewer', '?')}"
                  f"{'' if crit == t.get('reviewer') else ' + critic ' + crit:<22} "
                  + (f"signoffs {so} " if so else "") +
                  f"{'READY ' if ready else ''}{t['title']}" + (f"  [{t.get('blocked_reason')}]" if t["status"] == "blocked" else ""))
        b = sp.budget.sprint()
        print(f"budget: ${b.spent:.2f} of ${b.limit:.0f} ({b.fraction:.0%})" + ("  PAUSED: ask the director" if b.paused else ""))
        for w in plan["warnings"]:
            print("warning:", w)
        return 0
    tid = a.tid
    if a.action == "start":
        print(ensure_integration(sp))
        ws = sp.start(tid)
        print(f"workspace: {ws}\n----- brief for the {sp.graph.tasks[tid]['owner']} subagent -----")
        print(brief_for_agent(sp, tid, ws))
        return 0
    if a.action == "prompt":
        print(brief_for_agent(sp, tid, load().path("workspaces") / tid))
        return 0
    if a.action == "submit":
        rep = sp.submit(tid, a.summary, a.tokens_in, a.tokens_out)
        print(json.dumps({k: rep.get(k) for k in ("failed", "blocked", "unwaived_blocked", "mergeable", "commit")}
                         | {"gates": [(r["gate"], r["status"]) for r in rep["results"] if r["status"] != "skipped"],
                            "status": sp.graph.tasks[tid]["status"]}, indent=1))
        return 0 if not rep["failed"] else 1
    if a.action == "review-prompt":
        t = sp.graph.tasks[tid]
        crit = t.get("critic") or t["reviewer"]
        if getattr(a, "as_role", "reviewer") == "critic":
            print(critique_brief(sp, tid, crit))
        else:
            text = review_brief(sp, tid, t["reviewer"])
            if crit == t["reviewer"]:
                text += "\n\nYou are also this task's cross-discipline critic:\n" + critique_brief(sp, tid, crit)
            print(text)
        return 0
    if a.action == "review":
        if a.approve == a.reject:
            raise SystemExit("give exactly one of --approve / --reject")
        sp.review(tid, a.by, a.approve, a.notes, tokens_in=a.tokens_in, tokens_out=a.tokens_out)
        print(f"{tid}: {sp.graph.tasks[tid]['status']}")
        return 0
    if a.action == "merge":
        sha = sp.merge(tid)
        t = sp.graph.tasks[tid]
        print(f"{tid}: merged into {sp.integration} at {sha}" if sha else f"{tid}: held: {t.get('blocked_reason')}")
        return 0 if sha else 3
    return 2


def main_sprint(a) -> int:
    sp = Sprint(Path(a.sprint))
    if a.action == "day":
        if a.begin:
            sp.ledger.record("note", "producer", None, "ok", kind="day_start", day=a.n)
            plan = sprint_planner.plan(sp.graph, sp.meta.get("days", 5))
            print("today:", [t for t, d in plan["days"].items() if d <= a.n and sp.graph.tasks[t]["status"] != "done"])
            return 0
        sp.ledger.record("note", "producer", None, "ok", kind="day_end", day=a.n)
        plan = sprint_planner.plan(sp.graph, sp.meta.get("days", 5))
        nxt = [f"{t}: {sp.graph.tasks[t]['title']} ({sp.graph.tasks[t]['owner']})" for t, d in plan["days"].items()
               if sp.graph.tasks[t]["status"] != "done" and d <= a.n + 1]
        print(daily_report.daily(sp, a.n, nxt))
        return 0
    if a.action == "review":
        from . import quality_bar
        v, bar = quality_bar.summary(sp.dir)
        game = sp.meta.get("game")
        cr = load().root / "knowledge" / str(game) / "vision" / f"review-{sp.meta['id']}.md"
        bar = bar + ["", f"Creative review (keep / push further / cut): {cr.relative_to(load().root)}" if cr.exists()
                     else "Creative review: NOT DONE (the Creative Genius reviews every feature at each milestone)"]
        req = None
        if not any(r["kind"] == "milestone_gate" and r["subject"] == sp.meta["id"] for r in approvals.pending()):
            state = "quality bar MET" if v and v["met"] else "quality bar NOT MET (see sprint-review.md)"
            req = approvals.request("milestone_gate", sp.meta["id"], "producer",
                                    f"accept sprint {sp.meta['id']}: {sp.meta['goal']}; {state}")
        extra = [""] + bar + ["", f"Milestone gate: accept this sprint with `python -m studio approve {req['id']} --by <your name>` "
                     "(or `--reject --note ...`)."] if req else []
        print(daily_report.sprint_review(sp, extra))
        return 0
    if a.action == "land":
        if not approvals.is_approved("milestone_gate", sp.meta["id"]):
            raise PipelineError(f"sprint {sp.meta['id']} is not accepted yet: the director approves its milestone gate "
                                "first (python -m studio approvals)")
        if subprocess.run(["git", "diff", "--quiet", "HEAD"], cwd=load().root).returncode:
            raise PipelineError("commit or stash local changes before landing a sprint")
        workspace.git("-c", "user.name=build-release", "-c", "user.email=agents@studio.local", "merge", "--no-ff",
                      "-q", "-m", f"Land sprint {sp.meta['id']}: {sp.meta['goal']}", sp.integration)
        sp.ledger.record("merge", "build-release", None, "ok", into="HEAD", branch=sp.integration)
        print(f"landed {sp.integration} into {workspace.git('rev-parse', '--abbrev-ref', 'HEAD')}")
        return 0
    return 2


def add_parsers(sub) -> None:
    p = sub.add_parser("task", help="live task pipeline")
    p.add_argument("action", choices=["status", "start", "prompt", "submit", "review-prompt", "review", "merge"])
    p.add_argument("tid", nargs="?")
    p.add_argument("--sprint", required=True)
    p.add_argument("--summary", default="")
    p.add_argument("--by")
    p.add_argument("--approve", action="store_true")
    p.add_argument("--reject", action="store_true")
    p.add_argument("--notes", default="")
    p.add_argument("--tokens-in", type=int, default=0)
    p.add_argument("--tokens-out", type=int, default=0)
    p.add_argument("--as", dest="as_role", choices=["reviewer", "critic"], default="reviewer")
    p = sub.add_parser("sprint", help="live sprint days, review and landing")
    p.add_argument("action", choices=["day", "review", "land"])
    p.add_argument("n", nargs="?", type=int)
    p.add_argument("--sprint", required=True)
    p.add_argument("--begin", action="store_true")
    p.add_argument("--end", action="store_true")

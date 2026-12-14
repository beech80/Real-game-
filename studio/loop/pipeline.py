"""The task pipeline every piece of studio work goes through, live or replayed:

    start  -> the owner works in its own git worktree (branch task/<id>, cut from the sprint's integration branch)
    submit -> commit as the owner, run the merge gates on the changed files       (fail -> changes_requested)
    review -> an agent from another discipline reviews it                         (no -> changes_requested)
    merge  -> only if gates passed (blocked gates need a human waiver) and the review approved

Live mode: the session acting as Producer launches the owner's subagent (.claude/agents/<owner>.md) with the prompt
from `brief_for_agent`, then calls submit/review/merge (CLI: python -m studio task ...). Replay mode: the sprint runner
does the owner's work with recorded steps. Both go through exactly the same checks.

State lives in the sprint folder: tasks.json (the task graph) and state.json (attempts, gate reports, reviews).
"""
from __future__ import annotations

import json
import shutil
from pathlib import Path

from .. import approvals, roles, workspace
from ..budgets import BudgetGuard, usd_for_tokens
from ..config import load
from ..ledger import Ledger
from ..tasks import TaskGraph
from . import gates
from .review_router import check_independent


def critic_of(t: dict) -> str | None:
    return t.get("critic") or t.get("reviewer")

PRODUCER = "producer"


class PipelineError(RuntimeError):
    pass


class Sprint:
    """A sprint folder: sprint.json (goal, integration branch, days), tasks.json, state.json, ledger.jsonl, reports/."""

    def __init__(self, folder: Path, ledger: Ledger | None = None):
        self.dir = Path(folder).resolve()
        self.meta = json.loads((self.dir / "sprint.json").read_text())
        self.graph = TaskGraph.load(self.dir / "tasks.json")
        self.ledger = ledger or Ledger(self.dir / "ledger.jsonl", run_id=self.meta["id"])
        self.state = json.loads((self.dir / "state.json").read_text()) if (self.dir / "state.json").exists() else {}
        self.budget = BudgetGuard(self.ledger, {self.meta["id"]}, self.meta.get("budget_usd"))

    @property
    def integration(self) -> str:
        return self.meta["integration_branch"]

    def save(self) -> None:
        self.graph.save(self.dir / "tasks.json")
        (self.dir / "state.json").write_text(json.dumps(self.state, indent=1, sort_keys=True) + "\n")

    def st(self, tid: str) -> dict:
        return self.state.setdefault(tid, {"attempts": 0, "gates": [], "reviews": [], "merged": None})

    # ---- steps ----------------------------------------------------------------------------------------------
    def start(self, tid: str) -> Path:
        t = self.graph.tasks[tid]
        if t["status"] not in ("todo", "ready", "changes_requested"):
            raise PipelineError(f"{tid} is {t['status']}; only todo/ready/changes_requested tasks can start")
        missing = [d for d in t.get("depends_on", []) if self.graph.tasks[d]["status"] != "done"]
        if missing:
            raise PipelineError(f"{tid} waits on {missing}")
        if self.meta.get("game"):
            from .. import vision
            try:
                vision.require(self.meta["game"])
            except vision.VisionError as e:
                raise PipelineError(str(e)) from None
        ok, why = self.budget.may_start(t["owner"])
        if not ok:
            req = approvals.request("budget_overrun", f"{self.meta['id']}:{t['owner']}", PRODUCER, why)
            self.ledger.record("budget", PRODUCER, tid, "blocked", reason=why, approval_request=req["id"])
            self.graph.set_status(tid, "blocked", f"paused at budget threshold: {why} (approval {req['id']})")
            self.save()
            raise PipelineError(f"paused: {why}; asked you for approval {req['id']}")
        for kind in t.get("approvals_required", []):
            if not approvals.is_approved(kind, tid):
                req = approvals.request(kind, tid, t["owner"], t["title"])
                self.ledger.record("approval_request", t["owner"], tid, "pending", kind=kind, request=req["id"])
                self.graph.set_status(tid, "blocked", f"needs human approval: {kind} ({req['id']})")
                self.save()
                raise PipelineError(f"{tid} needs human approval {kind} ({req['id']})")
        if t["status"] in ("todo", "ready"):
            self.ledger.record("task_assigned", PRODUCER, tid, "ok", owner=t["owner"], reviewer=t.get("reviewer"))
        s = self.st(tid)
        s["attempts"] += 1
        self.graph.set_status(tid, "in_progress")
        ws = workspace.create(t, self.integration, sparse=self.meta.get("sparse") or workspace.STUDIO_DIRS)
        self.ledger.record("task_started", t["owner"], tid, "ok", attempt=s["attempts"], workspace=str(ws))
        self.save()
        return ws

    def submit(self, tid: str, summary: str, tokens_in: int = 0, tokens_out: int = 0) -> dict:
        t = self.graph.tasks[tid]
        if t["status"] != "in_progress":
            raise PipelineError(f"{tid} is {t['status']}, not in_progress")
        ws = load().path("workspaces") / tid
        sha = workspace.commit(ws, f"{tid}: {t['title']} (attempt {self.st(tid)['attempts']})", t["owner"])
        files = workspace.changed_files(tid, self.integration)
        if not files:
            self.graph.set_status(tid, "changes_requested")
            self.ledger.record("task_finished", t["owner"], tid, "fail", summary="no changes submitted")
            self.save()
            return {"mergeable": False, "failed": ["no_changes"], "results": []}
        rep = gates.run_all(tid, files, self.ledger, root=ws)
        # gates must never change the work under test (builds regenerate tracked files): restore the worktree
        workspace.git("checkout", "--", ".", cwd=ws)
        workspace.git("clean", "-fdq", "--", ".", ":!studio/runs", cwd=ws)
        rep["commit"] = sha or workspace.git("rev-parse", "HEAD", cwd=ws)
        rep["attempt"] = self.st(tid)["attempts"]
        self._keep_evidence(tid, ws, rep)
        self.st(tid)["gates"].append({k: rep[k] for k in ("attempt", "commit", "failed", "blocked", "unwaived_blocked",
                                                          "mergeable")} | {"results": [
            {k: r[k] for k in ("gate", "status", "detail")} | {"detail": r["detail"][-300:]} for r in rep["results"]
            if r["status"] != "skipped"]})
        if rep["failed"]:
            self.graph.set_status(tid, "changes_requested")
            self.ledger.record("task_finished", t["owner"], tid, "fail", files_touched=files, tokens_in=tokens_in,
                               tokens_out=tokens_out, usd=usd_for_tokens(tokens_in, tokens_out), summary=summary, failed_gates=rep["failed"])
        else:
            self.graph.set_status(tid, "in_review")
            self.ledger.record("task_finished", t["owner"], tid, "ok", files_touched=files, tokens_in=tokens_in,
                               tokens_out=tokens_out, usd=usd_for_tokens(tokens_in, tokens_out), summary=summary)
        t["evidence"] = [e for e in t.get("evidence", []) if e.get("kind") != "gate_report"] + [
            {"kind": "gate_report", "path": str((self.dir / "evidence" / tid / "gates.json").relative_to(load().root)),
             "note": f"attempt {rep['attempt']}: failed={rep['failed']} blocked={rep['blocked']}"}]
        self.save()
        return rep

    def review(self, tid: str, reviewer: str, approve: bool, notes: str, checks: list[dict] | None = None,
               tokens_in: int = 0, tokens_out: int = 0) -> None:
        """Record a verdict. The assigned reviewer gives the domain review; the critic (another discipline) gives the
        quality critique against the brief's references. One agent gives both when it is assigned both."""
        t = self.graph.tasks[tid]
        # a parallel reviewer may answer after the other sent the task back: same attempt, so it still counts
        late = t["status"] == "changes_requested" and any(r["attempt"] == self.st(tid)["attempts"]
                                                          for r in self.st(tid)["reviews"])
        if t["status"] != "in_review" and not late:
            raise PipelineError(f"{tid} is {t['status']}, not in_review")
        check_independent(t, reviewer)
        roles.get(reviewer)
        covers = [c for c, who in (("review", t.get("reviewer")), ("critique", critic_of(t))) if who == reviewer] \
            or ["review"]
        self.st(tid)["reviews"].append({"attempt": self.st(tid)["attempts"], "reviewer": reviewer, "approve": approve,
                                        "notes": notes, "checks": checks or [], "covers": covers})
        self.ledger.record("review", reviewer, tid, "ok" if approve else "fail", tokens_in=tokens_in, tokens_out=tokens_out,
                           usd=usd_for_tokens(tokens_in, tokens_out), notes=notes, checks=checks or [], covers=covers)
        if not approve:
            self.graph.set_status(tid, "changes_requested")
        self.save()

    def signoffs(self, tid: str) -> dict:
        """Which sign-offs the latest attempt has: domain review and cross-discipline critique."""
        t, s = self.graph.tasks[tid], self.st(tid)
        latest = [r for r in s["reviews"] if r["attempt"] == s["attempts"]]
        crit = critic_of(t)
        def covered(r):
            return r.get("covers") or (["review", "critique"] if r["reviewer"] == crit else ["review"])
        return {k: any(r["approve"] and k in covered(r) for r in latest) for k in ("review", "critique")}

    def merge(self, tid: str) -> str | None:
        t = self.graph.tasks[tid]
        s = self.st(tid)
        so = self.signoffs(tid)
        if t["status"] != "in_review" or not all(so.values()):
            missing = [k for k, v in so.items() if not v]
            raise PipelineError(f"{tid} lacks approved {missing} for its latest attempt (reviewer {t.get('reviewer')}, "
                                f"critic {critic_of(t)})")
        last = s["gates"][-1]
        unwaived = [b for b in last["blocked"] if not approvals.is_approved("gate_waiver", f"{tid}:{b}")]
        if last["failed"]:
            raise PipelineError(f"{tid} failed gates {last['failed']}")
        if unwaived:
            ids = []
            for g in unwaived:
                if not any(r["kind"] == "gate_waiver" and r["subject"] == f"{tid}:{g}" for r in approvals.pending()):
                    ids.append(approvals.request("gate_waiver", f"{tid}:{g}", "build-release",
                                                 next(r["detail"] for r in last["results"] if r["gate"] == g))["id"])
            self.graph.set_status(tid, "blocked", f"merge held: gates could not run here {unwaived}; needs a UE "
                                                  f"workstation run or your waiver")
            self.ledger.record("merge", "build-release", tid, "blocked", unwaived=unwaived, approval_requests=ids)
            self.save()
            return None
        sha = workspace.merge(tid, self.integration)
        s["merged"] = sha
        self.graph.set_status(tid, "done")
        self.ledger.record("merge", "build-release", tid, "ok", into=self.integration, commit=sha)
        workspace.remove(tid)
        self.save()
        return sha

    def _keep_evidence(self, tid: str, ws: Path, rep: dict) -> None:
        out = self.dir / "evidence" / tid
        out.mkdir(parents=True, exist_ok=True)
        (out / "gates.json").write_text(json.dumps(rep, indent=1) + "\n")
        for r in rep["results"]:
            for e in r.get("evidence", []):
                src = ws / e
                if src.exists():
                    shutil.copy(src, out / src.name)
                    for img in src.parent.glob("*.png"):
                        shutil.copy(img, out / f"{src.parent.name}_{img.name}")


def brief_for_agent(sprint: Sprint, tid: str, ws: Path) -> str:
    """The prompt the Producer gives an owner subagent in live mode."""
    t = sprint.graph.tasks[tid]
    s = sprint.st(tid)
    last = [r for r in s["reviews"] if r["attempt"] == s["attempts"] - (0 if t["status"] != "in_progress" else 1)
            and not r["approve"]] if s["reviews"] else []
    last_review = " | ".join(f"{r['reviewer']}: {r['notes']}" for r in last) or None
    last_gates = s["gates"][-1]["failed"] if s["gates"] and s["gates"][-1]["failed"] else None
    from .. import vision
    return (f"You are the studio's {t['owner']}. Work ONLY inside {ws} (a git worktree on branch task/{tid}); "
            f"do not commit, the pipeline commits for you.\n{vision.brief_lines(sprint.meta.get('game'))}Task:\n{json.dumps(t, indent=1)}\n"
            + (f"\nThe last attempt failed these gates: {last_gates}. Fix them.\n" if last_gates else "")
            + (f"\nThe reviewer asked for changes: {last_review}\n" if last_review else "")
            + "\nMerge gates that will run on your changes (they must pass; run them yourself first):\n"
              "- docs: a code or data change needs a .md update in the same task (README, GDD, CHANGELOG...).\n"
              "- license: every asset file needs a license record in knowledge/asset-registry/registry.json.\n"
              "- games/<slug>/: data/*.json must parse; Godot: `$GODOT_BIN --headless --path games/<slug>/godot "
              "-s res://tests/run_tests.gd` with no warnings, and tests/smoke.gd under xvfb-run; web: `node build.mjs` "
              "then `node tests/smoke.mjs` in games/<slug>/web. Godot binary: $GODOT_BIN or .studio/bin/godot in the "
              "main checkout; run `--headless --import` once on a fresh checkout.\n"
              "- Never copy names, characters, art, music or levels from another game or creator.\n"
            + "\nFinish by listing the files you changed and the evidence for each acceptance criterion. If you cannot "
              "finish, say BLOCKED and why. Never claim a test passed that you did not run.")

"""Replay sprint runner: runs a sprint day by day through the real pipeline (worktrees, tools, gates, independent
review, merges, daily reports), with each owner's work replayed from recorded steps in work.json.

    python -m studio.loop.sprint_runner prepare <sprint_dir> --snapshot REF [--base-from BRANCH]
    python -m studio.loop.sprint_runner run <sprint_dir>

`prepare` cuts the sprint's base branch: the snapshot with every output of this sprint removed (whole paths, or
rows of shared JSON files), so each task has to rebuild its outputs and produces a real diff.

Steps a task attempt can contain (all run inside the task's worktree, with STUDIO_ROOT pointing at it):
  {"from_ref": [paths]}                      copy authored files/dirs from the snapshot
  {"from_sprint": {"src": "work/..", "dst": path}}  copy a file kept in the sprint folder (e.g. a first draft)
  {"json_rows": {"file": f, "key": k, "ids": [..], "id_field": "id", "src": "ref"|"sprint:<path>"}}
  {"run": [argv...], "cwd": "."}            run a real tool; non-zero exit fails the attempt
  {"evidence": [paths]}                      files (in the worktree) to keep as evidence
Review checks (run by the runner on the reviewer's behalf; the verdict is the reviewer's):
  {"json": {"file", "where": {k: v}, "list": key, "field", "op": "<="|">="|"=="|"in", "value"}}
  {"exists": path}   {"run": [argv...]}   {"contains": {"file", "text"}}
"""
from __future__ import annotations

import argparse
import json
import operator
import os
import shutil
import subprocess
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

from .. import approvals, workspace
from ..config import load
from ..ledger import Ledger
from ..tasks import TaskGraph
from . import daily_report
from .pipeline import PipelineError, Sprint

OPS = {"<=": operator.le, ">=": operator.ge, "==": operator.eq, "in": lambda a, b: a in b, "<": operator.lt,
       ">": operator.gt}


def git(*a, cwd=None, check=True) -> str:
    return workspace.git(*a, cwd=cwd, check=check)


def git_bytes(ref: str, path: str) -> bytes:
    return subprocess.run(["git", "show", f"{ref}:{path}"], cwd=load().root, capture_output=True, check=True).stdout


def ls_ref(ref: str, path: str) -> list[str]:
    out = git("ls-tree", "-r", "--name-only", ref, "--", path)
    return [x for x in out.splitlines() if x]


def _json_rows(ws: Path, spec: dict, snapshot: str, sprint_dir: Path) -> None:
    f, key, idf = spec["file"], spec["key"], spec.get("id_field", "id")
    src = spec.get("src", "ref")
    srcdoc = json.loads(git_bytes(snapshot, f)) if src == "ref" else json.loads((sprint_dir / src.split(":", 1)[1]).read_text())
    target = ws / f
    if target.exists():
        doc = json.loads(target.read_text())
    else:  # new file: the snapshot's skeleton with every list emptied
        doc = {k: ([] if isinstance(v, list) else v) for k, v in json.loads(git_bytes(snapshot, f)).items()}
    rows = {r[idf]: r for r in srcdoc[key]}
    for i in spec["ids"]:
        new = rows[i]
        doc[key] = [r for r in doc[key] if r[idf] != i]
        doc[key].append(new)
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(json.dumps(doc, indent=spec.get("indent", 2), ensure_ascii=False) + "\n")


class Runner:
    def __init__(self, sprint_dir: Path):
        self.dir = Path(sprint_dir).resolve()
        self.work = json.loads((self.dir / "work.json").read_text())
        self.sprint = Sprint(self.dir)
        self.snapshot = self.sprint.meta["snapshot"]
        self.day = 0
        start = datetime.fromisoformat(self.sprint.meta["start_date"]).replace(tzinfo=timezone.utc)

        def clock():  # simulated sprint calendar (weekdays), real time of day
            d = start + timedelta(days=max(self.day - 1, 0))
            now = datetime.now(timezone.utc)
            return d.replace(hour=now.hour, minute=now.minute, second=now.second,
                             microsecond=now.microsecond).strftime("%Y-%m-%dT%H:%M:%S.%fZ")
        self.sprint.ledger.clock = clock

    @staticmethod
    def reset(sprint_dir: Path) -> list[str]:
        """Delete this sprint's base, integration and task branches and worktrees (local only)."""
        d = Path(sprint_dir).resolve()
        meta = json.loads((d / "sprint.json").read_text())
        g = TaskGraph.load(d / "tasks.json")
        gone = []
        for tid in g.tasks:
            workspace.remove(tid)
        git("worktree", "prune")
        for br in [f"sprint/{meta['id']}-base", meta["integration_branch"]] + [workspace.branch_for(t) for t in g.tasks]:
            if git("branch", "--list", br):
                git("branch", "-D", br)
                gone.append(br)
        return gone

    # ---- prepare --------------------------------------------------------------------------------------------
    @staticmethod
    def prepare(sprint_dir: Path, snapshot: str, base_from: str | None) -> dict:
        d = Path(sprint_dir).resolve()
        meta = json.loads((d / "sprint.json").read_text())
        work = json.loads((d / "work.json").read_text())
        snap = git("rev-parse", snapshot)
        start_from = git("rev-parse", base_from) if base_from else snap
        sid = meta["id"]
        base_br, integ = f"sprint/{sid}-base", meta["integration_branch"]
        tmp = load().path("workspaces") / f"_base_{sid}"
        for br in (base_br, integ):
            if git("branch", "--list", br):
                raise SystemExit(f"{br} exists: delete it first (git branch -D {br}) to re-prepare")
        if tmp.exists():
            git("worktree", "remove", "--force", str(tmp))
        git("worktree", "add", "--no-checkout", "-b", base_br, str(tmp), start_from)
        try:
            git("sparse-checkout", "init", "--cone", cwd=tmp)
            git("sparse-checkout", "set", *workspace.STUDIO_DIRS, cwd=tmp)
            git("checkout", base_br, cwd=tmp)
            for p in work.get("strip", []):
                if (tmp / p).exists():
                    git("rm", "-r", "-q", "--", p, cwd=tmp)
            for spec in work.get("json_strip", []):
                f = spec["file"]
                if not (tmp / f).exists():
                    continue
                doc = json.loads((tmp / f).read_text())
                idf = spec.get("id_field", "id")
                doc[spec["key"]] = [r for r in doc[spec["key"]] if r[idf] not in spec["ids"]]
                (tmp / f).write_text(json.dumps(doc, indent=spec.get("indent", 2), ensure_ascii=False) + "\n")
            git("add", "-A", cwd=tmp)
            git("-c", "user.name=producer", "-c", "user.email=agents@studio.local", "commit", "-q", "--allow-empty",
                "-m", f"Sprint {sid} base: this sprint's outputs removed so every task rebuilds its own", cwd=tmp)
            base_sha = git("rev-parse", "HEAD", cwd=tmp)
        finally:
            git("worktree", "remove", "--force", str(tmp))
        git("branch", integ, base_br)
        meta.update({"snapshot": snap, "base_branch": base_br, "base_commit": base_sha})
        (d / "sprint.json").write_text(json.dumps(meta, indent=1) + "\n")
        for f in ("state.json", "ledger.jsonl"):
            (d / f).unlink(missing_ok=True)
        shutil.rmtree(d / "reports", ignore_errors=True)
        shutil.rmtree(d / "evidence", ignore_errors=True)
        g = TaskGraph.load(d / "tasks.json")
        for t in g.tasks.values():
            t["status"] = "todo"
            t.pop("blocked_reason", None)
            t.pop("evidence", None)
        g.save(d / "tasks.json")
        return meta

    # ---- doing the owner's work (replay) --------------------------------------------------------------------
    def _env(self, ws: Path) -> dict:
        e = {**os.environ, "STUDIO_ROOT": str(ws), "STUDIO_AGENT": "replay"}
        g = load().root / ".studio" / "bin" / "godot"  # tool binaries live in the main checkout, not in worktrees
        if g.exists():
            e.setdefault("GODOT_BIN", str(g))
        e.pop("CLAUDECODE", None)
        return e

    def do_attempt(self, tid: str, ws: Path, attempt: int) -> tuple[bool | None, str, list[str]]:
        """(True, summary, evidence) done; (False, why, ...) failed; (None, why, ...) blocked by the environment."""
        spec = self.work["tasks"][tid]
        attempts = spec["attempts"]
        a = attempts[min(attempt - 1, len(attempts) - 1)]
        evidence = []
        def link_node_modules():
            nm = ws / "proto/threedog/node_modules"
            main_nm = load().root / "proto/threedog/node_modules"
            if (ws / "proto/threedog").exists() and not nm.exists() and not nm.is_symlink() and main_nm.exists():
                nm.symlink_to(main_nm)
        for step in a["steps"]:
            link_node_modules()
            if "from_ref" in step:
                for p in step["from_ref"]:
                    for f in ls_ref(self.snapshot, p):
                        dst = ws / f
                        dst.parent.mkdir(parents=True, exist_ok=True)
                        dst.write_bytes(git_bytes(self.snapshot, f))
            elif "from_sprint" in step:
                dst = ws / step["from_sprint"]["dst"]
                dst.parent.mkdir(parents=True, exist_ok=True)
                shutil.copy(self.dir / step["from_sprint"]["src"], dst)
            elif "json_rows" in step:
                _json_rows(ws, step["json_rows"], self.snapshot, self.dir)
            elif "run" in step:
                cwd = ws / step.get("cwd", ".")
                p = subprocess.run(step["run"], cwd=cwd, env=self._env(ws), capture_output=True, text=True,
                                   timeout=step.get("timeout", 900))
                log = self.dir / "evidence" / tid / f"attempt{attempt}_{Path(step['run'][min(2, len(step['run']) - 1)]).name}.log"
                log.parent.mkdir(parents=True, exist_ok=True)
                log.write_text(" ".join(step["run"]) + "\n\n" + p.stdout[-20000:] + p.stderr[-20000:])
                if p.returncode != 0 and p.returncode == step.get("blocked_exit"):
                    return None, f"BLOCKED: {(p.stdout + p.stderr).strip()[-400:]}", evidence
                if p.returncode != 0:
                    return False, f"step {' '.join(step['run'][:4])} exited {p.returncode}: {(p.stdout + p.stderr)[-400:]}", evidence
            elif "evidence" in step:
                for f in step["evidence"]:
                    src = ws / f
                    if src.exists():
                        out = self.dir / "evidence" / tid / src.name
                        out.parent.mkdir(parents=True, exist_ok=True)
                        shutil.copy(src, out)
                        evidence.append(str(out.relative_to(load().root)))
        return True, a.get("summary", spec.get("summary", "")), evidence

    # ---- reviewer checks ------------------------------------------------------------------------------------
    def review_checks(self, tid: str, ws_or_ref: Path) -> list[dict]:
        out = []
        for c in self.work["tasks"][tid].get("review", {}).get("checks", []):
            if "json" in c:
                j = c["json"]
                doc = json.loads((ws_or_ref / j["file"]).read_text())
                rows = doc[j["list"]] if "list" in j else [doc]
                row = next((r for r in rows if all(r.get(k) == v for k, v in j.get("where", {}).items())), None)
                val = None if row is None else row.get(j["field"])
                ok = row is not None and OPS[j["op"]](val, j["value"])
                out.append({"check": f"{j['file']} {j.get('where')} {j['field']} {j['op']} {j['value']}", "ok": ok,
                            "actual": val})
            elif "exists" in c:
                out.append({"check": f"exists {c['exists']}", "ok": (ws_or_ref / c["exists"]).exists()})
            elif "contains" in c:
                f = ws_or_ref / c["contains"]["file"]
                out.append({"check": f"{c['contains']['file']} mentions {c['contains']['text']!r}",
                            "ok": f.exists() and c["contains"]["text"] in f.read_text(errors="replace")})
            elif "run" in c:
                p = subprocess.run(c["run"], cwd=ws_or_ref / c.get("cwd", "."), env=self._env(ws_or_ref),
                                   capture_output=True, text=True, timeout=600)
                out.append({"check": " ".join(c["run"]), "ok": p.returncode == 0, "tail": (p.stdout + p.stderr)[-300:]})
        return out

    # ---- the sprint -----------------------------------------------------------------------------------------
    def scheduled(self, day: int) -> list[str]:
        g = self.sprint.graph
        out = []
        for tid in g.topo_order():
            t = g.tasks[tid]
            if self.work["tasks"][tid].get("day", 1) > day or t["status"] not in ("todo", "ready", "changes_requested"):
                continue
            if all(g.tasks[d]["status"] == "done" for d in t.get("depends_on", [])):
                out.append(tid)
        return out

    def run_task(self, tid: str) -> None:
        sp = self.sprint
        t = sp.graph.tasks[tid]
        try:
            ws = sp.start(tid)
        except PipelineError as e:
            sp.ledger.record("note", "producer", tid, "blocked", kind="not_started", reason=str(e))
            return
        attempt = sp.st(tid)["attempts"]
        ok, summary, evidence = self.do_attempt(tid, ws, attempt)
        if ok is None:
            sp.graph.set_status(tid, "blocked", summary)
            sp.ledger.record("task_blocked", t["owner"], tid, "blocked", reason=summary)
            sp.save()
            return
        if not ok:
            workspace.commit(ws, f"{tid}: partial work (attempt {attempt})", t["owner"])
            sp.graph.set_status(tid, "changes_requested")
            sp.ledger.record("task_finished", t["owner"], tid, "fail", summary=summary)
            sp.save()
            return
        t["evidence"] = [e for e in t.get("evidence", []) if e.get("kind") != "artifact"] + [
            {"kind": "artifact", "path": e, "note": "produced by the task"} for e in evidence]
        rep = sp.submit(tid, summary)
        if t["status"] != "in_review":
            return
        rv = self.work["tasks"][tid].get("review", {})
        checks = self.review_checks(tid, ws)
        approve = all(c["ok"] for c in checks)
        notes = rv.get("approve_notes", "checks pass") if approve else rv.get("reject_notes", "checks failed: " + "; ".join(
            c["check"] for c in checks if not c["ok"]))
        sp.review(tid, t["reviewer"], approve, notes, checks)
        if approve:
            sp.merge(tid)

    def run(self) -> None:
        sp = self.sprint
        days = sp.meta["days"]
        for day in range(1, days + 1):
            self.day = day
            sp.ledger.record("note", "producer", None, "ok", kind="day_start", day=day)
            todo = self.scheduled(day)
            for tid in todo:
                self.run_task(tid)
            # same-day follow-ups: new tasks whose dependencies merged today (a task sent back waits for tomorrow)
            for tid in self.scheduled(day):
                if tid not in todo and self.sprint.graph.tasks[tid]["status"] in ("todo", "ready"):
                    self.run_task(tid)
            sp.ledger.record("note", "producer", None, "ok", kind="day_end", day=day)
            plan = [f"{tid}: {sp.graph.tasks[tid]['title']} ({sp.graph.tasks[tid]['owner']})"
                    for tid in self.scheduled(day + 1)] if day < days else []
            daily_report.daily(sp, day, plan)
            sp.save()
        req = None
        if not any(r["kind"] == "milestone_gate" and r["subject"] == sp.meta["id"] for r in approvals.pending()):
            req = approvals.request("milestone_gate", sp.meta["id"], "producer",
                                    f"accept sprint {sp.meta['id']}: {sp.meta['goal']}")
        extra = self.work.get("review_notes", [])
        if req:
            extra = extra + ["", f"Milestone gate: the Producer asked you to accept this sprint (`{req['id']}`); "
                                 "run `python -m studio approve " + req["id"] + " --by <your name>` or reject it."]
        daily_report.sprint_review(sp, extra)
        sp.save()


def main(argv=None) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("cmd", choices=["prepare", "run", "reset"])
    ap.add_argument("sprint_dir")
    ap.add_argument("--snapshot", default="HEAD")
    ap.add_argument("--base-from")
    a = ap.parse_args(argv)
    if a.cmd == "reset":
        print(json.dumps(Runner.reset(Path(a.sprint_dir))))
        return 0
    if a.cmd == "prepare":
        print(json.dumps(Runner.prepare(Path(a.sprint_dir), a.snapshot, a.base_from), indent=1))
    else:
        r = Runner(Path(a.sprint_dir))
        r.run()
        print(json.dumps(r.sprint.graph.summary()))
    return 0


if __name__ == "__main__":
    sys.exit(main())

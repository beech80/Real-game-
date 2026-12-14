"""Reference implementation of knowledge/specs/interactable.md (the Python oracle for the shared test vectors).

Unreal (C++), Godot (GDScript) and ThreeDog (JS) implement the same rules and must pass the same vectors.
"""
from __future__ import annotations

import json
import sys
from pathlib import Path


def smoothstep(p: float) -> float:
    return p * p * (3 - 2 * p)


class Interactable:
    def __init__(self, cfg: dict):
        self.range = float(cfg["interact_range_m"])
        self.seconds = float(cfg["open_seconds"])
        self.amount = float(cfg["open_amount"])
        self.auto_close = float(cfg.get("auto_close_seconds", 0) or 0)
        self.locked = bool(cfg.get("locked", False))
        self.state, self.progress, self.open_time = "closed", 0.0, 0.0

    @property
    def angle(self) -> float:
        return self.amount * smoothstep(self.progress)

    def interact(self, distance: float) -> list[str]:
        if distance > self.range:
            return ["out_of_range"]
        if self.locked:
            return ["locked"]
        if self.state == "closed":
            self.state = "opening"
            return ["open_started"]
        if self.state == "open":
            self.state = "closing"
            return ["close_started"]
        return ["ignored_busy"]

    def tick(self, dt: float) -> list[str]:
        if self.state == "opening":
            self.progress = min(1.0, self.progress + dt / self.seconds)
            if self.progress >= 1.0:
                self.state, self.open_time = "open", 0.0
                return ["opened"]
        elif self.state == "closing":
            self.progress = max(0.0, self.progress - dt / self.seconds)
            if self.progress <= 0.0:
                self.state = "closed"
                return ["closed"]
        elif self.state == "open" and self.auto_close > 0:
            self.open_time += dt
            if self.open_time >= self.auto_close:
                self.state = "closing"
                return ["close_started"]
        return []


def run_vectors(path: Path) -> list[str]:
    """Return a list of failures (empty = all pass)."""
    data = json.loads(Path(path).read_text())
    tol, fails = data["tolerance"], []
    for case in data["cases"]:
        it = Interactable(case["config"])
        for i, st in enumerate(case["steps"]):
            ev = it.interact(st["distance"]) if st["op"] == "interact" else it.tick(st["dt"])
            exp = st["expect"]
            got = {"state": it.state, "progress": it.progress, "angle": it.angle, "events": ev}
            ok = (got["state"] == exp["state"] and abs(got["progress"] - exp["progress"]) <= tol
                  and got["events"] == exp["events"] and ("angle" not in exp or abs(got["angle"] - exp["angle"]) <= tol))
            if not ok:
                fails.append(f"{case['name']} step {i}: expected {exp}, got {got}")
    return fails


if __name__ == "__main__":
    f = run_vectors(Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).parents[1] / "test_vectors" / "interactable.json")
    print("\n".join(f) if f else "python: all vectors pass")
    sys.exit(1 if f else 0)

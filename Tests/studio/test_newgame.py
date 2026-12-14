"""Game intake: brief validation and policy, the scaffold, the first sprint's graph and reviewers."""
import json
import shutil

import pytest

from conftest import ROOT

BRIEF = {"title": "Lantern Hop", "genre": "3D platformer", "platforms": ["web", "windows"],
         "pitch": "A lantern spirit hops between floating islands to relight the stars.",
         "art_style": "soft low-poly", "scope": "jam", "audience": "everyone"}


@pytest.fixture
def game_root(studio_root):
    for d in ("templates", "knowledge/schemas", "agents"):
        shutil.copytree(ROOT / d, studio_root / d)
    return studio_root


def test_brief_policy():
    from studio.newgame import BriefError, check_brief
    b, notes = check_brief(dict(BRIEF))
    assert b["slug"] == "lantern-hop" and b["engines"] == ["web", "godot"]
    with pytest.raises(BriefError, match="must not target children"):
        check_brief(dict(BRIEF, audience="children", monetization="cosmetic_dlc"))
    with pytest.raises(BriefError, match="schema"):
        check_brief(dict(BRIEF, monetization="loot_boxes"))
    b, notes = check_brief(dict(BRIEF, platforms=["console"], references=["some game"]))
    assert "unreal" in b["engines"] and any("disabled" in n for n in notes) and any("feel only" in n for n in notes)


def test_new_game_scaffold(game_root, tmp_path):
    from studio import approvals
    from studio.newgame import BriefError, new_game
    from studio.tasks import TaskGraph
    bp = tmp_path / "brief.json"
    bp.write_text(json.dumps(BRIEF))
    out = new_game(bp)
    g = game_root / "games/lantern-hop"
    for f in ("brief.json", "GDD.md", "art-bible.md", "plan.md", "decisions.md", "data/game.json",
              "data/level_01.json", "godot/project.godot", "web/src/main.js", "sprints/S1/sprint.json"):
        assert (g / f).exists(), f
    assert "{{" not in (g / "godot/project.godot").read_text()
    graph = TaskGraph.load(g / "sprints/S1/tasks.json")
    for t in graph.tasks.values():
        assert t["reviewer"] != t["owner"]
    assert graph.tasks["LANTER-001"]["reviewer"] == "systems-designer"
    assert json.loads((g / "sprints/S1/sprint.json").read_text())["integration_branch"] == "game/lantern-hop/S1"
    assert any(r["id"] == out["concept_approval"] and r["kind"] == "milestone_gate" for r in approvals.pending())
    with pytest.raises(BriefError, match="already exists"):
        new_game(bp)


def test_game_paths_route_to_domain_reviewers():
    from studio.loop.review_router import review_kind
    assert review_kind(["games/x/godot/scripts/main.gd"]) == "code"
    assert review_kind(["games/x/data/level_01.json"]) == "design"
    assert review_kind(["games/x/art-bible.md"]) == "art"
    assert review_kind(["games/x/playtests/PT-S1.md"]) == "qa"

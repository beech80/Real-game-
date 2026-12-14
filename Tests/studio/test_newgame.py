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
    for d in ("templates", "knowledge/schemas", "knowledge/genres", "agents"):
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
    with pytest.raises(BriefError, match="no vision"):
        new_game(bp)
    vd = game_root / "knowledge/lantern-hop/vision"
    vd.mkdir(parents=True)
    (vd / "vision.md").write_text("Hook: a lantern that relights stars.\nEmotional promise: wonder.\n"
                                  "Signature mechanic: hop between islands.\n")
    with pytest.raises(BriefError, match="waiting for the director"):
        new_game(bp)
    req = next(r for r in approvals.pending() if r["kind"] == "vision")
    approvals.decide(req["id"], True, "director-in-test")   # the test plays the human; agents cannot decide
    out = new_game(bp)
    assert out["vision"]["promise"] == "wonder."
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


def test_critic_is_another_discipline():
    from studio import roles
    from studio.loop.review_router import pick_critic, pick_reviewer
    for owner, outs in [("game-designer", ["games/x/GDD.md"]), ("gameplay-engineer", ["games/x/web/"]),
                        ("creative-director", ["games/x/art-bible.md"]), ("level-designer", ["games/x/data/levels.json"]),
                        ("qa", ["games/x/playtests/"]), ("artist-3d", ["assets/meshes/a.glb"])]:
        t = {"id": "X-001", "owner": owner, "outputs": outs}
        t["reviewer"] = pick_reviewer(t)
        c = pick_critic(t)
        assert c != owner and roles.get(c).discipline != roles.get(owner).discipline, (owner, c)


def test_merge_needs_review_and_critique(studio_root):
    from studio.loop.pipeline import Sprint
    d = studio_root / "sp"
    d.mkdir()
    (d / "sprint.json").write_text(json.dumps({"id": "SX", "goal": "g", "integration_branch": "x", "days": 1}))
    task = {"id": "X-001", "title": "Core rules", "owner": "game-designer", "reviewer": "systems-designer", "critic": "qa",
            "status": "in_review", "acceptance_criteria": ["a"], "outputs": ["games/x/GDD.md"]}
    (d / "tasks.json").write_text(json.dumps({"id": "SX", "goal": "g", "tasks": [task]}))
    sp = Sprint(d)
    sp.st("X-001")["attempts"] = 1
    sp.review("X-001", "systems-designer", True, "correct")
    assert sp.signoffs("X-001") == {"review": True, "critique": False}
    with pytest.raises(Exception, match="critique"):
        sp.merge("X-001")
    sp.review("X-001", "qa", False, "not as good as the references yet")
    assert sp.graph.tasks["X-001"]["status"] == "changes_requested"


def test_agents_cannot_approve_a_vision(studio_root, monkeypatch):
    from studio import approvals
    req = approvals.request("vision", "x", "creative-genius", "d")
    monkeypatch.setenv("STUDIO_AGENT", "creative-genius")
    with pytest.raises(PermissionError):
        approvals.decide(req["id"], True, "creative-genius")

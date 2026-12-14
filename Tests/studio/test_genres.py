"""Genre library: registry, specialists stay off, humans are not agents, briefs load the right modules."""
import json

from conftest import ROOT


def test_registry_has_16_genres_and_their_specialists():
    from studio import genres
    idx = genres.index()
    assert len(idx["genres"]) == 16
    for g in idx["genres"]:
        assert g["specialists"] and g["plugin"].startswith("Genre")
    sp = genres.specialists()
    assert sp["licensing-coordinator"]["genres"] == ["racing", "sports"]


def test_specialists_are_off_and_humans_have_no_subagent():
    from studio import genres, roles
    rs = roles.roster()
    for sid, s in genres.specialists().items():
        assert sid in rs, sid
        assert not rs[sid].active
        sub = ROOT / ".claude/agents" / f"{sid}.md"
        assert sub.exists() == (s["tag"] != "HUMAN"), sid


def test_router_never_picks_an_inactive_specialist():
    from studio import roles
    from studio.loop.review_router import pick_critic, pick_reviewer
    for owner in ("game-designer", "gameplay-engineer", "qa", "artist-3d", "audio-designer", "build-release"):
        t = {"id": "X-001", "owner": owner, "outputs": ["games/x/web/src/a.js"]}
        t["reviewer"] = pick_reviewer(t)
        for r in (t["reviewer"], pick_critic(t)):
            assert roles.get(r).active, (owner, r)


def test_brief_loads_modules_and_blend_conflicts():
    from studio import genres
    lib = genres.load_for({"genre": "survival horror", "pitch": "x"})
    assert lib["genres"] == ["horror", "survival"] and lib["conflicts"]
    assert genres.match({"genre": "one-thumb arcade", "platforms": ["web"], "core_loop": "drift into the dark"}) == ["mobile-web"]
    assert genres.match({"genre": "x", "genres": ["fighting", "nope"]}) == ["fighting"]

"""Gateway tests. The Unreal tests run against studio/mocks/mock_unreal_mcp.py (a MOCK, not Unreal).
The Sculta test runs against the real Sculta MCP server when npx can reach it."""
import json
import shutil
import subprocess
import threading
import urllib.request

import pytest

from studio.gateway import LockConflict, McpError, explicit_success
from studio.gateway import adapters
from studio.gateway.core import EditorGateway, EditorPolicy
from studio.gateway.mcp_client import HttpMcpClient, StdioMcpClient


def stats(url):
    return json.loads(urllib.request.urlopen(url.replace("/mcp", "/stats")).read())


def test_refuses_non_loopback():
    with pytest.raises(McpError, match="non-loopback"):
        HttpMcpClient("http://10.0.0.5:8000/mcp")
    with pytest.raises(McpError):
        HttpMcpClient("http://example.com/mcp")


def test_success_must_be_explicit():
    assert explicit_success({"isError": False, "content": []})[0]
    assert not explicit_success({"content": [{"type": "text", "text": "done"}]})[0]  # no flag -> failure
    assert not explicit_success({"isError": True})[0]
    assert not explicit_success({"isError": False, "structuredContent": {"success": False}})[0]
    assert not explicit_success({"isError": False, "content": [{"type": "text", "text": "ERR: x"}]}, text_fail=r"^ERR")[0]


def test_discovers_tools_at_runtime_and_resolves_capabilities(mock_unreal, tmp_path):
    url, _ = mock_unreal
    gw = adapters.build("unreal", state_dir=tmp_path, url=url)
    cat = gw.catalog
    assert "LevelTools" in cat.toolsets and cat.capabilities["save_all"] == ("LevelTools", "save_all_dirty")
    assert cat.capabilities["spawn_actor"] == ("ActorTools", "spawn_actor")
    assert "PIETools.is_pie_running" in gw.policy.read_only_tools
    gw.close()


def test_writes_never_overlap_on_the_editor(mock_unreal, tmp_path):
    url, _ = mock_unreal
    gw = adapters.build("unreal", state_dir=tmp_path, url=url)
    futs = [gw.submit("T-001", "call_tool", {"toolset_name": "MockDebug", "tool_name": "slow",
                                             "arguments": {"seconds": 0.05}}) for _ in range(8)]
    # a second process-like client hammering at the same time, through its own gateway instance
    gw2 = adapters.build("unreal", state_dir=tmp_path, url=url)
    futs += [gw2.submit("T-002", "call_tool", {"toolset_name": "MockDebug", "tool_name": "slow",
                                               "arguments": {"seconds": 0.05}}) for _ in range(4)]
    assert all(f.result().ok for f in futs)
    assert stats(url)["max_overlap"] == 1
    log = [json.loads(l) for l in (tmp_path / "editor_changes.jsonl").read_text().splitlines()]
    assert len([l for l in log if l["tool"] == "call_tool"]) == 12
    gw.close(); gw2.close()


def test_asset_locks_per_task(mock_unreal, tmp_path):
    url, _ = mock_unreal
    gw = adapters.build("unreal", state_dir=tmp_path, url=url)
    args = {"toolset_name": "BlueprintTools", "tool_name": "create", "arguments": {"path": "/Game/BP_Door"}}
    with pytest.raises(LockConflict):
        gw.call("T-001", "call_tool", args, assets=["/Game/BP_Door"])  # not locked yet
    gw.locks.acquire("T-001", ["/Game/BP_Door"])
    with pytest.raises(LockConflict):
        gw.locks.acquire("T-002", ["/Game/BP_Door"])
    assert gw.call("T-001", "call_tool", args, assets=["/Game/BP_Door"]).ok
    with pytest.raises(LockConflict):
        gw.call("T-002", "call_tool", args, assets=["/Game/BP_Door"])
    assert gw.locks.release("T-001") == ["/Game/BP_Door"]
    gw.close()


def test_ambiguous_and_soft_failures_are_failures(mock_unreal, tmp_path):
    url, _ = mock_unreal
    gw = adapters.build("unreal", state_dir=tmp_path, url=url)
    a = gw.call("T-1", "call_tool", {"toolset_name": "MockDebug", "tool_name": "ambiguous", "arguments": {}})
    b = gw.call("T-1", "call_tool", {"toolset_name": "MockDebug", "tool_name": "soft_fail", "arguments": {}})
    assert not a.ok and "isError" in a.error
    assert not b.ok and "success=false" in b.error
    gw.close()


def test_long_job_is_split_and_bracketed_by_saves_and_pie_stop(mock_unreal, tmp_path):
    url, m = mock_unreal
    gw = adapters.build("unreal", state_dir=tmp_path, url=url, max_call_seconds=120)
    gw.catalog.call("T-9", "start_pie")
    assert stats(url)["pie"] is True
    names = [f"Rock_{i:03d}" for i in range(500)]
    # 0.5 s per spawn -> 180 per call (90 s budget) -> 3 calls
    res = gw.run_job("T-9", names, lambda ch: ("call_tool", {"toolset_name": "MockDebug", "tool_name": "batch_spawn",
                                                             "arguments": {"names": ch}}), est_seconds_per_item=0.5)
    s = stats(url)
    assert [r.ok for r in res] == [True, True, True]
    assert len(s["actors"]) == 500 and s["pie"] is False and s["saves"] == 2
    calls = s["calls"]
    assert calls.index("PIETools.stop_pie") < calls.index("LevelTools.save_all_dirty") < calls.index("MockDebug.batch_spawn")
    assert calls[-1] == "LevelTools.save_all_dirty"
    gw.close()


@pytest.mark.skipif(shutil.which("npx") is None, reason="npx not installed")
def test_real_sculta_mcp_through_gateway(tmp_path):
    try:
        client = StdioMcpClient(["npx", "-y", "-p", "sculta-3d@0.4.7", "sculta-mcp"])
        client.initialize()
    except Exception as e:  # registry unreachable -> report as skipped, never as passed
        pytest.skip(f"Sculta MCP unavailable: {e}")
    gw = EditorGateway("sculta", client, tmp_path, EditorPolicy(text_must_match=r"^OK", text_fail=r"^ERR"))
    gw.start()
    assert {"eval", "export"} <= set(gw.tools)
    futs = [gw.submit("T-1", "eval", {"code": f"b{i} = box({i + 1},1,1)"}) for i in range(4)]
    assert all(f.result().ok for f in futs)
    bad = gw.call("T-1", "eval", {"code": "this is not sculta"})
    assert not bad.ok
    assert gw.max_concurrency_seen == 1
    gw.close()

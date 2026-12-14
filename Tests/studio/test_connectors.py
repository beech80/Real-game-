"""Contract tests for every connector. Tests that need a tool this machine lacks are skipped with the reason
(reported as BLOCKED), never passed."""
import json
import shutil
import socket
from pathlib import Path

import pytest

from conftest import ROOT


def _studio_copy(tmp_path, monkeypatch):
    """Studio root in tmp with the real repo files the connectors read (no ledger/approval writes to the repo)."""
    shutil.copy(ROOT / "studio.json", tmp_path / "studio.json")
    (tmp_path / "Tools").symlink_to(ROOT / "Tools")
    for d in ("assets", "knowledge", "shaders", "proto", "interop"):
        (tmp_path / d).symlink_to(ROOT / d)
    monkeypatch.setenv("STUDIO_ROOT", str(tmp_path))
    monkeypatch.delenv("CLAUDECODE", raising=False)
    monkeypatch.delenv("STUDIO_AGENT", raising=False)
    return tmp_path


# Unreal MCP (against the MOCK; real Unreal is BLOCKED here) --------------------------------------------------------
def test_unreal_connector_flow_on_mock(tmp_path, monkeypatch, mock_unreal):
    root = _studio_copy(tmp_path, monkeypatch)
    url, m = mock_unreal
    from pipelines.connectors.unreal_mcp.connector import UnrealMcpConnector
    from studio.ledger import Ledger
    reg = json.loads((ROOT / "knowledge/asset-registry/registry.json").read_text())["assets"]
    recs = [dict(r, status="validated") for r in reg if r["id"] in ("AST-0001", "AST-0003")]
    c = UnrealMcpConnector(ledger=Ledger(root / "ledger.jsonl"), url=url, state_dir=root / "runs", task_id="T-001")
    assert c.is_mock
    # placing before import fails (no meshes yet): order is enforced by the editor state, not by luck
    assert not c.place(["Crate_SciFi_01"], "/Game/REAL/Maps/L_StudioTest").ok
    imp = c.import_assets(recs)
    assert imp.ok and imp.data["mock"] and any("Meshes/SM_REAL_Crate_SciFi" in x for x in imp.data["imported"])
    assert c.import_shader("crate_panel").ok
    assert c.place(["Crate_SciFi_01"], "/Game/REAL/Maps/L_StudioTest").ok
    smoke = c.pie_smoke(["runs/shot.png"])
    assert smoke.ok and smoke.data["mock"]
    assert b"MOCK" in (root / "runs/shot.png").read_bytes()
    assert c.run_tests(["Studio.Interactable.SharedVectors"]).ok
    c.close()
    led = [json.loads(l) for l in (root / "ledger.jsonl").read_text().splitlines()]
    assert {e["detail"]["op"] for e in led} >= {"import_assets", "import_shader", "place", "pie_smoke", "run_tests"}


def test_unreal_connector_refuses_unlicensed(tmp_path, monkeypatch, mock_unreal):
    _studio_copy(tmp_path, monkeypatch)
    from pipelines.connectors.unreal_mcp.connector import UnrealMcpConnector
    c = UnrealMcpConnector(url=mock_unreal[0], state_dir=tmp_path / "runs")
    out = c.import_assets([{"id": "AST-9999", "kind": "mesh", "paths": ["x.glb"], "status": "validated"}])
    assert not out.ok and "license" in out.error
    c.close()


# MifBlender ------------------------------------------------------------------------------------------------------
def _port_open(p):
    s = socket.socket(); s.settimeout(0.5)
    try:
        return s.connect_ex(("127.0.0.1", p)) == 0
    finally:
        s.close()


@pytest.mark.skipif(not shutil.which("uvx"), reason="BLOCKED: uvx not installed")
def test_mifblender_server_and_blocked_without_blender(tmp_path, monkeypatch):
    _studio_copy(tmp_path, monkeypatch)
    from pipelines.connectors.mifblender.connector import MifBlenderConnector
    c = MifBlenderConnector(state_dir=tmp_path / "runs")
    try:
        assert {"run_python", "find_tools", "mif_call"} <= set(c.tools())
        out = c.run_python("result = 1 + 1")
        if _port_open(8792):
            assert out.ok
        else:  # soft failure (isError false, ok false) must not pass
            assert not out.ok and out.data["blocked"] and out.error.startswith("BLOCKED")
    finally:
        c.close()


# Godot -------------------------------------------------------------------------------------------------------------
def test_godot_cli_runs_shared_vectors(tmp_path, monkeypatch):
    from pipelines.connectors.godot_ai.connector import GodotConnector, godot_bin
    if not godot_bin():
        pytest.skip("BLOCKED: no Godot binary")
    out = GodotConnector().run_script("res://tests/run_vectors.gd")
    assert out.ok, out.data


# ThreeDog ----------------------------------------------------------------------------------------------------------
@pytest.mark.skipif(not shutil.which("node"), reason="BLOCKED: node not installed")
def test_threedog_vectors():
    from pipelines.connectors.threedog.connector import ThreeDogConnector
    out = ThreeDogConnector().vectors()
    assert out.ok, out.data


# Disabled ----------------------------------------------------------------------------------------------------------
def test_disabled_connectors_refuse():
    from pipelines.connectors.disabled.registry import DISABLED, Disabled, DisabledConnector
    for name in DISABLED:
        with pytest.raises(Disabled):
            DisabledConnector(name).call("anything")


def test_github_publish_needs_approval(studio_root):
    from pipelines.connectors.github.connector import GitHubConnector
    out = GitHubConnector("owner/repo").open_pr("a", "b", "t", "body")
    assert not out.ok and "approval" in out.error


def test_connector_secrets_and_hosts(studio_root, monkeypatch):
    from pipelines.connectors.base import MissingSecret, check_host, secret
    monkeypatch.delenv("MESHY_API_KEY", raising=False)
    with pytest.raises(MissingSecret):
        secret("MESHY_API_KEY")
    with pytest.raises(PermissionError):
        check_host("https://evil.example.net/x")
    check_host("https://api.github.com/repos")


def test_committed_godot_project_does_not_need_the_editor_plugin():
    txt = (ROOT / "proto/godot/project.godot").read_text()
    assert "addons/godot_ai" not in txt, "project.godot references the gitignored Godot AI addon"

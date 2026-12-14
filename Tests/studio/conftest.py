import json
import shutil
import socket
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))


@pytest.fixture
def studio_root(tmp_path, monkeypatch):
    """A throwaway studio root (copy of studio.json) so tests never touch the committed ledger or approvals."""
    shutil.copy(ROOT / "studio.json", tmp_path / "studio.json")
    monkeypatch.setenv("STUDIO_ROOT", str(tmp_path))
    monkeypatch.delenv("CLAUDECODE", raising=False)
    monkeypatch.delenv("STUDIO_AGENT", raising=False)
    return tmp_path


def free_port() -> int:
    s = socket.socket()
    s.bind(("127.0.0.1", 0))
    port = s.getsockname()[1]
    s.close()
    return port


@pytest.fixture
def mock_unreal():
    from studio.mocks import mock_unreal_mcp as m
    m.reset()
    port = free_port()
    srv = m.serve(port)
    yield f"http://127.0.0.1:{port}/mcp", m
    srv.shutdown()

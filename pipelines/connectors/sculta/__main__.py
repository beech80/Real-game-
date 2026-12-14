"""python -m pipelines.connectors.sculta build <script.sculta> <out.glb> [preview.png] [--task ID]
Builds through the Sculta MCP server via the gateway and prints the Outcome as JSON (exit 1 on failure)."""
import json
import sys
from dataclasses import asdict

from studio.ledger import Ledger

from .connector import BuildRequest, ScultaConnector

if __name__ == "__main__":
    a = sys.argv[1:]
    task, ledger = None, None
    if "--ledger" in a:
        i = a.index("--ledger"); ledger = Ledger(a[i + 1]); del a[i:i + 2]
    if "--task" in a:
        i = a.index("--task"); task = a[i + 1]; del a[i:i + 2]
    if not a or a[0] != "build" or len(a) < 3:
        print(__doc__); sys.exit(2)
    c = ScultaConnector(ledger=ledger, task_id=task)
    try:
        out = c.build(BuildRequest(a[1], a[2], a[3] if len(a) > 3 else None))
    finally:
        c.close()
    print(json.dumps(asdict(out), default=str))
    sys.exit(0 if out.ok else 1)

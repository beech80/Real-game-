"""python -m pipelines.connectors.glsl_studies search "<words>" | port <shader.glsl>"""
import json
import sys
from dataclasses import asdict

if __name__ == "__main__":
    if len(sys.argv) < 3:
        print(__doc__); sys.exit(2)
    if sys.argv[1] == "search":
        from .connector import GlslStudiesConnector
        out = GlslStudiesConnector().search(" ".join(sys.argv[2:]))
        print(json.dumps(asdict(out), default=str, indent=1)); sys.exit(0 if out.ok else 1)
    if sys.argv[1] == "port":
        from .port import port
        print(json.dumps(port(sys.argv[2]), indent=1)); sys.exit(0)
    print(__doc__); sys.exit(2)

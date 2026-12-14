# ADR 0002: Test against a labeled mock Unreal MCP server
Status: accepted. No UE install in the cloud container. `studio/mocks/mock_unreal_mcp.py` implements the
meta-tool protocol and the studio toolsets so connectors and the gateway are tested; every response says MOCK, and
gates still report Unreal steps as BLOCKED. The mock never counts as verification.

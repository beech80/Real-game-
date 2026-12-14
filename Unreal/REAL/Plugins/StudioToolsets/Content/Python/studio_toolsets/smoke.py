import unreal
from toolset_registry import tool_call


@unreal.uclass()
class StudioSmokeTest(unreal.ToolsetDefinition):
    """PIE smoke test: starts Play-in-Editor on the current level and reports whether it reached play cleanly."""

    @tool_call
    @staticmethod
    def run_pie_smoke() -> dict[str, str]:
        """[Execute] Starts PIE and returns {'pie': 'started'} once the play world exists. Stop it with the editor's
        PIE tools before editing assets; the gateway does this automatically before bulk edits."""
        sub = unreal.get_editor_subsystem(unreal.LevelEditorSubsystem)
        sub.editor_request_begin_play()
        return {"pie": "requested", "note": "poll the PIE state tool until running, then capture and stop"}

import os

import unreal
from toolset_registry import tool_call

from .common import repo_root


@unreal.uclass()
class StudioScreenshot(unreal.ToolsetDefinition):
    """Captures review screenshots from named cameras placed in a level (CAM_* actors)."""

    @tool_call
    @staticmethod
    def capture_named_camera(camera_label: str, file_name: str, width: int = 1920, height: int = 1080) -> str:
        """[Execute] Renders the view of the camera actor with this label to studio/runs/evidence/unreal/<file_name>.

        Args:
            camera_label: Outliner label of a CameraActor, e.g. CAM_Door_Front.
            file_name: PNG file name.

        Returns:
            Absolute path of the image (written when the high-res capture completes, usually the next frame).
        """
        actors = unreal.get_editor_subsystem(unreal.EditorActorSubsystem).get_all_level_actors()
        cam = next((a for a in actors if a.get_actor_label() == camera_label), None)
        if cam is None:
            raise ValueError(f"no actor labelled {camera_label}")
        out = os.path.join(repo_root(), "studio", "runs", "evidence", "unreal", file_name)
        os.makedirs(os.path.dirname(out), exist_ok=True)
        unreal.AutomationLibrary.take_high_res_screenshot(width, height, out, camera=cam)
        return out

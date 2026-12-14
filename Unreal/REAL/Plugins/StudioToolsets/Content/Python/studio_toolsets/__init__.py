"""Studio toolsets. Access per tool (Read / Write / Execute) is mirrored in Tools/unreal/capabilities.json so the
gateway can let Read tools overlap and queues everything else."""
import unreal

from .naming import StudioNaming
from .folders import StudioFolders
from .level_stats import StudioLevelStats
from .screenshot import StudioScreenshot
from .data_spawn import StudioDataSpawn
from .ability_scaffold import StudioAbilityScaffold
from .smoke import StudioSmokeTest
from .shader_import import StudioShaderImport

TOOLSETS = [StudioNaming, StudioFolders, StudioLevelStats, StudioScreenshot, StudioDataSpawn, StudioAbilityScaffold,
            StudioSmokeTest, StudioShaderImport]

TOOL_ACCESS = {
    "StudioNaming.validate": "Read", "StudioFolders.check": "Read", "StudioFolders.enforce": "Write",
    "StudioLevelStats.level_stats": "Read", "StudioScreenshot.capture_named_camera": "Execute",
    "StudioDataSpawn.spawn_interactables": "Write", "StudioAbilityScaffold.scaffold_ability": "Write",
    "StudioSmokeTest.run_pie_smoke": "Execute", "StudioShaderImport.import_glsl_custom_node": "Write",
}


def register_toolsets():
    for t in TOOLSETS:
        unreal.ToolsetRegistry.register_toolset_class(t)


def unregister_toolsets():
    for t in TOOLSETS:
        unreal.ToolsetRegistry.unregister_toolset_class(t)

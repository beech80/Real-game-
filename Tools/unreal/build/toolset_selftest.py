"""Runs inside UnrealEditor-Cmd (-ExecutePythonScript): imports and registers every studio toolset, calls the Read tools,
and quits with a non-zero code on failure. First live run is pending: this has not yet run against UE 5.9."""
import sys
import traceback

import unreal

try:
    import studio_toolsets
    studio_toolsets.register_toolsets()
    print("naming:", studio_toolsets.StudioNaming.validate("/Game/REAL"))
    print("folders:", studio_toolsets.StudioFolders.check("/Game/REAL"))
    print("STUDIO_TOOLSET_SELFTEST: PASS")
except Exception:
    traceback.print_exc()
    print("STUDIO_TOOLSET_SELFTEST: FAIL")
    unreal.SystemLibrary.quit_editor()
    sys.exit(1)
unreal.SystemLibrary.quit_editor()

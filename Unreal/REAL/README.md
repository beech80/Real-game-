# REAL (Unreal Engine 5.9 project)

**Status: written, never compiled.** No Unreal Engine runs in the environment where this was written. The first
UE workstation run must: `python Tools/unreal/build/build.py compile --platform Win64`, then
`build.py tests --filter Studio.`, then `build.py toolset-tests` and `python -m studio unreal-catalog`.

- `Source/REAL`: `AStudioInteractable` (doors, lids, anything that opens) driven by `FStudioInteractableSM`, a C++
  port of `interop/logic/interactable.py`; `UStudioInteractorComponent` binds `IA_Interact` (Enhanced Input).
- `Source/REAL/Private/Tests/StudioInteractableSpec.cpp`: runs `interop/test_vectors/interactable.json`, the same
  vectors the Python, ThreeDog and Godot ports pass.
- `Plugins/StudioToolsets`: Python toolsets and Agent Skills exposed through Unreal MCP (loopback only).
- Never commit Binaries, Intermediate, Saved or DerivedDataCache (see `.gitignore`).

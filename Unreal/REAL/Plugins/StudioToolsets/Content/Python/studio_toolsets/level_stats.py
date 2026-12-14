import unreal
from toolset_registry import tool_call


@unreal.uclass()
class StudioLevelStats(unreal.ToolsetDefinition):
    """Reports counts and budgets for the open level: actors, mesh components, triangles, lights."""

    @tool_call
    @staticmethod
    def level_stats() -> dict[str, int]:
        """[Read] Returns actor, static-mesh component, triangle (LOD0, non-Nanite estimate) and light counts.

        Draw calls and memory come from a PIE capture (StudioSmokeTest), not from this static report.
        """
        actors = unreal.get_editor_subsystem(unreal.EditorActorSubsystem).get_all_level_actors()
        comps = tris = lights = 0
        for a in actors:
            for c in a.get_components_by_class(unreal.StaticMeshComponent):
                comps += 1
                m = c.static_mesh
                if m:
                    tris += unreal.EditorStaticMeshLibrary.get_number_verts(m, 0)  # verts as a cheap proxy
            lights += len(a.get_components_by_class(unreal.LightComponent))
        return {"actors": len(actors), "static_mesh_components": comps, "lod0_verts": tris, "lights": lights}

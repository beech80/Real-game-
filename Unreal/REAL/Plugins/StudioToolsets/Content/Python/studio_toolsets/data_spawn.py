import unreal
from toolset_registry import tool_call

from .common import read_repo_json


@unreal.uclass()
class StudioDataSpawn(unreal.ToolsetDefinition):
    """Places gameplay actors from the engine-neutral design data in knowledge/data (the single source of truth)."""

    @tool_call
    @staticmethod
    def spawn_interactables(ids: list[str], x_spacing_cm: float = 220.0) -> list[str]:
        """[Write] Spawns AStudioInteractable actors for the given ids from knowledge/data/interactables.json.

        Meshes come from /Game/REAL/Meshes/<asset name> and sounds from /Game/REAL/Audio/<sound id>
        (imported by the content pipeline). Returns the labels of the spawned actors.
        """
        data = {r["id"]: r for r in read_repo_json("knowledge/data/interactables.json")["interactables"]}
        reg = {a["id"]: a for a in read_repo_json("knowledge/asset-registry/registry.json")["assets"]}
        cls = unreal.load_class(None, "/Script/REAL.StudioInteractable")
        sub = unreal.get_editor_subsystem(unreal.EditorActorSubsystem)
        labels = []
        for i, rid in enumerate(ids):
            if rid not in data:
                raise ValueError(f"{rid} is not in knowledge/data/interactables.json")
            row = data[rid]
            actor = sub.spawn_actor_from_class(cls, unreal.Vector(i * x_spacing_cm, 0, 0))
            actor.set_actor_label(rid)
            actor.set_editor_property("InteractableId", rid)
            cfg = actor.get_editor_property("Config")
            cfg.set_editor_property("InteractRangeM", row["interact_range_m"])
            cfg.set_editor_property("OpenSeconds", row["open_seconds"])
            cfg.set_editor_property("OpenAmount", row["open_amount"])
            cfg.set_editor_property("AutoCloseSeconds", row.get("auto_close_seconds", 0))
            cfg.set_editor_property("bLocked", row.get("locked", False))
            actor.set_editor_property("Config", cfg)
            axis = {"x": unreal.Vector(1, 0, 0), "y": unreal.Vector(0, 1, 0), "z": unreal.Vector(0, 0, 1)}[row["open_axis"]]
            actor.set_editor_property("OpenAxis", axis)
            mesh_name = reg[row["mesh"]["asset_id"]]["name"]
            for comp, suffix in (("Base", ""), ("MovingPart", "_" + row["mesh"]["moving_part"])):
                m = unreal.load_asset(f"/Game/REAL/Meshes/{mesh_name}{suffix}")
                if m:
                    actor.get_editor_property(comp).set_static_mesh(m)
            for key, prop in (("open", "OpenSound"), ("close", "CloseSound")):
                if key in row["sounds"]:
                    s = unreal.load_asset(f"/Game/REAL/Audio/{row['sounds'][key]}")
                    if s is None:
                        raise RuntimeError(f"sound {row['sounds'][key]} not imported")
                    actor.set_editor_property(prop, s)
            labels.append(rid)
        return labels

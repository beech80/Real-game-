import unreal
from toolset_registry import tool_call


@unreal.uclass()
class StudioAbilityScaffold(unreal.ToolsetDefinition):
    """Creates Gameplay Ability System scaffolding: a GA_ Blueprint with tags, following the studio layout."""

    @tool_call
    @staticmethod
    def scaffold_ability(name: str, ability_tag: str, parent_class: str = "/Script/GameplayAbilities.GameplayAbility") -> str:
        """[Write] Creates /Game/REAL/Abilities/GA_<name> derived from parent_class and sets its AbilityTags.

        Args:
            name: Ability name without prefix, e.g. Interact.
            ability_tag: Gameplay tag, e.g. Ability.Interact.

        Returns:
            Package path of the new Blueprint.
        """
        path = "/Game/REAL/Abilities"
        if unreal.EditorAssetLibrary.does_asset_exist(f"{path}/GA_{name}"):
            raise ValueError(f"GA_{name} already exists")
        factory = unreal.BlueprintFactory()
        factory.set_editor_property("parent_class", unreal.load_class(None, parent_class))
        bp = unreal.AssetToolsHelpers.get_asset_tools().create_asset(f"GA_{name}", path, unreal.Blueprint, factory)
        if bp is None:
            raise RuntimeError("Blueprint creation failed")
        cdo = unreal.get_default_object(bp.generated_class())
        tags = unreal.GameplayTagContainer()
        unreal.BlueprintGameplayTagLibrary.add_gameplay_tag(tags, unreal.GameplayTag.request_gameplay_tag(ability_tag))
        cdo.set_editor_property("ability_tags", tags)
        unreal.EditorAssetLibrary.save_loaded_asset(bp)
        return f"{path}/GA_{name}"

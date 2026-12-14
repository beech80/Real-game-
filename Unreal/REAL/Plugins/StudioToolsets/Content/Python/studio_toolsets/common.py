import json
import os
import re

import unreal

RULES_RELATIVE = "pipelines/content/rules.json"
PREFIX = {
    "StaticMesh": "SM_", "SkeletalMesh": "SK_", "Material": "M_", "MaterialInstanceConstant": "MI_",
    "Blueprint": "BP_", "WidgetBlueprint": "WBP_", "NiagaraSystem": "NS_", "SoundWave": "SND_", "MetaSoundSource": "MS_",
    "Texture2D": "T_", "World": "L_", "DataTable": "DT_", "AnimSequence": "ANIM_", "GameplayAbilityBlueprint": "GA_",
}
FOLDERS = {"StaticMesh": "Meshes", "SkeletalMesh": "Characters", "Material": "Materials", "MaterialInstanceConstant": "Materials",
           "Blueprint": "Blueprints", "NiagaraSystem": "VFX", "SoundWave": "Audio", "MetaSoundSource": "Audio",
           "Texture2D": "Textures", "World": "Maps", "DataTable": "Data"}
ROOT = "/Game/REAL"


def repo_root() -> str:
    return os.path.abspath(os.path.join(unreal.Paths.project_dir(), "..", ".."))


def read_repo_json(rel: str):
    with open(os.path.join(repo_root(), rel), encoding="utf-8") as f:
        return json.load(f)


def assets_under(path: str):
    reg = unreal.AssetRegistryHelpers.get_asset_registry()
    return reg.get_assets_by_path(path, recursive=True)


def class_name(data) -> str:
    return str(data.asset_class_path.asset_name)


def name_ok(asset_name: str, cls: str) -> bool:
    p = PREFIX.get(cls)
    return p is None or (asset_name.startswith(p) and re.match(r"^[A-Za-z0-9_]+$", asset_name) is not None)

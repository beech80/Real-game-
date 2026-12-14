import json
import os

import unreal
from toolset_registry import tool_call

from .common import repo_root


@unreal.uclass()
class StudioShaderImport(unreal.ToolsetDefinition):
    """Turns a studio shader port (shaders/<effect>/generated/<effect>.unreal.*) into an unlit material with an HLSL
    Custom node, parameters for every uniform and the result wired to Emissive Color."""

    @tool_call
    @staticmethod
    def import_glsl_custom_node(effect: str) -> str:
        """[Write] Creates /Game/REAL/Materials/M_REAL_<Effect> from the generated Custom node and its metadata.

        Args:
            effect: Effect id, e.g. crate_panel.

        Returns:
            Package path of the material.
        """
        gen = os.path.join(repo_root(), "shaders", effect, "generated")
        meta = json.load(open(os.path.join(gen, f"{effect}.unreal.json"), encoding="utf-8"))
        code = open(os.path.join(gen, meta["custom_node"]["code_file"]), encoding="utf-8").read()
        tools = unreal.AssetToolsHelpers.get_asset_tools()
        mat = tools.create_asset(meta["material"], "/Game/REAL/Materials", unreal.Material, unreal.MaterialFactoryNew())
        if mat is None:
            raise RuntimeError("material creation failed")
        mat.set_editor_property("shading_model", unreal.MaterialShadingModel.MSM_UNLIT)
        mel = unreal.MaterialEditingLibrary
        custom = mel.create_material_expression(mat, unreal.MaterialExpressionCustom, -400, 0)
        custom.set_editor_property("code", code)
        custom.set_editor_property("output_type", unreal.CustomMaterialOutputType.CMOT_FLOAT3)
        inputs = []
        for name in meta["custom_node"]["inputs"]:
            ci = unreal.CustomInput()
            ci.set_editor_property("input_name", name)
            inputs.append(ci)
        custom.set_editor_property("inputs", inputs)
        y = -300
        for name, src in meta["wiring"].items():
            if src == "TexCoord[0]":
                e = mel.create_material_expression(mat, unreal.MaterialExpressionTextureCoordinate, -800, y)
            elif src == "Time":
                e = mel.create_material_expression(mat, unreal.MaterialExpressionTime, -800, y)
            else:
                kind, pname = src.split(":")
                cls = unreal.MaterialExpressionScalarParameter if kind == "ScalarParameter" else unreal.MaterialExpressionVectorParameter
                e = mel.create_material_expression(mat, cls, -800, y)
                e.set_editor_property("parameter_name", pname)
                d = meta["parameters"][pname]["default"]
                if kind == "ScalarParameter":
                    e.set_editor_property("default_value", d[0])
                else:
                    e.set_editor_property("default_value", unreal.LinearColor(d[0], d[1], d[2], 1.0))
            if not mel.connect_material_expressions(e, "", custom, name):
                raise RuntimeError(f"could not wire {name}")
            y += 120
        if not mel.connect_material_property(custom, "", unreal.MaterialProperty.MP_EMISSIVE_COLOR):
            raise RuntimeError("could not wire Emissive Color")
        mel.recompile_material(mat)
        unreal.EditorAssetLibrary.save_loaded_asset(mat)
        return mat.get_path_name()

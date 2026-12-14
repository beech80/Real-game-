import unreal
from toolset_registry import tool_call

from .common import ROOT, assets_under, class_name, name_ok


@unreal.uclass()
class StudioNaming(unreal.ToolsetDefinition):
    """Checks asset names against the studio naming rules (type prefixes such as SM_, M_, BP_, SND_, L_)."""

    @tool_call
    @staticmethod
    def validate(path: str = ROOT) -> list[str]:
        """[Read] Returns 'path: reason' for every asset under the folder whose name breaks the rules.

        Args:
            path: Content folder to scan.

        Returns:
            Violations; empty when every name is valid.
        """
        out = []
        for a in assets_under(path):
            cls = class_name(a)
            if not name_ok(str(a.asset_name), cls):
                out.append(f"{a.package_name}: {cls} needs its studio prefix")
        return out

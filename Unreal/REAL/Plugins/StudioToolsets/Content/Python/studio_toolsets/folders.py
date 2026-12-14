import unreal
from toolset_registry import tool_call

from .common import FOLDERS, ROOT, assets_under, class_name


@unreal.uclass()
class StudioFolders(unreal.ToolsetDefinition):
    """Keeps content in the studio folder layout (/Game/REAL/<Type folder>/...)."""

    @tool_call
    @staticmethod
    def check(path: str = ROOT) -> list[str]:
        """[Read] Returns assets that are not in the folder their type belongs to.

        Args:
            path: Content folder to scan.
        """
        out = []
        for a in assets_under(path):
            want = FOLDERS.get(class_name(a))
            if want and f"/{want}" not in str(a.package_path):
                out.append(f"{a.package_name} -> {ROOT}/{want}")
        return out

    @tool_call
    @staticmethod
    def enforce(path: str = ROOT) -> list[str]:
        """[Write] Moves misplaced assets into their type folder (redirectors are fixed up). Returns the new paths.

        Args:
            path: Content folder to scan.
        """
        moved = []
        for item in StudioFolders.check(path):
            src, dst_folder = item.split(" -> ")
            dst = f"{dst_folder}/{src.rsplit('/', 1)[1]}"
            if not unreal.EditorAssetLibrary.rename_asset(src, dst):
                raise RuntimeError(f"could not move {src} to {dst}")
            moved.append(dst)
        return moved

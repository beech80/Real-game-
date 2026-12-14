"""Registers the studio toolsets and skills when the editor starts (Python Editor Script Plugin runs this file)."""
import unreal

from studio_toolsets import register_toolsets
import skills  # noqa: F401  (skills register themselves on import)

register_toolsets()
unreal.log("StudioToolsets: registered")

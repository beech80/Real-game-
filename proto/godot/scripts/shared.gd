# Paths into the studio repo: Godot reads the shared data and assets in place (never copies of them).
class_name StudioShared
extends RefCounted

static func repo_root() -> String:
	return ProjectSettings.globalize_path("res://").path_join("../..").simplify_path()

static func read_json(rel: String) -> Variant:
	var f := FileAccess.open(repo_root().path_join(rel), FileAccess.READ)
	if f == null:
		push_error("cannot read " + rel)
		return null
	return JSON.parse_string(f.get_as_text())

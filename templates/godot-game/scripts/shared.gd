class_name Shared
## Engine-neutral game data lives in games/<slug>/data (one folder up from this project). In exports, copy it to
## res://data/ (the export preset includes data/*.json); data() looks there first.

static func data_dir() -> String:
	if DirAccess.dir_exists_absolute("res://data"):
		return "res://data"
	return ProjectSettings.globalize_path("res://").path_join("../data").simplify_path()

static func data(name: String) -> Dictionary:
	var path := data_dir().path_join(name)
	var f := FileAccess.open(path, FileAccess.READ)
	if f == null:
		push_error("missing data file " + path)
		return {}
	var v: Variant = JSON.parse_string(f.get_as_text())
	return v if v is Dictionary else {}

# godot --headless --path proto/godot -s res://tests/run_vectors.gd
extends SceneTree

func _init() -> void:
	var data: Dictionary = StudioShared.read_json("interop/test_vectors/interactable.json")
	var tol: float = data["tolerance"]
	var fails: Array = []
	for c in data["cases"]:
		var it := StudioInteractable.new(c["config"])
		var i := 0
		for st in c["steps"]:
			var ev: Array = it.interact(st["distance"]) if st["op"] == "interact" else it.tick(st["dt"])
			var e: Dictionary = st["expect"]
			var ok: bool = it.state == e["state"] and absf(it.progress - e["progress"]) <= tol and ev == e["events"]
			if e.has("angle"):
				ok = ok and absf(it.angle() - e["angle"]) <= tol
			if not ok:
				fails.append("%s step %d: expected %s got state=%s progress=%f angle=%f events=%s" % [c["name"], i, e, it.state, it.progress, it.angle(), ev])
			i += 1
	if fails.is_empty():
		print("godot(gdscript): all %d vector cases pass" % data["cases"].size())
	else:
		for f in fails:
			printerr(f)
	quit(0 if fails.is_empty() else 1)

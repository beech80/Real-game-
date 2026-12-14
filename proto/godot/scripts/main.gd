# Godot prototype scene: every interactable in knowledge/data/interactables.json, built at runtime from the shared
# glTF meshes, WAV sounds and generated shaders named in the asset registry, driven by the shared state machine.
extends Node3D

var things: Array = []          # [{cfg, sm, root, hinge}]
var events_log: Array = []
var player_pos := Vector3(0, 0, 1.0)
var shader_time := 0.0
var ready_ok := false
var errors: Array = []

func _ready() -> void:
	var cam := Camera3D.new()
	cam.position = Vector3(0, 1.6, 3.2)
	add_child(cam)
	cam.look_at(Vector3(0, 0.6, 0))
	var sun := DirectionalLight3D.new()
	sun.rotation_degrees = Vector3(-50, 30, 0)
	sun.light_energy = 1.5
	add_child(sun)
	var env := WorldEnvironment.new()
	env.environment = Environment.new()
	env.environment.background_mode = Environment.BG_COLOR
	env.environment.background_color = Color(0.06, 0.07, 0.1)
	env.environment.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.environment.ambient_light_color = Color(0.5, 0.55, 0.65)
	add_child(env)
	var floor_mesh := MeshInstance3D.new()
	floor_mesh.mesh = PlaneMesh.new()
	(floor_mesh.mesh as PlaneMesh).size = Vector2(12, 12)
	add_child(floor_mesh)

	var data: Dictionary = StudioShared.read_json("knowledge/data/interactables.json")
	var reg: Dictionary = StudioShared.read_json("knowledge/asset-registry/registry.json")
	var list: Array = data["interactables"]
	for i in list.size():
		_spawn(list[i], reg, (i - (list.size() - 1) / 2.0) * 2.2)
	if things.size() > 0:
		player_pos = Vector3(things[0].root.position.x, 0, 0.9)
	ready_ok = errors.is_empty() and things.size() == list.size()

func _asset_path(reg: Dictionary, key: String, value: String, ext: String) -> String:
	for a in reg["assets"]:
		if a[key] == value:
			for p in a["paths"]:
				if p.ends_with(ext):
					return StudioShared.repo_root().path_join(p)
	return ""

func _spawn(cfg: Dictionary, reg: Dictionary, x: float) -> void:
	var glb := _asset_path(reg, "id", cfg["mesh"]["asset_id"], ".glb")
	var doc := GLTFDocument.new()
	var state := GLTFState.new()
	if glb == "" or doc.append_from_file(glb, state) != OK:
		errors.append("cannot load mesh for %s" % cfg["id"])
		return
	var root: Node3D = doc.generate_scene(state)
	root.position.x = x
	add_child(root)
	var hinge: Node3D = null
	var part: Node3D = root.find_child(cfg["mesh"]["moving_part"], true, false)
	if part:
		hinge = _make_hinge(part, cfg["pivot"])
	var overrides: Dictionary = cfg.get("material_overrides", {})
	for mi in root.find_children("*", "MeshInstance3D", true, false):
		var m: Mesh = (mi as MeshInstance3D).mesh
		for s in m.get_surface_count():
			var mat := m.surface_get_material(s)
			if mat and overrides.has(mat.resource_name):
				var effect: String = overrides[mat.resource_name]
				var path := _asset_path(reg, "name", effect, ".glsl").get_base_dir().path_join("generated/%s.gdshader" % effect)
				var sh := Shader.new()
				sh.code = FileAccess.get_file_as_string(path)
				var sm := ShaderMaterial.new()
				sm.shader = sh
				(mi as MeshInstance3D).set_surface_override_material(s, sm)
	var snd := {}
	for k in cfg["sounds"]:
		var wav := _asset_path(reg, "name", cfg["sounds"][k], ".wav")
		if wav != "":
			var p := AudioStreamPlayer3D.new()
			p.stream = AudioStreamWAV.load_from_file(wav)
			root.add_child(p)
			snd[k] = p
	things.append({"cfg": cfg, "sm": StudioInteractable.new(cfg), "root": root, "hinge": hinge, "snd": snd})

func _make_hinge(part: Node3D, pivot: String) -> Node3D:
	var aabb := AABB()
	for mi in part.find_children("*", "MeshInstance3D", true, false) + ([part] if part is MeshInstance3D else []):
		aabb = aabb.merge((mi as MeshInstance3D).get_aabb()) if aabb.size != Vector3.ZERO else (mi as MeshInstance3D).get_aabb()
	var h := Vector3(aabb.get_center().x, aabb.position.y, aabb.get_center().z)
	if pivot == "hinge_back":
		h.z = aabb.position.z
	elif pivot == "hinge_left":
		h.x = aabb.position.x
	elif pivot == "hinge_right":
		h.x = aabb.end.x
	h = part.transform * h
	var g := Node3D.new()
	g.position = h
	var parent := part.get_parent()
	parent.add_child(g)
	part.reparent(g, true)
	return g

func _nearest() -> Dictionary:
	var best := {}
	for t in things:
		var d := player_pos.distance_to(Vector3(t.root.position.x, 0, t.root.position.z))
		if best.is_empty() or d < best.d:
			best = {"t": t, "d": d}
	return best

func interact() -> Array:
	var n := _nearest()
	if n.is_empty():
		return []
	var t: Dictionary = n.t
	var ev: Array = t.sm.interact(n.d)
	for e in ev:
		events_log.append("%s:%s" % [t.cfg.id, e])
		var key := "open" if e == "open_started" else "close" if e == "close_started" else "locked" if e == "locked" else ""
		if key == "close" and not t.snd.has("close"):
			key = "open"
		if key != "" and t.snd.has(key):
			t.snd[key].play()
			events_log.append("sound:%s" % t.cfg.sounds[key])
	return ev

func _physics_process(dt: float) -> void:
	if Input.is_action_just_pressed("interact"):
		interact()
	for t in things:
		for e in t.sm.tick(dt):
			events_log.append("%s:%s" % [t.cfg.id, e])
		if t.hinge:
			var a := deg_to_rad(t.sm.angle())
			var axis: Vector3 = {"x": Vector3.RIGHT, "y": Vector3.BACK, "z": Vector3.UP}[t.cfg.open_axis]
			t.hinge.basis = Basis(axis, -a)

func _process(dt: float) -> void:
	shader_time += dt
	for t in things:
		for mi in t.root.find_children("*", "MeshInstance3D", true, false):
			for s in (mi as MeshInstance3D).mesh.get_surface_count():
				var m = (mi as MeshInstance3D).get_surface_override_material(s)
				if m is ShaderMaterial:
					m.set_shader_parameter("uOpen", t.sm.progress)

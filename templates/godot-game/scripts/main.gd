extends Node3D
## Builds the level from data/game.json and data/level_01.json: floor, light, blocks, the player and a follow camera.
## Everything a designer tunes is data; this script only assembles it.

var cfg: Dictionary
var player: CharacterBody3D
var cam: Camera3D
var errors: Array = []
var ready_ok := false

func _ready() -> void:
	cfg = Shared.data("game.json")
	if cfg.is_empty():
		errors.append("data/game.json missing or invalid")
	var level := Shared.data("level_01.json")
	var env := WorldEnvironment.new()
	env.environment = Environment.new()
	env.environment.background_mode = Environment.BG_COLOR
	env.environment.background_color = Color(cfg.get("palette", {}).get("sky", "#1b2030"))
	env.environment.ambient_light_color = Color(0.6, 0.65, 0.75)
	env.environment.ambient_light_energy = 0.6
	add_child(env)
	var sun := DirectionalLight3D.new()
	sun.rotation_degrees = Vector3(-50, 30, 0)
	add_child(sun)
	var size: Array = level.get("floor_size_m", [20, 20])
	_block(Vector3(0, -0.25, 0), Vector3(size[0], 0.5, size[1]), cfg.get("palette", {}).get("floor", "#3a3f4b"))
	for b in level.get("blocks", []):
		_block(_v(b.position_m), _size(b.size_m), b.get("color", "#8a8f9b"))
	player = CharacterBody3D.new()
	player.set_script(load("res://scripts/player.gd"))
	player.configure(cfg.get("player", {}))
	var shape := CollisionShape3D.new()
	shape.shape = CapsuleShape3D.new()
	player.add_child(shape)
	var mesh := MeshInstance3D.new()
	mesh.mesh = CapsuleMesh.new()
	var mat := StandardMaterial3D.new()
	mat.albedo_color = Color(cfg.get("palette", {}).get("player", "#f2b84b"))
	mesh.material_override = mat
	player.add_child(mesh)
	player.position = _v(level.get("player_start_m", [0, 1, 0]))
	add_child(player)
	cam = Camera3D.new()
	add_child(cam)
	ready_ok = errors.is_empty()

func _process(_dt: float) -> void:
	if not player:
		return
	cam.position = player.position + _v(cfg.get("camera_offset_m", [0, -6, 4]))
	if cfg.get("camera", "third_person") == "first_person":
		player.get_child(1).visible = false
		cam.look_at(cam.position + Vector3(0, 0, -1), Vector3.UP)
	else:
		cam.look_at(player.position, Vector3.UP)

## data uses Z-up metres (studio convention); Godot is Y-up
func _v(a: Array) -> Vector3:
	return Vector3(a[0], a[2], -a[1])

## sizes swap axes like positions but stay positive
func _size(a: Array) -> Vector3:
	return Vector3(a[0], a[2], a[1])

func _block(pos: Vector3, size: Vector3, color: String) -> void:
	var body := StaticBody3D.new()
	var shape := CollisionShape3D.new()
	var box := BoxShape3D.new()
	box.size = size
	shape.shape = box
	body.add_child(shape)
	var mi := MeshInstance3D.new()
	var bm := BoxMesh.new()
	bm.size = size
	mi.mesh = bm
	var mat := StandardMaterial3D.new()
	mat.albedo_color = Color(color)
	mi.material_override = mat
	body.add_child(mi)
	body.position = pos
	add_child(body)

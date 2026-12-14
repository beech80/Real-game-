extends CharacterBody3D
## Third-person stand-in player: WASD on the XZ plane, Space to jump. Tuning comes from data/game.json "player".

var speed := 4.0
var jump_speed := 4.5
var gravity := 9.8

func configure(cfg: Dictionary) -> void:
	speed = float(cfg.get("speed_mps", speed))
	jump_speed = float(cfg.get("jump_mps", jump_speed))

func _physics_process(dt: float) -> void:
	var dir := Vector3(Input.get_axis("move_left", "move_right"), 0, Input.get_axis("move_forward", "move_back"))
	if dir.length() > 1.0:
		dir = dir.normalized()
	velocity.x = dir.x * speed
	velocity.z = dir.z * speed
	if is_on_floor():
		if Input.is_action_just_pressed("jump"):
			velocity.y = jump_speed
	else:
		velocity.y -= gravity * dt
	move_and_slide()

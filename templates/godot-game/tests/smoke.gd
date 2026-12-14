# Smoke test: xvfb-run godot --path games/<slug>/godot -s res://tests/smoke.gd -- <out_dir>
# Boots the main scene, holds W like a player for one second, checks the player moved, saves screenshots and
# writes smoke.json. Screenshots are BLOCKED (not passed) under --headless.
extends SceneTree

var out_dir := "user://"
var checks: Array = []

func check(name: String, ok: bool, detail: Variant) -> void:
	checks.append({"name": name, "ok": ok, "detail": str(detail)})

func frames(n: int) -> void:
	for i in n:
		await physics_frame
		await process_frame

func shot(name: String) -> void:
	if DisplayServer.get_name() == "headless":
		checks.append({"name": "screenshot " + name, "ok": false, "blocked": true, "detail": "BLOCKED: headless"})
		return
	await RenderingServer.frame_post_draw
	root.get_texture().get_image().save_png(out_dir.path_join(name))

func _init() -> void:
	var args := OS.get_cmdline_user_args()
	if args.size() > 0:
		out_dir = args[0]
	create_timer(60.0).timeout.connect(func():
		printerr("smoke: TIMEOUT")
		quit(2))
	run.call_deferred()

func run() -> void:
	var scene: Node = load("res://main.tscn").instantiate()
	root.add_child(scene)
	await frames(10)
	check("main scene builds from data", scene.ready_ok, scene.errors)
	var start: Vector3 = scene.player.position
	await shot("start.png")
	Input.action_press("move_forward")
	await frames(60)
	Input.action_release("move_forward")
	var moved: Vector3 = scene.player.position - start
	check("holding W moves the player forward", moved.z < -1.0, moved)
	check("the player stays on the floor", scene.player.position.y > -1.0, scene.player.position)
	await shot("moved.png")
	var ok := checks.all(func(c): return c.ok or c.get("blocked", false))
	var f := FileAccess.open(out_dir.path_join("smoke.json"), FileAccess.WRITE)
	f.store_string(JSON.stringify({"ok": ok, "checks": checks}, " "))
	f.close()
	print(JSON.stringify({"ok": ok, "checks": checks}))
	quit(0 if ok else 1)

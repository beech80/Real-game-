# Smoke test: xvfb-run godot --path proto/godot -s res://tests/smoke.gd -- <out_dir>
# Loads the scene, presses the interact action like a player, steps physics, checks the state machine, sounds and
# shader, and saves screenshots (needs a renderer: run under Xvfb; with --headless the screenshot check is BLOCKED).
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
		checks.append({"name": "screenshot " + name, "ok": false, "blocked": true, "detail": "BLOCKED: headless display has no renderer"})
		return
	await RenderingServer.frame_post_draw
	var img := root.get_texture().get_image()
	img.save_png(out_dir.path_join(name))

func _init() -> void:
	var args := OS.get_cmdline_user_args()
	if args.size() > 0:
		out_dir = args[0]
	DirAccess.make_dir_recursive_absolute(out_dir)
	# watchdog: a script error must fail the run, never hang it
	create_timer(90.0).timeout.connect(func():
		printerr("smoke: TIMEOUT after 90 s (script error or hang)")
		quit(2))
	run.call_deferred()

func run() -> void:
	var scene: Node = load("res://main.tscn").instantiate()
	root.add_child(scene)
	if not "ready_ok" in scene:
		printerr("smoke: main.gd failed to load")
		quit(1)
		return
	await frames(5)
	check("loads every interactable from shared data", scene.ready_ok, scene.things.map(func(t): return t.cfg.id))
	check("no load errors", scene.errors.is_empty(), scene.errors)
	var shaders := 0
	for t in scene.things:
		for mi in t.root.find_children("*", "MeshInstance3D", true, false):
			for s in mi.mesh.get_surface_count():
				if mi.get_surface_override_material(s) is ShaderMaterial:
					shaders += 1
	check("generated panel shader applied", shaders > 0, shaders)
	await shot("closed.png")
	Input.action_press("interact")
	await frames(1)
	Input.action_release("interact")
	var first: Dictionary = scene.things[0]
	check("interact action starts opening the nearest interactable", first.sm.state == "opening", first.sm.state)
	await frames(70)
	check("it reaches open with the full angle", first.sm.state == "open" and is_equal_approx(first.sm.angle(), float(first.cfg.open_amount)), [first.sm.state, first.sm.angle()])
	check("the open sound fired", scene.events_log.any(func(e): return e.begins_with("sound:")), scene.events_log)
	await shot("open.png")
	var ok := checks.all(func(c): return c.ok or c.get("blocked", false))
	var f := FileAccess.open(out_dir.path_join("smoke.json"), FileAccess.WRITE)
	f.store_string(JSON.stringify({"ok": ok, "renderer": RenderingServer.get_current_rendering_method(), "display": DisplayServer.get_name(), "adapter": RenderingServer.get_video_adapter_name(), "checks": checks}, " "))
	f.close()
	print(JSON.stringify({"ok": ok, "checks": checks}))
	quit(0 if ok else 1)

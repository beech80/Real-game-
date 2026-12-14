# Unit tests: godot --headless --path games/<slug>/godot -s res://tests/run_tests.gd
# Add a func test_*() per rule; each returns "" on pass or a failure message. Exit code 1 on any failure.
extends SceneTree

func test_game_data_loads() -> String:
	var cfg := Shared.data("game.json")
	return "" if cfg.has("title") else "data/game.json has no title"

func test_player_tuning_is_sane() -> String:
	var p: Dictionary = Shared.data("game.json").get("player", {})
	var s := float(p.get("speed_mps", 0))
	return "" if s > 0.5 and s < 20.0 else "player.speed_mps %s outside 0.5..20" % s

func test_level_has_a_start() -> String:
	return "" if Shared.data("level_01.json").has("player_start_m") else "level_01.json has no player_start_m"

func _init() -> void:
	var failed := 0
	for m in get_method_list():
		if m.name.begins_with("test_"):
			var msg: String = call(m.name)
			print(("PASS " if msg == "" else "FAIL ") + m.name + ("" if msg == "" else ": " + msg))
			failed += 0 if msg == "" else 1
	print("tests: %s" % ("all pass" if failed == 0 else "%d failed" % failed))
	quit(1 if failed else 0)

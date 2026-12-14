# Port of knowledge/specs/interactable.md. Must pass interop/test_vectors/interactable.json (tests/run_vectors.gd).
class_name StudioInteractable
extends RefCounted

var range_m: float
var seconds: float
var amount: float
var auto_close: float
var locked: bool
var state := "closed"
var progress := 0.0
var open_time := 0.0

func _init(cfg: Dictionary) -> void:
	range_m = float(cfg["interact_range_m"])
	seconds = float(cfg["open_seconds"])
	amount = float(cfg["open_amount"])
	auto_close = float(cfg.get("auto_close_seconds", 0.0))
	locked = bool(cfg.get("locked", false))

static func smoothstep01(p: float) -> float:
	return p * p * (3.0 - 2.0 * p)

func angle() -> float:
	return amount * smoothstep01(progress)

func interact(distance: float) -> Array:
	if distance > range_m:
		return ["out_of_range"]
	if locked:
		return ["locked"]
	if state == "closed":
		state = "opening"
		return ["open_started"]
	if state == "open":
		state = "closing"
		return ["close_started"]
	return ["ignored_busy"]

func tick(dt: float) -> Array:
	if state == "opening":
		progress = minf(1.0, progress + dt / seconds)
		if progress >= 1.0:
			state = "open"
			open_time = 0.0
			return ["opened"]
	elif state == "closing":
		progress = maxf(0.0, progress - dt / seconds)
		if progress <= 0.0:
			state = "closed"
			return ["closed"]
	elif state == "open" and auto_close > 0.0:
		open_time += dt
		if open_time >= auto_close:
			state = "closing"
			return ["close_started"]
	return []

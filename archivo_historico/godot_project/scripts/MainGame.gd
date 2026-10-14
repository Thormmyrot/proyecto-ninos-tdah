extends Node2D
class_name MainGame

# Referencias a Nodos de la escena
@onready var ocean_shader_rect: ColorRect = $OceanLayer/OceanShaderRect
@onready var actors_container: Node2D = $ActorsLayer
@onready var hud: HudLayer = $HudLayer
@onready var audio_shutter: AudioStreamPlayer = $AudioShutter
@onready var audio_splash: AudioStreamPlayer = $AudioSplash
@onready var audio_warning: AudioStreamPlayer = $AudioWarning
@onready var audio_chime: AudioStreamPlayer = $AudioChime

# Escenas precargadas
var whale_scene: PackedScene = preload("res://scenes/WhaleActor.tscn")
var distractor_scene: PackedScene = preload("res://scenes/DistractorActor.tscn")
var reticle_scene: PackedScene = preload("res://scenes/ReticleOverlay.tscn")

# Configuración de los 5 Niveles Psicométricos (GDD CPT)
var current_level: int = 1
var level_configs = {
	1: {
		"name": "🌊 Nivel 1: Aguas Mansas",
		"target_goal": 6,
		"whale_duration": 3.5,
		"whale_interval_min": 4.0,
		"whale_interval_max": 6.5,
		"max_distractors": 1,
		"distractor_types": ["turtle"],
		"distractor_interval": 5.0,
		"penalty": 2
	},
	2: {
		"name": "💨 Nivel 2: Brisa de Galápagos",
		"target_goal": 8,
		"whale_duration": 3.2,
		"whale_interval_min": 3.6,
		"whale_interval_max": 5.5,
		"max_distractors": 2,
		"distractor_types": ["booby"],
		"distractor_interval": 4.0,
		"penalty": 2
	},
	3: {
		"name": "🐢 Nivel 3: Arrecife de Coral",
		"target_goal": 10,
		"whale_duration": 2.8,
		"whale_interval_min": 3.2,
		"whale_interval_max": 5.0,
		"max_distractors": 3,
		"distractor_types": ["booby", "turtle"],
		"distractor_interval": 3.2,
		"penalty": 3
	},
	4: {
		"name": "🌊 Nivel 4: Marea Profunda",
		"target_goal": 12,
		"whale_duration": 2.4,
		"whale_interval_min": 2.8,
		"whale_interval_max": 4.5,
		"max_distractors": 4,
		"distractor_types": ["booby", "turtle", "iguana"],
		"distractor_interval": 2.6,
		"penalty": 4
	},
	5: {
		"name": "⚡ Nivel 5: Tormenta de Fauna",
		"target_goal": 15,
		"whale_duration": 2.0,
		"whale_interval_min": 2.2,
		"whale_interval_max": 3.8,
		"max_distractors": 5,
		"distractor_types": ["booby", "turtle", "iguana", "dolphin"],
		"distractor_interval": 2.0,
		"penalty": 5
	}
}

# Variables de Estado Clínico CPT
var target_goal: int = 6
var photos_captured: int = 0
var total_score: int = 0
var hits: int = 0
var omissions: int = 0
var commissions: int = 0
var reaction_times: Array[int] = []

# Temporizadores de Estímulos
var whale_spawn_timer: float = 1.0
var distractor_spawn_timer: float = 2.5
var is_game_active: bool = true

# Cronómetro de Nivel
var countdown_enabled: bool = false
var countdown_time: float = 120.0

func _ready() -> void:
	load_level(current_level)

func load_level(level_idx: int) -> void:
	current_level = level_idx
	var cfg = level_configs[current_level]
	target_goal = cfg["target_goal"]
	photos_captured = 0
	total_score = 0
	hits = 0
	omissions = 0
	commissions = 0
	reaction_times.clear()
	is_game_active = true
	whale_spawn_timer = 1.0
	distractor_spawn_timer = 2.0

	# Limpiar actores previos si existen
	for child in actors_container.get_children():
		actors_container.remove_child(child)
		child.queue_free()

	hud.update_level_badge(cfg["name"])
	hud.update_photos(photos_captured, target_goal)
	hud.update_score(total_score)
	hud.update_timer_display("⏳ ∞ Libre" if not countdown_enabled else format_time(countdown_time))

func _process(delta: float) -> void:
	if not is_game_active or not actors_container:
		return

	# Control de Cuenta Regresiva
	if countdown_enabled:
		countdown_time -= delta
		if countdown_time <= 0:
			countdown_time = 0
			end_game()
		hud.update_timer_display(format_time(countdown_time))

	var cfg = level_configs[current_level]

	# 1. GENERACIÓN DETERMINISTA DE ESTÍMULO TARGET (Ballena Jorobada - Go)
	var active_whales = 0
	var active_distractors = 0
	for child in actors_container.get_children():
		if child is WhaleActor and child.is_active and child.progress <= 1.0:
			active_whales += 1
		elif child is DistractorActor and child.is_active:
			active_distractors += 1

	if active_whales == 0:
		whale_spawn_timer -= delta
		if whale_spawn_timer <= 0:
			spawn_whale(cfg)
			whale_spawn_timer = randf_range(cfg["whale_interval_min"], cfg["whale_interval_max"])

	# 2. GENERACIÓN DE FAUNA DISTRACTORA (No-Go)
	if active_distractors < cfg["max_distractors"]:
		distractor_spawn_timer -= delta
		if distractor_spawn_timer <= 0:
			spawn_distractor(cfg)
			distractor_spawn_timer = randf_range(cfg["distractor_interval"] * 0.8, cfg["distractor_interval"] * 1.3)

func spawn_whale(cfg: Dictionary) -> void:
	if photos_captured >= target_goal:
		return

	var whale: WhaleActor = whale_scene.instantiate()
	actors_container.add_child(whale)

	var behaviors = ["spout_logging", "fluke_dive", "pectoral_slap", "breach"]
	var chosen_behavior = behaviors[randi() % behaviors.size()]
	var depth_z = randf_range(0.55, 1.10)
	var facing = 1 if randf() > 0.5 else -1
	var water_y = 520.0 + (depth_z - 0.55) * 160.0

	var margin = 320.0
	var distance = (280.0 + randf() * 140.0) * depth_z
	var start_x: float
	var target_x: float

	if facing == 1:
		start_x = margin + randf() * 250.0
		target_x = start_x + distance
	else:
		start_x = 1920.0 - margin - randf() * 250.0
		target_x = start_x - distance

	whale.setup(chosen_behavior, depth_z, cfg["whale_duration"], facing, water_y, start_x, target_x)
	whale.whale_tapped.connect(_on_whale_tapped)
	whale.whale_submerged.connect(_on_whale_submerged)

	if audio_splash and audio_splash.is_inside_tree():
		audio_splash.play()

func spawn_distractor(cfg: Dictionary) -> void:
	var types: Array = cfg["distractor_types"]
	if types.is_empty():
		return

	var chosen_species: String = types[randi() % types.size()]
	var distractor: DistractorActor = distractor_scene.instantiate()
	actors_container.add_child(distractor)

	var depth_z = randf_range(0.60, 1.05)
	var facing = 1 if randf() > 0.5 else -1

	if chosen_species == "dolphin":
		# Delfín: Salto en arco acrobático e inmersión subacuática profunda
		var water_y = 540.0 + (depth_z - 0.60) * 120.0
		var start_x = 420.0 + randf() * 400.0 if facing == 1 else 1500.0 - randf() * 400.0
		var distance = (220.0 + randf() * 120.0) * depth_z * facing
		distractor.setup_diving(chosen_species, depth_z, facing, water_y, start_x, start_x + distance, 1.8)
		if audio_splash and audio_splash.is_inside_tree():
			audio_splash.play()
	elif chosen_species == "booby":
		# Piquero: Vuelo continuo por el cielo de margen a margen sin cortes
		var sky_y = randf_range(130.0, 360.0)
		var speed = randf_range(190.0, 260.0)
		distractor.setup_traversing(chosen_species, depth_z, facing, sky_y, speed)
	elif chosen_species == "turtle":
		# Tortuga: Nado calmo continuo por el mar de margen a margen sin cortes
		var water_y = 540.0 + (depth_z - 0.60) * 140.0
		var speed = randf_range(48.0, 68.0)
		distractor.setup_traversing(chosen_species, depth_z, facing, water_y, speed)
	elif chosen_species == "iguana":
		# Iguana marina: Nado ondulante continuo por el mar de margen a margen sin cortes
		var water_y = 550.0 + (depth_z - 0.60) * 130.0
		var speed = randf_range(55.0, 75.0)
		distractor.setup_traversing(chosen_species, depth_z, facing, water_y, speed)

	distractor.distractor_tapped.connect(_on_distractor_tapped)
	distractor.distractor_exited.connect(_on_distractor_exited)

func _on_whale_tapped(whale: WhaleActor, hit_pos: Vector2) -> void:
	if not is_game_active:
		return

	var reaction_time_ms = int(whale.progress * whale.duration * 1000.0)
	reaction_times.append(reaction_time_ms)
	hits += 1
	photos_captured += 1

	var points = 12
	if whale.behavior == "fluke_dive":
		points = 18
	elif whale.behavior == "breach":
		points = 20
	elif whale.behavior == "pectoral_slap":
		points = 16

	total_score += points

	if audio_shutter and audio_shutter.is_inside_tree():
		audio_shutter.play()

	# Retícula Réflex Dorada de Enfoque Perfecto
	var reticle: ReticleOverlay = reticle_scene.instantiate()
	add_child(reticle)
	reticle.setup(hit_pos, whale.depth_z, "🎯 ¡FOTO CAPTURADA! (+%d)" % points, false)

	hud.update_photos(photos_captured, target_goal)
	hud.update_score(total_score)

	print("[CPT Telemetría] Acierto (Go): %s | TR: %d ms | Puntos: %d" % [whale.behavior, reaction_time_ms, points])

	if photos_captured >= target_goal:
		trigger_victory()

func _on_distractor_tapped(distractor: DistractorActor, hit_pos: Vector2) -> void:
	if not is_game_active:
		return

	var cfg = level_configs[current_level]
	var penalty = cfg["penalty"]

	commissions += 1
	total_score = max(0, total_score - penalty)

	# Sonido suave de advertencia psicopedagógica (boop)
	if audio_warning and audio_warning.is_inside_tree():
		audio_warning.play()

	# Retícula de Advertencia Roja (Error de Comisión No-Go)
	var reticle: ReticleOverlay = reticle_scene.instantiate()
	add_child(reticle)
	reticle.setup(hit_pos, distractor.depth_z, "⚠️ ¡SOLO BALLENAS! (-%d)" % penalty, true)

	hud.update_score(total_score)

	print("[CPT Telemetría] Comisión (Error No-Go): Especie: %s | Penalización: -%d pts | Total Comisiones: %d" % [
		distractor.species, penalty, commissions
	])

func _on_whale_submerged(whale: WhaleActor, was_captured: bool) -> void:
	if not was_captured and is_game_active:
		omissions += 1
		print("[CPT Telemetría] Omisión registrada: Ballena se sumergió sin foto. Total Omisiones: %d" % omissions)

func _on_distractor_exited(distractor: DistractorActor) -> void:
	# El animal completó todo su recorrido natural sin cortes y salió pacíficamente
	pass

func trigger_victory() -> void:
	is_game_active = false

	if audio_chime and audio_chime.is_inside_tree():
		audio_chime.play()

	var avg_tr = 0
	if reaction_times.size() > 0:
		var sum = 0
		for tr in reaction_times:
			sum += tr
		avg_tr = int(sum / reaction_times.size())

	hud.show_victory(hits, omissions, avg_tr)
	print("==================================================")
	print("🎉 ¡NIVEL COMPLETADO CON ÉXITO EN GODOT 4 NATIVO! 🎉")
	print("Nivel: %d | Aciertos: %d / %d | Omisiones: %d | Comisiones: %d | TR Medio: %d ms | Puntuación Final: %d" % [
		current_level, hits, target_goal, omissions, commissions, avg_tr, total_score
	])
	print("==================================================")

func end_game() -> void:
	is_game_active = false
	trigger_victory()

func format_time(seconds: float) -> String:
	var total_sec = int(seconds)
	var mins = total_sec / 60
	var secs = total_sec % 60
	return "%02d:%02d" % [mins, secs]

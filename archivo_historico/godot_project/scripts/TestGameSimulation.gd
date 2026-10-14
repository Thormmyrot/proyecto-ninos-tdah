extends SceneTree

func _init() -> void:
	print("--- INICIANDO TEST DE INTEGRACIÓN GODOT 4 NATIVO (GO/NO-GO COMPLETO) ---")
	var main_scene: PackedScene = load("res://scenes/MainGame.tscn")
	var game: MainGame = main_scene.instantiate()
	root.add_child(game)
	game._ready()

	print("1. Escena principal instanciada y _ready() ejecutado.")
	assert(game.actors_container != null, "ActorsLayer no encontrado")
	assert(game.hud != null, "HudLayer no encontrado")
	assert(game.audio_warning != null, "AudioWarning no encontrado")

	# 2. Test de Estímulo Target (Ballena Jorobada - Go)
	print("2. Forzando aparición de Ballena Jorobada (Go)...")
	var cfg = game.level_configs[game.current_level]
	game.spawn_whale(cfg)
	var whale: WhaleActor = null
	for child in game.actors_container.get_children():
		if child is WhaleActor:
			whale = child
			break

	assert(whale != null, "Ballena no fue generada")
	whale._ready()
	print("   -> Ballena generada: Pose '%s', Z: %.2f, Pos: %s" % [whale.behavior, whale.depth_z, str(whale.position)])

	# Simular avance de frames (emergencia)
	for i in range(40):
		game._process(0.016)
		whale._process(0.016)

	print("   -> Ballena en superficie. Progreso: %.2f, Opacidad: %.2f" % [whale.progress, whale.modulate.a])

	# Simular toque táctil del niño
	print("3. Simulando toque táctil (Tap-to-Shoot) en Ballena...")
	whale.capture_photo(whale.position)
	print("   -> Fotos capturadas: %d / %d | Puntos: %d" % [game.photos_captured, game.target_goal, game.total_score])
	assert(game.photos_captured == 1, "Foto no fue contabilizada")
	assert(game.hits == 1, "Acierto CPT no fue registrado")

	# 4. Test de Fauna Distractora No-Go (Tortuga, Iguana, Piquero, Delfín)
	print("4. Probando instanciación y ciclo de vida de fauna No-Go...")
	for test_sp in ["turtle", "iguana", "booby", "dolphin"]:
		var test_cfg = {"distractor_types": [test_sp]}
		game.spawn_distractor(test_cfg)
		var distractor: DistractorActor = null
		for child in game.actors_container.get_children():
			if child is DistractorActor and child.species == test_sp and child.is_active:
				distractor = child
				break

		assert(distractor != null, "Distractor no fue generado para especie: " + test_sp)
		distractor._ready()
		print("   -> Distractor generado: Especie '%s', Z: %.2f, Pos: %s" % [distractor.species, distractor.depth_z, str(distractor.position)])

		# Simular avance de frames
		for i in range(25):
			distractor._process(0.016)

		# Probar toque no-go (comisión) en el primer distractor
		if test_sp == "turtle":
			print("5. Simulando error de comisión tocando tortuga No-Go...")
			var prev_score = game.total_score
			distractor.trigger_tap(distractor.position)
			print("   -> Comisiones registradas: %d | Puntuación anterior: %d -> actual: %d" % [
				game.commissions, prev_score, game.total_score
			])
			assert(game.commissions == 1, "Error de comisión no fue registrado")
			assert(game.total_score <= prev_score, "Penalización no fue aplicada")

	print("--- TEST DE INTEGRACIÓN CPT GO/NO-GO EN GODOT 4 COMPLETADO CON ÉXITO ROTUNDO (100% OK) ---")
	quit(0)

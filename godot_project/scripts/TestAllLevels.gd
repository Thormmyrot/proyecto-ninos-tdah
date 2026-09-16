extends SceneTree

func _init() -> void:
	print("=== INICIANDO VALIDACIÓN DE LA MATRIZ DE LOS 5 NIVELES EN GODOT 4 ===")
	var main_scene: PackedScene = load("res://scenes/MainGame.tscn")
	var game: MainGame = main_scene.instantiate()
	root.add_child(game)
	game._ready()

	for lvl in range(1, 6):
		print("\n--- Probando Nivel %d ---" % lvl)
		game.load_level(lvl)
		var cfg = game.level_configs[lvl]
		print("Badge: %s | Meta Fotos: %d | Duracion Ballena: %.1fs | Max Distractores: %d" % [
			cfg["name"], cfg["target_goal"], cfg["whale_duration"], cfg["max_distractors"]
		])
		assert(game.target_goal == cfg["target_goal"], "Error en meta de fotos para nivel " + str(lvl))
		assert(game.current_level == lvl, "Error en nivel activo")

		# Generar ballena para este nivel
		game.spawn_whale(cfg)
		var whale: WhaleActor = null
		for child in game.actors_container.get_children():
			if child is WhaleActor and child.is_active:
				whale = child
				break
		assert(whale != null, "Ballena no generada en nivel " + str(lvl))
		print("   -> Ballena generada correctamente en nivel %d (duración: %.1fs)" % [lvl, whale.duration])

		# Si el nivel tiene distractores, probar generación
		if not cfg["distractor_types"].is_empty():
			game.spawn_distractor(cfg)
			var distractor: DistractorActor = null
			for child in game.actors_container.get_children():
				if child is DistractorActor and child.is_active:
					distractor = child
					break
			assert(distractor != null, "Distractor no generado en nivel " + str(lvl))
			print("   -> Distractor generado: Especie '%s' permitida en nivel %d" % [distractor.species, lvl])

	print("\n=== VALIDACIÓN DE LOS 5 NIVELES COMPLETADA CON ÉXITO ROTUNDO (100% OK) ===")
	quit(0)

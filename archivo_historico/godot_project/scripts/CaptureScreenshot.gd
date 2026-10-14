extends SceneTree

func _init() -> void:
	print("--- INICIANDO CAPTURA DE PANTALLA EN GODOT 4 ---")
	var main_scene: PackedScene = load("res://scenes/MainGame.tscn")
	var game: MainGame = main_scene.instantiate()
	root.add_child(game)
	game._ready()

	# Configurar nivel 3 para tener ballena, tortuga y piquero
	game.load_level(3)
	var cfg = game.level_configs[3]
	game.spawn_whale(cfg)
	game.spawn_distractor({"distractor_types": ["turtle"]})
	game.spawn_distractor({"distractor_types": ["booby"]})

	# Simular 45 frames
	for i in range(45):
		game._process(0.016)
		for child in game.actors_container.get_children():
			if child.has_method("_process"):
				child._process(0.016)

	print("Simulacion completada. Capturando viewport...")
	# Esperar un momento de frame si es posible
	var vp = root.get_viewport()
	if vp:
		var img = vp.get_texture().get_image()
		if img:
			var save_path = "godot_capture.png"
			var err = img.save_png(save_path)
			print("Captura guardada en: ", save_path, " con resultado: ", err)
		else:
			print("Viewport image no disponible en modo headless sin render surface")
	quit(0)

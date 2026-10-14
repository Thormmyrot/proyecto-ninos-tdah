extends Area2D
class_name DistractorActor

signal distractor_tapped(distractor: DistractorActor, hit_position: Vector2)
signal distractor_exited(distractor: DistractorActor)

# Configuración del distractor No-Go
var species: String = "turtle" # "turtle", "iguana", "booby", "dolphin"
var depth_z: float = 0.85
var facing_direction: int = 1  # 1: derecha, -1: izquierda
var water_y: float = 540.0
var speed: float = 65.0        # Píxeles por segundo

# Estado dinámico
var swim_time: float = 0.0
var flipper_phase: float = 0.0
var wing_phase: float = 0.0
var tail_phase: float = 0.0
var is_active: bool = false
var is_tapped: bool = false

# Variables específicas para delfín (salto e inmersión)
var start_pos: Vector2
var target_pos: Vector2
var progress: float = 0.0
var duration: float = 1.8
var body_angle: float = 0.0

@onready var collision_shape: CollisionShape2D = $CollisionShape2D

func _ready() -> void:
	input_pickable = true
	if not input_event.is_connected(_on_input_event):
		input_event.connect(_on_input_event)

func setup_traversing(p_species: String, p_z: float, p_facing: int, p_water_y: float, p_speed: float) -> void:
	species = p_species
	depth_z = p_z
	facing_direction = p_facing
	water_y = p_water_y
	speed = p_speed
	is_active = true
	is_tapped = false
	swim_time = randf() * 10.0
	flipper_phase = randf() * PI * 2.0
	wing_phase = randf() * PI * 2.0
	tail_phase = randf() * PI * 2.0

	# Aparece completamente fuera de pantalla
	var start_x = -160.0 if facing_direction == 1 else 1920.0 + 160.0
	position = Vector2(start_x, water_y)
	scale = Vector2(depth_z * facing_direction, depth_z)
	modulate.a = 1.0

func setup_diving(p_species: String, p_z: float, p_facing: int, p_water_y: float, p_start_x: float, p_target_x: float, p_duration: float) -> void:
	species = p_species
	depth_z = p_z
	facing_direction = p_facing
	water_y = p_water_y
	start_pos = Vector2(p_start_x, water_y)
	target_pos = Vector2(p_target_x, water_y)
	duration = p_duration
	position = start_pos
	scale = Vector2(depth_z * facing_direction, depth_z)
	is_active = true
	is_tapped = false
	progress = 0.0
	modulate.a = 0.0

func _process(delta: float) -> void:
	if not is_active:
		return

	swim_time += delta
	flipper_phase += delta * 3.5
	wing_phase += delta * 9.0
	tail_phase += delta * 5.5

	if species == "dolphin":
		# --- DELFÍN: SALTO ACROBÁTICO E INMERSIÓN PROFUNDA ---
		progress += delta / max(0.1, duration)

		if progress <= 1.0:
			# Fase en superficie/aire: arco parabólico ágil
			position.x = lerp(start_pos.x, target_pos.x, progress)
			var arc_h = 130.0 * depth_z
			position.y = water_y - sin(progress * PI) * arc_h
			var dx = (target_pos.x - start_pos.x)
			var dy = -cos(progress * PI) * arc_h * PI
			body_angle = atan2(dy, dx) if facing_direction == 1 else -atan2(dy, -dx)
			rotation = body_angle
			modulate.a = clamp(progress / 0.1, 0.0, 1.0)
		else:
			# Inmersión profunda subacuática: se sumerge bajo el agua y desvanece suavemente
			var sub_p = (progress - 1.0) / 0.45
			position.x = target_pos.x + (facing_direction * 90.0 * depth_z) * sub_p
			position.y = water_y + (60.0 * depth_z) * sub_p
			rotation = 0.35 * facing_direction
			modulate.a = clamp(1.0 - sub_p, 0.0, 1.0)

			if sub_p >= 1.0:
				is_active = false
				distractor_exited.emit(self)
				queue_free()
				return
	else:
		# --- ANIMALES DE TRAVESÍA CONTINUA (Tortuga, Iguana, Piquero) ---
		position.x += speed * facing_direction * delta

		if species == "turtle":
			position.y = water_y + sin(swim_time * 1.8) * 4.0
		elif species == "iguana":
			position.y = water_y + sin(swim_time * 2.2) * 3.0
		elif species == "booby":
			position.y = water_y + sin(swim_time * 1.5) * 6.0

		# Retiro ÚNICAMENTE cuando cruza y sale completamente del margen opuesto
		if facing_direction == 1 and position.x > 1920.0 + 170.0:
			is_active = false
			distractor_exited.emit(self)
			queue_free()
			return
		elif facing_direction == -1 and position.x < -170.0:
			is_active = false
			distractor_exited.emit(self)
			queue_free()
			return

	queue_redraw()

func _on_input_event(_viewport: Node, event: InputEvent, _shape_idx: int) -> void:
	if is_tapped or not is_active:
		return

	if event is InputEventMouseButton and event.pressed and event.button_index == MOUSE_BUTTON_LEFT:
		trigger_tap(event.position)
	elif event is InputEventScreenTouch and event.pressed:
		trigger_tap(event.position)

func trigger_tap(click_pos: Vector2) -> void:
	if is_tapped or not is_active:
		return
	is_tapped = true
	distractor_tapped.emit(self, click_pos)

func _draw() -> void:
	match species:
		"turtle":
			_draw_turtle()
		"iguana":
			_draw_iguana()
		"booby":
			_draw_booby()
		"dolphin":
			_draw_dolphin()

func _draw_turtle() -> void:
	# Plastrón ventral amarillo
	draw_colored_polygon(PackedVector2Array([
		Vector2(-32, 6), Vector2(0, 12), Vector2(26, 6), Vector2(22, 0), Vector2(-28, 0)
	]), Color(0.98, 0.94, 0.55, 1.0))

	# Aleta trasera
	draw_colored_polygon(PackedVector2Array([
		Vector2(-36, 4), Vector2(-55, 14), Vector2(-30, 8)
	]), Color(0.68, 0.32, 0.05, 1.0))

	# Caparazón carey abombado
	var shell_pts = PackedVector2Array([
		Vector2(32, 4), Vector2(24, -18), Vector2(0, -24),
		Vector2(-24, -18), Vector2(-38, 4), Vector2(0, 5)
	])
	draw_colored_polygon(shell_pts, Color(0.85, 0.45, 0.08, 1.0))

	# Escudos del caparazón
	draw_line(Vector2(-24, 0), Vector2(-6, -18), Color(0.98, 0.90, 0.40, 0.9), 2.0)
	draw_line(Vector2(-6, 2), Vector2(8, -20), Color(0.98, 0.90, 0.40, 0.9), 2.0)
	draw_line(Vector2(10, 2), Vector2(20, -14), Color(0.98, 0.90, 0.40, 0.9), 2.0)

	# Aleta delantera con remada oscilante
	var flap = sin(flipper_phase) * 12.0
	draw_colored_polygon(PackedVector2Array([
		Vector2(14, 4), Vector2(4, 38 + flap), Vector2(-16, 46 + flap),
		Vector2(-8, 20), Vector2(10, 6)
	]), Color(0.70, 0.35, 0.06, 1.0))

	# Cuello y Cabeza con pico de halcón
	draw_colored_polygon(PackedVector2Array([
		Vector2(26, -3), Vector2(46, -6), Vector2(56, 0), Vector2(44, 4), Vector2(28, 3)
	]), Color(0.70, 0.35, 0.06, 1.0))

	# Pico córneo amarillo y ojo
	draw_colored_polygon(PackedVector2Array([
		Vector2(52, -2), Vector2(62, 1), Vector2(50, 3)
	]), Color(0.98, 0.88, 0.28, 1.0))
	draw_circle(Vector2(46, -3), 2.0, Color.BLACK)

func _draw_iguana() -> void:
	# Cola ondulante aplanada como timón
	var tail_wag = sin(tail_phase) * 14.0
	var tail_pts = PackedVector2Array([
		Vector2(-35, -4),
		Vector2(-58, -6 + tail_wag * 0.6),
		Vector2(-82, tail_wag),
		Vector2(-58, 6 + tail_wag * 0.6),
		Vector2(-35, 4)
	])
	draw_colored_polygon(tail_pts, Color(0.10, 0.14, 0.18, 1.0))

	# Espinas caudales
	for s in range(4):
		var sx = -40.0 - s * 10.0
		var sy = (float(s) / 4.0) * tail_wag - 5.0
		draw_line(Vector2(sx, sy), Vector2(sx - 3, sy - 5), Color(0.24, 0.28, 0.34, 1.0), 2.0)

	# Tronco basalto carbón
	var body_pts = PackedVector2Array([
		Vector2(26, -2), Vector2(16, -10), Vector2(-10, -11),
		Vector2(-36, -3), Vector2(-34, 6), Vector2(-8, 8), Vector2(18, 5)
	])
	draw_colored_polygon(body_pts, Color(0.14, 0.18, 0.24, 1.0))

	# Cresta espinosa dorsal
	for s in range(5):
		var sx = -26.0 + s * 9.0
		draw_line(Vector2(sx, -10), Vector2(sx - 2, -15), Color(0.32, 0.38, 0.45, 1.0), 2.2)

	# Cabeza roma y mandíbula
	draw_colored_polygon(PackedVector2Array([
		Vector2(22, -4), Vector2(38, -6), Vector2(44, 0), Vector2(36, 4), Vector2(22, 2)
	]), Color(0.18, 0.22, 0.28, 1.0))
	draw_circle(Vector2(32, -4), 1.8, Color.WHITE)
	draw_circle(Vector2(32.5, -4), 1.0, Color.BLACK)

func _draw_booby() -> void:
	# Pata palmeada azul turquesa viva
	draw_colored_polygon(PackedVector2Array([
		Vector2(-6, 6), Vector2(-16, 15), Vector2(-4, 13)
	]), Color(0.02, 0.72, 0.85, 1.0))

	# Cola puntiaguda café
	draw_colored_polygon(PackedVector2Array([
		Vector2(-20, 0), Vector2(-42, 4), Vector2(-22, 6)
	]), Color(0.30, 0.16, 0.08, 1.0))

	# Cuerpo blanco perlado con dorso canela
	var body_pts = PackedVector2Array([
		Vector2(30, -2), Vector2(18, -9), Vector2(-8, -6),
		Vector2(-18, 2), Vector2(-6, 8), Vector2(14, 7), Vector2(30, -2)
	])
	draw_colored_polygon(body_pts, Color(0.95, 0.95, 0.96, 1.0))
	draw_line(Vector2(16, -8), Vector2(-12, -4), Color(0.45, 0.25, 0.12, 1.0), 3.0)

	# Cabeza y pico largo azul cónico
	draw_circle(Vector2(24, -4), 6.5, Color(0.96, 0.96, 0.98, 1.0))
	var beak_pts = PackedVector2Array([
		Vector2(28, -6), Vector2(56, -2), Vector2(28, 0)
	])
	draw_colored_polygon(beak_pts, Color(0.04, 0.52, 0.78, 1.0))
	draw_circle(Vector2(25, -5), 2.2, Color(0.98, 0.85, 0.20, 1.0))
	draw_circle(Vector2(25.5, -5), 1.1, Color.BLACK)

	# Ala con batido dinámico
	var flap = sin(wing_phase) * 18.0
	var wing_pts = PackedVector2Array([
		Vector2(6, -4), Vector2(-12, -35 + flap), Vector2(-30, -45 + flap),
		Vector2(-20, -18 + flap * 0.4), Vector2(2, 0)
	])
	draw_colored_polygon(wing_pts, Color(0.28, 0.14, 0.06, 1.0))

func _draw_dolphin() -> void:
	# Cuerpo torpedo countershaded
	var body_pts = PackedVector2Array([
		Vector2(70, 2), Vector2(48, -14), Vector2(18, -16),
		Vector2(-35, -6), Vector2(-75, 4), Vector2(-75, 9),
		Vector2(-35, 15), Vector2(18, 16), Vector2(54, 8)
	])
	draw_colored_polygon(body_pts, Color(0.32, 0.42, 0.52, 1.0))

	# Vientre claro
	var belly_pts = PackedVector2Array([
		Vector2(64, 4), Vector2(40, 7), Vector2(10, 12),
		Vector2(-30, 11), Vector2(-60, 6), Vector2(-20, 4), Vector2(30, 1)
	])
	draw_colored_polygon(belly_pts, Color(0.88, 0.92, 0.96, 1.0))

	# Aleta dorsal falciforme
	draw_colored_polygon(PackedVector2Array([
		Vector2(-4, -15), Vector2(6, -34), Vector2(15, -31), Vector2(11, -15)
	]), Color(0.24, 0.32, 0.40, 1.0))

	# Aleta pectoral
	draw_colored_polygon(PackedVector2Array([
		Vector2(16, 7), Vector2(2, 28), Vector2(-8, 30), Vector2(8, 9)
	]), Color(0.26, 0.34, 0.42, 1.0))

	# Aleta caudal bilobulada
	var tail_pts = PackedVector2Array([
		Vector2(-75, 6), Vector2(-96, -14), Vector2(-104, -10),
		Vector2(-94, 6), Vector2(-104, 22), Vector2(-96, 26), Vector2(-75, 6)
	])
	draw_colored_polygon(tail_pts, Color(0.24, 0.32, 0.40, 1.0))

	# Ojo y comisura
	draw_circle(Vector2(42, -2), 2.0, Color.BLACK)

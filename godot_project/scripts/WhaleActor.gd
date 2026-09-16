extends Area2D
class_name WhaleActor

signal whale_tapped(whale: WhaleActor, hit_position: Vector2)
signal whale_submerged(whale: WhaleActor, was_captured: bool)

# Parámetros del estímulo CPT
var behavior: String = "spout_logging" # spout_logging, fluke_dive, pectoral_slap, breach
var depth_z: float = 0.85              # 0.45 (lejana) a 1.15 (cercana)
var duration: float = 3.5              # Segundos en superficie
var facing_direction: int = 1          # 1: derecha, -1: izquierda
var water_y: float = 540.0             # Nivel de flotación en píxeles

# Estado interno
var start_pos: Vector2
var target_pos: Vector2
var progress: float = 0.0
var is_active: bool = false
var is_captured: bool = false
var submerge_progress: float = 0.0
var flipper_phase: float = 0.0
var body_angle: float = 0.0
var spout_emitted: bool = false

# Detección y colisión
@onready var collision_shape: CollisionShape2D = $CollisionShape2D

func _ready() -> void:
	input_pickable = true
	if not input_event.is_connected(_on_input_event):
		input_event.connect(_on_input_event)

func setup(p_behavior: String, p_z: float, p_duration: float, p_facing: int, p_water_y: float, p_start_x: float, p_target_x: float) -> void:
	behavior = p_behavior
	depth_z = p_z
	duration = p_duration
	facing_direction = p_facing
	water_y = p_water_y
	start_pos = Vector2(p_start_x, p_water_y)
	target_pos = Vector2(p_target_x, p_water_y)
	position = start_pos
	scale = Vector2(depth_z * facing_direction, depth_z)
	modulate.a = 0.0
	is_active = true
	progress = 0.0
	is_captured = false
	spout_emitted = false

func _process(delta: float) -> void:
	if not is_active:
		return

	progress += delta / max(0.1, duration)
	flipper_phase += delta * 4.0

	if progress <= 1.0:
		# --- FASE 1: EMERGENCIA Y SUPERFICIE (Fotografiable) ---
		# Entrada suave desde la profundidad
		modulate.a = clamp(progress / 0.12, 0.0, 1.0)
		position.x = lerp(start_pos.x, target_pos.x, progress)

		if behavior == "breach":
			# Salto horizontal pesado a ras de agua
			var jump_h = 160.0 * depth_z
			position.y = water_y - sin(progress * PI) * jump_h
			body_angle = -0.38 + progress * 0.76
		elif behavior == "fluke_dive":
			# Coletazo de inmersión vertical
			var arch_h = 35.0 * depth_z
			position.y = water_y - sin(progress * PI) * arch_h
			body_angle = -0.15 if progress < 0.4 else 0.35
		elif behavior == "pectoral_slap":
			# Palmada de aleta en superficie
			position.y = water_y - sin(progress * PI) * (20.0 * depth_z)
			body_angle = 0.05
		else:
			# Asomo de lomo tranquilo (spout_logging)
			position.y = water_y - sin(progress * PI) * (25.0 * depth_z)
			body_angle = 0.0

		rotation = body_angle * facing_direction
	else:
		# --- FASE 2: DESVANECIMIENTO EN PROFUNDIDAD (Inmersión Subacuática) ---
		var sub_p = (progress - 1.0) / 0.35 # 0.0 a 1.0
		position.x = target_pos.x + (facing_direction * 75.0 * depth_z) * sub_p
		position.y = water_y + (65.0 * depth_z) * sub_p # Se hunde por debajo del agua
		rotation = (body_angle * (1.0 - sub_p) + (0.22 * facing_direction) * sub_p)
		modulate.a = clamp(1.0 - sub_p, 0.0, 1.0) # Se desvanece suavemente a 0

		if sub_p >= 1.0:
			is_active = false
			whale_submerged.emit(self, is_captured)
			queue_free()

	queue_redraw()

func _on_input_event(_viewport: Node, event: InputEvent, _shape_idx: int) -> void:
	if is_captured or not is_active or progress > 1.0:
		return

	if event is InputEventMouseButton and event.pressed and event.button_index == MOUSE_BUTTON_LEFT:
		capture_photo(event.position)
	elif event is InputEventScreenTouch and event.pressed:
		capture_photo(event.position)

func capture_photo(click_pos: Vector2) -> void:
	if is_captured or progress > 1.0:
		return
	is_captured = true
	whale_tapped.emit(self, click_pos)

func _draw() -> void:
	# Dibujo anatómico de Ballena Jorobada (Megaptera novaeangliae)
	var body_color = Color(0.12, 0.16, 0.22, 1.0)
	var belly_color = Color(0.75, 0.82, 0.88, 1.0)
	var dark_accent = Color(0.08, 0.10, 0.15, 1.0)

	# 1. Cuerpo torpedo aerodinámico
	var pts = PackedVector2Array([
		Vector2(140, -10),
		Vector2(100, -35),
		Vector2(20, -42),
		Vector2(-60, -35),
		Vector2(-130, -15),
		Vector2(-180, 0),
		Vector2(-130, 20),
		Vector2(-50, 32),
		Vector2(40, 28),
		Vector2(110, 15),
		Vector2(140, -10)
	])
	draw_colored_polygon(pts, body_color)

	# 2. Vientre con surcos gulares (pliegues ventrales claros)
	var belly_pts = PackedVector2Array([
		Vector2(130, 0),
		Vector2(95, 18),
		Vector2(30, 26),
		Vector2(-35, 20),
		Vector2(-40, 10),
		Vector2(30, 5),
		Vector2(110, -5)
	])
	draw_colored_polygon(belly_pts, belly_color)

	# 3. Pliegues ventrales gulares
	for i in range(5):
		var y_off = 8.0 + i * 3.5
		draw_line(Vector2(100 - i * 15, y_off), Vector2(-20 - i * 5, y_off + 2), Color(0.55, 0.62, 0.70, 0.6), 1.8)

	# 4. Aleta Dorsal Falciforme
	var dorsal_pts = PackedVector2Array([
		Vector2(-65, -34),
		Vector2(-78, -58),
		Vector2(-88, -48),
		Vector2(-76, -34)
	])
	draw_colored_polygon(dorsal_pts, dark_accent)

	# 5. Aleta Pectoral Megáptera (Alar larga con tubérculos)
	var flap = sin(flipper_phase) * 6.0
	var pec_pts = PackedVector2Array([
		Vector2(30, 10),
		Vector2(15, 55 + flap),
		Vector2(-10, 68 + flap),
		Vector2(0, 35),
		Vector2(25, 12)
	])
	draw_colored_polygon(pec_pts, dark_accent)
	draw_line(Vector2(28, 12), Vector2(-8, 66 + flap), Color(0.9, 0.95, 1.0, 0.8), 2.0)

	# 6. Aleta Caudal (Fluke con borde irregular y muesca central)
	if behavior == "fluke_dive" or behavior == "breach":
		var tail_pts = PackedVector2Array([
			Vector2(-180, 0),
			Vector2(-215, -42),
			Vector2(-230, -38),
			Vector2(-210, -8),
			Vector2(-220, 0), # Muesca central
			Vector2(-210, 8),
			Vector2(-230, 38),
			Vector2(-215, 42),
			Vector2(-180, 0)
		])
		draw_colored_polygon(tail_pts, dark_accent)

	# 7. Ojo y tubérculos cefálicos
	draw_circle(Vector2(85, -8), 3.0, Color.BLACK)
	draw_circle(Vector2(86, -9), 1.0, Color.WHITE)
	for tx in [125, 110, 95, 75]:
		draw_circle(Vector2(tx, -25 + (130 - tx) * 0.1), 2.0, Color(0.25, 0.30, 0.38, 1.0))

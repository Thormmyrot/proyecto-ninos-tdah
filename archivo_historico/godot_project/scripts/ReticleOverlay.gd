extends Node2D
class_name ReticleOverlay

var life: float = 0.45
var max_life: float = 0.45
var target_scale: float = 1.0
var badge_text: String = "¡FOTO CAPTURADA!"

var is_warning: bool = false

func setup(pos: Vector2, p_scale: float, text: String = "¡FOTO CAPTURADA!", p_warning: bool = false) -> void:
	position = pos
	target_scale = p_scale
	badge_text = text
	is_warning = p_warning
	life = max_life

func _process(delta: float) -> void:
	life -= delta
	if life <= 0:
		queue_free()
	queue_redraw()

func _draw() -> void:
	var progress = 1.0 - (life / max_life)
	var anim_scale = target_scale * (1.15 - progress * 0.15)
	var alpha = clamp(life / 0.15, 0.0, 1.0)
	var primary_color = Color(0.95, 0.22, 0.22, alpha) if is_warning else Color(0.96, 0.77, 0.19, alpha)
	var halo_color = Color(0.95, 0.22, 0.22, alpha * 0.35) if is_warning else Color(0.96, 0.77, 0.19, alpha * 0.35)

	var s = 70.0 * anim_scale
	var c_len = 24.0 * anim_scale
	var lw = 3.2

	# 1. Halo circular
	draw_arc(Vector2.ZERO, s * 0.95, 0, PI * 2, 48, halo_color, 2.0)

	# 2. Cuatro esquinas réflex [ ]
	# Superior Izquierda
	draw_line(Vector2(-s, -s + c_len), Vector2(-s, -s), primary_color, lw)
	draw_line(Vector2(-s, -s), Vector2(-s + c_len, -s), primary_color, lw)
	# Superior Derecha
	draw_line(Vector2(s - c_len, -s), Vector2(s, -s), primary_color, lw)
	draw_line(Vector2(s, -s), Vector2(s, -s + c_len), primary_color, lw)
	# Inferior Izquierda
	draw_line(Vector2(-s, s - c_len), Vector2(-s, s), primary_color, lw)
	draw_line(Vector2(-s, s), Vector2(-s + c_len, s), primary_color, lw)
	# Inferior Derecha
	draw_line(Vector2(s - c_len, s), Vector2(s, s), primary_color, lw)
	draw_line(Vector2(s, s), Vector2(s, s - c_len), primary_color, lw)

	# 3. Cruz central (o X de advertencia)
	var ch = 14.0 * anim_scale
	if is_warning:
		draw_line(Vector2(-ch, -ch), Vector2(ch, ch), primary_color, 2.8)
		draw_line(Vector2(-ch, ch), Vector2(ch, -ch), primary_color, 2.8)
	else:
		draw_line(Vector2(-ch, 0), Vector2(ch, 0), primary_color, 2.0)
		draw_line(Vector2(0, -ch), Vector2(0, ch), primary_color, 2.0)

	# 4. Cierre y apertura de Iris Mecánico de 6 aspas
	var iris_t = sin(clamp(progress * 2.5, 0.0, PI))
	var iris_r = s * 0.65 * (1.0 - iris_t * 0.75)
	for i in range(6):
		var ang = (PI / 3.0) * i + progress * 0.5
		var p1 = Vector2(cos(ang), sin(ang)) * iris_r
		var p2 = Vector2(cos(ang + 0.5), sin(ang + 0.5)) * (iris_r * 0.6)
		draw_line(p1, p2, Color(1.0, 1.0, 1.0, alpha * 0.7), 2.2)

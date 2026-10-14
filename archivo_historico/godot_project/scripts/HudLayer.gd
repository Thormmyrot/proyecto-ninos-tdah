extends CanvasLayer
class_name HudLayer

@onready var lbl_level: Label = $TopBar/Margin/HBox/LevelBadge
@onready var lbl_photos: Label = $TopBar/Margin/HBox/PhotoCounter
@onready var lbl_score: Label = $TopBar/Margin/HBox/ScoreBadge
@onready var lbl_timer: Label = $TopBar/Margin/HBox/TimerBadge
@onready var victory_panel: Panel = $VictoryPanel
@onready var lbl_victory_title: Label = $VictoryPanel/VBox/Title
@onready var lbl_victory_stats: Label = $VictoryPanel/VBox/Stats

var photos_taken: int = 0
var photos_goal: int = 6
var total_score: int = 0

func update_level_badge(text: String) -> void:
	if lbl_level:
		lbl_level.text = text

func update_photos(current: int, goal: int) -> void:
	photos_taken = current
	photos_goal = goal
	if lbl_photos:
		lbl_photos.text = "📸 %d / %d Fotos" % [photos_taken, photos_goal]

func update_score(score: int) -> void:
	total_score = score
	if lbl_score:
		lbl_score.text = "⭐ %d Puntos" % total_score

func update_timer_display(text: String) -> void:
	if lbl_timer:
		lbl_timer.text = text

func show_victory(hits: int, omissions: int, avg_tr: int) -> void:
	if victory_panel:
		victory_panel.visible = true
		lbl_victory_stats.text = "¡Misión Cumplida!\n\nFotos Logradas: %d\nOmisiones: %d\nTiempo de Reacción Medio: %d ms\nPuntuación Total: %d" % [hits, omissions, avg_tr, total_score]

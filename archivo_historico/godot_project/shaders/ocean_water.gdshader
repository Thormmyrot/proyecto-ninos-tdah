shader_type canvas_item;

// Parámetros del Shader de Océano 2D en GPU
uniform vec4 shallow_color : source_color = vec4(0.04, 0.58, 0.82, 0.75); // Turquesa superficial
uniform vec4 deep_color : source_color = vec4(0.02, 0.12, 0.28, 0.95);    // Azul marino abisal
uniform vec4 foam_color : source_color = vec4(0.95, 0.98, 1.0, 0.85);     // Espuma blanca crestada
uniform float wave_speed : hint_range(0.1, 5.0) = 1.2;
uniform float wave_frequency : hint_range(1.0, 30.0) = 14.0;
uniform float wave_amplitude : hint_range(0.001, 0.08) = 0.022;

void fragment() {
	vec2 uv = UV;
	float t = TIME * wave_speed;

	// Superposición armónica de 3 ondas para oleaje orgánico no repetitivo
	float wave1 = sin(uv.x * wave_frequency + t * 2.2) * wave_amplitude;
	float wave2 = cos(uv.x * (wave_frequency * 1.6) - t * 1.5) * (wave_amplitude * 0.5);
	float wave3 = sin(uv.x * (wave_frequency * 0.4) + t * 0.8) * (wave_amplitude * 0.8);
	float total_wave = wave1 + wave2 + wave3;

	// Distorsión vertical de la cresta
	float wave_surface = 0.08 + total_wave;

	// Gradiente vertical de profundidad (fótico -> afótico)
	float depth_factor = clamp((uv.y - wave_surface) / (1.0 - wave_surface), 0.0, 1.0);
	vec4 water = mix(shallow_color, deep_color, pow(depth_factor, 0.7));

	// Detección de cresta de espuma en el borde superior
	float foam_edge = smoothstep(wave_surface + 0.025, wave_surface, uv.y);
	vec4 final_color = mix(water, foam_color, foam_edge * 0.75);

	// Cáusticas solares dinámicas en la capa superficial
	float sun_glint = sin(uv.x * 45.0 + t * 3.0) * sin(uv.y * 30.0 - t * 2.0);
	if (depth_factor < 0.35 && sun_glint > 0.70) {
		final_color += vec4(0.18, 0.25, 0.30, 0.0) * (sun_glint - 0.70) * 3.0;
	}

	// Recorte transparente por encima de la cresta del agua
	if (uv.y < wave_surface) {
		final_color.a = 0.0;
	}

	COLOR = final_color;
}

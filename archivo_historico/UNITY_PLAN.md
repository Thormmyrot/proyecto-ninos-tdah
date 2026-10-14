# PLAN DINÁMICO UNITY - MIRADOR DE BALLENAS

## FASE 2 — GAMEPLAY
- **Escena:** WhaleLookoutScene en URP 2D.
- **Gameplay:** Observación continua. El jugador debe tocar las ballenas correctas (Targets) e ignorar los distractores y los estímulos No-Go.
- **Estímulos:**
  - **Targets:** Ballena Jorobada saltando.
  - **Distractores:** Pájaros, nubes, botes en el fondo.
  - **No-Go:** Ballenas de otro color o siluetas falsas que requieren control inhibitorio.
- **Dificultad:** 5 niveles configurables (ventana de exposición más corta, más distractores).
- **Spawn:** Gestor de oleadas que instancia estímulos en puntos predefinidos del mar.
- **Input:** Input System de Unity (Pantalla táctil, fallback a ratón).
- **UI / UX:** Interfaz infantil (botones grandes, sin texto clínico). HUD con estrellas.
- **Audio:** Sonidos de agua, campana de acierto (chime), sonido de error.
- **Animación:** Animator para salto de ballena. Sistema de partículas para salpicaduras.
- **Métricas:** Registro local de Tiempo de Reacción (TR), Aciertos, Omisiones, Comisiones, Falsos Positivos, Anticipaciones.
- **Persistencia:** Guardado en Application.persistentDataPath (JSON).
- **Resultados:** Pantalla final con estrellas (1 a 3) y retroalimentación positiva.
- **Android:** Resolución landscape, optimización de texturas (ASTC), sin permisos extra.
- **QA y Estética:** Revisión de texturas, shaders, safe-areas. Iluminación diurna atractiva.

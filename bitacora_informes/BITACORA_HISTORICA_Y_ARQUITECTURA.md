# BITÁCORA MAESTRA, MEMORIA TÉCNICA Y REGISTRO HISTÓRICO DE DESARROLLO
## Proyecto: Fortalecimiento Neurocognitivo a Través de la Gamificación en Niños de 7 a 10 Años con TDAH
### Entorno de Intervención: Escuela Jacobo Rousseau (Santa Elena, Ecuador)

---

## FICHA TÉCNICA DEL PROYECTO

| Campo | Detalle |
| :--- | :--- |
| **Programa Académico** | Doctorado en Pedagogía y Neurociencia Aplicada a la Educación |
| **Institución Patrocinadora** | Universidad Santo Tomás (Seccional Tunja) |
| **Investigadora Doctoral** | Diana Beatriz Gutiérrez Jácome |
| **Docente Tutora** | Dra. Rosalynn Campos |
| **Líder de Producto e Interacción** | Tommy |
| **Asistente de Ingeniería de Software** | Antigravity IDE (Google DeepMind - Advanced Agentic Coding) |
| **Población Objetivo** | Niños y niñas de 7 a 10 años con diagnóstico de TDAH |
| **Diseño Metodológico** | Enfoque mixto, cuasi-experimental con pretest & postest (Muestra: 10 estudiantes) |
| **Fecha de Registro y Línea Base** | Septiembre 2026 |
| **Versión de la Bitácora** | v1.0.0 (Consolidado Histórico y Arquitectónico) |

---

> [!IMPORTANT]
> **AVISO DE DECISIÓN ARQUITECTÓNICA SUPERSEDIDA (Checkpoint Estratégico - Septiembre 2026):**
> La decisión técnica documentada históricamente en este archivo sobre migrar la aplicación del estudiante hacia Godot 4 nativo ha sido **formalmente supersedida** por la decisión de arquitectura adoptada en `PROJECT_CONTEXT.md` y ratificada en `WORK_PLAN.md`:
> 1. **Línea de producción oficial:** Se promueve y consolida la base **web-first (`app_estudiante/`)** en HTML5 Canvas 2D + JavaScript modular + PWA, con empaquetado para tablets Android mediante **Capacitor 8**.
> 2. **Estado de `godot_project/`:** Pasa a ser un **experimento histórico congelado** de referencia técnica; no es la línea de desarrollo activa.
> 3. **Preservación inmutable:** Todo el texto original que sigue en esta memoria técnica se conserva íntegro sin alteraciones retrospectivas, como registro histórico del proceso de investigación, calibración psicométrica y diseño neurocognitivo.

---

## 1. PROPÓSITO DE ESTE DOCUMENTO Y DIRECTIVA PARA OTRAS IA

> **DIRECTIVA PARA INTELIGENCIAS ARTIFICIALES Y REVISORES EXTERNOS:**
> Este documento ha sido redactado como **memoria técnica inmutable y bitácora exhaustiva** de todo el proceso de ingeniería y diseño pedagógico ejecutado hasta la fecha. Si eres un agente de IA que analiza este proyecto, debes leer este documento en su totalidad para comprender:
> 1. Por qué se tomó cada decisión técnica y estética.
> 2. Por qué el prototipo en HTML5/Canvas **no fue tiempo perdido**, sino el laboratorio psicométrico donde se descubrió, validó y calibró la jugabilidad clínica y la matriz Go/No-Go.
> 3. Por qué la decisión final de migrar el videojuego a **Godot 4 (GDScript)** responde a la visión explícita del usuario de ejecutar una **aplicación nativa en tablets/celulares Android**, garantizando 60 FPS estables y precisión de milisegundos sin interferencias de navegador.
> 4. Cómo se coordinan el rol del estudiante (videojuego nativo) y el rol del docente (panel web con reportes diagnósticos en PDF).

---

## 2. FILOSOFÍA Y METODOLOGÍA DE TRABAJO

El desarrollo de este proyecto se ha regido bajo principios rigurosos de ingeniería de software y neuropsicología aplicada:

1. **Pair Programming Humano-IA de Alta Reactividad:**
   - Tommy (Líder de Producto) actúa como director creativo, pedagogo y evaluador de calidad en tiempo real.
   - Antigravity IDE (Agente de Desarrollo) analiza causas raíz, escribe código, refactoriza y valida en vivo.
2. **Validación Empírica Continua mediante Agentes de Navegador (`browser_subagent`):**
   - Cada cambio de código se prueba inmediatamente en un navegador Chromium automatizado.
   - Se capturan pantallazos de alta resolución, se graban videos de interacción WebP y se inspeccionan eventos del DOM y de la consola. No se entrega nada sin verificación visual demostrable.
3. **Diseño Visual Infantil para TDAH:**
   - **Colores Claros y Diurnos:** Eliminación absoluta de tonos oscuros, nocturnos o grises lúgubres que generan apatía, aburrimiento o desinterés en niños con TDAH.
   - **Temática de Expedición Marina:** Inspirada en la fauna icónica de Ecuador (Galápagos e Isla de la Plata: Ballena Jorobada, Piquero Patas Azules, Tortuga Carey, Iguana Marina, Cangrejo Zayapa y Delfín).
   - **Estimulación Equilibrada:** Elementos lúdicos coloridos pero sin sobrecargar la pantalla de luces estroboscópicas que dispersen la atención selectiva.
4. **Desacoplamiento Estricto: Jugador vs. Docente:**
   - **Interfaz del Niño:** 100% lúdica, gratificante y sin números abrumadores. Solo ve su puntaje, multiplicador de racha (x1, x2, x3), carrete de fotos instantáneas y estrellas.
   - **Interfaz del Docente:** En segundo plano se registran y calculan los tiempos de reacción psicomotores exactos en milisegundos, tasas de omisión (falta de atención) y tasas de comisión (impulsividad), inaccesibles y transparentes para el niño.

---

## 3. REGISTRO CRONOLÓGICO DE REQUERIMIENTOS, INSTRUCCIONES Y MEJORAS

A continuación se detalla la evolución cronológica del proyecto basada en las instrucciones textuales de Tommy y las soluciones de ingeniería implementadas:

### Hito 1: Análisis de Recursos Iniciales y Transcripción
- **Requerimiento:** Analizar el audio de la reunión de tesis doctoral, los textos del anteproyecto y los archivos HTML previos.
- **Acción:** Se procesó la transcripción de la reunión, estructurando los tres minijuegos planificados (Avistamiento de Ballenas tipo CPT, Búsqueda de Huellas/Laberinto tipo Memoria de Trabajo, y Carrera con Obstáculos tipo Stop-Signal).

### Hito 2: La Estructura de 5 Niveles y la Estética Clara
- **Instrucción de Tommy:**
  > *"Revisa todo lo relacionado con los recursos... dentro del minijuego de la ballena hiciste un solo nivel, cuando en la reunión se aclaró varias veces que ese minijuego tiene 5 niveles en los que se va subiendo la dificultad... además los datos como el tiempo de reacción es para análisis del docente no deben verlo los niños... y especialmente al principio el diseño gráfico es bastante oscuro, quiero colores claros siempre, recuerda que es un juego para niños."*
- **Solución Implementada:**
  - Se modeló la estructura formal de **5 Niveles de Dificultad Psicométrica CPT** (Nivel 1: Aguas Mansas hasta Nivel 5: Tormenta de Fauna).
  - Se rediseñó el entorno gráfico a un día radiante con cielo celeste, rayos de sol volumétricos, mar turquesa y el barco expedicionario en tonos cálidos.
  - Los tiempos de reacción en milisegundos fueron ocultados del HUD infantil y encapsulados en telemetría de backend para el docente.

### Hito 3: Benchmarking y Crítica de Videojuego Comercial
- **Instrucción de Tommy:**
  > *"Vuelve a hacer revisión y crítica a manera de equipo de desarrollo de videojuegos de alto nivel, haz comparativa con los mejores juegos populares y evoluciona el juego de su estado actual a uno mejor."*
- **Solución Implementada:**
  - Se introdujo un sistema de progresión de estrellas, medallas por nivel completado, un Diario de Campo de la Expedición con fotos coleccionables y retroalimentación sonora con efectos sintetizados por Web Audio API.

### Hito 4: Transformación Radical de la Mecánica de Captura Fotográfica
- **Instrucción de Tommy:**
  > *"Tu animación de ballena sigue siendo pésima, ni siquiera parece ballena sino un pez muy grande... además la dinámica actual hace que el niño deba presionar un botón de foto para que se tome la foto en una posición estática con encuadre en el centro... en su lugar quiero que quites ese botón y el encuadre; para tomar la foto el niño debe hacer click en la pantalla directamente sobre la ballena, en ese momento aparece brevemente el encuadre y el sonido de la foto."*
- **Solución Implementada:**
  - Se eliminó el botón estático de captura y el marco fijo del centro de la pantalla.
  - Se implementó la **mecánica de interacción directa (Touch / Click Go/No-Go)**: el niño pulsa sobre el cuerpo de la ballena en cualquier coordenada donde emerja.
  - Al acertar, aparece una retícula fotográfica dorada con esquinas estilizadas durante 350 ms, acompañada del sonido del obturador de cámara y un flash fotográfico que congela un polaroid en el carrete del HUD.

### Hito 5: Concurrencia de Fauna y Profundidad Tridimensional ($Z$)
- **Instrucción de Tommy:**
  > *"Actualmente pones un animal a la vez en pantalla... eso es incorrecto, deben llegar a aparecer varios a la vez. Además aparecen demasiadas ballenas seguidas, debes reducir su frecuencia y variar las posiciones y ángulos en los que salta o se asoma (no salta como delfín, a veces apenas se ve su cola o su lomo)... debes tener varias tramas de profundidad de manera que se vea que aparecen más lejos o más cerca."*
- **Solución Implementada:**
  - Se rediseñó el motor para admitir **concurrencia de múltiples actores**: hasta 8 animales simultáneos en los niveles avanzados.
  - Se redujo el ritmo de la ballena para simular un verdadero avistamiento oceánico y se diversificaron sus poses: asomo de lomo, coletazo (fluke dive), lomo con soplido de vapor y salto parcial (breach).
  - Se incorporó la coordenada de profundidad $Z$ (escala de 0.35x a 1.0x) con capas de velocidad de desplazamiento (*parallax*).

### Hito 6: Capas del Océano y Corrección de Oclusión del Barco
- **Instrucción de Tommy:**
  > *"La imagen de la ballena y de otros objetos siempre se ve por encima del barco y no debe ser así porque está detrás. Incluso las olas se ven por encima del barco... debe verse por detrás del barco en el agua misma... las olas eran 3 líneas blancas... quiero más rango de profundidad y que mientras el animal esté bajo el agua se vea una capa azul marino que simbolice profundidad y atenúe su imagen según baje."*
- **Solución Implementada:**
  - Se reestructuró el pipeline de renderizado en **capas estrictas**:
    1. Fondo lejano (Cielo, islas y sol).
    2. Océano profundo con gradiente y olas distantes.
    3. Fauna marina y distractores en el plano intermedio.
    4. Olas de proa y espuma marina.
    5. **Proa del Barco en primer plano absoluto**, actuando como oclusor natural de la vista del niño.
  - Se introdujo atenuación subacuática con gradientes marinos según el nivel de sumersión.

### Hito 7: Eliminación de Cajas Azules y Renderizado Unificado por Silueta
- **Instrucción de Tommy:**
  > *"La animación de profundidad del agua para la tortuga y para la iguana están incompletas, revisa la imagen que te envío al respecto (media_1789346412673.png), necesito que unifiques la animación respecto a la profundidad de agua que actualmente funciona para la ballena con la que intentaste aplicar a la tortuga e iguana... unifica esos dos estilos sosteniendo el de la ballena con los colores de la tortuga e iguana... al final todos los animales marinos comparten el mismo estilo sin cajas."*
- **Diagnóstico:** La tortuga y la iguana utilizaban un método erróneo (`applyUnderwaterSubsurfaceAttenuation`) que pintaba un rectángulo `ctx.fillRect` plano sobre el canvas del juego, cortando el arrecife y las olas del fondo con un bloque oscuro visible.
- **Solución Implementada:**
  - Se creó el pipeline universal `renderMarineAnimalUnified(actor, drawFn)`.
  - El animal se dibuja primero en un canvas auxiliar fuera de pantalla (`this.actorCanvas`).
  - Se aplica el gradiente de agua marina mediante composición **`source-atop`**, de modo que la atenuación azul marina se adhiere **estrictamente a los píxeles del cuerpo del animal**, sin pintar jamás rectángulos sobre el mar de fondo.
  - Se agregó atenuación aérea por distancia para animales en planos lejanos ($Z < 0.65$).
  - Las cajas azules desaparecieron por completo en el 100% de la fauna.

### Hito 8: Calibrador en Vivo para Nivel 1, Tooltips Clínicos `ℹ️` y Dificultad Extrema
- **Instrucción de Tommy:**
  > *"Estoy trabajando en el nivel 1 calibrando los valores y no veo que se apliquen los cambios, ni siquiera al darle a aplicar en vivo y guardar... además no me queda claro su consecuencia en el juego, le falta detalle como un icono de información al lado del título que explique con precisión su consecuencia al subir o bajar su valor... requiero mucha libertad para modificar eso, rangos más amplios para hacerlo mucho más difícil... además falta el modificable del tiempo que dura la aparición de la ballena y otros aspectos para aumentar dificultad."*
- **Diagnóstico de Inactividad:**
  1. El Nivel 1 tenía predeterminado `distractorTypes: []`, por lo que cambiar los deslizadores de distractores no producía criaturas.
  2. Los timers de aparición de la ballena y distractores no se reseteaban al aplicar en vivo, obligando a esperar el ciclo anterior.
  3. Las criaturas ya activas en pantalla no actualizaban su escala en tiempo real.
- **Solución Implementada:**
  - **Reinicio Inmediato:** Al hacer clic en `⚡ Aplicar en Vivo` o `💾 Guardar para este Nivel`, las criaturas en pantalla se redimensionan al instante y los timers de aparición se fuerzan a 0.25 s para respuesta instantánea.
  - **Inclusión Automática en Nivel 1:** Si se incrementa el número de distractores en Nivel 1, el motor activa automáticamente las especies seleccionadas.
  - **Tooltips Clínicos Interactivos (`ℹ️`):** Cada parámetro tiene un botón que despliega un popover estilizado con el concepto neuropsicológico evaluado, el impacto al subir (▲) e impacto al bajar (▼).
  - **Nuevos Parámetros de Extrema Dificultad:**
    1. *Duración de la Ballena (`whaleDuration`):* Rango de **1.0 s a 6.0 s** (permite micro-apariciones de 1 segundo para reflejos extremos).
    2. *Selector de Especies de Fauna Activas:* Chips interactivos para activar/desactivar individualmente Piqueros, Tortugas, Iguanas, Cangrejos y Delfines.
    3. *Multiplicador de Velocidad de Actores (`actorSpeed`):* De **0.5x a 3.0x** (velocidad relámpago).
    4. *Penalización por Error No-Go (`penaltyPoints`):* De **0 a 10 puntos**.
    5. *Meta de Fotos del Nivel (`targetGoal`):* De **3 a 25 fotos**.
    6. *Rangos Ultra-Amplios en Escalas e Intervalos:* Escala de 0.50x (objetivos diminutos) a 1.60x; frecuencias de 0.8 s a 10.0 s.

### Hito 9: Control Total de Cuenta Regresiva y Presión Temporal (Método 1)
- **Instrucción de Tommy:**
  > *"Terminemos con un par de mejoras con el método que estamos actualmente, luego intentamos el otro método, lo llamaremos el método 2, por ahora sigamos con el método 1, y respecto a eso, requiero que en la ventana de calibración pueda habilitar y deshabilitar la cuenta regresiva así como modificar el tiempo."*
- **Diagnóstico y Necesidad Clínica:**
  - En niños con TDAH, la presencia de un cronómetro de cuenta regresiva impone una demanda de **presión temporal extrínseca**. En niños con perfiles ansiosos o baja tolerancia a la frustración, este temporizador puede detonar impulsividad desregulada o bloqueo atencional, mientras que en otros sirve como catalizador de foco.
  - Se requería dar al evaluador/docente la libertad de conmutar entre un modo cronometrado (evaluación formal CPT estándar con tiempo límite) y un modo libre (`⏳ ∞ Libre`) sin límite de tiempo, ideal para sesiones de entrenamiento guiado, adaptación sensorial o niños con alta ansiedad temporal.
- **Solución Implementada:**
  - **Interruptor Maestro de Cuenta Regresiva (`input_countdownEnabled`):** Switch estilizado con badge de estado ('ACTIVA' / 'DESACTIVADA'). Al deshabilitarse, el HUD del juego conmuta inmediatamente a `⏳ ∞ Libre` con badge esmeralda tenue, desactivando el `setInterval` de fin de juego y permitiendo jugar al ritmo del niño hasta completar la meta de fotos o pausar voluntariamente.
  - **Control Deslizante de Tiempo Flexible (`input_countdownTime`):** Rango de **15 segundos a 600 segundos (10 minutos)** con saltos de 5 s, display formateado en minutos y segundos (ej. `01:30`).
  - **Botonera de Presets Rápidos:** Acceso directo con un solo clic a duraciones estándar de evaluación: `30s`, `1 min`, `1:30`, `2 min`, `3 min`, `5 min`.
  - **Sincronización en Vivo y Persistencia:** Al presionar `⚡ Aplicar en Vivo` o `💾 Guardar para este Nivel`, la sesión en curso actualiza el HUD y el temporizador en tiempo real sin recargar la página, guardándose en `localStorage` de manera individual por nivel.
  - **Tooltips Clínicos (`ℹ️`):** Explicación del impacto pedagógico de la presión temporal sobre la función ejecutiva y la toma de decisiones bajo estrés.

### Hito 10: Recorrido Completo de Fauna Marina y Desvanecimiento Orgánico en Profundidad (Cero Desapariciones Repentinas)
- **Instrucción de Tommy:**
  > *"Hay animales que aparecen nadando y de pronto desaparecen sin sentido, ahora lo vi con las tortugas e iguanas, aparecen nadando desde un lado hacia el otro pero desaparecen a la mitad de la pantalla, requiero que no desaparezcan sino que acaben su recorrido apareciendo desde un lado y desapareciendo al acabar su recorrido por completo del otro lado. En general ningún animal debe desaparecer repentinamente, debe o salir de pantalla (como aves, tortugas e iguanas que atraviesan) o desvanecerse en la profundidad (como ballena y delfines que asoman y regresan al agua)."*
- **Diagnóstico de Causa Raíz:**
  1. *Tortugas e Iguanas:* Poseían temporizadores fijos arbitrarios de ciclo de vida (`duration = 8.5s` y `9.0s`) con una condición temprana `d.progress >= 1.0`. A una velocidad biológica de nado de 40-50 px/s en pantallas de 1200-1920 px, el tiempo expiraba tras recorrer menos de 400 px, causando que el motor las eliminara abruptamente justo en medio del océano.
  2. *Ballenas y Delfines:* Al alcanzar `progress = 1.0`, se eliminaban de golpe (`splice`) exactamente cuando el centro de su cuerpo tocaba la línea de agua (`waterY`), perdiendo la cola y cortando la inmersión.
  3. *Fauna en Rocas (Cangrejos e Iguanas soleándose):* Al agotar su tiempo de vida (`life <= 0`), desaparecían sin transición visual.
- **Solución e Ingeniería Implementada:**
  - **Animales de Travesía Continua (Tortugas, Iguanas Nadadoras, Piqueros y Gaviotas):**
    - Se eliminó completamente la condición de expiración por temporizador/progreso.
    - Se calibró la aparición completamente fuera de la vista (`startX = -140px` o `width + 140px`).
    - Las oscilaciones de nado (`tailPhase` y `flipperPhase`) se desacoplaron a un tiempo continuo (`swimTime`), garantizando nado constante.
    - La criatura **únicamente** se retira cuando sus coordenadas cruzan y rebasan el extremo opuesto (`x > width + 150px` o `x < -150px`).
  - **Animales de Salto e Inmersión (Ballenas Jorobadas y Delfines):**
    - Se extendió el ciclo de vida con una **Fase de Inmersión Subacuática Profunda** (`progress` de `1.0` a `1.35` en ballenas y `1.45` en delfines).
    - Al tocar el agua (`p = 1.0`), generan la salpicadura de reingreso; a partir de allí, continúan su trayectoria parabólica descendiendo decenas de píxeles por debajo de la superficie marina (`y > waterY`).
    - El shader de agua unificado (`renderMarineAnimalUnified`) las sumerge en el degradado azul cobalto y abisal del mar, mientras su opacidad (`alpha`) desciende suavemente a cero antes de ser retiradas.
  - **Fauna de Salientes Rocosos (Cangrejos e Iguanas soleándose):**
    - En su último segundo de permanencia (`life < 1.0`), inician una animación de repliegue hacia las grietas volcánicas (`y += effectiveDt * 6`) atenuando su transparencia (`alpha = life / 1.0`), logrando una salida 100% natural.

### Hito 11: Inicio Autónomo del Método 2 (Godot Engine 4.7.2 Nativo) y Vertical Slice del Nivel 1
- **Instrucción de Tommy:**
  > *"A partir de ahora empezaremos a trabajar con el método 2, dijiste que podías hacerlo todo por tu cuenta, analízalo de nuevo, si requieres que yo instale el programa o le dé permisos antes de empezar este es el momento de decirlo, luego tendrás que trabajar solo... Perfecto, procede."*
- **Autonomía Total Verificada:**
  - Se confirmó que Godot 4 no requiere instalador, ni privilegios de administrador (UAC), ni inicios de sesión en cuentas.
  - Se descargó y extrajo de forma 100% autónoma el binario oficial de **Godot v4.7.2-stable (64-bit portable)** en `tools/godot/`.
- **Arquitectura de la App Nativa (`godot_project/`):**
  - **Configuración (`project.godot`):** Resolución nativa de 1920x1080 apaisada (*landscape*), escalado adaptable para tablets (`canvas_items` con `expand`), emulación táctil por mouse y renderizado móvil acelerado por GPU (`gl_compatibility`).
  - **Shader de Océano en GPU (`ocean_water.gdshader`):** Oleaje volumétrico 2D con superposición senoidal armónica, gradiente de profundidad fotopelágica a abisal, espuma dinámica en crestas y cáusticas solares.
  - **Actor Ballena Jorobada (`WhaleActor.gd` y `.tscn`):** Área táctil con soporte para los 4 comportamientos biológicos (`spout_logging`, `fluke_dive`, `pectoral_slap`, `breach`) y ciclo completo de inmersión profunda sin cortes abruptos.
  - **Fauna Distractora No-Go (`DistractorActor.gd` y `.tscn`):** Modelado anatómico y cinemático de 4 especies clave: tortuga carey e iguana marina (travesía continua de extremo a extremo sin desaparición prematura), piquero de patas azules (vuelo continuo por el cielo) y delfín manchado (salto en arco e inmersión subacuática con desvanecimiento alfa a 0). Toques en distractores activan penalización por comisión, sonido de aviso suave y retícula roja de alerta.
  - **Retícula Réflex Dual (`ReticleOverlay.gd` y `.tscn`):** Animación de iris mecánico de 6 aspas con encuadre fotográfico instantáneo (dorada para aciertos Go y roja de alerta para comisiones No-Go).
  - **HUD Infantil (`HudLayer.gd` y `.tscn`):** Marcador de fotos capturadas (`📸 0 / 6`), estrellas acumuladas y panel de victoria.
  - **Bucle Principal (`MainGame.gd` y `.tscn`):** Orquestación de matriz de 5 niveles CPT, registro de tiempos de reacción (TR) en milisegundos, omisiones, comisiones y aciertos.
- **Validación Automatizada:**
  - Ejecución headless del script `TestGameSimulation.gd`: 0 errores, 0 advertencias, confirmando captura de ballena a los 639 ms y penalización de comisión No-Go (-2 pts).
  - Lanzador de un solo clic creado para Windows: `ejecutar_juego_godot.bat`.

---

## 4. LA GRAN DECISIÓN ESTRATÉGICA: EL SALTO A LA APP NATIVA EN GODOT 4

### El Diálogo Decisivo
Ante el análisis de las ideas externas y tras evaluar si convenía cambiar de método para obtener **mejores resultados**, Tommy expresó con contundencia:
> **"A los niños me imagino jugando en una app, no en el navegador."**

### Diagnóstico del "Techo de Cristal" de Canvas 2D
Dibujar la fauna marina mediante fórmulas matemáticas en JavaScript (`ctx.bezierCurveTo()`) permitió descubrir la dinámica de juego rápidamente, pero presenta un límite insalvable para un producto de alta gama:
- Los animales se sienten como ilustraciones estáticas movidas en bloque; no poseen animación orgánica de aletas, esqueleto ni piel.
- El océano requiere trucos de composición en vez de shaders de GPU que refracten la luz y generen espuma dinámica.
- En tablets Android económicas, los recolectores de basura del navegador pueden generar caídas de frames que afecten la medición en milisegundos.

### La Decisión: Godot Engine 4.x (GDScript) [ANTECEDENTE HISTÓRICO - SUPERSEDIDO]

> [!NOTE]
> *Nota de actualización (Septiembre 2026): La subsección siguiente documenta la decisión previa de migración a Godot 4. Dicha decisión ha sido formalmente supersedida: la línea productiva oficial se mantiene en `app_estudiante/` (web-first, Canvas 2D, PWA y Capacitor 8 Android), quedando `godot_project/` como experimento histórico congelado. Véanse `PROJECT_CONTEXT.md` y `WORK_PLAN.md`.*

Se adopta formalmente **Godot Engine 4** como el motor de producción para la **App Nativa Móvil del Estudiante**:
1. **Animación Profesional con Nodos Nativos:** Uso de `AnimationPlayer`, `Skeleton2D` y mallas deformables para que la ballena y los animales naden y se sumerjan con fluidez orgánica.
2. **Shaders 2D para el Océano:** Refracción de agua marina, cáusticas solares y espuma contra el casco procesados directamente en la GPU (OpenGL ES 3.0 / Vulkan).
3. **Control Determinista a 60 FPS:** Bucle de física desacoplado del sistema operativo, garantizando respuesta táctil instantánea y tiempos de reacción neuropsicológicos exactos.
4. **Binario Nativo Ligero (.APK):** Compilación directa sin el sobrecoste de WebViews de 70 MB.

> **EL VALOR DEL TRABAJO PREVIO:**
> El prototipo web actual **no se descarta**: constituye el **GDD vivo (Game Design Document)** del proyecto. Toda la calibración matemática, la matriz de dificultad, las duraciones de estímulos y el diseño de interacción ya están resueltos y se trasladan a GDScript de forma directa y sin incertidumbre de diseño.

---

## 5. ESPECIFICACIÓN Y MATRIZ PSICOMÉTRICA DE LOS 5 NIVELES (GDD CLÍNICO)

A continuación se documenta la matriz de calibración para el paradigma Continuous Performance Test (CPT tipo Conners):

| Parámetro | Nivel 1 (Aguas Mansas) | Nivel 2 (Corrientes Vivas) | Nivel 3 (Oleaje Desafiante) | Nivel 4 (Marea Profunda) | Nivel 5 (Tormenta de Fauna) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Estímulo Target (Go)** | Ballena Jorobada | Ballena Jorobada | Ballena Jorobada | Ballena Jorobada | Ballena Jorobada |
| **Duración Exposición Ballena** | 3.5 s (Calibrable 1.0–6.0s) | 3.2 s | 2.8 s | 2.4 s | 2.0 s (Calibrable 1.0–6.0s) |
| **Intervalo de Ballena** | 4.5 s – 7.5 s | 3.8 s – 6.5 s | 3.2 s – 5.5 s | 2.8 s – 4.8 s | 2.2 s – 4.0 s |
| **Escala de la Ballena** | 1.15x (Objetivo grande) | 1.05x | 0.95x | 0.85x | 0.75x (Objetivo pequeño) |
| **Distractores Activos (No-Go)** | Opcionales (0 a 2) | Piquero | Piquero, Tortuga | Piquero, Tortuga, Iguana | Toda la fauna (Piquero, Tortuga, Iguana, Cangrejo, Delfín) |
| **Máx. Distractores Simultáneos** | 0 (Por defecto, expandible a 8) | 2 | 3 | 4 | 5 a 8 simultáneos |
| **Velocidad de Actores (`actorSpeed`)** | 1.0x | 1.1x | 1.25x | 1.45x | 1.75x (Hasta 3.0x en extrema) |
| **Penalización por Comisión** | 2 pts | 2 pts | 3 pts | 4 pts | 5 pts (Hasta 10 pts) |
| **Meta de Fotos del Nivel** | 6 fotos | 8 fotos | 10 fotos | 12 fotos | 15 fotos (Hasta 25 fotos) |
| **Función Neurocognitiva Foco** | Atención Sostenida básica | Atención Focalizada | Control Inhibitorio inicial | Resistencia a la Distracción | Inhibición Rápida y Flexibilidad Cognitiva |

---

## 6. HERRAMIENTAS Y TECNOLOGÍAS DEL ECOSISTEMA

| Categoría | Herramienta | Función en el Proyecto |
| :--- | :--- | :--- |
| **Asistente de Ingeniería** | Google Antigravity IDE | Agente de codificación avanzada, análisis de causas raíz y automatización. |
| **Motor de Juego Móvil (Fase Producción)** | Godot Engine 4.x (GDScript) | Motor 2D nativo, renderizado por hardware, animaciones esqueléticas y exportación APK. |
| **Control de Versiones** | Git (`C:\Program Files\Git\cmd\git.exe`) | Gestión de ramas, etiquetado de hitos y respaldo histórico inmutable. |
| **Prototipado y Ecosistema Docente** | HTML5, CSS3, JavaScript ES6+ | Dashboard del docente, cálculo de métricas en segundo plano y visualización web. |
| **Generación de Reportes Diagnósticos** | Python (ReportLab & PyMuPDF / `fitz`) | Compilación de informes clínicos en PDF de alta fidelidad para el docente e investigadores. |
| **Validación de Experiencia de Usuario** | Chromium Headless / Subagente Navegador | Pruebas funcionales visuales automatizadas con capturas y grabaciones WebP. |

---

## 7. HOJA DE RUTA: PLAN DE ACCIÓN PARA LA MIGRACIÓN A GODOT 4 [HISTÓRICO CONGELADO]

> [!NOTE]
> *Nota de actualización (Septiembre 2026): La siguiente hoja de ruta de migración a Godot 4 se preserva exclusivamente como antecedente histórico cerrado. La planificación técnica activa del proyecto se rige por `WORK_PLAN.md` y `PROJECT_CONTEXT.md` bajo la arquitectura web-first PWA + Capacitor 8.*

1. **Congelamiento en Git:** Etiquetar el estado actual del directorio como `v0.9.0-prototype-web-cpt-complete`.
2. **Descarga y Preparación de Godot 4.x:**
   - Descargar el ejecutable estándar de 64 bits de Godot 4 (archivo portátil de ~100 MB).
   - Crear el directorio `godot_project/` dentro del workspace.
3. **Estructura Inicial del Proyecto:**
   - Crear `project.godot` con resolución base de 1920x1080 apaisada (*landscape*) y escalado adaptativo para tablets (`canvas_items`).
   - Crear la escena principal `MainGame.tscn` que replique el barco, el agua con shader 2D y la retícula táctil.
4. **Migración del Algoritmo CPT:**
   - Traducir la lógica de generación de estímulos de `whale_canvas_engine.js` a un script modular `CPTGameEngine.gd`.
5. **Generación del APK de Prueba:**
   - Compilar el primer paquete Android para verificar instalación directa en la tablet de pruebas.

---

*Documento consolidado en el espacio de trabajo: `bitacora_informes/BITACORA_HISTORICA_Y_ARQUITECTURA.md`.*
*Para generar o actualizar el PDF oficial correspondiente, ejecute el script: `py bitacora_informes/generar_pdf_bitacora.py`.*

# Inventario Verificable de Evidencias Técnicas — Neuroaventura

**Fecha del Inventario:** 17 de Septiembre de 2026
**Commits Base de Origen:**
- `1428971 feat(pwa): consolidar vertical slice profesional` (17-09-2026 13:34:40 -0500)
- `1198706 docs(plan): establecer checkpoint estratégico` (17-09-2026 18:06:19 -0500)
**Propósito:** Registrar formalmente el estado, procedencia, métricas, alcance real y limitaciones intrínsecas de todos los artefactos de prueba (capturas visuales y métricas JSON) recopilados en el repositorio hasta la fecha, conforme a la tarea **B-002** de [`WORK_PLAN.md`](file:///C:/Users/Tommy/Desktop/folders%20antigravity/proyecto%20ni%C3%B1os%20TDAH/WORK_PLAN.md).

---

## 1. Entorno de Ejecución y Generación

Toda la evidencia automatizada registrada en este inventario fue producida bajo el siguiente entorno host:

| Parámetro | Detalle Técnico |
| :--- | :--- |
| **Sistema Operativo** | Windows 11 x64 (Build 10.0.26100) |
| **Entorno de Ejecución** | Node.js v22.17.1 / npm 10.9.2 |
| **Navegador E2E** | Google Chrome Desktop v134.0.6998.88 (`C:\Program Files\Google\Chrome\Application\chrome.exe`) |
| **Driver de Automatización** | `puppeteer-core` v24.4.0 en modo headless |
| **Servidor Local de Pruebas** | Servidor estático Node.js built-in (`scripts/dev_server.js`) escuchando en `http://127.0.0.1:8089` |
| **Entorno de Red** | Pruebas ejecutadas contra servidor local en bucle cerrado (0 dependencias de red o CDNs externas) |

---

## 2. Inventario Detallado de Archivos de Evidencia

### 2.1 Artefactos de la Vertical Slice (`artifacts/vertical-slice/`)

Generados por la suite E2E [`tests/e2e/smoke_e2e.js`](file:///C:/Users/Tommy/Desktop/folders%20antigravity/proyecto%20ni%C3%B1os%20TDAH/tests/e2e/smoke_e2e.js) ejecutada fuera del sandbox restrictivo de subprocesos:

| Archivo | Peso (Bytes) | Resolución CSS y DPR | Prueba / Origen | Qué Demuestra (Alcance Positivo) | Qué NO Demuestra (Limitaciones y Brechas) |
| :--- | :---: | :---: | :--- | :--- | :--- |
| [`01_splash_1280x800.png`](file:///C:/Users/Tommy/Desktop/folders%20antigravity/proyecto%20ni%C3%B1os%20TDAH/artifacts/vertical-slice/01_splash_1280x800.png) | 220.275 | 1280×800 (16:10)<br>DPR 1.0 | `smoke_e2e.js`<br>(Carga inicial) | Carga correcta del DOM inicial, estilos CSS, tipografía legible, logos institucionales (USTA y Escuela Jacobo Rousseau) y botón de inicio. | No demuestra rendimiento táctil en pantalla táctil real ni comportamiento con cutouts o barras de sistema de Android. |
| [`02_login_1280x800.png`](file:///C:/Users/Tommy/Desktop/folders%20antigravity/proyecto%20ni%C3%B1os%20TDAH/artifacts/vertical-slice/02_login_1280x800.png) | 126.489 | 1280×800 (16:10)<br>DPR 1.0 | `smoke_e2e.js`<br>(Pantalla Login) | Renderizado de la cuadrícula de carnés anónimos (`avatarGridContainer`), avatares de animales y ausencia total de PII o contraseñas. | No demuestra scroll en pantallas pequeñas ni selección mediante eventos touch multitáctiles simultáneos. |
| [`03_narrative_1280x800.png`](file:///C:/Users/Tommy/Desktop/folders%20antigravity/proyecto%20ni%C3%B1os%20TDAH/artifacts/vertical-slice/03_narrative_1280x800.png) | 870.284 | 1280×800 (16:10)<br>DPR 1.0 | `smoke_e2e.js`<br>(Onboarding) | Despliegue del diálogo narrativo del Capitán Pelícano con alias dinámico del niño seleccionado y botones accesibles. | No demuestra reproducción acústica exitosa del audio TTS en altavoces de tablets físicas ni sincronía labial/animación. |
| [`04_map_1280x800.png`](file:///C:/Users/Tommy/Desktop/folders%20antigravity/proyecto%20ni%C3%B1os%20TDAH/artifacts/vertical-slice/04_map_1280x800.png) | 1.452.919 | 1280×800 (16:10)<br>DPR 1.0 | `smoke_e2e.js`<br>(Mapa Isla) | Renderizado del mapa de la Isla de la Plata con circuito secuencial obligatorio: Estación 1 (Ballenas) activa; Estaciones 2 a 4 con candado. | No prueba animaciones fluidas de olas/gaviotas en segundo plano bajo estrés de CPU en hardware móvil. |
| [`05_whale_game_1280x800.png`](file:///C:/Users/Tommy/Desktop/folders%20antigravity/proyecto%20ni%C3%B1os%20TDAH/artifacts/vertical-slice/05_whale_game_1280x800.png) | 426.842 | 1280×800 (16:10)<br>DPR 1.0 | `smoke_e2e.js`<br>(Minijuego 1, A-112B) | Inicialización del canvas de ballenas, rendering de fondo marino, HUD superior reorganizado en clusters y consigna completa visible. | No demuestra hit-testing táctil directo (coordenadas x,y sobre el cuerpo de la ballena); no prueba comisiones ni omisiones. |
| [`06_result_1280x800.png`](file:///C:/Users/Tommy/Desktop/folders%20antigravity/proyecto%20ni%C3%B1os%20TDAH/artifacts/vertical-slice/06_result_1280x800.png) | 297.797 | 1280×800 (16:10)<br>DPR 1.0 | `smoke_e2e.js`<br>(Modal Victoria) | Apertura del modal `#modalLevelComplete` de celebración infantil con estrellas ganadas y botón de retorno al mapa. | No demuestra una sesión de juego completa con la meta configurada de 5 fotos para el Nivel 1 (según `WHALE_LEVELS`; niveles posteriores 2 a 5 tienen metas distintas de 6, 7, 8 y 10 fotos respectivamente); se forzó reduciendo `targetGoal` a 1 vía script. |
| [`07_return_to_map_1280x800.png`](file:///C:/Users/Tommy/Desktop/folders%20antigravity/proyecto%20ni%C3%B1os%20TDAH/artifacts/vertical-slice/07_return_to_map_1280x800.png) | 1.452.919 | 1280×800 (16:10)<br>DPR 1.0 | `smoke_e2e.js`<br>(Retorno) | Retorno visual y transición de navegación observados correctamente hacia la pantalla de mapa. | No demuestra la persistencia de métricas en IndexedDB físico entre recargas del dispositivo; la estabilidad de memoria, ausencia de fugas (memory leaks) y ciclo de vida (lifecycle) quedan pendientes de pruebas específicas prolongadas. |
| [`08_compact_1024x768.png`](file:///C:/Users/Tommy/Desktop/folders%20antigravity/proyecto%20ni%C3%B1os%20TDAH/artifacts/vertical-slice/08_compact_1024x768.png) | 1.248.094 | 1024×768 (4:3)<br>DPR 1.0 | `smoke_e2e.js`<br>(Breakpoint 4:3) | Adaptación responsive de la interfaz a relación de aspecto 4:3 sin desbordamiento evidente del HUD ni rotura de navegación. | No demuestra resoluciones de alta densidad (DPR 2.0 / 3.0) ni verifica que los hitboxes del canvas escalen proporcionalmente. |
| [`09_portrait_barrier_768x1024.png`](file:///C:/Users/Tommy/Desktop/folders%20antigravity/proyecto%20ni%C3%B1os%20TDAH/artifacts/vertical-slice/09_portrait_barrier_768x1024.png) | 288.427 | 768×1024 (Portrait)<br>DPR 1.0 | `smoke_e2e.js`<br>(Barrera giro) | Activación de la barrera de orientación (`#portrait-barrier`) en vertical y ocultamiento del shell interactivo (`display: none`). | No demuestra la reactivación tras múltiples rotaciones consecutivas aceleradas ni en pantallas plegables. |
| [`performance_desktop.json`](file:///C:/Users/Tommy/Desktop/folders%20antigravity/proyecto%20ni%C3%B1os%20TDAH/artifacts/vertical-slice/performance_desktop.json) | 187 | N/A (JSON) | `smoke_e2e.js`<br>(Muestreo rAF) | Muestreo de 120 frames durante ejecución en Chrome: frametime medio 16.67 ms, p95 16.8 ms, max 16.8 ms (~60 FPS). | **NO sustituye mediciones en tablets físicas Android ni emuladores**. Es una prueba de escritorio en máquina de desarrollo con GPU dedicada. |

---

### 2.2 Artefactos de Auditoría Comparativa Histórica (`artifacts/audit/`)

Generados durante la fase previa de evaluación técnica y diagnóstico entre la implementación web y Godot 4:

| Archivo | Peso (Bytes) | Origen | Qué Demuestra | Qué NO Demuestra |
| :--- | :---: | :--- | :--- | :--- |
| [`godot-current.png`](file:///C:/Users/Tommy/Desktop/folders%20antigravity/proyecto%20ni%C3%B1os%20TDAH/artifacts/audit/godot-current.png) | 72.724 | Captura manual de Godot 4 (`MainGame.tscn`) | Estado visual del prototipo Godot 4: geometría simple de 11 vértices dibujada por CPU (`_draw()`), ausencia de sombreados y look plano/sombrío. | No demuestra la incapacidad teórica del motor Godot para lograr calidad gráfica, sino el estado preliminar incompleto de esa rama congelada. |
| [`web-1024x768.png`](file:///C:/Users/Tommy/Desktop/folders%20antigravity/proyecto%20ni%C3%B1os%20TDAH/artifacts/audit/web-1024x768.png) | 254.551 | Captura previa del prototipo web (1024×768) | Comportamiento del prototipo web antes de la consolidación de la vertical slice y antes de la introducción de los nuevos sprites. | No incluye los ajustes de la suite actual de telemetría, PWA ni los nuevos sprites anatómicos. |
| [`web-1280x800.png`](file:///C:/Users/Tommy/Desktop/folders%20antigravity/proyecto%20ni%C3%B1os%20TDAH/artifacts/audit/web-1280x800.png) | 294.966 | Captura previa del prototipo web (1280×800) | Aspecto visual previo del canvas de ballenas en relación 16:10. | No documenta el flujo de onboarding, mapa ni persistencia anónima añadidos posteriormente. |

---

## 3. Pruebas Automatizadas que Respaldan la Evidencia

La suite automatizada que valida el estado del proyecto se compone de dos niveles:

1. **Pruebas Unitarias TAP (`node tests/run_all.js`):**
   - **`tests/telemetry_engine.test.js` (7 pruebas):** Valida constantes de esquema (v1.0.0), umbral de anticipación (< 150 ms), anonimización estricta sin PII, cálculo de TR real sin truncamiento artificial, clasificación de comisiones No-Go, omisiones Go y toques en agua vacía, y agregación estadística (media e IIV / desviación estándar).
   - **`tests/storage_repository.test.js` (4 pruebas):** Valida persistencia con fallback en `localStorage`, deduplicación por `eventId`, manejo de excepciones por cuota excedida sin pérdida silenciosa de datos y consulta por sesión.
   - **`tests/session_state.test.js` (5 pruebas):** Valida inicialización con perfiles anónimos, regla estricta de circuito secuencial cerrado (1 ➔ 2 ➔ 3 ➔ 4), progresión de niveles del minijuego 1, renovación de sesión por cambio de perfil y aislamiento estricto de progreso/métricas entre perfiles (`neuroaventura_session_state_${studentId}`).
   - **Resultado actual:** **32/32 pruebas aprobadas (100% éxito)** en ~30–55 ms, incluyendo contratos modulares, HUD infantil A-112, cleanup de timer, precache del Service Worker, separación PWA/Capacitor, protección del portal supervisor y contratos Android.

2. **Compilación Estática Reproducible (`node scripts/build_static.js`):**
   - Valida la existencia de 19 archivos esenciales.
   - Audita la ausencia estricta de dependencias y URLs externas (Cero CDNs runtime, validación offline).
   - Genera distribución reproducible en `dist/` (24 archivos, 1.40 MB total) tras A-119B/A-201.

3. **Smoke Test de Integración E2E (`node tests/e2e/smoke_e2e.js`):**
   - Automatiza el flujo completo en Chrome headless: Splash ➔ Login ➔ Onboarding ➔ Mapa ➔ Juego ➔ Resultado ➔ Retorno ➔ Breakpoint 1024×768 ➔ Barrera Portrait 768×1024 ➔ Recarga offline con Service Worker.
   - Mide 120 frames continuos para frametime y FPS.
   - Exporta las 9 capturas y el reporte JSON mediante staging seguro (`.run-${process.pid}`).

---

## 4. Limitaciones Explícitas y Brechas de Validación (Lo que NO demuestra)

Conforme a la auditoría técnica y los criterios de aceptación de [`WORK_PLAN.md`](file:///C:/Users/Tommy/Desktop/folders%20antigravity/proyecto%20ni%C3%B1os%20TDAH/WORK_PLAN.md), se declaran explícitamente las siguientes limitaciones de la evidencia actual:

> [!WARNING]
> ### 1. Reducción Artificial de la Meta del Nivel y Entrada por Teclado en el E2E
> En [`tests/e2e/smoke_e2e.js`](file:///C:/Users/Tommy/Desktop/folders%20antigravity/proyecto%20ni%C3%B1os%20TDAH/tests/e2e/smoke_e2e.js#L199-L208), la prueba modifica directamente el estado interno en runtime:
> ```javascript
> await page.evaluate(() => { whaleGame.levelConfig.targetGoal = 1; });
> ```
> Esto reduce la meta configurada de 5 aciertos para el Nivel 1 (según `WHALE_LEVELS`; los niveles posteriores 2 a 5 tienen metas distintas de 6, 7, 8 y 10 fotos respectivamente) a 1 solo acierto. Además, la captura de la foto no se realiza mediante un evento de toque táctil o clic de ratón sobre las coordenadas reales del canvas donde nada la ballena, sino pulsando repetidamente la barra espaciadora (`page.keyboard.press('Space')`) hasta forzar la apertura del modal.
> **Impacto:** La prueba E2E actual es un **smoke test de flujo de navegación**, pero **no valida el hit-testing espacial del canvas**, la detección de toques en agua vacía, ni la interacción infantil representativa.

> [!WARNING]
> ### 2. Cobertura Restringida de Resoluciones, Densidades y Safe Areas
> Las capturas visuales actuales solo cubren tres dimensiones a factor de escala estándar:
> - `1280×800` (16:10, DPR 1.0)
> - `1024×768` (4:3, DPR 1.0)
> - `768×1024` (Portrait, DPR 1.0)
> **Impacto:** Quedan pendientes y no demostradas las resoluciones de la matriz profesional **VS-03**:
> - Dispositivos de alta resolución/densidad: `1920×1200` y `2560×1600` (DPR 1.5 y 2.0).
> - Dispositivos con relaciones de aspecto extremas: `2460×1080` (20.5:9, como el TECNO Spark 20 Pro KJ6) y `1366×768` / `1600×900` (16:9).
> - Simulación de `safe-area-insets` (cutouts de cámara y barras de navegación del sistema Android) para verificar que ningún control del HUD quede tapado.

> [!WARNING]
> ### 3. Métricas de Rendimiento Exclusivamente de Escritorio
> El archivo [`performance_desktop.json`](file:///C:/Users/Tommy/Desktop/folders%20antigravity/proyecto%20ni%C3%B1os%20TDAH/artifacts/vertical-slice/performance_desktop.json) registra 60 FPS estimados, 16.67 ms de frametime medio, p95 de 16.8 ms y max de 16.8 ms sobre 120 frames.
> **Impacto:** Esta medición se tomó en Google Chrome para Windows en una CPU de escritorio moderna. **No demuestra en absoluto el rendimiento real en hardware móvil**: no refleja el comportamiento de una WebView Android bajo procesadores ARM económicos, limitaciones térmicas, ni caídas de frames provocadas por pausas de recolección de basura (*Garbage Collection*) de V8 en tablets escolares.

> [!WARNING]
> ### 4. Ausencia Total de Proyecto Android, Capacitor y Hardware Físico
> A la fecha de este inventario:
> - No existe el directorio `android/` en el repositorio ni se ha integrado la librería `@capacitor/core` o `@capacitor/android`.
> - No se ha generado ningún APK debug ni probado en emuladores de Android (API 31, API 33, API 36).
> - No se han realizado mediciones de latencia física end-to-end con cámara de alta velocidad (`D-LATENCY`) ni sesiones de usabilidad con la tablet física escolar (`D-TABLET`, `D-PILOT`).

> [!WARNING]
> ### 5. Brechas en la Validación del Paradigma CPT en el E2E
> El smoke test actual no genera ni evalúa eventos de:
> - Toques en fauna distractora No-Go (comisiones / impulsividad).
> - Dejar pasar una ballena sin tocarla hasta que se sumerja (omisiones / inatención).
> - Ciclo de vida: pausar la app, enviar al background (`visibilitychange`) y comprobar que los sintetizadores de audio Web Audio API no sigan sonando ni queden huérfanos.

---

## 5. Próximos Pasos para Cerrar las Brechas de Evidencia

Para promover esta evidencia al estándar profesional requerido por el Quality Gate **`C-VS`** de Sol, se debe ejecutar la siguiente secuencia del backlog priorizado:

1. **A-113 & A-114:** Ampliar el runner E2E para iterar sobre la matriz completa de resoluciones (1024×768 a 2560×1600 y 2460×1080), con densidades DPR 1.0, 1.5 y 2.0 e insets simulados.
2. **A-115:** Sustituir la pulsación de teclado en el E2E por eventos de puntero táctil (`page.touchscreen.tap` o `page.mouse.click`) basados en coordenadas calculadas del canvas, permitiendo validar aciertos, comisiones y omisiones con la configuración completa del Nivel 1.
3. **A-201 a A-205:** Inicializar Capacitor 8, generar el proyecto `android/`, compilar el APK debug y capturar frametime y memoria reales en emuladores Android API 31, 33 y 36.

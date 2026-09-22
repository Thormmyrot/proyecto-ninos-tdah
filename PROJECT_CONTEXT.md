# CONTEXTO DEL PROYECTO: NEUROAVENTURA — GUARDIANES DE LA ISLA DE LA PLATA

> Actualización operativa 21-09-2026: las cuatro estaciones, la integración global, WEB_QA, ANDROID_QA y FINAL_AUDIT están verificadas. La APK debug final se validó e instaló en TECNO KJ6 (Android 13/API 33); el perfil anónimo NINO_03 completó 1→2→3→4 sin desbloqueo global artificial. Evidencia: `artifacts/android-device/tecno_api33_full_circuit_victory_webview.png`, `tecno_api33_final_apk_launch.png` y `tecno_api33_gameplay_raf_final.json`. La compatibilidad se limita al dispositivo probado.
**Documento Maestro de Arquitectura, Requisitos y Hoja de Ruta Tecnológica**
*Versión: 2.1.0 (Checkpoint estratégico de Vertical Slice PWA / Capacitor)*
*Fecha: Septiembre 2026*
*Entorno de Intervención: Escuela Jacobo Rousseau (Santa Elena, Ecuador)*
*Investigadora Doctoral: Lic. Diana Beatriz Gutiérrez Jácome | Tutora: Dra. Rosalynn Campos*
*Institución Académica: Universidad Santo Tomás (Seccional Tunja, Colombia)*

---

## 1. REQUISITOS RESPALDADOS Y EVIDENCIA METODOLÓGICA

### 1.1 Población, Muestra y Contexto Local
- **Población Diana:** Niños y niñas de **7 a 10 años** diagnosticados con Trastorno por Déficit de Atención e Hiperactividad (**TDAH**), subtipos con predominio de falta de atención y combinado. *(Nota de rigor: se rectifica una errata del anteproyecto pág. 10 que decía "6 a 8 años", ratificándose 7 a 10 años en todos los objetivos y la intervención real)*.
- **Contexto Geográfico:** Escuela Particular Jacobo Rousseau, cabecera cantonal de Santa Elena, Provincia de Santa Elena, Ecuador.
- **Muestra Cuanti-Cualitativa:**
  - **10 estudiantes con TDAH** seleccionados por muestreo no probabilístico intencional (representa el 47.6% del total de niños diagnosticados en la cabecera cantonal de Santa Elena).
  - **5 docentes** y **10 padres de familia** para la evaluación cualitativa.
- **Diseño Cuasi-Experimental:** Enfoque mixto con diseño pretest & postest, alcance explicativo.
  - Intervención prevista de **12 semanas** con bloques breves de entrenamiento (12–15 minutos) para evitar fatiga cognitiva. *(Incertidumbre logística declarada: la frecuencia de 2 a 3 sesiones semanales está sujeta a la concertación operativa final con la dirección escolar y disponibilidad docente en la Escuela Jacobo Rousseau)*.
  - Instrumento estandarizado externo planificado para pretest/postest: Batería Neuropsicológica Computarizada de Tamizaje (**BNCT**, Ostrosky et al., 2023).

### 1.2 Paradigmas Neurocognitivos y Alcance Metodológico
Basado en el marco teórico de autorregulación de **Russell Barkley (1997, 2012)** y el modelo de funciones ejecutivas de **Adele Diamond (2013)**:
1. **Avistamiento de Ballenas (Minijuego 1 - Objeto del Vertical Slice):**
   - *Paradigma:* Tarea experimental continua de discriminación de estímulos basada en la lógica operativa **Go / No-Go** y tareas de desempeño continuo (CPT). *(Declaración de rigor metodológico: la app constituye un entorno gamificado de entrenamiento y registro experimental; no afirma homologación psicométrica comercial ni equivalencia diagnóstica directa con pruebas propietarias estandarizadas como Conners CPT o TOVA)*.
   - *Función Evaluada:* **Atención Sostenida** (primaria), Atención Selectiva y Control Inhibitorio.
   - *Mecánica:* Estímulo target Go (Ballena Jorobada) frente a estímulos distractores concurrentes No-Go (piqueros patas azules, tortugas carey, iguanas marinas, delfines).
   - *Progresión:* 5 niveles configurables de dificultad (reducción de ventana de exposición e incremento de distractores). Sus parámetros todavía requieren calibración empírica con el equipo de investigación y la tablet objetivo.
2. **Minijuegos 2, 3 y 4 (Planificados en el roadmap, no implementados en este slice):**
   - *Animales de la Isla:* Recuerdo de secuencias auditivas (Memoria de Trabajo).
   - *Misión Imposible (Ambulancia):* Stop-Signal Task (Control Inhibitorio Motor).
   - *Acuario Marino:* Memoria de trabajo con fauna marina; las reglas definitivas deben validarse contra el material pedagógico antes de implementarlas.

### 1.3 Métricas Psicométricas Requeridas
- **Tiempo de Reacción (TR):** Latencia en milisegundos calculada estrictamente desde el instante de visibilidad real del estímulo Go hasta el contacto en pantalla.
- **Variabilidad Intraindividual (IIV / SD-TR):** Desviación estándar de los TR por bloque, marcador cardinal de lapses atencionales en TDAH.
- **Tasas de Error:** Omisiones (inatención / no respuesta ante Go) y Comisiones (impulsividad / respuesta ante No-Go).
- **Respuestas Anticipadas:** Pulsaciones anormalmente rápidas (< 150 ms).
- **Tolerancia a la Frustración:** Máximo 5 intentos por nivel antes de desbloquear el siguiente reto.

### 1.4 Desacoplamiento Estricto: Niño (Lúdico) vs Docente (Clínico)
- **Interfaz del Niño:** 100% lúdica, gratificante, con estética diurna marina (Galápagos/Ecuador), estrellas doradas, racha de calma y álbum de fotos Polaroid. **Cero exposición de cifras de milisegundos, omisiones o estadísticas que provoquen ansiedad de evaluación**.
- **Interfaz del Docente / Investigador (objetivo):** Registro en segundo plano de telemetría pura, panel separado de calibración de parámetros y exportación estructurada para análisis inferencial en **Jamovi** y cualitativo en **NVivo**. La base JSON/CSV es local, determinista y validable; el gesto protegido y descarga JSON/CSV quedan cerrados y verificados en A-117C.

---

## 2. DIAGNÓSTICO COMPARATIVO: HTML/CANVAS vs GODOT 4

| Dimensión | Prototipo Web (`app_estudiante/`) | Implementación `godot_project/` |
| :--- | :--- | :--- |
| **Cobertura de Flujo** | **Vertical slice completa; producto total incompleto:** Splash ➔ perfil anónimo ➔ onboarding ➔ mapa ➔ Minijuego 1 ➔ resultado ➔ retorno. Las estaciones 2 a 4 aún son marcadores bloqueados. | **Parcial:** Una sola escena aislada (`MainGame.tscn`), sin login, sin mapa, sin narrativa. |
| **Estética Visual TDAH** | Diurna, cálida, colores vivos, efectos de lente (gotas, flash, obturador 6 aspas, shake de cámara). | Sombría, polígonos oscuros planos de 11 vértices dibujados en CPU por `_draw()`, fondo plano. |
| **Audio** | Sintetizador procedural orgánico (Web Audio API) con oleaje relajante en ritmo 4-7-8 (0.18 Hz). | Solo 4 efectos `.wav` aislados, sin sonido ambiente. |
| **Toolchain en Entorno Actual** | **Listo:** Node.js v22.17.1 y npm 10.9.2 preinstalados y funcionales. | **Incompleto:** Sin Java JDK, sin Android SDK, sin plantillas de exportación instaladas. |
| **Deuda Técnica Detectada** | Bug de +550 ms en cálculo de TR por fase `preBreach` (corregible en lógica de eventos). | Viewport stretch roto en 16:10, capas invertidas (mar detrás de animales), bypass de input en tests. |

---

## 3. DECISIÓN TECNOLÓGICA REVERSIBLE

### 3.1 Decisión Estratégica Adoptada
1. **Promover la base web existente (`app_estudiante/`)** como el núcleo productivo oficial del proyecto mediante una arquitectura **PWA (Progressive Web App) instalable**, con empaquetamiento posterior a través de **Capacitor** para entrega en APK Android.
2. **Conservar el renderer Canvas 2D actual** durante la vertical slice para aprovechar la cinemática, los efectos y la interacción ya implementados, corrigiendo sus defectos medibles antes de extenderlos.
3. **Congelar `godot_project/`** como experimento histórico de referencia y base de código experimental preservada en el repositorio.

### 3.2 Baseline de Plataforma Android (18-09-2026)
1. La decisión web-first + Capacitor se mantiene. Se incorporó **Capacitor 8.5.2** fijado exactamente (`@capacitor/core`, `@capacitor/cli`, `@capacitor/android`), con configuración `webDir = "dist"` en `capacitor.config.json` y scripts npm reproducibles (`cap`, `cap:sync`, `cap:open`, `cap:build`, `cap:run`).
2. El mínimo del producto es **Android 12 / API 31** (`minSdkVersion = 31` en `android/variables.gradle`), aunque Capacitor 8 soporte técnicamente desde API 24. La matriz cubre **Android 13 / API 33** y el target vigente **Android 16 / API 36** (`compileSdkVersion = 36`, `targetSdkVersion = 36`).
3. **Orientación y Manifest:** `android:screenOrientation="sensorLandscape"` configurado en `MainActivity`. Android 16 puede ignorar restricciones de orientación en pantallas grandes; por ello la aplicación mantiene layout adaptativo y barrera portrait además de solicitar landscape al sistema.
4. **Permisos y Offline Estricto:** Se eliminó `android.permission.INTERNET` de `AndroidManifest.xml` al no requerirse servicios de red ni APIs externas. El contenedor opera de forma 100% autónoma y offline con cero permisos de runtime y cero secretos o llaves en el repositorio.
5. **Estado de Validación:** El scaffold nativo (`android/` y `capacitor.config.json`) existe y `cap sync android` fue verificado contra `dist/`; la tarea A-201 permanece en validación. `assembleDebug` no pudo ejecutarse en este host porque no hay JDK/JAVA_HOME. No existe aún evidencia de APK compilado, pruebas en emuladores (API 31/33/36) ni aprobación del gate arquitectónico `C-ANDROID`.
6. El diseño será responsive para teléfonos y tablets Android compatibles en landscape. El TECNO SPARK 20 Pro KJ6 (Android 13, 2460×1080 en landscape) será un dispositivo de validación, no la referencia exclusiva de diseño.
7. La ausencia de una tablet física no bloquea desarrollo, E2E, emulación ni aprobación técnica de la vertical slice para extensión. La tablet física y la medición de latencia end-to-end son gates finales de hardware/campo.

### 3.3 Criterios de Reversibilidad (¿Cuándo se revertiría a Godot 4?)
Esta decisión tecnológica es reversible y se reevaluará bajo tres condiciones empíricas de falsación:
1. **Falsación por Latencia:** Si en mediciones con hardware de alta velocidad en la tablet física escolar, la WebView de Android añade más de 65 ms de retraso residual no compensable frente a un ejecutable nativo C++.
2. **Falsación por Rendimiento:** Si el consumo de GPU/CPU en las tablets de la Escuela Jacobo Rousseau no sostiene 55–60 FPS estables o sufre cierres por falta de memoria (*OOM*).
3. **Falsación Institucional:** Si el tribunal doctoral o el asesor tecnológico de la Universidad Santo Tomás exigen formalmente por escrito la entrega exclusiva de un proyecto en motor tradicional (Godot/Unity).

---

## 4. ARQUITECTURA INCREMENTAL Y ALCANCE DE LA VERTICAL SLICE

### 4.1 Alcance del Vertical Slice Profesional
- **Ruta de Usuario Completa:**
  1. Splash institucional responsivo (USTA - Escuela Jacobo Rousseau).
  2. Selección de carné visual de explorador con identificador anónimo (sin PII, sin contraseñas).
  3. Onboarding narrativo con el Capitán Pelícano (voz y consigna pedagógica clara).
  4. Mapa de la Isla de la Plata con circuito cerrado (Estación 1 Ballenas activa, 2 a 4 con candado pedagógico).
  5. Gameplay Minijuego 1 (Avistamiento de Ballenas) con 5 niveles configurados; la calibración empírica sigue pendiente.
  6. Barrera amable de orientación portrait que exige girar la tablet a landscape.
  7. Pantalla de celebración infantil (estrellas, polaroids, sellos dorados; sin números clínicos).
  8. Módulo desacoplado de telemetría y persistencia local (IndexedDB + fallback a localStorage).

### 4.2 Arquitectura Modular de Software
```
app_estudiante/
├── index.html                 # Shell SPA accesible y semántico
├── manifest.json              # Web App Manifest (PWA landscape standalone)
├── sw.js                      # Service Worker versionado (precache offline)
├── css/
│   └── student_app.css        # Variables de diseño, layout responsive y safe areas
├── js/
│   ├── app.js                 # Controlador principal y enrutador SPA
│   ├── audio_engine.js        # Sintetizador Web Audio API puro
│   ├── session_state.js       # Gestor de sesión y circuito lúdico
│   ├── telemetry_engine.js    # Módulo puro de cálculo de TR y esquema de eventos (extraído y testeado)
│   ├── storage_repository.js  # Repositorio IndexedDB con fallback a localStorage
│   ├── game_module.js         # Contrato GameModule + seams Clock/RNG/Scheduler inyectables
│   └── whale_canvas_engine.js # Motor Canvas 2D (onset TR, lifecycle y RNG inyectables)
├── assets/                    # Texturas e ilustraciones vectoriales/raster
└── tests/                     # Banco de pruebas unitarias y de integración
```

---

## 5. GATES DE CALIDAD Y CRITERIOS DE ACEPTACIÓN

1. **Gate 1 — Rendimiento y Estabilidad:** validar primero en navegador y emuladores Android sobre la matriz responsive; después medir *frame times*, memoria y estabilidad en hardware físico. La validación física no bloquea las mejoras y pruebas realizables sin tablet.
2. **Gate 2 — Timing de TR Honesto:** Registrar el onset observado por la aplicación en el primer frame elegible/presentado por su pipeline, eliminar clamps artificiales y calcular transparentemente la latencia. El software no debe afirmar visibilidad física exacta; el offset del display/digitalizador requiere `D-LATENCY`.
3. **Gate 3 — Autonomía Offline Verificada:** La PWA carga y opera sin conexión a internet ni dependencias externas de CDN (fuentes e iconos autocontenidos).
4. **Gate 4 — Protección Psicológica Infantil:** Prohibición absoluta de exhibir métricas clínicas (milisegundos, omisiones, comisiones) al niño en pantalla.
5. **Gate 5 — Ergonomía Táctil:** Objetivos táctiles $\ge 48$ px de CSS, zonas seguras (`safe-area-inset`) respetadas y respuesta inmediata a toques en agua vacía.

---

## 6. RIESGOS E INCERTIDUMBRES DECLARADAS

1. **Incertidumbre de Calibración en Hardware Real:**
   - *Estado:* La latencia táctil del digitalizador físico varía entre fabricantes de tablets (Samsung, Lenovo, genéricas).
   - *Declaración honesta:* El software garantiza precisión interna de reloj, pero la calibración final con la pantalla física requiere medición en sitio durante el pretest.
2. **Almacenamiento Local Provisional (No SQLite Nativo en Fase PWA):**
   - *Estado:* El almacenamiento actual se implementa mediante **IndexedDB** con fallback a **localStorage**. La exportación JSON/CSV versionada incluye validación/reimportación y política de borrado supervisor; la capa SQLite nativa no forma parte de esta vertical slice.
3. **Licenciamiento de Assets:**
   - *Estado:* Los sprites `whale-humpback-sprite-v2.png`, `whale-humpback-fluke-v2.png` y `whale-humpback-pectoral-v2.png` fueron generados para este proyecto mediante la herramienta integrada de generación de imágenes de OpenAI el 17-09-2026. El origen y la licencia de los fondos y mockups preexistentes siguen sin documentación suficiente; no se autoriza su distribución final hasta completar esa auditoría.

---

## 7. COMANDOS DE EJECUCIÓN Y PRUEBA

- **Servir prototipo localmente:**
  ```bash
  npm run dev
  # o alternativamente:
  python -m http.server 8000 --directory app_estudiante
  ```
- **Ejecutar pruebas unitarias (Timing, Telemetría, Persistencia):**
  ```bash
  npm test
  ```
- **Ejecutar pruebas E2E de humo (Headless Chrome en 1280x800 y 1024x768):**
  ```bash
  npm run test:e2e
  ```
- **Compilar build de producción:**
  ```bash
  npm run build
  ```

---

## 8. EVIDENCIA DEL CHECKPOINT DE VERTICAL SLICE (actualizada 18-09-2026)

- `npm test`: **64/64 pruebas aprobadas**. Cubre telemetría, agregación de métricas, persistencia, deduplicación, progresión, aislamiento de datos por perfil anónimo, seams RNG/scheduler/lifecycle A-102, modelo determinista A-103, viewport/DPR A-113, lifecycle A-118 de visibility/audio/timers/rAF, QA seam y PointerEvent A-115, integración motor→telemetría→persistencia A-116, outcomes y telemetría Go/No-Go, exportación determinista y validable, gesto supervisor A-117C, precache del Service Worker, separación PWA/Capacitor, HUD infantil A-112, protección de controles supervisor y contratos Android.
- `npm run build`: **aprobado**, 25 archivos y 1.44 MB total, sin dependencias runtime externas.
- `npm run test:e2e`: **aprobado con Chrome real fuera del sandbox**. Recorre splash ➔ perfil ➔ narrativa ➔ mapa ➔ juego ➔ resultado ➔ mapa; valida 1280×800, 1024×768, 1920×1200, 2560×1600 y 2460×1080 landscape (DPR 2 con backing 4920×2160), barrera 768×1024, recarga offline y el portal supervisor A-117C con PointerEvent simulado y descargas JSON/CSV.
- Evidencia visual: capturas auténticas base y el conjunto UX `ux_01`..`ux_11` en `artifacts/vertical-slice/`, incluyendo portada, mapa, gameplay, pausa, resultado, calibración y viewport panorámico. La prueba usa staging y conserva el último conjunto válido si Chrome no puede iniciarse.
- Baseline reproducido tras A-101B durante gameplay: 120 frames, media **16.67 ms**, p95 **16.7 ms**, max **16.8 ms** y **60 FPS estimados** en Chrome headless de escritorio. Este dato no autoriza aún el gate de rendimiento en Android o hardware físico.
- Preparación Capacitor Android (A-201 / A-201A): scaffold Capacitor 8.5.2 generado con `webDir="dist"`, minSdk 31, compile/target 36, orientación `sensorLandscape`, sin permisos de red (`android.permission.INTERNET` retirado por autonomía offline) y verificado contractualmente en suite unitaria. Permanece en validación técnica sin declarar build de APK ni pruebas de emulador hasta disponer de ejecución real.

## 9. ROADMAP Y GATES SIGUIENTES

El backlog ejecutable, las dependencias, los criterios binarios y la clasificación A/B/C/D viven en `WORK_PLAN.md`.

1. **Hardening de la vertical slice:** modularizar, separar supervisor/niño, ampliar E2E táctil y matriz responsive, completar persistencia/exportación y resolver licencias.
2. **Capacitor temprano:** construir y probar el shell en emuladores API 31, API 33 y API 36 antes de extender contenido.
3. **Gate de Sol:** no iniciar producción de las estaciones 2–4 hasta aprobar `C-VS` con evidencia VS-01..VS-10.
4. **Hardware posterior:** TECNO Android 13, tablet representativa y medición de latencia son gates de release/campo, no bloqueos para el trabajo actual.
## Estado operativo posterior al gate Sol y A-203 — 18-09-2026

- C-UX fue aprobado por Sol High con la evidencia B-122. C-ANDROID y C-VS no quedan aprobados por esa decision.
- A-203 esta implementada: `app_estudiante/js/platform_adapter.js` encapsula Back, ciclo de vida, orientacion, proceso recreado e insets con fallback web; `app.js`, el Service Worker y el build estatico lo integran.
- Evidencia reproducida: `npm test` 71/71, `npm run build` PASS (26 archivos, 1.47 MB) y `npm run test:e2e` PASS con Chrome real. El E2E usa PointerEvent simulado y no constituye tacto fisico.
- B-200 queda DONE: toolchain Android y AVD API 31/33/36 verificados; API 31 arrancó, el APK se instaló y `MainActivity` quedó en foreground sin crash.
- A-202 queda DONE: manifest fusionado validado y `assembleDebug --offline` exitoso. `lint`/tests Android completos requieren dependencias Android Test no presentes en la caché offline.
- C-ANDROID permanece bloqueado por A-204/A-205/B-206: faltan smoke/performance completos API 31/33/36 y evidencia de lint/tests Android con dependencias disponibles; C-VS permanece bloqueado hasta C-ANDROID y la matriz VS-01..VS-10. No se autoriza extender estaciones 2-4.

## Estado UX responsive tras primera prueba física - 19-09-2026

La primera corrección UX se limitó a layout responsive y organización visual. La portada prioriza título, propósito y CTA sin taparlo con información institucional; el juego mantiene únicamente información inmediata en el HUD y mueve Diario, Audio y Salir al menú de pausa. Se añadió escala visual y opacidad centralizadas para el HUD, sin reducir los objetivos táctiles, y scrollbar visible de alto contraste para calibración. Resultados y vistas principales caben en landscape razonable; la matriz E2E conserva validación offline y panorámica.

La evidencia reproducida queda en \`artifacts/vertical-slice/\`. Pasan \`npm test\` (71/71), \`npm run test:e2e\`, \`npm run build\`, \`npx cap sync android\` y \`assembleDebug --offline\`. El APK actual es \`android/app/build/outputs/apk/debug/app-debug.apk\`; API 31 fue arrancada, instalada y comprobada por ADB sin crash. Los AVD \`Pixel_4_API31\`, \`Pixel_4_API33\` y \`Pixel_4_API36\` están disponibles. Lint y tests Android instrumentados requieren dependencias no presentes en la caché offline.

## Estado Estación 2 — Selva de los Animales — 19-09-2026

- Implementada e integrada desde el mapa como módulo productivo web-first, sin modificar Ballenas ni Godot.
- Paradigma: memoria de trabajo auditiva-secuencial; tres niveles con span 2, 3 y 4; selección ordenada sobre tarjetas táctiles, distractores, feedback amable y pausa/reanudación.
- El modelo usa `GameModule` con clock/RNG/scheduler inyectables; la coordinación UI usa audio procedural existente, `SessionState`, `TelemetryEngine` y `StorageRepository` sin introducir audio externo.
- La finalización registra puntuación, estrellas, máximo span, eventos `ANIMALS_WM` y desbloquea la Estación 3 por perfil.
- Evidencia: `npm test` 87/87, `npm run build` PASS (28 archivos, 1.54 MB), `npm run test:e2e` PASS con Chrome real; el E2E declara PointerEvent simulado y no tacto físico.
- Ledger: `STATION_2=VERIFIED`; `STATION_3`, `STATION_4` y `GLOBAL_INTEGRATION` siguen pendientes.

## Estado Estación 3 — Ruta de Rescate — 19-09-2026

- Implementada e integrada como módulo web-first con paradigma Go/No-Go y Stop-Signal para control inhibitorio motor.
- Tres niveles: semáforo predecible, obstáculos de fauna y cambio dinámico verde→rojo; incluye Eco-Gas, Stop-Brake, comisión, anticipación, omisión Go y latencia SSD.
- Usa `GameModule` con clock/RNG/scheduler inyectables, audio procedural, pausa/reanudación, resultados, persistencia por perfil, telemetría `RESCUE_SST` y desbloqueo de Estación 4.
- Evidencia: `npm test` 99/99 y `npm run build` PASS (30 archivos, 1.59 MB). La validación E2E específica y capturas de rescate todavía deben incorporarse al gate final.
- Ledger: `STATION_2=VERIFIED`, `STATION_3=COMPLETED_PENDING_E2E`; `STATION_4`, `GLOBAL_INTEGRATION`, `ANDROID_QA` y `FINAL_AUDIT` siguen pendientes.
## Estado maestro vigente tras recuperar Estación 4 — 19-09-2026

- Estación 2 conserva `VERIFIED` en `a4ad768`.
- Estación 3 conserva implementación en `d3c2ba6`, pero sigue `COMPLETED_PENDING_E2E` hasta disponer de flujo específico y capturas.
- Estación 4 está integrada en el working tree: modelo determinista, coordinador DOM, pantalla, CSS, audio, sesión, telemetría, precache y build estático. La batería actual es `114/114` y `npm run build` PASS (32 archivos, 1.67 MB); sigue `COMPLETED_PENDING_E2E`.
- El smoke E2E general es PASS y comprueba el shell v1.0.6 y los módulos de Acuario, pero aún no demuestra el circuito jugable completo.
- GLOBAL_INTEGRATION, ANDROID_QA y FINAL_AUDIT permanecen pendientes.

- QA adicional: `node tests/e2e/stations_e2e.js` PASS con Chrome real. Se inspeccionaron capturas de resultado de Selva y Rescate y una captura de gameplay de Acuario; los controles y modales quedan dentro del viewport 1280×800. Este E2E aislado acelera rondas mediante el seam QA y no acredita todavía el circuito completo ni la matriz Android.

- Android QA parcial actualizado: `npx cap sync android` y Gradle offline PASS. APK debug actual de 10.72 MB en `android/app/build/outputs/apk/debug/app-debug.apk`; `aapt` confirma `ec.gob.neuroaventura.estudiante`, min API 31, target/compile 36 y `MainActivity`. El runner protegido verificó boot/adb en API31, API33 y API36; API31 instaló el APK y dejó la actividad en foreground sin crash. Falta todavía la validación Android de gameplay, rendimiento y pruebas instrumentadas.
## Continuidad del objetivo maestro — 20-09-2026

- B-406: VERIFIED para la regresión aislada de Estaciones 2–4 mediante controles DOM reales.
- A-407: ACTIVE; pendiente E2E del circuito productivo completo 1→2→3→4 sin desbloqueo global artificial.
- A-407: VERIFIED en web. `tests/e2e/full_circuit_e2e.js` completa 1→2→3→4 por UI productiva, sin desbloqueo global artificial, y comprueba `sessionState.circuit.completed`. Se corrigió el botón de avance de nivel ausente en el modal de Rescate.
- Android gate actualizado: APK regenerado tras el circuito global; API31 y API33 instalaron y abrieron `MainActivity` mediante el runner protegido, con proceso vivo y cierre limpio de cada AVD. API36 conserva boot validado previamente. Esto no acredita todavía gameplay Android ni pruebas instrumentadas.
- Ledger de este checkpoint histórico, posteriormente superado: las cuatro estaciones y la integración global estaban VERIFIED en web; `WEB_QA=VERIFIED`, mientras `ANDROID_QA=PARTIAL` y `FINAL_AUDIT=PENDING`. El estado vigente está en la cabecera y en el gate TECNO final.

## Smoke APK actualizado en API36 — 20-09-2026

- El APK debug posterior al circuito completo se validó en el AVD API36 mediante el runner protegido: boot completado, instalación `Success`, `MainActivity` en foco y proceso de la app vivo; no se encontró `AndroidRuntime` ni `FATAL EXCEPTION` en el logcat acotado.
- API31, API33 y API36 tienen ahora evidencia equivalente de instalación/arranque del APK actualizado, con un solo AVD por vez y cierre limpio. La validación sigue siendo un smoke del contenedor Android; no debe confundirse con evidencia de gameplay WebView o rendimiento en Android.

## Corrección WebView Android y evidencia visual — 20-09-2026

- La invalidación del Service Worker se elevó a `neuroaventura-shell-v1.0.7`; el contrato correspondiente de `tests/app_modules.test.js` quedó actualizado.
- En WebView landscape API31, `100dvh` dejaba el `app-viewport` con altura efectiva insuficiente. Se añadió fallback final `height/min-height: 100%` para `#app-viewport` y `.app-screen`, conservando la regla compacta responsive.
- Evidencia inspeccionada: `artifacts/vertical-slice/android_api31_responsive_v2.png` y `artifacts/vertical-slice/android_api31_login_v2.png`. No se modificaron evidencias PNG preexistentes.
- Validación: `npm test` 114/114, `npm run build` PASS, `npx cap sync android` PASS y Gradle offline `assembleDebug` PASS. API31 instaló el APK, limpió datos de prueba, abrió portada y perfil mediante ADB y se cerró por runner protegido.
- `ANDROID_QA` permanece `PARTIAL`: gameplay Android instrumentado, rendimiento sostenido y tests Android completos siguen pendientes; `FINAL_AUDIT` permanece `PENDING`.

## Gate gameplay Android inicial — 20-09-2026

- API31 recorrió mediante ADB la entrada productiva `portada → perfil → narrativa → mapa → Estación 1 → gameplay`; se inspeccionaron `android_api31_narrative.png`, `android_api31_map.png` y `android_api31_station1_entry.png`.
- Se añadió ajuste responsive compacto para `pause-modal-card` en landscape (`max-height`, padding, tipografía y gaps) para conservar todos los controles táctiles.
- La captura posterior del menú de pausa no se pudo completar por una sesión ADB inestable y el AVD fue cerrado limpiamente; no se acredita todavía `PAUSE PASS` ni gameplay Android completo.

## Validación física TECNO KJ6 y pausa compacta — 21-09-2026

- El objetivo Android normal queda fijado al TECNO KJ6 (Android 13 / API 33, serial `10892373C79572E7`); no se iniciaron AVD durante esta validación.
- La pausa de Ballenas usa `pause-level-actions` para mantener Reiniciar/Regresar en una fila y `pause-secondary-actions` para Diario/Audio. Se conserva el mínimo táctil de 48 px.
- El APK actualizado pasó instalación y apertura; el flujo portada → perfil → narrativa → mapa → Ballenas → pausa → regreso al mapa quedó inspeccionado visualmente. Evidencia en `artifacts/android-device/`.
- La medición limpia de `gfxinfo` en gameplay mostró 538 frames, 91.82% janky, mediana 40 ms y p95 57 ms. Android QA no queda aprobado: el rendimiento WebView requiere optimización y nueva medición.

## Refinamiento visual Ballenas — 22-09-2026

- Ballenas combina el sprite existente con overlays procedurales de cola, aleta, arco de agua y pulso de impacto; la trayectoria usa easing visual sin alterar `progress`, scoring ni telemetría.
- Secuencia aproximación/brecha/impacto/regreso validada mediante vídeo y frames en TECNO KJ6, sin AVD.
- Overlays a 30 Hz: 55.69 FPS rAF durante 5.010 s, mediana 16.7 ms y P95 33.4 ms. APK debug actualizado instalado y abierto correctamente.
- Tests/build/sync/Gradle pasan; valoración estética definitiva corresponde a Tommy.

## Optimización DPR y rendimiento físico — 21-09-2026

- El adaptador de plataforma expone `getEffectiveCanvasDpr`: Capacitor nativo usa como máximo DPR 1.5 para evitar buffers excesivos; el navegador web mantiene su DPR completo.
- La auditoría final descartó la lectura previa de `dumpsys gfxinfo` como métrica primaria del canvas continuo. Una medición directa rAF con Ballenas activa registró 57,44 FPS, mediana 16,7 ms, p95 16,8 ms y máximo 33,5 ms durante 5.014 s; queda versionada en `artifacts/android-device/tecno_api33_gameplay_raf_final.json`.
- Las capturas post-optimización de gameplay y pausa están en `artifacts/android-device/`; no se usaron AVD. El proceso siguió vivo y no aparecieron excepciones fatales.
- En TECNO/API33 quedan verificados persistencia tras reinicio, estaciones 2–4, circuito completo, responsive, pausa, resultados, APK y rendimiento rAF. La auditoría final independiente queda aprobada; no se afirma compatibilidad fuera del dispositivo probado.

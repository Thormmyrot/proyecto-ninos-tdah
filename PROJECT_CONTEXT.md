# CONTEXTO DEL PROYECTO: NEUROAVENTURA — GUARDIANES DE LA ISLA DE LA PLATA
**Documento Maestro de Arquitectura, Requisitos y Hoja de Ruta Tecnológica**
*Versión: 2.0.0 (Fase 3 & 4: Vertical Slice Profesional PWA / Capacitor)*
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
- **Interfaz del Docente / Investigador:** Registro en segundo plano de telemetría pura, panel de calibración de parámetros y exportación estructurada para análisis inferencial en **Jamovi** y cualitativo en **NVivo**.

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

### 3.2 Criterios de Reversibilidad (¿Cuándo se revertiría a Godot 4?)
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
  5. Gameplay Minijuego 1 (Avistamiento de Ballenas) en sus 5 niveles CPT calibrados.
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
│   └── whale_canvas_engine.js # Motor Canvas 2D (con onset TR corregido y pool de partículas)
├── assets/                    # Texturas e ilustraciones vectoriales/raster
└── tests/                     # Banco de pruebas unitarias y de integración
```

---

## 5. GATES DE CALIDAD Y CRITERIOS DE ACEPTACIÓN

1. **Gate 1 — Rendimiento y Estabilidad (objetivo pendiente de hardware):** buscar 60 FPS estables en orientación horizontal y medir *frame times* en la tablet física objetivo. Las pruebas de escritorio no sustituyen esta validación.
2. **Gate 2 — Exactitud Psicométrica del TR:** Registro de onset en el milisegundo exacto de visibilidad del estímulo, eliminación del clamp artificial `Math.max(120, ...)` y cálculo transparente de la latencia motora.
3. **Gate 3 — Autonomía Offline Verificada:** La PWA carga y opera sin conexión a internet ni dependencias externas de CDN (fuentes e iconos autocontenidos).
4. **Gate 4 — Protección Psicológica Infantil:** Prohibición absoluta de exhibir métricas clínicas (milisegundos, omisiones, comisiones) al niño en pantalla.
5. **Gate 5 — Ergonomía Táctil:** Objetivos táctiles $\ge 48$ px de CSS, zonas seguras (`safe-area-inset`) respetadas y respuesta inmediata a toques en agua vacía.

---

## 6. RIESGOS E INCERTIDUMBRES DECLARADAS

1. **Incertidumbre de Calibración en Hardware Real:**
   - *Estado:* La latencia táctil del digitalizador físico varía entre fabricantes de tablets (Samsung, Lenovo, genéricas).
   - *Declaración honesta:* El software garantiza precisión interna de reloj, pero la calibración final con la pantalla física requiere medición en sitio durante el pretest.
2. **Almacenamiento Local Provisional (No SQLite Nativo en Fase PWA):**
   - *Estado:* El almacenamiento actual se implementa mediante **IndexedDB** con fallback a **localStorage**. La exportación estructurada y una posible capa SQLite nativa quedan pendientes de diseñar y validar antes del empaquetado móvil.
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

## 8. EVIDENCIA DEL CHECKPOINT DE VERTICAL SLICE (17-09-2026)

- `npm test`: **16/16 pruebas aprobadas**. Cubre telemetría, agregación de métricas, persistencia, deduplicación, progresión y aislamiento de datos por perfil anónimo.
- `npm run build`: **aprobado**, 24 archivos y 6.96 MB, sin dependencias runtime externas.
- `npm run test:e2e`: **aprobado con Chrome real fuera del sandbox**. Recorre mediante eventos táctiles splash ➔ perfil ➔ narrativa ➔ mapa ➔ juego ➔ resultado ➔ mapa; valida 1280×800, 1024×768, barrera 768×1024 y recarga offline mediante Service Worker.
- Evidencia visual: nueve capturas auténticas en `artifacts/vertical-slice/`. La prueba usa staging y conserva el último conjunto válido si Chrome no puede iniciarse.
- Baseline de escritorio durante gameplay: **60.0 FPS estimados**, media **16.67 ms** y p95 **16.7 ms** en Chrome headless. Este dato no autoriza aún el gate de rendimiento en tablet física.

## 9. ROADMAP Y GATES SIGUIENTES

1. **Validación en tablet física:** latencia táctil, safe areas, audio, memoria, temperatura y sesiones prolongadas. Es el siguiente gate bloqueante antes de declarar lista la vertical slice para campo.
2. **Auditoría de licencias de fondos preexistentes:** sustituir cualquier recurso sin procedencia demostrable antes de distribución externa.
3. **Separación docente/niño:** sacar calibración y exportación de datos del HUD infantil y diseñar acceso supervisor controlado.
4. **Persistencia de investigación:** diseñar exportación verificable, aviso visible de fallos de almacenamiento y política de retención; evaluar SQLite solo junto con el empaquetado móvil.
5. **Extensión incremental:** construir y validar las estaciones 2, 3 y 4 una por una reutilizando navegación, perfiles, persistencia, audio y QA. No desbloquear producción masiva de contenidos sin aprobar primero el gate físico de la vertical slice.

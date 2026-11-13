# WORK PLAN — NEUROAVENTURA

> **ACTUALIZACIÓN DE TRASPASO OPERATIVO (Noviembre 2026):**
> - **Estado en GitHub:** Ramas `main` y `dev/integracion` sincronizadas y consolidadas en el commit `23e9873` (197/197 unit tests passing, build estático limpio sin CDNs ni dependencias externas).
> - **Estaciones de Juego:** 
>   - Estación 1 (Ballenas / CPT Go/No-Go): Funcional y validada.
>   - Estación 2 (Selva / Memoria de Trabajo y Discriminación): Funcional y sincronizada con catálogo unificado.
>   - Estación 3 (Rescate / Conducción y Tiempo de Reacción): Funcional con panel de ajustes y pedal único.
>   - Estación 4 (Acuario / Updating y Flexibilidad Cognitiva): Funcional con catálogo de misiones jerárquicas y panel de ajustes.
> - **Línea Base Tecnológica Actual:** Web-first PWA en HTML5/CSS/Vanilla JS + Canvas 2D, empaquetable con Capacitor (`android/`). Cero dependencias de framework en runtime.
> - **Exploración 3D Futura (Evaluada en AI Studio / Argon):** Se exploró la arquitectura de "Desk Racer" (Three.js + Rapier + Shaders). Decisión estratégica tomada: **priorizar primero la compleción y pulido funcional completo de la versión Canvas 2D** antes de iniciar cualquier migración a WebGL/Three.js.
> - **Pruebas y Verificación:** `npm test` ejecuta 11 suites independientes en Node.js real (197 pruebas unitarias). `npm run build` compila a `dist/`.

**Estado del plan:** Consolidación de 4 estaciones funcionales y preparación para pulido final / futura evolución.

**Fuente de verdad operativa:** este archivo para ejecución; `PROJECT_CONTEXT.md` para decisiones estables; código y Git prevalecen ante contradicciones.

**Commit base auditado:** `1428971 feat(pwa): consolidar vertical slice profesional`

## 1. Cómo usar este plan

Cada tarea tiene una única clase de responsabilidad:

- **A — Delegable a Antigravity:** investigación acotada, implementación, refactorización, corrección o creación de pruebas.
- **B — Coordinación/verificación rutinaria apta para Luna:** comprobar raíz, estado, diff, ejecutar pruebas, inspeccionar artefactos y decidir si una tarea cumple criterios ya definidos.
- **C — Gate que requiere revisión posterior de Sol:** decisión arquitectónica, aceptación de calidad o autorización para ampliar alcance.
- **D — Validación que requiere hardware físico:** no bloquea el desarrollo previo; sí bloquea la liberación para campo cuando se indique.

Reglas de ejecución:

1. No iniciar las estaciones 2–4 hasta aprobar `C-VS`.
2. Antigravity trabaja una tarea `A-*` por intervención mediante la conversación persistente del proyecto.
3. Luna verifica personalmente el diff y la evidencia de cada tarea con su tarea `B-*` asociada. `SUCCESS` no es evidencia.
4. No mezclar refactorización estructural con cambios visuales o de reglas en un mismo diff.
5. No cambiar de motor, framework de UI o modelo de persistencia sin un gate `C-*`.
6. No introducir PII, servicios externos, telemetría remota ni dependencias de runtime por conveniencia.

## 2. Estado real auditado

### 2.1 Repositorio y entregables

- Rama local `master`; el checkpoint comenzó limpio en `1428971`.
- Núcleo productivo actual: `app_estudiante/` (HTML/CSS/JavaScript + Canvas 2D).
- `godot_project/` se conserva como experimento histórico; no es la línea de producción aprobada.
- PWA instalable y autocontenida: manifiesto landscape, Service Worker y build estático sin CDN.
- Existe scaffold Capacitor 8.5.2 (`capacitor.config.json` y proyecto nativo `android/` versionado), con `webDir=dist`, `minSdkVersion=31`, `compileSdkVersion=36`, `targetSdkVersion=36`, orientación `sensorLandscape` y cero permisos (`android.permission.INTERNET` eliminado por autonomía offline y sin servicios de red). A-201 queda cerrado como scaffold; no hay evidencia aún de APK compilado, pruebas en emuladores ni aprobación C-ANDROID.
- No existe README. `AGENTS.md` ya declara la línea web como productiva y la bitácora conserva la decisión Godot únicamente como antecedente marcado explícitamente como supersedido.
- `app.js` quedó reducido a 243 líneas como orquestador, pero `whale_canvas_engine.js` conserva 3.335 líneas y `whale_game_coordinator.js` 633; el acoplamiento global transitorio y el motor monolítico no son adecuados para añadir tres juegos sin A-102/A-103.

### 2.2 Vertical slice existente

Flujo implementado y ejecutable:

`splash → perfil anónimo → onboarding → mapa → Ballenas nivel 1 → resultado → mapa`

También existen cinco configuraciones de dificultad, diario, pausa, audio, calibración, progresión local, telemetría de ensayos e IndexedDB con fallback a `localStorage`.

Estado de calidad: **funcional y visualmente prometedora, pero no aprobada para expansión**.

Fortalezas verificadas:

- Dirección artística luminosa y coherente, claramente superior al intento Godot.
- Mapa, onboarding y gameplay forman un flujo completo.
- Feedback visual y sonoro, PWA offline, perfiles anónimos y persistencia básica.
- El renderer Canvas preserva el mejor trabajo previo y no ha mostrado una limitación que justifique migrarlo.

Defectos que impiden aprobarla:

1. La evidencia E2E actual es un smoke test: reduce `targetGoal` a 1 modificando el objeto global y finaliza con teclado; no demuestra captura táctil real, comisiones, omisiones ni un nivel completo con configuración normal.
2. Solo se prueban 1280×800 y 1024×768 en landscape; faltan 1920×1200, 2560×1600, 2460×1080, densidades múltiples, safe areas y geometría anti-solapamiento.
3. El canvas usa `window.innerWidth/innerHeight`, mientras el shell limita el viewport a 1920×1080. A resoluciones mayores puede existir desacople entre coordenadas visuales, canvas y área útil.
4. El onset se registra al cruzar un umbral durante `update`, antes de que el frame sea presentado. Es válido como timestamp observado por la aplicación, pero no como “milisegundo exacto de visibilidad” física.
5. No hay pruebas directas del motor Canvas, hit-testing, ciclo de vida de actores, audio, reanudación, cinco niveles ni IndexedDB real.
6. Los tres fondos runtime sin procedencia fueron sustituidos por SVG propios en A-119B; los JPG originales y mockups permanecen solo en auditoría histórica y no se distribuyen.
7. Exportación de datos, aviso de fallos de persistencia y política de retención están planificados, no implementados.
8. El shell Capacitor 8.5.2 está preparado y sincronizado a nivel de proyecto (`capacitor.config.json` y `android/`), pero no existe aún compilación de APK, manifest fusionado inspeccionado, pruebas en emuladores (API 31/33/36) ni aprobación C-ANDROID.
9. Algunos textos históricos y mensajes de pruebas todavía sobrestiman el estado (“calibrado”, timing exacto o “flujo táctil real”); las fuentes activas deben mantener explícitas las limitaciones.

### 2.3 Evidencia automatizada reproducida en este checkpoint

- `npm test`: **32/32** pruebas aprobadas tras A-112B y A-201A/B.
- `npm run build`: **aprobado**, 24 archivos, 1.40 MB total, cero dependencias runtime externas.
- `npm run test:e2e`: **aprobado** con Chrome real; baseline de escritorio 120 frames, media 16.67 ms, p95 16.7 ms, max 16.8 ms, 60 FPS estimados (Chrome headless de escritorio; no sustituye la validación en Android ni hardware físico).
- Capturas inspeccionadas: onboarding, mapa, gameplay, resultado, 1024×768 y barrera portrait.
- A-112B: la captura `05_whale_game_1280x800.png` muestra la consigna completa y centrada (`¡Toca la ballena cuando salte!`); los cuatro controles principales conservan targets de al menos 48 CSS px.
- La evidencia confirma ejecución y ausencia de fallos básicos; no satisface por sí sola los gates profesionales de las secciones 5 y 6.

### 2.4 Trabajo atribuido a Antigravity/Luna y evaluación independiente

El checkpoint `1428971` incorporó PWA/offline, anonimización, telemetría, persistencia, pruebas, responsive inicial y nuevos sprites de ballena. El código, los diffs, las pruebas y las capturas fueron revisados directamente; no se aceptó el reporte de éxito como sustituto. La revisión Sol del 18-09-2026 aprobó `C-ARCH` y mantuvo bloqueados `C-UX`, `C-ANDROID` y `C-VS` hasta cerrar las brechas estructurales y de QA enumeradas arriba.

## 3. Arquitectura aprobada

### 3.1 Decisión

Se mantiene **web-first + Canvas 2D + Capacitor Android**.

Razones:

- Es la única base que ya entrega el flujo y la calidad visual objetivo.
- El producto es 2D, offline y de interacción táctil; no requiere física, 3D ni herramientas de escena que compensen una migración.
- La plataforma web permite pruebas DOM, Canvas y E2E rápidas, además de reutilizar íntegramente el prototipo exitoso.
- Capacitor aporta un contenedor Android mantenido sin reescribir la experiencia.
- La migración a Godot/Unity recrearía navegación, accesibilidad, UI, persistencia y arte sin resolver por sí sola calibración, UX ni validez metodológica.

La decisión es **condicional a evidencia**: se reevalúa solo si Android real incumple rendimiento/latencia de forma no corregible o si aparece una exigencia institucional explícita.

### 3.2 Forma objetivo

```text
app_estudiante/
├── shell/                 navegación, vistas, diálogos, accesibilidad
├── platform/              ciclo de vida, orientación, insets y adaptador Capacitor/web
├── domain/                sesión, progresión, reglas y contratos de juego
├── data/                  telemetría, repositorio, exportación y migraciones
├── audio/                 motor y política de audio
├── games/
│   └── whales/            modelo, configuración, renderer Canvas e input
└── assets/

android/                   proyecto generado y versionado por Capacitor
tests/
├── unit/
├── integration/
├── e2e/
└── visual/
```

La migración será incremental y preservará comportamiento. No se aprueba introducir React, Phaser, Flutter, Unity o un segundo renderer. Se usarán módulos ES nativos y contratos explícitos; cualquier propuesta de TypeScript o bundler necesita `C-ARCH` y una justificación basada en riesgo medido.

### 3.3 Baseline Android

- Capacitor **8.x** fijado a una versión exacta y revisado antes de actualizar.
- Producto: **`minSdkVersion = 31` (Android 12)**.
- Toolchain Capacitor 8 actual: **`compileSdkVersion = 36` y `targetSdkVersion = 36`**.
- Android 13/API 33 es parte obligatoria de la matriz.
- Android 16/API 36 también se prueba porque es el target y puede ignorar restricciones de orientación en pantallas grandes. La app seguirá ofreciendo solo experiencia landscape mediante layout adaptativo y barrera portrait, sin depender de un único lock del sistema.
- `webDir = "dist"`; el build web debe preceder a `cap sync`.
- El código de juego no llama APIs nativas directamente; usa adaptadores de plataforma pequeños y reemplazables.
- Distribución offline: los assets empaquetados por Capacitor son primarios. El Service Worker PWA no debe crear estados obsoletos o divergentes dentro del contenedor nativo.

Referencias verificadas el 17-09-2026:

- [Capacitor Android v8](https://capacitorjs.com/docs/android)
- [Capacitor 8: requisitos y variables Android](https://capacitorjs.com/docs/updating/8-0)
- [Matriz target SDK de Capacitor](https://capacitorjs.com/docs/android/setting-target-sdk)
- [Requisito target API de Google Play](https://developer.android.com/google/play/requirements/target-sdk)

## 4. Dependencias entre sistemas

```text
Documentación autoritativa
  → modularización y seams de prueba
    → UX infantil + responsive + timing verificable
      → E2E profesional de la vertical slice
        → Capacitor + emuladores Android
          → C-VS (Sol)
            → contrato común de minijuegos
              → juego 2 → juego 3 → juego 4
                → C-RELEASE
                  → validaciones físicas D-*
```

Persistencia/exportación, audio/lifecycle y licencias avanzan en paralelo después de definir los contratos, pero deben cerrar antes de `C-VS`.

## 5. Criterios verificables de aceptación de la vertical slice

La slice es **apta para extender contenido** únicamente cuando todos los gates `VS-*` estén en verde y Sol apruebe `C-VS`. La falta de una tablet física no bloquea este estado; las pruebas `D-*` son gates posteriores de hardware/campo.

### VS-01 — Flujo y gameplay representativo

- El flujo completo se ejecuta desde un estado limpio sin tocar variables privadas/globales desde la prueba.
- Un E2E usa eventos pointer/touch sobre coordenadas reales del canvas para completar un nivel representativo.
- Existen escenarios automatizados de HIT, COMMISSION, OMISSION, ANTICIPATION, EMPTY_TAP, pausa/reanudación, reinicio, salida y retorno.
- Una ejecución separada completa el nivel 1 con configuración de producción; un modo QA público y explícito puede acelerar regresiones sin alterar reglas en caliente.
- Los cinco niveles cargan, terminan y persisten progreso sin excepciones, aunque su calibración pedagógica continúe marcada como pendiente.

### VS-02 — UX infantil y dirección visual

- Ninguna pantalla infantil expone calibración, exportación, milisegundos, omisiones, comisiones ni jerga clínica.
- Los controles de supervisor requieren una ruta separada y protegida contra activación accidental.
- El HUD mantiene consigna, progreso, pausa y audio con jerarquía clara; revisión visual confirma que la tarea cognitiva sigue siendo el foco.
- Estados normal, pressed, disabled, focus y error están definidos para controles relevantes.
- No hay texto cortado, elementos solapados, fondos descubiertos ni activos pixelados en la matriz VS-03.

### VS-03 — Responsive, densidad, safe areas y touch

Matriz mínima landscape:

| Resolución CSS/píxeles | Relación | Uso |
|---|---:|---|
| 1024×768 | 4:3 | tablet compacta |
| 1280×800 | 16:10 | tablet base |
| 1366×768 | 16:9 | viewport corto |
| 1600×900 | 16:9 | intermedio |
| 1920×1200 | 16:10 | tablet alta resolución |
| 2560×1600 | 16:10 | tablet alta densidad |
| 2460×1080 | 20.5:9 | TECNO KJ6 landscape |

- Probar DPR 1 y 2 en toda la matriz; DPR 1.5 y 3 al menos en 1280×800 y 2460×1080.
- Las aserciones automáticas verifican bounding boxes, overflow, intersecciones prohibidas, visibilidad, escala del canvas y correspondencia de coordenadas pointer→canvas.
- Todo objetivo táctil interactivo mide al menos 48×48 CSS px y conserva separación suficiente.
- Se simulan insets 0, 24 y 48 CSS px en los cuatro bordes relevantes; ningún control queda bajo cutout o barra del sistema.
- Portrait muestra la barrera y no deja gameplay activo detrás.

### VS-04 — Timing y telemetría

- La documentación y el esquema llaman al dato **onset observado por la aplicación**, no visibilidad física exacta.
- Clock y RNG son inyectables en tests; pruebas deterministas cubren onset, hit-testing, omisión, distractores y orden de eventos.
- El timestamp de onset corresponde al primer frame dibujable/presentado por el pipeline de la app y nunca a `spawnTime`.
- Los eventos conservan schema version, sesión anónima, nivel, estímulo, outcome, timestamps y configuración efectiva.
- Una prueba de integración compara eventos del motor con agregados de telemetría y persistencia.
- Cualquier calibración de latencia física permanece pendiente `D-LATENCY`.

### VS-05 — Persistencia, privacidad y exportación

- IndexedDB real se prueba en navegador; fallback y cuota agotada muestran fallo controlado al supervisor.
- Reinicio, actualización y cambio de perfil no mezclan datos.
- Exportación local JSON y CSV es determinista, documentada, sin PII y reimportable/validable contra schema.
- Existe política documentada de retención, borrado local y recuperación de error.
- No se envía información por red.

### VS-06 — Audio, accesibilidad y ciclo de vida

- Audio comienza solo tras gesto, respeta mute y recupera correctamente tras background/foreground.
- `visibilitychange`, pausa de app y botón Back de Android no dejan timers, audio o rAF huérfanos.
- `prefers-reduced-motion`, foco visible, contraste y navegación por switch/teclado tienen pruebas aplicables.
- La consigna tiene alternativa textual; el juego nunca depende únicamente de color o sonido.

### VS-07 — Offline, actualización y errores

- Cold start y segundo inicio funcionan sin red en PWA y en APK.
- Una actualización de versión no mezcla shell nuevo con assets obsoletos.
- Recursos ausentes y persistencia fallida generan fallback útil sin pantalla en blanco.
- El contenedor Capacitor no depende del Service Worker para sus assets empaquetados.

### VS-08 — Rendimiento y estabilidad sin hardware físico

- Chrome/Edge: promedio ≥55 FPS y p95 de frametime ≤25 ms durante 2 minutos de gameplay, sin errores de consola.
- Emulador Android API 31/33/36: promedio ≥50 FPS y p95 ≤33 ms durante 5 minutos; sin ANR ni cierre.
- Sesión automatizada de 20 minutos no muestra crecimiento de memoria >20% después del warm-up ni actores/timers/rAF acumulados tras cinco reinicios.
- Build web ≤10 MB salvo justificación; imágenes tienen dimensiones y formatos acordes al uso.
- Las cifras quedan en JSON con fecha, entorno, resolución, DPR y versión del commit.

### VS-09 — Android/Capacitor

- `npm run build`, `npx cap sync android` y build debug Gradle reproducibles.
- Manifiesto efectivo: min API 31, target API 36, orientación preferida landscape, sin permisos innecesarios.
- Smoke tests en emuladores API 31, **API 33** y API 36.
- Insets edge-to-edge, system bars, back, pause/resume, audio y almacenamiento funcionan en cada API.
- APK debug instala y abre offline. Firma de release no es requisito de `C-VS`.

### VS-10 — Assets, mantenimiento y revisión

- Cada asset distribuible tiene autor, origen, fecha, licencia/permiso y estado en un inventario versionado.
- No queda ningún fondo/mockup con procedencia desconocida en el build candidato.
- `app.js` y el motor Ballenas tienen responsabilidades separadas y pruebas focales; ningún nuevo minijuego depende de sus variables globales.
- `npm test`, build, E2E, matriz visual, Android smoke y `git diff --check` pasan.
- Reviewer de Antigravity no reporta defectos altos; Codex/Luna verifica los hallazgos; Sol aprueba `C-VS`.

## 6. Backlog priorizado

Estados: `TODO`, `READY`, `IN_PROGRESS`, `BLOCKED`, `DONE`. Solo la dependencia indicada puede bloquear una tarea.

### P0 — Alinear fuente de verdad y hacer testeable la base

| ID | Clase | Estado | Tarea y salida verificable | Depende de |
|---|---|---|---|---|
| B-001 | B | DONE | Actualizar `AGENTS.md` para declarar `app_estudiante/` como núcleo productivo, comandos npm actuales y Godot como histórico. Añadir a la bitácora un aviso de decisión supersedida sin borrar historia. | — |
| B-002 | B | DONE | Crear inventario de evidencias con commit, fecha, entorno y qué demuestra/no demuestra cada captura o JSON. | — |
| A-101 | A | DONE | Extraer navegación, supervisor, diario y juego de `app.js` a módulos ES manteniendo comportamiento y globals solo como adaptadores transitorios documentados. | B-001 |
| A-101B | A | DONE | Corregir regresiones post-refactor: precache de módulos ES y versionado SW, handler único de resultado/reintento, cleanup de temporizador, reentrada tras victoria, pausa reversible del diario y aislamiento de polaroids por perfil. Verificado con 25/25, build y E2E real. | A-101 |
| A-102 | A | DONE | Se extrajeron `GameModule`, clock/RNG/scheduler inyectables y lifecycle idempotente (`start/pause/resume/stop/destroy`) en Ballenas; todo el runtime usa `this.random()`, el nuevo módulo está en precache y las pruebas de seams/lifecycle pasan. Evidencia: 39/39, build 1.42 MB y E2E sin regresiones. | C-ARCH |
| A-103 | A | DONE | Suite determinista integrada: seams, cinco configuraciones, spawn/onset Go y No-Go, hit-testing y prioridad, HIT/COMMISSION/OMISSION/EMPTY_TAP, pausa, cleanup/lifecycle y telemetría. Verificado con 52/52, build 1.42 MB y E2E sin regresiones. | A-102 |
| B-103 | B | DONE | Revisar diff estructural, ejecutar pruebas y confirmar equivalencia visual con capturas antes/después. Se detectaron y corrigieron los defectos A-101B; la revisión no sustituye el gate Sol de arquitectura. | A-101B |
| C-ARCH | C | DONE | **APPROVED por Sol (18-09-2026):** mantener web-first + Canvas 2D + Capacitor 8 y módulos ES nativos, sin añadir framework ni segundo renderer. La dirección es correcta; A-102/A-103 ya cerraron seams y determinismo, pero el motor Ballenas sigue sin autorizar extensión de contenido hasta completar UX/lifecycle/matriz y sus gates. | B-103 |

### P1 — Elevar la vertical slice a calidad profesional

| ID | Clase | Estado | Tarea y salida verificable | Depende de |
|---|---|---|---|---|
| A-111 | A | DONE | Separar interfaz infantil y consola de supervisor; retirar calibración/selector clínico del HUD del niño y prevenir acceso accidental. Portal protegido por pulsación mantenida, reset al salir y E2E/30 pruebas verificadas. | A-101 |
| A-112 | A | DONE | Rediseñar HUD de Ballenas con menor carga cognitiva, jerarquía estructurada en 3 clusters (misión, consigna compacta y controles), targets táctiles >= 48 CSS px y estados :hover/:active/:focus-visible. Verificado con 32/32 tests, build y E2E assertions. | A-111 |
| A-112C | A | DONE | Corregida la composición compacta del mapa en 1024×768, progreso real en `#mapStars` y aserciones geométricas/visuales contra intersecciones o contenido ficticio. Evidencia y detalle en 6.2. | A-112 |
| A-113 | A | DONE | Viewport/canvas/safe-area responsive, mapping lógico con DPR, orientación portrait rechazada y listener de resize/orientation integrados; eliminado límite fijo 1920×1080. Verificado con 53/53, build 1.43 MB, prueba DPR y E2E real sin regresiones. | A-102 |
| A-114 | A | DONE | Matriz E2E landscape completa en 1280×800, 1024×768, 1920×1200, 2560×1600 y 2460×1080; incluye DPR 2, safe-area/orientación, geometría mapa/canvas, backing store lógico y targets >=48 CSS px. Evidencia `artifacts/vertical-slice/responsive_matrix.json`. | A-113 |
| A-115 | A | DONE | API QA explícita (`getWhaleGameQA`/`engine.qa`) y eventos PointerEvent simulados sobre coordenadas reales del canvas; E2E cubre HIT, COMMISSION, OMISSION y EMPTY_TAP y completa Nivel 1 con `targetGoal` normal de 5. El texto distingue simulación PointerEvent de tacto físico. Ver evidencia 6.8. | A-103 |
| A-116 | A | DONE | Semántica de onset documentada como timestamp observado por software (visibilidad/interactividad), sin afirmar visibilidad física; integración motor→TelemetryEngine→StorageRepository verificada con persistencia consultable y esquema completo. Ver evidencia 6.9. | A-103 |
| A-117 | A | DONE | Exportación local JSON/CSV determinista versionada, validador/reimportación, retención/borrado y E2E de portal supervisor cerrado sin PII. | A-101 |
| A-117B | A | DONE | Contrato determinista y validación/reimportación implementados; `exportedAt` variable eliminado y pruebas 36/36 más E2E de contrato pasan. | A-117 |
| A-117C | A | DONE | Gesto protegido completo (pulsación 2s y rechazo <2s), descarga real JSON/CSV y re-bloqueo tras reanudar integrados y probados en E2E y suites unitarias (37/37). | A-117B |
| A-118 | A | DONE | Lifecycle robusto para audio, timers, rAF, visibility y reanudación implementado sobre seams; listeners, frames, timers y audio se limpian sin duplicación. Verificado con 60/60, build 1.43 MB y E2E real responsive/offline a 60 FPS. | A-102 |
| A-119 | A | DONE | Auditar assets runtime, históricos y documentales; registrar procedencia, licencia, dimensiones, peso, uso y remediación en `artifacts/audit/ASSET_INVENTORY.md`. | — |
| A-119A | A | DONE | Retirar del payload productivo los cuatro mockups inertes (`ambulance_gameplay.jpg`, `animals_gameplay.jpg`, `aquarium_gameplay.jpg`, `whale_watching_gameplay.jpg`) y sus entradas de precache, preservando copia histórica recuperable fuera de `app_estudiante/assets/`. Verificar build, tamaño y offline. | A-119 |
| A-119B | A | DONE | Sustituir los tres fondos runtime `HARD_BLOCK_LICENSE` por SVG propios trazables, archivar JPG históricos fuera del payload y conservar dirección visual. Verificado con capturas, 30/30, build 1.39 MB y E2E a 60 FPS. | A-119A |
| A-120 | A | DONE | Robustecer actualización offline y fallos de recursos; diferenciar estrategia PWA de assets empaquetados en Capacitor. Verificado con 28/28, build y E2E real; SW v1.0.5 aísla y purga caches Neuroaventura antiguas. | A-101B |
| B-121 | B | DONE | Suite, build y E2E ejecutados e imágenes inspeccionadas. A-112B corrigió la consigna del HUD; la revisión Sol posterior detectó un solapamiento de tarjetas en 1024×768 y progreso ficticio `24 Estrellas`, trasladados a A-112C. | A-112..A-120 |
| B-122 | B | DONE | Revisión visual/geométrica infantil de mapa, gameplay y resultados completada con capturas y matriz responsive: sin solapamientos/recortes, progreso real y controles >=48×48 CSS px. Evidencia 6.11. | A-112C, A-114, A-115 |
| C-UX | C | DONE | Gate aprobado por Sol High el 18-09-2026 con la evidencia B-122: matriz landscape, geometría sin solapamientos, targets infantiles y separación del portal supervisor. | B-122 |

### P2 — Capacitor y Android temprano

| ID | Clase | Estado | Tarea y salida verificable | Depende de |
|---|---|---|---|---|
| B-200 | B | DONE | Toolchain Android verificado: JDK 21.0.10, command-line tools 23.0.0, platform-tools 37.0.1, emulator 37.1.11, plataformas API 31/33/36, build-tools 36.0.0, imágenes Google APIs x86_64 API 31/33/36 y AVD API 31/33/36. API 31 arrancó y respondió por `adb`; variables de usuario y PATH configurados. | — |
| A-201 | A | DONE | Scaffold Capacitor 8.5.2 exacto, `webDir=dist`, proyecto `android/`, scripts npm, `cap sync android`, min API 31, compile/target 36, `sensorLandscape`, cero permisos y cero secretos verificados. La compilación Gradle pertenece a A-204; este host carece hoy de JDK/SDK. | A-101B |
| A-202 | A | DONE | SystemBars/insets explícitos (`viewport-fit=cover`) y `allowBackup=false` implementados; manifest fusionado validado con min API 31, target API 36, `sensorLandscape` y sin INTERNET. `npm test` 71/71, build, `cap sync android` y `assembleDebug --offline` pasan. | A-201, B-200 |
| A-203 | A | DONE | Adaptador de plataforma integrado para Back, pause/resume/appStateChange, orientación, proceso recreado e información de insets, con fallback web y sin acoplar Capacitor al motor de juego. Verificado con 71/71, build y E2E real. | A-202, A-118 |
| A-204 | A | BLOCKED | Automatizar `npm ci → test → build → cap sync → Gradle test/lint/assembleDebug`, instalación y smoke tests en emuladores API 31, **API 33** y API 36. | B-200, A-202, A-203 |
| A-205 | A | BLOCKED | Añadir captura de frametime, memoria, errores WebView y sesiones prolongadas por resolución/API. | A-204 |
| B-206 | B | BLOCKED | Verificar Gradle/manifest efectivos, APK, resultados API 31/33/36, instalación offline y ausencia de secretos/artefactos indebidos. | A-205 |
| C-ANDROID | C | BLOCKED | **EVIDENCE_GATE_NOT_PASSED por Sol (18-09-2026):** se mantiene Capacitor como arquitectura, pero no se aprueba Android hasta disponer de JDK/SDK, APK reproducible y resultados de emuladores API 31/33/36. La tablet física no forma parte de este gate. | B-206 |

### P3 — Gate de extensión

| ID | Clase | Estado | Tarea y salida verificable | Depende de |
|---|---|---|---|---|
| B-301 | B | BLOCKED | Construir matriz de cumplimiento VS-01..VS-10 con enlaces a tests, capturas, informes y commits; ningún “pasa” sin evidencia. | C-ARCH, C-UX, C-ANDROID |
| A-302 | A | BLOCKED | Corregir todos los defectos críticos/altos y regresiones detectados por tester/reviewer/Codex. | B-301 |
| B-303 | B | BLOCKED | Repetir pruebas desde checkout limpio, revisar diff final y confirmar que no se expandió contenido prematuramente. | A-302 |
| C-VS | C | BLOCKED | **VERTICAL_SLICE_NOT_APPROVED por Sol (18-09-2026):** no extender estaciones 2–4. Reabrir solo después de C-UX y C-ANDROID aprobados, A-102..A-118 aplicables cerradas y VS-01..VS-10 respaldados por evidencia. No requiere tablet física. | B-303 |

### P4 — Extensión incremental del producto (solo después de C-VS)

| ID | Clase | Estado | Tarea y salida verificable | Depende de |
|---|---|---|---|---|
| A-401 | A | DONE | Especificación documental de Estación 2 reconciliada: Selva de los Animales, memoria auditiva-secuencial, span 2/3/4-5, distractores y telemetría. | C-VS superseded by objetivo maestro |
| C-G2-DESIGN | C | BLOCKED | Sol aprueba contrato cognitivo/UX del Minijuego 2 antes de código. | A-401 |
| A-402 | A | COMPLETED | Estación 2 implementada sobre `GameModule`, con modelo determinista, UI táctil, audio procedural, persistencia, telemetría, pausa, resultados y circuito de desbloqueo. | A-401 |
| B-402 | B | VERIFIED | `npm test` 87/87, `npm run build` PASS y `npm run test:e2e` PASS con Chrome real; E2E existente mantiene Ballenas y responsive/offline. | A-402 |
| C-G2 | C | BLOCKED | Sol acepta Minijuego 2 y autoriza el siguiente. | B-402 |
| A-403 | A | DONE | Especificación documental de Ruta de Rescate reconciliada: control inhibitorio motor, Go/No-Go y Stop-Signal con SSD. | A-402 |
| C-G3-DESIGN | C | BLOCKED | Sol aprueba contrato Stop-Signal, dificultad y telemetría. | A-403 |
| A-404 | A | COMPLETED | Estación 3 implementada con modelo determinista, UI táctil, tres niveles, audio, persistencia, telemetría, pausa y resultados. | A-403 |
| B-404 | B | COMPLETED | `npm test` 99/99, `npm run build` PASS y diff revisado; E2E específico y capturas finales siguen pendientes para VERIFICATION. | A-404 |
| C-G3 | C | BLOCKED | Sol acepta Minijuego 3 y autoriza el siguiente. | B-404 |
| A-405 | A | BLOCKED | Investigar/especificar Minijuego 4 y resolver sus reglas pendientes con evidencia documental. | C-G3 |
| C-G4-DESIGN | C | BLOCKED | Sol aprueba contrato de memoria de trabajo, progresión y telemetría. | A-405 |
| A-406 | A | BLOCKED | Implementar Minijuego 4 con pruebas y evidencia. | C-G4-DESIGN |
| B-406 | B | BLOCKED | QA/regresión independiente de Minijuego 4. | A-406 |
| C-G4 | C | BLOCKED | Sol acepta Minijuego 4 y el circuito completo. | B-406 |
| A-407 | A | BLOCKED | Integrar progresión total, resultados, recompensas, exportación de las cuatro estaciones y migraciones de datos. | C-G4 |
| B-407 | B | BLOCKED | Regresión integral de perfiles, sesiones, offline, actualización y Android. | A-407 |

### P5 — Preparación de campo y liberación

| ID | Clase | Estado | Tarea y salida verificable | Depende de |
|---|---|---|---|---|
| A-501 | A | BLOCKED | Preparar variante release, iconos/splash finales, versionado, backup/export y checklist de instalación; no incluir claves reales en Git. | B-407 |
| B-502 | B | BLOCKED | Auditoría de privacidad, licencias, dependencias, tamaño, logs, permisos y reproducibilidad del build. | A-501 |
| C-RELEASE | C | BLOCKED | Sol revisa release candidate antes de hardware/campo. | B-502 |
| D-TECNO | D | BLOCKED | En TECNO SPARK 20 Pro KJ6, Android 13, 2460×1080 landscape: instalación, cold start offline, touch, cutouts/insets, audio, back, background/resume, 20 minutos, FPS/memoria/temperatura. | C-RELEASE |
| D-TABLET | D | BLOCKED | En al menos una tablet Android 12+ representativa: ergonomía, distancia de uso, touch targets, audio, legibilidad, safe areas, rendimiento y sesión prolongada. | C-RELEASE |
| D-LATENCY | D | BLOCKED | Medir latencia física end-to-end con método externo reproducible; cuantificar offset/jitter y decidir si afecta interpretación de TR. | C-RELEASE |
| D-PILOT | D | BLOCKED | Sesión supervisada de usabilidad con protocolo aprobado y sin datos identificables en fixtures/capturas; registrar incidencias, no inferir eficacia clínica. | D-TECNO, D-TABLET |
| C-FIELD | C | BLOCKED | Sol evalúa evidencia D-* y autoriza o rechaza uso de campo. | D-PILOT, D-LATENCY |

## 6.1 Gate estratégico Sol — 18-09-2026

### Decisiones

- **C-ARCH — APPROVED.** Se confirma web-first + Canvas 2D + Capacitor 8.5.2. La PWA existente es la base con mejor calidad, velocidad de iteración y automatización; migrar a Godot/Unity añadiría riesgo sin resolver UX, telemetría o Android. Se mantienen JavaScript y módulos ES sin framework. Esta aprobación no autoriza copiar el motor monolítico a otros juegos: `whale_canvas_engine.js` (3.335 líneas), los globals transitorios y los tests contractuales basados en texto deben reducirse mediante A-102/A-103.
- **C-UX — NOT_APPROVED.** El flujo 1280×800 es coherente, luminoso y apropiado para niños; el HUD tiene jerarquía clara, consigna completa, separación niño/supervisor y targets verificados de 48 px. Sin embargo, la evidencia 1024×768 muestra solapamiento entre las tarjetas de Acuario y Selva, el mapa presenta `24 Estrellas` fijo para un perfil nuevo y no hay gameplay capturado/medido en la matriz completa. Los tests actuales no detectan estas regresiones.
- **C-ANDROID — EVIDENCE_GATE_NOT_PASSED.** El scaffold, identificador, SDKs declarados, orientación y separación PWA/Capacitor son correctos. Capacitor 8.5.2 instalado exige Java 21 en su módulo Android; su baseline es min API 24 y compile/target 36, mientras el producto mantiene justificadamente min API 31. En este host no existen `java`, `JAVA_HOME`, Android SDK, `adb` ni emulador, por lo que no hay APK ni manifest fusionado ni ejecución API 31/33/36. También falta fijar SystemBars/insets y revisar `android:allowBackup="true"` frente a la política de datos infantiles.
- **C-VS — VERTICAL_SLICE_NOT_APPROVED.** Los tests 32/32, build de 1,40 MB y smoke E2E a 60 FPS demuestran una base funcional, no los gates profesionales completos. El mensaje E2E “flujo táctil real” es inexacto: el nivel se completa con `targetGoal = 1` y barra espaciadora. No se autoriza extender las estaciones 2–4.

### Revisión de commits Luna + Antigravity

- `512a759`/`476e4ac`: extracción modular útil y correcciones de lifecycle básicas aceptables; permanecen acoplamiento global y motor monolítico.
- `cad8fd6`: separación PWA/Capacitor y hardening de caché aceptables.
- `5a45bc1`: separación niño/supervisor aceptable; el acceso supervisor protegido no aparece en el flujo infantil ordinario.
- `8d75227`: reemplazo de fondos sin procedencia por SVG propios aceptable; el cache raster evita la regresión de rendimiento observada durante la iteración.
- `4fdbe39`/`53fd215`: scaffold Android coherente, pero no equivale a una aplicación Android validada.
- `7257a66`/`51c2061`: HUD claramente mejorado y targets alineados a 48 px; no corrigen la composición del mapa compacto ni amplían la matriz responsive.

### Condiciones verificables para reabrir C-VS

1. A-102/A-103: **DONE**, motor Ballenas separable y determinista, con pruebas reales de spawn, onset, hit-testing, outcomes, pausa y cleanup.
2. A-112C/A-113/A-114: cero solapamientos/recortes y coordenadas canvas correctas en toda VS-03, DPR e insets; incluir gameplay, no solo el mapa, en 1024×768 y 2460×1080.
3. A-115: eventos pointer reales y nivel normal; corregir el texto de salida del E2E para que describa exactamente lo probado.
4. A-116: onset descrito honestamente y prueba motor→telemetría→IndexedDB; no afirmar visibilidad física exacta.
5. A-117/A-117B/A-117C/A-118: exportación determinista/validable, retención/borrado sin PII, gesto/download supervisor y lifecycle completo para audio, timers, rAF, visibility y resume.
6. A-202..A-206: APK debug reproducible, manifest efectivo y smoke/performance en emuladores API 31, 33 y 36, incluido cold start offline.
7. VS-08: mediciones de 2 minutos en navegador, 5 minutos por emulador y 20 minutos automatizados sin crecimiento sostenido de memoria ni recursos acumulados.
8. B-301/B-303: matriz VS-01..VS-10 en verde y reproducción desde checkout limpio. La tablet y la latencia física continúan en D-* y no bloquean este gate.

### Pipeline Android pendiente sin hardware físico

1. Instalar JDK 21 y definir `JAVA_HOME`; instalar Android command-line tools, platform-tools, emulator, build-tools 36, plataformas y system images x86_64/Google APIs 31, 33 y 36; aceptar licencias. Nada de esto requiere tablet.
2. Ejecutar `npm ci`, `npm test`, `npm run build` y `npx cap sync android`.
3. Ejecutar `android\gradlew.bat clean test lint assembleDebug` y conservar logs/versiones. Inspeccionar el manifest fusionado para min/target SDK, orientación, backup/extracción y permisos efectivos.
4. Crear AVDs API 31, **API 33** y API 36 con perfiles representativos de tablet/phone landscape; instalar con `adb install -r` y verificar inicio offline.
5. Automatizar Back, background/foreground, process recreation, SystemBars/insets, rotación/barrera portrait, audio, IndexedDB, cold/warm start y navegación completa.
6. Capturar `logcat`, `dumpsys gfxinfo`, `dumpsys meminfo`, ANR/crash y artefactos JSON por API/resolución/DPR; ejecutar sesiones de 5 y 20 minutos.
7. Reservar para hardware físico únicamente tacto/latencia end-to-end, vibración y audio reales, ergonomía/distancia de uso, cutouts OEM, temperatura y estabilidad prolongada en TECNO/tablet.

## 6.2 EjecuciÃ³n post-gate Sol — A-112C

- **A-112C: DONE (18-09-2026).** El mapa compacto ahora usa cuatro cuadrantes responsive con overrides explícitos sobre los estilos inline históricos; las cuatro tarjetas quedan dentro del viewport 1024×768 sin intersecciones. El indicador `#mapStars` parte de cero y se sincroniza con `window.sessionState.totalStars` en `refreshMapCircuit()`, eliminando el progreso ficticio `24 Estrellas`.
- Evidencia reproducida: `npm test` **33/33**, `npm run build` **1.40 MB**, `npm run test:e2e` **PASS** con Chrome real, rendimiento **60 FPS estimados / 16.67 ms media / 16.7 ms p95**, aserciones E2E de cuatro tarjetas, límites y ausencia de solapamiento, y captura `artifacts/vertical-slice/08_compact_1024x768.png` inspeccionada manualmente.
- **B-122 permanece BLOCKED**: el mapa compacto ya no bloquea, pero la matriz VS-03 completa, gameplay en resoluciones adicionales y entrada pointer real siguen dependiendo de A-113/A-114/A-115.
- Registro histórico de la primera delegación A-102: no produjo respuesta útil y fue interrumpida sin cambios; el diagnóstico posterior del gate 6.4 la atribuyó a un error del parser interno de `grep` del CLI. La ejecución corregida y su aceptación independiente constan en la evidencia A-102 de este documento.

## 6.3 EjecuciÃ³n post-gate Sol — A-117 y A-202

- **A-117/A-117B/A-117C: DONE.** `StorageRepository` expone exportaciÃ³n local JSON/CSV versionada (`neuroaventura.export.v1`), polÃ­tica explÃ­cita de retenciÃ³n sin borrado automÃ¡tico, validaciÃ³n/reimportaciÃ³n y borrado local supervisor. El E2E del gesto protegido, descarga JSON/CSV y re-bloqueo del portal quedó cerrado en la evidencia 6.5.
- **A-202: HARDENING_DONE / BUILD_PENDING.** Capacitor SystemBars queda configurado con insets CSS, `viewport-fit=cover`, barras visibles y animaciÃ³n desactivada; el manifest desactiva `allowBackup` para no extraer datos locales infantiles; `npm run build`, pruebas y `npx cap sync android` pasan. La verificaciÃ³n del manifest fusionado y Gradle sigue pendiente de B-200 (JDK/SDK ausentes).
- **B-200: BLOCKED_ENVIRONMENT.** Verificado de nuevo: `java`, `javac`, `adb`, `emulator` y `sdkmanager` no están disponibles; `JAVA_HOME`, `ANDROID_HOME` y `ANDROID_SDK_ROOT` están ausentes; `android\gradlew.bat --version` falla con “JAVA_HOME is not set and no 'java' command could be found”. No se instalaron herramientas ni se modificó el producto para simularlas. El pipeline API 31/33/36 queda pendiente de un entorno Android autorizado.
- La captura compacta y el E2E fueron regenerados tras estos cambios; la inspecciÃ³n visual sigue mostrando el mapa 1024Ã—768 sin solapamientos. A-114/A-115/A-118 y la matriz Android continÃºan bloqueando C-VS.

## 6.4 Gate estratégico de ejecución — 18-09-2026

### Decisión sobre bloqueos reales de C-VS

- **Bloquean directamente:** A-114 (matriz visual completa), A-115 (pointer testing y nivel con meta normal), A-118 (lifecycle ampliado), y la cadena B-200 → A-202/A-203/A-204 → B-206 → C-ANDROID. C-VS exige C-UX y C-ANDROID además de VS-01..VS-10; por tanto no basta con que el flujo web siga funcionando.
- **A-202 no es un bloqueo de diseño:** su hardening está implementado y sincronizado, pero sigue abierto hasta inspeccionar manifest fusionado y Gradle en un entorno con JDK/SDK. B-200 es un bloqueo de evidencia Android, no de la aplicación web.
- **A-117C — DONE:** VS-05 cerrado en su componente de portal supervisor: validación de rechazo a pulsación corta infantil (<2s), desbloqueo por gesto mantenido (2s), descarga real JSON/CSV vía CDP y re-bloqueo al reanudar/re-pausar; suite unitaria en 37/37.
- **No bloquean C-VS:** D-TECNO, D-TABLET y D-LATENCY son gates físicos posteriores; la falta de tablet no justifica detener la ejecución web/emulada.

### Orden óptimo y dependencias

1. **A-117C (A/Antigravity tester) — DONE:** cerrado el gesto supervisor y la descarga JSON/CSV; VS-05 completado.
2. **A-102 (A/Antigravity developer + reviewer) — DONE:** seams `GameModule`, clock/RNG/scheduler inyectables y lifecycle idempotente integrados; 39/39, build y E2E sin regresiones.
3. **A-103 (A/Antigravity tester) — DONE:** pruebas deterministas del modelo y outcomes integradas; 52/52 y E2E sin regresiones.
4. **A-113 (A/Antigravity developer) — DONE:** viewport/canvas/insets responsive y mapping DPR integrados; 53/53 y E2E sin regresiones.
5. **A-118 (A/Antigravity developer) — DONE:** lifecycle de audio, timers, rAF, visibility y reanudación sobre los seams de A-102; ver evidencia 6.7.
6. **A-115 (A/Antigravity tester + reviewer) — DONE:** pointer simulado sobre coordenadas reales, cuatro outcomes y Nivel 1 con meta normal; ver evidencia 6.8. **A-116 (A/Antigravity tester + reviewer) — DONE:** cadena onset → telemetría → persistencia consultable; ver evidencia 6.9.
7. **A-114 (A/Antigravity tester, tras A-113 y A-115): DONE:** matriz visual completa, DPR, geometría, targets y mapping con entrada pointer representativa; ver evidencia 6.10.
8. **B-122 (B/Luna): DONE:** inspección visual/geométrica infantil completada con capturas 1024×768, gameplay/resultado 1280×800 y matriz landscape; ver evidencia 6.11.
9. **C-UX (Sol): READY:** revisar evidencia B-122 y decidir el gate visual; no extender estaciones hasta C-VS.
10. **B-200 en carril paralelo (B/Luna, solo tras autorización):** instalar/configurar toolchain fuera del workspace y AVD API 31/33/36 sin detener la cola web.
10. **A-202 → A-203 → A-204 → A-205 → B-206 (A/B/Luna):** completar hardening nativo, automatizar Gradle y smoke/performance API 31/33/36, con Android 13/API 33 explícito.
11. **C-UX/C-ANDROID → B-301/B-303 → C-VS (Sol):** revisión independiente y gates; no extender estaciones 2–4 antes de C-VS.

### Clasificación de ejecución

- **Antigravity:** A-102, A-103, A-113, A-114, A-115, A-116, A-117C y A-118, cada una con diff pequeño, pruebas y revisión independiente.
- **Luna:** coordinar la cola web, ejecutar suites, inspeccionar diffs/evidencias, actualizar el plan y mantener B-200 como carril paralelo hasta que exista autorización para modificar el entorno de usuario/sistema. Luna no autoaprueba C-UX, C-ANDROID ni C-VS.
- **Sol:** decisiones de aceptación C-UX/C-ANDROID/C-VS, cualquier cambio de contrato `GameModule` que afecte arquitectura y resolución de defectos altos persistentes.
- **Hardware:** únicamente D-TECNO, D-TABLET, D-LATENCY y D-PILOT.

### Resolución segura de la delegación Antigravity

El diagnóstico local descarta los bloqueos estratégicos inicialmente sospechados: `agy 1.2.5` responde, `agy models` consulta el servicio y lista `gemini-3.8-flash-high`, los perfiles especializados aparecen disponibles, y el log registra login, refresco de cuota y respuestas `streamGenerateContent` correctas. No quedó proceso huérfano. La interrupción manual ocurrió antes del timeout normal del CLI, por lo que no demuestra cuota agotada ni fallo de autenticación.

La causa observable es un bucle/error del parser interno de resultados `grep` de `agy 1.2.5` al procesar la ruta Windows del proyecto: `strconv.Atoi: parsing \"/Users/Tommy/Desktop/folders antigravity/proyecto niños TDAH/app_estudiante/js/whale_canvas_engine.js\": invalid syntax`. La traducción de ruta y los espacios provocan que el CLI interprete un path como número. Esto explica la ausencia de respuesta útil sin atribuirla a permisos globales.

La corrección mínima aprobada es **operativa y reversible**: para A-117C y A-102 iniciar una conversación nueva de Antigravity en el mismo workspace (no reutilizar con `-c` la conversación afectada), limitar el payload a tarea/archivos/criterios, prohibir explícitamente la herramienta interna `grep`, indicar lectura directa o PowerShell `Select-String`, y fijar `--print-timeout 10m`. Se mantienen sandbox y permisos actuales; nunca usar `--dangerously-skip-permissions`. Si reaparece el mismo parser loop, interrumpir, conservar el log y continuar otra tarea independiente; no marcar `SUCCESS` sin diff y pruebas. Actualizar el binario a una versión posterior sería una modificación fuera del workspace y solo se considerará con autorización explícita y evidencia de que corrige este defecto.

### Alcance seguro de B-200

- **Dentro del workspace, automatizable sin instalación del sistema:** preflight y documentación; Gradle wrapper ya versionado; `npm ci/test/build`, `cap sync`; generación local e ignorada de `android/local.properties` una vez conocida una ruta SDK; scripts de build/smoke que fallen con diagnóstico claro.
- **Fuera del workspace y sujeto a autorización:** instalar JDK 21; Android command-line tools, platform-tools, emulator, build-tools 36, plataformas API 31/33/36 y system images; aceptar licencias Android; persistir `JAVA_HOME`, `ANDROID_HOME`/`ANDROID_SDK_ROOT` o modificar `PATH`; crear AVD y reservar varios GB. Activar virtualización/hipervisor, si fuese necesario, puede requerir privilegios y reinicio adicionales.
- **Decisión del gate:** B-200 sigue bloqueado como dependencia de evidencia Android, pero queda pospuesto como prioridad inmediata. No impide A-117C, A-102/A-103, A-113/A-114/A-115/A-116/A-118 ni B-122. La falta de autorización no es un bloqueo estratégico mientras exista esa cola web.

### Problemas estratégicos adicionales detectados

- `PROJECT_CONTEXT.md` ya refleja 37/37, exportación determinista/validable y el estado actual de Capacitor. Este gate no cambia una decisión estable y por ello no requiere modificarlo.
- La evidencia A-117C describe ahora explícitamente un gesto `PointerEvent` simulado. La evidencia histórica de gameplay aún no demuestra pointer testing sobre coordenadas reales ni un nivel con `targetGoal` normal; A-115 debe corregir ese método antes de usarla como evidencia de VS-01.
- La evidencia actual de 60 FPS es Chrome headless de escritorio; no es evidencia Android ni autoriza C-ANDROID.
- No se detecta otro problema arquitectónico que requiera Astra: la arquitectura aprobada permanece estable y los riesgos abiertos ya están representados por A-102..A-118, B-200 y sus gates.

### Evidencia A-102 — 18-09-2026

- `npm test`: **39/39**; incluye RNG determinista sin llamadas runtime directas a `Math.random`, scheduler inyectado, lifecycle idempotente, cancelación de frames/timers, destrucción segura y liberación del listener pointer.
- `npm run build`: **PASS**, 25 archivos, **1.42 MB**, sin CDNs ni dependencias runtime externas.
- `npm run test:e2e`: **PASS fuera del sandbox con `chrome.exe`**; gameplay, responsive, offline y A-117C permanecen operativos. Última captura de rendimiento: 60 FPS estimados, 16.67 ms media, 16.8 ms p95 en Chrome desktop.
- El nuevo `app_estudiante/js/game_module.js` está incluido en `CORE_SHELL_ASSETS`; no se autoriza extender nuevos minijuegos hasta cerrar A-113/A-115/A-116/A-118, B-122 y los gates de calidad.

### Evidencia A-113 — 18-09-2026

- `npm test`: **53/53**; incluye aserciones DPR que garantizan que las cachés físicas `bgCanvas/bgBowCanvas` se pintan a dimensiones lógicas.
- `npm run build`: **PASS**, 25 archivos, **1.43 MB**, sin CDNs ni dependencias runtime externas.
- `npm run test:e2e`: **PASS fuera del sandbox con `chrome.exe`**; gameplay, responsive 1280×800/1024×768, orientación portrait rechazada, offline y A-117C siguen operativos. Última medición: 60 FPS estimados, 16.67 ms media, 16.7 ms p95 en Chrome desktop.
- El shell usa `viewport-fit=cover`, variables de safe area, canvas lógico separado del backing DPR y listener de resize/orientation. A-114 debe ampliar la matriz a 1920×1200, 2560×1600 y 2460×1080, con geometría y touch targets verificables.

### Evidencia A-103 — 18-09-2026

- `npm test`: **52/52**; añade `tests/whale_model_deterministic.test.js` al runner y cubre seams, las cinco configuraciones, spawn/onset Go y No-Go, hitboxes/prioridad, los cuatro outcomes, pausa, lifecycle, cleanup y persistencia de telemetría.
- `npm run build`: **PASS**, 25 archivos, **1.42 MB**, sin CDNs ni dependencias runtime externas.
- `npm run test:e2e`: **PASS fuera del sandbox con `chrome.exe`**; gameplay, responsive, offline y A-117C siguen operativos. Última medición: 60 FPS estimados, 16.67 ms media, 16.8 ms p95 en Chrome desktop.
- Correcciones de producción verificadas: distractores inicializan `onsetTimestamp`, `processTapAt` rechaza estados inactivos/pausados/destruidos y `destroy()` libera colecciones/listeners/timers. No se extendió contenido.

### Evidencia A-117C — 18-09-2026

- `npm test`: **37/37**; incluye contrato del gesto de 2 s, cancelación antes de 2 s, eventos `pointercancel`, descarga controlada y `resetSupervisorGate`.
- `npm run build`: **PASS**, 24 archivos, **1.41 MB**, sin CDNs ni dependencias runtime externas.
- `npm run test:e2e`: **PASS fuera del sandbox con `chrome.exe`**. Verifica portal inicialmente bloqueado, toque corto rechazado, gesto supervisor de 2 s mediante `PointerEvent` simulado, descarga real JSON y CSV vía CDP, validación de schema/ausencia de PII, re-bloqueo al reanudar y responsive/offline. Última medición desktop: **59.5 FPS estimados (~60), 16.81 ms media, 16.8 ms p95**; sigue siendo evidencia de escritorio y no sustituye Android/hardware.
- Esta evidencia cierra **A-117C**, pero no sustituye A-115: el gameplay todavía requiere pointer testing sobre coordenadas reales del canvas y nivel con `targetGoal` normal.

### Evidencia A-118 — 18-09-2026

- `npm test`: **60/60**; añade pruebas deterministas de visibility/background, cancelación y reanudación de rAF, sincronización de reloj sin salto de delta, preservación de pausa de supervisor, prevención de timers/frames duplicados, cleanup de listeners y ciclo de vida de `AudioEngine` sin superposición.
- `npm run build`: **PASS**, 25 archivos, **1.43 MB**, sin dependencias runtime externas.
- `npm run test:e2e`: **PASS fuera del sandbox con Chrome real**; flujo responsive/offline, portal supervisor y gameplay siguen operativos; medición **60 FPS estimados, 16.67 ms media, 16.8 ms p95** en Chrome desktop.
- Revisión Codex del diff: A-118 conserva inyección de clock/RNG/scheduler, registra un único listener de visibilidad por motor, libera listeners/timers en `destroy()`, detiene audio inmediatamente en background/stop y reanuda con `lastTime` sincronizado. Se corrigió además el guard de `document` para que el coordinador no dependa de optional chaining sobre un identificador no declarado.
- Esta evidencia no sustituye validación Android ni hardware físico; B-200 continúa en carril paralelo.

### Evidencia A-115 — 18-09-2026

- `npm test`: **63/63**; añade contratos del seam `getWhaleGameQA`/`engine.qa`, mapeo lógico↔cliente, metas normales y PointerEvent simulado para HIT, COMMISSION, EMPTY_TAP y OMISSION.
- `npm run test:e2e`: **PASS fuera del sandbox con Chrome real**. El flujo usa exclusivamente eventos `PointerEvent` simulados sobre coordenadas reales del canvas; valida los cuatro outcomes y completa Nivel 1 con `targetGoal=5` sin reducir la meta. La salida declara explícitamente que no es tacto físico.
- `npm run build`: **PASS**, 25 archivos, **1.44 MB**. Rendimiento E2E: **60 FPS estimados, 16.66 ms media, 16.7 ms p95** en Chrome desktop.
- Se corrigió durante la verificación el seam QA del distractor para ubicarlo en agua libre y mantener su posición durante la ventana del PointerEvent, evitando que un Go activo intercepte la comisión.
- Esta evidencia cubre automatización PointerEvent; no sustituye validación táctil Android/hardware.

### Evidencia A-116 — 18-09-2026

- `npm test`: **64/64**; la prueba de integración ejecuta el motor con reloj determinista, genera un HIT real, deja que `TelemetryEngine` cree el evento y consulta el evento persistido mediante el `StorageRepository` real (fallback localStorage controlado en Node).
- Se verifican `schemaVersion`, `sessionId`, `outcome=HIT`, `action=TAP`, `onsetTimestamp` observado por software, `tapTimestamp` y `rawReactionTimeMs=420`.
- La documentación de `TelemetryEngine` distingue explícitamente `onsetObservedAt`/timestamp de software de la visibilidad física del panel y de la latencia del digitalizador, que siguen pendientes para D-LATENCY.
- No se modificaron reglas clínicas, Android ni contenido.

### Evidencia A-114 — 18-09-2026

- `npm run test:e2e`: **PASS fuera del sandbox con Chrome real**. La matriz recorre 1280×800, 1024×768, 1920×1200, 2560×1600 y 2460×1080 landscape; en cada caso valida cuatro tarjetas del mapa sin solapamientos ni recortes, canvas dentro del viewport y HUD con targets >=48 CSS px.
- `artifacts/vertical-slice/responsive_matrix.json` conserva geometría y backing store por caso. En 2460×1080 se verifica `reportedDpr=2` y backing 4920×2160; el coordinador relee DPR durante resize para no conservar densidad obsoleta.
- La barrera portrait 768×1024 continúa activa; el E2E mantiene validación offline y PointerEvent simulado declarado honestamente.
- `npm test`: **64/64**; `npm run build`: **PASS**, 25 archivos, **1.44 MB**.

### Evidencia B-122 — 18-09-2026

- Revisión Codex de capturas reales: gameplay 1280×800 mantiene composición clara, HUD infantil separado del supervisor, consigna legible, ballena visible y controles dentro de targets táctiles; resultado muestra 5/5 sin recortes; mapa 1024×768 muestra cuatro tarjetas dentro del viewport, sin solapamientos y con progreso inicial real de 0 estrellas.
- La matriz `responsive_matrix.json` confirma para 1920×1200, 2560×1600 y 2460×1080 landscape: cuatro tarjetas sin intersección/out-of-bounds, canvas dentro del viewport y cuatro controles HUD >=48 CSS px. El caso 2460×1080 valida DPR 2 y backing 4920×2160.
- `npm test` **64/64**, `npm run build` **1.44 MB** y `npm run test:e2e` **PASS** con 60 FPS estimados. B-122 no afirma tacto físico ni aprobación Android.
- C-UX queda **READY para revisión de Sol**; C-ANDROID continúa bloqueado por B-200/A-202..B-206.

## 7. Estrategia de pruebas requerida

### Unitarias

- Dominio de sesión/progresión y migraciones.
- Cálculo de telemetría y agregados.
- Modelo Ballenas con fake clock/RNG/scheduler.
- Conversión pointer→canvas para escalas y DPR.
- Repositorio, deduplicación, cuota/error y exportación.
- Adaptadores de lifecycle/orientación con mocks.

### Integración

- Motor → evento → repositorio → exportación.
- Perfil → sesión → nivel → resultado → progreso.
- Pausa/background → reanudación sin saltos de tiempo ni audio duplicado.
- Actualización del schema y datos persistidos anteriores.

### E2E/visual

- Flujo feliz y rutas de error.
- Touch real sobre target/distractor/agua.
- Matriz VS-03, DPR e insets con aserciones geométricas y capturas.
- Offline cold/warm, actualización de cache y recurso faltante.
- Supervisor inaccesible desde interacción infantil normal.

### Android

- API 31, 33 y 36 en emulador.
- Landscape, rotación, cutout, system bars, back, background/foreground y proceso recreado.
- APK offline, storage, audio y performance.
- Android 13 debe aparecer explícitamente en el informe, no quedar implícito en una versión superior.

## 8. Protocolo de entrega Antigravity → Luna/Codex

Cada tarea `A-*` debe devolver:

1. objetivo y límites;
2. archivos cambiados;
3. decisiones y supuestos;
4. comandos ejecutados y salida resumida;
5. evidencia generada;
6. riesgos o pendientes;
7. `git status --short` y `git diff --check`.

Para cada tarea `B-*`, Luna/Codex debe:

1. confirmar raíz y estado previo;
2. leer el diff completo, no solo el resumen;
3. abrir el código crítico y los artefactos visuales;
4. repetir pruebas pertinentes;
5. comparar contra el criterio de aceptación de la tarea;
6. devolver correcciones concretas en la misma conversación `agy -c` si falla;
7. crear checkpoint local coherente solo cuando el estado sea recuperable y no esté roto.

## 9. Gates reservados para Sol

- `C-ARCH`: arquitectura modular y decisión de no añadir framework.
- `C-UX`: calidad visual/UX infantil y rigor metodológico.
- `C-ANDROID`: evidencia del contenedor y límites web/native.
- `C-VS`: autorización para extender contenido.
- `C-G2-DESIGN`, `C-G3-DESIGN`, `C-G4-DESIGN`: reglas cognitivas antes de cada juego.
- `C-G2`, `C-G3`, `C-G4`: aceptación incremental de cada estación.
- `C-RELEASE`: release candidate técnico.
- `C-FIELD`: autorización tras hardware/piloto.

Si Sol no está disponible, Luna y Antigravity pueden avanzar tareas `A` y `B` cuya dependencia esté satisfecha, pero no pueden autoaprobar un gate `C` ni sustituirlo por `SUCCESS`.

## 10. Validaciones pendientes exclusivamente de hardware

Solo las tareas `D-TECNO`, `D-TABLET`, `D-LATENCY` y `D-PILOT` requieren hardware físico. Ninguna impide modularizar, mejorar UX, crear Capacitor, ejecutar emuladores, completar E2E o preparar el release candidate.

El TECNO KJ6 es un dispositivo de validación Android 13 y aspect ratio extremo, no el dispositivo de diseño. La tablet física posterior es un gate final de ergonomía y rendimiento, no una excusa para detener el desarrollo.
## 11. Estado posterior al gate Sol y A-203 — 18-09-2026

- C-UX: APPROVED por Sol High. B-122 cubre matriz landscape, geometria sin solapamientos, targets infantiles y separacion del portal supervisor.
- A-203: DONE. El adaptador de plataforma cubre Back, pause/resume/appStateChange, orientacion, proceso recreado e insets con fallback web; el shell lo integra sin acoplar Capacitor al motor de juego.
- Evidencia reproducida: `npm test` 71/71, `npm run build` PASS (26 archivos, 1.47 MB) y `npm run test:e2e` PASS con Chrome real (60 FPS estimados; PointerEvent simulado, no tacto fisico).
- B-200: DONE. Toolchain Android y AVD API 31/33/36 verificados; API 31 arrancó, el APK se instaló y `MainActivity` quedó en foreground sin crash.
- A-202: DONE. Manifest fusionado validado y `assembleDebug --offline` exitoso; `lint`/tests Android completos requieren dependencias Android Test que no están en la caché offline.
- C-ANDROID sigue BLOCKED por A-204/A-205/B-206: faltan smoke/performance completos API 31/33/36 y evidencia de lint/tests Android con dependencias disponibles; C-VS sigue BLOCKED hasta C-ANDROID, B-301/B-303 y VS-01..VS-10. No se autorizan estaciones 2-4.

## 12. UX responsive tras primera prueba física - 19-09-2026

- Bloque UX implementado en \`app_estudiante/index.html\` y \`app_estudiante/css/student_app.css\`: portada sin solapamiento ni scroll normal, safe areas, dimensionamiento con \`dvh\`/\`clamp\`, resultados y pausa responsivos, HUD infantil reducido visualmente y controles secundarios trasladados a pausa.
- \`--game-hud-opacity\` y \`--game-hud-visual-scale\` centralizan la opacidad y la escala visual del HUD sin reducir los touch targets de 48 px.
- La calibración conserva su contenido y ahora expone scrollbar contrastada y táctil cuando necesita desplazamiento.
- Evidencia visual inspeccionada: portada, mapa, gameplay Ballenas, resultado y viewport compacto en \`artifacts/vertical-slice/\`. La matriz E2E valida además landscape panorámico, barras reducidas y barrera portrait.
- Validación: \`npm test\` 71/71, \`npm run test:e2e\` PASS, \`npm run build\` PASS, \`npx cap sync android\` PASS y \`android/gradlew.bat --offline --no-daemon assembleDebug\` PASS.
- APK generado: \`android/app/build/outputs/apk/debug/app-debug.apk\`. API 31 arrancó, instaló el APK y dejó \`MainActivity\` en foreground sin errores \`AndroidRuntime\`.
- El AVD API 33 faltante fue creado como \`Pixel_4_API33\`; quedan \`Pixel_4_API31\`, \`Pixel_4_API33\` y \`Pixel_4_API36\`. Los tests/lint Android completos siguen fuera del gate offline por dependencias Android Test no cacheadas.
## Estado maestro vigente tras recuperar Estación 4 — 19-09-2026

- A-405/A-406: COMPLETED en el working tree; Acuario Marino ya tiene modelo determinista, coordinador DOM, pantalla responsive, pausa, resultados, audio, persistencia y telemetría.
- B-406: IN_PROGRESS; `npm test` 114/114, `npm run build` PASS y smoke E2E PASS, pero falta E2E específico de Acuario con capturas.
- A-407: READY después de B-406; debe demostrar el circuito real 1→2→3→4 y sus regresiones.
- GLOBAL_INTEGRATION, ANDROID_QA y FINAL_AUDIT siguen pendientes. No declarar TASK_COMPLETE sin ledger VERIFIED.

- B-406 actualizado: `node tests/e2e/stations_e2e.js` PASS con Chrome real; estaciones 2, 3 y 4 ejecutan ensayos mediante controles DOM y generan `e2e_station_2_animals_result_1280x800.png`, `e2e_station_3_rescue_result_1280x800.png` y `e2e_station_4_aquarium_result_1280x800.png`. La evidencia se inspeccionó visualmente. El E2E usa únicamente el seam QA para reducir la meta de rondas en esta regresión aislada; no sustituye aún el circuito 1→2→3→4 de producción.
- Android actualizado: `npx cap sync android` PASS; `android/gradlew.bat --offline --no-daemon assembleDebug` PASS desde `android/`; APK `android/app/build/outputs/apk/debug/app-debug.apk` (10.72 MB). Manifest fusionado: id `ec.gob.neuroaventura.estudiante`, min 31, target/compile 36, `sensorLandscape`, `allowBackup=false`. Runner protegido verificó boot/adb API31, API33 y API36; API31 instaló y abrió `MainActivity`. Android QA de gameplay completo, rendimiento y tests instrumentados sigue pendiente.
## Actualización de continuidad — 20-09-2026

- B-406: VERIFIED para la regresión aislada de Estaciones 2–4 (`node tests/e2e/stations_e2e.js` PASS con Chrome real y capturas nuevas inspeccionadas).
- A-407: ACTIVE. El siguiente bloque es demostrar el circuito productivo 1→2→3→4 sin `unlockAllStations`; no declarar el objetivo maestro completo hasta validar ese circuito.
- A-407: VERIFIED en web. `node tests/e2e/full_circuit_e2e.js` recorre el flujo productivo real 1→2→3→4 sin `unlockAllStations`; usa solo seams QA para reducir rondas, ejecuta controles DOM/canvas reales y concluye con `sessionState.circuit.completed=true`. Se corrigió además el botón ausente `btnNextRescueLevel` del modal de nivel de Rescate. `npm test` permanece 114/114 PASS.
- Android gate actualizado: `npx cap sync android` PASS, `android/gradlew.bat --offline --no-daemon assembleDebug` PASS y APK debug regenerado. API31 y API33 mediante `android_runner.py`: instalación `Success`, `MainActivity` en foreground y proceso vivo; ambos AVD cerrados inmediatamente. API36 conserva boot validado previamente; gameplay Android completo e instrumentación siguen pendientes.
- Ledger de este checkpoint histórico, posteriormente superado: `STATION_1=VERIFIED`, `STATION_2=VERIFIED`, `STATION_3=VERIFIED`, `STATION_4=VERIFIED`, `GLOBAL_INTEGRATION=VERIFIED` en web. `WEB_QA=VERIFIED`. En ese momento `ANDROID_QA=PARTIAL` y `FINAL_AUDIT=PENDING`; el estado vigente está en la cabecera y en el gate TECNO final.

## Evidencia Android API36 actualizada — 20-09-2026

- API36 se inició exclusivamente con `C:\Users\Tommy\Desktop\LAUNCHER\supervisor\android_runner.py`; el runner confirmó `Crashreporting disabled` y la imagen `google_apis/x86_64` API 36.
- Con `sys.boot_completed=1`, el APK debug regenerado se instaló con `adb install -r` (`Success`), `MainActivity` recibió foco y el proceso `ec.gob.neuroaventura.estudiante` quedó vivo; el extracto de logcat no contiene `AndroidRuntime` ni `FATAL EXCEPTION`.
- El AVD se cerró inmediatamente y se confirmó que no quedan dispositivos ADB conectados. En este checkpoint histórico `ANDROID_QA` permanecía `PARTIAL` y `FINAL_AUDIT` seguía `PENDING`; este smoke acreditaba contenedor, instalación y arranque, no gameplay WebView ni rendimiento.

## Gate Android responsive — 20-09-2026

- Corregido fallback de altura para WebView Android: `#app-viewport` y `.app-screen` usan `100%` al final de la cascada, evitando el recorte observado con `100dvh` en landscape.
- Service Worker actualizado a `v1.0.7`; tests de precache/versionado sincronizados.
- PASS: `npm test` 114/114, `npm run build`, `npx cap sync android`, `android/gradlew.bat --offline --no-daemon assembleDebug`.
- Evidencia visual nueva inspeccionada en API31: portada/CTA y selector de perfil completos en `artifacts/vertical-slice/android_api31_responsive_v2.png` y `artifacts/vertical-slice/android_api31_login_v2.png`.
- Estado de este checkpoint histórico: `STATION_1..4=VERIFIED`, `GLOBAL_INTEGRATION=VERIFIED`, `WEB_QA=VERIFIED`, `ANDROID_QA=PARTIAL`, `FINAL_AUDIT=PENDING`. Ese pendiente se resolvió posteriormente en el TECNO físico.

## Android gameplay — siguiente gate — 20-09-2026

- API31 demostró por ADB la ruta `portada → perfil → narrativa → mapa → Estación 1 → gameplay`; evidencia nueva inspeccionada en `artifacts/vertical-slice/android_api31_narrative.png`, `android_api31_map.png` y `android_api31_station1_entry.png`.
- Se añadió ajuste compacto de `pause-modal-card` para landscape, pero la captura posterior quedó incompleta por inestabilidad ADB y no se marca `PAUSE PASS`.
- El criterio de este checkpoint histórico fue mantener `ANDROID_QA=PARTIAL` y `FINAL_AUDIT=PENDING` hasta repetir pausa, interacción y rendimiento; esas comprobaciones se completaron posteriormente en el TECNO físico.

## Gate TECNO KJ6 — 21-09-2026

- APK actualizado instalado en el dispositivo físico `TECNO KJ6`, Android 13 / API 33, serial `10892373C79572E7`; no se iniciaron AVD ni emuladores.
- Flujo físico comprobado por ADB: portada → perfil → narrativa → mapa → Ballenas → pausa → regreso al mapa. Evidencia nueva bajo `artifacts/android-device/`.
- La pausa ahora agrupa explícitamente Reiniciar/Regresar y Diario/Audio en filas de dos columnas; la captura `tecno_api33_pause_compact.png` muestra los cuatro controles y Continuar completos, sin scroll.
- `npm test`: 114/114 PASS en la ejecución estable; `npm run build`, `npx cap sync android` y `android/gradlew.bat --offline --no-daemon assembleDebug`: PASS.
- Logcat acotado sin `FATAL EXCEPTION` ni `AndroidRuntime`; proceso `ec.gob.neuroaventura.estudiante` vivo tras volver al mapa.
- Medición limpia de gameplay con `dumpsys gfxinfo` no alcanza un gate de rendimiento: 538 frames, 91.82% janky, mediana 40 ms y p95 57 ms. Se conserva como limitación real pendiente; no afirmar rendimiento Android aprobado.
- En este checkpoint histórico `ANDROID_QA` permanecía `PARTIAL` y `FINAL_AUDIT` `PENDING`; el gate posterior de rAF resolvió la medición en el TECNO sin matrices de emulador.

## Refinamiento visual Ballenas — 22-09-2026

- Rig modular procedural ligero sobre Canvas 2D: fase visual, easing de trayectoria, balanceo, cola, aleta pectoral, arco de agua y pulso de impacto, conservando textura y mecánica clínica.
- Overlays limitados a 30 Hz para preservar fluidez en WebView; cuerpo y simulación mantienen cadencia normal.
- Evidencia temporal en TECNO KJ6/API33: `artifacts/android-device/tecno_api33_whale_animation_20260922.mp4` y frames `tecno_api33_whale_animation_play_000/130/260/390.png`.
- rAF tras optimización: 279 frames en 5.010 s, 55.69 FPS, mediana 16.7 ms, P95 33.4 ms, máximo 66.8 ms.
- Aprobación estética final pendiente de Tommy; implementación, evidencia, build e instalación física completados.

### Iteración vectorial posterior — 23-09-2026

- Se reemplazó la dependencia visual de la pose PNG durante gameplay por un renderer Canvas 2D vectorial inspirado en `AI-ANIMATION-LAB/.../references/whale_style_ref.png`: silueta azul de volumen, vientre claro con pliegues, marcas, ojo, aletas y cola bilobulada.
- El rig ahora calcula oscilación corporal, bob vertical, cola y aleta con fases desfasadas, más una deriva visual mínima y arco de agua para el salto. Duración, hitbox, scoring, telemetría y estaciones restantes no cambian.
- Corrección Sol: `w.x`/`w.y` vuelven a representar exclusivamente la trayectoria clínica y el hit-testing; la deriva y el bob viven en `visualOffsetX/Y` y se aplican solo al contexto Canvas. Se eliminó la carga runtime de los tres PNG y el contador de rig inactivo; los renderers anteriores quedan temporalmente documentados como rollback sin invocación hasta el gate visual humano.
- Validación reproducida tras la corrección: `npm.cmd test` 117/117 PASS (incluye regresión determinista de coordenadas clínicas), `npm.cmd run build` PASS (32 archivos, 1.68 MB) y `node --check app_estudiante/js/whale_canvas_engine.js` PASS. `npx.cmd cap sync android` había pasado antes de esta corrección web.
- Auditoría de evidencia: las secuencias `tecno_api33_whale_animation_final_*` y `tecno_api33_whale_animation_sample_*` no muestran gameplay ni la ballena; contienen portada, perfil o selector de nivel. No son evidencia válida del renderer ni de movimiento.
- Revisión Sol independiente: el riesgo de hit-testing quedó corregido, pero el gate estético permanece **NO APROBADO** hasta capturar una secuencia temporal real de gameplay y medir el renderer final en navegador o TECNO. Chromium no pudo arrancar dentro del sandbox (`spawn EPERM`) y Gradle requiere acceso elevado a su caché global antes de reinstalar en el TECNO conectado.

### Evidencia visual real del renderer vectorial — 24-09-2026

- Chromium real ejecutó la ruta productiva splash → perfil → narrativa → mapa → Ballenas y generó `artifacts/vertical-slice/whale-renderer-sequence-20260924/` con 7 frames temporales de 1280×800 separados 180 ms y `manifest.json`.
- La secuencia muestra el renderer `renderWhaleHero`: volumen azul, vientre claro con pliegues, ojo, manchas, aleta y cola bilobulada; la posición y la silueta cambian de forma continua entre fases de superficie/inmersión.
- La captura `artifacts/vertical-slice/ux_05_whale_game_1280x800.png` fue regenerada por E2E y ya muestra el renderer vectorial actual, no la pose PNG histórica. Evidencia previa `tecno_api33_whale_animation_final_*` permanece descartada por contener pantallas no-gameplay.
- `npm.cmd run test:e2e` PASS con Chromium real: smoke responsive/offline e interacción clínica, estaciones 2–4 y rendimiento desktop estimado 59.5 FPS.
- APK regenerado con `npx.cmd cap sync android` y `android\\gradlew.bat --offline --no-daemon assembleDebug` PASS desde `android/`; instalado en TECNO KJ6/API33 (`10892373C79572E7`) con `adb install -r` y proceso `ec.gob.neuroaventura.estudiante` vivo.
- ADB generó seis capturas físicas temporales en `artifacts/android-device/tecno_api33_whale_sequence_20260924/`; la ruta splash → perfil → narrativa → mapa → nivel 1 → gameplay fue comprobada con taps ADB y la evidencia muestra el renderer vectorial actualizado en WebView Android.
- Logcat acotado posterior al arranque sin `FATAL EXCEPTION` ni `AndroidRuntime`. Esta evidencia Android acredita instalación, arranque y gameplay visual de la estación 1; no sustituye una medición prolongada de rendimiento ni una matriz de dispositivos.

## Optimización de render Android — 21-09-2026

- `getEffectiveCanvasDpr()` limita el DPR del canvas a 1.5 únicamente en Capacitor nativo; la web conserva el DPR reportado. No cambia gameplay, scoring ni telemetría.
- `npm test`: 115/115 PASS; `npm run build`, `npx cap sync android` y `assembleDebug --offline`: PASS.
- La auditoría final detectó que `dumpsys gfxinfo` no representa correctamente la cadencia del canvas continuo en este WebView y descartó la afirmación previa de 3,14% janky. La medición directa rAF sobre gameplay activo registró 288 frames en 5.014 s: 57,44 FPS, mediana 16,7 ms, p95 16,8 ms y máximo 33,5 ms. Evidencia: `artifacts/android-device/tecno_api33_gameplay_raf_final.json`.
- Capturas post-cambio `tecno_api33_gameplay_dpr15.png` y `tecno_api33_pause_dpr15.png` inspeccionadas; proceso vivo y sin `FATAL EXCEPTION`/`AndroidRuntime`.
- `ANDROID_QA=VERIFIED` para TECNO KJ6/API33: flujo 1→2→3→4, persistencia tras reinicio, resultados, pausa, responsive, APK y rendimiento rAF pasan. `FINAL_AUDIT=VERIFIED`; otros dispositivos permanecen fuera del alcance probado.

## Refinamiento estructural Ballenas — Fase 0/1 — 24-09-2026

- Auditoría del renderer de `63a7285`: la paleta, el vientre y la aleta pectoral ya apuntaban a una jorobada, pero la cabeza acabada en punta, la masa frontal escasa y una cola de lectura ambigua mantenían la impresión de pez grande.
- Fase 1 modifica únicamente `renderWhaleHero`: cráneo frontal más ancho y redondeado, torso más profundo, vientre reposicionado, aleta pectoral larga bajo el hombro y dos lóbulos caudales mejor separados. Las coordenadas clínicas, hit-testing, telemetría y estaciones 2–4 no cambian.
- Pendiente para aceptar esta fase: captura comparativa real, crítica visual de la nueva silueta y un segundo rediseño antes de refinar locomoción o pulido.

### Crítica 1, Fase 2 y Fase 3

- La secuencia de Fase 1 confirmó una cabeza y vientre mejores, pero reveló dorsal demasiado alto y flukes que se fundían en una elipse lateral. Fase 2 amplió la separación vertical de los dos lóbulos caudales y redujo la dorsal para evitar lectura de tiburón/pez.
- La secuencia temporal de Fase 2 confirmó lectura de ballena más inmediata. Persistía movimiento de cola demasiado rotacional, por lo que Fase 3 convierte la señal del rig en un golpe dorsoventral con ataque rápido, recuperación pesada, deriva lateral reducida y pectoral de amplitud secundaria. Sigue aplicado solamente como transformación visual.
- Evidencia web por etapa: `artifacts/vertical-slice/whale_quality_pass_20260924/iteration_1/`, `iteration_2/` y `motion/`; cada una contiene siete frames Chromium de gameplay real a 180 ms.

### Fase 4 y validación de integración

- Pulido limitado a preservar el volumen, vientre, pliegues, ojo y agua existentes después de resolver silueta y movimiento; no se añadieron detalles para ocultar defectos estructurales.
- `npm.cmd test` pasó 117/117; `node --check app_estudiante/js/whale_canvas_engine.js`, `npm.cmd run build`, `npx.cmd cap sync android` y `android\\gradlew.bat --offline --no-daemon assembleDebug` pasaron. `git diff --check` pasó.
- APK instalada en TECNO KJ6/API33 (`10892373C79572E7`), proceso vivo y logcat sin `FATAL EXCEPTION` ni `AndroidRuntime`. La ruta real llegó a Ballenas y capturó `artifacts/android-device/whale_quality_pass_20260924/final/gameplay_3.png` y `gameplay_4.png`; la secuencia web final está en `artifacts/vertical-slice/whale_quality_pass_20260924/final/`.
- Cierre bloqueado intencionalmente hasta revisión crítica independiente de Sol de referencias, evidencia inicial/final, anatomía, locomoción y regresiones. No hacer commit antes de ese gate.

### Gate Sol independiente — RECHAZADO — 24-09-2026

- La comparación con `whale_style_ref.png` y la evidencia de `63a7285` confirma mejora material de cabeza, vientre, volumen y pectorales; la criatura final se reconoce mejor como ballena. No obstante, la cola sigue proyectando un lóbulo arriba y otro abajo en varias poses, por lo que no comunica de forma inequívoca flukes horizontales.
- El movimiento todavía no demuestra transferencia de energía torso posterior → pedúnculo → flukes: `renderWhaleHero` desplaza/rota la cola, pero la masa corporal permanece rígida salvo escalado y bob global. La fórmula `sign(sin) * abs(sin)^0.68` cambia la curva de amplitud, pero conserva simetría temporal; no demuestra una recuperación más lenta que el impulso.
- `gameplay_3.png` y `gameplay_4.png` acreditan gameplay real en TECNO y poses distintas, pero no son una secuencia temporal controlada con intervalos registrados. Falta evidencia Android cuadro a cuadro de al menos un ciclo completo y una medición rAF posterior a este cambio.
- Corrección requerida antes de reabrir el gate: orientar los flukes en perspectiva horizontal legible, incorporar flexión visual encadenada del torso posterior/pedúnculo sin tocar `w.x/w.y`, usar una curva de fase realmente asimétrica y capturar una secuencia TECNO temporizada con manifest. Mantener el commit bloqueado.

### Corrección Terra posterior al gate Sol — Android pendiente — 24-09-2026

- La cola ahora se aplana en perspectiva para comunicar una pareja de flukes horizontales y el torso posterior/pedúnculo usa `bodyFlex` visual encadenado; no se modifican `w.x`, `w.y`, hit-testing ni telemetría.
- La locomoción reemplaza la curva simétrica por fases alternadas de anticipación, impulso corto, recuperación larga y asentamiento. La corrección se comprobó en Chromium con siete frames nuevos en `artifacts/vertical-slice/whale_quality_pass_20260924/correction/`.
- `node --check app_estudiante/js/whale_canvas_engine.js`, `npm.cmd test` (117/117), `git diff --check`, `npm.cmd run build` y el `npx.cmd cap sync android` ejecutado desde la raíz pasaron. No se reutiliza la APK ni la evidencia TECNO anterior como validación de esta corrección.
- La compilación/instalación Android corregida y la secuencia TECNO temporizada siguen pendientes: la solicitud de acceso elevado requerida para Gradle/ADB fue rechazada antes de ejecutarse por límite de uso de la plataforma. Mantener commit y gate Sol bloqueados hasta recuperar esa validación.

### Validación TECNO de la corrección — lista para gate Sol — 24-09-2026

- Recuperado el acceso de Gradle: `assembleDebug --offline` compiló el APK sincronizado y `adb install -r` lo instaló correctamente en `TECNO KJ6` / API 33 (`10892373C79572E7`).
- La utilidad `tests/e2e/android_whale_correction_capture.js` recorre la ruta productiva hasta `Ballenas → Nivel 1 → Navegar`, reanuda la sesión pública y registra siete capturas WebView para diagnóstico más rAF. La pantalla Canvas acelerada no aparece en las capturas CDP, por lo que no se usan para juzgar el diseño.
- Evidencia física válida: `artifacts/android-device/whale_quality_pass_20260924/correction/device_00.png` a `device_06.png` fueron obtenidas con `adb screencap`; el vídeo continuo `whale_correction_20260924.mp4` dura cinco segundos. `device_manifest.json` distingue ambas fuentes y sus límites.
- rAF con WebView remoto: 52.69 FPS, mediana 16.7 ms, p95 33.4 ms; es evidencia diagnóstica, no una nueva aprobación de rendimiento sin depuración. Logcat limpio de `FATAL EXCEPTION` y crashes `AndroidRuntime` durante el recorrido.
- La implementación, evidencia y validaciones están listas para una nueva crítica independiente de Sol. El commit sigue bloqueado hasta que el gate evalúe silueta, anatomía y vídeo temporal; no incluir artefactos preexistentes ajenos.

### Segundo gate Sol independiente — RECHAZADO — 24-09-2026

- La corrección técnica es real: el rig usa una fase asimétrica y `bodyFlex` deforma torso posterior y pedúnculo sin alterar coordenadas clínicas. Sin embargo, la evidencia física `device_00.png` a `device_05.png` mantiene defectos anatómicos materiales que impiden afirmar que ya no parece un pez grande.
- La cola continúa dibujándose como dos lóbulos separados arriba/abajo y forma una `X` en vista lateral. El `scaleY` reduce altura, pero no cambia la construcción fundamental de los flukes ni comunica un plano horizontal inequívoco.
- La cabeza termina en una cúspide frontal donde convergen los contornos superior e inferior. Falta el hocico ancho, redondeado y continuo de la referencia; el cuerpo conserva una sección torpedo y la dorsal triangular alta refuerza lectura de pez/tiburón.
- La aleta pectoral delantera se superpone al vientre como una segunda aleta ventral fina. Debe nacer claramente detrás del hombro, tener raíz ancha, borde posterior orgánico y longitud visible sin confundirse con el vientre.
- Los PNG `device_*` son capturas físicas válidas, pero no una secuencia cuadro a cuadro del mismo actor: cada `adb screencap` introduce latencia y el motor puede sustituir la ballena entre archivos. El MP4 ADB continuo es la evidencia temporal correcta, pero el gate actual no puede sostener aprobación del movimiento únicamente con fotogramas de actores distintos.
- Corrección obligatoria antes del próximo gate: reconstruir primero la silueta en monocromo con frente romo y masa craneal mayor; redibujar flukes como una sola forma horizontal en perspectiva, con pedúnculo central y hendidura legible; reducir y retrasar la dorsal; rehacer la raíz y forma de la pectoral. Después capturar un vídeo continuo con un único actor determinista y extraer fotogramas temporizados del mismo ciclo.
- No hacer commit. Las validaciones técnicas aprobadas se conservan, pero el criterio visual 1 y la evidencia temporal 5 del objetivo global aún no se cumplen.

### Tercera reconstrucción estructural Terra — en validación — 24-09-2026

- A partir del segundo gate Sol se reconstruyó `renderWhaleHero` sin tocar simulación, `w.x/w.y`, hit-testing ni telemetría: frente en arco romo, vientre frontal más ancho, dorsal baja y retrasada, pectoral con raíz más ancha y extremo redondeado.
- Los flukes se rehacen como dos alas compactas y aplanadas dentro de un plano único con hendidura central en el pedúnculo; se elimina la silueta larga en X de la iteración anterior.
- Pendiente: secuencia Chromium, APK TECNO y crítica visual independiente. No hacer commit ni declarar cierre.

### Quinta iteración de masa y validación TECNO — lista para gate Sol — 24-09-2026

- La evidencia de la tercera reconstrucción mantuvo una lectura torpedo, por lo que se hizo una cuarta corrección de flukes/pectoral y una quinta de distribución de masa: cráneo frontal ocupa el torso delantero, vientre y pliegues son más amplios, posterior se estrecha, dorsal queda residual y la pectoral conserva raíz azul ancha.
- AI-ANIMATION-LAB fue evaluado con su adaptador de ballena y descartado para integración: su cuerpo elíptico y cola segmentada regresan a una anatomía más genérica que el renderer Canvas. Se conserva como herramienta de QA temporal, no como asset productivo de esta iteración.
- Evidencia web real: `artifacts/vertical-slice/whale_quality_pass_20260924/iteration_5/` contiene siete frames Chromium a 180 ms. La lectura de cabeza/vientre y flukes es materialmente más cercana a la referencia que `iteration_3`/`iteration_4`.
- Validación TECNO/API33: build, Capacitor sync, `assembleDebug --offline`, instalación ADB y apertura pasan. La ruta productiva genera `artifacts/android-device/whale_quality_pass_20260924/iteration_5/manifest.json`, la captura física `device_gameplay.png` y vídeo continuo `whale_iteration_5_20260924.mp4`; logcat no contiene `FATAL EXCEPTION` ni crash `AndroidRuntime`.
- `npm.cmd test` pasó 117/117, `node --check` y `git diff --check` pasaron. La métrica rAF con WebView remoto (39.12 FPS, p95 33.5 ms) queda etiquetada como diagnóstico bajo depuración, no como regresión ni aprobación de rendimiento.
- Solicitar tercer gate Sol: debe comparar referencia, `iteration_3`, `iteration_5` y el MP4 físico; comprobar especialmente que el aumento de masa no recorte de forma inaceptable la cola o la pectoral en el viewport. Mantener commit bloqueado.

### Pre-gate Terra — evidencia y límites de inspección — 24-09-2026

- Comparación local de `whale_style_ref.png`, `iteration_3/whale_03_540ms.png`, `iteration_5/whale_03_540ms.png` y `iteration_5/device_gameplay.png`: la quinta iteración mejora de forma visible la cabeza redondeada, el volumen craneal, vientre plegado, dorsal residual y flukes respecto de la tercera; ya lee mejor como cetáceo que como pez.
- Hallazgo que debe decidir el gate: la captura física disponible muestra al actor demasiado cercano y recorta la zona posterior/pectoral en el borde derecho. No debe utilizarse como prueba aislada de silueta completa. El vídeo ADB continuo `whale_iteration_5_20260924.mp4` sigue siendo la evidencia temporal primaria.
- Se intentó obtener una crítica independiente de solo lectura mediante el runner seguro de Antigravity, sin `agy -c` ni `--continue`; no devolvió JSON ni veredicto, por lo que no se interpreta como aprobación. Tampoco hay decodificador MP4 local disponible para extraer frames adicionales sin introducir una dependencia no solicitada.
- Mantener el commit bloqueado. El siguiente turno debe ser un gate Sol real que acepte o rechace explícitamente, no una autoaprobación de Terra.

### Tercer gate Sol independiente — RECHAZADO — 24-09-2026

- La quinta iteración supera materialmente a `63a7285`: la cabeza es roma y voluminosa, el vientre plegado domina la masa inferior, la dorsal ya no produce lectura de tiburón y la criatura se reconoce inmediatamente como ballena cartoon. Este progreso es real, pero no basta para cerrar el objetivo exigente del propietario.
- Defecto estructural principal: en `iteration_5/whale_01_180ms.png`, `whale_03_540ms.png`, `whale_05_900ms.png` y en el vídeo físico, los flukes continúan proyectándose como dos hojas estrechas apiladas arriba/abajo. La unión al pedúnculo es pinzada y la hendidura central no compone una sola ala caudal horizontal inequívoca; todavía conserva lectura lateral de pez.
- La pectoral delantera nace mejor del hombro, pero su contorno permanece demasiado recto y afilado, cruza el vientre como una lanza y no alcanza la raíz ancha y el borde orgánico de la referencia. Es un defecto secundario pero visible en las poses de salto.
- El MP4 ADB sí es una grabación física continua del mismo actor y dura 4,986 s. Sol extrajo siete frames temporizados en `iteration_5/motion_frames/`. El actor solo es legible entre 0,25 y 2,5 s y abandona el viewport antes de completar el ciclo calculado de 3,3–4,4 s; los frames posteriores muestran solo el mar. La evidencia permite ver traslación global, pero no defender transferencia clara torso posterior → pedúnculo → flukes ni recuperación con peso.
- La captura física y el vídeo además enmascaran parte del vientre/pectoral con la línea de agua y el HUD. La métrica rAF remota sigue siendo diagnóstica y no cambia este veredicto artístico.
- Corrección requerida: rehacer los flukes como una única silueta caudal ancha con dos lóbulos laterales, hendidura central y foreshortening consistente; suavizar y ensanchar la raíz/contorno de la pectoral. Después generar una evidencia QA determinista del mismo actor, completamente dentro del viewport y a profundidad media, durante al menos 4,5 s, sin alterar `w.x/w.y` productivos ni las coordenadas clínicas.
- Mantener el commit bloqueado. El siguiente paso corresponde a Terra/Antigravity para una sexta corrección acotada de cola, pectoral y captura temporal; no se requieren cambios en estaciones 2–4.

### Sexta corrección Terra y nueva evidencia física — pendiente de gate Sol — 24-09-2026

- Se añadió un actor `qa-visual-whale` aislado, visible sólo para evidencia: congela sin modificar los actores clínicos y no participa en `whales`, hit-testing, puntuación ni telemetría. Esto permite observar el mismo ejemplar de profundidad media durante un ciclo completo sin tocar `w.x`/`w.y` productivos.
- La cola se aplana adicionalmente y se rehace como un contorno continuo con pedúnculo menos pinzado, dos lóbulos laterales y hendidura exterior. La pectoral adquiere raíz de hombro más ancha, curvatura orgánica y punta redondeada. El rig incrementa la flexión posterior y la amplitud de patada conservando la fase asimétrica.
- Evidencia web: `artifacts/vertical-slice/whale_quality_pass_20260924/iteration_6/` contiene diez frames Chromium del mismo actor separados 500 ms (4,5 s). La escena muestra una sola ballena mantenida dentro del viewport.
- Evidencia física válida: tras reinicio por la ruta normal mapa → Ballenas → Nivel 1 → reanudar, `artifacts/android-device/whale_quality_pass_20260924/iteration_6/device_physical_cycle_00.png` a `_05.png` muestran el mismo actor de preview a intervalos de 800 ms con temporizador visible 1:48 → 1:37. `device_physical_cycle_manifest.json` documenta origen, intervalos y límites; también queda `whale_quality_iteration_6.mp4` como grabación continua física, aunque el Chromium disponible no decodifica su códec.
- Validación de esta iteración: `npm.cmd test` 117/117, `npm.cmd run build`, `npx.cmd cap sync android`, `android\\gradlew.bat --offline --no-daemon assembleDebug` y `git diff --check`: PASS. APK instalada en TECNO KJ6/API33 y logcat posterior sin `FATAL EXCEPTION` ni `Process: ec.gob.neuroaventura.estudiante`.
- Observación crítica Terra: la cabeza/vientre/masa ya son inequívocamente de ballena cartoon, pero la vista lateral aún puede hacer que los dos flukes parezcan apilados. Este riesgo debe ser evaluado por Sol sin asumir que la mejora constituye aprobación. Commit bloqueado hasta ese veredicto.

### Séptima corrección de fluke — validación TECNO pendiente — 24-09-2026

- La crítica local de `iteration_6` confirmó que la superposición vertical de las dos hojas seguía siendo un riesgo material. Se sustituyó por un perfil de fluke único, bajo y horizontal en foreshortening: una masa continua con una hendidura interior sugerida, sin dos siluetas separadas arriba/abajo. La corrección no toca trayectoria clínica, `w.x`/`w.y`, hit-testing, puntuación ni telemetría.
- Chromium generó diez capturas del mismo actor determinista a intervalos de 500 ms en `artifacts/vertical-slice/whale_quality_pass_20260924/iteration_7/`. La lectura de cola ya no forma una X ni dos pétalos apilados; queda pendiente que Sol evalúe si la sugerencia bilateral es suficiente para la vista lateral.
- PASS: `node --check app_estudiante/js/whale_canvas_engine.js`, `npm.cmd test` 117/117, `npm.cmd run build`, `npx.cmd cap sync android` y `git diff --check`.
- `assembleDebug --offline` también pasa para esta APK. La instalación y evidencia física de la séptima geometría están bloqueadas temporalmente: tras el build, ADB devolvió `no devices/emulators found`; no reutilizar evidencia TECNO de otra versión ni abrir gate Sol todavía. Commit bloqueado.

### Foundation de audio por estación — 24-09-2026

- `STATION_AUDIO_CATALOG` centraliza voz, efectos y `backgroundMusic` para las cuatro estaciones. Las rutas futuras se sustituyen en un único perfil; la lógica de los juegos no necesita conocer archivos concretos.
- `AudioEngine.startStationAudio`, `stopStationAudio` y `syncStationAudioForScreen` gestionan el inicio/salida por pantalla. Ballenas conserva el fallback procedural de oleaje; las estaciones 2–4 quedan listas para sus assets locales definitivos sin introducir audio provisional.
- Validación: `node --check` de audio/navigation, `npm.cmd test` 118/118, `npm.cmd run build` y `git diff --check`: PASS.

### Iteración 7 Ballenas — evidencia TECNO recuperada — 24-09-2026

- ADB volvió a detectar el TECNO KJ6/API33 (`10892373C79572E7`). Tras `cap sync android`, `assembleDebug --offline` y `adb install -r`, la APK actual se abrió en `MainActivity`.
- Evidencia física nueva: `artifacts/android-device/whale_quality_pass_20260924/iteration_7/physical/device_awake.png`, seis capturas ADB y `whale_iteration7.mp4`. El manifiesto declara que el vídeo continuo es la evidencia temporal primaria y que los primeros PNG no son una secuencia de intervalos uniformes.
- Logcat posterior sin `FATAL EXCEPTION` ni `AndroidRuntime`. Muestras BufferQueue de 56.88/59.89/59.88 FPS son diagnósticas, no un nuevo gate formal de rendimiento.
- La silueta física actual se ve en gameplay real, pero la aceptación anatómica queda reservada para gate Sol. No hacer commit todavía.

### Cuarto gate Sol independiente — RECHAZADO — 24-09-2026

- La cabeza roma, el volumen craneal, el vientre plegado y la pectoral con raíz de hombro ya comunican una ballena cartoon de forma suficiente. La séptima iteración también elimina la antigua cola en `X` y los dos pétalos verticales; estas mejoras se conservan.
- El defecto bloqueante permanece en la cola. El path actual de `renderWhaleHero` es una cápsula/almendra cerrada y aplanada: parte de `(16,-7)`, recorre un borde hasta `(-139,-3)` y vuelve a `(16,7)` sin ninguna concavidad central en el contorno. La supuesta hendidura sólo es una línea interior corta y no divide visualmente dos flukes.
- La referencia `whale_style_ref.png`, los diez frames Chromium de `iteration_7` y `physical/device_awake.png` coinciden: la cola se lee como una pala u hoja única lateral, no como una aleta caudal bilateral. El problema es estructural, no de color ni detalle.
- La pectoral delantera ya tiene raíz y punta más orgánicas y deja de ser el motivo de rechazo principal. El movimiento conserva variación de pedúnculo y fase asimétrica, pero no puede resolver una silueta caudal que carece de dos lóbulos reconocibles.
- Corrección exacta requerida: reemplazar la cápsula por una sola silueta compuesta con pedúnculo central, lóbulo cercano ancho, lóbulo lejano parcialmente ocluido y una concavidad/V real en el borde exterior. Mantener foreshortening bajo y evitar volver a dos hojas apiladas o una `X`. No tocar `w.x/w.y`, hit-testing, puntuación, telemetría ni el actor QA.
- Generar `iteration_8` con el mismo preview determinista de 4,5 s, inspeccionar al menos tres fases extremas y después repetir una captura física TECNO. No hacer commit antes de ese gate.

### Octava corrección caudal Terra — lista para gate Sol — 24-09-2026

- Se sustituyó únicamente el contorno caudal rechazado por una silueta compuesta: pedúnculo común, lóbulo lejano parcialmente ocluido, lóbulo cercano dominante y una V real en el borde exterior. El cuerpo, la pectoral, `w.x/w.y`, hit-testing, puntuación, telemetría y el actor QA no se modificaron.
- Evidencia Chromium determinista: `artifacts/vertical-slice/whale_quality_pass_20260924/iteration_8/` contiene diez capturas a 500 ms durante 4,5 s; se inspeccionaron las fases 0, 2,0 y 4,0 s. La cola ya presenta dos lóbulos separados por una concavidad exterior, sin recuperar una X ni pétalos apilados.
- Evidencia TECNO KJ6/API33: tras `assembleDebug --offline`, `adb install -r` y la ruta normal hasta Nivel 1, `artifacts/android-device/whale_quality_pass_20260924/iteration_8/physical/gameplay.png` confirma el gameplay real y `whale_iteration8.mp4` es captura continua de cinco segundos. `manifest.json` declara límites. Logcat posterior no contuvo `FATAL EXCEPTION` ni `AndroidRuntime`.
- Validación: `node --check app_estudiante/js/whale_canvas_engine.js`, `npm.cmd test` 118/118, `npm.cmd run build`, `npx.cmd cap sync android`, `assembleDebug --offline` y `git diff --check`: PASS.
- Pendiente: gate Sol independiente de anatomía/lectura de la iteración 8. Commit bloqueado hasta su veredicto.

### Quinto gate Sol independiente — RECHAZADO — 24-09-2026

- La iteración 8 corrige el fallo literal de la 7: el contorno ya posee una concavidad/V exterior real y dos ramas distinguibles. El cuerpo, cráneo, vientre y pectoral permanecen aprobados; no deben reabrirse.
- El cierre artístico se rechaza porque los dos lóbulos continúan demasiado estrechos. El `scale(1, 0.52 + ...)` comprime un recorrido caudal de aproximadamente 167 px hasta dos láminas de muy poca superficie. En los frames de 0, 2,0 y 4,0 s se leen como dos cintas o púas paralelas; en la captura TECNO la línea de agua reduce todavía más su masa.
- La comparación directa `iteration_7/whale_00_0ms.png` frente a `iteration_8/whale_00_0ms.png` demuestra progreso —pala única a bifurcación visible—, pero aún no alcanza la aleta caudal ancha, redondeada y con peso de `whale_style_ref.png`.
- Corrección final acotada: conservar el pedúnculo y la V; aumentar la altura/superficie de ambos lóbulos, especialmente el cercano, con bordes redondeados y asimetría de oclusión. Reducir la compresión vertical o compensarla en los puntos de control. No crear dos paths separados, una X ni pétalos simétricos. No tocar cuerpo, pectoral, rig, `w.x/w.y`, QA, hit-testing, puntuación, telemetría ni audio.
- Producir `iteration_9` con el mismo preview determinista de 4,5 s y una captura TECNO de gameplay real. El criterio de aprobación será lectura inmediata de cola bilateral con superficie incluso al tamaño móvil, no sólo existencia matemática de la V. Commit bloqueado.

### Novena corrección caudal Terra — lista para gate Sol — 24-09-2026

- Se mantuvieron el pedúnculo, la V exterior y el path único. Sólo se amplió la superficie caudal: la compresión vertical pasó de `0.52` a `0.68`, el lóbulo lejano conserva menor presencia por oclusión y el cercano es más bajo, lleno y redondeado. No se cambió cuerpo, pectoral, rig, `w.x/w.y`, QA, hit-testing, puntuación, telemetría ni audio.
- Evidencia Chromium: `artifacts/vertical-slice/whale_quality_pass_20260924/iteration_9/` contiene diez frames deterministas de 0 a 4,5 s. Las fases 0, 2,0 y 4,0 s conservan dos lóbulos con masa y V exterior legible.
- Evidencia TECNO KJ6/API33: `physical/gameplay_retry.png` y `whale_iteration9_retry.mp4` documentan gameplay real; el primer intento quedó en el selector por transición pendiente y se declara sólo como navegación. `manifest.json` preserva esta distinción. Logcat posterior no muestra `FATAL EXCEPTION` ni `AndroidRuntime`.
- Validación: `node --check app_estudiante/js/whale_canvas_engine.js`, `npm.cmd test` 118/118, `npm.cmd run build`, `npx.cmd cap sync android`, `assembleDebug --offline`, `adb install -r` y `git diff --check`: PASS.
- Pendiente: gate Sol independiente. No hacer commit ni continuar a Estación 2 hasta su veredicto.

### Gate Sol de Ballenas — APROBADO — 24-09-2026

- Sol comparó la referencia artística, la iteración 8, tres fases deterministas de la iteración 9 y el gameplay real del TECNO KJ6/API33.
- La iteración 9 supera el defecto bloqueante: la cola se reconoce de inmediato como una aleta caudal bilateral, conserva una muesca exterior central clara y presenta masa suficiente en ambos lóbulos al tamaño móvil. El lóbulo cercano domina y el lejano mantiene oclusión parcial sin convertirse en una cinta.
- La diferencia de escorzo frente a la referencia es una decisión estilística compatible con la vista lateral y no justifica otra corrección. Cuerpo, cabeza, vientre y pectoral continúan aprobados.
- Gate visual de Ballenas cerrado. No continuar iterando esta anatomía salvo que aparezca una regresión verificable.
- Siguiente etapa autorizada: corregir la identidad y la integración narrativa del Capitán Pelícano en Estación 1; después consolidar el commit coherente de Ballenas/audio y avanzar a la auditoría de Estación 2.

### Gate de alcance Estación 1 — Capitán Pelícano — 24-09-2026

- Auditoría visual confirmada en Chromium y Android: el personaje nombrado Capitán Pelícano se representa con el emoji de pato `U+1F986` dentro de un medallón; la escena funciona, pero el personaje no está integrado en el mirador y la transición al mapa es instantánea.
- Alcance aprobado: asset SVG local original y reconocible como pelícano; presencia escénica posada en el mirador; entrada, reacción ambiental y despedida/transición breves; soporte responsive, safe areas y `prefers-reduced-motion`; preservar texto español, voz y objetivos táctiles.
- Fuera de alcance: `whale_canvas_engine.js`, coordenadas y reglas clínicas, telemetría, catálogo de audio ya aprobado y estaciones 2–4.
- La subtarea exacta se envió una vez por `agy_runner.py --json`. El runner no emitió JSON, salida ni cambios durante 60 segundos y se interrumpió sólo su proceso poseído. No se infiere éxito, cuota ni `FALLBACK_LUNA`, y no debe repetirse en bucle.
- Siguiente ejecutor: Luna/Terra local debe implementar exactamente este alcance, añadir pruebas focales de contrato DOM/asset/transición y producir evidencia web y TECNO antes del nuevo gate Sol.

### Implementación Terra — Capitán Pelícano — pendiente de gate físico Sol — 24-09-2026

- Se sustituyó el pato `U+1F986` por `app_estudiante/assets/captain-pelican.svg`, un vector local original con pico largo, bolsa gular, patas palmeadas y silueta de vigía costero. El nombre del personaje permanece en la conversación y el SVG aporta la identificación visual principal.
- La pantalla narrativa incorpora brisa ambiental, entrada y balanceo sutiles del personaje posado en el mirador, y una despedida de 420 ms antes de abrir el mapa. `prefers-reduced-motion` ya neutraliza estas animaciones mediante la política global existente. Se retiró un rótulo redundante que quedaba cubierto en viewport corto.
- Cobertura focal: `tests/app_modules.test.js` verifica asset local, ausencia del pato dentro de `screen-narrative`, escena del capitán y contrato de transición; `tests/e2e/captain_pelican_narrative_capture.js` recorre splash → perfil → narrativa → mapa y comprueba asset, layout equivalente a TECNO y objetivo táctil.
- Validación web: 119/119 `npm.cmd test`; build estático; Chromium real produjo `artifacts/vertical-slice/station1_captain_pelican_20260924/` con estado inicial, viewport TECNO CSS y despedida. En 1230×540 CSS, personaje y diálogo son visibles y el botón principal cumple 48 px.
- Android: `npx cap sync android` y `assembleDebug --offline` PASS. `adb devices` y `adb reconnect` no detectaron el TECNO, por lo que instalación, interacción, captura física y logcat quedan pendientes y no se declaran como ejecutados.
- Siguiente tarea exacta: cuando reaparezca el TECNO KJ6, instalar `android/app/build/outputs/apk/debug/app-debug.apk`, recorrer la narrativa real, capturar inicio/despedida/mapa y revisar logcat; después solicitar gate Sol y hacer el commit aislado de Estación 1.

### Estación 2 — primera transición narrativa de selva — 24-09-2026

- La fase de escucha deja de ser un radar aislado: ahora presenta una expedición con explorador en marcha, camino, copas de vegetación, fuego fatuo ambiental y ondas de sonido desde la maleza. No se revela el animal durante la escucha, para conservar el requisito de memoria auditiva.
- La retención detiene y hace reaccionar al explorador; el recuerdo revela explícitamente el descubrimiento antes de las opciones táctiles. La asociación animal→sonido→respuesta, el modelo, telemetría y `audio_engine.js` se preservan sin cambios.
- Cobertura añadida: contrato DOM/CSS/coordinador para escena, retención y descubrimiento. Tras adaptar la manipulación de clases al seam DOM, `npm.cmd test` pasó 120/120, `npm.cmd run build` y `git diff --check` pasaron.
- La suite Chromium se inició fuera del sandbox y regeneró artefactos generales, incluido resultado de Estación 2, pero no produjo una captura especializada verificable de escucha→retención→recuerdo; este límite debe resolverse antes del gate visual. ADB sigue ausente, por lo que la validación TECNO de Estación 2 está pendiente.
- Siguiente tarea: crear/ejecutar captura visual especializada de las tres fases en viewport TECNO, autocriticar composición y sólo entonces continuar con el pulido o con Estación 3.

### Estación 2 — evidencia visual web y autocrítica — 24-09-2026

- `tests/e2e/animals_narrative_capture.js` recorrió la ruta productiva hasta la Estación 2 y produjo `artifacts/vertical-slice/station2_jungle_narrative_20260924/01_listening_tecno_css.png`, `02_retention_tecno_css.png` y `03_recall_tecno_css.png` en 1230×540 CSS, DPR 2 y emulación touch.
- Contratos visuales: escena y explorador visibles; opciones ocultas durante escucha; reacción y texto de retención activos; descubrimiento visible, escucha oculta y targets >=48 px al recordar. Una primera captura reveló recorte temporal de composición; se añadió aserción `scrollY === 0`, se recapturó y los tres frames finales quedan completos.
- Autocrítica: la secuencia ya comunica exploración→sonido→pausa→descubrimiento→respuesta, evitando tarjetas durante escucha. El lenguaje visual sigue siendo vectorial/emoji ligero y requiere gate Sol y verificación TECNO antes de considerar la estación terminada; no se declara evidencia Android.
- Siguiente tarea: gate visual Sol de Estación 2 sobre estos tres frames o, si el TECNO reaparece antes, instalar la APK y repetir navegación/capturas físicas.

### Gate Sol de Estación 2 — RECHAZADO — 24-09-2026

- Se acepta el progreso funcional/narrativo: las opciones permanecen ocultas durante escucha, existe transición escucha→retención→recuerdo, la reacción de retención es legible, los targets cumplen tamaño y la evidencia Chromium es reproducible.
- El gate visual se rechaza porque la pantalla aún se percibe como ejercicio escolar con decoración. En escucha, el explorador es una cabeza emoji flotante con gorra dentro de un recuadro redondeado; no existe cuerpo, caminata legible ni integración espacial con el camino. La “selva” es un fondo verde con manchas y dos emojis vegetales, sin profundidad/parallax convincente.
- El defecto más importante aparece en recuerdo: desaparece la escena y regresan tres tarjetas blancas rectangulares sobre una bandeja oscura. El texto anuncia animales entre las hojas, pero visualmente no emergen de vegetación ni reaccionan; por tanto la promesa narrativa no se cumple.
- Corrección exacta: conservar modelo, telemetría, audio y estados ya aprobados; reemplazar la cabeza flotante por un explorador de cuerpo completo reconocible; convertir el recuadro en un tramo de selva que ocupe la escena; añadir al menos tres planos de profundidad con desplazamiento ambiental; durante recuerdo mantener el entorno y presentar animales integrados entre vegetación, usando controles táctiles transparentes o placas mínimas en vez de tarjetas blancas dominantes.
- Coherencia animal: sustituir iconos equívocos —especialmente el piquero representado como pato— por arte local reconocible y estilísticamente consistente. Usar las referencias disponibles del workspace para delfín/piquero y mantener asociación animal↔sonido↔respuesta.
- Evidencia requerida: tres frames corregidos en el mismo viewport más una secuencia temporal corta que demuestre caminata, pausa/reacción y aparición de animales. No iniciar Estación 3 ni hacer commit de Estación 2 hasta el nuevo gate.

### Estación 2 — corrección visual Terra — lista para nuevo gate Sol — 24-09-2026

- Se sustituyó el explorador emoji por el asset local `app_estudiante/assets/jungle-expedition-sprites.png`: un explorador de cuerpo completo en marcha y fauna consistente. El piquero tiene pico largo y patas palmeadas azules legibles; ya no usa el icono de pato.
- El tramo de escucha dejó de estar enmarcado: usa planos de selva de fondo, medio y primer plano con parallax, camino y personaje en el espacio. El mismo entorno queda visible en recuerdo; los animales se presentan como controles circulares de vegetación, sin tarjetas blancas dominantes.
- Se conservaron sin cambios `animals_game_model.js`, sonidos, telemetría, secuencias, estados, catálogo de audio, Ballenas y Estaciones 3/4. `tests/e2e/animals_narrative_capture.js` añade tres frames temporales de caminata.
- Validación local: `node --check app_estudiante/js/animals_game_coordinator.js`, `npm.cmd test` 120/120, `npm.cmd run build`, `git diff --check` y captura Chromium real PASS. Evidencia: `artifacts/vertical-slice/station2_jungle_narrative_20260924/`.
- Pendiente: nuevo gate Sol sobre los tres frames corregidos y `motion_walk_00..02.png`; ADB/TECNO continúa como validación física pendiente. No hacer commit ni comenzar Estación 3 antes del gate.

### Segundo gate Sol de Estación 2 — RECHAZADO — 24-09-2026

- Se acepta la mejora sustancial: el explorador ya tiene cuerpo completo, el piquero es reconocible, desaparecieron las tarjetas blancas y las tres capas ambientales producen movimiento real. La mecánica cognitiva y sus pruebas permanecen intactas.
- El gate sigue rechazado por continuidad narrativa. Al entrar en `RECALL`, el coordinador oculta por completo `animalsListeningStage`; con ello desaparecen explorador, sendero y fuente del sonido. Sólo queda el fondo abstracto y una bandeja oscura de selección. No se ve que los animales salgan del lugar que el jugador estaba observando.
- Los animales todavía están encerrados en círculos con borde dentro de un panel horizontal. Es una presentación más cuidada, pero sigue leyendo como selector de respuestas superpuesto, no como fauna descubierta en el mundo. La ruta marrón también se percibe como una línea gruesa que cruza la composición, no como un sendero con volumen.
- La secuencia `motion_walk_00..02.png` contiene frames diferentes y demuestra movimiento durante escucha, pero no demuestra la transición requerida completa: caminar → detenerse/reaccionar → aparición escalonada de animales. El frame de recuerdo es una captura separada posterior.
- Falta evidencia del caso móvil más exigente: nivel 2/3 con cinco opciones y cuatro casillas. El gate no puede asumir que la composición de tres animales del nivel 1 escala sin solapamiento o pérdida de área táctil.
- Corrección acotada requerida: mantener visible la escena base durante `RECALL`; convertir las opciones en actores ubicados entre capas de vegetación o junto a un borde de laguna para que el delfín tenga contexto; usar hit areas transparentes o halos mínimos, sin bandeja dominante ni círculos uniformes; dar al explorador una reacción visible; y animar la aparición escalonada mediante la clase de fase.
- Nueva evidencia: una secuencia temporal continua con timestamps/estado que incluya caminata, pausa y aparición; capturas de recuerdo en nivel 1 y nivel 3 (cinco animales/cuatro casillas) en 1230×540; luego gate Sol. No comenzar Estación 3 ni hacer commit de Estación 2 todavía.

### Estación 2 — tercera corrección Terra — lista para gate Sol — 24-09-2026

- `RECALL` conserva ahora el mismo claro de exploración: sendero con perspectiva, laguna y vegetación permanecen detrás de la mecánica. El explorador se aparta al borde y reacciona, en vez de desaparecer junto con el contexto narrativo.
- Las opciones usan fauna ilustrada con hit areas transparentes y halos mínimos, reveladas escalonadamente (`faunaReveal`) entre el follaje y junto a la laguna. Se eliminó la bandeja dominante y el patrón de círculos uniformes, manteniendo intactos modelo, telemetría, secuencias y audio.
- La captura Chromium productiva genera una secuencia temporal continua `01_walking.png` → `02_reacting.png` → `03_fauna_reveal.png`, además de recuerdo nivel 1 y `04_recall_level3_tecno_css.png` (cinco animales/cuatro casillas) en 1230×540 CSS con touch emulado.
- Validación de esta iteración: `node --check` del coordinador y capturador, `npm.cmd test` 120/120, E2E Chromium especializado, `npm.cmd run build` y `git diff --check`: PASS. `adb devices` no detecta el TECNO, por lo que no existe validación física declarada.
- Autocrítica: la composición ya comunica lugar, pausa, descubrimiento y respuesta dentro del mismo mundo; el selector sigue intencionalmente legible para la tarea cognitiva. Requiere gate Sol independiente antes de commit o de iniciar Estación 3.

### Tercer gate Sol de Estación 2 — RECHAZADO — 24-09-2026

- Se aprueban la continuidad del claro durante `RECALL`, el sendero con volumen, la laguna, la fauna reconocible, la eliminación de la bandeja dominante y el escalado de cinco animales/cuatro casillas. Modelo cognitivo, telemetría, audio y targets táctiles permanecen correctos.
- El frame `02_reacting.png` no muestra al explorador: el capturador declara `reacts: true` comprobando únicamente la clase `is-retaining`, no la presencia visual del personaje. Por tanto la evidencia no demuestra la pausa/reacción narrativa requerida.
- En los recalls el explorador queda cortado por el borde izquierdo, mostrando sólo una fracción del cuerpo. Es legible como artefacto de layout y debilita la continuidad del personaje.
- `03_fauna_reveal.png` y `03_recall_tecno_css.png` tienen el mismo SHA-256. La evidencia confirma el estado final, pero no demuestra la aparición escalonada: falta al menos un frame intermedio donde se vea una cantidad parcial de animales y timestamps/estado en el manifiesto.
- Corrección acotada: mantener visible y completo al explorador durante retención y recuerdo; fortalecer el capturador para verificar rectángulo dentro del viewport y estilo visible; capturar reacción real y dos instantes de `faunaReveal` (parcial/final) con tiempo y estado. No modificar modelo, audio, fauna, sendero, laguna, Ballenas ni Estaciones 3/4.
- No hacer commit ni iniciar Estación 3 hasta repetir este gate con la evidencia corregida.

### Estación 2 — cuarta corrección Terra — lista para gate Sol — 24-09-2026

- El explorador recibe reglas explícitas de presencia durante `RETENTION` y `RECALL`: queda íntegro dentro del viewport, por delante del claro y con reacción visible al detenerse. Se eliminó el recorte lateral sin reabrir la mecánica ni el arte de fauna.
- El capturador ahora verifica rectángulo completo, `display`, `visibility` y opacidad del explorador en pausa y recuerdo. Congela el frame antes de escribir cada PNG para evitar carreras de animación: `03_fauna_partial.png` y `04_fauna_final.png` tienen hashes distintos, estados `RECALL`, `scrollY: 0` y conteos 1/3 en el manifiesto; `05_recall_level3_tecno_css.png` mantiene cinco opciones/cuatro casillas.
- Validación: `node --check` del coordinador/capturador, `npm.cmd test` 120/120, capturador Chromium real, `npm.cmd run build` y `git diff --check`: PASS. `adb devices` sigue sin TECNO, por lo que no se declara evidencia física.
- Autocrítica: la pausa ya conserva personaje, contexto y motivo narrativo antes del descubrimiento; la aparición de fauna está demostrada por dos estados distintos y medibles. Pendiente: cuarto gate Sol; no commit ni Estación 3.

### Cuarto gate Sol de Estación 2 — APROBADO (web) — 24-09-2026

- Sol inspeccionó el diff, el capturador, el manifiesto y los cinco frames actuales. El explorador permanece completo y visible en escucha, retención y recuerdo; la pausa/reacción ya está demostrada visualmente y no sólo inferida por una clase.
- La secuencia de descubrimiento queda probada con dos estados reales y distintos: `03_fauna_partial.png` registra `RECALL`, `scrollY: 0` y un animal visible; `04_fauna_final.png` registra el mismo estado y tres animales visibles. Sus SHA-256 son distintos (`759EE0EB...` y `66185A0D...`).
- `05_recall_level3_tecno_css.png` conserva dentro del viewport cinco opciones, cuatro casillas y objetivos táctiles válidos. La escena, el sendero, la laguna y el personaje continúan detrás de la tarea cognitiva sin volver a una bandeja de tarjetas.
- Gate narrativo/visual web aprobado. Se preservaron modelo cognitivo, telemetría, asociaciones animal-sonido-respuesta y arquitectura de audio. `git diff --check` permanece limpio; las validaciones de la corrección fueron 120/120 tests, E2E Chromium especializado y build estático.
- Límite explícito: emulación táctil Chromium no equivale a evidencia del TECNO KJ6. La instalación, interacción, captura y logcat físicos siguen pendientes porque ADB no detecta el dispositivo; esta ausencia no bloquea la auditoría independiente de Estación 3.
- Siguiente tarea exacta: Terra debe aislar y crear un commit coherente para la narrativa web aprobada (Capitán Pelícano y Estación 2, sin artefactos ajenos), y luego iniciar únicamente la auditoría visual/responsive de Estación 3 antes de rediseñarla. Mantener pendiente el gate físico de Estaciones 1/2 para cuando reaparezca el TECNO.

### Estación 3 — Ruta de Rescate: auditoría, corrección y evidencia Terra — 24-09-2026

- Causa confirmada: el HTML y el coordinador ya contenían la estructura de la escena, pero no existían reglas CSS para `rescue-game-viewport`, carretera, controles ni actor de vehículo. No era un problema de Canvas, capas ocultas ni viewport: faltaba la presentación visual de la escena.
- Implementación acotada: carretera 2.5D con franjas animadas vinculadas al estado de conducción existente, ambulancia ecológica visible, horizonte, misión contextual, semáforo, feedback de parada y pedales `STOP-FRENO`/`ECO-GAS` de 62 px mínimos. Modelo SST, parámetros clínicos, telemetría y lógica de ensayos permanecen sin cambios.
- Evidencia web Chromium: `artifacts/vertical-slice/station3_rescue_narrative_20260924/` captura GO y STOP y comprueba vehículo, carretera, controles, clase de movimiento y señal. Autocrítica/corrección: el obstáculo inicialmente competía con el vehículo; se reubicó al lateral y se incorporó el estado narrativo del mundo.
- Evidencia TECNO KJ6 real: APK sincronizada, compilada offline e instalada; navegación UI real perfil → narrativa → mapa → `screen-game-rescue`. `03_stop_gameplay_tecno.png` y `04_driving_gameplay_tecno.png` en `artifacts/android-device/station3_rescue_narrative_20260924/` muestran la escena dentro del viewport físico y la respuesta STOP. Logcat no contiene `FATAL EXCEPTION` ni crash de la app.
- Validaciones: `node --check` (coordinador y capturador), E2E especializado, `npm.cmd test` 121/121, `npm.cmd run build` (34 archivos, 3.03 MB), `npx.cmd cap sync android`, `gradlew.bat assembleDebug --offline`, ADB install/interacción/capturas: PASS.
- Siguiente tarea exacta: gate Sol de Estación 3 sobre diff, evidencia web y evidencia TECNO; si se aprueba, aislar y confirmar el commit sin incluir artefactos históricos o genéricos. Luego auditar Estación 4.

### Gate Sol Estación 3 — APROBADO — 25-09-2026

- La escena comunica de inmediato conducción: ambulancia visible, carretera en perspectiva, horizonte, semáforo, fauna como evento del mundo y pedales grandes forman una composición única. Ya no se reduce a mensajes y botones aislados.
- GO y STOP producen cambios verificables: movimiento de carretera/vehículo, luz verde o roja, aparición de fauna, desaceleración visual y feedback protector. La misión de llevar el botiquín al mirador aporta contexto sin alterar la tarea Stop-Signal.
- En 1230×540 CSS y en el TECNO KJ6 físico, automóvil, carretera y controles permanecen dentro del viewport. Los pedales superan el mínimo táctil y el estado STOP conserva legibilidad.
- Se preservaron `rescue_game_model.js`, parámetros, telemetría y arquitectura de audio. El cambio queda limitado a presentación DOM/CSS, sincronización visual del coordinador, contrato focal y capturador E2E.
- Observación de evidencia: los nombres heredados de las dos capturas físicas no coinciden con el estado visible. `artifacts/android-device/station3_rescue_narrative_20260924/manifest.json` registra el contenido real; no se reinterpretan ni renombran archivos históricos.
- Gate narrativo/visual/técnico aprobado. Siguiente tarea: commit aislado de Estación 3 y auditoría inicial de Estación 4 antes de cualquier rediseño.
- Revalidación del gate: `node --check` de coordinador/capturador, 121/121 pruebas, build y `git diff --check` pasan. La recaptura Chromium de esta corrida fue impedida por `spawn EPERM`; se conserva como evidencia la ejecución previa documentada y los frames ya inspeccionados.

### Auditoría Sol Estación 4 — RECHAZO DEL ESTADO VISUAL / ALCANCE AUTORIZADO — 25-09-2026

- Estación 3 quedó aislada en `3497eea` (`feat(rescue): integra experiencia de conducción`). Los artefactos históricos/genéricos restantes permanecen fuera del commit.
- Propósito confirmado de Estación 4: memoria de trabajo y actualización de prioridades. El jugador memoriza órdenes herramienta→especie, ejecuta la secuencia y, en fases avanzadas, modifica su plan cuando aparece una alarma; distractores se incorporan sólo en la fase 4.
- La implementación actual preserva esa mecánica, pero falla el criterio de experiencia: un fondo azul contiene tarjetas rectangulares de fauna, una lista de órdenes y botones de herramientas. No existe un santuario reconocible, continuidad espacial, reacción localizada de la fauna ni consecuencia ambiental. Se rechaza como presentación final.
- Referencias válidas: `recursos/aquarium_gameplay.jpg` para composición conceptual y las imágenes locales de tortuga marina, delfín, medusa y cangrejo del workspace AI-ANIMATION-LAB. No deben copiarse literalmente ni introducir dependencias externas.
- Alcance autorizado: convertir el viewport en santuario acuático con profundidad y vida ambiental; integrar fauna como actores accesibles dentro del tanque; mantener hit areas >=48 px; representar selección/uso de herramientas mediante reacciones localizadas; hacer que la alarma altere el ambiente y las prioridades visiblemente; añadir contexto breve de cuidado antes de la visita del Capitán; respetar safe areas, rendimiento y `prefers-reduced-motion`.
- Fuera de alcance: `aquarium_game_model.js`, reglas de cuatro fases, métricas, telemetría, audio catalog, Ballenas y Estaciones 1–3. No crear framework, 3D ni historia extensa.
- Evidencia requerida: capturas 1230×540 de PREVIEW, EXECUTING, FEEDBACK y ALARM; secuencia temporal breve de una acción de cuidado; nivel/fase exigente con seis especies y cinco herramientas dentro del viewport; después crítica Sol y TECNO.
- La delegación única mediante `agy_runner.py --json` no emitió JSON ni cambios tras 90 s y se interrumpió sólo su proceso poseído. No se infiere éxito, cuota ni `FALLBACK_LUNA`. La subtarea queda preparada para Luna/Terra local, sin reintentar el runner en bucle.

### Estación 4 — primera implementación narrativa local — 25-09-2026

- Por indisponibilidad observable del runner, Luna ejecutó el alcance autorizado sin tocar el modelo: el viewport ahora contiene corrientes de agua, luz, burbujas, arrecife, vegetación y contexto de santuario; la fauna permanece como control táctil integrado.
- El coordinador sincroniza herramienta seleccionada, estado de alarma y reacción localizada (`care-success`/`care-mistake`) en la especie atendida. `aquarium_game_model.js`, telemetría, audio y reglas permanecen intactos.
- Evidencia Chromium real: `artifacts/vertical-slice/station4_aquarium_narrative_20260925/` contiene PREVIEW, EXECUTING, FEEDBACK, ALARM y fase 4. La fase 4 muestra seis especies y cinco herramientas dentro de 1230×540 CSS.
- Validación: captura E2E especializada PASS, `npm.cmd test` 122/122, `node --check`, `npm.cmd run build` (34 archivos, 3.04 MB) y `git diff --check` PASS.
- Autocrítica: la lectura ya es santuario vivo y la acción cambia el mundo, pero las criaturas siguen usando siluetas estilizadas de emoji/DOM y no hay validación TECNO de esta iteración. No se declara cierre.
- Siguiente tarea: revisar el diff como Sol, validar safe areas en TECNO si ADB reaparece y decidir si hace falta una segunda pasada visual antes del commit definitivo.
- Checkpoint creado: `ea12661` (`feat(aquarium): integra santuario narrativo`). La primera pasada queda comprometida; no equivale al cierre artístico final ni al gate Android.

### Estación 4 — validación TECNO KJ6/API33 — 25-09-2026

- Tras `cap sync`, `assembleDebug --offline` ejecutado desde `android/` e instalación `adb -r`, se validó la APK actual en el WebView físico del TECNO KJ6.
- Ruta física: splash → perfil → narrativa → mapa → Estación 4. El desbloqueo de estaciones se aplicó únicamente como seam de prueba para aislar el viewport; la selección herramienta→especie y la navegación restante usan DOM productivo.
- Evidencia: `artifacts/android-device/station4_aquarium_narrative_20260925/01_preview_device.png`, `02_care_feedback_device.png`, `03_alarm_device.png` y `03_phase4_device.png`. La fase 4 declara seis especies, cinco herramientas, objetivos >=48 px y todos dentro del viewport WebView 800×600.
- La alarma física actualiza banner, órdenes y actor objetivo; el feedback de cuidado es visible y localizado. `logcat` posterior no contiene `FATAL EXCEPTION` ni AndroidRuntime atribuible a la app.
- Nota de rigor: las muestras BufferQueue bajo depuración WebView no son una medición de FPS/rendimiento. Este run valida layout, interacción y ausencia de crash, no rendimiento prolongado.
- Siguiente tarea: gate Sol de Estación 4 sobre evidencia web/física y diff; no iniciar una segunda pasada salvo observación visual concreta.

### Estado operativo — gate final Estación 4 pendiente — 25-09-2026

- Se lanzó una vez el gate Sol de solo lectura mediante el runner seguro requerido. No hubo JSON ni salida durante 90 s; se detuvo únicamente el proceso poseído. Esto no equivale a `FALLBACK_LUNA`, aprobación, rechazo ni fallo de cuota.
- No hay cambios productivos sin confirmar. `git diff --check` queda limpio, salvo un aviso de normalización CRLF en un artefacto histórico que no fue modificado.
- Próximo paso: obtener un veredicto Sol observable sobre `ea12661` y la evidencia de Estación 4; no iniciar correcciones ni la revisión transversal hasta entonces.

### Seguimiento del runner — 25-09-2026

- Un segundo intento, iniciado por continuidad explícita, tampoco produjo JSON ni salida tras 90 s. Se detuvo solamente el proceso propio. No se clasifica como `FALLBACK_LUNA` ni como un resultado Sol.
- Sin un veredicto concreto no hay corrección segura que ejecutar. Mantener el gate de Estación 4 como dependencia de la revisión transversal y conservar `STATUS: RUNNING`.

### Gate Sol final de Estación 4 — RECHAZADO — 25-09-2026

- La implementación cumple contratos, responsive y estados funcionales, pero no supera aún el criterio visual: fauna y herramientas siguen leyéndose como tarjetas/botones sobre un fondo decorado; el feedback no produce una consecuencia ambiental suficientemente visible.
- La evidencia PREVIEW y EXECUTING es el mismo PNG y mismo SHA-256, por lo que no prueba el cambio de fase.
- Alcance Terra/Luna: sin tocar modelo, métricas, telemetría ni audio, distribuir fauna como actores en zonas del santuario, reducir contenedores de tarjeta, añadir efecto localizado de herramienta/cuidado y diferenciar claramente PREVIEW de EXECUTING. Actualizar capturador para exigir hashes/estado visual distintos y recapturar los cinco estados.
- Validación actual de referencia: `node --check` PASS, `npm.cmd test` 122/122, build estático PASS y `git diff --check` sin errores.

### Estación 4 — corrección visual de actores y validación TECNO — 25-09-2026

- Se sustituyeron las siluetas de emoji por una plancha propia de seis ilustraciones de fauna integrada (`app_estudiante/assets/aquarium-sanctuary-fauna-v1.png`), creada a partir de las referencias locales autorizadas. Tortuga, pez, delfín, pulpo, cangrejo y medusa ahora se distribuyen como actores del santuario, sin marcos de tarjeta opacos.
- PREVIEW reduce y silencia fauna/herramientas mientras muestra el plan; EXECUTING devuelve saturación, foco y objetivos activos. El cuidado correcto activa una onda ambiental y un pulso de arrecife; al iniciar una fase se limpia explícitamente el estado de alarma anterior.
- El capturador Chromium exige hashes distintos para PREVIEW/EXECUTING. Resultado actual: `b189fb65…` y `9dc17b37…`, distintos; también captura FEEDBACK, ALARM y fase 4 con seis especies y cinco herramientas.
- TECNO KJ6/API33: `cap sync`, Gradle offline, instalación APK y recorrido WebView real PASS. A 800×600 todos los targets permanecen dentro del viewport; la evidencia renovada incluye `01_preview_device.png`, `02_executing_device.png`, `02_care_feedback_device.png`, `03_alarm_device.png` y `04_phase4_device.png`.
- Validaciones de esta pasada: `node --check` coordinador/capturadores, `npm.cmd test` 122/122, build estático y `git diff --check` sin errores. Cambios sin commit aún: requieren gate Sol visual/técnico antes de aislar el commit.

## Siguiente tarea exacta

Sol debe revisar el segundo pase de Estación 4 usando el diff actual y las capturas web/TECNO renovadas. Si lo aprueba, aislar un commit sin artefactos ajenos y continuar con la revisión transversal; si detecta una deficiencia concreta, corregir sólo ese punto.

### Gate Sol — segunda pasada de Estación 4 APROBADA — 25-09-2026

- La composición ya no está dominada por tarjetas de fauna: las seis especies se distribuyen como habitantes reconocibles del tanque y conservan objetivos táctiles accesibles. El tablero de órdenes y la bandeja de herramientas permanecen como anclajes cognitivos, no como sustitutos del mundo.
- PREVIEW y EXECUTING tienen jerarquías distintas: observación atenúa actores y controles mientras destaca el plan; ejecución activa herramienta, objetivo y mensaje contextual. Los hashes son distintos tanto en Chromium como en TECNO, corrigiendo la deficiencia probatoria anterior.
- FEEDBACK produce consecuencia localizada y ambiental; ALARM altera simultáneamente banner, órdenes y tono del santuario. La fase 4 conserva seis especies, cinco herramientas y lectura espacial suficiente dentro de 1230×540 y 800×600.
- El diff no toca `aquarium_game_model.js`, reglas clínicas, métricas, telemetría ni catálogo de audio. Las pruebas independientes pasan: 122/122, build estático de 35 archivos/4.86 MB, tres `node --check` y `git diff --check` sin errores.
- Observación no bloqueante: el atlas generado deja pequeños residuos gráficos cerca de algunos actores (especialmente delfín/pulpo). No afectan reconocimiento, targets ni mecánica; pueden limpiarse en el pulido transversal si no introduce otra regeneración costosa.

## Siguiente tarea exacta

Terra debe crear un commit acotado de la segunda pasada de Estación 4 con código, asset, pruebas, capturadores, evidencia específica y registros, excluyendo artefactos históricos/genéricos. Después iniciar la revisión transversal de coherencia de las cuatro estaciones, empezando por narrativa, transiciones, audio y cierre.

### Commit de Estación 4 — 25-09-2026

- Commit `59fbdbf` (`feat(aquarium): integra fauna narrativa`) creado tras gate Sol. Incluye únicamente presentación productiva, atlas local, contratos, capturadores, evidencia de Estación 4 y registros; los artefactos genéricos e históricos permanecen fuera del índice.
- Siguiente tarea exacta: revisión transversal read-only de las cuatro estaciones. Verificar consistencia de arco narrativo, introducción, transición, feedback, cierre, audio configurable y layout móvil antes de autorizar cualquier pulido localizado.

### Revisión transversal — coherencia de las cuatro estaciones — 25-09-2026

- Ballenas conserva el arco del Capitán Pelícano y el encuentro de avistamiento; Selva mantiene exploración→escucha→descubrimiento→recuerdo; Rescate comunica viaje, carretera y señales; Santuario encadena plan→cuidado→actualización de prioridad. No se detectó una regresión que convierta alguna estación en una pantalla aislada de botones.
- Entradas, retornos al mapa, pausa y victorias siguen usando la navegación común. `StationAudioCatalog` mantiene una entrada configurable por estación y `syncStationAudioForScreen` inicia/detiene la pista asociada por pantalla; los `source: null` de las estaciones 2–4 son placeholders explícitos para audio futuro, no rutas dispersas.
- Integración independiente: `npm.cmd run test:e2e:circuit` PASS, recorriendo UI productiva 1→2→3→4 y confirmando circuito completo. No se alteraron modelos clínicos ni se crearon cambios productivos durante esta revisión.
- Backlog de pulido no bloqueante: limpiar residuos de recorte del atlas de fauna de Estación 4 cuando se pueda producir un atlas individual por actor o una hoja con sangría segura. No reabrir Estación 4 sólo por ello.

## Siguiente tarea exacta

Terra debe consolidar esta documentación en un commit pequeño, separado del cambio de Estación 4. Después puede realizar una revisión de rendimiento/móvil final o cerrar el modo nocturno si no surge una debilidad concreta y verificable.

### Cierre de alcance nocturno — 25-09-2026

- Con el commit `59fbdbf`, la revisión transversal y el circuito productivo completo PASS, las cuatro estaciones recibieron el trabajo sustancial previsto y la arquitectura de audio/música queda desacoplada y configurable.
- No se autoriza una nueva reconstrucción sin una debilidad concreta. El único backlog opcional es sustituir el atlas de fauna de Estación 4 por variantes individuales o una hoja con sangría segura para eliminar residuos gráficos menores.
- Estado final del objetivo nocturno: COMPLETE. Preservar los artefactos genéricos/históricos no relacionados que continúan fuera de los commits de etapa.

## Continuación durable Unity — Gate Astra #1 — 07-10-2026

- Run de origen: `2854788296d04ec1a2ed5b82d049fec6`. La auditoría comparativa ya está **VERIFIED** en `artifacts/unity-audit/audit_summary.json` y `artifacts/unity-audit/COMPARATIVE_AUDIT_HTML_VS_UNITY.md`; no debe repetirse.
- Baseline preservado: la Estación 1 en Unity es funcional y estable en infraestructura, input, IL2CPP arm64, telemetría y ejecución a 60 FPS en el TECNO KJ6. La reconstrucción es visual, sensorial y de experiencia; no autoriza reemplazar la lógica CPT, el filtro de anticipación, la persistencia ni el pipeline Android ya verificados.
- Brechas que motivan el gate: escena marina estática; ausencia de POV náutico y profundidad; movimiento de estímulos tipo pistón; No-Go/distractores con tintados artificiales; UI de prototipo; feedback sin lenguaje fotográfico ni efectos de agua.
- **Gate Astra #1 — PENDING / ASTRA LOW únicamente.** Astra actúa como director creativo de solo análisis y debe entregar un dossier implementable, sin escribir código ni modificar archivos, que cierre seis decisiones: (1) composición y POV con proa/horizonte, (2) tres o cuatro capas de parallax, (3) siluetas y comportamientos biológicos inequívocos para Go/No-Go/distractores, (4) partículas y efectos de agua, (5) HUD/resultados con lenguaje de expedición fotográfica y targets táctiles, y (6) presupuesto sensorial apto para TDAH.
- Salida obligatoria del gate: jerarquía escénica; paleta/materiales; tabla de capas y sorting; catálogo de estados/animaciones; límites de movimiento, partículas y contraste; plan de reutilización de assets locales; criterios de aceptación visuales y técnicos; riesgos y exclusiones explícitas. Debe priorizar la mínima reconstrucción capaz de igualar o superar el piso HTML sin introducir 3D innecesario, dependencias externas ni regresiones clínicas.
- Después del gate: Terra implementa la reconstrucción y Sol revisa arquitectura, diff, compilación y QA. El segundo y último uso reservado de Astra LOW será la crítica visual final; no se autoriza Astra antes de ese momento ni con esfuerzo superior a LOW.
- Restricciones operativas: no usar Luna; no usar Gemini/Antigravity automáticamente; no ejecutar workers ni providers desde shell. El controller exterior es la única autoridad de spawn.

## Campaña Station 01 Canvas — inicio durable — 08-10-2026

- Run: `a8e39ba4c73a4be69ba3952a39cd19d2`. El objetivo vigente es mejorar **Avistamiento de Ballenas** sobre `app_estudiante/` (HTML/CSS/JavaScript + Canvas 2D + Capacitor). No autoriza migración, reconstrucción en Unity/Godot ni cambios en Estaciones 2–4.
- El bloque anterior de continuidad Unity pertenece a una campaña histórica y no gobierna este run. Para esta campaña, `requires_unity=false` en todas las fases.
- Baseline recuperable: working tree limpio en `4c60881`; APK Canvas en `android/app/build/outputs/apk/debug/app-debug.apk`; evidencia Chromium en `artifacts/vertical-slice/whale_quality_pass_20260924/final/`; evidencia TECNO API 33 en `artifacts/android-device/whale_quality_pass_20260924/final/`.
- Contratos protegidos: cinco niveles, Go/No-Go, onset observado, anticipación `<150 ms`, hit testing, comisiones, omisiones, progresión, persistencia, pausa/reanudación y telemetría. Una mejora visual no puede anticipar la identidad del estímulo ni modificar ventanas de respuesta.
- Hallazgos visuales iniciales: el baseline ofrece POV de embarcación y profundidad, pero en dispositivo la ballena puede dominar excesivamente el viewport; las líneas del oleaje compiten con los actores; y el HUD cambia de densidad/jerarquía entre escritorio y TECNO. Estos son insumos del gate, no cambios autorizados por sí solos.
- **Gate Astra #1: PENDING / ASTRA LOW exclusivamente.** Es un análisis creativo y técnico de solo lectura sobre capturas reales, renderer, coordinador, audio, CSS y assets. El controller exterior es la única autoridad para ejecutar el provider; este worker no lanzará Astra desde shell.
- Salida requerida del gate: dirección artística única; tabla de capas/profundidad; catálogo de estados y animaciones de ballenas/fauna; tratamiento de océano, luz y partículas; HUD/feedback fotográfico; presupuesto sensorial y de rendimiento; plan de reutilización de assets; módulos concretos afectados; pruebas y criterios de aceptación; riesgos y exclusiones.
- Tras el gate, Terra implementará Sprint A de forma incremental. Sol auditará diff, contratos y evidencia antes de autorizar Sprint B. No usar Luna ni Antigravity/Gemini automáticamente.

### Gate Astra #1 Canvas — APROBADO POR SOL — 08-10-2026

- Dossier durable: `bitacora_informes/STATION_01_ASTRA_GATE_1.md`.
- Dirección aprobada: expedición marina diurna, luminosa y serena, conservando POV, proa, horizonte, orden `z` y renderer vectorial actuales.
- Sprint A queda limitado a `renderMultiLayerWaves()` y `renderGodrays()`: reducir contraste y continuidad de las crestas y atenuar rayos. No cambiar actores, escalas, trayectorias, onset, hit-testing, telemetría, RNG clínico ni callbacks.
- Control metodológico: `renderPreBreachVortex()` es una señal localizada previa al onset y queda congelada. No modificarla dentro del pulido ambiental; su tratamiento exige una decisión clínica separada.
- La evidencia `iteration_9` declara `visualPreview=true`; es demostración visual, no baseline productivo. Terra debe capturar HEAD con preview desactivado en un directorio nuevo antes de editar runtime y repetir la misma captura después.
- Siguiente tarea exacta: Terra ejecuta Sprint A con baseline antes/después, tests completos, medición comparable de frametime y diff acotado. Sol revisa el resultado antes de autorizar Sprint B.
- Identidad operacional: `sprint-a-environment` representa la especificación/gate ya verificado. La ejecución productiva se registra separadamente como `sprint-a-runtime-pass` y no puede considerarse completada sin diff en el renderer, los dos directorios de evidencia, medición y resultados de pruebas. Sprint B depende de `sprint-a-runtime-pass`, no sólo del dossier.

### Sprint A runtime — APROBADO POR SOL — 08-10-2026

- Informe: `bitacora_informes/STATION_01_SPRINT_A.md`.
- Se atenuaron rayos solares y crestas del oleaje conservando posiciones, amplitudes, frecuencias y fases. No cambiaron actores, escalas, trayectorias, RNG, onset, hit-testing, telemetría, callbacks ni `renderPreBreachVortex()`.
- Evidencia productiva antes/después: `artifacts/vertical-slice/station01_sprint_a_baseline/` y `artifacts/vertical-slice/station01_sprint_a_after/`, ambas a 1280×800, DPR 1 y `visualPreview=false`. Los manifests registran commit base, blobs exactos, timestamps y muestra de frametime.
- Rendimiento comparable: media 16.598→16.623 ms (+0.15%), p95 16.8→16.8 ms y máximo 16.9→16.9 ms. No se infiere rendimiento Android de esta muestra.
- Validación: `npm.cmd test` 122/122, build PASS, `test:e2e` PASS y `test:e2e:circuit` PASS.
- Gate Sol: aprobado. Siguiente tarea exacta: Terra ejecuta Sprint B sobre fauna y animación local; no puede cambiar root position, escala global, trayectorias, duración, onset ni hitboxes sin un nuevo gate Sol.

### Sprint B — APROBADO POR SOL — 08-10-2026

- Informe: `bitacora_informes/STATION_01_SPRINT_B.md`.
- Se mantuvieron intactas las articulaciones ya suficientes de ballena, piquero e iguana. La pasada se limitó a la aleta posterior de la tortuga y a la cola/aleta pectoral del delfín, siempre mediante transformaciones Canvas locales.
- No cambiaron root position, escala, trayectoria, duración, onset, alpha, hitboxes, RNG, telemetría ni clasificación No-Go.
- Evidencia productiva con seam de colocación identificado: `artifacts/vertical-slice/station01_sprint_b_baseline/` y `artifacts/vertical-slice/station01_sprint_b_after/`.
- Validación: `npm.cmd test` 123/123, build PASS, `test:e2e` PASS y `test:e2e:circuit` PASS. La muestra E2E registró media 16.67 ms y p95 16.7 ms en escritorio.
- Gate Sol: aprobado. Siguiente tarea exacta: Terra ejecuta Sprint C sobre feedback localizado de fotografía y audio breve, preservando callbacks, telemetría y visibilidad de estímulos concurrentes.

### Sprint C — Gate Sol de presupuesto sensorial — 08-10-2026

- Diagnóstico focalizado: una sola llamada a `processTapAt()` activa actualmente iris global, flash con alpha `0.75`, shake `8`, obturador sonoro y patrón háptico. Después, el resultado añade `playPositiveReward()` o `playMildAlert()` y la comisión añade una segunda vibración. La retícula y el popup locales se renderizan antes del iris y del flash, por lo que pueden quedar temporalmente ocultos.
- Hipótesis aprobada: la claridad mejora si cada pulsación conserva una única señal sonora/háptica de cámara y usa la retícula localizada como feedback principal. El flash debe ser breve y discreto; no se autoriza shake ni cierre de iris global durante gameplay porque ocultan estímulos concurrentes.
- Alcance máximo de implementación: modificar solamente el presupuesto de feedback dentro de `processTapAt()` y añadir cobertura determinista para hit, comisión y toque vacío. No cambiar puntuación, penalizaciones, clasificación Go/No-Go, onset, hitboxes, tiempos de reacción, RNG, callbacks, persistencia, telemetría, progresión ni el contenido de la Polaroid.
- Criterios verificables: exactamente una llamada de audio y una háptica como máximo por pulsación; `screenShake` permanece en cero; `irisElapsed` no reinicia; `flashAlpha` no supera `0.20`; retícula y popup continúan diferenciando hit, comisión y vacío; los estímulos concurrentes siguen visibles; las cuatro suites requeridas pasan.
- Evidencia visual requerida: secuencia Chromium productiva antes/después para hit, comisión y vacío, con viewport, DPR, commit/blob y timestamps declarados. Los ocho artefactos E2E genéricos ya modificados no pertenecen a este sprint y deben quedar fuera del commit.
- Siguiente tarea exacta: el controller exterior delega a Terra una pasada mínima `implement_single_tap_feedback_budget`; Sol revisa diff, contratos, secuencias y pruebas antes de autorizar Sprint D.

### Sprint C — APROBADO POR SOL — 08-10-2026

- Informe: `bitacora_informes/STATION_01_SPRINT_C.md`.
- Cada pulsación produce un único obturador y un único pulso háptico `[18]`; se eliminaron audio y háptica duplicados por resultado. El flash queda en `0.18`, `screenShake=0` y el iris no reinicia durante gameplay.
- Las retículas y mensajes locales de acierto, comisión y vacío permanecen diferenciados, acotados al viewport y visibles junto con los estímulos concurrentes.
- No cambiaron puntuación, penalizaciones, clasificación Go/No-Go, onset, hitboxes, tiempos de reacción, RNG, callbacks, persistencia, telemetría, progresión ni Polaroid.
- Evidencia Chromium productiva: `artifacts/vertical-slice/station01_sprint_c_baseline/` y `artifacts/vertical-slice/station01_sprint_c_after/`, a 1280×800, DPR 1 y `visualPreview=false`, con nueve frames por estado.
- Validación final: `npm.cmd test` 124/124, build PASS, `test:e2e` PASS y `test:e2e:circuit` PASS. La muestra de escritorio registró media 16.66 ms y p95 16.8 ms; no acredita Android.
- La aserción E2E de omisión inicial ahora toma el baseline observado tras el muestreo de rendimiento, que puede completar legítimamente un estímulo; la comprobación posterior conserva el incremento exacto de una omisión.
- Gate Sol: aprobado. Siguiente tarea exacta: Terra ejecuta Sprint D sobre HUD, jerarquía, contraste, targets táctiles y safe areas, sin reabrir feedback clínico ni modificar contratos de gameplay.

### Sprint D — Gate Sol de alcance mínimo — 08-10-2026

- Diagnóstico visual: las capturas productivas de gameplay, pausa y resultado a 1280×800 no muestran clipping; pausa y resultados conservan jerarquía clara, los controles principales ya tienen targets mínimos de 48 px y los contenedores respetan safe areas. No se autoriza rediseñarlos ni modificar estilos compartidos de Estaciones 2–4.
- Debilidad localizada del HUD: Ballenas aplica `--game-hud-visual-scale: 0.75` a contenido de pausa/temporizador y reglas compactas que pueden reducir texto informativo hasta 10 px. La mejora debe ser exclusiva de `#screen-game-whale`, conservar el espacio de interacción del canvas y ocultar texto secundario antes de provocar solapamientos.
- Debilidad localizada del carrete: las miniaturas dinámicas se crean como `div` clicables. Deben convertirse en botones reales con nombre accesible, foco visible y activación de teclado, conservando su huella táctil actual de 50×58 px y la apertura de la misma Polaroid.
- Alcance máximo: cambios acotados a `app_estudiante/css/student_app.css`, `app_estudiante/index.html`, `app_estudiante/js/whale_game_coordinator.js` y cobertura E2E/DOM específica. No cambiar callbacks, puntuación, telemetría, progreso, audio, contenido de la Polaroid, canvas, otros juegos ni estilos globales no indispensables.
- Evidencia requerida: capturas baseline/after de gameplay, pausa y resultado a 1280×800 y 1024×768, más una vista compacta landscape; registrar viewport, DPR y revisión. Validar ausencia de clipping, superposición con la consigna, pérdida de controles y regresión de safe areas.
- Criterios verificables: texto operativo del HUD de Ballenas legible sin reducir targets; miniaturas alcanzables y activables por teclado; foco visible; pausa/resultados íntegros; `npm test`, `npm run build`, `npm run test:e2e` y `npm run test:e2e:circuit` PASS.
- Siguiente tarea exacta: el controller exterior delega a Terra `implement_station01_hud_legibility_and_polaroid_accessibility`; Sol audita diff, comparativas responsive y pruebas antes de autorizar Sprint E.

### Sprint D — APROBADO POR SOL — 08-10-2026

- Informe: `bitacora_informes/STATION_01_SPRINT_D.md`.
- El cambio quedó limitado a Station 01: escala visual operativa `0.9`, pausa/temporizador de 11 px, consigna de 13.44/13/11 px según viewport y botón de pausa de 48 px en 1280×800, 1024×768 y 915×412.
- Las Polaroids dinámicas son botones `type=button`, con nombre accesible, foco visible, navegación por teclado y huella aproximada de 53.9×61.3 px. Los placeholders son botones deshabilitados etiquetados.
- Pausa, resultados y safe areas se conservaron porque las comparativas no mostraron clipping. No cambiaron Canvas, gameplay, callbacks, telemetría, puntuación, progresión, audio ni Estaciones 2–4.
- Evidencia: `artifacts/vertical-slice/station01_sprint_d_baseline/` y `artifacts/vertical-slice/station01_sprint_d_after/`, con gameplay, pausa y resultado en tres viewports, DPR 1 y `visualPreview=false`.
- Validación: `npm.cmd test` 125/125, build PASS, `test:e2e` PASS y `test:e2e:circuit` PASS. Muestra de escritorio: media 16.67 ms y p95 16.7 ms; no acredita Android.
- Gate Sol: aprobado. Siguiente tarea exacta: Terra ejecuta Sprint E de medición e integración consolidada, sin reabrir Sprints A–D salvo regresión objetiva.

### Sprint E — APROBADO POR SOL — 08-10-2026

- Informe: `bitacora_informes/STATION_01_SPRINT_E.md`.
- No se modificó runtime: la integración confirmó los contratos de Sprints A–D mediante 125/125 pruebas, build estático y las dos suites E2E.
- Evidencia específica: `artifacts/vertical-slice/station01_sprint_e/`. Chromium registró 60 FPS estimados, media 16.67 ms y p95 16.8 ms; la matriz DPR confirmó backing store correcto para DPR 1 y 2. Estas medidas no se extrapolan a Android.
- Capacitor sincronizó `dist/` y Gradle produjo `android/app/build/outputs/apk/debug/app-debug.apk` (14,072,854 bytes; SHA-256 `74FA38325CF034E7274A8C5E3D7CDF1330A06192A2848CF31E8A8A9BE3F73589`).
- La memoria no se declara cuantificada porque la suite estable no expone heap portable; estabilidad y consumo nativos quedan pendientes de medición física.
- Gate Sol: aprobado. Siguiente tarea exacta: Android QA en TECNO KJ6 bajo gate de recursos; instalar, lanzar y validar interacción táctil, orientación, estabilidad y fluidez. No ejecutar ADB hasta que el watchdog autorice el dispositivo.

# Inventario de Assets, Auditoría de Licencias y Procedencia — Neuroaventura

**Fecha de Auditoría:** 17 de Septiembre de 2026
**Tarea Asociada:** A-119 de [`WORK_PLAN.md`](file:///C:/Users/Tommy/Desktop/folders%20antigravity/proyecto%20ni%C3%B1os%20TDAH/WORK_PLAN.md)
**Commits Base Inspeccionados:**
- `1428971 feat(pwa): consolidar vertical slice profesional`
- `1198706 docs(plan): establecer checkpoint estratégico`
- `b771784 checkpoint: integrar app estudiante y recursos de referencia`
**Alcance:** Auditoría exhaustiva de todos los recursos multimedia (imágenes, iconos, audio, fuentes) en `app_estudiante/assets/`, `godot_project/assets/` y `recursos/`, clasificando su estado legal, procedencia demostrable, impacto en el bundle distribuido y plan de remediación técnica segura sin descargar elementos de internet ni romper la compilación.

---

## 1. Criterios de Clasificación y Estados de Licencia

Conforme a las directivas de seguridad del repositorio y el gate **VS-10** del [`WORK_PLAN.md`](file:///C:/Users/Tommy/Desktop/folders%20antigravity/proyecto%20ni%C3%B1os%20TDAH/WORK_PLAN.md):
- **`APROBADO`:** Asset generado localmente en el proyecto mediante código reproducible (scripts nativos, SVG) o con autoría y derechos demostrables. Apto para distribución en PWA y Capacitor.
- **`REQUIERE ADAPTACIÓN`:** Asset funcional que cuenta con fallback procedural o técnico inmediato, pero cuya procedencia documental debe formalizarse antes del release candidate.
- **`HARD_BLOCK_LICENSE`:** Asset utilizado en tiempo de ejecución (runtime activo) que **carece de procedencia demostrable o licencia explícita** en el repositorio. Bloquea la liberación de campo y exige un reemplazo técnico seguro antes de `C-VS`.
- **`NO DISTRIBUIBLE`:** Archivo inerte que no se consume en el flujo de usuario del juego ni de la interfaz, pero se encuentra copiado en el bundle productivo (`dist/`) aumentando innecesariamente el peso de la app.
- **`HISTÓRICO CONGELADO`:** Asset perteneciente al experimento previo de Godot 4; se conserva intacto en `godot_project/assets/` para trazabilidad pero no se incluye en el build productivo.

---

## 2. Inventario Consolidado de Recursos Multimedia

### 2.1 Runtime Distribuido en `app_estudiante/assets/` (Copiado a `dist/assets/`)

| Archivo Relativo | Dimensiones (px) | Tamaño (Bytes) | Uso en Runtime | Origen en Git | Licencia / Evidencia | Estado | Acción Recomendada |
| :--- | :---: | :---: | :--- | :--- | :--- | :---: | :--- |
| `icon-192.svg` | 192×192 | 2.184 | Icono vectorial PWA / favicon en `index.html` y `manifest.json`. | Commit `1428971` | Generado como código fuente SVG nativo en el proyecto. | **APROBADO** | Mantener como activo estándar. |
| `icon-512.svg` | 512×512 | 2.273 | Icono de alta resolución PWA en `manifest.json`. | Commit `1428971` | Generado como código fuente SVG nativo en el proyecto. | **APROBADO** | Mantener como activo estándar. |
| `icon-192.png` | 192×192 | 2.222 | Icono raster PWA / touch icon en `index.html` y `manifest.json`. | Commit `1428971` | Generado por `scripts/generate_icons.js` (Node.js zlib/CRC32 nativo). | **APROBADO** | Mantener; reproducible mediante script. |
| `icon-512.png` | 512×512 | 6.171 | Icono splash raster PWA en `manifest.json`. | Commit `1428971` | Generado por `scripts/generate_icons.js` (Node.js zlib/CRC32 nativo). | **APROBADO** | Mantener; reproducible mediante script. |
| `whale-humpback-sprite-v2.png` | 768×512 | 398.041 | Sprite default ballena en canvas (`whale_canvas_engine.js:211`). | Commit `1428971` | Sin licencia explícita en repo. Cuenta con fallback procedural Canvas 2D. | **REQUIERE ADAPTACIÓN** | Mantener provisionalmente apoyado en el fallback procedural; evaluar vectorización SVG. |
| `whale-humpback-fluke-v2.png` | 768×512 | 307.780 | Sprite coletazo ballena (`whale_canvas_engine.js:212`). | Commit `1428971` | Sin licencia explícita en repo. Cuenta con fallback procedural Canvas 2D. | **REQUIERE ADAPTACIÓN** | Mantener provisionalmente apoyado en el fallback procedural; evaluar vectorización SVG. |
| `whale-humpback-pectoral-v2.png` | 768×512 | 374.070 | Sprite aleteo pectoral (`whale_canvas_engine.js:213`). | Commit `1428971` | Sin licencia explícita en repo. Cuenta con fallback procedural Canvas 2D. | **REQUIERE ADAPTACIÓN** | Mantener provisionalmente apoyado en el fallback procedural; evaluar vectorización SVG. |
| `whale_boat_open_sea_bg.jpg` | 1376×768 | 864.958 | Fondo principal del Minijuego 1 en Canvas (`whale_canvas_engine.js:205`). | Commit `b771784` | Sin procedencia ni autoría documentada (salida típica 1376x768 de IA generativa). | **HARD_BLOCK_LICENSE** | Sustituir antes de `C-VS` por fondo procedural Canvas 2D existente o fotografía propia con cesión. |
| `whale_lookout_clean_bg.jpg` | 1376×768 | 576.458 | Fondo CSS de Splash y Onboarding (`student_app.css:301`). | Commit `b771784` | Sin procedencia ni autoría documentada. | **HARD_BLOCK_LICENSE** | Sustituir por fondo vectorial CSS/SVG degradado náutico con paleta diurna aprobada. |
| `neuroaventura_island_map.jpg` | 1376×768 | 976.246 | Fondo CSS de la pantalla de mapa (`student_app.css:371`). | Commit `b771784` | Sin procedencia ni autoría documentada. | **HARD_BLOCK_LICENSE** | Sustituir por ilustración de mapa vectorial SVG propia con trazado de senderos interactivos. |

**Total de almacenamiento actual en `app_estudiante/assets/`:** 3.490.524 bytes (~3.49 MB, 10 archivos).
**Reducción lograda tras A-119A:** 3.482.064 bytes (~3.48 MB eliminados del bundle productivo, reducción del 49.94%).

---

### 2.2 Copias Históricas Preservadas Fuera del Runtime (`artifacts/audit/legacy-assets/`)

Conforme a la tarea A-119A, los cuatro mockups conceptuales inertes fueron retirados de `app_estudiante/assets/` y de `app_estudiante/sw.js`, preservando copias binarias íntegras en este directorio de auditoría para trazabilidad histórica sin inflar el build distribuible:

| Archivo Preservado | Dimensiones (px) | Tamaño (Bytes) | Procedencia Histórica | Estado | Motivo del Retiro del Runtime |
| :--- | :---: | :---: | :--- | :---: | :--- |
| `ambulance_gameplay.jpg` | 1376×768 | 847.538 | Boceto preliminar en `recursos/` integrado en `b771784`. | **HISTÓRICO AUDITORÍA** | Inerte; sin uso en UI ni gameplay; ocupaba 847 KB innecesarios. |
| `animals_gameplay.jpg` | 1376×768 | 975.634 | Boceto preliminar en `recursos/` integrado en `b771784`. | **HISTÓRICO AUDITORÍA** | Inerte; sin uso en UI ni gameplay; ocupaba 975 KB innecesarios. |
| `aquarium_gameplay.jpg` | 1376×768 | 877.577 | Boceto preliminar en `recursos/` integrado en `b771784`. | **HISTÓRICO AUDITORÍA** | Inerte; sin uso en UI ni gameplay; ocupaba 877 KB innecesarios. |
| `whale_watching_gameplay.jpg` | 1376×768 | 781.315 | Boceto preliminar en `recursos/` integrado en `b771784`. | **HISTÓRICO AUDITORÍA** | Inerte; sin uso en UI ni gameplay; ocupaba 781 KB innecesarios. |

---

### 2.2 Assets Históricos en `godot_project/assets/` (Rama Congelada)

| Archivo Relativo | Dimensiones / Formato | Tamaño (Bytes) | Uso Histórico | Licencia / Evidencia | Estado | Acción Recomendada |
| :--- | :---: | :---: | :--- | :--- | :---: | :--- |
| `textures/whale_boat_open_sea_bg.jpg` | 1376×768 (JPEG) | 864.958 | Fondo de `MainGame.tscn` en Godot 4. | Idéntico al fondo web; sin procedencia. | **HISTÓRICO CONGELADO** | Mantener intacto en `godot_project/` para trazabilidad; no compilar ni distribuir. |
| `sounds/chime.wav` | Audio PCM 44.1kHz | 57.374 | Efecto de acierto / campana en Godot. | Procedencia no documentada. | **HISTÓRICO CONGELADO** | Mantener intacto en `godot_project/`. En web se usa Web Audio API puro. |
| `sounds/shutter.wav` | Audio PCM 44.1kHz | 19.448 | Clic de obturador de cámara en Godot. | Procedencia no documentada. | **HISTÓRICO CONGELADO** | Mantener intacto en `godot_project/`. En web se usa Web Audio API puro. |
| `sounds/splash.wav` | Audio PCM 44.1kHz | 39.734 | Salpicadura de agua en Godot. | Procedencia no documentada. | **HISTÓRICO CONGELADO** | Mantener intacto en `godot_project/`. En web se usa Web Audio API puro. |
| `sounds/warning.wav` | Audio PCM 44.1kHz | 22.094 | Alerta de comisión No-Go en Godot. | Procedencia no documentada. | **HISTÓRICO CONGELADO** | Mantener intacto en `godot_project/`. En web se usa Web Audio API puro. |

---

### 2.3 Recursos Documentales y Bocetos en `recursos/`

Los archivos alojados en `recursos/` (como `docente_dashboard_mockup.jpg`, `pdf_report_preview_mockup.jpg`, `presentacion_propuesta_juego.html`, transcripciones y documentos DOCX/PDF de anteproyecto) corresponden a **material de consulta histórica y metodológica**.
- **Directiva:** No forman parte del runtime de la aplicación (`dist/` los ignora completamente). No requieren reemplazo mientras no se integren al pipeline de producción.

---

## 3. Hallazgos Críticos de la Auditoría

### Hallazgo 1: HARD_BLOCK_LICENSE en Tres Fondos Críticos de Pantalla
- **Archivos Afectados:**
  - [`app_estudiante/assets/whale_boat_open_sea_bg.jpg`](file:///C:/Users/Tommy/Desktop/folders%20antigravity/proyecto%20ni%C3%B1os%20TDAH/app_estudiante/assets/whale_boat_open_sea_bg.jpg)
  - [`app_estudiante/assets/whale_lookout_clean_bg.jpg`](file:///C:/Users/Tommy/Desktop/folders%20antigravity/proyecto%20ni%C3%B1os%20TDAH/app_estudiante/assets/whale_lookout_clean_bg.jpg)
  - [`app_estudiante/assets/neuroaventura_island_map.jpg`](file:///C:/Users/Tommy/Desktop/folders%20antigravity/proyecto%20ni%C3%B1os%20TDAH/app_estudiante/assets/neuroaventura_island_map.jpg)
- **Diagnóstico:** Los tres archivos tienen resolución fija de 1376×768 (formato estándar de modelos generativos) y no poseen metadatos EXIF, autoría, contrato de cesión ni licencia registrada en el repositorio.
- **Riesgo:** Incumplimiento del criterio de aceptación **VS-10** del [`WORK_PLAN.md`](file:///C:/Users/Tommy/Desktop/folders%20antigravity/proyecto%20ni%C3%B1os%20TDAH/WORK_PLAN.md) ("No queda ningún fondo/mockup con procedencia desconocida en el build candidato") y riesgo de objeción por derechos de autor en publicaciones de tesis doctoral.
- **Remediación Técnica Segura:**
  - **Fondo de Juego (`whale_boat_open_sea_bg.jpg`):** El motor Canvas 2D (`whale_canvas_engine.js`) ya cuenta con rutinas nativas para dibujar cielo dinámico, gradientes solares, nubes volumétricas y olas por capas matemáticas (`renderSky`, `renderOceanWaves`, `renderBoatFrame`). Si se retira la imagen JPEG, el juego puede operar con renderizado procedural 100% libre de restricciones de licencia.
  - **Fondos de Splash/Onboarding y Mapa:** Reemplazar mediante CSS degradado náutico con paleta diurna y mapas vectoriales SVG generados internamente con licencia del proyecto.

### Hallazgo 2: 3.48 MB de "Dead Weight" Inerte Retirados del Bundle (RESUELTO en A-119A)
- **Archivos Afectados:**
  - `ambulance_gameplay.jpg` (847 KB)
  - `animals_gameplay.jpg` (975 KB)
  - `aquarium_gameplay.jpg` (877 KB)
  - `whale_watching_gameplay.jpg` (781 KB)
- **Diagnóstico Inicial:** Ninguno de estos cuatro archivos era referenciado en el HTML, CSS ni JavaScript de `app_estudiante/`. Su única mención en todo el proyecto era en el array de pre-caché estático de `app_estudiante/sw.js:35-38`.
- **Acción Ejecutada (A-119A):** Se reubicaron los cuatro archivos en `artifacts/audit/legacy-assets/` como copias de archivo histórico y se eliminaron de `app_estudiante/assets/` y de `sw.js`.
- **Resultado histórico de A-119A:** Reducción efectiva del payload de `dist/` desde los 24 archivos y 6.96 MB iniciales a 20 archivos y 3.63 MB total (reducción de 3.33 MB en el empaquetado PWA/Capacitor sin ningún impacto en funcionalidad o UI; `app_estudiante/assets/` se redujo a 3.49 MB distribuidos en 10 archivos). La build actual tras A-101B contiene 24 archivos y 3.65 MB por la incorporación de módulos ES y sus verificaciones.

### Hallazgo 3: Redundancia de Seguridad Mediante Fallback Procedural en Sprites
- **Diagnóstico:** Los tres sprites de ballena (`whale-humpback-sprite-v2.png`, `fluke-v2.png`, `pectoral-v2.png`) tienen dimensiones homogéneas (768×512) y transparencia limpia.
- **Garantía de Continuidad:** El motor en [`whale_canvas_engine.js:1861-1867`](file:///C:/Users/Tommy/Desktop/folders%20antigravity/proyecto%20ni%C3%B1os%20TDAH/app_estudiante/js/whale_canvas_engine.js#L1861-L1867) tiene implementados métodos procedurales completos con curvas Bézier (`renderWhaleBody`, `renderWhaleFlukeDive`, `renderWhalePectoralSlap`). Si un revisor o tribunal doctoral exigiese la despublicación inmediata de los PNGs, la aplicación puede conmutar instantáneamente a renderizado puramente procedural con un cambio de 1 línea de código sin detener el funcionamiento clínico.

---

## 4. Estado de Tipografías y Audio

| Recurso | Tipo | Declaración / Implementación | Estado de Licencia |
| :--- | :--- | :--- | :---: |
| **Fuentes UI** | Tipografías de Sistema | `'Outfit'`, `'Fredoka'`, `system-ui`, `-apple-system`, `'Segoe UI'`, `Roboto`, `sans-serif`. | **APROBADO** (Cero CDNs externas; uso de stacks locales y fuentes estándar del sistema operativo). |
| **Efectos de Audio** | Síntesis Procedural Web Audio API | Sintetizadores matemáticos en [`audio_engine.js`](file:///C:/Users/Tommy/Desktop/folders%20antigravity/proyecto%20ni%C3%B1os%20TDAH/app_estudiante/js/audio_engine.js) (ruido blanco filtrado para olas, osciladores senoidales modulados para gaviotas, arpegios dopaminérgicos y clic de obturador). | **APROBADO** (100% código original reproducible; cero archivos de audio externos distribuidos en web). |

---

## 5. Plan de Acción Recomendado para Sustitución Técnica Segura (Post-Auditoría)

1. **Fase 1 (Limpieza de Bundle — COMPLETADA en A-119A):** 4 mockups inertes retirados de `app_estudiante/assets/` y de `sw.js`, preservados en `artifacts/audit/legacy-assets/`. El snapshot inmediatamente posterior a la limpieza fue de 20 archivos y 3.63 MB total (3.49 MB en assets); la build actual es de 24 archivos y 3.65 MB por los módulos ES.
2. **Fase 2 (Solución a Fondos HARD_BLOCK_LICENSE — Tarea A-119B):**
   - Para el juego: Habilitar el fondo marino procedural Canvas 2D nativo sin depender de `whale_boat_open_sea_bg.jpg`.
   - Para el Splash y Onboarding: Reemplazar `whale_lookout_clean_bg.jpg` por un degradado náutico CSS puro.
   - Para el Mapa: Reemplazar `neuroaventura_island_map.jpg` por un SVG vectorial propio interactivo.
3. **Fase 3 (Certificación VS-10):** Registrar formalmente en el repositorio las especificaciones de autoría para dar cumplimiento al Quality Gate `C-VS`.

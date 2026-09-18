# Repository Guidelines

## Project Structure & Module Organization

`app_estudiante/` es el núcleo productivo oficial del proyecto (arquitectura web-first PWA en HTML5/CSS/JavaScript + Canvas 2D, con empaquetado previsto para Android mediante Capacitor). Contiene la aplicación (`index.html`, `manifest.json`, `sw.js`), hojas de estilo (`css/`), lógica del cliente, módulos de telemetría y canvas (`js/`) y recursos multimedia (`assets/`).
`godot_project/` se conserva como experimento histórico congelado; no es la línea de producción activa y no debe ser modificado salvo decisión formal de reversión.
`tests/` aloja las suites de pruebas automatizadas: pruebas unitarias TAP (`tests/*.test.js`, runner `tests/run_all.js`) y pruebas E2E con navegador real (`tests/e2e/smoke_e2e.js`).
`scripts/` provee herramientas de compilación estática reproducible (`scripts/build_static.js`) y servidor de desarrollo local (`scripts/dev_server.js`).
`dist/` es el directorio generado por la compilación estática autocontenida y lista para PWA/Capacitor (ignorado en Git).
`recursos/` contiene investigación, bocetos, transcripciones y documentos fuente; tratar como material de referencia y no como código en runtime.
`bitacora_informes/` contiene la memoria técnica histórica de arquitectura y sus utilidades asociadas.
El directorio ignorado `tools/` provee binarios locales de Godot para fines históricos y nunca debe confirmarse en Git.

## Build, Test, and Development Commands

Flujo de desarrollo principal (Node.js / npm):
- `npm run dev`: Inicia el servidor estático local de desarrollo con encabezados MIME correctos y control de caché en `http://localhost:8000`.
- `npm run build`: Ejecuta la compilación estática reproducible a `dist/` validando integridad y ausencia estricta de dependencias o CDNs externas.
- `npm run preview`: Sirve los archivos locales para previsualización con el servidor estático de desarrollo.
- `npm test`: Ejecuta la batería de pruebas unitarias TAP (`node tests/run_all.js`: telemetría CPT, persistencia y estado de sesión).
- `npm run test:e2e`: Ejecuta la prueba de integración E2E de la vertical slice (`node tests/e2e/smoke_e2e.js`) con Chromium real, validando flujo táctil, resultado, retorno, vistas responsivas y offline.

Comandos históricos (Godot 4 - rama congelada de referencia):
- `./ejecutar_juego_godot.bat`: Lanza la escena principal de Godot en el entorno local de Windows.
- `./tools/godot/Godot_v4.7.2-stable_win64_console.exe --headless --path ./godot_project --script res://scripts/TestAllLevels.gd`: Valida configuración histórica de niveles en Godot.
- `./tools/godot/Godot_v4.7.2-stable_win64_console.exe --headless --path ./godot_project --script res://scripts/TestGameSimulation.gd`: Ejecuta simulación CPT histórica en Godot.

## Coding Style & Naming Conventions

En JavaScript y CSS (núcleo productivo): utilizar dos espacios de sangría, identificadores `camelCase`, módulos ES nativos donde aplique y separación estricta de responsabilidades (evitar introducir dependencias de frameworks o librerías externas sin gate arquitectónico previo). Mantener el español en textos de interfaz y codificación UTF-8 sin BOM.
En GDScript (código histórico de Godot): respetar sangría con tabs, `snake_case` para variables y funciones, `PascalCase` para nodos y clases, y rutas `res://`. No editar metadatos autogenerados (`.godot/`, `.import`, `.uid`).

## Testing Guidelines

Las pruebas automatizadas principales se ejecutan con Node.js en `tests/`:
- `npm test` valida unitariamente los algoritmos de telemetría (milisegundos reales de reacción, detección de anticipación < 150 ms, clasificación Go/No-Go), el repositorio de almacenamiento (IndexedDB con fallback a localStorage) y el aislamiento por perfil de sesión.
- `npm run test:e2e` valida el flujo visual y de interacción en resoluciones landscape (1280x800, 1024x768), la barrera de orientación portrait y el funcionamiento offline PWA.
- Toda modificación debe superar `npm test` y `npm run build` sin errores antes de ser aceptada.
- Las pruebas en `godot_project/` (`Test*.gd`) se conservan únicamente como suite de referencia del experimento previo.

## Commit & Pull Request Guidelines

El historial utiliza mensajes breves en español bajo formato Conventional Commits, tales como `feat(pwa): ...`, `fix(canvas): ...`, `test(telemetry): ...` y `docs: ...`; `checkpoint:` se reserva para instantáneas amplias de integración. Mantener commits concisos e imperativos. Explicar cambios de comportamiento, listar comandos de validación ejecutados y adjuntar evidencia si hubo cambios visuales. Nunca incluir datos identificables de menores (PII) ni registros clínicos reales en fixtures, logs, capturas o commits.

## Orquestación Codex + Antigravity

- **Roles principales:** Codex actúa como arquitecto principal, orquestador y auditor final. Antigravity mantiene una conversación principal persistente por proyecto.
- **Comando normal de delegación:** La orden normal para interactuar con Antigravity CLI es:
  `agy -c -p "<TAREA>" --model gemini-3.8-flash-high --output-format json`
  - El flag `-c` conserva el contexto histórico y las decisiones previas dentro de la conversación del proyecto.
  - Antigravity resuelve según el workspace actual; Codex debe verificar siempre la raíz correcta del proyecto antes de llamar a `agy`.
- **Uso de agentes especializados (subagentes):**
  - **No usar `--agent`** con `developer`, `tester`, `reviewer` o `researcher` como mecanismo normal.
  - La conversación principal debe invocar esos perfiles como subagentes cuando corresponda según las necesidades de la tarea.
- **Responsabilidades de los perfiles:**
  - `researcher`: investiga *codebase*, arquitectura, documentación y restricciones previas.
  - `developer`: implementa, refactoriza, corrige código y hace trabajo mecánico de ingeniería.
  - `tester`: realiza pruebas independientes, compilación, validación, reproducción de errores y detección de regresiones.
  - `reviewer`: hace segunda revisión independiente, inspecciona *diffs* y busca defectos, riesgos y problemas de arquitectura (sin sustituir a Codex).
- **Flujo de trabajo y criterios de delegación:**
  - Codex no debe implementar directamente trabajo rutinario si Antigravity puede resolverlo razonablemente.
  - Codex debe dividir objetivos grandes en tareas verificables antes de delegarlas.
  - **Tareas pequeñas:** no usar agentes innecesarios para evitar sobrecostes.
  - **Tareas complejas:** seguir preferentemente el ciclo **investigación → implementación → pruebas → revisión**, usando solo las etapas necesarias.
  - Aplicar siempre la **mínima modificación necesaria** en cada intervención.
- **Auditoría, supervisión y corrección por Codex:**
  - Codex audita mediante `git status`, `git diff`, lectura del código afectado y tests o compilaciones pertinentes.
  - **`SUCCESS` nunca basta:** no dar por concluida una tarea únicamente porque Antigravity o los subagentes reporten éxito.
  - Cuando haya errores o desviaciones, enviar instrucciones concretas de corrección a la misma conversación con `-c`.
  - Puede realizar varios ciclos de implementación, revisión y corrección.
  - Tras varios intentos razonables, Codex puede intervenir directamente o cambiar de estrategia.
- **Seguridad y restricciones del entorno:**
  - Verificar siempre el proyecto correcto antes de `agy`.
  - No acceder a proyectos hermanos salvo instrucción explícita; mantenerse estrictamente dentro del Project/workspace actual.
  - Antes de modificar el proyecto, comprobar siempre `git status`.
  - Nunca usar `--dangerously-skip-permissions`.
  - No ejecutar `git clean`, `git reset --hard`, force push ni operaciones Git destructivas.
  - No crear remotos, no hacer push y no configurar servicios Git remotos.
  - El usuario puede dar únicamente objetivos de alto nivel y Codex planifica, delega, supervisa, corrige y valida con la menor intervención humana posible.

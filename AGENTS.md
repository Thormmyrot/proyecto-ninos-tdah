# Repository Guidelines

## Project Structure & Module Organization

`godot_project/` is the primary Godot 4 application. Keep reusable GDScript in `godot_project/scripts/`, scene definitions in `godot_project/scenes/`, shaders in `godot_project/shaders/`, and imported media under `godot_project/assets/`. `app_estudiante/` contains the browser prototype (`index.html`, `css/`, `js/`, and `assets/`). `recursos/` holds research, mockups, transcripts, and source documents; treat it as reference material rather than runtime code. `bitacora_informes/` contains the architecture log and its PDF-generation assets. The ignored `tools/` directory provides local Godot binaries and must not be committed.

## Build, Test, and Development Commands

- `./ejecutar_juego_godot.bat` launches the main scene with the bundled Windows Godot editor/runtime.
- `./tools/godot/Godot_v4.7.2-stable_win64_console.exe --headless --path ./godot_project --script res://scripts/TestAllLevels.gd` validates configuration and actor creation across all five levels.
- `./tools/godot/Godot_v4.7.2-stable_win64_console.exe --headless --path ./godot_project --script res://scripts/TestGameSimulation.gd` runs the CPT go/no-go integration simulation.
- `python -m http.server 8000 --directory app_estudiante` serves the browser prototype at `http://localhost:8000`.

No export preset or packaged build is currently committed; run the project directly during development.

## Coding Style & Naming Conventions

Follow Godot conventions: tabs in GDScript, `snake_case` for functions and variables, `PascalCase` for named classes/scenes, typed declarations where practical, and `res://` paths for project resources. In JavaScript and CSS, preserve the existing two-space indentation and camelCase identifiers. Keep user-facing Spanish copy and UTF-8 encoding intact. Do not edit generated `.godot/`, `.import`, or `.uid` metadata manually.

## Testing Guidelines

Tests are assertion-based `SceneTree` scripts named `Test*.gd`. Add focused assertions when changing level rules, scoring, touch handling, or actor lifecycles. Run both headless scripts before submitting gameplay changes; a nonzero exit or assertion failure blocks the change. Manually smoke-test touch/mouse behavior and the browser prototype when UI or assets change.

## Commit & Pull Request Guidelines

History uses concise Spanish Conventional Commit-style subjects, such as `feat(godot4): ...` and `test(godot4): ...`; `checkpoint:` is reserved for broad integration snapshots. Keep commits scoped and imperative. Pull requests should explain behavior changes, list validation commands, link the relevant issue or design reference, and include screenshots or short recordings for visual changes. Never include real child-identifying or clinical data in fixtures, logs, screenshots, or commits.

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

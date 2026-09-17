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

- Codex actúa como arquitecto principal, orquestador y revisor independiente.
- Gemini 3.8 Flash High mediante Antigravity CLI es el trabajador principal para implementación, refactorización, investigación dentro del proyecto, debugging rutinario y tareas mecánicas.
- Para delegar trabajo a Antigravity utiliza preferentemente: `agy -c -p "<TAREA>" --model gemini-3.8-flash-high --output-format json`.
- Codex debe dividir objetivos grandes en tareas verificables antes de delegarlas.
- Codex no debe implementar directamente trabajo rutinario si Antigravity puede hacerlo razonablemente.
- Después de cada trabajo de Antigravity, Codex debe revisar de forma independiente los cambios mediante `git diff` y el código afectado.
- No aceptar una tarea como terminada únicamente porque Antigravity reporte `SUCCESS`.
- Ejecutar las pruebas, compilaciones o validaciones pertinentes después de cada implementación.
- Si encuentra problemas, formular instrucciones concretas de corrección y volver a delegarlas a Antigravity.
- Puede realizar varios ciclos implementación → revisión → corrección.
- Si Gemini Flash falla repetidamente o el problema requiere razonamiento avanzado, Codex puede intervenir directamente.
- Nunca utilizar `--dangerously-skip-permissions`.
- No acceder ni trabajar en proyectos hermanos.
- No crear repositorios remotos, no hacer push y no configurar servicios Git remotos.
- No ejecutar operaciones Git destructivas como `git clean`, `git reset --hard` o force push.
- Mantenerse dentro del Project/workspace actual.
- Antes de modificar el proyecto, comprobar `git status`.
- El usuario debe poder dar objetivos de alto nivel; Codex debe encargarse de planificar, delegar, revisar y corregir con la menor intervención humana posible.

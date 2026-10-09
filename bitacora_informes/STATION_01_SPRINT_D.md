# Station 01 — Sprint D: HUD y accesibilidad

Fecha: 08-10-2026
Run: `a8e39ba4c73a4be69ba3952a39cd19d2`

## Resultado

La pasada se limitó al HUD de Ballenas y al carrete de Polaroids. No se rediseñaron pausa o resultados porque la evidencia inicial ya mostraba jerarquía, contención y safe areas correctas.

El contenido operativo del HUD de Ballenas usa ahora escala visual `0.9`; la pausa y el temporizador pasan de 10 px a 11 px. La consigna conserva 13.44 px a 1280×800, 13 px a 1024×768 y 11 px en landscape compacto, donde las reglas existentes pueden ocultarla para priorizar el canvas. El botón de pausa mantiene 48 px de altura en los tres viewports.

Las Polaroids dinámicas se crean como botones `type="button"`, con nombre accesible específico, foco visible y activación nativa por teclado. Conservan una huella renderizada aproximada de 53.9×61.3 px y abren el mismo modal. Los placeholders iniciales son botones deshabilitados con etiqueta explícita.

## Alcance preservado

No se modificaron Canvas, callbacks de gameplay, puntuación, telemetría, progresión, audio, contenido de la Polaroid ni estilos de Estaciones 2–4. Pausa, resultados y safe areas sólo se verificaron.

## Evidencia responsive

- Baseline: `artifacts/vertical-slice/station01_sprint_d_baseline/`.
- Resultado: `artifacts/vertical-slice/station01_sprint_d_after/`.
- Viewports: 1280×800, 1024×768 y 915×412; DPR 1; `visualPreview=false`.
- Estados por viewport: gameplay, pausa y resultado.

Baseline: botón pausa de 44 px en tablet; pausa/temporizador a 10 px; miniaturas `DIV`, sin nombre accesible y `tabIndex=-1`.

Resultado: botón pausa de 48 px en todos los viewports; pausa/temporizador a 11 px; miniatura dinámica `BUTTON`, `type=button`, nombre accesible y `tabIndex=0`.

La inspección visual no encontró clipping en gameplay, pausa o resultado. En landscape compacto se conserva el canvas libre y los controles esenciales permanecen visibles.

## Validación

- `node --check`: coordinador y capturador PASS.
- `npm.cmd test`: PASS, 125/125.
- `npm.cmd run build`: PASS, 35 archivos y 4.86 MB.
- `npm.cmd run test:e2e`: PASS con Chromium real.
- `npm.cmd run test:e2e:circuit`: PASS, circuito productivo 1→2→3→4.
- Muestra de escritorio: 60 FPS estimados, media 16.67 ms y p95 16.7 ms. No acredita Android.

## Gate Sol

Sprint D aprobado. Sprint E puede iniciar la integración y medición consolidada; cualquier cambio nuevo deberá responder a una regresión medida y no reabrir los sprints visuales ya verificados.

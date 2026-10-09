# Station 01 — Sprint A: Environmental rendering

Fecha: 08-10-2026

Run: `a8e39ba4c73a4be69ba3952a39cd19d2`

## Resultado

Sprint A aprobado. Se redujo la competencia visual del océano sin alterar la lógica Go/No-Go ni la geometría de los estímulos.

- `renderGodrays()` reduce la opacidad máxima de los rayos de `0.22` a `0.08`.
- Las ocho capas de `renderMultiLayerWaves()` conservan posición, amplitud, frecuencia y fase.
- Las crestas pasan a opacidades `0.12–0.28`, grosores `0.7–1.4` CSS px, segmentos deterministas y extremos atenuados.
- No se modificaron actores, escalas, trayectorias, RNG, onset, hit-testing, telemetría, callbacks ni `renderPreBreachVortex()`.

## Evidencia visual

- Baseline productivo: `artifacts/vertical-slice/station01_sprint_a_baseline/`.
- Resultado: `artifacts/vertical-slice/station01_sprint_a_after/`.
- Ambas secuencias usan Chromium real, `1280x800`, DPR 1, `visualPreview=false`, siete frames y timestamps reales.
- La comparación muestra menor patrón de rejilla sobre la zona de actores, mejor lectura de silueta y profundidad conservada. La pose del actor no es idéntica entre secuencias porque el gameplay productivo no fija el ensayo; la comparación ambiental se apoya en viewport, DPR y configuración equivalentes.
- El commit base es `4c6088155e2eea04d5900529b904b35d65f16989`. Los manifests registran blobs exactos para diferenciar el renderer baseline (`e81c4113…`) y el resultado (`9f1f87e6…`).

## Rendimiento

| Métrica | Baseline | Resultado | Variación |
| --- | ---: | ---: | ---: |
| Media de frame | 16.598 ms | 16.623 ms | +0.15% |
| p95 | 16.8 ms | 16.8 ms | 0% |
| Máximo | 16.9 ms | 16.9 ms | 0% |

La muestra es comparativa, no una afirmación de 60 FPS estable en Android.

## Validación

- `npm.cmd test`: PASS, 122/122.
- `npm.cmd run build`: PASS, 35 archivos, 4.86 MB, sin dependencias externas.
- `npm.cmd run test:e2e`: PASS con Chromium real; gameplay responsive/offline y nivel 1 validados.
- `npm.cmd run test:e2e:circuit`: PASS; circuito productivo 1→2→3→4 completado mediante UI real.
- `node --check tests/e2e/whale_visual_sequence.js`: PASS.
- `git diff --check`: PASS; sólo se observan advertencias no bloqueantes LF→CRLF.

## Gate Sol

APROBADO. El cambio es reversible, está dentro del alcance del dossier Astra #1 y no introduce una señal ambiental correlacionada con el estímulo. Sprint B puede comenzar, limitado a articulación local de fauna y preservando root position, escala global, trayectorias, duración, onset e hitboxes.

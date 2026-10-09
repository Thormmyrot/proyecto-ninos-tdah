# Station 01 — Sprint E: rendimiento e integración

Fecha: 08-10-2026
Run: `a8e39ba4c73a4be69ba3952a39cd19d2`

## Resultado

- No se modificó código productivo ni se reabrieron los contratos visuales, clínicos o de gameplay verificados en los Sprints A–D.
- La muestra Chromium de 120 frames registró 60 FPS estimados, media de 16.67 ms, p95 de 16.8 ms y máximo de 16.8 ms. Es evidencia de escritorio, no de Android.
- La matriz responsive verificó DPR 1 y 2: el backing store del Canvas coincide con `clientSize × devicePixelRatio` en los tres casos medidos. La ruta nativa mantiene además el límite DPR cubierto por la prueba A-203.
- La memoria no se declara cuantificada: la suite estable no expone una medición portable de heap y la validación física queda reservada al gate Android. No se observó fallo de carga, crash ni crecimiento verificable durante el circuito web.
- `npm run cap:sync` copió el build estático a Android y `gradlew assembleDebug --offline` produjo la APK debug. El primer intento no encontró el SDK; el segundo usó el SDK local verificado mediante variables de entorno, sin crear configuración versionada.

## Evidencia

- `artifacts/vertical-slice/station01_sprint_e/performance_desktop.json`
- `artifacts/vertical-slice/station01_sprint_e/responsive_matrix.json`
- `android/app/build/outputs/apk/debug/app-debug.apk`
- APK: 14,072,854 bytes; SHA-256 `74FA38325CF034E7274A8C5E3D7CDF1330A06192A2848CF31E8A8A9BE3F73589`.

## Validación

- `npm.cmd test`: PASS, 125/125.
- `npm.cmd run build`: PASS, 35 archivos y 4.86 MB.
- `npm.cmd run test:e2e`: PASS con Chromium real.
- `npm.cmd run test:e2e:circuit`: PASS, flujo productivo 1→2→3→4.
- `npm.cmd run cap:sync`: PASS.
- `gradlew.bat assembleDebug --offline`: PASS, 93 tareas (27 ejecutadas, 66 actualizadas).

## Gate Sol

Sprint E aprobado para abrir Android QA. La APK todavía no acredita lanzamiento, tacto, orientación, fluidez ni estabilidad en el TECNO KJ6; esa evidencia requiere el gate de dispositivo y ADB bajo autoridad del watchdog/controller exterior.

# Station 01 — Android Release Candidate QA

Fecha: 2026-10-09  
Commit inspeccionado: `1760f4f` (`main`, cinco commits por delante de `origin/main`)  
Estado global del gate: **FAILED — rendimiento físico por debajo del baseline; APK funcional y evidencia reproducible disponibles**

## Alcance y preservación

La ejecución sustituyó únicamente el QA Android pendiente de Station 01. No se inició ni reparó Supervisor, no se usó Unity/Godot y no se modificaron Stations 02–04, telemetría, gameplay ni código productivo. Se preservaron los siete cambios locales preexistentes bajo `artifacts/vertical-slice/`. No se creó commit.

Antigravity se intentó como ejecutor principal con Gemini 3.8 Flash High, pero devolvió `RESOURCE_EXHAUSTED` antes de ejecutar trabajo (conversación `6b70ab02-7b93-43de-b68c-97c28c266d4d`, cuota estimada a reiniciar en 12 h 13 min). Codex ejecutó y auditó directamente el gate.

## Candidato APK

- Ruta: `android/app/build/outputs/apk/debug/app-debug.apk`
- Tamaño: 14,072,854 bytes
- SHA-256: `74FA38325CF034E7274A8C5E3D7CDF1330A06192A2848CF31E8A8A9BE3F73589`
- Paquete: `ec.gob.neuroaventura.estudiante`, versión 1.0 (code 1)
- SDK: min 31, target 36, compile 36
- Actividad: `ec.gob.neuroaventura.estudiante.MainActivity`
- `npm.cmd run cap:sync`: PASS
- `android/gradlew.bat --offline --no-daemon assembleDebug`: PASS, 93 tareas (24 ejecutadas, 69 actualizadas)
- `adb install -r`: PASS
- Lanzamiento frío: PASS (`Status: ok`, `LaunchState: COLD`, `TotalTime: 2290 ms`)

`aapt` falló primero al recibir la ruta absoluta con `ñ`; la misma lectura con ruta relativa fue exitosa. Esto es una limitación de la herramienta de inspección y no del APK.

## Dispositivo físico verificado

- Estado ADB: `device` (autorizado)
- Serial: `10892373C79572E7`
- Fabricante/modelo: `TECNO` / `TECNO KJ6`
- Device codename: `TECNO-KJ6`
- Android: 13 / API 33
- Panel físico: 1080×2460, 480 dpi
- Ejecución activa: rotación 1, frame lógico 2460×1080 landscape

La identidad proviene de `adb devices -l` y `getprop` vivos en esta ejecución; no se asumió desde evidencia histórica.

## VERIFIED

| Prueba | Resultado y evidencia |
|---|---|
| Regresión JavaScript | `npm.cmd test`: 125/125 PASS. Incluye HIT, comisión No-Go, omisión, pausa, lifecycle, telemetría y DPR nativo de Ballenas. |
| Build producción | `npm.cmd run build`: PASS, 35 archivos, 4.86 MB, cero CDNs/dependencias externas. |
| Ruta productiva física | Portada → perfil anónimo → narrativa → mapa → Station 01 → selector → nivel 1, mediante eventos Android ADB. Capturas `01_ready.png` a `06_gameplay.png`. |
| Fotografía Go | Ballena determinista creada por el seam QA existente y activada con `adb shell input tap`; `totalHits` subió a 1, `levelPhotos` a 1 y puntaje a 22. Evidencia `10_whale_tap.png`. |
| Distractor No-Go | Piquero determinista aislado de objetivos Go y activado con toque ADB; `commissions` subió de 0 a 1 y puntaje bajó de 44 a 42. Evidencia `14_distractor_isolated.png` y `15_commission.png`. |
| HUD y fotografía | HUD 5/5, puntos, racha, temporizador, pausa y carrete permanecieron visibles sin recorte obvio. Evidencia `19_level_complete.png`. |
| Pausa/reanudación | Modal real de pausa capturado con `isPaused=true`; Continuar devolvió `isPaused=false`. Evidencia `17_pause_modal.png` y `18_resumed.png`. |
| Progresión | Meta normal de nivel 1 completada 5/5; apareció “Nivel 1 Superado” y Nivel 2 inició con `currentLevel=2`, `targetGoal=6`. Evidencia `20_progression_modal.png` y `21_level2.png`. |
| Canvas/escalado | WebView: 800×600 CSS. Canvas visible 784×336 y backing 784×336 con DPR nativo 1; la captura física 2460×1080 no muestra clipping, costuras ni controles fuera del viewport. |
| Orientación | Manifest `sensorLandscape`; dispositivo en rotación 1 y frame lógico 2460×1080 durante toda la sesión. |
| Runtime fatal | En `logcat_process.txt`: 0 coincidencias de `FATAL EXCEPTION`, `AndroidRuntime`, `TypeError`, `ReferenceError`, `Uncaught` o `net::ERR`. |

## FAILED

### AND-STA01-PERF-001 — frametime físico bajo y reproducible

Tres muestras independientes de 5 s sobre gameplay activo de Nivel 2 registraron:

| Muestra | FPS | Mediana | p95 | Máximo |
|---|---:|---:|---:|---:|
| 1 | 35.21 | 33.4 ms | 33.5 ms | 50.2 ms |
| 2 | 36.13 | 33.4 ms | 33.5 ms | 50.1 ms |
| 3 | 35.49 | 33.4 ms | 33.5 ms | 66.8 ms |

Esto no reproduce la evidencia física histórica de ~57.44 FPS y constituye una regresión o una condición ambiental/instrumental todavía no explicada. El log final del PID (`logcat_post_performance.txt`) contiene además 7,277 entradas del driver TECNO `GPUAUX: Null anb` y cuatro ráfagas `TranChoreographerImpl: skippedFrames` (84, 64, 55 y 34 frames). No se atribuye causalidad: las entradas GPU pueden ser ruido del driver o estar influidas por captura/DevTools, pero su frecuencia y el rAF repetible requieren triage antes de aprobar el release candidate.

Impacto: la APK es instalable, navegable y funcional, pero el gate Android de Station 01 no debe marcarse VERIFIED mientras el rendimiento físico permanezca en ~35–36 FPS sin explicación.

## BLOCKED / límites de evidencia

- Ergonomía de dedo humano y percepción subjetiva de latencia: **BLOCKED**. Los toques fueron eventos Android ADB sobre un dispositivo físico, no interacción manual de una persona.
- Compatibilidad fuera de TECNO KJ6 / Android 13 / API 33: **BLOCKED** y fuera del alcance de esta ejecución.
- La ruta probabilística natural del distractor no se esperó hasta aparición aleatoria; se verificó el mismo actor y handler con el seam QA determinista más toque Android real.
- Gate visual Astra Medium: listo para inspeccionar las capturas, pero la aprobación final del RC debe conservar `AND-STA01-PERF-001` abierto.

## Reproducción

```powershell
npm.cmd test
npm.cmd run build
npm.cmd run cap:sync
Set-Location android
.\gradlew.bat --offline --no-daemon assembleDebug
Set-Location ..
adb devices -l
adb -s 10892373C79572E7 install -r .\android\app\build\outputs\apk\debug\app-debug.apk
adb -s 10892373C79572E7 shell am start -W -n ec.gob.neuroaventura.estudiante/.MainActivity
```

Para métricas DevTools, reenviar el socket del PID actual a `tcp:9222` y usar `inspect_station01.mjs`, `prepare_target.mjs` y `measure_raf.mjs` guardados con la evidencia. La evidencia completa y su manifest están en `artifacts/android-device/station01_final/`.

## Conclusión

- APK reproducible: **VERIFIED**
- Instalación/lanzamiento/flujo Station 01: **VERIFIED**
- Fotografía, No-Go, HUD, pausa/reanudación y progresión: **VERIFIED** con los límites descritos
- Crashes/runtime JS: **VERIFIED, ninguno observado**
- Rendimiento físico RC: **FAILED**
- Estado final: **NO-GO para aprobar el gate Android; READY para revisión visual Astra Medium con defecto de rendimiento abierto**

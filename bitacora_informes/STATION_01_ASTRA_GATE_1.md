# Station 01 Canvas — Gate Astra #1

**Run:** `a8e39ba4c73a4be69ba3952a39cd19d2`

**Estado:** aprobado por Sol con controles de alcance

**Esfuerzo Astra:** LOW
**Tecnología:** HTML5, JavaScript y Canvas 2D

## Dirección seleccionada

La estación conservará una estética de expedición marina diurna, luminosa y serena. El cambio debe pulir la lectura del océano y de los actores sin reconstruir el renderer, sustituir el POV de embarcación ni introducir un nuevo atlas durante Sprint A.

Paleta orientativa: océano profundo `#0B4863`, agua media `#087FA0`, horizonte `#78C6D5`, cielo `#BDE7EF`, espuma `#D9F2EE` y la madera cálida existente. El dorado se reserva para progreso y fotografía.

## Jerarquía escénica

1. Cielo, atmósfera e islas.
2. Agua ambiental, con menor contraste y amplitud hacia el horizonte.
3. Actores, conservando el orden `z` y las trayectorias actuales.
4. Proa, estela y feedback de fotografía.

La proa, el horizonte y la cámara permanecen fijos en Sprint A. La profundidad se reforzará mediante velocidades relativas y contraste del agua, sin mover la máscara de la embarcación.

## Sprint A autorizado

El alcance productivo se limita a `renderMultiLayerWaves()` y `renderGodrays()` en `app_estudiante/js/whale_canvas_engine.js`:

- reemplazar las ocho crestas largas y dominantes por bandas más suaves y crestas fragmentadas;
- atenuar visualmente los extremos de las crestas;
- probar opacidades de cresta entre `0.12` y `0.28` y grosores entre `0.7` y `1.4` CSS px;
- reducir los rayos solares a un máximo inicial de `0.08` de opacidad;
- mantener inicialmente posiciones, amplitudes, fases y velocidades para aislar la variable visual;
- usar tiempo determinista para cualquier decoración; no añadir llamadas al RNG del gameplay;
- conservar orden de actores, onset, hit-testing, escalas, trayectorias, duración, telemetría y callbacks.

Los valores son puntos de partida para comparación visual, no resultados medidos. Terra puede ajustarlos dentro del mismo objetivo si las capturas demuestran poca legibilidad o pérdida de profundidad.

## Controles clínicos y de atención

No se permite una máscara de oleaje que se adapte a la posición de una ballena, porque revelaría la localización del estímulo. No se añaden destellos, movimiento de cámara ni señales previas a la aparición.

`renderPreBreachVortex()` ya dibuja una espiral localizada durante `isPreBreach`, antes de `onsetTimestamp`. Las pruebas también describen la fase como una anticipación subacuática. Sol clasifica esto como riesgo metodológico preexistente. Queda congelado y fuera de Sprint A: no debe intensificarse, atenuarse ni eliminarse sin una decisión separada respaldada por una prueba que compare la señal con el inicio efectivo del estímulo.

## Baseline y evidencia

Antes de modificar runtime, Terra debe ejecutar una captura sobre HEAD con `WHALE_SEQUENCE_PREVIEW` desactivado y guardar el resultado en un directorio único de esta campaña. `iteration_9/manifest.json` declara `visualPreview=true` y sirve como demostración del renderer, no como evidencia de gameplay productivo.

El manifest nuevo debe registrar explícitamente:

- commit o SHA de las fuentes;
- `visualPreview: false`;
- viewport y DPR;
- timestamps reales de cada captura, además del tiempo nominal;
- configuración o nivel observado;
- archivos y tamaños generados.

El después debe usar la misma configuración. No se reemplaza ni reinterpreta evidencia histórica.

## Criterios de aceptación de Sprint A

- las crestas no dominan ni cortan visualmente la silueta de la ballena durante emergencia, exposición e inmersión;
- el mar conserva profundidad y movimiento legibles;
- no aparecen clipping, costuras, parpadeos o discontinuidades nuevas;
- no cambian onset, hit-testing, Go/No-Go, comisiones, omisiones, niveles ni telemetría;
- las comparativas usan viewport, DPR y configuración equivalentes;
- pasan `npm test`, `npm run build`, `npm run test:e2e` y `npm run test:e2e:circuit`;
- se mide frametime con el mismo escenario antes y después; una regresión p95 superior al 10% requiere investigación, no una conclusión automática;
- el diff se limita al renderer ambiental, capturador/evidencia y documentación de Sprint A.

## Dirección de sprints posteriores

- Sprint B: articulación local de ballena y fauna manteniendo root position, escala global, trayectoria, duración, onset e hitboxes.
- Sprint C: feedback fotográfico localizado y breve, evitando la superposición innecesaria de flash, iris y confeti.
- Sprint D: jerarquía misión → fotos → pausa, puntuación secundaria y objetivos táctiles de al menos 48 CSS px.
- Sprint E: medición de frametime, memoria, DPR y estabilidad antes de APK y TECNO KJ6.

Gate Astra #2 queda reservado para la crítica visual consolidada después de implementación, QA web y validación Android.

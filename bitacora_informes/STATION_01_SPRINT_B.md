# Station 01 — Sprint B: Character and wildlife animation

Fecha: 08-10-2026

Run: `a8e39ba4c73a4be69ba3952a39cd19d2`

## Diagnóstico y alcance

La ballena, el piquero y la iguana ya disponían de articulaciones locales suficientes. La tortuga mantenía estática la aleta posterior y el delfín desplazaba una silueta rígida durante su arco. Se eligió una intervención mínima sobre esos dos distractores.

- Tortuga: rotación discreta de la aleta trasera alrededor de su raíz, sincronizada con `flipperPhase`.
- Delfín: batido caudal y barrido de aleta pectoral derivados de `progress`, con pivotes locales.
- Sin cambios en root position, escala, trayectoria, duración, onset, alpha, hitboxes, RNG, telemetría o clasificación No-Go.

## Evidencia visual

- Baseline: `artifacts/vertical-slice/station01_sprint_b_baseline/`.
- Resultado: `artifacts/vertical-slice/station01_sprint_b_after/`.
- Chromium real, viewport `1280x800`, DPR 1, cuatro frames por actor a intervalos nominales de 160 ms.
- El seam `qa.spawnDistractor(..., { immediate: true })` sólo fija la colocación para observación; el renderer y la actualización visual son productivos. Los manifests lo declaran explícitamente y registran timestamps y blobs.
- Renderer baseline: `9f1f87e6955a357ae0bb2fba92fdb7fadc5005c0`; resultado: `49f07f7fbb3d0f45db443ac5055572ef44113875`.
- Evaluación Sol: la silueta y reconocimiento de ambos distractores se conservan; el delfín muestra articulación local durante el arco y la tortuga gana movimiento de timón sin deformación elástica.

## Validación técnica

- `node --check` del renderer y capturador: PASS.
- `npm.cmd test`: PASS, 123/123. La prueba añadida confirma que el render no muta coordenadas clínicas, escala, orientación ni progreso.
- `npm.cmd run build`: PASS, 35 archivos y 4.86 MB, sin dependencias externas.
- `npm.cmd run test:e2e`: PASS con Chromium real; media 16.67 ms y p95 16.7 ms en la muestra de escritorio.
- `npm.cmd run test:e2e:circuit`: PASS; circuito productivo 1→2→3→4 completado mediante UI real.

La muestra de rendimiento no acredita FPS Android ni estabilidad prolongada; sí descarta una regresión de escritorio observable respecto del checkpoint previo.

## Gate Sol

APROBADO. El cambio es exclusivamente de renderizado local y preserva los contratos experimentales. Sprint C puede comenzar sobre feedback fotográfico y audio, sin ocultar estímulos concurrentes ni alterar callbacks o telemetría.

# 🏝️ Neuroaventura: Arquitectura Modular de las 4 Estaciones

Bienvenido a la estructura modular desacoplada de **Neuroaventura: Guardianes de la Isla de la Plata**.

Esta carpeta (`estaciones/`) permite trabajar **cada una de las 4 estaciones como un subproyecto independiente**, ideal para asignar una Inteligencia Artificial especializada (o desarrollador) a cada estación sin sobrecargar el contexto con el resto del proyecto.

---

## 📂 Organización de Carpetas

```text
estaciones/
├── README.md                               <-- Este manual de uso y flujo de trabajo
├── sincronizar.bat                         <-- Menú interactivo de sincronización para Windows
├── shared/                                 <-- Módulos compartidos del motor (reloj, telemetría, audio, storage)
│   └── js/
│       ├── game_module.js                  <-- Contrato base, seams deterministas (Clock, RNG, Scheduler)
│       ├── telemetry_engine.js             <-- Motor de telemetría Go/No-Go y métricas clínicas
│       ├── storage_repository.js           <-- Persistencia IndexedDB con fallback
│       ├── session_state.js                <-- Progreso del niño, estrellas y estaciones desbloqueadas
│       └── audio_engine.js                 <-- Síntesis Web Audio API (cero dependencias de audio externas)
│
├── estacion_1_ballena/                     <-- PARADA 1: CPT Go/No-Go Clínico (Atención Sostenida)
│   ├── PROMPT_INSTRUCCIONES_IA.md          <-- 🤖 Prompt maestro para la IA asignada a esta estación
│   ├── index.html                          <-- 🎮 Visor interactivo standalone para probar en navegador
│   ├── js/
│   │   ├── whale_canvas_engine.js          <-- Motor visual Canvas 2D + Modelo Go/No-Go
│   │   └── whale_game_coordinator.js       <-- Coordinador de eventos DOM y ciclo de vida
│   └── tests/
│       ├── whale_model_deterministic.test.js
│       └── run_tests.js                    <-- Runner unitario aislado: node tests/run_tests.js
│
├── estacion_2_selva/                       <-- PARADA 2: Memoria de Trabajo Auditiva Secuencial
│   ├── PROMPT_INSTRUCCIONES_IA.md          <-- 🤖 Prompt maestro para la IA asignada a esta estación
│   ├── index.html                          <-- 🎮 Visor interactivo standalone para probar en navegador
│   ├── js/
│   │   ├── animals_game_model.js           <-- Modelo puro de memoria de trabajo secuencial
│   │   ├── animals_game_coordinator.js     <-- Coordinador UX, scaffolding y feedback
│   │   └── jungle_canvas_engine.js         <-- Motor visual Canvas 2D de la selva
│   └── tests/
│       ├── animals_model_deterministic.test.js
│       ├── animals_e2e_flow.test.js
│       └── run_tests.js                    <-- Runner unitario aislado: node tests/run_tests.js
│
├── estacion_3_rescate/                     <-- PARADA 3: Stop-Signal Task (Control Inhibitorio Motor)
│   ├── PROMPT_INSTRUCCIONES_IA.md          <-- 🤖 Prompt maestro para la IA asignada a esta estación
│   ├── index.html                          <-- 🎮 Visor interactivo standalone para probar en navegador
│   ├── js/
│   │   ├── rescue_game_model.js            <-- Modelo Stop-Signal (SSD, Go/Stop trials, Staircase)
│   │   ├── rescue_game_coordinator.js      <-- Coordinador de controles de aceleración y semáforo
│   │   └── rescue_canvas_engine.js         <-- Motor visual Canvas 2D de la ambulancia y carretera
│   └── tests/
│       ├── rescue_model_deterministic.test.js
│       └── run_tests.js                    <-- Runner unitario aislado: node tests/run_tests.js
│
└── estacion_4_acuario/                     <-- PARADA 4: Updating / N-Back Clínico (Flexibilidad Cognitiva)
    ├── PROMPT_INSTRUCCIONES_IA.md          <-- 🤖 Prompt maestro para la IA asignada a esta estación
    ├── index.html                          <-- 🎮 Visor interactivo standalone para probar en navegador
    ├── js/
    │   ├── aquarium_game_model.js          <-- Modelo de órdenes dinámicas de cuidado y updating
    │   ├── aquarium_game_coordinator.js    <-- Coordinador de interacciones herramientas/especies
    │   └── aquarium_canvas_engine.js       <-- Motor visual Canvas 2D submarino
    └── tests/
        ├── aquarium_model_deterministic.test.js
        └── run_tests.js                    <-- Runner unitario aislado: node tests/run_tests.js
```

---

## 🔄 Flujo de Trabajo y Sincronización

El núcleo oficial y productivo del proyecto sigue residiendo en `app_estudiante/` (para compilar la PWA estática y empaquetar la APK nativa en Android con Capacitor). 

Para trabajar con IAs independientes:

1. **Trabajo en la estación:**
   - Abre la carpeta de la estación deseada (`estaciones/estacion_X/`).
   - Pásale el contenido de `PROMPT_INSTRUCCIONES_IA.md` a la IA elegida.
   - La IA modifica únicamente los archivos locales de esa estación (`js/` y `tests/`).
   - Valida los tests locales ejecutando:
     ```bash
     node estaciones/estacion_X/tests/run_tests.js
     ```
   - Puedes abrir `estaciones/estacion_X/index.html` en tu navegador para ver y jugar los cambios al instante.

2. **Integrar y unificar cambios en la aplicación completa:**
   - Una vez que la IA termine su trabajo en la estación, ejecuta:
     ```bash
     npm run sync:import
     ```
     *(O haz doble clic en `estaciones/sincronizar.bat` y selecciona la opción 2).*
   - Esto copiará automáticamente el código actualizado de la estación a `app_estudiante/` y `tests/`.

3. **Validación global del proyecto:**
   - Ejecuta:
     ```bash
     npm test
     npm run build
     ```
   - Ambos comandos deben pasar al 100%.

4. **Si se realizan cambios en la aplicación principal:**
   - Para llevar cambios de `app_estudiante/` hacia las carpetas modulares de `estaciones/`, ejecuta:
     ```bash
     npm run sync:export
     ```

---

## 🛠️ Comandos Disponibles

| Comando | Acción |
| :--- | :--- |
| `npm run sync:status` | Compara y muestra si hay diferencias entre `estaciones/` y `app_estudiante/`. |
| `npm run sync:import` | Trae los cambios hechos en `estaciones/` hacia el núcleo productivo `app_estudiante/`. |
| `npm run sync:export` | Vuelca el estado actual de `app_estudiante/` hacia las carpetas de `estaciones/`. |
| `node tests/run_all.js` | Ejecuta la batería global completa de pruebas unitarias. |
| `node scripts/build_static.js` | Genera la compilación para producción en `dist/` (autocontenida, offline). |

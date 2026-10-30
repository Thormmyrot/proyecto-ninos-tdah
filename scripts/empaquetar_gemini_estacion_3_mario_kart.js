/**
 * Neuroaventura: Script de Empaquetado Especializado para Gemini 4 Argon (Web Chat)
 * Estación 3: Ambulancia de Rescate - Conducción Mario Kart y Circuito Continuo
 *
 * Genera:
 *   1. PAQUETE_ESTACION_3_MARIO_KART.zip (Autocontenido, standalone con tests y visor)
 *   2. PAQUETE_APP_ESTUDIANTE_COMPLETO.zip (Núcleo productivo completo de la aplicación)
 */

import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

const PKG_DIR = path.resolve(ROOT_DIR, 'paquete_gemini_estacion_3_mario_kart');
const ZIP_STATION3 = path.resolve(ROOT_DIR, 'PAQUETE_ESTACION_3_MARIO_KART.zip');
const ZIP_FULL_APP = path.resolve(ROOT_DIR, 'PAQUETE_APP_ESTUDIANTE_COMPLETO.zip');

function ensureDir(dir) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function cleanDir(dir) {
  if (fs.existsSync(dir)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
  ensureDir(dir);
}

function copyFileSafe(src, dest) {
  if (fs.existsSync(src)) {
    ensureDir(path.dirname(dest));
    fs.copyFileSync(src, dest);
  } else {
    console.warn(`⚠️ Archivo no encontrado: ${src}`);
  }
}

function writeFileSafe(filePath, content) {
  ensureDir(path.dirname(filePath));
  fs.writeFileSync(filePath, content, 'utf8');
}

function zipDirectory(sourceDir, zipPath) {
  if (fs.existsSync(zipPath)) {
    fs.rmSync(zipPath, { force: true });
  }
  try {
    execSync(`powershell -NoProfile -Command "Compress-Archive -Path '${sourceDir}\\*' -DestinationPath '${zipPath}' -Force"`);
    const stats = fs.statSync(zipPath);
    console.log(`  ✅ ZIP creado: ${path.basename(zipPath)} (${Math.round(stats.size / 1024)} KB)`);
    return true;
  } catch (err) {
    console.error(`  ❌ Error al crear ZIP ${zipPath}:`, err.message);
    return false;
  }
}

console.log('🏎️ [EMPAQUETADOR] Preparando paquete de Estación 3 (Mario Kart) para Gemini Argon...');

cleanDir(PKG_DIR);

// 1. Código activo de Estación 3
copyFileSafe(path.resolve(ROOT_DIR, 'app_estudiante/js/rescue_game_model.js'), path.resolve(PKG_DIR, 'codigo/rescue_game_model.js'));
copyFileSafe(path.resolve(ROOT_DIR, 'app_estudiante/js/rescue_game_coordinator.js'), path.resolve(PKG_DIR, 'codigo/rescue_game_coordinator.js'));
copyFileSafe(path.resolve(ROOT_DIR, 'app_estudiante/js/rescue_canvas_engine.js'), path.resolve(PKG_DIR, 'codigo/rescue_canvas_engine.js'));
copyFileSafe(path.resolve(ROOT_DIR, 'app_estudiante/js/panel_ajuste_gate.js'), path.resolve(PKG_DIR, 'codigo/panel_ajuste_gate.js'));

// 2. Estilos CSS del proyecto
copyFileSafe(path.resolve(ROOT_DIR, 'app_estudiante/css/student_app.css'), path.resolve(PKG_DIR, 'estilos/student_app.css'));

// 3. Referencias del motor compartido (copiadas a referencias_motor/ y a codigo/ para resolución limpia)
const sharedFiles = [
  'game_module.js',
  'telemetry_engine.js',
  'storage_repository.js',
  'session_state.js',
  'platform_adapter.js',
  'audio_engine.js'
];
for (const file of sharedFiles) {
  copyFileSafe(path.resolve(ROOT_DIR, 'app_estudiante/js', file), path.resolve(PKG_DIR, 'referencias_motor', file));
  copyFileSafe(path.resolve(ROOT_DIR, 'app_estudiante/js', file), path.resolve(PKG_DIR, 'codigo', file));
}

// 4. Pruebas deterministas adaptadas a rutas locales
let testContent = fs.readFileSync(path.resolve(ROOT_DIR, 'tests/rescue_model_deterministic.test.js'), 'utf8');
testContent = testContent
  .replace(/\.\.\/app_estudiante\/js\//g, '../codigo/')
  .replace(/\.\.\/\.\.\/shared\/js\//g, '../codigo/')
  .replace("fs.existsSync(path.join(rootDir, 'js/rescue_game_model.js'))", "true")
  .replace("'js/rescue_game_model.js'", "'codigo/rescue_game_model.js'")
  .replace("'js/rescue_game_coordinator.js'", "'codigo/rescue_game_coordinator.js'")
  .replace("'js/rescue_canvas_engine.js'", "'codigo/rescue_canvas_engine.js'")
  .replace("'../../app_estudiante/css/student_app.css'", "'estilos/student_app.css'")
  .replace("'../shared/js/audio_engine.js'", "'codigo/audio_engine.js'");

writeFileSafe(path.resolve(PKG_DIR, 'pruebas/rescue_model_deterministic.test.js'), testContent);

// Test runner local
const runnerContent = `/**
 * Runner local de pruebas para Estación 3 (Mario Kart SST)
 */
console.log('🏎️ [TEST RUNNER] Ejecutando pruebas unitarias deterministas de Estación 3...\\n');
await import('./rescue_model_deterministic.test.js');
`;
writeFileSafe(path.resolve(PKG_DIR, 'pruebas/run_tests.js'), runnerContent);

// 5. Assets de referencia
const assets = [
  'captain-pelican.svg',
  'neuroaventura_island_map.svg',
  'icons/icon-192.png'
];
for (const a of assets) {
  copyFileSafe(path.resolve(ROOT_DIR, 'app_estudiante/assets', a), path.resolve(PKG_DIR, 'assets_referencia', a));
}

// 6. Visor interactivo standalone (index.html) para probar en navegador directamente
let standaloneHtml = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover">
  <title>Estación 3: Ambulancia de Rescate (Mario Kart Style Standalone)</title>
  <link rel="stylesheet" href="estilos/student_app.css">
  <style>
    body { margin: 0; padding: 0; background: #0284c7; overflow: hidden; font-family: 'Outfit', system-ui, sans-serif; }
    #screen-game-rescue { display: block !important; position: absolute; inset: 0; }
  </style>
</head>
<body class="theme-marine">
  <div id="screen-game-rescue" class="app-screen active">
    <div class="rescue-game-viewport">
      <canvas id="rescue-game-canvas"></canvas>

      <!-- HUD Superior -->
      <div class="rescue-hud-overlay">
        <div class="rescue-hud-left">
          <div class="rescue-hud-card" id="hudRescueLevelBadge">🚑 Nivel 1: Cañón Costero</div>
          <div class="rescue-hud-card" id="hudRescueGoalProgress">⏱️ Misión 1:00 · Tramo 1</div>
          <div class="rescue-hud-card rescue-hud-timer" id="hudRescueMissionTimer">⏳ Límite 0:40</div>
        </div>
        <div class="rescue-hud-right">
          <div class="rescue-hud-card rescue-hud-score" id="hudRescueScore">⭐ 0 Pts</div>
          <div class="rescue-hud-card rescue-hud-energy" id="hudRescueEnergy">🔋 Eco-Energía: 100%</div>
          <div class="rescue-hud-card rescue-hud-speed" id="hudRescueSpeed">⚡ 0 km/h</div>
          <button id="btnPauseRescueGame" class="rescue-hud-btn" aria-label="Pausar juego">⏸️</button>
        </div>
      </div>

      <!-- Carril Lateral de Notificaciones -->
      <div id="rescueNotificationRail" class="rescue-notification-rail">
        <div id="rescueFeedbackToast" class="rescue-toast">
          <span class="rescue-notif-icon">🏎️</span>
          <div class="rescue-notif-body">
            <b class="rescue-notif-title">Ruta de Rescate</b>
            <div class="rescue-notif-text">Mantén presionado AVANZAR y gira con ◀ / ▶</div>
          </div>
        </div>
      </div>

      <!-- Barra de Controles Mario Kart 4 Botones -->
      <div class="rescue-pedals-bar">
        <div class="rescue-turn-controls" role="group" aria-label="Controles de giro">
          <button id="btnRescueTurnLeft" class="rescue-turn-btn" type="button" aria-label="Girar a la izquierda">
            <span class="btn-arrow" aria-hidden="true">◀</span>
            <span class="btn-text">IZQUIERDA</span>
          </button>
          <button id="btnRescueTurnRight" class="rescue-turn-btn" type="button" aria-label="Girar a la derecha">
            <span class="btn-text">DERECHA</span>
            <span class="btn-arrow" aria-hidden="true">▶</span>
          </button>
        </div>

        <div class="pedal-rule-hint" aria-hidden="true">
          <span class="hint-pill">🏎️ Girar = AVANZAR + ◀ / ▶</span>
          <span class="hint-sep">|</span>
          <span class="hint-pill">🚦 Rojo / Fauna = FRENAR</span>
        </div>

        <div class="rescue-drive-pedals" role="group" aria-label="Pedales de conducción">
          <button id="btnRescueBrake" class="rescue-pedal-btn pedal-brake" type="button" aria-label="Frenar vehículo">
            <span class="pedal-icon" aria-hidden="true">🛑</span>
            <span class="pedal-label">FRENAR</span>
          </button>
          <button id="btnRescueGas" class="rescue-pedal-btn pedal-gas" type="button" aria-label="Avanzar vehículo">
            <span class="pedal-icon" aria-hidden="true">⚡</span>
            <span class="pedal-label">AVANZAR</span>
          </button>
        </div>
      </div>
    </div>

    <!-- Modal Panel de ajustes -->
    <div class="modal-backdrop" id="modalRescueSettings" style="display: none;">
      <div class="modal-card rescue-settings-card">
        <h3 class="font-fun">⚙️ Panel de ajuste (Panel de ajustes)</h3>
        <p>Configura la duración mínima de cada misión.</p>
        <div class="rescue-settings-row">
          <label for="inputRescueDurationLvl1">Duración mínima Nivel 1 (mín. 1 min):</label>
          <input type="number" id="inputRescueDurationLvl1" min="1" max="30" step="1" value="1">
        </div>
        <div class="rescue-settings-row">
          <label for="inputRescueDurationLvl2">Duración mínima Nivel 2 (mín. 3 min):</label>
          <input type="number" id="inputRescueDurationLvl2" min="3" max="30" step="1" value="3">
        </div>
        <div class="rescue-settings-row">
          <label for="inputRescueDurationLvl3">Duración mínima Nivel 3 (mín. 5 min):</label>
          <input type="number" id="inputRescueDurationLvl3" min="5" max="30" step="1" value="5">
        </div>
        <button type="button" class="btn-primary" id="btnSaveRescueSettings">Guardar ajustes</button>
        <button type="button" class="btn-secondary" id="btnCloseRescueSettings">Cerrar</button>
        <button type="button" class="btn-supervisor-gate" id="btnRequestResetRescueProgress">Restablecer progreso del niño</button>
      </div>
    </div>
  </div>

  <script type="module">
    import { initRescueGameControls, startRescueGameSession } from './codigo/rescue_game_coordinator.js';
    initRescueGameControls();
    startRescueGameSession(1, { continuousCircuitMode: true });
  </script>
</body>
</html>`;

writeFileSafe(path.resolve(PKG_DIR, 'index.html'), standaloneHtml);

// 6. Generar el Prompt Maestro para Argon
const promptArgon = `# 🏎️ PROMPT MAESTRO PARA GEMINI 4 ARGON: REDISEÑO DE FLUIDEZ MARIO KART (ESTACIÓN 3)

## 📌 INSTRUCCIÓN DEL CLIENTE / CONTEXTO ACTUAL
El cliente evaluó el juego en su teléfono Android real (TECNO KJ6) y dio la siguiente retroalimentación directa:
> *"No has logrado en absoluto la fluidez de Mario Kart deseada, continué trabajando con otra IA y lo mejoré ligeramente pero aún le falta mucho para lograr el objetivo de fluidez y mapas. Requiero una dinámica de conducción clásica, un trayecto completo en el que hay que avanzar, girar, etc. de manera continua y fluida entre todos los desafíos e instrucciones que se presenten (si un semáforo cambia a rojo se espera a que cambie a verde y se avanza fluidamente). Recuerda MARIO KART: investiga más de su jugabilidad y mecánica de juego y cópiala."*

---

## 🎯 TU ROL Y MISIÓN
Eres un **Lead Game Developer e Ingeniero de Simulación en Canvas 2D/Pseudo-3D**, experto en físicas arcade de carreras estilo **Mario Kart** y **OutRun**, y en aplicaciones lúdicas de neurodesarrollo infantil para niños con **TDAH (7 a 11 años)**.

Tu objetivo en esta sesión es **reescribir y llevar al máximo nivel de calidad comercial la jugabilidad, fluidez cinemática, geometría de carretera y mapas** de la:
👉 **ESTACIÓN 3: RUTA DE RESCATE (Ambulancia Ecológica de la Isla de la Plata)**.

---

## 🧠 EL PARADIGMA CLÍNICO SUBYACENTE (STOP-SIGNAL TASK - SST)
La Estación 3 entrena el **Control Inhibitorio Motor** mediante la tarea Stop-Signal Task (Logan & Cowan, 1984):
1. **Respuesta Go Primaria (Avanzar):** El niño mantiene presionado **⚡ AVANZAR** para conducir la ambulancia a toda marcha.
2. **Giro Simultáneo (Mario Kart):** Para tomar curvas y esquinas de 90°, **DEBE mantener ⚡ AVANZAR presionado al mismo tiempo que presiona ◀ IZQUIERDA o DERECHA ▶**. Si presiona izquierda o derecha sin acelerar, el vehículo no avanza en el giro.
3. **Señal Stop Impredecible:** En puntos de la ruta aparece un semáforo en **Rojo** o un animal silvestre cruzando la calzada (tortuga, iguana, etc.).
4. **Inhibición Motora (Frenar):** El niño debe presionar el pedal **🛑 FRENAR** (o soltar **⚡ AVANZAR**) para detenerse a tiempo antes de la línea de seguridad.
5. **Espera y Reanudación Fluida:** El semáforo permanece en rojo mientras la fauna cruza (~1.2 s). En cuanto el semáforo cambia a **Verde**, el niño presiona **⚡ AVANZAR** y continúa conduciendo fluidamente por el circuito.
6. **Métricas Clínicas:** TelemetryEngine registra silenciosamente la latencia en ms, anticipaciones (< 150 ms), comisiones (pasar en rojo) y paradas exitosas, sin que esto interrumpa el ritmo de carreras.

---

## 🛠️ ESTRUCTURA DEL PAQUETE ZIP ADJUNTO
Este paquete contiene todo el código funcional aislado y listo para ejecutar:
- \`codigo/rescue_canvas_engine.js\`: Motor Canvas 2.5D de proyección de carretera, perspectiva, ambulancia articulada, decorado lateral (casas, palmeras, pórticos) y radar GPS.
- \`codigo/rescue_game_model.js\`: Máquina de estados clínicos SST, tracking adaptativo de SSD (+/-50 ms), temporizador monotónico de misión y secuencia de ruta.
- \`codigo/rescue_game_coordinator.js\`: Orquestador de eventos multitáctiles simultáneos (\`pointerdown\`, \`pointerup\`, \`setPointerCapture\`), atajos de teclado y carril lateral de notificaciones.
- \`codigo/panel_ajuste_gate.js\`: Protección con contraseña ("admin1234") para el panel de ajustes del docente/terapeuta.
- \`estilos/student_app.css\`: Estilos visuales de la interfaz de conducción, pedales ergonómicos, botones de giro y animaciones responsive para móviles.
- \`pruebas/rescue_model_deterministic.test.js\`: 22 pruebas unitarias deterministas (\`node pruebas/run_tests.js\`).
- \`index.html\`: Visor web interactivo standalone (ábrelo directamente en tu navegador para probar y depurar).

---

## 🚨 PROBLEMAS ACTUALES A RESOLVER (LO QUE FALTA PARA MARIO KART REAL)

### 1. Cinemática de Conducción y Sensación de Dirección (Steering & Drifting)
- **Problema actual:** El desplazamiento lateral entre carriles todavía se siente algo rígido o predeterminado.
- **Lo que debe lograr:**
  - **Inercia y Masa del Vehículo:** Dirección analógica continua ($v_x$, aceleración lateral, fuerza centrífuga en curvas que empuja la ambulancia hacia el exterior si no se contra-volantea).
  - **Mecánica de Derrape (Drifting / Power Slide):** Al tomar curvas a alta velocidad manteniendo **⚡ AVANZAR + ◀ IZQ o DER ▶**, la ambulancia debe inclinarse (roll/pitch de suspensión), derrapar con chispas animadas de colores en los neumáticos (chispas azules -> chispas doradas tras 1.5s de derrape continuo) y otorgar un pequeño **Mini-Turbo** de velocidad al salir de la curva.
  - **Fricción fuera de pista:** Si la ambulancia toca el arcén de tierra/césped, debe desacelerar por fricción, vibrar ligeramente y levantar partículas de polvo/hojas, incentivando a mantenerse sobre el asfalto.

### 2. Geometría de Carretera Continua y Mapa Fluido (Track Topology)
- **Problema actual:** Se percibe como segmentos que avanzan por micro-tramos en lugar de una pista de carreras continua y coherente.
- **Lo que debe lograr:**
  - **Algoritmo de Carretera Curva Pseudo-3D (estilo OutRun / Mario Kart):** La carretera debe tener una curvatura que se deslice de forma continua entre el horizonte y la cámara, con transiciones suaves entre rectas, curvas abiertas, chicanes y curvas cerradas de 90°.
  - **Decorado del Entorno en Coordenadas de Pista ($Z$ continuo):** Cabañas de guardaparques, casas costeras, puestos de primeros auxilios, palmeras y postes solares posicionados a lo largo de la pista completa, escalándose y desplazándose con el velocímetro.
  - **Radar GPS de Circuito en Tiempo Real:** El radar GPS de la esquina superior derecha debe renderizar el mapa 2D continuo de la pista completa con su trazado sinuoso, la posición de la ambulancia avanzando en tiempo real y la meta del hospital al final (100%).

### 3. Dinámica del Semáforo y Obstáculos de Fauna
- **Problema actual:** A veces la transición entre el semáforo y la conducción se siente como una pausa técnica.
- **Lo que debe lograr:**
  - El pórtico del semáforo y la fauna deben verse a lo lejos en la carretera y acercarse en perspectiva conforme la ambulancia avanza.
  - Al llegar al semáforo en **Rojo**, el jugador pisa **🛑 FRENAR**, la ambulancia se detiene con humo de neumáticos frente al cruce mientras el animal pasa caminando, y cuando la luz cambia a **Verde**, se acelera con fuerza para salir disparado hacia el siguiente tramo del circuito.

---

## ⚡ RESTRICCIONES TÉCNICAS INNEGOCIABLES
1. **100% Canvas 2D nativo + Vanilla JavaScript (ES Modules) + CSS3.**
2. **CERO Librerías o Dependencias Externas:** No Three.js, Phaser ni librerías pesadas. Debe funcionar offline en PWA y empaquetado en Android Capacitor.
3. **Multi-Touch Simultáneo Móvil:** Soporte estricto para toques independientes con ambos pulgares a la vez (Mano izquierda: giro ◀ / ▶; Mano derecha: pedales 🛑 / ⚡).
4. **Compatibilidad con las 22 Pruebas Unitarias:** Mantener pasando las pruebas en \`pruebas/rescue_model_deterministic.test.js\` ejecutando \`node pruebas/run_tests.js\`.

---

## 📤 CÓMO ENTREGAR TU CÓDIGO
Entrega el código **COMPLETO** o los bloques exactos de reemplazo identificando claramente el archivo:
- \`codigo/rescue_canvas_engine.js\`
- \`codigo/rescue_game_model.js\`
- \`codigo/rescue_game_coordinator.js\`
- \`estilos/student_app.css\` (si modificas estilos o animaciones)

Explica con precisión las fórmulas físicas o cinemáticas que agregaste para que Antigravity pueda integrarlas de inmediato al repositorio y reinstalar el APK en el teléfono físico del usuario.
`;

writeFileSafe(path.resolve(PKG_DIR, '00_PROMPT_MAESTRO_PARA_ARGON_MARIO_KART.md'), promptArgon);

// 7. package.json local
const pkgJson = {
  name: "neuroaventura-estacion-3-mario-kart",
  version: "2.0.0",
  type: "module",
  description: "Estación 3: Ambulancia de Rescate - Conducción Continua Mario Kart en Canvas 2D",
  scripts: {
    test: "node pruebas/run_tests.js"
  }
};
writeFileSafe(path.resolve(PKG_DIR, 'package.json'), JSON.stringify(pkgJson, null, 2));

// 8. Crear ZIP de la estación 3
console.log('📦 Creando ZIP de Estación 3...');
zipDirectory(PKG_DIR, ZIP_STATION3);

// 9. Crear ZIP de la aplicación completa (app_estudiante + tests)
console.log('📦 Creando ZIP del juego completo (app_estudiante)...');
const FULL_APP_TEMP = path.resolve(ROOT_DIR, 'temp_full_app');
cleanDir(FULL_APP_TEMP);

execSync(`powershell -NoProfile -Command "Copy-Item -Path '${path.resolve(ROOT_DIR, 'app_estudiante')}' -Destination '${path.resolve(FULL_APP_TEMP, 'app_estudiante')}' -Recurse -Force"`);
execSync(`powershell -NoProfile -Command "Copy-Item -Path '${path.resolve(ROOT_DIR, 'tests')}' -Destination '${path.resolve(FULL_APP_TEMP, 'tests')}' -Recurse -Force"`);
copyFileSafe(path.resolve(ROOT_DIR, 'package.json'), path.resolve(FULL_APP_TEMP, 'package.json'));
copyFileSafe(path.resolve(ROOT_DIR, 'AGENTS.md'), path.resolve(FULL_APP_TEMP, 'AGENTS.md'));

zipDirectory(FULL_APP_TEMP, ZIP_FULL_APP);
fs.rmSync(FULL_APP_TEMP, { recursive: true, force: true });

console.log('\n🎉 ¡Empaquetado completado con éxito!');
console.log(`📁 Paquete 1: ${ZIP_STATION3}`);
console.log(`📁 Paquete 2: ${ZIP_FULL_APP}`);


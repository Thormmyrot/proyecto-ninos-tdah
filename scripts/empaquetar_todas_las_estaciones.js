/**
 * Neuroaventura: Script Maestro de Empaquetado para Desarrollo en la Nube
 * 
 * Genera 5 paquetes completos e independientes en formato ZIP:
 *   1. PAQUETE_ESTACION_1.zip  (Mirador de Ballenas - CPT Go/No-Go Clínico)
 *   2. PAQUETE_ESTACION_2.zip  (Selva de los Animales - Memoria Secuencial Auditiva)
 *   3. PAQUETE_ESTACION_3.zip  (Ruta de Rescate - Stop-Signal Task)
 *   4. PAQUETE_ESTACION_4.zip  (Parque Acuario Marino - Updating & Notificaciones de Hábitat)
 *   5. PAQUETE_CONTEXTO_MAESTRO.zip (Dossier Maestro de Contexto, Guía Clínica y Arquitectura para IA)
 */

import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DIST_BASE = path.resolve(ROOT_DIR, 'paquetes_distribucion');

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
    console.warn(`⚠️ Archivo no encontrado para copiar: ${src}`);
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

const SHARED_ENGINE_FILES = [
  'game_module.js',
  'telemetry_engine.js',
  'storage_repository.js',
  'session_state.js',
  'platform_adapter.js',
  'audio_engine.js'
];

function transformTestForPackage(content) {
  return content
    .replace(/(from|import)\s*\(\s*['"](\.\.\/app_estudiante\/js|\.\.\/\.\.\/shared\/js)\/(game_module|telemetry_engine|storage_repository|session_state|audio_engine|platform_adapter)\.js['"]\s*\)/g, "$1('../referencias_motor/$3.js')")
    .replace(/(from|import)\s*['"](\.\.\/app_estudiante\/js|\.\.\/\.\.\/shared\/js)\/(game_module|telemetry_engine|storage_repository|session_state|audio_engine|platform_adapter)\.js['"]/g, "$1 '../referencias_motor/$3.js'")
    .replace(/(from|import)\s*\(\s*['"](\.\.\/app_estudiante\/js|\.\.\/js)\/(.+?)\.js['"]\s*\)/g, "$1('../codigo/$3.js')")
    .replace(/(from|import)\s*['"](\.\.\/app_estudiante\/js|\.\.\/js)\/(.+?)\.js['"]/g, "$1 '../codigo/$3.js'");
}

function copySharedEngine(targetDir) {
  for (const f of SHARED_ENGINE_FILES) {
    copyFileSafe(
      path.resolve(ROOT_DIR, 'app_estudiante/js', f),
      path.resolve(targetDir, 'referencias_motor', f)
    );
  }
  // Añadir shims de re-exportación en codigo/ para compatibilidad de imports relativos
  const shim = `// Re-exportación de compatibilidad modular
export * from '../referencias_motor/game_module.js';
`;
  writeFileSafe(path.resolve(targetDir, 'codigo/game_module.js'), shim, 'utf8');

  const shimPlatform = `// Re-exportación de compatibilidad modular
export * from '../referencias_motor/platform_adapter.js';
`;
  writeFileSafe(path.resolve(targetDir, 'codigo/platform_adapter.js'), shimPlatform, 'utf8');
}

function copyCommonStyles(targetDir) {
  copyFileSafe(
    path.resolve(ROOT_DIR, 'app_estudiante/css/student_app.css'),
    path.resolve(targetDir, 'estilos/student_app.css')
  );
}

// ==========================================
// 1. EMPAQUETAR ESTACIÓN 1 (BALLENAS - CPT)
// ==========================================
function buildPackageStation1() {
  console.log('\n📦 [1/5] Preparando Paquete Estación 1: Mirador de Ballenas (CPT Go/No-Go)...');
  const pkgDir = path.resolve(DIST_BASE, 'paquete_estacion_1');
  const zipPath = path.resolve(ROOT_DIR, 'PAQUETE_ESTACION_1.zip');
  cleanDir(pkgDir);

  // Código
  copyFileSafe(path.resolve(ROOT_DIR, 'app_estudiante/js/whale_canvas_engine.js'), path.resolve(pkgDir, 'codigo/whale_canvas_engine.js'));
  copyFileSafe(path.resolve(ROOT_DIR, 'app_estudiante/js/whale_game_coordinator.js'), path.resolve(pkgDir, 'codigo/whale_game_coordinator.js'));

  // Estilos
  copyCommonStyles(pkgDir);

  // Motor compartido
  copySharedEngine(pkgDir);

  // Pruebas
  const testWhale = fs.readFileSync(path.resolve(ROOT_DIR, 'tests/whale_model_deterministic.test.js'), 'utf8');
  writeFileSafe(path.resolve(pkgDir, 'pruebas/whale_model_deterministic.test.js'), transformTestForPackage(testWhale), 'utf8');
  
  // Test Runner local
  const testRunnerContent = `/**
 * Runner local de pruebas para Estación 1: Ballena Jorobada (CPT Go/No-Go)
 */
console.log('🐋 [TEST RUNNER] Ejecutando pruebas unitarias de Estación 1 (Ballenas)...\\n');
await import('./whale_model_deterministic.test.js');
`;
  writeFileSafe(path.resolve(pkgDir, 'pruebas/run_tests.js'), testRunnerContent, 'utf8');

  // Assets
  const assets = [
    'whale_lookout_clean_bg.svg',
    'whale_boat_open_sea_bg.svg',
    'whale-humpback-sprite-v2.png',
    'whale-humpback-fluke-v2.png',
    'whale-humpback-pectoral-v2.png'
  ];
  for (const a of assets) {
    copyFileSafe(path.resolve(ROOT_DIR, 'app_estudiante/assets', a), path.resolve(pkgDir, 'assets_referencia', a));
  }

  // Visor Standalone adaptado
  let htmlContent = fs.readFileSync(path.resolve(ROOT_DIR, 'estaciones/estacion_1_ballena/index.html'), 'utf8');
  htmlContent = htmlContent
    .replace('../../app_estudiante/css/student_app.css', 'estilos/student_app.css')
    .replace('./js/', './codigo/')
    .replace('../shared/js/', './referencias_motor/');
  writeFileSafe(path.resolve(pkgDir, 'index.html'), htmlContent, 'utf8');

  // package.json para Node / cloud runner
  const packageJson = {
    name: "neuroaventura-estacion-1-ballenas",
    version: "1.0.0",
    type: "module",
    scripts: {
      test: "node pruebas/run_tests.js"
    }
  };
  writeFileSafe(path.resolve(pkgDir, 'package.json'), JSON.stringify(packageJson, null, 2), 'utf8');

  // Prompt Maestro
  const promptContent = `# 🐋 PROMPT MAESTRO: ESTACIÓN 1 - MIRADOR DE BALLENAS (CPT GO/NO-GO CLÍNICO)

## 🎯 ROL Y MISIÓN
Eres un Ingeniero de Software Senior y Diseñador de Videojuegos especializado en Neurodesarrollo y aplicaciones clínicas para niños con TDAH (Trastorno por Déficit de Atención e Hiperactividad).

Tu única responsabilidad en esta sesión es desarrollar, optimizar, pulir y enriquecer la:
👉 **ESTACIÓN 1: MIRADOR DE BALLENAS (Avistamiento en Acantilados de la Isla de la Plata)**.

---

## 🧠 PARADIGMA NEUROCOGNITIVO Y OBJETIVO CLÍNICO
- **Paradigma Neurocognitivo:** Continuous Performance Test (CPT) Go / No-Go de Atención Sostenida y Control Inhibitorio Visual.
- **Población Objetivo:** Niños y niñas escolares de 7 a 11 años diagnosticados con TDAH.
- **Mecánica Central de Juego:**
  - **Estímulo Go (Objetivo):** Ballena Jorobada emergiendo de las aguas oceánicas (salto/breach o espiráculo con vapor de agua). El niño debe tocar la ballena antes de que se sumerja (Hit / Acierto). Mide Tiempo de Reacción milimétrico (TR) y detecta omisiones (Omission).
  - **Estímulo No-Go (Distractor):** Delfines, boyas de navegación, botes pesqueros, tortugas marinas y aves. El niño DEBE INHIBIR la respuesta motora y NO tocar. Si toca, es una falsa alarma o error de comisión (Commission).
  - **Disparo en agua vacía:** (Empty Tap) Se registra para evaluar hiperactividad motora / impulsividad sin ser punitivo.
  - **Progresión Clínica (5 Niveles):**
    * Nivel 1 (Aguas Mansas): Tasa Go alta (70%), distractores bajos, velocidad moderada.
    * Nivel 2 (Brisa de Galápagos): Velocidad de emersión más ágil, mayor variabilidad espacial.
    * Nivel 3 (Arrecife de Lava y Coral): Tasa Go equilibrada, incremento de distractores móviles.
    * Nivel 4 (Santuario Marino): Intervalos inter-estímulo (ISI) variables para desafiar la vigilancia.
    * Nivel 5 (Tormenta de Fauna): Alta densidad de distractores, puesta a prueba de la inhibición sostenida.

---

## 📁 ESTRUCTURA DE ARCHIVOS DE ESTE PAQUETE
- \`codigo/whale_canvas_engine.js\`: Motor de renderizado Canvas 2D a 60 FPS, física de agua, oleaje multicapa, parallax de acantilados, y lógica de hitboxes/profundidad Z.
- \`codigo/whale_game_coordinator.js\`: Coordinador de interfaz, HUD lúdico, flujo de rondas, feedback de Polaroid/foto, modal de nivel y pausa.
- \`estilos/student_app.css\`: Estilos globales del sistema de diseño, HUD y modales adaptados a landscape móvil.
- \`pruebas/whale_model_deterministic.test.js\`: Suite determinista con 26 pruebas unitarias clínicas y matemáticas (TR, hit-testing radial, pausas, estados).
- \`pruebas/run_tests.js\`: Runner local (\`node pruebas/run_tests.js\`).
- \`referencias_motor/\`: Módulos compartidos del motor (\`game_module.js\`, \`telemetry_engine.js\`, \`audio_engine.js\`, \`session_state.js\`, \`storage_repository.js\`, \`platform_adapter.js\`).
- \`assets_referencia/\`: Fondos vectoriales SVG y sprites de la ballena jorobada.
- \`index.html\`: Visor web interactivo para ejecutar y probar la estación directamente en el navegador.

---

## ⚡ RESTRICCIONES TÉCNICAS INNEGOCIABLES
1. **100% Canvas 2D nativo + Vanilla JavaScript (ES Modules) + CSS3.**
2. **CERO Librerías o Dependencias Externas:** No Three.js, Phaser, Pixi, ni npm packages. El código compila en PWA offline y Capacitor Android.
3. **Rendimiento Impecable:** 60 FPS estables en móviles (MediaTek Helio G85). Sin asignaciones masivas en \`requestAnimationFrame\`.
4. **Diseño Sensible para TDAH:**
   - Feedback inmediato y gratificante ante aciertos (efecto de flash fotográfico, polaroid badge, estrellas).
   - Errores No-Go no punitivos ni frustrantes (sonido suave, aviso formativo, sin penalizaciones destructivas).
   - Zona táctil generosa con tolerancia radial y corrección de profundidad Z.
5. **No romper pruebas:** Toda modificación debe mantener pasando las 26 pruebas de \`whale_model_deterministic.test.js\`.

---

## 📤 CÓMO ENTREGAR TU CÓDIGO A ANTIGRAVITY
Cuando generes o mejores el código, entrega el archivo COMPLETO o bloques de reemplazo claramente identificados con el nombre de archivo exacto:
- \`codigo/whale_canvas_engine.js\`
- \`codigo/whale_game_coordinator.js\`
- \`estilos/student_app.css\`

Indica claramente los cambios realizados para que Antigravity los integre de inmediato en el repositorio y los despliegue al teléfono físico.
`;
  writeFileSafe(path.resolve(pkgDir, '00_PROMPT_MAESTRO_ESTACION_1.md'), promptContent, 'utf8');

  zipDirectory(pkgDir, zipPath);
}

// ==========================================
// 2. EMPAQUETAR ESTACIÓN 2 (SELVA - MEMORIA)
// ==========================================
function buildPackageStation2() {
  console.log('\n📦 [2/5] Preparando Paquete Estación 2: Selva de los Animales (Memoria Secuencial Auditiva)...');
  const pkgDir = path.resolve(DIST_BASE, 'paquete_estacion_2');
  const zipPath = path.resolve(ROOT_DIR, 'PAQUETE_ESTACION_2.zip');
  cleanDir(pkgDir);

  // Código
  copyFileSafe(path.resolve(ROOT_DIR, 'app_estudiante/js/animals_game_coordinator.js'), path.resolve(pkgDir, 'codigo/animals_game_coordinator.js'));
  copyFileSafe(path.resolve(ROOT_DIR, 'app_estudiante/js/animals_game_model.js'), path.resolve(pkgDir, 'codigo/animals_game_model.js'));
  copyFileSafe(path.resolve(ROOT_DIR, 'app_estudiante/js/animals_calibration_controller.js'), path.resolve(pkgDir, 'codigo/animals_calibration_controller.js'));
  copyFileSafe(path.resolve(ROOT_DIR, 'app_estudiante/js/jungle_canvas_engine.js'), path.resolve(pkgDir, 'codigo/jungle_canvas_engine.js'));

  // Estilos
  copyCommonStyles(pkgDir);

  // Motor compartido
  copySharedEngine(pkgDir);

  // Pruebas
  const testAnimals1 = fs.readFileSync(path.resolve(ROOT_DIR, 'tests/animals_model_deterministic.test.js'), 'utf8');
  writeFileSafe(path.resolve(pkgDir, 'pruebas/animals_model_deterministic.test.js'), transformTestForPackage(testAnimals1), 'utf8');
  const testAnimals2 = fs.readFileSync(path.resolve(ROOT_DIR, 'tests/animals_e2e_flow.test.js'), 'utf8');
  writeFileSafe(path.resolve(pkgDir, 'pruebas/animals_e2e_flow.test.js'), transformTestForPackage(testAnimals2), 'utf8');

  // Test Runner local
  const testRunnerContent = `/**
 * Runner local de pruebas para Estación 2: Selva de los Animales (Memoria Auditiva)
 */
console.log('🦜 [TEST RUNNER] Ejecutando pruebas unitarias de Estación 2 (Selva)...\\n');
await import('./animals_model_deterministic.test.js');
await import('./animals_e2e_flow.test.js');
`;
  writeFileSafe(path.resolve(pkgDir, 'pruebas/run_tests.js'), testRunnerContent, 'utf8');

  // Assets
  const assets = [
    'cabin_interior_explorer.svg',
    'real_toucan_photo.svg',
    'real_howler_photo.svg',
    'real_macaw_photo.svg',
    'real_dart_frog_photo.svg',
    'real_jaguar_photo.svg',
    'jungle-expedition-sprites.png'
  ];
  for (const a of assets) {
    copyFileSafe(path.resolve(ROOT_DIR, 'app_estudiante/assets', a), path.resolve(pkgDir, 'assets_referencia', a));
  }

  // Visor Standalone adaptado
  let htmlContent = fs.readFileSync(path.resolve(ROOT_DIR, 'estaciones/estacion_2_selva/index.html'), 'utf8');
  htmlContent = htmlContent
    .replace('../../app_estudiante/css/student_app.css', 'estilos/student_app.css')
    .replace('./js/', './codigo/')
    .replace('../shared/js/', './referencias_motor/');
  writeFileSafe(path.resolve(pkgDir, 'index.html'), htmlContent, 'utf8');

  // package.json
  const packageJson = {
    name: "neuroaventura-estacion-2-selva",
    version: "1.0.0",
    type: "module",
    scripts: {
      test: "node pruebas/run_tests.js"
    }
  };
  writeFileSafe(path.resolve(pkgDir, 'package.json'), JSON.stringify(packageJson, null, 2), 'utf8');

  // Prompt Maestro
  const promptContent = `# 🦜 PROMPT MAESTRO: ESTACIÓN 2 - SELVA DE LOS ANIMALES (MEMORIA SECUENCIAL AUDITIVA)

## 🎯 ROL Y MISIÓN
Eres un Ingeniero de Software Senior y Diseñador de Videojuegos especializado en Neurodesarrollo infantil, bioacústica y aplicaciones clínicas para niños con TDAH.

Tu responsabilidad en esta sesión es desarrollar, enriquecer y perfeccionar la:
👉 **ESTACIÓN 2: SELVA DE LOS ANIMALES (Bosque Seco Tropical, Cabaña del Explorador y Cuaderno de Campo)**.

---

## 🧠 PARADIGMA NEUROCOGNITIVO Y OBJETIVO CLÍNICO
- **Paradigma Neurocognitivo:** Memoria de Trabajo Auditiva / Bucle Fonológico (Baddeley & Hitch) y Retención Secuencial Bioacústica.
- **Población Objetivo:** Niños y niñas escolares de 7 a 11 años con TDAH.
- **Flujo y Mecánica de la Estación:**
  1. **Inicio en la Cabaña del Explorador:**
     - El niño inicia en una acogedora cabaña rústica de guardaparque.
     - Un guía explorador carismático le da la bienvenida cálida y lo saluda por su nombre (tomado de la sesión del carné de explorador).
     - La cabaña presenta la radio bioacústica donde el niño puede familiarizarse con los cantos de los animales nativos (Tucán, Mono Aullador, Guacamayo, Rana Calzonuda, Jaguar).
  2. **Expedición por el Sendero Selvático:**
     - El avatar del niño avanza por un sendero orgánico entre ceibos monumentales, palmeras y orquídeas.
     - En la fase de escucha, los animales emiten sus cantos en una secuencia específica (2 a 5 animales según el nivel).
     - Cada sonido produce una baliza visual ("Sound Beacon"): ondas concéntricas y partículas luminiscentes armónicas que indican visualmente el origen del sonido sin saturar.
  3. **Cuaderno de Campo y Reconstrucción Secuencial:**
     - Al completar la secuencia, se despliega el Cuaderno de Campo.
     - El niño debe ordenar las tarjetas de fauna en el orden exacto en que cantaron (1º, 2º, 3º...).
     - **Regla Móvil Estricta:** El modal de recuerdo tiene altura máxima fija \`min(336px, calc(100vh - 12px))\` perfectamente centrada para teléfonos Android en horizontal.
     - Las tarjetas tienen micro-interacciones de "spring pop" táctil.

---

## 📁 ESTRUCTURA DE ARCHIVOS DE ESTE PAQUETE
- \`codigo/animals_game_coordinator.js\`: Coordinador de UI, flujo de cabaña, diálogo del guía, transición al sendero, cuaderno de campo y sellado de expedición.
- \`codigo/animals_game_model.js\`: Modelo clínico puro de secuencias bioacústicas, tiempos de retención, evaluación de orden y telemetría.
- \`codigo/jungle_canvas_engine.js\`: Motor Canvas 2.5D con rayos volumétricos de sol ("God Rays"), balanceo de vegetación con viento procedural, fauna animada, charcos y avatar.
- \`estilos/student_app.css\`: Hoja de estilos con las reglas responsive recién adaptadas para Android landscape.
- \`pruebas/animals_model_deterministic.test.js\`: Pruebas unitarias deterministas del modelo.
- \`pruebas/animals_e2e_flow.test.js\`: Pruebas de integración de flujo de la estación.
- \`pruebas/run_tests.js\`: Runner local (\`node pruebas/run_tests.js\`).
- \`referencias_motor/\`: Módulos compartidos del motor.
- \`assets_referencia/\`: SVGs de alta calidad de la cabaña y los retratos de los animales.
- \`index.html\`: Visor interactivo standalone.

---

## ⚡ RESTRICCIONES TÉCNICAS INNEGOCIABLES
1. **100% Canvas 2D nativo + Vanilla JavaScript (ES Modules) + CSS3.**
2. **Cero Dependencias Externas:** No librerías externas.
3. **Rendimiento Móvil:** 60 FPS estables.
4. **Respeto a la Telemetría:** No romper IDs de DOM, contratos de eventos ni suites de pruebas en \`pruebas/\`.

---

## 📤 CÓMO ENTREGAR TU CÓDIGO A ANTIGRAVITY
Entrega el código COMPLETO o los bloques específicos bien identificados de:
- \`codigo/animals_game_coordinator.js\`
- \`codigo/animals_game_model.js\`
- \`codigo/jungle_canvas_engine.js\`
- \`estilos/student_app.css\`
`;
  writeFileSafe(path.resolve(pkgDir, '00_PROMPT_MAESTRO_ESTACION_2.md'), promptContent, 'utf8');

  zipDirectory(pkgDir, zipPath);
}

// ==========================================
// 3. EMPAQUETAR ESTACIÓN 3 (RESCATE - STOP-SIGNAL)
// ==========================================
function buildPackageStation3() {
  console.log('\n📦 [3/5] Preparando Paquete Estación 3: Ruta de Rescate (Stop-Signal Task)...');
  const pkgDir = path.resolve(DIST_BASE, 'paquete_estacion_3');
  const zipPath = path.resolve(ROOT_DIR, 'PAQUETE_ESTACION_3.zip');
  cleanDir(pkgDir);

  // Código
  copyFileSafe(path.resolve(ROOT_DIR, 'app_estudiante/js/rescue_game_model.js'), path.resolve(pkgDir, 'codigo/rescue_game_model.js'));
  copyFileSafe(path.resolve(ROOT_DIR, 'app_estudiante/js/rescue_game_coordinator.js'), path.resolve(pkgDir, 'codigo/rescue_game_coordinator.js'));
  copyFileSafe(path.resolve(ROOT_DIR, 'app_estudiante/js/rescue_canvas_engine.js'), path.resolve(pkgDir, 'codigo/rescue_canvas_engine.js'));

  // Estilos
  copyCommonStyles(pkgDir);

  // Motor compartido
  copySharedEngine(pkgDir);

  // Pruebas
  const testRescue = fs.readFileSync(path.resolve(ROOT_DIR, 'tests/rescue_model_deterministic.test.js'), 'utf8');
  writeFileSafe(path.resolve(pkgDir, 'pruebas/rescue_model_deterministic.test.js'), transformTestForPackage(testRescue), 'utf8');

  // Test Runner local
  const testRunnerContent = `/**
 * Runner local de pruebas para Estación 3: Ambulancia Ecológica (Stop-Signal Task)
 */
console.log('🚑 [TEST RUNNER] Ejecutando pruebas unitarias de Estación 3 (Rescate)...\\n');
await import('./rescue_model_deterministic.test.js');
`;
  writeFileSafe(path.resolve(pkgDir, 'pruebas/run_tests.js'), testRunnerContent, 'utf8');

  // Assets
  const assets = [
    'captain-pelican.svg',
    'neuroaventura_island_map.svg'
  ];
  for (const a of assets) {
    copyFileSafe(path.resolve(ROOT_DIR, 'app_estudiante/assets', a), path.resolve(pkgDir, 'assets_referencia', a));
  }

  // Visor Standalone adaptado
  let htmlContent = fs.readFileSync(path.resolve(ROOT_DIR, 'estaciones/estacion_3_rescate/index.html'), 'utf8');
  htmlContent = htmlContent
    .replace('../../app_estudiante/css/student_app.css', 'estilos/student_app.css')
    .replace('./js/', './codigo/')
    .replace('../shared/js/', './referencias_motor/');
  writeFileSafe(path.resolve(pkgDir, 'index.html'), htmlContent, 'utf8');

  // package.json
  const packageJson = {
    name: "neuroaventura-estacion-3-rescate",
    version: "1.0.0",
    type: "module",
    scripts: {
      test: "node pruebas/run_tests.js"
    }
  };
  writeFileSafe(path.resolve(pkgDir, 'package.json'), JSON.stringify(packageJson, null, 2), 'utf8');

  // Prompt Maestro
  const promptContent = `# 🚑 PROMPT MAESTRO: ESTACIÓN 3 - RUTA DE RESCATE (STOP-SIGNAL TASK CLÍNICO)

## 🎯 ROL Y MISIÓN
Eres un Ingeniero de Software Senior y Diseñador de Videojuegos especializado en Neurodesarrollo y Control Inhibitorio Motor para niños con TDAH.

Tu responsabilidad en esta sesión es desarrollar, mejorar y optimizar la:
👉 **ESTACIÓN 3: RUTA DE RESCATE (Ambulancia Ecológica de la Isla de la Plata)**.

---

## 🧠 PARADIGMA NEUROCOGNITIVO Y OBJETIVO CLÍNICO
- **Paradigma Neurocognitivo:** Stop-Signal Task (SST) - Control Inhibitorio Motor Reactivo y Proactivo (Logan & Cowan, 1984).
- **Población Objetivo:** Niños y niñas escolares de 7 a 11 años con TDAH.
- **Mecánica Central de Juego:**
  - El niño conduce una ambulancia ecológica todoterreno para acudir a un rescate de fauna en la isla.
  - **Mecanismo de Aceleración Continua (Go):** El niño mantiene presionado un botón táctil de gran tamaño ("Acelerar" / Touch-and-Hold). Mientras el semáforo esté verde y el camino despejado, la ambulancia avanza a gran velocidad acumulando progreso.
  - **Señal de Detención (Stop-Signal):** De forma impredecible, aparece una señal de Stop (semáforo en rojo o un animal silvestre que cruza el sendero).
  - **Inhibición Motora (Stop):** El niño DEBE LEVANTAR EL DEDO inmediatamente para frenar la ambulancia antes de cruzar la línea de seguridad.
  - **Algoritmo Staircase Tracking (Ajuste Dinámico de SSD):**
    * Si el niño logra inhibir con éxito, el retardo SSD (Stop-Signal Delay) aumenta +50 ms en el siguiente intento (haciendo más difícil la inhibición).
    * Si el niño falla en frenar (Error de Comisión), el SSD disminuye -50 ms (haciendo más accesible la inhibición).
    * Este algoritmo converge al umbral del 50% de inhibición para calcular con rigor el SSRT (Stop-Signal Reaction Time) clínico en milisegundos.
  - **Detección de Anticipación:** Si el niño suelta el acelerador antes de que aparezca la señal de Stop o con una latencia subfisiológica (< 150 ms), se registra como error de anticipación / desatención.

---

## 📁 ESTRUCTURA DE ARCHIVOS DE ESTE PAQUETE
- \`codigo/rescue_game_model.js\`: Modelo matemático de Stop-Signal, staircase tracking de SSD, cálculo de SSRT, ventanas temporales y estados.
- \`codigo/rescue_game_coordinator.js\`: Coordinador de UI, botón táctil ergonómico de acelerador, semáforo HUD, feedback de rescate y pausas.
- \`codigo/rescue_canvas_engine.js\`: Motor Canvas 2D con scroll parallax multicapa, ambulancia animada con amortiguación, animales que cruzan la vía, marcas de frenado y partículas.
- \`estilos/student_app.css\`: Estilos visuales del acelerador y la interfaz de conducción.
- \`pruebas/rescue_model_deterministic.test.js\`: 12 pruebas unitarias deterministas del modelo clínico y cálculo de SSRT.
- \`pruebas/run_tests.js\`: Runner local (\`node pruebas/run_tests.js\`).
- \`referencias_motor/\`: Módulos compartidos del motor.
- \`assets_referencia/\`: Assets del Capitán Pelícano y mapa de la isla.
- \`index.html\`: Visor interactivo standalone.

---

## ⚡ RESTRICCIONES TÉCNICAS INNEGOCIABLES
1. **100% Canvas 2D nativo + Vanilla JavaScript (ES Modules) + CSS3.**
2. **Cero Dependencias Externas.**
3. **Mapeo de Toque de Alta Precisión:** Eventos \`pointerdown\` / \`pointerup\` / \`pointercancel\` libres de retardo táctil (300ms tap delay eliminado).
4. **Rendimiento:** 60 FPS estables.

---

## 📤 CÓMO ENTREGAR TU CÓDIGO A ANTIGRAVITY
Entrega el código COMPLETO o bloques específicos identificando:
- \`codigo/rescue_canvas_engine.js\`
- \`codigo/rescue_game_coordinator.js\`
- \`codigo/rescue_game_model.js\`
`;
  writeFileSafe(path.resolve(pkgDir, '00_PROMPT_MAESTRO_ESTACION_3.md'), promptContent, 'utf8');

  zipDirectory(pkgDir, zipPath);
}

// ==========================================
// 4. EMPAQUETAR ESTACIÓN 4 (ACUARIO - UPDATING)
// ==========================================
function buildPackageStation4() {
  console.log('\n📦 [4/5] Preparando Paquete Estación 4: Parque Acuario Marino (Updating & Simulación)...');
  const pkgDir = path.resolve(DIST_BASE, 'paquete_estacion_4');
  const zipPath = path.resolve(ROOT_DIR, 'PAQUETE_ESTACION_4.zip');
  cleanDir(pkgDir);

  // Código
  copyFileSafe(path.resolve(ROOT_DIR, 'app_estudiante/js/aquarium_game_model.js'), path.resolve(pkgDir, 'codigo/aquarium_game_model.js'));
  copyFileSafe(path.resolve(ROOT_DIR, 'app_estudiante/js/aquarium_game_coordinator.js'), path.resolve(pkgDir, 'codigo/aquarium_game_coordinator.js'));
  copyFileSafe(path.resolve(ROOT_DIR, 'app_estudiante/js/aquarium_canvas_engine.js'), path.resolve(pkgDir, 'codigo/aquarium_canvas_engine.js'));

  // Estilos
  copyCommonStyles(pkgDir);

  // Motor compartido
  copySharedEngine(pkgDir);

  // Pruebas
  const testAquarium = fs.readFileSync(path.resolve(ROOT_DIR, 'tests/aquarium_model_deterministic.test.js'), 'utf8');
  writeFileSafe(path.resolve(pkgDir, 'pruebas/aquarium_model_deterministic.test.js'), transformTestForPackage(testAquarium), 'utf8');

  // Test Runner local
  const testRunnerContent = `/**
 * Runner local de pruebas para Estación 4: Hospital de Fauna Marina / Acuario (N-Back / Updating)
 */
console.log('🐠 [TEST RUNNER] Ejecutando pruebas unitarias de Estación 4 (Acuario Marino)...\\n');
await import('./aquarium_model_deterministic.test.js');
`;
  writeFileSafe(path.resolve(pkgDir, 'pruebas/run_tests.js'), testRunnerContent, 'utf8');

  // Assets
  const assets = [
    'aquarium-sanctuary-fauna-v1.png',
    'captain-pelican.svg'
  ];
  for (const a of assets) {
    copyFileSafe(path.resolve(ROOT_DIR, 'app_estudiante/assets', a), path.resolve(pkgDir, 'assets_referencia', a));
  }

  // Visor Standalone adaptado
  let htmlContent = fs.readFileSync(path.resolve(ROOT_DIR, 'estaciones/estacion_4_acuario/index.html'), 'utf8');
  htmlContent = htmlContent
    .replace('../../app_estudiante/css/student_app.css', 'estilos/student_app.css')
    .replace('./js/', './codigo/')
    .replace('../shared/js/', './referencias_motor/');
  writeFileSafe(path.resolve(pkgDir, 'index.html'), htmlContent, 'utf8');

  // package.json
  const packageJson = {
    name: "neuroaventura-estacion-4-acuario",
    version: "1.0.0",
    type: "module",
    scripts: {
      test: "node pruebas/run_tests.js"
    }
  };
  writeFileSafe(path.resolve(pkgDir, 'package.json'), JSON.stringify(packageJson, null, 2), 'utf8');

  // Prompt Maestro detallado con el feedback específico del usuario
  const promptContent = `# 🐬 PROMPT MAESTRO: ESTACIÓN 4 - PARQUE ACUARIO MARINO (UPDATING & GESTIÓN DE HÁBITATS)

## 🎯 ROL Y MISIÓN
Eres un Diseñador de Videojuegos Líder y Arquitecto Frontend especializado en Neurodesarrollo infantil, mecánicas de simulación/gestión ("estilo FarmVille / Animal Crossing") y aplicaciones clínicas para niños con TDAH.

Tu misión principal es **PROGRAMAR CORRECTAMENTE LAS DINÁMICAS DEL ACUARIO Y LAS NOTIFICACIONES DE CADA RECINTO ACUÁTICO**, asegurando que la experiencia sea cautivadora, clara y fiel al objetivo neurocognitivo de Updating y Flexibilidad Cognitiva.

---

## ⚠️ DIAGNÓSTICO DEL ESTADO ACTUAL Y LO QUE DEBE CORREGIRSE
El contexto del acuario marino y su ambientación ya fueron comprendidos, pero **las dinámicas interactivas y las notificaciones de los recintos acuáticos quedaron incompletas o no se programaron con la naturalidad lúdica requerida**:
1. **Falta de Notificaciones Visuales Claras en Cada Recinto:**
   - Cada tanque o hábitat marino (Tortuga Marina, Mantarraya, Caballito de Mar, Pez Cirujano, etc.) debe tener una **burbuja de notificación o globo de diálogo flotante** visible en el mundo del juego ("speech bubble" o badge animado con bounce suave).
   - Esta notificación debe mostrar el icono claro de la necesidad del animal (ej. 🐟 Alimento Bio, 🧽 Limpieza de filtros, 🩺 Chequeo médico, 🧪 Medición de agua).
   - El niño debe poder identificar de un vistazo qué animal necesita atención.
2. **Dinámica de Selección y Cuidado de Recintos:**
   - La interacción debe ser directa e intuitiva: tocar el hábitat que muestra la notificación para atenderlo o seleccionar la herramienta y aplicarla directamente.
   - Si el niño toca un hábitat sin herramienta seleccionada, la interfaz debe guiarlo formativamente sin castigar: "¡Elige tu herramienta de biólogo marino primero!".
3. **Mecánica Clínica de Updating (Actualización en Caliente - Paradigma Morris & Jones):**
   - El Capitán Pelícano da una consigna u orden de cuidado (ej. "1º Alimenta al Pez Cirujano, 2º Limpia el recinto de la Tortuga, 3º Revisa a la Mantarraya").
   - En fases avanzadas (Fases 3 y 4), a mitad de la tarea suena la **Alarma de Megafonía del Acuario** ("¡Aviso por megafonía: La mantarraya necesita atención urgente!").
   - La consigna se actualiza en pantalla: el niño debe **inhibir el plan antiguo y ejecutar el nuevo plan actualizado**.
   - Si el niño insiste en la orden anterior, se clasifica como **Updating Error / Perseveración** (métrica clínica fundamental en TDAH), mostrándole una pista amable para retomar la nueva prioridad.
4. **Barra de Bienestar del Acuario y Animaciones de Gratificación:**
   - Cuidar un hábitat genera una reacción inmediata en el agua (partículas de burbujas doradas, el animal nada alegre, corazones ecológicos o estrellas).
   - La barra de bienestar general del acuario se mantiene confinada entre [60%, 100%] para nunca desmotivar al niño.

---

## 📁 ESTRUCTURA DE ARCHIVOS DE ESTE PAQUETE
- \`codigo/aquarium_game_model.js\`: Modelo puro de memoria de trabajo, updating, temporizadores de recintos, bienestar y registro de métricas clínicas.
- \`codigo/aquarium_game_coordinator.js\`: Coordinador de UI/DOM, barra de bienestar ecológico, bandeja de herramientas de acuarista, notificaciones de hábitats y modales.
- \`codigo/aquarium_canvas_engine.js\`: Motor visual Canvas 2D del mundo submarino, renderizado de recintos de agua, especies nadando con física orgánica, burbujas y efectos de cuidado.
- \`estilos/student_app.css\`: Estilos visuales del acuario, globos de notificación, bandeja de herramientas y barra de bienestar.
- \`pruebas/aquarium_model_deterministic.test.js\`: Suite determinista con 15 pruebas unitarias.
- \`pruebas/run_tests.js\`: Runner local (\`node pruebas/run_tests.js\`).
- \`referencias_motor/\`: Módulos compartidos del motor.
- \`assets_referencia/\`: Sprites de fauna acuática y Capitán Pelícano.
- \`index.html\`: Visor interactivo standalone para probar los cambios en el navegador.

---

## ⚡ RESTRICCIONES TÉCNICAS INNEGOCIABLES
1. **100% Canvas 2D nativo + Vanilla JavaScript (ES Modules) + CSS3.**
2. **Cero Dependencias Externas:** Prohibido Three.js, Phaser, Pixi o frameworks externos.
3. **Optimización Móvil:** 60 FPS estables.
4. **Pruebas deterministas:** Toda mejora debe mantener las 15 pruebas pasando en \`pruebas/run_tests.js\`.

---

## 📤 CÓMO ENTREGAR TU CÓDIGO A ANTIGRAVITY
Entrega el código COMPLETO o bloques específicos identificando:
- \`codigo/aquarium_game_coordinator.js\` (orquestación de notificaciones, menús y eventos)
- \`codigo/aquarium_game_model.js\` (lógica de recintos y updating)
- \`codigo/aquarium_canvas_engine.js\` (renderizado de hábitats y burbujas de notificación)
- \`estilos/student_app.css\` (si añades o mejoras efectos visuales de las notificaciones)
`;
  writeFileSafe(path.resolve(pkgDir, '00_PROMPT_MAESTRO_ESTACION_4.md'), promptContent, 'utf8');

  zipDirectory(pkgDir, zipPath);
}

// ==========================================
// 5. EMPAQUETAR CONTEXTO MAESTRO PARA IA
// ==========================================
function buildPackageMasterContext() {
  console.log('\n📦 [5/5] Preparando Paquete 5: Dossier de Contexto y Recursos Maestros para IA...');
  const pkgDir = path.resolve(DIST_BASE, 'paquete_contexto_maestro');
  const zipPath = path.resolve(ROOT_DIR, 'PAQUETE_CONTEXTO_MAESTRO.zip');
  cleanDir(pkgDir);

  // Documento 1: Visión y Objetivo
  const docVision = `# 🏝️ NEUROAVENTURA: GUARDIANES DE LA ISLA DE LA PLATA
## Dossier Maestro de Contexto para Inteligencia Artificial

### 1. ¿QUÉ ES EL PROYECTO?
"Neuroaventura: Guardianes de la Isla de la Plata" es una aplicación de videojuegos seria (Serious Game), interactiva y gamificada, concebida como **herramienta de intervención no farmacológica y evaluación neuropsicológica complementaria** para niños y niñas de **7 a 11 años con Trastorno por Déficit de Atención e Hiperactividad (TDAH)**.

### 2. NARRATIVA Y CONTEXTO LÚDICO
El jugador asume el rol de un joven **Guardaparques / Explorador Científico** que llega al Parque Nacional Isla de la Plata (famoso enclave ecológico marino y terrestre en Manabí, Ecuador, conocido como "las Pequeñas Galápagos").
Guiado por el carismático **Capitán Pelícano** y los científicos de la reserva, el niño recorre la isla cumpliendo 4 estaciones de conservación ambiental.

### 3. FILOSOFÍA DE DISEÑO PARA EL PERFIL TDAH
- **Cero Ansiedad y Cero Frustración Punitiva:** Los niños con TDAH sufren frecuentemente de intolerancia a la frustración y disforia sensible al rechazo (RSD). El juego **NUNCA** muestra pantallas rojas de "GAME OVER", "HAS PERDIDO" o penalizaciones que destruyan el progreso. Los errores se tratan como "intentos formativos" guiados.
- **Feedback Inmediato y Gratificante ("Game Juice"):** Cada acierto detona micro-animaciones positivas: destellos de estrellas, sonidos cálidos de campana o marimba, badges coleccionables e insignias ecológicas.
- **Carga Cognitiva y Sensorial Regulada:** Evitar el exceso de texto en pantalla. La narrativa debe ser concisa, cálida, con soporte visual (iconografía grande) y audio bioacústico.
- **Ergonomía Táctil:** Zonas de toque amplias (mínimo 48x48 dp), distancias cómodas para los pulgares en orientación horizontal (Landscape), sin botones pequeños amontonados.
`;
  writeFileSafe(path.resolve(pkgDir, '01_VISION_Y_OBJETIVO_PROYECTO.md'), docVision, 'utf8');

  // Documento 2: Guía Clínica y Paradigmas
  const docClinica = `# 🧠 GUÍA CLÍNICA Y PARADIGMAS NEUROPSICOLÓGICOS DEL TDAH

El diseño de Neuroaventura está estrictamente fundamentado en la neurociencia cognitiva del TDAH (Barkley, Conners, Baddeley, Logan & Cowan, Morris & Jones). Cada estación entrena y evalúa un constructo neurocognitivo independiente:

---

## 🐋 ESTACIÓN 1: ATENCIÓN SOSTENIDA Y CONTROL INHIBITORIO VISUAL
- **Paradigma:** Continuous Performance Test (CPT) Go / No-Go (análogo a Conners CPT / Gordon Diagnostic System).
- **Mecánica:** Avistamiento de ballenas jorobadas (Estímulo Go) vs delfines/boyas/aves (Estímulo No-Go).
- **Métricas Telemétricas Clave:**
  - **Tiempo de Reacción (TR / RT):** Latencia milimétrica desde el onset del estímulo hasta el toque.
  - **Variabilidad del Tiempo de Reacción (RTV):** Desviación estándar del RT (marcador clínico de fluctuación atencional).
  - **Errores de Comisión:** Toques impulsivos a estímulos No-Go (medida de impulsividad / fallo inhibitorio).
  - **Errores de Omisión:** No tocar el estímulo Go antes de sumergirse (medida de lapsos atencionales / inatención).
  - **Filtro de Anticipación:** Toques con TR < 150 ms se descartan como anticipaciones subfisiológicas.

---

## 🦜 ESTACIÓN 2: MEMORIA DE TRABAJO AUDITIVA / BUCLE FONOLÓGICO
- **Paradigma:** Retención y Reproducción Secuencial de Ítems Auditivos (Baddeley & Hitch).
- **Mecánica:** Bioacústica de la selva. El niño escucha cantos de fauna nativa en secuencia (Tucán, Mono Aullador, Guacamayo, Rana Calzonuda, Jaguar) y debe ordenarlos en el cuaderno de campo.
- **Métricas Telemétricas Clave:**
  - **Span de Memoria Auditiva:** Longitud de secuencia alcanzada con éxito (2 a 5 ítems).
  - **Errores de Orden:** Selección correcta de animales pero en posición errónea.
  - **Tiempo de Deliberación:** Tiempo transcurrido entre la presentación y la confirmación del orden.

---

## 🚑 ESTACIÓN 3: CONTROL INHIBITORIO MOTOR REACTIVO Y PROACTIVO
- **Paradigma:** Stop-Signal Task (SST) (Logan & Cowan).
- **Mecánica:** Ambulancia ecológica. Acelerar de forma continua (Go / Touch-and-Hold) y frenar inmediatamente al levantarse la señal de Stop (levantar el dedo).
- **Métricas Telemétricas Clave:**
  - **Stop-Signal Delay (SSD):** Intervalo de retardo de la señal Stop ajustado dinámicamente mediante Staircase Tracking (+50ms tras éxito, -50ms tras fallo).
  - **Stop-Signal Reaction Time (SSRT):** Estimación milimétrica del tiempo interno de frenado motor del sistema nervioso central.
  - **Inhibiciones Exitosas vs Fallidas:** Tasa de convergencia cercana al 50%.

---

## 🐬 ESTACIÓN 4: ACTUALIZACIÓN DE MEMORIA DE TRABAJO (UPDATING) Y FLEXIBILIDAD
- **Paradigma:** Updating Task / N-Back funcional y Cambio de Set Atencional (Morris & Jones).
- **Mecánica:** Hospital de fauna marina y acuario (estilo simulación de hábitats). El niño atiende recintos según órdenes preestablecidas, pero debe reorganizar su plan en caliente cuando suena la alarma de megafonía.
- **Métricas Telemétricas Clave:**
  - **Updating Error / Perseveración:** Ejecutar el paso de la orden antigua desestimando la actualización.
  - **Tiempo de Reorganización:** Latencia entre la alarma de cambio y la primera acción correcta.
  - **Precisión de Cuidados:** Herramienta adecuada sobre especie correcta.
`;
  writeFileSafe(path.resolve(pkgDir, '02_GUIA_CLINICA_Y_PARADIGMAS_TDAH.md'), docClinica, 'utf8');

  // Documento 3: Arquitectura Técnica y Restricciones
  const docArquitectura = `# ⚙️ ARQUITECTURA TÉCNICA Y LIMITACIONES INMUTABLES

Cualquier código generado para este proyecto debe cumplir rigurosamente con estas especificaciones de ingeniería:

---

### 1. STACK TECNOLÓGICO PRODUCTIVO
- **Lenguaje:** Vanilla JavaScript (ES Modules nativos: \`import\` / \`export\`).
- **Renderizado Gráfico:** Canvas 2D nativo de HTML5 a 60 FPS estables.
- **Estilos:** CSS3 puro con variables semánticas (\`--bg-canvas\`, \`--color-primary\`, etc.).
- **Plataformas de Despliegue:**
  - Web PWA (Progressive Web App) con Service Worker (\`sw.js\`) y \`manifest.json\`.
  - Android APK nativo empaquetado mediante Capacitor (\`@capacitor/core\`, \`@capacitor/android\`).

---

### 2. REGLAS TÉCNICAS INEGOCIABLES (PROHIBICIONES ESTRICTAS)
- ❌ **PROHIBIDO:** Three.js, Babylon.js, Phaser, Pixi.js, Pixi, PlayCanvas.
- ❌ **PROHIBIDO:** React, Vue, Svelte, Angular, Next.js.
- ❌ **PROHIBIDO:** TailwindCSS, Bootstrap o bibliotecas CSS externas.
- ❌ **PROHIBIDO:** Dependencias de CDNs externas (\`unpkg\`, \`cdnjs\`, \`jsdelivr\`, etc.). La app debe funcionar 100% offline en zonas rurales sin internet.
- ❌ **PROHIBIDO:** Dependencias npm pesadas en runtime.

---

### 3. DISEÑO RESPONSIVE Y REGLAS DE PANTALLA MÓVIL
- **Orientación:** Estrictamente horizontal / apaisada (**Landscape**). Hay una barrera visual de CSS que bloquea la orientación vertical (Portrait).
- **Resoluciones Objetivo:**
  - Tablets escolares: 1280x800 (16:10).
  - Teléfonos modernos ultrapanorámicos: 2460x1080 (20:9), 2340x1080, etc.
- **Regla Viewport Crítica de Modal Táctil:**
  En pantallas 20:9 apaisadas, la altura física útil es muy baja. Por ello, todos los modales y tarjetas táctiles deben respetar la regla:
  \`\`\`css
  max-height: min(336px, calc(100vh - 12px));
  \`\`\`
  Esto garantiza que el modal nunca se corte verticalmente ni desborde fuera de la pantalla.

---

### 4. AUDIO PROCEDURAL Y RENDIMIENTO
- **Audio:** Sintetizado proceduralmente mediante Web Audio API (\`AudioContext\`) con osciladores (\`sine\`, \`triangle\`) y envolventes ADSR. Esto elimina la necesidad de cargar archivos MP3 pesados y garantiza latencia cero en móviles.
- **Memory Management:** Idempotencia en métodos \`destroy()\`, cancelación de \`requestAnimationFrame\` y desregistro de listeners para evitar fugas de memoria entre estaciones.
`;
  writeFileSafe(path.resolve(pkgDir, '03_ARQUITECTURA_TECNICA_Y_LIMITACIONES.md'), docArquitectura, 'utf8');

  // Documento 4: Mapa de las 4 Estaciones
  const docMapa = `# 🗺️ MAPA GLOBAL DE LAS 4 ESTACIONES

| Estación | Título Lúdico | Paradigma Clínico | Archivos Principales | Pruebas Unitarias |
|---|---|---|---|---|
| **Estación 1** | Mirador de Ballenas | CPT Go/No-Go (Atención Sostenida y Vigilancia) | \`whale_canvas_engine.js\`<br>\`whale_game_coordinator.js\` | 26 tests deterministas |
| **Estación 2** | Selva de los Animales | Memoria de Trabajo Auditiva / Bioacústica | \`animals_game_coordinator.js\`<br>\`animals_game_model.js\`<br>\`jungle_canvas_engine.js\` | 22 tests deterministas y de flujo |
| **Estación 3** | Ruta de Rescate | Stop-Signal Task (Inhibición Motora Reactiva) | \`rescue_game_model.js\`<br>\`rescue_game_coordinator.js\`<br>\`rescue_canvas_engine.js\` | 12 tests deterministas |
| **Estación 4** | Parque Acuario Marino | Updating de Memoria y Gestión de Hábitats | \`aquarium_game_model.js\`<br>\`aquarium_game_coordinator.js\`<br>\`aquarium_canvas_engine.js\` | 15 tests deterministas |
`;
  writeFileSafe(path.resolve(pkgDir, '04_MAPA_GLOBAL_DE_ESTACIONES.md'), docMapa, 'utf8');

  // Documento 5: Protocolo de Desarrollo en la Nube
  const docProtocolo = `# ☁️ PROTOCOLO DE DESARROLLO EN LA NUBE Y DESPLIEGUE A DISPOSITIVO

Este documento define el ciclo de trabajo colaborativo entre el Usuario, la Inteligencia Artificial en la nube (ChatGPT / Claude / etc.) y Antigravity en la máquina local:

\`\`\`mermaid
flowchart TD
    A[Usuario sube Paquete a ChatGPT en la Nube] --> B[ChatGPT programa mejoras y entrega código]
    B --> C[Usuario copia código a Antigravity local]
    C --> D[Antigravity integra código y ejecuta tests unitarios]
    D --> E[Antigravity compila APK y sube al teléfono Android vía ADB]
    E --> F[Usuario prueba en mano y entrega feedback]
    F --> A
\`\`\`

---

### REGLAS DE ENTREGA DE CÓDIGO PARA LA IA EN LA NUBE:
1. **Identificación Inequívoca:** Indica siempre la ruta del archivo que estás modificando (ej. \`codigo/aquarium_game_coordinator.js\`).
2. **Entregas Completas o Bloques Claros:** Proporciona el archivo completo si es viable, o bloques de código grandes con marcadores claros de inicio y fin para evitar ambigüedades.
3. **No cambiar firmas ni romper eventos:** Mantén los métodos públicos (\`start\`, \`pause\`, \`resume\`, \`destroy\`) y las propiedades de configuración esperadas por los tests unitarios.
`;
  writeFileSafe(path.resolve(pkgDir, '05_FLUJO_DE_DESARROLLO_EN_LA_NUBE_Y_DESPLIEGUE.md'), docProtocolo, 'utf8');

  // Documento 6: Plantillas de Prompts Listas para ChatGPT
  const docPlantillas = `# 📋 PLANTILLAS DE PROMPTS LISTAS PARA COPIAR Y PEGAR EN CHATGPT

Usa estas plantillas prediseñadas al iniciar tus sesiones de trabajo en ChatGPT o Claude con cada paquete:

---

### 📝 PLANTILLA A: "PROGRAMAR Y PULIR UNA DINÁMICA DE JUEGO"
\`\`\`text
Hola ChatGPT. Estoy desarrollando "Neuroaventura", un videojuego clínico en HTML5/Canvas 2D para niños de 7 a 11 años con TDAH. 
Te adjunto el ZIP de la estación [ESTACIÓN_NUMERO].
Revisa el archivo '00_PROMPT_MAESTRO_ESTACION_[X].md' dentro del paquete para entender el paradigma clínico y las reglas técnicas.

Mi objetivo en esta sesión es:
[DESCRIBIR EL OBJETIVO: ej. Implementar las notificaciones visuales flotantes sobre cada hábitat marino en la Estación 4 y conectar la dinámica de atención táctil].

Recuerda:
- 100% Vanilla JavaScript (ES Modules) y Canvas 2D nativo.
- Cero librerías externas o CDNs.
- 60 FPS estables y diseño responsive para Android en horizontal (Landscape).
- Entrega el código completo de los archivos que modifiques.
\`\`\`

---

### 🎨 PLANTILLA B: "MEJORAR EL ARTE VISUAL Y GAME JUICE (CANVAS 2D)"
\`\`\`text
Hola ChatGPT. Te adjunto el código de la estación [ESTACIÓN_NUMERO] de Neuroaventura.
Actúa como un Director de Arte de Videojuegos y Technical Artist Canvas 2D.
Quiero embellecer visualmente el motor de renderizado de la estación (Game Juice):
- Mejorar la iluminación ambiental y partículas.
- Añadir micro-animaciones orgánicas a los personajes y animales.
- Pulir el feedback visual ante aciertos para que sea gratificante y cálido para niños con TDAH.

Recuerda usar únicamente la API Canvas 2D nativa del navegador. Entrégame el archivo de motor actualizado.
\`\`\`

---

### ⚖️ PLANTILLA C: "CALIBRAR DIFICULTAD CLÍNICA Y CONTROL DE ERRORES"
\`\`\`text
Hola ChatGPT. Necesito que audites y calibres la curva de dificultad de la estación [ESTACIÓN_NUMERO] de Neuroaventura.
Los jugadores son niños de 7 a 11 años con TDAH.
Revisa 'codigo/[MODELO_JS]' y calibra:
1. Las ventanas temporales de respuesta para evitar frustración.
2. La progresión de niveles para que el desafío sea gradual.
3. El manejo de errores para que sea siempre formativo y sin penalizaciones destructivas.
\`\`\`
`;
  writeFileSafe(path.resolve(pkgDir, '06_PLANTILLAS_DE_PROMPTS_LISTAS_PARA_CHATGPT.md'), docPlantillas, 'utf8');

  // Copias de referencia clave
  copyFileSafe(path.resolve(ROOT_DIR, 'app_estudiante/js/game_module.js'), path.resolve(pkgDir, 'referencias_clave/game_module.js'));
  copyFileSafe(path.resolve(ROOT_DIR, 'app_estudiante/js/telemetry_engine.js'), path.resolve(pkgDir, 'referencias_clave/telemetry_engine.js'));
  copyFileSafe(path.resolve(ROOT_DIR, 'app_estudiante/css/student_app.css'), path.resolve(pkgDir, 'referencias_clave/student_app.css'));
  copyFileSafe(path.resolve(ROOT_DIR, 'app_estudiante/manifest.json'), path.resolve(pkgDir, 'referencias_clave/manifest.json'));

  zipDirectory(pkgDir, zipPath);
}

// ==========================================
// EJECUCIÓN PRINCIPAL
// ==========================================
console.log('====================================================');
console.log('🚀 EMPAQUETADOR MAESTRO DE NEUROAVENTURA (5 PAQUETES)');
console.log('====================================================');

ensureDir(DIST_BASE);

buildPackageStation1();
buildPackageStation2();
buildPackageStation3();
buildPackageStation4();
buildPackageMasterContext();

console.log('\n====================================================');
console.log('🎉 [PROCESO COMPLETADO CON ÉXITO]');
console.log('Se generaron los 5 paquetes ZIP listos para subir a la nube:');
console.log('  1. PAQUETE_ESTACION_1.zip');
console.log('  2. PAQUETE_ESTACION_2.zip');
console.log('  3. PAQUETE_ESTACION_3.zip');
console.log('  4. PAQUETE_ESTACION_4.zip');
console.log('  5. PAQUETE_CONTEXTO_MAESTRO.zip');
console.log('====================================================\n');

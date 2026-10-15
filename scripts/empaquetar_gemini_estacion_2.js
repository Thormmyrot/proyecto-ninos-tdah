/**
 * Genera el paquete autocontenido para Gemini 4 Argon (Web Chat)
 * Crea la carpeta `paquete_gemini_estacion_2/` y el archivo `PAQUETE_GEMINI_ESTACION_2.zip`.
 */

import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

const OUT_DIR = path.resolve(ROOT_DIR, 'paquete_gemini_estacion_2');
const ZIP_PATH = path.resolve(ROOT_DIR, 'PAQUETE_GEMINI_ESTACION_2.zip');

function ensureDir(dir) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

console.log('📦 Preparando paquete de Estación 2 para Gemini 4 Argon...');

// Limpiar carpeta anterior si existe
if (fs.existsSync(OUT_DIR)) {
  fs.rmSync(OUT_DIR, { recursive: true, force: true });
}
if (fs.existsSync(ZIP_PATH)) {
  fs.rmSync(ZIP_PATH, { force: true });
}

ensureDir(path.resolve(OUT_DIR, 'codigo'));
ensureDir(path.resolve(OUT_DIR, 'pruebas'));
ensureDir(path.resolve(OUT_DIR, 'referencias_motor'));

// 1. Archivos de código activos de la Estación 2
fs.copyFileSync(
  path.resolve(ROOT_DIR, 'estaciones/estacion_2_selva/js/animals_game_coordinator.js'),
  path.resolve(OUT_DIR, 'codigo/animals_game_coordinator.js')
);
fs.copyFileSync(
  path.resolve(ROOT_DIR, 'estaciones/estacion_2_selva/js/animals_game_model.js'),
  path.resolve(OUT_DIR, 'codigo/animals_game_model.js')
);
fs.copyFileSync(
  path.resolve(ROOT_DIR, 'estaciones/estacion_2_selva/js/jungle_canvas_engine.js'),
  path.resolve(OUT_DIR, 'codigo/jungle_canvas_engine.js')
);

// 2. Pruebas deterministas de la Estación 2
fs.copyFileSync(
  path.resolve(ROOT_DIR, 'estaciones/estacion_2_selva/tests/animals_model_deterministic.test.js'),
  path.resolve(OUT_DIR, 'pruebas/animals_model_deterministic.test.js')
);
fs.copyFileSync(
  path.resolve(ROOT_DIR, 'estaciones/estacion_2_selva/tests/animals_e2e_flow.test.js'),
  path.resolve(OUT_DIR, 'pruebas/animals_e2e_flow.test.js')
);

// 3. Referencias del motor compartido (Solo lectura / consulta para Gemini)
fs.copyFileSync(
  path.resolve(ROOT_DIR, 'estaciones/shared/js/game_module.js'),
  path.resolve(OUT_DIR, 'referencias_motor/game_module.js')
);
fs.copyFileSync(
  path.resolve(ROOT_DIR, 'estaciones/shared/js/telemetry_engine.js'),
  path.resolve(OUT_DIR, 'referencias_motor/telemetry_engine.js')
);
fs.copyFileSync(
  path.resolve(ROOT_DIR, 'estaciones/shared/js/audio_engine.js'),
  path.resolve(OUT_DIR, 'referencias_motor/audio_engine.js')
);
fs.copyFileSync(
  path.resolve(ROOT_DIR, 'estaciones/shared/js/session_state.js'),
  path.resolve(OUT_DIR, 'referencias_motor/session_state.js')
);

// 4. Visor standalone
fs.copyFileSync(
  path.resolve(ROOT_DIR, 'estaciones/estacion_2_selva/index.html'),
  path.resolve(OUT_DIR, 'index.html')
);

// 5. Prompt Maestro para Gemini 4 Argon
const promptContent = `# 🦜 PROMPT MAESTRO PARA GEMINI 4 ARGON

**Rol:** Eres un Ingeniero de Software Principal y Diseñador de Videojuegos Neuroeducativos especializado en intervenciones para niños con TDAH (Trastorno por Déficit de Atención e Hiperactividad).

**Proyecto:** "Neuroaventura: Guardianes de la Isla de la Plata" (App móvil PWA / Android con Capacitor).
**Tu Tarea:** Enfocarte exclusivamente en el desarrollo, optimización, diseño de juego y resolución de problemas de la:
👉 **ESTACIÓN 2: SELVA DE LOS ANIMALES (Bosque Seco Tropical)**.

---

## 🎯 OBJETIVO CLÍNICO Y NEUROCOGNITIVO
- **Constructo a entrenar:** Memoria de Trabajo Auditiva Secuencial (Auditory Sequential Span).
- **Población:** Niños y niñas de 7 a 12 años con diagnóstico de TDAH.
- **Requisitos de diseño para TDAH:**
  1. **Estimulación limpia:** La fase de escucha no debe saturar visualmente al niño para evitar que memorice por posición visual en lugar de procesar los sonidos (por eso las tarjetas se mantienen ocultas o sutiles durante el canto).
  2. **Feedback Formativo No Punitivo:** Si el niño falla en el orden, NO se le penaliza severamente ni se usan sonidos estridentes. Se le da un feedback amable indicando qué aciertos tuvo y qué corregir.
  3. **Scaffolding y Recuperación:** Se ofrece un botón de re-escucha (con límite lúdico) para evitar frustración o abandono.
  4. **Progresión de Niveles:**
     - Nivel 1: Span 2 (2 animales secuenciales), 3 opciones en bandeja.
     - Nivel 2: Span 3 (3 animales secuenciales), 5 opciones en bandeja.
     - Nivel 3: Span 4 (4 animales secuenciales), con distractor ambiental acústico suave (viento/follaje).

---

## 📁 ESTRUCTURA DEL PAQUETE QUE RECIBES
- \`codigo/animals_game_model.js\`: Modelo clínico puro (lógica de rondas, spans, outcomes: HIT, INTRUSION, INVERSION, REPETITION, OMISSION).
- \`codigo/animals_game_coordinator.js\`: Coordinador UI/DOM (feedback amable, botones táctiles, bandeja de casillas, integración de audio).
- \`codigo/jungle_canvas_engine.js\`: Motor visual Canvas 2.5D de la selva (explorador, sendero, perspectiva, fauna animada).
- \`pruebas/\`: Suites de pruebas deterministas en Node.js (\`animals_model_deterministic.test.js\` y \`animals_e2e_flow.test.js\`).
- \`referencias_motor/\`: Interfaces del motor compartido (\`game_module.js\`, \`audio_engine.js\`, \`telemetry_engine.js\`, \`session_state.js\`).
- \`index.html\`: Visor interactivo standalone.

---

## ⚡ REGLAS TÉCNICAS ESTRICTAS
1. **Pila Tecnológica:** HTML5, CSS3, Vanilla JavaScript (ES Modules nativos), Canvas 2D.
2. **Cero Dependencias Externas:** PROHIBIDO usar npm packages externos, librerías o CDNs. La app corre 100% offline en dispositivos Android.
3. **Rendimiento:** Canvas a 60 FPS estables.
4. **Determinismo:** El modelo extiende \`GameModule\` usando \`this.clock\`, \`this.random()\` y \`this.scheduler\` para pruebas reproducibles sin timers reales asíncronos.

---

## 📤 CÓMO DEBES ENTREGAR TU RESPUESTA AL USUARIO
Cuando propongas o implementes mejoras:
1. Explica brevemente el porqué de tus decisiones de diseño clínico y técnico.
2. Entrega el código COMPLETO o los bloques exactos de los archivos modificados (\`animals_game_coordinator.js\`, \`animals_game_model.js\`, \`jungle_canvas_engine.js\`).
3. Especifica con claridad el nombre del archivo para que el usuario pueda guardarlo/reemplazarlo en su carpeta de proyecto.
`;

fs.writeFileSync(path.resolve(OUT_DIR, '00_PROMPT_MAESTRO_GEMINI.md'), promptContent, 'utf8');

// 6. Crear ZIP usando PowerShell Compress-Archive en Windows
try {
  execSync(`powershell -NoProfile -Command "Compress-Archive -Path '${OUT_DIR}\\*' -DestinationPath '${ZIP_PATH}' -Force"`);
  console.log(`✅ Archivo ZIP generado con éxito en: ${ZIP_PATH}`);
} catch (err) {
  console.warn('⚠️ No se pudo crear el ZIP automático, pero la carpeta está lista:', err.message);
}

console.log(`✅ Carpeta lista en: ${OUT_DIR}`);
console.log('🎉 [PAQUETE LISTO] Puedes subir el ZIP o la carpeta a Gemini en el navegador.');

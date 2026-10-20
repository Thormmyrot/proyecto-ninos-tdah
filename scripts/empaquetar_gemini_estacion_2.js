/**
 * Genera el paquete autocontenido de desarrollo artístico de la Estación 2
 * para Gemini 4 Argon (Web Chat).
 *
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

console.log('🎨 Empaquetando Estación 2 para Gemini 4 Argon (Especialización Artística)...');

// Limpiar carpeta anterior si existe
if (fs.existsSync(OUT_DIR)) {
  fs.rmSync(OUT_DIR, { recursive: true, force: true });
}
if (fs.existsSync(ZIP_PATH)) {
  fs.rmSync(ZIP_PATH, { force: true });
}

ensureDir(path.resolve(OUT_DIR, 'codigo'));
ensureDir(path.resolve(OUT_DIR, 'estilos'));
ensureDir(path.resolve(OUT_DIR, 'pruebas'));
ensureDir(path.resolve(OUT_DIR, 'referencias_motor'));
ensureDir(path.resolve(OUT_DIR, 'assets_referencia'));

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

// 2. Hoja de estilos del proyecto (con las adaptaciones responsive de Android)
fs.copyFileSync(
  path.resolve(ROOT_DIR, 'app_estudiante/css/student_app.css'),
  path.resolve(OUT_DIR, 'estilos/student_app.css')
);

// 3. Pruebas deterministas de la Estación 2
fs.copyFileSync(
  path.resolve(ROOT_DIR, 'estaciones/estacion_2_selva/tests/animals_model_deterministic.test.js'),
  path.resolve(OUT_DIR, 'pruebas/animals_model_deterministic.test.js')
);
fs.copyFileSync(
  path.resolve(ROOT_DIR, 'estaciones/estacion_2_selva/tests/animals_e2e_flow.test.js'),
  path.resolve(OUT_DIR, 'pruebas/animals_e2e_flow.test.js')
);

// 4. Referencias del motor compartido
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

// 5. Visor standalone
fs.copyFileSync(
  path.resolve(ROOT_DIR, 'estaciones/estacion_2_selva/index.html'),
  path.resolve(OUT_DIR, 'index.html')
);

// 6. Activos vectoriales de referencia artística
const assetsToCopy = [
  'cabin_interior_explorer.svg',
  'real_toucan_photo.svg',
  'real_howler_photo.svg',
  'real_macaw_photo.svg',
  'real_dart_frog_photo.svg',
  'real_jaguar_photo.svg'
];

for (const asset of assetsToCopy) {
  const assetSrc = path.resolve(ROOT_DIR, 'app_estudiante/assets', asset);
  if (fs.existsSync(assetSrc)) {
    fs.copyFileSync(assetSrc, path.resolve(OUT_DIR, 'assets_referencia', asset));
  }
}

// 7. Redactar el Prompt Maestro Especializado en Dirección Artística para Gemini 4 Argon
const promptArtistico = `# 🦜 PROMPT MAESTRO PARA GEMINI 4 ARGON: DIRECCIÓN ARTÍSTICA Y GAME JUICE (ESTACIÓN 2)

**Rol:** Eres un Director de Arte de Videojuegos y Technical Artist Senior especializado en renderizado Canvas 2D/2.5D, estética de videojuegos premium para niños y diseño adaptado a niños con TDAH.
**Proyecto:** "Neuroaventura: Guardianes de la Isla de la Plata" (App móvil PWA / Android con Capacitor).
**Objetivo de esta Misión:** Enfocarte con total maestría en el **DESARROLLO ARTÍSTICO Y VISUAL** de la:
👉 **ESTACIÓN 2: SELVA DE LOS ANIMALES (Bosque Seco Tropical y Cuaderno de Campo)**.

---

## 🎨 DIRECCIÓN DE ARTE Y REFERENCIAS VISUALES
Queremos que el juego transmita una estética cálida, acogedora, vibrante y visualmente exquisita, inspirada en títulos como:
- **Alba: A Wildlife Adventure:** Colores vivos, atmósfera mediterránea/tropical mediterránea, flora rica, sensación de expedición científica infantil y amor por los animales.
- **A Short Hike:** Movimiento ágil y orgánico, viento sutil meciendo árboles, senderos acogedores, partículas flotantes y un encanto visual que invita a explorar sin ansiedad.
- **Ori / Rayman Legends:** Iluminación ambiental cálida (rayos de sol volumétricos, motas de polen y luciérnagas, claroscuros suaves que dan profundidad escénica).

---

## 🎯 FOCOS PRIORITARIOS DE DESARROLLO ARTÍSTICO

### 1. ILUMINACIÓN Y ATMÓSFERA DEL BOSQUE EN EL CANVAS 2.5D (\`codigo/jungle_canvas_engine.js\`)
- **Rayos de Sol Volumétricos ("God Rays"):** Suavizar y embellecer los haces de luz que caen entre las copas de los árboles, con gradientes suaves y polvo dorado flotante.
- **Vegetación con Profundidad y Textura:**
  - Ceibos monumentales con raíces tabulares y cortezas con gradientes y sombras.
  - Palmeras y helechos con capas de follaje que tienen volumen y balanceo armónico impulsado por el viento procedural (\`windField\`).
  - Flores tropicales exóticas (orquídeas epífitas, bromelias rojas y flores de liana) dispersas a los costados del sendero.
- **Suelo, Charcos y Sendero:**
  - Sendero de tierra arcillosa con bordes irregulares naturales, hojas secas caídas y guijarros estilizados.
  - Charcos con agua translúcida, reflejos celestes y ondas suaves que reaccionan cuando el avatar los pisa dejando huellas húmedas.
- **Partículas Ambientales:**
  - Hojas cayendo con rotación y deriva natural según el viento.
  - Luciérnagas / esporas bioluminiscentes en zonas sombreadas.

### 2. FAUNA SELVÁTICA Y BALIZAS BIOACÚSTICAS (DISEÑO Y ANIMACIÓN)
La fauna nativa ecuatoriana debe verse carismática, anatómicamente reconocible y viva:
- 🦜 **Tucán Toco:** Pico grande anaranjado con punta oscura brillante, babero blanco níveo, ojos vivaces; micro-animación de balanceo de cabeza y parpadeo.
- 🐒 **Mono Aullador Rojo:** Pelaje rojizo cobrizo con degradados cálidos, cola prensil, expresión curiosa; animación de inflado de garganta al aullar.
- 🦜 **Guacamayo Rojo:** Plumas rojas, azules y amarillas intensas, alas con silueta elegante y plumaje que ondea suavemente.
- 🐸 **Rana Calzonuda:** Ojos rojos saltones hipnóticos con pupilas verticales, cuerpo verde brillante con costados azules y ventosas esféricas anaranjadas sobre una hoja de platanillo brillante con gotas de agua.
- 🐆 **Jaguar del Dosel:** Rosetas estilizadas, pelaje dorado con sombra inferior, mirada noble y orejas atentas.
- 🐬 **Delfín Rosado:** Color rosado pastel perlado con reflejos de agua en la laguna tropical.
- **Visualización de los Cantos (Sound Beacons):**
  - Cuando un animal emite su sonido, los anillos de sonido deben ser **artísticos y mágicos**: ondas concéntricas doradas/esmeraldas con partículas de notas musicales o notas sonoras bioacústicas que vibran en el aire, guiando al niño de forma visual sin saturar la pantalla.

### 3. EL AVATAR DEL NIÑO/A EXPLORADOR(A) (MICRO-ANIMACIONES Y EXPRESIÓN)
- Sombrero de guardaparque con textura y cinta, chaleco con bolsillos, mochila de explorador con pequeña antena de radio y cantimplora.
- Animación de caminata fluida con física elástica (Squash & Stretch en el aterrizaje de cada paso, inclinación hacia adelante según velocidad).
- Pequeñas expresiones: parpadeo natural, sonrisa infantil, gesto de sorpresa y alegría al descubrir un nuevo animal.
- Cuando escucha un canto en la fase de retención: postura atenta (mano en el sombrero o inclinando la cabeza con atención auditiva).

### 4. UI Y CUADERNO DE CAMPO (ARTE DE INTERFAZ Y RESPONSIVIDAD)
- **Ventana de Recuerdo y Orden Secuencial (\`#animalsRecallStage\`):**
  - **REGLA CRÍTICA:** Se debe RESPETAR ESTRICTAMENTE la estructura compacta y centrada recién ajustada para teléfonos Android en horizontal (altura máxima de 336dp, ancho fluido).
  - Añadir riqueza visual a los bordes de la tarjeta (ribetes orgánicos de madera o lianas doradas sutiles, fondo verde esmeralda profundo con viñeta suave).
  - Las casillas de secuencia (1º, 2º, 3º) y las tarjetas de fauna deben sentirse táctiles, como sellos de un cuaderno botánico o tarjetas de madera noble con relieves suaves.
  - Micro-interacción al seleccionar: "spring pop" suave con chispitas estelares amables.
  - Botón "Sellar Registro / Confirmar Orden": estilo expedición con gradiente esmeralda brillante y flecha animada.

---

## ⚡ RESTRICCIONES TÉCNICAS INNEGOCIABLES
1. **100% Canvas 2D nativo + Vanilla JavaScript (ES Modules) + CSS3.**
2. **CERO Librerías o Dependencias Externas:** No uses Three.js, Phaser, Pixi, ni paquetes npm externos. Todo debe renderizarse con la API Canvas 2D nativa del navegador.
3. **Rendimiento Impecable:** 60 FPS estables en teléfonos móviles Android. No crees objetos masivos en el bucle \`update()\` / \`render()\`. Reutiliza vectores y estados.
4. **Respeto a la Telemetría y Pruebas Unitarias:** Mantén la compatibilidad con \`animals_game_model.js\` y las suites de pruebas deterministas en \`pruebas/\`. No rompas selectores ID ni métodos clínicos.

---

## 📤 CÓMO ENTREGAR TUS MEJORAS
1. Explica tu visión artística y las mejoras estéticas implementadas.
2. Entrega el código COMPLETO o los bloques específicos bien identificados de los archivos que mejores:
   - \`codigo/jungle_canvas_engine.js\` (mejoras de renderizado, flora, fauna, iluminación, avatar y partículas)
   - \`codigo/animals_game_coordinator.js\` (mejoras de micro-interacciones, efectos visuales de UI y cuaderno)
   - \`estilos/student_app.css\` (si añades o mejoras efectos de CSS para la UI o el modal)
3. Indica claramente al usuario en qué archivo colocar cada bloque o si debe reemplazar los archivos en la carpeta \`reemplazar_estacion_2/\` para que el script automatizado los despliegue directamente a su teléfono.
`;

fs.writeFileSync(path.resolve(OUT_DIR, '00_PROMPT_MAESTRO_GEMINI_ARTISTICO.md'), promptArtistico, 'utf8');

// 8. Crear archivo ZIP
try {
  execSync(`powershell -NoProfile -Command "Compress-Archive -Path '${OUT_DIR}\\*' -DestinationPath '${ZIP_PATH}' -Force"`);
  console.log(`✅ Archivo ZIP generado con éxito en: ${ZIP_PATH}`);
} catch (err) {
  console.warn('⚠️ No se pudo crear el ZIP automático, pero la carpeta está lista:', err.message);
}

console.log(`✅ Carpeta lista en: ${OUT_DIR}`);
console.log('🎉 [PAQUETE ARTÍSTICO LISTO] Puedes enviar el ZIP o la carpeta a Gemini 4 Argon en la web.');

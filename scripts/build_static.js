/**
 * Neuroaventura: Static Build Pipeline (Node Built-in)
 * Valida integridad de assets, ausencia estricta de dependencias CDN runtime externas
 * y genera una distribución autocontenida y reproducible en dist/.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ROOT_DIR = path.resolve(__dirname, '..');
const SOURCE_DIR = path.resolve(ROOT_DIR, 'app_estudiante');
const DIST_DIR = path.resolve(ROOT_DIR, 'dist');

console.log('📦 [BUILD] Iniciando compilación estática de Neuroaventura...');
console.log(`📁 Origen: ${SOURCE_DIR}`);
console.log(`📁 Destino: ${DIST_DIR}`);

// 1. Validar existencia del código fuente
if (!fs.existsSync(SOURCE_DIR)) {
  console.error('❌ Error fatal: no existe la carpeta app_estudiante/');
  process.exit(1);
}

// 2. Archivos esenciales obligatorios
const ESSENTIAL_FILES = [
  'index.html',
  'manifest.json',
  'sw.js',
  'css/student_app.css',
  'js/app.js',
  'js/navigation.js',
  'js/whale_game_coordinator.js',
  'js/animals_game_model.js',
  'js/animals_calibration_controller.js',
  'js/animals_game_coordinator.js',
  'js/rescue_game_model.js',
  'js/rescue_game_coordinator.js',
  'js/aquarium_game_model.js',
  'js/aquarium_game_coordinator.js',
  'js/field_journal.js',
  'js/calibration_controller.js',
  'js/audio_engine.js',
  'js/session_state.js',
  'js/storage_repository.js',
  'js/telemetry_engine.js',
  'js/game_module.js',
  'js/platform_adapter.js',
  'js/teacher_sync_client.js',
  'js/whale_canvas_engine.js',
  'assets/icon-192.svg',
  'assets/icon-512.svg',
  'assets/whale-humpback-sprite-v2.png',
  'assets/whale-humpback-fluke-v2.png',
  'assets/whale-humpback-pectoral-v2.png'
];

for (const relPath of ESSENTIAL_FILES) {
  const fullPath = path.join(SOURCE_DIR, relPath);
  if (!fs.existsSync(fullPath)) {
    console.error(`❌ Error fatal: falta el archivo esencial ${relPath}`);
    process.exit(1);
  }
}
console.log(`✅ Verificados ${ESSENTIAL_FILES.length} archivos esenciales.`);

// 3. Auditoría de dependencias externas (Cero CDNs runtime)
const filesToAudit = [
  path.join(SOURCE_DIR, 'index.html'),
  path.join(SOURCE_DIR, 'css', 'student_app.css'),
  path.join(SOURCE_DIR, 'sw.js')
];

for (const fpath of filesToAudit) {
  const content = fs.readFileSync(fpath, 'utf8');
  // Buscar URLs http/https que no sean namespace XML de svg
  const urlMatches = content.match(/https?:\/\/[^\s"'`<>]+/g) || [];
  const illegalUrls = urlMatches.filter(url => !url.includes('www.w3.org/2000/svg'));

  if (illegalUrls.length > 0) {
    console.error(`❌ Error: Se detectaron URLs runtime externas prohibidas en ${path.relative(ROOT_DIR, fpath)}:`);
    illegalUrls.forEach(u => console.error(`   - ${u}`));
    process.exit(1);
  }
}
console.log('✅ Verificación offline: Cero dependencias externas / CDNs.');

// 4. Limpiar y recrear dist/ de forma segura
if (fs.existsSync(DIST_DIR)) {
  fs.rmSync(DIST_DIR, { recursive: true, force: true });
}
fs.mkdirSync(DIST_DIR, { recursive: true });

// 5. Copiar recursivamente
function copyRecursive(src, dest) {
  const stat = fs.statSync(src);
  if (stat.isDirectory()) {
    fs.mkdirSync(dest, { recursive: true });
    for (const item of fs.readdirSync(src)) {
      copyRecursive(path.join(src, item), path.join(dest, item));
    }
  } else {
    fs.copyFileSync(src, dest);
  }
}

copyRecursive(SOURCE_DIR, DIST_DIR);

// 6. Verificar integridad del resultado en dist/
let totalFiles = 0;
let totalBytes = 0;
function countStats(dir) {
  for (const item of fs.readdirSync(dir)) {
    const full = path.join(dir, item);
    const stat = fs.statSync(full);
    if (stat.isDirectory()) {
      countStats(full);
    } else {
      totalFiles++;
      totalBytes += stat.size;
    }
  }
}
countStats(DIST_DIR);

console.log(`\n🎉 [BUILD EXITOSO] Compilación estática finalizada:`);
console.log(`   - Archivos procesados: ${totalFiles}`);
console.log(`   - Tamaño total: ${(totalBytes / 1024 / 1024).toFixed(2)} MB`);
console.log(`   - Directorio de salida listo para PWA/Capacitor: dist/`);

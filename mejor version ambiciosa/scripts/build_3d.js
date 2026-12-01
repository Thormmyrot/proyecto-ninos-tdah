/**
 * Neuroaventura 3D: Script de Compilación Estática y APK Independiente
 * Opera exclusivamente dentro de `mejor version ambiciosa/`.
 */

import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const MVA_DIR = path.resolve(__dirname, '..');
const SOURCE_DIR = path.join(MVA_DIR, 'app_estudiante_3d');
const DIST_DIR = path.join(MVA_DIR, 'dist_3d');
const ANDROID_DIR = path.join(MVA_DIR, 'android_3d');
const ANDROID_PUBLIC_DIR = path.join(ANDROID_DIR, 'app', 'src', 'main', 'assets', 'public');
const OUT_APKS_DIR = path.join(MVA_DIR, 'dist_apks');
const TARGET_APK = path.join(OUT_APKS_DIR, 'Neuroaventura-Estudiante-3D.apk');

const webOnly = process.argv.includes('--web-only');

console.log('📦 [BUILD 3D] Iniciando compilación de Neuroaventura 3D...');
console.log(`📁 Origen: ${SOURCE_DIR}`);
console.log(`📁 Destino web: ${DIST_DIR}`);

const ESSENTIAL_FILES = [
  'index.html',
  'manifest.json',
  'sw.js',
  'css/student_app.css',
  'css/aquarium_station4.css',
  'js/app.js',
  'js/navigation.js',
  'js/whale_game_coordinator.js',
  'js/whale_canvas_engine.js',
  'js/animals_game_coordinator.js',
  'js/jungle_canvas_engine.js',
  'js/rescue_game_coordinator.js',
  'js/rescue_canvas_engine.js',
  'js/aquarium_game_coordinator.js',
  'js/aquarium_canvas_engine.js',
  'js/telemetry_engine.js',
  'js/storage_repository.js',
  'js/session_state.js',
  'js/calibration_controller.js',
  'js/metrics_dashboard.js',
  'js/three_sculptor.js',
  'js/whale_3d_renderer.js',
  'js/jungle_3d_renderer.js',
  'js/rescue_3d_renderer.js',
  'js/aquarium_3d_renderer.js',
  'js/island_map_3d_renderer.js',
  'js/vendor/three.module.js',
  'js/vendor/three.core.js',
  'assets/desk_racer/audio/kart_idle_loop.wav',
  'assets/desk_racer/audio/kart_cruise_mid_loop.wav',
  'assets/desk_racer/audio/kart_tire_drift_loop.wav'
];

for (const rel of ESSENTIAL_FILES) {
  const full = path.join(SOURCE_DIR, rel);
  if (!fs.existsSync(full)) {
    console.error(`❌ Falta archivo esencial: ${rel}`);
    process.exit(1);
  }
}
console.log(`✅ Verificados ${ESSENTIAL_FILES.length} archivos esenciales.`);

// Auditoría offline (cero CDNs externas)
const auditFiles = [
  path.join(SOURCE_DIR, 'index.html'),
  path.join(SOURCE_DIR, 'css', 'student_app.css'),
  path.join(SOURCE_DIR, 'sw.js'),
  path.join(SOURCE_DIR, 'js', 'three_sculptor.js'),
  path.join(SOURCE_DIR, 'js', 'whale_3d_renderer.js'),
  path.join(SOURCE_DIR, 'js', 'jungle_3d_renderer.js'),
  path.join(SOURCE_DIR, 'js', 'rescue_3d_renderer.js'),
  path.join(SOURCE_DIR, 'js', 'aquarium_3d_renderer.js'),
  path.join(SOURCE_DIR, 'js', 'island_map_3d_renderer.js')
];

for (const fpath of auditFiles) {
  const content = fs.readFileSync(fpath, 'utf8');
  const urls = content.match(/https?:\/\/[^\s"'`<>]+/g) || [];
  const illegal = urls.filter(u => !u.includes('www.w3.org/2000/svg'));
  if (illegal.length > 0) {
    console.error(`❌ URLs externas detectadas en ${path.relative(MVA_DIR, fpath)}:`, illegal);
    process.exit(1);
  }
}
console.log('✅ Auditoría offline superada: cero dependencias CDN externas.');

function copyDirClean(src, dest) {
  if (fs.existsSync(dest)) {
    fs.rmSync(dest, { recursive: true, force: true });
  }
  fs.mkdirSync(dest, { recursive: true });
  for (const item of fs.readdirSync(src)) {
    const s = path.join(src, item);
    const d = path.join(dest, item);
    if (fs.statSync(s).isDirectory()) copyDirClean(s, d);
    else fs.copyFileSync(s, d);
  }
}

copyDirClean(SOURCE_DIR, DIST_DIR);

let totalFiles = 0;
let totalBytes = 0;
(function countStats(dir) {
  for (const item of fs.readdirSync(dir)) {
    const full = path.join(dir, item);
    const st = fs.statSync(full);
    if (st.isDirectory()) countStats(full);
    else {
      totalFiles++;
      totalBytes += st.size;
    }
  }
})(DIST_DIR);

console.log(`✅ dist_3d/ generado (${totalFiles} archivos, ${(totalBytes / 1024 / 1024).toFixed(2)} MB).`);

if (!webOnly) {
  console.log('\n🔄 Sincronizando dist_3d/ hacia android_3d/app/src/main/assets/public/...');
  copyDirClean(DIST_DIR, ANDROID_PUBLIC_DIR);

  console.log('🔨 Compilando APK Debug en android_3d/...');
  const gradlew = process.platform === 'win32' ? '.\\gradlew.bat' : './gradlew';
  execSync(`${gradlew} assembleDebug`, { cwd: ANDROID_DIR, stdio: 'inherit' });

  const rawApk = path.join(ANDROID_DIR, 'app', 'build', 'outputs', 'apk', 'debug', 'app-debug.apk');
  if (!fs.existsSync(rawApk)) {
    console.error(`❌ No se encontró el APK generado en: ${rawApk}`);
    process.exit(1);
  }

  fs.mkdirSync(OUT_APKS_DIR, { recursive: true });
  fs.copyFileSync(rawApk, TARGET_APK);
  const apkMb = (fs.statSync(TARGET_APK).size / 1024 / 1024).toFixed(2);
  console.log(`\n🎉 [APK 3D LISTO] ${TARGET_APK} (${apkMb} MB)`);
}

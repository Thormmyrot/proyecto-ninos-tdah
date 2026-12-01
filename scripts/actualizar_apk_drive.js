/**
 * Neuroaventura: Script para Compilar y Actualizar ambas APKs en Google Drive
 *
 * Genera copias con nombres claros:
 *  - dist_apks/Neuroaventura-Estudiante.apk
 *  - dist_apks/Neuroaventura-Docente.apk
 * y las actualiza/sube en tu carpeta de Google Drive.
 */

import { execSync } from 'node:child_process';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

const FOLDER_ID = '1WC6HJb7r2acVUDuCgz3_CqR3TJKEWlov';
const STUDENT_FILE_ID = '1OeiDKVo5Uwc82ephx8cyfwXRJnFgHEVX';
const TEACHER_FILE_ID = '1pc79m4DalZD6K_8DWZNpOvaaVP5iZyQj';

const OUT_DIR = path.resolve(ROOT_DIR, 'dist_apks');
fs.mkdirSync(OUT_DIR, { recursive: true });

const npxCmd = process.platform === 'win32' ? 'npx.cmd' : 'npx';
const gradlewCmd = process.platform === 'win32' ? '.\\gradlew.bat' : './gradlew';

function deployApk({ label, rawApkPath, targetFileName, fileId }) {
  if (!fs.existsSync(rawApkPath)) {
    console.error(`❌ No se encontró el APK de ${label} en: ${rawApkPath}`);
    process.exit(1);
  }
  const namedPath = path.join(OUT_DIR, targetFileName);
  fs.copyFileSync(rawApkPath, namedPath);

  console.log(`\n☁️ Actualizando ${targetFileName} en Google Drive...`);
  try {
    execSync(`gdrive mutate update "${fileId}" "${namedPath}"`, { stdio: 'inherit' });
    execSync(`gdrive mutate rename "${fileId}" "${targetFileName}"`, { stdio: 'inherit' });
  } catch {
    console.log(`ℹ️ Reintentando subida directa de ${targetFileName}...`);
    execSync(`gdrive mutate upload "${namedPath}" --parent "${FOLDER_ID}"`, { stdio: 'inherit' });
  }
}

console.log('=====================================================================');
console.log('🚀 COMPILANDO Y ACTUALIZANDO APKs (ESTUDIANTE + DOCENTE) EN DRIVE');
console.log('=====================================================================\n');

// 1. App Estudiante
console.log('📦 [1/4] Compilando App Estudiante...');
execSync('node scripts/build_static.js', { cwd: ROOT_DIR, stdio: 'inherit' });
execSync(`${npxCmd} cap sync android`, { cwd: ROOT_DIR, stdio: 'inherit' });
execSync(`${gradlewCmd} assembleDebug`, { cwd: path.resolve(ROOT_DIR, 'android'), stdio: 'inherit' });

// 2. App Docente
console.log('\n📦 [2/4] Compilando App Docente...');
execSync('node scripts/build_docente.js', { cwd: ROOT_DIR, stdio: 'inherit' });
execSync('node scripts/sync_android_docente.js', { cwd: ROOT_DIR, stdio: 'inherit' });
execSync(`${gradlewCmd} assembleDebug`, { cwd: path.resolve(ROOT_DIR, 'android_docente'), stdio: 'inherit' });

// 3. Despliegue a Drive con nombres claros
deployApk({
  label: 'Estudiante',
  rawApkPath: path.resolve(ROOT_DIR, 'android/app/build/outputs/apk/debug/app-debug.apk'),
  targetFileName: 'Neuroaventura-Estudiante.apk',
  fileId: STUDENT_FILE_ID
});

deployApk({
  label: 'Docente',
  rawApkPath: path.resolve(ROOT_DIR, 'android_docente/app/build/outputs/apk/debug/app-debug.apk'),
  targetFileName: 'Neuroaventura-Docente.apk',
  fileId: TEACHER_FILE_ID
});

console.log('\n📲 Carpeta de Google Drive actualizada:');
console.log(`   https://drive.google.com/drive/folders/${FOLDER_ID}`);
console.log('=====================================================================\n');

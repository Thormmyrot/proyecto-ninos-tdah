/**
 * Neuroaventura: Script de Despliegue Automático para Estación 2
 *
 * Flujo:
 * 1. Si hay archivos en la carpeta `reemplazar_estacion_2/`, los copia a `estaciones/estacion_2_selva/js/`.
 * 2. Importa los cambios al núcleo de producción (`app_estudiante/`).
 * 3. Ejecuta la batería de pruebas unitarias (`node tests/run_all.js`).
 * 4. Compila la app web estática a `dist/` (`node scripts/build_static.js`).
 * 5. Sincroniza con Capacitor Android (`npx cap sync android`).
 * 6. Compila el APK de Android Debug (`gradlew assembleDebug`).
 * 7. Instala el APK en el teléfono físico conectado por USB (`adb install -r`).
 * 8. Lanza la aplicación en el dispositivo Android (`adb shell am start`).
 */

import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

const DROP_DIR = path.resolve(ROOT_DIR, 'reemplazar_estacion_2');
const ST_DIR = path.resolve(ROOT_DIR, 'estaciones/estacion_2_selva/js');
const TESTS_DIR = path.resolve(ROOT_DIR, 'estaciones/estacion_2_selva/tests');

console.log('=====================================================================');
console.log('🚀 APLICAR CAMBIOS DE GEMINI Y DESPLEGAR AL TELÉFONO');
console.log('=====================================================================\n');

// 1. Revisar carpeta de buzón de reemplazo si el usuario colocó archivos allí
if (fs.existsSync(DROP_DIR)) {
  const dropFiles = fs.readdirSync(DROP_DIR);
  if (dropFiles.length > 0) {
    console.log(`📥 Detectados ${dropFiles.length} archivo(s) en 'reemplazar_estacion_2/':`);
    for (const f of dropFiles) {
      const src = path.resolve(DROP_DIR, f);
      if (fs.statSync(src).isFile() && f.endsWith('.js')) {
        if (f.endsWith('.test.js')) {
          fs.copyFileSync(src, path.resolve(TESTS_DIR, f));
          console.log(`  ✅ ${f} -> estaciones/estacion_2_selva/tests/`);
        } else {
          fs.copyFileSync(src, path.resolve(ST_DIR, f));
          console.log(`  ✅ ${f} -> estaciones/estacion_2_selva/js/`);
        }
      }
    }
  }
}

// 2. Sincronizar desde el núcleo productivo hacia estaciones/
console.log('\n🔄 [PASO 1/5] Sincronizando estaciones con el núcleo productivo...');
try {
  execSync('node scripts/sync_estaciones.js export', { cwd: ROOT_DIR, stdio: 'inherit' });
} catch (err) {
  console.error('❌ Error al sincronizar archivos:', err.message);
  process.exit(1);
}

// 3. Ejecutar pruebas unitarias
console.log('\n🧪 [PASO 2/5] Validando pruebas unitarias...');
try {
  execSync('node tests/run_all.js', { cwd: ROOT_DIR, stdio: 'inherit' });
  console.log('✨ [TESTS OK] Todas las pruebas pasaron satisfactoriamente.');
} catch (err) {
  console.error('\n⚠️ [ALERTA DE TEST] Una o más pruebas fallaron con los cambios de Gemini.');
  console.error('Pídele a Gemini que revise el error y vuelva a corregir.');
  process.exit(1);
}

// 4. Compilación estática
console.log('\n📦 [PASO 3/5] Generando compilación estática (dist/)...');
try {
  execSync('node scripts/build_static.js', { cwd: ROOT_DIR, stdio: 'inherit' });
} catch (err) {
  console.error('❌ Error en compilación estática:', err.message);
  process.exit(1);
}

// 5. Sincronización Capacitor Android
console.log('\n📱 [PASO 4/5] Sincronizando con Capacitor Android...');
try {
  const npxCmd = process.platform === 'win32' ? 'npx.cmd' : 'npx';
  execSync(`${npxCmd} cap sync android`, { cwd: ROOT_DIR, stdio: 'inherit' });
} catch (err) {
  console.error('❌ Error en cap sync android:', err.message);
  process.exit(1);
}

// 6. Compilación de APK y Despliegue en Teléfono
console.log('\n📲 [PASO 5/5] Compilando APK e instalando en el teléfono por ADB...');
const androidDir = path.resolve(ROOT_DIR, 'android');
const gradlewCmd = process.platform === 'win32' ? '.\\gradlew.bat' : './gradlew';

try {
  console.log('🔨 Compilando APK Debug con Gradle...');
  execSync(`${gradlewCmd} assembleDebug`, { cwd: androidDir, stdio: 'inherit' });

  const apkPath = path.resolve(androidDir, 'app/build/outputs/apk/debug/app-debug.apk');
  if (!fs.existsSync(apkPath)) {
    throw new Error(`No se encontró el APK en: ${apkPath}`);
  }

  console.log(`📦 Instalando ${apkPath} en el teléfono...`);
  execSync(`adb install -r "${apkPath}"`, { cwd: ROOT_DIR, stdio: 'inherit' });
  console.log('✅ APK instalada exitosamente en el teléfono.');

  console.log('⚡ Lanzando aplicación en el dispositivo...');
  execSync('adb shell am start -n ec.gob.neuroaventura.estudiante/.MainActivity', { cwd: ROOT_DIR, stdio: 'inherit' });
  console.log('🎉 ¡App en ejecución en tu teléfono! Listo para probar la Estación 2.');
} catch (err) {
  console.error('❌ Error durante la compilación o instalación en el teléfono:', err.message);
  process.exit(1);
}

/**
 * Neuroaventura 3D: Subida del APK 3D a Google Drive como APK independiente
 * Respeta intactos los APKs previos:
 *   - Neuroaventura-Estudiante.apk (1OeiDKVo5Uwc82ephx8cyfwXRJnFgHEVX)
 *   - Neuroaventura-Docente.apk (1pc79m4DalZD6K_8DWZNpOvaaVP5iZyQj)
 */

import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const MVA_DIR = path.resolve(__dirname, '..');
const APK_PATH = path.join(MVA_DIR, 'dist_apks', 'Neuroaventura-Estudiante-3D.apk');
const FOLDER_ID = '1WC6HJb7r2acVUDuCgz3_CqR3TJKEWlov';
const TARGET_NAME = 'Neuroaventura-Estudiante-3D.apk';

const PROTECTED_IDS = new Set([
  '1OeiDKVo5Uwc82ephx8cyfwXRJnFgHEVX',
  '1pc79m4DalZD6K_8DWZNpOvaaVP5iZyQj'
]);

if (!fs.existsSync(APK_PATH)) {
  console.error(`❌ No existe el APK en ${APK_PATH}. Ejecuta primero build_3d.js.`);
  process.exit(1);
}

console.log('☁️ Consultando carpeta de Google Drive...');
const lsJsonRaw = execSync(`gdrive readonly ls ${FOLDER_ID} --json`, { encoding: 'utf8' });
let items = [];
try {
  const parsed = JSON.parse(lsJsonRaw);
  items = Array.isArray(parsed) ? parsed : (parsed.files || parsed.items || []);
} catch (_) {
  items = [];
}

const existing3D = items.find(
  (it) => it && it.name === TARGET_NAME && !PROTECTED_IDS.has(it.id)
);

if (existing3D && existing3D.id) {
  console.log(`☁️ Actualizando archivo existente ${TARGET_NAME} (${existing3D.id})...`);
  execSync(`gdrive mutate update "${existing3D.id}" "${APK_PATH}"`, { stdio: 'inherit' });
} else {
  console.log(`☁️ Subiendo nuevo APK independiente ${TARGET_NAME} a carpeta ${FOLDER_ID}...`);
  execSync(`gdrive mutate upload "${APK_PATH}" --parent "${FOLDER_ID}"`, { stdio: 'inherit' });
}

console.log('\n📋 Contenido actual de la carpeta de Google Drive:');
execSync(`gdrive readonly ls ${FOLDER_ID}`, { stdio: 'inherit' });

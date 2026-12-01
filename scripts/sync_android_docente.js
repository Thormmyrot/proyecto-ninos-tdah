/**
 * Neuroaventura Docente: Generador / Sincronizador del proyecto Android (android_docente/)
 * Copia la base Gradle/Capacitor desde android/ (sin build/.gradle) y sincroniza dist_docente/
 * hacia android_docente/app/src/main/assets/public/.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const SRC_ANDROID = path.resolve(ROOT_DIR, 'android');
const DST_ANDROID = path.resolve(ROOT_DIR, 'android_docente');
const DIST_DOCENTE = path.resolve(ROOT_DIR, 'dist_docente');

if (!fs.existsSync(DIST_DOCENTE)) {
  console.error('❌ Falta dist_docente/. Ejecuta primero: npm run build:docente');
  process.exit(1);
}

const SKIP_DIRS = new Set(['.gradle', 'build', 'estudiante']);

function copyScaffoldIfMissing(src, dest) {
  const stat = fs.statSync(src);
  if (stat.isDirectory()) {
    const base = path.basename(src);
    if (SKIP_DIRS.has(base)) return;
    fs.mkdirSync(dest, { recursive: true });
    for (const item of fs.readdirSync(src)) {
      if (src.endsWith(`${path.sep}assets`) && item === 'public') continue;
      copyScaffoldIfMissing(path.join(src, item), path.join(dest, item));
    }
  } else {
    // No sobrescribir archivos propios de android_docente si ya existen
    if (!fs.existsSync(dest)) {
      fs.copyFileSync(src, dest);
    }
  }
}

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

copyScaffoldIfMissing(SRC_ANDROID, DST_ANDROID);

// Sincronizar assets web de dist_docente/ -> android_docente/app/src/main/assets/public/
const publicDir = path.join(DST_ANDROID, 'app', 'src', 'main', 'assets', 'public');
copyDirClean(DIST_DOCENTE, publicDir);

console.log('✅ [SYNC ANDROID DOCENTE] dist_docente/ sincronizado en android_docente/app/src/main/assets/public/');

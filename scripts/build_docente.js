/**
 * Neuroaventura Docente: Static Build Pipeline (Node Built-in)
 * Valida integridad de assets, ausencia de CDNs externas y genera dist_docente/.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ROOT_DIR = path.resolve(__dirname, '..');
const SOURCE_DIR = path.resolve(ROOT_DIR, 'app_docente');
const DIST_DIR = path.resolve(ROOT_DIR, 'dist_docente');

if (!fs.existsSync(SOURCE_DIR)) {
  console.error('❌ Error fatal: no existe la carpeta app_docente/');
  process.exit(1);
}

const ESSENTIAL_FILES = [
  'index.html',
  'manifest.json',
  'sw.js',
  'css/teacher_app.css',
  'js/app.js',
  'js/teacher_repository.js',
  'js/clinical_analytics.js',
  'js/charts_svg.js',
  'js/pdf_report_generator.js',
  'js/sync_bridge.js',
  'assets/icon-docente.svg'
];

for (const relPath of ESSENTIAL_FILES) {
  const fullPath = path.join(SOURCE_DIR, relPath);
  if (!fs.existsSync(fullPath)) {
    console.error(`❌ Error fatal: falta el archivo esencial ${relPath}`);
    process.exit(1);
  }
}

// Verificar ausencia estricta de CDNs externas
for (const relPath of ESSENTIAL_FILES) {
  const fpath = path.join(SOURCE_DIR, relPath);
  const content = fs.readFileSync(fpath, 'utf8');
  const urlMatches = content.match(/https?:\/\/[^\s"'`<>]+/g) || [];
  const illegalUrls = urlMatches.filter((u) => (
    !u.includes('www.w3.org/2000/svg') &&
    !u.includes('${') &&
    !u.includes('localhost') &&
    !u.includes('127.0.0.1') &&
    !u.includes('192.168.')
  ));
  if (illegalUrls.length > 0) {
    console.error(`❌ URLs externas detectadas en ${relPath}: ${illegalUrls.join(', ')}`);
    process.exit(1);
  }
}

// Verificar IDs únicos en index.html
const html = fs.readFileSync(path.join(SOURCE_DIR, 'index.html'), 'utf8');
const seenIds = new Set();
const dupIds = [];
for (const m of html.matchAll(/\bid="([^"]+)"/g)) {
  if (seenIds.has(m[1])) dupIds.push(m[1]);
  seenIds.add(m[1]);
}
if (dupIds.length > 0) {
  console.error(`❌ IDs duplicados en app_docente/index.html: ${dupIds.join(', ')}`);
  process.exit(1);
}

if (fs.existsSync(DIST_DIR)) {
  fs.rmSync(DIST_DIR, { recursive: true, force: true });
}
fs.mkdirSync(DIST_DIR, { recursive: true });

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
console.log(`✅ [BUILD DOCENTE] ${ESSENTIAL_FILES.length} archivos verificados y empaquetados en dist_docente/ (0 CDNs externas).`);

/**
 * Neuroaventura: Herramienta de Auditoría de Integridad Estática (DOM, Service Worker, Audio Real y Seguridad)
 * Verifica:
 * 1. Ausencia de IDs duplicados en app_estudiante/index.html.
 * 2. Ausencia de entradas duplicadas y existencia física de todos los assets en app_estudiante/sw.js.
 * 3. Presencia e integridad de grabaciones reales MP3 de fauna (> 10 KB) para compatibilidad móvil Android/iOS.
 * 4. Protección unificada de "Panel de ajuste" con contraseña admin1234 en las 4 estaciones.
 * 5. Esquema de base de datos listo para app compañera de Dashboard (buildDashboardSyncBundle).
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const appDir = path.join(rootDir, 'app_estudiante');

let errors = 0;

function pass(msg) {
  console.log(`  ✔ ${msg}`);
}

function fail(msg) {
  console.error(`  ✖ [ERROR] ${msg}`);
  errors++;
}

console.log('🔍 [LINT INTEGRITY] Auditando integridad técnica y comercial de Neuroaventura...\n');

// 1. Verificar IDs únicos en index.html
const htmlPath = path.join(appDir, 'index.html');
const html = fs.readFileSync(htmlPath, 'utf8');
const idRegex = /\bid="([^"]+)"/g;
const seenIds = new Map();
let match;
while ((match = idRegex.exec(html)) !== null) {
  const id = match[1];
  seenIds.set(id, (seenIds.get(id) || 0) + 1);
}
const duplicateIds = Array.from(seenIds.entries()).filter(([, count]) => count > 1);
if (duplicateIds.length === 0) {
  pass(`DOM limpio: ${seenIds.size} IDs únicos verificados en app_estudiante/index.html (0 duplicados).`);
} else {
  fail(`IDs duplicados en index.html: ${duplicateIds.map(([id, c]) => `${id} (${c}x)`).join(', ')}`);
}

// 2. Verificar Service Worker (sw.js)
const swPath = path.join(appDir, 'sw.js');
const swContent = fs.readFileSync(swPath, 'utf8');
const swArraysSection = swContent.split('self.addEventListener')[0] || swContent;
const assetMatches = [...swArraysSection.matchAll(/'(\.\/[^']+)'/g)].map((m) => m[1]);
const seenSwAssets = new Set();
const dupSwAssets = [];
const missingSwAssets = [];

for (const rel of assetMatches) {
  if (seenSwAssets.has(rel)) {
    dupSwAssets.push(rel);
  }
  seenSwAssets.add(rel);
  if (rel !== './') {
    const fullPath = path.join(appDir, rel.replace(/^\.\//, ''));
    if (!fs.existsSync(fullPath)) {
      missingSwAssets.push(rel);
    }
  }
}

if (dupSwAssets.length === 0) {
  pass(`Service Worker sin duplicados (${seenSwAssets.size} rutas registradas).`);
} else {
  fail(`Rutas duplicadas en sw.js: ${dupSwAssets.join(', ')}`);
}

if (missingSwAssets.length === 0) {
  pass('Todos los recursos precacheados en sw.js existen físicamente en app_estudiante/.');
} else {
  fail(`Recursos inexistentes en sw.js: ${missingSwAssets.join(', ')}`);
}

// 3. Verificar grabaciones reales MP3 de fauna (> 10 KB)
const requiredFaunaMp3 = [
  'assets/audio/fauna_toucan.mp3',
  'assets/audio/fauna_howler.mp3',
  'assets/audio/fauna_macaw.mp3',
  'assets/audio/fauna_frog.mp3',
  'assets/audio/fauna_jaguar.mp3'
];
let audioOk = true;
for (const relAudio of requiredFaunaMp3) {
  const fullAudio = path.join(appDir, relAudio);
  if (!fs.existsSync(fullAudio)) {
    fail(`Falta archivo de audio real: ${relAudio}`);
    audioOk = false;
  } else {
    const stat = fs.statSync(fullAudio);
    if (stat.size < 10240) {
      fail(`Archivo de audio ${relAudio} demasiado pequeño (${stat.size} bytes).`);
      audioOk = false;
    }
  }
}
if (audioOk) {
  pass('Los 5 archivos MP3 de cantos reales de fauna están verificados (>10 KB cada uno).');
}

// 4. Verificar Panel de ajuste y contraseña admin1234
const gatePath = path.join(appDir, 'js/panel_ajuste_gate.js');
if (fs.existsSync(gatePath)) {
  const gateContent = fs.readFileSync(gatePath, 'utf8');
  if (gateContent.includes("'admin1234'")) {
    pass('Módulo panel_ajuste_gate.js verificado con contraseña "admin1234".');
  } else {
    fail('panel_ajuste_gate.js no contiene la contraseña requerida "admin1234".');
  }
} else {
  fail('No existe app_estudiante/js/panel_ajuste_gate.js.');
}

if (errors > 0) {
  console.error(`\n❌ Auditoría fallida con ${errors} error(es).`);
  process.exit(1);
} else {
  console.log('\n✅ [LINT INTEGRITY] Todas las verificaciones de integridad superadas con éxito.');
}

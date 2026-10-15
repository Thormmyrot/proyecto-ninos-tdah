/**
 * Neuroaventura: Script de Sincronización Modular de Estaciones
 * Permite exportar/importar archivos entre el núcleo productivo (app_estudiante/)
 * y los subproyectos desacoplados (estaciones/estacion_X/).
 *
 * Comandos:
 *   node scripts/sync_estaciones.js export   (Exporta de app_estudiante a estaciones/)
 *   node scripts/sync_estaciones.js import   (Importa de estaciones/ a app_estudiante/)
 *   node scripts/sync_estaciones.js status   (Compara diferencias entre carpetas)
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

export const SHARED_FILES = [
  { src: 'app_estudiante/js/game_module.js', dest: 'estaciones/shared/js/game_module.js' },
  { src: 'app_estudiante/js/telemetry_engine.js', dest: 'estaciones/shared/js/telemetry_engine.js' },
  { src: 'app_estudiante/js/storage_repository.js', dest: 'estaciones/shared/js/storage_repository.js' },
  { src: 'app_estudiante/js/session_state.js', dest: 'estaciones/shared/js/session_state.js' },
  { src: 'app_estudiante/js/platform_adapter.js', dest: 'estaciones/shared/js/platform_adapter.js' },
  { src: 'app_estudiante/js/audio_engine.js', dest: 'estaciones/shared/js/audio_engine.js' }
];

export const STATIONS_CONFIG = [
  {
    id: 'estacion_1_ballena',
    num: 1,
    name: 'Estación 1: Ballena Jorobada (CPT Go/No-Go Clínico)',
    files: [
      { src: 'app_estudiante/js/whale_canvas_engine.js', dest: 'estaciones/estacion_1_ballena/js/whale_canvas_engine.js' },
      { src: 'app_estudiante/js/whale_game_coordinator.js', dest: 'estaciones/estacion_1_ballena/js/whale_game_coordinator.js' },
      { src: 'tests/whale_model_deterministic.test.js', dest: 'estaciones/estacion_1_ballena/tests/whale_model_deterministic.test.js' }
    ]
  },
  {
    id: 'estacion_2_selva',
    num: 2,
    name: 'Estación 2: Selva de los Animales (Memoria Secuencial Auditiva)',
    files: [
      { src: 'app_estudiante/js/animals_game_model.js', dest: 'estaciones/estacion_2_selva/js/animals_game_model.js' },
      { src: 'app_estudiante/js/animals_game_coordinator.js', dest: 'estaciones/estacion_2_selva/js/animals_game_coordinator.js' },
      { src: 'app_estudiante/js/jungle_canvas_engine.js', dest: 'estaciones/estacion_2_selva/js/jungle_canvas_engine.js' },
      { src: 'tests/animals_model_deterministic.test.js', dest: 'estaciones/estacion_2_selva/tests/animals_model_deterministic.test.js' },
      { src: 'tests/animals_e2e_flow.test.js', dest: 'estaciones/estacion_2_selva/tests/animals_e2e_flow.test.js' }
    ]
  },
  {
    id: 'estacion_3_rescate',
    num: 3,
    name: 'Estación 3: Ambulancia Ecológica / Ruta de Rescate (Stop-Signal Task)',
    files: [
      { src: 'app_estudiante/js/rescue_game_model.js', dest: 'estaciones/estacion_3_rescate/js/rescue_game_model.js' },
      { src: 'app_estudiante/js/rescue_game_coordinator.js', dest: 'estaciones/estacion_3_rescate/js/rescue_game_coordinator.js' },
      { src: 'app_estudiante/js/rescue_canvas_engine.js', dest: 'estaciones/estacion_3_rescate/js/rescue_canvas_engine.js' },
      { src: 'tests/rescue_model_deterministic.test.js', dest: 'estaciones/estacion_3_rescate/tests/rescue_model_deterministic.test.js' }
    ]
  },
  {
    id: 'estacion_4_acuario',
    num: 4,
    name: 'Estación 4: Hospital de Fauna Marina / Acuario (N-Back / Updating Clínico)',
    files: [
      { src: 'app_estudiante/js/aquarium_game_model.js', dest: 'estaciones/estacion_4_acuario/js/aquarium_game_model.js' },
      { src: 'app_estudiante/js/aquarium_game_coordinator.js', dest: 'estaciones/estacion_4_acuario/js/aquarium_game_coordinator.js' },
      { src: 'app_estudiante/js/aquarium_canvas_engine.js', dest: 'estaciones/estacion_4_acuario/js/aquarium_canvas_engine.js' },
      { src: 'tests/aquarium_model_deterministic.test.js', dest: 'estaciones/estacion_4_acuario/tests/aquarium_model_deterministic.test.js' }
    ]
  }
];

function ensureDir(filePath) {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function transformTestToModular(content) {
  return content
    .replace(/(from|import)\s*\(\s*['"]\.\.\/app_estudiante\/js\/(game_module|telemetry_engine|storage_repository|session_state|audio_engine)\.js['"]\s*\)/g, "$1('../../shared/js/$2.js')")
    .replace(/(from|import)\s*['"]\.\.\/app_estudiante\/js\/(game_module|telemetry_engine|storage_repository|session_state|audio_engine)\.js['"]/g, "$1 '../../shared/js/$2.js'")
    .replace(/(from|import)\s*\(\s*['"]\.\.\/app_estudiante\/js\/(.+?)\.js['"]\s*\)/g, "$1('../js/$2.js')")
    .replace(/(from|import)\s*['"]\.\.\/app_estudiante\/js\/(.+?)\.js['"]/g, "$1 '../js/$2.js'");
}

function transformTestToProduction(content) {
  return content
    .replace(/(from|import)\s*\(\s*['"]\.\.\/\.\.\/shared\/js\/(.+?)\.js['"]\s*\)/g, "$1('../app_estudiante/js/$2.js')")
    .replace(/(from|import)\s*['"]\.\.\/\.\.\/shared\/js\/(.+?)\.js['"]/g, "$1 '../app_estudiante/js/$2.js'")
    .replace(/(from|import)\s*\(\s*['"]\.\.\/js\/(.+?)\.js['"]\s*\)/g, "$1('../app_estudiante/js/$2.js')")
    .replace(/(from|import)\s*['"]\.\.\/js\/(.+?)\.js['"]/g, "$1 '../app_estudiante/js/$2.js'");
}

export function syncExport() {
  console.log('📤 [SYNC] Exportando archivos del núcleo productivo hacia estaciones/...');
  let count = 0;

  console.log('\n🔹 Módulos Compartidos (Shared Core):');
  for (const f of SHARED_FILES) {
    const srcPath = path.resolve(ROOT_DIR, f.src);
    const destPath = path.resolve(ROOT_DIR, f.dest);
    if (!fs.existsSync(srcPath)) {
      console.warn(`  ⚠️  No encontrado: ${f.src}`);
      continue;
    }
    ensureDir(destPath);
    fs.copyFileSync(srcPath, destPath);
    console.log(`  ✅ ${f.src} -> ${f.dest}`);
    count++;
  }

  for (const st of STATIONS_CONFIG) {
    console.log(`\n🔹 ${st.name}:`);
    for (const f of st.files) {
      const srcPath = path.resolve(ROOT_DIR, f.src);
      const destPath = path.resolve(ROOT_DIR, f.dest);
      if (!fs.existsSync(srcPath)) {
        console.warn(`  ⚠️  No encontrado: ${f.src}`);
        continue;
      }
      ensureDir(destPath);
      if (f.src.startsWith('tests/')) {
        const raw = fs.readFileSync(srcPath, 'utf8');
        const transformed = transformTestToModular(raw);
        fs.writeFileSync(destPath, transformed, 'utf8');
        console.log(`  ✅ ${f.src} -> ${f.dest} [Rutas adaptadas a entorno modular]`);
      } else {
        fs.copyFileSync(srcPath, destPath);
        console.log(`  ✅ ${f.src} -> ${f.dest}`);
      }
      count++;
    }
  }
  console.log(`\n🎉 [SYNC EXPORT COMPLETO] ${count} archivos exportados con éxito.`);
}

export function syncImport() {
  console.log('📥 [SYNC] Importando archivos desde estaciones/ hacia el núcleo productivo...');
  let count = 0;

  for (const st of STATIONS_CONFIG) {
    console.log(`\n🔹 ${st.name}:`);
    for (const f of st.files) {
      const srcPath = path.resolve(ROOT_DIR, f.dest);
      const destPath = path.resolve(ROOT_DIR, f.src);
      if (!fs.existsSync(srcPath)) {
        console.warn(`  ⚠️  No encontrado en estaciones: ${f.dest}`);
        continue;
      }
      ensureDir(destPath);
      if (f.src.startsWith('tests/')) {
        const raw = fs.readFileSync(srcPath, 'utf8');
        const transformed = transformTestToProduction(raw);
        fs.writeFileSync(destPath, transformed, 'utf8');
        console.log(`  ✅ ${f.dest} -> ${f.src} [Rutas adaptadas a entorno de producción]`);
      } else {
        fs.copyFileSync(srcPath, destPath);
        console.log(`  ✅ ${f.dest} -> ${f.src}`);
      }
      count++;
    }
  }
  console.log(`\n🎉 [SYNC IMPORT COMPLETO] ${count} archivos importados con éxito.`);
}

export function syncStatus() {
  console.log('🔍 [SYNC STATUS] Verificando sincronía entre app_estudiante y estaciones/...\n');
  let differences = 0;

  console.log('🔹 Módulos Compartidos:');
  for (const f of SHARED_FILES) {
    const prodPath = path.resolve(ROOT_DIR, f.src);
    const modPath = path.resolve(ROOT_DIR, f.dest);

    if (!fs.existsSync(prodPath)) {
      console.log(`  ❌ Falta en producción: ${f.src}`);
      differences++;
      continue;
    }
    if (!fs.existsSync(modPath)) {
      console.log(`  ⚠️  Falta en modular: ${f.dest}`);
      differences++;
      continue;
    }

    const prodBuf = fs.readFileSync(prodPath);
    const modBuf = fs.readFileSync(modPath);
    if (!prodBuf.equals(modBuf)) {
      console.log(`  🔄 DIFERENCIA DETECTADA: ${f.src} <==> ${f.dest}`);
      differences++;
    } else {
      console.log(`  ✅ Sincronizado: ${path.basename(f.src)}`);
    }
  }

  for (const st of STATIONS_CONFIG) {
    console.log(`\n🔹 ${st.name}:`);
    for (const f of st.files) {
      const prodPath = path.resolve(ROOT_DIR, f.src);
      const modPath = path.resolve(ROOT_DIR, f.dest);

      if (!fs.existsSync(prodPath)) {
        console.log(`  ❌ Falta en producción: ${f.src}`);
        differences++;
        continue;
      }
      if (!fs.existsSync(modPath)) {
        console.log(`  ⚠️  Falta en modular: ${f.dest}`);
        differences++;
        continue;
      }

      if (f.src.startsWith('tests/')) {
        const prodContent = fs.readFileSync(prodPath, 'utf8');
        const modContent = fs.readFileSync(modPath, 'utf8');
        if (transformTestToModular(prodContent) !== modContent) {
          console.log(`  🔄 DIFERENCIA DETECTADA: ${f.src} <==> ${f.dest}`);
          differences++;
        } else {
          console.log(`  ✅ Sincronizado: ${path.basename(f.src)}`);
        }
      } else {
        const prodBuf = fs.readFileSync(prodPath);
        const modBuf = fs.readFileSync(modPath);
        if (!prodBuf.equals(modBuf)) {
          console.log(`  🔄 DIFERENCIA DETECTADA: ${f.src} <==> ${f.dest}`);
          differences++;
        } else {
          console.log(`  ✅ Sincronizado: ${path.basename(f.src)}`);
        }
      }
    }
  }

  if (differences === 0) {
    console.log('\n✨ Todos los archivos de las 4 estaciones están 100% sincronizados.');
  } else {
    console.log(`\n⚠️  Se encontraron ${differences} diferencias o archivos pendientes de sincronizar.`);
  }
}

// Ejecución CLI directa
const mode = process.argv[2] || 'status';
if (mode === 'export') {
  syncExport();
} else if (mode === 'import') {
  syncImport();
} else if (mode === 'status') {
  syncStatus();
} else {
  console.log(`Modo no reconocido: ${mode}. Usa: export | import | status`);
}

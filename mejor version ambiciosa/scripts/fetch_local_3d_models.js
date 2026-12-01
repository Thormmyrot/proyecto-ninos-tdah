/**
 * Descarga única de modelos 3D GLB locales (offline-first) dentro de
 * `mejor version ambiciosa/app_estudiante_3d/assets/models/`.
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const MODELS_DIR = path.resolve(__dirname, '../app_estudiante_3d/assets/models');

const MODELS = [
  {
    name: 'pelican_hero_v3.glb',
    url: 'https://www.gstatic.com/aistudio/starter-apps/pelican-campus/pelican_hero_v3.glb'
  },
  {
    name: 'Parrot.glb',
    url: 'https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/models/gltf/Parrot.glb'
  },
  {
    name: 'Flamingo.glb',
    url: 'https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/models/gltf/Flamingo.glb'
  },
  {
    name: 'Stork.glb',
    url: 'https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/models/gltf/Stork.glb'
  }
];

async function main() {
  await fs.mkdir(MODELS_DIR, { recursive: true });
  for (const m of MODELS) {
    const dest = path.join(MODELS_DIR, m.name);
    try {
      const st = await fs.stat(dest);
      if (st.size > 1024) {
        console.log(`✅ [GLB] Ya existe local: ${m.name} (${(st.size / 1024).toFixed(1)} KB)`);
        continue;
      }
    } catch {
      // Descargar si no existe aún
    }

    const res = await fetch(m.url);
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} al descargar ${m.url}`);
    }
    const buf = Buffer.from(await res.arrayBuffer());
    await fs.writeFile(dest, buf);
    console.log(`📥 [GLB] Guardado local offline: ${m.name} (${(buf.length / 1024).toFixed(1)} KB)`);
  }
}

main().catch((err) => {
  console.error('❌ Error descargando modelos GLB locales:', err);
  process.exit(1);
});

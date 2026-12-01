import { spawn } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const testFiles = readdirSync(__dirname)
  .filter(file => file.endsWith('.test.js'))
  .map(file => join(__dirname, file));

console.log(`🌊 [TEST RUNNER] Ejecutando ${testFiles.length} suites de pruebas en procesos aislados...\n`);

const child = spawn(process.execPath, ['--test', ...testFiles], {
  stdio: 'inherit'
});

child.on('exit', (code) => {
  process.exit(code ?? 0);
});


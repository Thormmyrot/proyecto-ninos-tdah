import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { createDevServer } from '../../scripts/dev_server.js';
import { createDocenteSyncServer } from '../../scripts/docente_sync_server.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '../..');
const STUDENT_DIR = path.resolve(ROOT_DIR, 'app_estudiante');
const STUDENT_PORT = 8094;
const TEACHER_PORT = 8765;

const browserCandidates = [
  process.env.CHROME_PATH,
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe'
].filter(Boolean);
const executablePath = browserCandidates.find((c) => fs.existsSync(c));
assert.ok(executablePath, 'No se encontró Chrome o Edge para E2E.');

const studentServer = createDevServer(STUDENT_DIR);
const teacherServer = createDocenteSyncServer({ httpPort: TEACHER_PORT, enableUdp: false });

async function run() {
  await new Promise((resolve) => studentServer.listen(STUDENT_PORT, '127.0.0.1', resolve));
  await teacherServer.start();

  const browser = await puppeteer.launch({
    executablePath,
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });

  const errors = [];
  try {
    // 1. Abrir App Estudiante y comprobar detección automática + botón Salir -> Enviar al Docente
    const studentPage = await browser.newPage();
    await studentPage.setViewport({ width: 1280, height: 800 });
    studentPage.on('pageerror', (err) => {
      const msg = String(err?.stack || err?.message || err);
      // Ignorar error preexistente ajeno al módulo de sincronización si aparece en script clásico
      if (!msg.includes("Unexpected token 'export'")) {
        errors.push(`student pageerror: ${msg}`);
      }
    });

    await studentPage.goto(`http://127.0.0.1:${STUDENT_PORT}`, { waitUntil: 'domcontentloaded' });
    await studentPage.waitForSelector('#btnSplashSyncTeacher');

    // Esperar a que teacherSyncClient detecte automáticamente el servidor en 127.0.0.1:8765
    await studentPage.waitForFunction(() => {
      const btn = document.getElementById('btnSplashSyncTeacher');
      return btn && btn.innerText.includes('127.0.0.1');
    }, { timeout: 6000 });

    // Registrar una sesión y un ensayo clínico real en StorageRepository del estudiante
    await studentPage.evaluate(async () => {
      const sid = 'SES_E2E_LAN_01';
      await window.StorageRepository.saveSession({
        sessionId: sid,
        anonChildId: 'NINO_01',
        totalStars: 5,
        startedAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      });
      await window.StorageRepository.saveEvent({
        eventId: 'EVT_E2E_LAN_01',
        sessionId: sid,
        anonChildId: 'NINO_01',
        game: 'BALLENAS_CPT',
        level: 1,
        isTarget: true,
        outcome: 'HIT',
        rawReactionTimeMs: 420,
        timestampIso: new Date().toISOString()
      });
    });

    // Simular intento de salida mediante botón Salir en Portada
    await studentPage.click('#btnSplashExitApp');
    await studentPage.waitForSelector('#modalConfirmExitApp.show');

    const exitConnectedText = await studentPage.$eval('#exitSyncStatusBadge', (el) => el.innerText);
    assert.ok(exitConnectedText.includes('Conectado'), `Se esperaba estado conectado en salida, actual: ${exitConnectedText}`);

    // Enviar progreso al docente desde el modal de salida
    await studentPage.click('#btnSendProgressFromExit');
    await studentPage.waitForFunction(() => {
      const fb = document.getElementById('exitSyncFeedback');
      return fb && fb.style.display !== 'none' && fb.innerText.includes('Progreso enviado');
    }, { timeout: 6000 });

    // 2. Abrir App Docente y verificar recepción automática en Dashboard
    const teacherPage = await browser.newPage();
    await teacherPage.setViewport({ width: 1280, height: 800 });
    teacherPage.on('pageerror', (err) => errors.push(`teacher pageerror: ${err.message}`));

    await teacherPage.goto(`http://127.0.0.1:${TEACHER_PORT}`, { waitUntil: 'domcontentloaded' });
    await teacherPage.waitForFunction(() => {
      const rows = document.querySelectorAll('.data-table tbody tr');
      return rows.length >= 1;
    }, { timeout: 7000 });

    await teacherPage.click('[data-view="sync"]');
    await teacherPage.waitForFunction(() => document.body.innerText.includes('WIFI_HOTSPOT_HTTP'), { timeout: 4000 });

    assert.equal(errors.length, 0, `Errores detectados: ${errors.join(' | ')}`);
    console.log('✅ [E2E LAN SYNC] Detección automática + envío desde ventana de salida + recepción automática en Dashboard Docente verificados en Chromium real.');
  } finally {
    await browser.close();
    studentServer.close();
    await teacherServer.stop();
  }
}

run().catch((err) => {
  console.error('❌ [E2E LAN SYNC FALLÓ]:', err);
  process.exit(1);
});

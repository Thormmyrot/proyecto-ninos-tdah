import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { createDocenteSyncServer } from '../../scripts/docente_sync_server.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '../..');
const DOCENTE_DIR = path.resolve(ROOT_DIR, 'app_docente');
const PORT = 8093;
const BASE_URL = `http://127.0.0.1:${PORT}`;

const browserCandidates = [
  process.env.CHROME_PATH,
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe'
].filter(Boolean);
const executablePath = browserCandidates.find((c) => fs.existsSync(c));

if (!executablePath) {
  console.error('❌ No se encontró Chrome ni Edge para prueba E2E.');
  process.exit(1);
}

const server = createDocenteSyncServer({ staticDir: DOCENTE_DIR, httpPort: PORT, enableUdp: false });

async function run() {
  await server.start();
  const browser = await puppeteer.launch({
    executablePath,
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });

  const errors = [];
  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 800 });
    page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`);
    });

    await page.goto(BASE_URL, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#btnTopDemo');

    // 1. Cargar cohorte demo y verificar Resumen Grupal
    await page.click('#btnTopDemo');
    await page.waitForSelector('.data-table tbody tr');
    const rowCount = await page.$$eval('.data-table tbody tr', (rows) => rows.length);
    assert.equal(rowCount, 4, 'Debe renderizar 4 estudiantes en el resumen grupal');
    const svgCount = await page.$$eval('#viewContent svg', (svgs) => svgs.length);
    assert.ok(svgCount >= 2, 'Deben renderizarse las gráficas SVG grupales');

    // 2. Navegar a Estudiantes
    await page.click('[data-view="students"]');
    await page.waitForSelector('.student-cards-grid .student-card');
    const studentCards = await page.$$eval('.student-cards-grid .student-card', (els) => els.length);
    assert.equal(studentCards, 4);

    // 3. Navegar a Sesiones y Notas y agregar anotación
    await page.click('[data-view="sessions"]');
    await page.waitForSelector('[data-action="add-note-for-session"]');
    await page.click('[data-action="add-note-for-session"]');
    await page.waitForSelector('#modalAnnotationEditor.show');
    const testNoteText = 'Nota E2E verificada en Chromium con persistencia IndexedDB';
    await page.type('#inputNoteText', testNoteText);
    await page.click('#formAnnotationEditor button[type="submit"]');
    await page.waitForFunction(
      (txt) => document.body.innerText.includes(txt),
      {},
      testNoteText
    );

    // 4. Recargar página y comprobar persistencia real en IndexedDB/localStorage
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForSelector('[data-view="sessions"]');
    await page.click('[data-view="sessions"]');
    await page.waitForFunction(
      (txt) => document.body.innerText.includes(txt),
      {},
      testNoteText
    );

    // 5. Ir a Reportes Semanales (PDF), validar vista previa con anotación y generar PDF
    await page.click('[data-view="reports"]');
    await page.waitForSelector('#weeklyReportSheet');
    const reportHasNote = await page.$eval('#weeklyReportSheet', (el, txt) => el.innerText.includes(txt), testNoteText);
    assert.equal(reportHasNote, true, 'El reporte semanal debe incluir la anotación de sesión');

    await page.click('[data-action="download-pdf"]');
    await page.waitForFunction(() => {
      const toast = document.getElementById('toastBanner');
      return toast && toast.classList.contains('show') && toast.innerText.includes('PDF generado:');
    });

    // 6. Verificar vista móvil (teléfono del docente en vertical 390x844)
    await page.setViewport({ width: 390, height: 844 });
    await page.click('[data-view="overview"]');
    await page.waitForSelector('.kpi-grid');
    const mobileNavVisible = await page.$eval('#mainNav', (el) => getComputedStyle(el).position === 'fixed');
    assert.equal(mobileNavVisible, true, 'En móvil debe mostrarse la barra inferior fija');

    // 7. Apagar Modo Demo (ON -> OFF) y verificar que los datos ficticios se limpian
    await page.click('#btnTopDemo');
    await page.waitForSelector('.empty-state');
    const demoBtnText = await page.$eval('#btnTopDemo', (el) => el.innerText);
    assert.ok(demoBtnText.includes('OFF'), `El botón demo debe volver a OFF, actual: ${demoBtnText}`);

    assert.equal(errors.length, 0, `Errores detectados en navegador: ${errors.join(' | ')}`);
    console.log('✅ [E2E DOCENTE] Flujo completo verificado en Chromium real (Desktop 1280x800 + Móvil 390x844, IndexedDB y PDF).');
  } finally {
    await browser.close();
    await server.stop();
  }
}

run().catch((err) => {
  console.error('❌ [E2E DOCENTE FALLÓ]:', err);
  process.exit(1);
});

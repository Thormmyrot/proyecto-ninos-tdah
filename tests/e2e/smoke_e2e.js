/**
 * Neuroaventura: prueba E2E de la vertical slice.
 *
 * Esta prueba falla si no puede abrir un navegador real. Las capturas son
 * exclusivamente screenshots de la aplicacion ejecutandose: nunca se crean
 * imagenes sinteticas como sustituto.
 */

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { createDevServer } from '../../scripts/dev_server.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '../..');
const ARTIFACTS_DIR = path.resolve(ROOT_DIR, 'artifacts', 'vertical-slice');
const RUN_DIR = path.resolve(ARTIFACTS_DIR, `.run-${process.pid}`);
const PERFORMANCE_REPORT = 'performance_desktop.json';
const PORT = 8089;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const SCREENSHOTS = {
  splash: '01_splash_1280x800.png',
  login: '02_login_1280x800.png',
  narrative: '03_narrative_1280x800.png',
  map: '04_map_1280x800.png',
  game: '05_whale_game_1280x800.png',
  result: '06_result_1280x800.png',
  returned: '07_return_to_map_1280x800.png',
  compact: '08_compact_1024x768.png',
  portrait: '09_portrait_barrier_768x1024.png'
};

const browserCandidates = [
  process.env.CHROME_PATH,
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe'
].filter(Boolean);
const executablePath = browserCandidates.find((candidate) => fs.existsSync(candidate));
assert.ok(executablePath, `No se encontro Chrome o Edge. Rutas comprobadas: ${browserCandidates.join(', ')}`);

fs.mkdirSync(ARTIFACTS_DIR, { recursive: true });
fs.mkdirSync(RUN_DIR, { recursive: true });

function fetchUrl(urlPath) {
  return new Promise((resolve, reject) => {
    http.get(`${BASE_URL}${urlPath}`, (res) => {
      let data = '';
      res.on('data', (chunk) => { data += chunk; });
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: data }));
    }).on('error', reject);
  });
}

function closeServer(server) {
  return new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  });
}

async function waitForActiveScreen(page, screenId) {
  await page.waitForFunction(
    (id) => document.getElementById(id)?.classList.contains('active'),
    { timeout: 5000 },
    screenId
  );
  await new Promise((resolve) => setTimeout(resolve, 450));
}

async function screenshot(page, name) {
  const output = path.join(RUN_DIR, name);
  await page.screenshot({ path: output, fullPage: false });
  assert.ok(fs.statSync(output).size > 20_000, `Captura sospechosamente pequena: ${name}`);
}

const server = createDevServer();
await new Promise((resolve) => server.listen(PORT, '127.0.0.1', resolve));

let browser;
try {
  console.log(`[E2E] Servidor activo en ${BASE_URL}`);

  const resIndex = await fetchUrl('/');
  assert.equal(resIndex.status, 200);
  assert.match(resIndex.headers['content-type'], /text\/html/);
  assert.equal(resIndex.headers['cache-control'], 'no-cache, no-store, must-revalidate');
  assert.match(resIndex.body, /id="portrait-barrier"/);
  assert.match(resIndex.body, /id="whale-game-canvas"/);
  assert.match(resIndex.body, /id="btnSupervisorGate"/);
  assert.doesNotMatch(resIndex.body, /<button[^>]*id="btnOpenCalibration"[^>]*class="hud-pill"/);
  assert.doesNotMatch(resIndex.body, /Mateo|Sofía|Lucas|Valentina|Carlos|Camila/i);

  const resSW = await fetchUrl('/sw.js');
  assert.equal(resSW.status, 200);
  assert.equal(resSW.headers['cache-control'], 'no-cache, no-store, must-revalidate');
  assert.match(resSW.body, /neuroaventura-shell-v1\.0\.5/);
  assert.ok(resSW.body.includes('X-Neuroaventura-Offline'), 'sw.js debe definir fallback offline para imagenes');
  assert.ok(resSW.body.includes('caches.open(CACHE_VERSION)'), 'sw.js debe aislar busquedas por version');

  const resManifest = await fetchUrl('/manifest.json');
  assert.equal(resManifest.status, 200);
  const manifest = JSON.parse(resManifest.body);
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.orientation, 'landscape');
  assert.ok(manifest.icons.length >= 2);

  const traversal = await fetchUrl('/..%2Fpackage.json');
  assert.notEqual(traversal.status, 200, 'El servidor no debe exponer archivos fuera de app_estudiante');

  const puppeteerModule = await import('puppeteer-core');
  const puppeteer = puppeteerModule.default || puppeteerModule;
  browser = await puppeteer.launch({
    executablePath,
    headless: true,
    args: ['--disable-gpu', '--disable-crash-reporter', '--no-first-run']
  });

  const page = await browser.newPage();
  const runtimeErrors = [];
  page.on('pageerror', (error) => runtimeErrors.push(`pageerror: ${error.message}`));
  page.on('console', (message) => {
    if (message.type() === 'error') runtimeErrors.push(`console.error: ${message.text()}`);
  });
  page.on('requestfailed', (request) => {
    if (request.url().startsWith(BASE_URL)) {
      runtimeErrors.push(`requestfailed: ${request.url()} (${request.failure()?.errorText || 'sin detalle'})`);
    }
  });

  await page.setViewport({ width: 1280, height: 800, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  await page.goto(`${BASE_URL}/`, { waitUntil: 'networkidle0' });
  await page.evaluate(async () => {
    localStorage.clear();
    if (indexedDB.databases) {
      const databases = await indexedDB.databases();
      await Promise.all(databases.map(({ name }) => name && new Promise((resolve) => {
        const request = indexedDB.deleteDatabase(name);
        request.onsuccess = request.onerror = request.onblocked = () => resolve();
      })));
    }
  });
  await page.reload({ waitUntil: 'networkidle0' });

  await waitForActiveScreen(page, 'screen-splash');
  await screenshot(page, SCREENSHOTS.splash);

  await page.tap('#btnStartApp');
  await waitForActiveScreen(page, 'screen-login');
  assert.equal(await page.$$eval('.avatar-card', (cards) => cards.length), 6);
  await screenshot(page, SCREENSHOTS.login);

  await page.tap('.avatar-card');
  await waitForActiveScreen(page, 'screen-narrative');
  await screenshot(page, SCREENSHOTS.narrative);

  await page.tap('#btnNarrativeNext');
  await waitForActiveScreen(page, 'screen-map');
  await screenshot(page, SCREENSHOTS.map);

  await page.tap('#station-1');
  await waitForActiveScreen(page, 'screen-game-whale');
  await page.waitForFunction(() => {
    const canvas = document.getElementById('whale-game-canvas');
    return canvas && canvas.width > 0 && canvas.height > 0;
  });
  await new Promise((resolve) => setTimeout(resolve, 2200));

  // A-111 / A-112: Validar HUD infantil, ausencia de calibrador y touch targets >= 48px
  const hudCheck = await page.evaluate(() => {
    const hud = document.querySelector('.game-top-hud');
    const calibBtn = hud ? hud.querySelector('#btnOpenCalibration') : null;
    const badge = hud ? hud.querySelector('#hudWhaleLevelBadge') : null;
    const pauseBtn = hud ? hud.querySelector('#btnPauseGame') : null;
    const journalBtn = hud ? hud.querySelector('#btnOpenJournalHUD') : null;
    const audioBtn = hud ? hud.querySelector('#btnToggleAudio') : null;
    const exitBtn = hud ? hud.querySelector('#btnExitGameToMap') : null;
    const instrEl = hud ? hud.querySelector('#hudWhaleInstruction') : null;

    function getDims(el) {
      if (!el) return { w: 0, h: 0 };
      const r = el.getBoundingClientRect();
      return { w: Math.round(r.width), h: Math.round(r.height) };
    }

    return {
      hasCalibInHud: !!calibBtn,
      badgeTagName: badge ? badge.tagName : null,
      hasPause: !!pauseBtn,
      pauseDims: getDims(pauseBtn),
      journalDims: getDims(journalBtn),
      audioDims: getDims(audioBtn),
      exitDims: getDims(exitBtn),
      instrDims: getDims(instrEl),
      instrText: instrEl ? (instrEl.textContent || '') : ''
    };
  });
  assert.equal(hudCheck.hasCalibInHud, false, 'El HUD infantil no debe exponer el boton de calibracion');
  assert.equal(hudCheck.badgeTagName, 'DIV', 'El badge de nivel debe ser un DIV informativo');
  assert.equal(hudCheck.hasPause, true, 'El boton de pausa infantil debe estar presente');
  assert.ok(hudCheck.pauseDims.h >= 48 && hudCheck.pauseDims.w >= 48,
    `Touch target de pausa debe ser >= 48x48px (actual: ${hudCheck.pauseDims.w}x${hudCheck.pauseDims.h})`);
  assert.ok(hudCheck.journalDims.h >= 48 && hudCheck.journalDims.w >= 48,
    `Touch target de diario debe ser >= 48x48px (actual: ${hudCheck.journalDims.w}x${hudCheck.journalDims.h})`);
  assert.ok(hudCheck.audioDims.h >= 48 && hudCheck.audioDims.w >= 48,
    `Touch target de audio debe ser >= 48x48px (actual: ${hudCheck.audioDims.w}x${hudCheck.audioDims.h})`);
  assert.ok(hudCheck.exitDims.h >= 48 && hudCheck.exitDims.w >= 48,
    `Touch target de salida debe ser >= 48x48px (actual: ${hudCheck.exitDims.w}x${hudCheck.exitDims.h})`);
  assert.ok(hudCheck.instrDims.w > 200,
    `El bounding box del instruction debe tener ancho > 200px (actual: ${hudCheck.instrDims.w}px)`);
  assert.ok(hudCheck.instrText.includes('Toca'),
    `El texto del instruction debe contener "Toca" (actual: "${hudCheck.instrText}")`);

  // A-117B: la pausa mantiene el portal protegido y conserva sus acciones
  // de exportacion/borrado fuera del HUD infantil.
  await page.tap('#btnPauseGame');
  await page.waitForSelector('#modalGamePause.show');
  assert.ok(await page.$('#btnSupervisorGate'), 'El portal supervisor debe permanecer protegido durante la pausa');
  assert.ok(await page.$('#btnExportDataJson'), 'La accion JSON debe existir en el DOM protegido');
  assert.ok(await page.$('#btnExportDataCsv'), 'La accion CSV debe existir en el DOM protegido');
  assert.ok(await page.$('#btnClearLocalData'), 'La accion de borrado debe existir en el DOM protegido');
  const exportContract = await page.evaluate(async () => {
    const result = await window.StorageRepository.exportData('json');
    return { ok: result.ok, valid: window.StorageRepository.importData(result.content).ok };
  });
  assert.deepEqual(exportContract, { ok: true, valid: true });
  await page.tap('#btnResumePause');
  await page.waitForFunction(() => !document.getElementById('modalGamePause')?.classList.contains('show'));

  await screenshot(page, SCREENSHOTS.game);

  const frameMetrics = await page.evaluate(() => new Promise((resolve) => {
    const samples = [];
    let previous = performance.now();
    function sample(now) {
      samples.push(now - previous);
      previous = now;
      if (samples.length < 121) {
        requestAnimationFrame(sample);
        return;
      }
      const intervals = samples.slice(1);
      const sorted = [...intervals].sort((a, b) => a - b);
      const meanMs = intervals.reduce((sum, value) => sum + value, 0) / intervals.length;
      resolve({
        sample: 'Chrome headless de escritorio; no sustituye la tablet física',
        frames: intervals.length,
        meanFrameMs: Number(meanMs.toFixed(2)),
        p95FrameMs: Number(sorted[Math.floor(sorted.length * 0.95)].toFixed(2)),
        maxFrameMs: Number(Math.max(...intervals).toFixed(2)),
        estimatedFps: Number((1000 / meanMs).toFixed(1))
      });
    }
    requestAnimationFrame(sample);
  }));
  assert.ok(frameMetrics.meanFrameMs < 25, `Frametime medio excesivo: ${frameMetrics.meanFrameMs} ms`);
  assert.ok(frameMetrics.p95FrameMs < 35, `P95 de frametime excesivo: ${frameMetrics.p95FrameMs} ms`);
  fs.writeFileSync(path.join(RUN_DIR, PERFORMANCE_REPORT), `${JSON.stringify(frameMetrics, null, 2)}\n`);

  // La meta se reduce solo dentro de esta ejecucion de QA. La captura se
  // realiza mediante la entrada publica de teclado y el motor real.
  await page.evaluate(() => {
    whaleGame.levelConfig.targetGoal = 1;
  });
  const completionDeadline = Date.now() + 12_000;
  while (Date.now() < completionDeadline) {
    await page.keyboard.press('Space');
    const complete = await page.$eval('#modalLevelComplete', (modal) => modal.classList.contains('show'));
    if (complete) break;
    await new Promise((resolve) => setTimeout(resolve, 180));
  }
  await page.waitForSelector('#modalLevelComplete.show', { timeout: 3000 });
  await screenshot(page, SCREENSHOTS.result);

  await page.tap('#btnLevelExitToMap');
  await waitForActiveScreen(page, 'screen-map');
  await screenshot(page, SCREENSHOTS.returned);

  await page.setViewport({ width: 1024, height: 768, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  await new Promise((resolve) => setTimeout(resolve, 400));
  assert.equal(await page.$eval('#portrait-barrier', (el) => getComputedStyle(el).display), 'none');
  const compactMapGeometry = await page.evaluate(() => {
    const cards = [...document.querySelectorAll('#screen-map .station-card')].map((card) => {
      const rect = card.getBoundingClientRect();
      return { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom };
    });
    const overlaps = cards.some((a, index) => cards.slice(index + 1).some((b) =>
      a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top));
    const outOfBounds = cards.some((rect) => rect.left < 0 || rect.top < 0 || rect.right > innerWidth || rect.bottom > innerHeight);
    return {
      count: cards.length,
      overlaps,
      outOfBounds,
      stars: document.getElementById('mapStars')?.textContent || ''
    };
  });
  assert.equal(compactMapGeometry.count, 4, 'El mapa compacto debe mostrar las cuatro estaciones');
  assert.equal(compactMapGeometry.overlaps, false, 'Las tarjetas de estaciones no deben solaparse en 1024x768');
  assert.equal(compactMapGeometry.outOfBounds, false, 'Las tarjetas de estaciones deben quedar dentro del viewport');
  assert.match(compactMapGeometry.stars, /Estrellas/);
  await screenshot(page, SCREENSHOTS.compact);

  await page.setViewport({ width: 768, height: 1024, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  await new Promise((resolve) => setTimeout(resolve, 400));
  assert.equal(await page.$eval('#portrait-barrier', (el) => getComputedStyle(el).display), 'flex');
  assert.equal(await page.$eval('#app-viewport', (el) => getComputedStyle(el).display), 'none');
  await screenshot(page, SCREENSHOTS.portrait);

  await page.setViewport({ width: 1280, height: 800, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.setOfflineMode(true);
  const offlineResponse = await page.reload({ waitUntil: 'domcontentloaded' });
  assert.ok(offlineResponse === null || offlineResponse.ok(), 'La recarga offline del shell fallo');
  await page.waitForSelector('#app-viewport');
  await page.setOfflineMode(false);

  assert.deepEqual(runtimeErrors, [], `Errores de navegador:\n${runtimeErrors.join('\n')}`);
  for (const name of Object.values(SCREENSHOTS)) {
    const stagedScreenshot = path.join(RUN_DIR, name);
    assert.ok(fs.existsSync(stagedScreenshot), `Falta evidencia real: ${name}`);
    fs.copyFileSync(stagedScreenshot, path.join(ARTIFACTS_DIR, name));
  }
  fs.copyFileSync(path.join(RUN_DIR, PERFORMANCE_REPORT), path.join(ARTIFACTS_DIR, PERFORMANCE_REPORT));

  console.log(`[E2E PASS] Flujo táctil real, resultado, retorno, responsive y offline validados con ${path.basename(executablePath)}.`);
  console.log(`[PERF DESKTOP] ${frameMetrics.estimatedFps} FPS estimados; media ${frameMetrics.meanFrameMs} ms; p95 ${frameMetrics.p95FrameMs} ms.`);
} finally {
  if (browser) await browser.close();
  await closeServer(server);
  if (fs.existsSync(RUN_DIR)) fs.rmSync(RUN_DIR, { recursive: true, force: true });
}

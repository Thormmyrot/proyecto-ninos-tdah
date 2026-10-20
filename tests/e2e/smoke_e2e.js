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
const RESPONSIVE_MATRIX_REPORT = 'responsive_matrix.json';
const PORT = 8089;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const SCREENSHOTS = {
  splash: 'ux_01_splash_1280x800.png',
  login: 'ux_02_login_1280x800.png',
  narrative: 'ux_03_narrative_1280x800.png',
  map: 'ux_04_map_1280x800.png',
  game: 'ux_05_whale_game_1280x800.png',
  result: 'ux_06_result_1280x800.png',
  returned: 'ux_07_return_to_map_1280x800.png',
  compact: 'ux_08_compact_1024x768.png',
  portrait: 'ux_09_portrait_barrier_768x1024.png',
  pause: 'ux_10_pause_1280x800.png',
  calibration: 'ux_11_calibration_1280x800.png'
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

async function waitForDownload(dir, pattern, timeoutMs = 6000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (fs.existsSync(dir)) {
      const files = fs.readdirSync(dir);
      const match = files.find((f) => pattern.test(f) && !f.endsWith('.crdownload') && !f.endsWith('.tmp'));
      if (match) {
        const fullPath = path.join(dir, match);
        const stats = fs.statSync(fullPath);
        if (stats.size > 0) return fullPath;
      }
    }
    await new Promise((resolve) => setTimeout(resolve, 150));
  }
  throw new Error(`Timeout esperando descarga que coincida con ${pattern} en ${dir}`);
}

async function dispatchCanvasPointer(page, clientX, clientY) {
  return page.evaluate(({ x, y }) => {
    const canvas = document.getElementById('whale-game-canvas');
    if (!canvas) throw new Error('Elemento #whale-game-canvas no encontrado en el DOM');
    const event = new PointerEvent('pointerdown', {
      clientX: Math.round(x),
      clientY: Math.round(y),
      bubbles: true,
      cancelable: true,
      pointerType: 'touch',
      isPrimary: true
    });
    canvas.dispatchEvent(event);
  }, { x: clientX, y: clientY });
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
  assert.match(resSW.body, /neuroaventura-shell-v1\.0\.[78]/);
  assert.match(resSW.body, /aquarium_game_model\.js/);
  assert.match(resSW.body, /aquarium_game_coordinator\.js/);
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
      secondaryInHud: ['btnOpenJournalHUD', 'btnToggleAudio', 'btnExitGameToMap'].some((id) => hud?.querySelector(`#${id}`)),
      instrDims: getDims(instrEl),
      instrText: instrEl ? (instrEl.textContent || '') : ''
    };
  });
  assert.equal(hudCheck.hasCalibInHud, false, 'El HUD infantil no debe exponer el boton de calibracion');
  assert.equal(hudCheck.badgeTagName, 'DIV', 'El badge de nivel debe ser un DIV informativo');
  assert.equal(hudCheck.hasPause, true, 'El boton de pausa infantil debe estar presente');
  assert.ok(hudCheck.pauseDims.h >= 48 && hudCheck.pauseDims.w >= 48,
    `Touch target de pausa debe ser >= 48x48px (actual: ${hudCheck.pauseDims.w}x${hudCheck.pauseDims.h})`);
  assert.equal(hudCheck.secondaryInHud, false, 'Diario, audio y salir no deben estar en el HUD durante gameplay');
  assert.ok(hudCheck.instrDims.w > 200,
    `El bounding box del instruction debe tener ancho > 200px (actual: ${hudCheck.instrDims.w}px)`);
  assert.ok(hudCheck.instrText.includes('Toca'),
    `El texto del instruction debe contener "Toca" (actual: "${hudCheck.instrText}")`);

  // A-117B / A-117C: portal supervisor protegido, validación de gesto anti-infantil,
  // desbloqueo mantenido de 2 segundos, descarga real JSON/CSV y restauración segura.
  await page.tap('#btnPauseGame');
  await page.waitForSelector('#modalGamePause.show');
  await new Promise((resolve) => setTimeout(resolve, 400));
  await screenshot(page, SCREENSHOTS.pause);

  const pauseControls = await page.evaluate(() => ['btnOpenJournalHUD', 'btnToggleAudio', 'btnExitPauseToMap'].map((id) => {
    const el = document.getElementById(id);
    const r = el?.getBoundingClientRect();
    return { id, width: r?.width || 0, height: r?.height || 0 };
  }));
  pauseControls.forEach((control) => assert.ok(control.width >= 48 && control.height >= 48,
    `Control ${control.id} debe estar disponible en pausa con target >=48px (medido ${control.width}x${control.height})`));

  // 1. Estado inicial protegido: el botón del portal debe estar visible y las acciones ocultas
  const gateInit = await page.evaluate(() => {
    const btn = document.getElementById('btnSupervisorGate');
    const panel = document.getElementById('supervisorActionsPanel');
    return {
      gateExists: !!btn,
      gateVisible: btn ? getComputedStyle(btn).display !== 'none' : false,
      panelUnlocked: panel ? panel.classList.contains('unlocked') : false,
      panelVisible: panel ? getComputedStyle(panel).display !== 'none' : false
    };
  });
  assert.equal(gateInit.gateExists, true, 'El portal supervisor debe existir en el modal de pausa');
  assert.equal(gateInit.gateVisible, true, 'El botón de acceso supervisor debe estar visible inicialmente');
  assert.equal(gateInit.panelUnlocked, false, 'El panel de acciones supervisor debe iniciar bloqueado');
  assert.equal(gateInit.panelVisible, false, 'Las acciones supervisor no deben ser visibles para el niño');

  // 2. Intento de toque infantil accidental (<2s): debe abortar sin desbloquear el portal
  await page.evaluate(() => {
    const btn = document.getElementById('btnSupervisorGate');
    btn.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true }));
  });
  const isHolding = await page.$eval('#btnSupervisorGate', (btn) => btn.classList.contains('holding'));
  assert.equal(isHolding, true, 'El botón supervisor debe reflejar clase holding durante la pulsación');
  await new Promise((resolve) => setTimeout(resolve, 300));
  await page.evaluate(() => {
    const btn = document.getElementById('btnSupervisorGate');
    btn.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, cancelable: true }));
  });
  const gateAfterShortTap = await page.evaluate(() => {
    const btn = document.getElementById('btnSupervisorGate');
    const panel = document.getElementById('supervisorActionsPanel');
    return {
      holding: btn.classList.contains('holding'),
      gateVisible: getComputedStyle(btn).display !== 'none',
      panelUnlocked: panel.classList.contains('unlocked'),
      panelVisible: getComputedStyle(panel).display !== 'none'
    };
  });
  assert.equal(gateAfterShortTap.holding, false, 'La clase holding debe eliminarse tras soltar antes de tiempo');
  assert.equal(gateAfterShortTap.gateVisible, true, 'El botón del gate debe seguir visible tras toque corto');
  assert.equal(gateAfterShortTap.panelUnlocked, false, 'Toque corto accidental (<2s) no debe desbloquear el panel');
  assert.equal(gateAfterShortTap.panelVisible, false, 'El panel debe seguir oculto tras toque corto');

  // 3. Gesto supervisor completo (pulsación mantenida >= 2000 ms)
  const downloadDir = path.join(RUN_DIR, 'downloads');
  fs.mkdirSync(downloadDir, { recursive: true });
  const cdpSession = await page.target().createCDPSession();
  await cdpSession.send('Page.setDownloadBehavior', {
    behavior: 'allow',
    downloadPath: downloadDir
  });

  await page.evaluate(() => {
    const btn = document.getElementById('btnSupervisorGate');
    btn.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true }));
  });
  await new Promise((resolve) => setTimeout(resolve, 2200));
  await page.evaluate(() => {
    const btn = document.getElementById('btnSupervisorGate');
    btn.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, cancelable: true }));
  });

  const gateAfterFullHold = await page.evaluate(() => {
    const btn = document.getElementById('btnSupervisorGate');
    const panel = document.getElementById('supervisorActionsPanel');
    return {
      gateVisible: getComputedStyle(btn).display !== 'none',
      panelUnlocked: panel.classList.contains('unlocked'),
      panelVisible: getComputedStyle(panel).display === 'flex'
    };
  });
  assert.equal(gateAfterFullHold.gateVisible, false, 'El botón de acceso supervisor debe ocultarse tras desbloqueo');
  assert.equal(gateAfterFullHold.panelUnlocked, true, 'El panel supervisor debe tener clase unlocked tras gesto completo');
  assert.equal(gateAfterFullHold.panelVisible, true, 'El panel supervisor debe desplegarse como flex tras gesto completo');

  await page.tap('#btnOpenCalibration');
  await page.waitForSelector('#modalCalibrationPanel.show');
  await new Promise((resolve) => setTimeout(resolve, 450));
  const calibrationScroll = await page.$eval('#modalCalibrationPanel .calibration-modal-card', (el) => ({
    scrollHeight: el.scrollHeight,
    clientHeight: el.clientHeight,
    overflowY: getComputedStyle(el).overflowY
  }));
  assert.equal(calibrationScroll.overflowY, 'auto', 'La calibracion debe conservar scroll vertical natural');
  assert.ok(calibrationScroll.scrollHeight >= calibrationScroll.clientHeight,
    'La calibracion debe exponer un panel medible y desplazable cuando el viewport lo exige');
  await screenshot(page, SCREENSHOTS.calibration);
  await page.tap('#btnCloseCalibration');
  await page.waitForFunction(() => !document.getElementById('modalCalibrationPanel')?.classList.contains('show'));

  // 4. Descarga JSON y CSV mediante pulsación en los botones del portal
  await page.tap('#btnExportDataJson');
  const jsonFilePath = await waitForDownload(downloadDir, /^neuroaventura-export-.*\.json$/);
  const jsonContentRaw = fs.readFileSync(jsonFilePath, 'utf8');
  const jsonPayload = JSON.parse(jsonContentRaw);
  assert.equal(jsonPayload.schemaVersion, 'neuroaventura.export.v1');
  assert.equal(jsonPayload.retentionPolicy.automaticDeletion, false);
  assert.equal(jsonPayload.retentionPolicy.supervisorDeletion, true);
  assert.ok(Array.isArray(jsonPayload.sessions));
  assert.ok(Array.isArray(jsonPayload.events));
  assert.doesNotMatch(jsonContentRaw, /Mateo|Sofía|Lucas|Valentina|Carlos|Camila/i, 'Exportación JSON no debe contener PII');

  const exportValidation = await page.evaluate((payload) => {
    return window.StorageRepository.validateExport(payload);
  }, jsonPayload);
  assert.equal(exportValidation.ok, true, 'Payload JSON descargado debe ser validable por StorageRepository');

  await page.tap('#btnExportDataCsv');
  const csvFilePath = await waitForDownload(downloadDir, /^neuroaventura-export-.*\.csv$/);
  const csvContentRaw = fs.readFileSync(csvFilePath, 'utf8');
  assert.match(csvContentRaw, /^eventId,sessionId,anonChildId,level,stimulus,outcome,rawReactionTimeMs,onsetObservedAt,recordedAt/);
  const csvRows = csvContentRaw.trim().split('\n').slice(1).filter(Boolean);
  csvRows.forEach((row, idx) => {
    assert.match(row, /^"([^"]|"")*"(,"([^"]|"")*")*$/, `Fila ${idx + 1} debe usar celdas CSV escapadas: ${row}`);
  });
  assert.doesNotMatch(csvContentRaw, /Mateo|Sofía|Lucas|Valentina|Carlos|Camila/i, 'Exportación CSV no debe contener PII');

  // 5. Verificación de re-bloqueo seguro: al reanudar y volver a pausar, el portal debe estar bloqueado
  await page.tap('#btnResumePause');
  await page.waitForFunction(() => !document.getElementById('modalGamePause')?.classList.contains('show'));

  await page.tap('#btnPauseGame');
  await page.waitForSelector('#modalGamePause.show');
  const stateRelocked = await page.evaluate(() => {
    const btn = document.getElementById('btnSupervisorGate');
    const panel = document.getElementById('supervisorActionsPanel');
    return {
      gateVisible: getComputedStyle(btn).display !== 'none',
      panelUnlocked: panel.classList.contains('unlocked'),
      panelVisible: getComputedStyle(panel).display !== 'none'
    };
  });
  assert.equal(stateRelocked.gateVisible, true, 'Al pausar de nuevo, el botón supervisor debe volver a estar bloqueado');
  assert.equal(stateRelocked.panelUnlocked, false, 'Al pausar de nuevo, el panel debe estar bloqueado');
  assert.equal(stateRelocked.panelVisible, false, 'Al pausar de nuevo, las acciones supervisor no deben ser visibles');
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
        sample: 'Chrome headless de escritorio con PointerEvent simulados; no sustituye la tablet física ni tacto físico real',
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

  // A-115: Sustituir atajos de teclado y reducción artificial de meta por la API de QA
  // explícita y eventos PointerEvent simulados sobre coordenadas reales del canvas (no tacto físico).
  // Se validan los cuatro outcomes clínicos: EMPTY_TAP, COMMISSION, OMISSION y HIT,
  // y se completa el nivel 1 con su targetGoal normal (5 fotos, sin reducción artificial).
  const initialMetrics = await page.evaluate(() => {
    const qa = window.whaleGame?.qa || window.getWhaleGameQA?.();
    return qa ? qa.getMetrics() : null;
  });
  assert.ok(initialMetrics, 'El seam explícito de QA debe estar disponible en window.whaleGame.qa');
  assert.equal(initialMetrics.currentLevel, 1, 'Debe iniciar en Nivel 1');
  assert.equal(initialMetrics.targetGoal, 5, 'El Nivel 1 debe conservar su targetGoal normal de 5 fotos (sin reducción artificial)');
  assert.equal(initialMetrics.totalHits, 0, 'No debe tener aciertos iniciales');
  assert.equal(initialMetrics.commissions, 0, 'No debe tener comisiones iniciales');
  assert.ok(
    Number.isInteger(initialMetrics.omissions) && initialMetrics.omissions >= 0,
    'Las omisiones naturales previas al seam deben conservar un contador válido'
  );

  // 1. Escenario EMPTY_TAP: evento PointerEvent simulado sobre coordenadas reales de agua vacía en el canvas
  const emptyCoords = await page.evaluate(() => {
    return window.whaleGame.qa.getInteractiveTargets().emptyWater;
  });
  assert.ok(emptyCoords && typeof emptyCoords.clientX === 'number', 'Debe obtener coordenadas cliente válidas para agua vacía');
  await dispatchCanvasPointer(page, emptyCoords.clientX, emptyCoords.clientY);
  await new Promise((resolve) => setTimeout(resolve, 250));

  const afterEmptyMetrics = await page.evaluate(() => window.whaleGame.qa.getMetrics());
  assert.equal(afterEmptyMetrics.totalHits, 0, 'EMPTY_TAP no debe incrementar aciertos');
  assert.equal(afterEmptyMetrics.commissions, 0, 'EMPTY_TAP no debe incrementar comisiones');
  assert.equal(afterEmptyMetrics.calmStreak, 0, 'EMPTY_TAP debe reiniciar la racha de calma a 0');

  // 2. Escenario COMMISSION: spawn de distractor No-Go ('booby') y PointerEvent simulado sobre sus coordenadas reales
  const distractorTarget = await page.evaluate(() => {
    return window.whaleGame.qa.spawnDistractor('booby', { immediate: true });
  });
  assert.ok(distractorTarget && typeof distractorTarget.clientX === 'number', 'Debe generar distractor No-Go con coordenadas reales');
  await dispatchCanvasPointer(page, distractorTarget.clientX, distractorTarget.clientY);
  await new Promise((resolve) => setTimeout(resolve, 300));

  const afterCommissionMetrics = await page.evaluate(() => window.whaleGame.qa.getMetrics());
  assert.equal(afterCommissionMetrics.commissions, 1, 'COMMISSION debe registrar exactamente 1 comisión tras tocar distractor');
  assert.equal(afterCommissionMetrics.calmStreak, 0, 'COMMISSION debe reiniciar la racha de calma a 0');

  // 3. Escenario OMISSION: ballena Go no capturada que se sumerge y registra omisión en telemetría
  const omissionBaseline = afterCommissionMetrics.omissions;
  await page.evaluate(() => {
    window.whaleGame.qa.simulateOmission();
  });
  await new Promise((resolve) => setTimeout(resolve, 250));

  const afterOmissionMetrics = await page.evaluate(() => window.whaleGame.qa.getMetrics());
  assert.ok(afterOmissionMetrics.omissions >= omissionBaseline + 1, 'OMISSION debe registrar al menos una omisión al sumergirse sin captura');
  assert.equal(afterOmissionMetrics.calmStreak, 0, 'OMISSION debe reiniciar la racha de calma a 0');

  // 4. Escenario HIT y superación de nivel con su targetGoal normal (5 fotos en Nivel 1)
  // Cada disparo es un evento PointerEvent simulado sobre las coordenadas reales (clientX, clientY) de una ballena activa
  const requiredPhotos = initialMetrics.targetGoal; // 5 fotos normales
  assert.equal(requiredPhotos, 5, 'Nivel 1 exige exactamente 5 fotos normales');

  for (let photoIndex = 1; photoIndex <= requiredPhotos; photoIndex++) {
    const whaleTarget = await page.evaluate(() => {
      const qa = window.whaleGame.qa;
      let interactive = qa.getInteractiveTargets().whales.find(w => w.isInteractive);
      if (!interactive) {
        qa.spawnWhale({ immediate: true });
        interactive = qa.getInteractiveTargets().whales.find(w => w.isInteractive);
      }
      return interactive;
    });
    assert.ok(whaleTarget && typeof whaleTarget.clientX === 'number', `Debe existir ballena interactiva para la foto ${photoIndex}`);

    // Disparar evento PointerEvent simulado en el canvas sobre las coordenadas reales de la ballena
    await dispatchCanvasPointer(page, whaleTarget.clientX, whaleTarget.clientY);
    await new Promise((resolve) => setTimeout(resolve, 350));

    const currentMetrics = await page.evaluate(() => window.whaleGame.qa.getMetrics());
    assert.equal(currentMetrics.levelPhotos, photoIndex, `Fotos acumuladas deben ser ${photoIndex}`);
    assert.equal(currentMetrics.totalHits, photoIndex, `Aciertos acumulados deben ser ${photoIndex}`);
  }

  // Esperar a que el motor dispare la victoria y despliegue el modal de nivel completado
  await page.waitForSelector('#modalLevelComplete.show', { timeout: 4500 });
  const completeStats = await page.evaluate(() => {
    const modal = document.getElementById('modalLevelComplete');
    const photosText = document.getElementById('levelCompletePhotos')?.textContent || '';
    const scoreText = document.getElementById('levelCompleteScore')?.textContent || '';
    return {
      shown: modal?.classList.contains('show'),
      photosText,
      scoreText,
      metrics: window.whaleGame.qa.getMetrics()
    };
  });
  assert.equal(completeStats.shown, true, 'El modal de nivel completado debe desplegarse tras alcanzar la meta normal');
  assert.equal(completeStats.metrics.isLevelWon, true, 'isLevelWon debe ser true al completar el nivel');
  assert.equal(completeStats.metrics.levelPhotos, 5, 'Nivel 1 completado exactamente con sus 5 fotos normales');
  assert.equal(completeStats.metrics.totalHits, 5, '5 aciertos registrados');
  assert.equal(completeStats.metrics.commissions, 1, '1 comisión registrada');
  assert.ok(completeStats.metrics.omissions >= omissionBaseline + 1, 'Al menos 1 omisión registrada');
  assert.match(completeStats.photosText, /5\s*\/\s*5/, 'El modal debe mostrar 5 / 5 fotos normales');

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

  // A-114: matriz landscape adicional con DPR, safe-area, canvas lógico y HUD.
  const responsiveMatrix = [];
  for (const matrixCase of [
    { width: 1920, height: 1200, dpr: 1 },
    { width: 2560, height: 1600, dpr: 1 },
    { width: 2460, height: 1080, dpr: 2 }
  ]) {
    await page.setViewport({ width: matrixCase.width, height: matrixCase.height, deviceScaleFactor: matrixCase.dpr, isMobile: true, hasTouch: true });
    await new Promise((resolve) => setTimeout(resolve, 350));
    assert.equal(await page.$eval('#portrait-barrier', (el) => getComputedStyle(el).display), 'none', `${matrixCase.width}x${matrixCase.height} debe permanecer en landscape`);
    const mapLayout = await page.evaluate(() => {
      const cards = [...document.querySelectorAll('#screen-map .station-card')].map((card) => {
        const rect = card.getBoundingClientRect();
        return { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom };
      });
      const overlaps = cards.some((a, index) => cards.slice(index + 1).some((b) =>
        a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top));
      return {
        count: cards.length,
        overlaps,
        outOfBounds: cards.some((r) => r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight)
      };
    });
    assert.equal(mapLayout.count, 4, `Mapa completo en ${matrixCase.width}x${matrixCase.height}`);
    assert.equal(mapLayout.overlaps, false, `Mapa sin solapamientos en ${matrixCase.width}x${matrixCase.height}`);
    assert.equal(mapLayout.outOfBounds, false, `Mapa dentro del viewport en ${matrixCase.width}x${matrixCase.height}`);

    await page.tap('#station-1');
    await waitForActiveScreen(page, 'screen-game-whale');
    await page.waitForFunction(() => {
      const canvas = document.getElementById('whale-game-canvas');
      return canvas && canvas.width > 0 && canvas.height > 0;
    });
    const gameLayout = await page.evaluate(() => {
      const canvas = document.getElementById('whale-game-canvas');
      const rect = canvas.getBoundingClientRect();
      const controls = [...document.querySelectorAll('#screen-game-whale button, #screen-game-whale [role="button"]')];
      return {
        canvasRect: { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom, width: rect.width, height: rect.height },
        backing: { width: canvas.width, height: canvas.height },
        reportedDpr: window.devicePixelRatio,
        touchTargets: controls.map((el) => { const r = el.getBoundingClientRect(); return { id: el.id, width: r.width, height: r.height }; })
      };
    });
    assert.ok(gameLayout.canvasRect.width > 0 && gameLayout.canvasRect.height > 0, `Canvas visible en ${matrixCase.width}x${matrixCase.height}`);
    assert.ok(gameLayout.canvasRect.left >= 0 && gameLayout.canvasRect.top >= 0 && gameLayout.canvasRect.right <= matrixCase.width && gameLayout.canvasRect.bottom <= matrixCase.height,
      `Canvas dentro del viewport en ${matrixCase.width}x${matrixCase.height}`);
    assert.ok(gameLayout.backing.width >= Math.round(gameLayout.canvasRect.width * gameLayout.reportedDpr) &&
      gameLayout.backing.height >= Math.round(gameLayout.canvasRect.height * gameLayout.reportedDpr),
      `Backing DPR coherente en ${matrixCase.width}x${matrixCase.height} (dpr=${gameLayout.reportedDpr})`);
    assert.ok(gameLayout.touchTargets.every((target) => target.width >= 48 && target.height >= 48), `Targets >=48px en ${matrixCase.width}x${matrixCase.height}`);
    responsiveMatrix.push({ ...matrixCase, mapLayout, gameLayout });
    await page.tap('#btnPauseGame');
    await page.waitForSelector('#modalGamePause.show');
    await page.tap('#btnExitPauseToMap');
    await waitForActiveScreen(page, 'screen-map');
  }
  fs.writeFileSync(path.join(RUN_DIR, RESPONSIVE_MATRIX_REPORT), `${JSON.stringify(responsiveMatrix, null, 2)}\n`);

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
  fs.copyFileSync(path.join(RUN_DIR, RESPONSIVE_MATRIX_REPORT), path.join(ARTIFACTS_DIR, RESPONSIVE_MATRIX_REPORT));

  console.log(`[E2E PASS] Flujo responsive/offline, interacción de gameplay y gesto supervisor mediante eventos PointerEvent simulados sobre coordenadas reales del canvas (no tacto físico), con cobertura de HIT, COMMISSION, OMISSION, EMPTY_TAP y nivel 1 completado con su targetGoal normal (5 fotos) validados con ${path.basename(executablePath)}.`);
  console.log(`[PERF DESKTOP] ${frameMetrics.estimatedFps} FPS estimados; media ${frameMetrics.meanFrameMs} ms; p95 ${frameMetrics.p95FrameMs} ms.`);
} finally {
  if (browser) await browser.close();
  await closeServer(server);
  if (fs.existsSync(RUN_DIR)) fs.rmSync(RUN_DIR, { recursive: true, force: true });
}

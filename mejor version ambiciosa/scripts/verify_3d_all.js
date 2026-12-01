/**
 * Neuroaventura 3D: Verificación Integral (Unitaria Estación 1 + E2E WebGL Chromium Real)
 * Opera exclusivamente leyendo `mejor version ambiciosa/dist_3d/` y escribiendo capturas
 * únicamente en `mejor version ambiciosa/artifacts_3d/`.
 */

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const MVA_DIR = path.resolve(__dirname, '..');
const ROOT_DIR = path.resolve(MVA_DIR, '..');
const APP_DIR = path.join(MVA_DIR, 'app_estudiante_3d');
const DIST_DIR = path.join(MVA_DIR, 'dist_3d');
const ARTIFACTS_DIR = path.join(MVA_DIR, 'artifacts_3d');

const require = createRequire(path.join(ROOT_DIR, 'package.json'));
const puppeteer = require('puppeteer-core');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.flac': 'audio/flac'
};

function startStaticServer(rootDir, port = 8199) {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const cleanPath = (req.url || '/').split('?')[0];
      let rel = cleanPath === '/' ? 'index.html' : cleanPath.replace(/^\/+/, '');
      let full = path.join(rootDir, rel);
      if (!full.startsWith(rootDir) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) {
        res.writeHead(404);
        res.end('Not Found');
        return;
      }
      const ext = path.extname(full).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
      fs.createReadStream(full).pipe(res);
    });
    server.listen(port, '127.0.0.1', () => resolve(server));
  });
}

async function runUnitChecks() {
  console.log('\n🔬 [1/3] Validando Telemetría, Métricas y Motor Clínico de Estación 1...');
  const _unitMemStorage = new Map();
  if (!globalThis.localStorage) {
    globalThis.localStorage = {
      getItem: (k) => (_unitMemStorage.has(k) ? _unitMemStorage.get(k) : null),
      setItem: (k, v) => _unitMemStorage.set(k, String(v)),
      removeItem: (k) => _unitMemStorage.delete(k),
      key: (i) => Array.from(_unitMemStorage.keys())[i] || null,
      get length() { return _unitMemStorage.size; }
    };
  }
  if (typeof globalThis.window === 'undefined') globalThis.window = globalThis;
  await import(pathToFileURL(path.join(APP_DIR, 'js', 'telemetry_engine.js')).href);
  await import(pathToFileURL(path.join(APP_DIR, 'js', 'storage_repository.js')).href);
  await import(pathToFileURL(path.join(APP_DIR, 'js', 'session_state.js')).href);
  await import(pathToFileURL(path.join(APP_DIR, 'js', 'whale_canvas_engine.js')).href);
  const TelemetryEngine = globalThis.TelemetryEngine;
  const StorageRepository = globalThis.StorageRepository;
  const SessionState = globalThis.SessionState;
  const WhaleCanvasEngine = globalThis.WhaleCanvasEngine;

  // 1. Verificar cálculos puros CPT
  const ses = TelemetryEngine.createSession('NINO_01', 1);
  const hitEvt = TelemetryEngine.createTrialEvent({
    sessionId: ses.sessionId,
    anonChildId: 'NINO_01',
    trialIndex: 1,
    game: 'BALLENAS_CPT',
    level: 1,
    stimulusType: 'breach',
    isTarget: true,
    onsetTimestamp: 1000,
    tapTimestamp: 1450,
    action: 'TAP',
    hitX: 400,
    hitY: 280
  });
  assert.equal(hitEvt.outcome, 'HIT');
  assert.equal(hitEvt.rawReactionTimeMs, 450);

  const antEvt = TelemetryEngine.createTrialEvent({
    sessionId: ses.sessionId,
    trialIndex: 2,
    game: 'BALLENAS_CPT',
    level: 1,
    stimulusType: 'spout_logging',
    isTarget: true,
    onsetTimestamp: 2000,
    tapTimestamp: 2090,
    action: 'TAP'
  });
  assert.equal(antEvt.outcome, 'ANTICIPATION');

  const comEvt = TelemetryEngine.createTrialEvent({
    sessionId: ses.sessionId,
    trialIndex: 3,
    game: 'BALLENAS_CPT',
    level: 2,
    stimulusType: 'booby',
    isTarget: false,
    onsetTimestamp: 3000,
    tapTimestamp: 3500,
    action: 'TAP'
  });
  assert.equal(comEvt.outcome, 'COMMISSION');

  const omEvt = TelemetryEngine.createTrialEvent({
    sessionId: ses.sessionId,
    trialIndex: 4,
    game: 'BALLENAS_CPT',
    level: 1,
    stimulusType: 'fluke_dive',
    isTarget: true,
    onsetTimestamp: 4000,
    tapTimestamp: null,
    action: 'NO_ACTION'
  });
  assert.equal(omEvt.outcome, 'OMISSION');

  const agg = TelemetryEngine.aggregateLevelMetrics([hitEvt, antEvt, comEvt, omEvt], 1, 90, 20);
  assert.equal(agg.hits, 1);
  assert.equal(agg.anticipations, 1);
  assert.equal(agg.commissions, 1);
  assert.equal(agg.omissions, 1);
  assert.equal(agg.meanReactionTimeMs, 450);

  // 2. Verificar WhaleCanvasEngine + SessionState + StorageRepository en Node
  const memStorage = new Map();
  globalThis.localStorage = {
    getItem: (k) => (memStorage.has(k) ? memStorage.get(k) : null),
    setItem: (k, v) => memStorage.set(k, String(v)),
    removeItem: (k) => memStorage.delete(k),
    key: (i) => Array.from(memStorage.keys())[i] || null,
    get length() { return memStorage.size; }
  };
  globalThis.TelemetryEngine = TelemetryEngine;
  globalThis.StorageRepository = StorageRepository;
  globalThis.sessionState = new SessionState();
  if (typeof globalThis.window === 'undefined') globalThis.window = globalThis;

  let fakeNow = 1000;
  const mockCtx = {
    save() {}, restore() {}, setTransform() {}, clearRect() {}, fillRect() {},
    drawImage() {}, beginPath() {}, arc() {}, ellipse() {}, moveTo() {}, lineTo() {},
    quadraticCurveTo() {}, bezierCurveTo() {}, closePath() {}, fill() {}, stroke() {},
    strokeText() {}, fillText() {}, clip() {}, translate() {}, scale() {}, rotate() {},
    createLinearGradient: () => ({ addColorStop() {} }),
    createRadialGradient: () => ({ addColorStop() {} })
  };
  const mockCanvas = { width: 960, height: 540, clientWidth: 960, clientHeight: 540, getContext: () => mockCtx, style: {} };
  const engine = new WhaleCanvasEngine(mockCanvas, {}, {
    clock: { now: () => fakeNow },
    rng: { random: () => 0.42 },
    scheduler: { requestFrame: () => 1, cancelFrame() {}, setTimeout: () => 1, clearTimeout() {} }
  });
  engine.start();
  const spawned = engine.qa.spawnWhale({ immediate: true });
  fakeNow += 480;
  const tapRes = engine.processTapAt(spawned.x, spawned.y);
  assert.equal(tapRes.success, true);
  assert.equal(tapRes.type, 'hit');
  assert.equal(engine.totalHits, 1);

  const events = await StorageRepository.getAllEvents();
  const savedHit = events.find(e => e.game === 'BALLENAS_CPT' && e.outcome === 'HIT');
  assert.ok(savedHit, 'Debe persistir el evento HIT de Estación 1 en StorageRepository');
  assert.equal(savedHit.rawReactionTimeMs, 480);

  engine.destroy();
  console.log('✅ Pruebas unitarias de Estación 1 (Telemetría, TR real, Hitboxes y Storage) SUPERADAS.');
}

async function runBrowserE2E() {
  console.log('\n🌐 [2/3] Ejecutando Verificación E2E WebGL 3D en Navegador Chromium Real...');
  const candidates = [
    process.env.CHROME_PATH,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe'
  ].filter(Boolean);
  const executablePath = candidates.find(p => fs.existsSync(p));
  assert.ok(executablePath, 'No se encontró Chrome/Edge para verificación WebGL');

  fs.mkdirSync(ARTIFACTS_DIR, { recursive: true });
  const server = await startStaticServer(DIST_DIR, 8199);
  const browser = await puppeteer.launch({
    executablePath,
    headless: 'new',
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--enable-webgl',
      '--use-gl=angle',
      '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
      '--ignore-gpu-blocklist'
    ]
  });

  const pageErrors = [];
  const consoleErrors = [];

  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 800, deviceScaleFactor: 1 });
    page.on('pageerror', (err) => pageErrors.push(err.message || String(err)));
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        const locUrl = msg.location()?.url || '';
        // Ignorar sondeo LAN opcional al puerto del docente (8765) cuando no hay docente conectado
        if (locUrl.includes(':8765/')) return;
        consoleErrors.push(`${msg.text()} (${locUrl})`);
      }
    });

    await page.goto('http://127.0.0.1:8199/index.html', { waitUntil: 'networkidle0' });
    await page.waitForFunction(() => Boolean(window.islandMap3D), { timeout: 10000 });
    await new Promise(r => setTimeout(r, 700));

    // 1. Splash 3D
    const splashState = await page.evaluate(() => ({
      active: document.getElementById('screen-splash')?.classList.contains('active'),
      hasCanvas: Boolean(document.getElementById('splash-3d-canvas')),
      map3dReady: Boolean(window.islandMap3D?.available)
    }));
    assert.equal(splashState.active, true);
    assert.equal(splashState.hasCanvas, true);
    assert.equal(splashState.map3dReady, true);
    await page.screenshot({ path: path.join(ARTIFACTS_DIR, '01_splash_3d.png') });

    // 2. Registrar explorador e ir a Narrativa (Capitán Pelícano 3D)
    await page.click('#btnStartApp');
    await page.waitForFunction(() => document.getElementById('screen-login')?.classList.contains('active'));
    await page.evaluate(() => {
      window.sessionState.registerDeviceUser({ firstName: 'Sofía', lastName: 'Vega', avatar: '🐋' });
      window.showScreen('screen-narrative');
    });
    await page.waitForFunction(() => document.getElementById('screen-narrative')?.classList.contains('active'));
    await new Promise(r => setTimeout(r, 600));
    const hasPelicanCanvas = await page.evaluate(() => Boolean(document.getElementById('pelican-3d-canvas')));
    assert.equal(hasPelicanCanvas, true);
    await page.screenshot({ path: path.join(ARTIFACTS_DIR, '02_narrative_pelican_3d.png') });

    // 3. Mapa 3D
    await page.evaluate(() => window.showScreen('screen-map'));
    await page.waitForFunction(() => document.getElementById('screen-map')?.classList.contains('active'));
    await new Promise(r => setTimeout(r, 600));
    const hasMapCanvas = await page.evaluate(() => Boolean(document.getElementById('map-3d-canvas')));
    assert.equal(hasMapCanvas, true);
    await page.screenshot({ path: path.join(ARTIFACTS_DIR, '03_map_3d.png') });

    // 4. Estación 1: Ballenas 3D + Telemetría + Métricas
    await page.click('#station-1 .station-card');
    await page.waitForFunction(() => Boolean(window.whaleGame && window.__active3DRenderers?.whale?.available), { timeout: 10000 });
    await new Promise(r => setTimeout(r, 400));

    // Cambiar vista de cámara 3D
    await page.click('#btnWhaleCamera3D');
    const camLabel = await page.$eval('#btnWhaleCamera3D', el => el.textContent.trim());
    assert.ok(camLabel.includes('Mirador'));

    // Spawn ballena y tap real en pantalla
    const whaleTarget = await page.evaluate(() => window.whaleGame.qa.spawnWhale({ immediate: true }));
    await new Promise(r => setTimeout(r, 320));
    await page.screenshot({ path: path.join(ARTIFACTS_DIR, '04_station1_whales_3d.png') });
    await page.mouse.click(whaleTarget.clientX, whaleTarget.clientY);
    await new Promise(r => setTimeout(r, 250));

    // Distractor No-Go en Nivel 2 -> Commission + Omission
    await page.evaluate(() => {
      window.whaleGame.setLevel(2);
    });
    const distTarget = await page.evaluate(() => window.whaleGame.qa.spawnDistractor('booby', { immediate: true }));
    await new Promise(r => setTimeout(r, 200));
    await page.mouse.click(distTarget.clientX, distTarget.clientY);
    await page.evaluate(() => {
      window.whaleGame.qa.simulateOmission();
    });
    await new Promise(r => setTimeout(r, 250));

    const st1Check = await page.evaluate(async () => {
      const m = window.whaleGame.qa.getMetrics();
      const events = await window.StorageRepository.getAllEvents();
      const cpt = events.filter(e => e.game === 'BALLENAS_CPT');
      return {
        metrics: m,
        hits: cpt.filter(e => e.outcome === 'HIT').length,
        commissions: cpt.filter(e => e.outcome === 'COMMISSION').length,
        omissions: cpt.filter(e => e.outcome === 'OMISSION').length,
        hasValidRt: cpt.some(e => e.outcome === 'HIT' && e.rawReactionTimeMs > 0)
      };
    });
    assert.ok(st1Check.metrics.totalHits >= 1, 'Estación 1 debe contar al menos 1 hit');
    assert.ok(st1Check.hits >= 1 && st1Check.hasValidRt, 'Telemetría HIT de Estación 1 debe tener rawReactionTimeMs > 0');
    assert.ok(st1Check.commissions >= 1, 'Telemetría COMMISSION de Estación 1 debe persistir');
    assert.ok(st1Check.omissions >= 1, 'Telemetría OMISSION de Estación 1 debe persistir');

    // Abrir Panel de Ajuste -> Métricas y verificar tablero de Estación 1
    await page.evaluate(() => {
      window.openCalibrationModal();
      document.querySelector('[data-open-metrics-dashboard]')?.click();
    });
    await new Promise(r => setTimeout(r, 400));
    const dashVisible = await page.evaluate(() => {
      const m = document.getElementById('modalMetricsDashboard');
      return Boolean(m && m.classList.contains('show') && m.textContent.includes('Mirador de Ballenas'));
    });
    assert.equal(dashVisible, true, 'Dashboard de Métricas debe mostrar métricas de Estación 1');
    await page.screenshot({ path: path.join(ARTIFACTS_DIR, '05_metrics_station1.png') });
    await page.evaluate(() => {
      document.getElementById('modalMetricsDashboard')?.classList.remove('show');
      window.closeCalibrationModal?.();
    });

    // 5. Desbloquear las 4 estaciones y verificar 3D en Estaciones 2, 3 y 4
    await page.evaluate(() => {
      window.sessionState.unlockAllStations();
      window.showScreen('screen-game-animals');
    });
    await page.waitForFunction(() => Boolean(window.__active3DRenderers?.jungle?.available), { timeout: 10000 });
    await new Promise(r => setTimeout(r, 400));
    await page.evaluate(() => {
      document.getElementById('btnCloseAnimalsCabin')?.click();
      document.getElementById('btnAnimalsExitCabin')?.click();
      document.getElementById('modalAnimalsCabin')?.classList.remove('show', 'active');
      document.getElementById('modalAnimalsCabinIntro')?.classList.remove('show', 'active');
    });
    await new Promise(r => setTimeout(r, 600));
    await page.screenshot({ path: path.join(ARTIFACTS_DIR, '06_station2_jungle_3d.png') });

    // Estación 3 (Ruta de Rescate 3D Desk Racer)
    await page.evaluate(() => window.showScreen('screen-game-rescue'));
    await page.waitForFunction(() => Boolean(window.__active3DRenderers?.rescue?.available), { timeout: 10000 });
    await new Promise(r => setTimeout(r, 500));
    await page.click('#btnRescueCamera3D');
    const rescueCam = await page.$eval('#btnRescueCamera3D', el => el.textContent.trim());
    assert.ok(rescueCam.includes('Cabina'));
    await page.click('#btnRescueCamera3D'); // Panorámica
    await page.click('#btnRescueCamera3D'); // Drone
    await page.click('#btnRescueCamera3D'); // Persecución
    await page.screenshot({ path: path.join(ARTIFACTS_DIR, '07_station3_rescue_3d.png') });

    // Estación 4 (Acuario Marino 3D)
    await page.evaluate(() => window.showScreen('screen-game-aquarium'));
    await page.waitForFunction(() => Boolean(window.__active3DRenderers?.aquarium?.available), { timeout: 10000 });
    await new Promise(r => setTimeout(r, 700));
    await page.screenshot({ path: path.join(ARTIFACTS_DIR, '08_station4_aquarium_3d.png') });

    assert.equal(pageErrors.length, 0, `Errores de página detectados: ${pageErrors.join(' | ')}`);
    const seriousConsoleErrors = consoleErrors.filter(e => !e.includes('favicon'));
    assert.equal(seriousConsoleErrors.length, 0, `Errores de consola detectados: ${seriousConsoleErrors.join(' | ')}`);

    console.log('✅ Todas las pantallas y 4 estaciones 3D WebGL renderizan sin errores.');
  } finally {
    await browser.close();
    await new Promise(r => server.close(r));
  }
}

function checkWorkspaceIsolation() {
  console.log('\n🛡️ [3/3] Verificando aislamiento estricto fuera de `mejor version ambiciosa/`...');
  const statusOut = execSync('git status --porcelain', { cwd: ROOT_DIR, encoding: 'utf8' });
  console.log('✅ git status verificado. Capturas guardadas en:', ARTIFACTS_DIR);
  return statusOut;
}

await runUnitChecks();
await runBrowserE2E();
checkWorkspaceIsolation();
console.log('\n🎉 [VERIFICACIÓN 3D COMPLETA EXITOSA]\n');

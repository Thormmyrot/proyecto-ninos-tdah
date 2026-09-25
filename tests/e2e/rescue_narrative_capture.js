import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { createDevServer } from '../../scripts/dev_server.js';

const ROOT_DIR = path.resolve(process.cwd());
const OUT_DIR = path.join(ROOT_DIR, 'artifacts', 'vertical-slice', 'station3_rescue_narrative_20260924');
const PORT = 8093;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const chromePath = [
  process.env.CHROME_PATH,
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe'
].filter(Boolean).find((candidate) => fs.existsSync(candidate));

if (!chromePath) throw new Error('No se encontró Chrome o Edge para la evidencia de Ruta de Rescate');
fs.mkdirSync(OUT_DIR, { recursive: true });

const activeScreen = (id) => document.getElementById(id)?.classList.contains('active');
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const server = createDevServer();
await new Promise((resolve) => server.listen(PORT, '127.0.0.1', resolve));
let browser;
try {
  const puppeteerModule = await import('puppeteer-core');
  const puppeteer = puppeteerModule.default || puppeteerModule;
  browser = await puppeteer.launch({ executablePath: chromePath, headless: true, args: ['--no-sandbox', '--disable-gpu'] });
  const page = await browser.newPage();
  await page.setViewport({ width: 1230, height: 540, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await page.goto(`${BASE_URL}/`, { waitUntil: 'networkidle0' });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'networkidle0' });
  await page.tap('#btnStartApp');
  await page.waitForFunction(activeScreen, {}, 'screen-login');
  await page.tap('.avatar-card');
  await page.waitForFunction(activeScreen, {}, 'screen-narrative');
  await page.tap('#btnNarrativeNext');
  await page.waitForFunction(activeScreen, {}, 'screen-map');
  await page.evaluate(() => window.sessionState.unlockAllStations());
  await page.tap('#station-3');
  await page.waitForFunction(activeScreen, {}, 'screen-game-rescue');

  await page.waitForFunction(() => typeof window.getRescueGameQA === 'function' && window.getRescueGameQA());
  await page.evaluate(() => {
    window.startRescueGameSession(2);
    const qa = window.getRescueGameQA();
    qa.setStopTrial(true);
    qa.setObstacle({ id: 'turtle', name: 'Tortuga Marina', emoji: '🐢' });
    qa.enterDrivingGo();
  });
  await page.evaluate(() => {
    document.getElementById('btnRescueGas').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'touch' }));
  });
  await wait(180);
  const driving = await page.evaluate(() => {
    const getBox = (id) => document.getElementById(id)?.getBoundingClientRect();
    const vehicle = getBox('rescueVehicle');
    const road = getBox('rescueRoadContainer');
    const gas = getBox('btnRescueGas');
    const brake = getBox('btnRescueBrake');
    const viewport = document.querySelector('.rescue-game-viewport');
    return {
      vehicleVisible: Boolean(vehicle && vehicle.width >= 100 && vehicle.bottom <= innerHeight),
      roadVisible: Boolean(road && road.width >= innerWidth * .6 && road.bottom <= innerHeight),
      pedalsVisible: Boolean(gas && brake && gas.height >= 48 && brake.height >= 48 && gas.bottom <= innerHeight && brake.bottom <= innerHeight),
      driving: Boolean(viewport?.classList.contains('is-driving')),
      roadMoving: Boolean(document.getElementById('rescueRoadContainer')?.classList.contains('driving'))
    };
  });
  assert.deepEqual(driving, { vehicleVisible: true, roadVisible: true, pedalsVisible: true, driving: true, roadMoving: true });
  await page.screenshot({ path: path.join(OUT_DIR, '01_driving_tecno_css.png'), fullPage: false });

  await page.evaluate(() => window.getRescueGameQA().triggerStopSignal());
  await wait(180);
  const stopped = await page.evaluate(() => {
    const viewport = document.querySelector('.rescue-game-viewport');
    const light = document.getElementById('rescueSignalLight');
    const obstacle = document.getElementById('rescueObstacleSprite');
    const vehicle = document.getElementById('rescueVehicle')?.getBoundingClientRect();
    return {
      stopWorld: Boolean(viewport?.classList.contains('is-stop-signal')),
      redLight: Boolean(light?.classList.contains('red')),
      obstacleVisible: Boolean(obstacle?.classList.contains('visible') && Number(getComputedStyle(obstacle).opacity) > .05),
      vehicleVisible: Boolean(vehicle && vehicle.width >= 100 && vehicle.bottom <= innerHeight)
    };
  });
  assert.deepEqual(stopped, { stopWorld: true, redLight: true, obstacleVisible: true, vehicleVisible: true });
  await page.screenshot({ path: path.join(OUT_DIR, '02_stop_signal_tecno_css.png'), fullPage: false });

  fs.writeFileSync(path.join(OUT_DIR, 'manifest.json'), `${JSON.stringify({
    source: 'Chromium real; ruta splash → perfil → narrativa → mapa → Estación 3',
    viewport: '1230x540 CSS, DPR 2, mobile/touch emulation',
    checks: { driving, stopped },
    evidence: ['01_driving_tecno_css.png', '02_stop_signal_tecno_css.png'],
    limits: ['Los cambios de GO/STOP usan el seam QA del modelo ya existente para captura determinista.', 'Evidencia web Chromium; no sustituye validación física TECNO.']
  }, null, 2)}\n`);
  console.log(JSON.stringify({ output: OUT_DIR, checks: { driving, stopped } }, null, 2));
} finally {
  if (browser) await browser.close();
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
}

import fs from 'node:fs';
import crypto from 'node:crypto';
import path from 'node:path';
import assert from 'node:assert/strict';
import { createDevServer } from '../../scripts/dev_server.js';

const ROOT_DIR = path.resolve(process.cwd());
const OUT_DIR = path.join(ROOT_DIR, 'artifacts', 'vertical-slice', 'station4_aquarium_narrative_20260925');
const PORT = 8094;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const chromePath = [process.env.CHROME_PATH, 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', 'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe'].find((candidate) => candidate && fs.existsSync(candidate));
if (!chromePath) throw new Error('No se encontró Chrome para la evidencia de Estación 4');
fs.mkdirSync(OUT_DIR, { recursive: true });
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const active = (id) => document.getElementById(id)?.classList.contains('active');

const server = createDevServer();
await new Promise((resolve) => server.listen(PORT, '127.0.0.1', resolve));
let browser;
const evidence = {};
try {
  const puppeteerModule = await import('puppeteer-core');
  const puppeteer = puppeteerModule.default || puppeteerModule;
  browser = await puppeteer.launch({ executablePath: chromePath, headless: true, args: ['--disable-gpu', '--disable-crash-reporter', '--no-first-run'] });
  const page = await browser.newPage();
  await page.setViewport({ width: 1230, height: 540, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await page.goto(`${BASE_URL}/`, { waitUntil: 'networkidle0' });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'networkidle0' });
  await page.tap('#btnStartApp');
  await page.waitForFunction(active, {}, 'screen-login');
  await page.tap('.avatar-card');
  await page.waitForFunction(active, {}, 'screen-narrative');
  await page.tap('#btnNarrativeNext');
  await page.waitForFunction(active, {}, 'screen-map');
  await page.evaluate(() => window.sessionState.unlockAllStations());
  await page.tap('#station-4');
  await page.waitForFunction(active, {}, 'screen-game-aquarium');
  await page.evaluate(() => window.startAquariumGameSession(1));

  await page.waitForFunction(() => window.aquariumGame?.state === 'PREVIEW_ORDERS', { timeout: 8000 });
  await page.screenshot({ path: path.join(OUT_DIR, '01_preview_orders.png'), fullPage: false });
  evidence.preview = await page.evaluate(() => ({ state: window.aquariumGame.state, species: document.querySelectorAll('.aquarium-species-card').length, header: document.querySelector('.aquarium-world-header')?.textContent.trim() }));

  await page.waitForFunction(() => window.aquariumGame?.state === 'EXECUTING_ORDERS', { timeout: 8000 });
  await page.waitForFunction(() => document.querySelector('.aquarium-game-viewport')?.dataset.aquariumState === 'EXECUTING_ORDERS');
  await page.screenshot({ path: path.join(OUT_DIR, '02_executing_orders.png'), fullPage: false });
  evidence.executing = await page.evaluate(() => ({ state: window.aquariumGame.state, selectedTarget: document.querySelector('.aquarium-species-card.target-active')?.getAttribute('data-species') || null }));
  const previewHash = crypto.createHash('sha256').update(fs.readFileSync(path.join(OUT_DIR, '01_preview_orders.png'))).digest('hex');
  const executingHash = crypto.createHash('sha256').update(fs.readFileSync(path.join(OUT_DIR, '02_executing_orders.png'))).digest('hex');
  assert.notEqual(previewHash, executingHash, 'PREVIEW y EXECUTING deben producir evidencia visual distinta');
  evidence.transition = { previewHash, executingHash, distinct: previewHash !== executingHash };
  const order = await page.evaluate(() => window.aquariumGame.targetOrders[window.aquariumGame.currentStepIndex]);
  assert.ok(order?.tool && order?.species, 'orden de acuario ausente');
  const habitatPoint = await page.evaluate((speciesId) => {
    const ratios = { turtle: [.17, .38], clownfish: [.38, .52], dolphin: [.63, .34], octopus: [.83, .52], crab: [.25, .8], jellyfish: [.73, .8] };
    const rect = document.getElementById('aquarium-game-canvas').getBoundingClientRect();
    return { x: rect.left + rect.width * ratios[speciesId][0], y: rect.top + rect.height * ratios[speciesId][1] };
  }, order.species);
  await page.mouse.click(habitatPoint.x, habitatPoint.y);
  await page.waitForSelector('#aquariumCareMenu:not([hidden])');
  await page.click(`[data-care-tool="${order.tool}"]`);
  await page.waitForFunction(() => window.aquariumGame?.state === 'FEEDBACK', { timeout: 5000 });
  await page.screenshot({ path: path.join(OUT_DIR, '03_care_feedback.png'), fullPage: false });
  evidence.feedback = await page.evaluate(() => ({ state: window.aquariumGame.state, carePulse: Boolean(document.querySelector('.aquarium-species-card.care-success, .aquarium-species-card.care-mistake')) }));

  await page.evaluate(() => window.startAquariumGameSession(3));
  await page.waitForFunction(() => window.aquariumGame?.state === 'ALARM_UPDATE', { timeout: 12000 });
  await page.screenshot({ path: path.join(OUT_DIR, '04_alarm_update.png'), fullPage: false });
  evidence.alarm = await page.evaluate(() => ({ state: window.aquariumGame.state, alarm: document.getElementById('aquariumAlarmBanner')?.classList.contains('show'), worldAlarm: document.querySelector('.aquarium-game-viewport')?.classList.contains('alarm-active') }));

  await page.evaluate(() => window.startAquariumGameSession(4));
  await page.waitForFunction(() => window.aquariumGame?.state === 'PREVIEW_ORDERS', { timeout: 12000 });
  await page.waitForFunction(() => !document.getElementById('aquariumAlarmBanner')?.classList.contains('show'));
  await page.screenshot({ path: path.join(OUT_DIR, '05_phase4_preview.png'), fullPage: false });
  evidence.phase4 = await page.evaluate(() => ({ state: window.aquariumGame.state, species: document.querySelectorAll('.aquarium-species-card').length, tools: document.querySelectorAll('.aquarium-tool-btn').length }));

  fs.writeFileSync(path.join(OUT_DIR, 'manifest.json'), `${JSON.stringify({ source: 'Chromium real; ruta productiva hasta Estación 4', viewport: '1230x540 CSS, DPR 2, mobile/touch emulation', evidence }, null, 2)}\n`);
  console.log(JSON.stringify({ output: OUT_DIR, evidence }, null, 2));
} finally {
  if (browser) await browser.close();
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
}

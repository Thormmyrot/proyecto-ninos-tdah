/**
 * E2E de regresión de las estaciones 2, 3 y 4.
 *
 * El desbloqueo inicial se prepara mediante la API pública de SessionState para
 * aislar cada estación. La interacción de cada ensayo se ejecuta sobre botones
 * DOM reales; el seam QA solo reduce la meta de rondas para mantener la prueba
 * rápida y no altera la clasificación del paradigma.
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
const RUN_DIR = path.resolve(ARTIFACTS_DIR, `.stations-run-${process.pid}`);
const PORT = 8090;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const executableCandidates = [
  process.env.CHROME_PATH,
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe'
].filter(Boolean);
const executablePath = executableCandidates.find((candidate) => fs.existsSync(candidate));
assert.ok(executablePath, 'No se encontró Chrome/Edge para el E2E de estaciones');
fs.mkdirSync(ARTIFACTS_DIR, { recursive: true });
fs.mkdirSync(RUN_DIR, { recursive: true });

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitForActiveScreen(page, screenId) {
  await page.waitForFunction((id) => document.getElementById(id)?.classList.contains('active'), { timeout: 8000 }, screenId);
  await wait(250);
}

async function screenshot(page, name) {
  const output = path.join(RUN_DIR, name);
  await page.screenshot({ path: output, fullPage: false });
  assert.ok(fs.statSync(output).size > 20_000, `Captura sospechosamente pequeña: ${name}`);
  fs.copyFileSync(output, path.join(ARTIFACTS_DIR, name));
}

async function openAppToMap(page) {
  await page.goto(`${BASE_URL}/`, { waitUntil: 'networkidle0' });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'networkidle0' });
  await page.tap('#btnStartApp');
  await waitForActiveScreen(page, 'screen-login');
  await page.tap('.avatar-card');
  await waitForActiveScreen(page, 'screen-narrative');
  await page.tap('#btnNarrativeNext');
  await waitForActiveScreen(page, 'screen-map');
  await page.evaluate(() => window.sessionState.unlockAllStations());
}

async function solveAnimalsRound(page) {
  await page.waitForFunction(() => window.animalsGame?.state === 'RECALL', { timeout: 12000 });
  const sequence = await page.evaluate(() => window.animalsGame.qa.getPresentedSequence());
  for (const animal of sequence) {
    await page.click(`[data-animal="${animal}"]`);
  }
  await page.waitForSelector('#modalAnimalsLevelComplete.show', { timeout: 5000 });
}

async function solveRescueRound(page) {
  await page.waitForFunction(() => ['DRIVING_GO', 'STOP_SIGNAL'].includes(window.rescueGame?.state), { timeout: 8000 });
  const state = await page.evaluate(() => window.rescueGame.qa.getState());
  if (state === 'STOP_SIGNAL') {
    await wait(180);
    await page.tap('#btnRescueBrake');
  } else {
    const gas = await page.$('#btnRescueGas');
    const box = await gas?.boundingBox();
    assert.ok(box, 'El pedal Eco-Gas debe estar disponible para la interacciÃ³n real');
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.waitForFunction(() => ['FEEDBACK', 'STOP_SIGNAL', 'LEVEL_COMPLETE', 'VICTORY'].includes(window.rescueGame?.state), { timeout: 5000 });
    await page.mouse.up();
    if (await page.evaluate(() => window.rescueGame?.qa?.getState() === 'STOP_SIGNAL')) {
      await wait(180);
      await page.tap('#btnRescueBrake');
    }
  }
  await page.waitForSelector('#modalRescueLevelComplete.show, #modalRescueVictory.show', { timeout: 8000 });
}

async function solveAquariumRound(page) {
  await page.waitForFunction(() => window.aquariumGame?.state === 'EXECUTING_ORDERS', { timeout: 12000 });
  const orderCount = await page.evaluate(() => window.aquariumGame.targetOrders.length);
  for (let index = 0; index < orderCount; index++) {
    await page.waitForFunction(() => window.aquariumGame?.state === 'EXECUTING_ORDERS', { timeout: 5000 });
    const order = await page.evaluate(() => {
      const game = window.aquariumGame;
      return game.targetOrders[game.currentStepIndex];
    });
    assert.ok(order?.tool && order?.species, 'El orden activo del acuario debe ser legible');
    const point = await page.evaluate((speciesId) => {
      const ratios = { turtle: [.17, .38], clownfish: [.38, .52], dolphin: [.63, .34], octopus: [.83, .52], crab: [.25, .8], jellyfish: [.73, .8] };
      const rect = document.getElementById('aquarium-game-canvas').getBoundingClientRect();
      return { x: rect.left + rect.width * ratios[speciesId][0], y: rect.top + rect.height * ratios[speciesId][1] };
    }, order.species);
    await page.mouse.click(point.x, point.y);
    await page.waitForSelector('#aquariumCareMenu:not([hidden])');
    await page.click(`[data-care-tool="${order.tool}"]`);
    if (index < orderCount - 1) {
      await page.waitForFunction(() => window.aquariumGame?.state === 'EXECUTING_ORDERS', { timeout: 5000 });
    }
  }
  await page.waitForSelector('#modalAquariumPhaseComplete.show', { timeout: 6000 });
}

const server = createDevServer();
await new Promise((resolve) => server.listen(PORT, '127.0.0.1', resolve));
let browser;
try {
  const puppeteerModule = await import('puppeteer-core');
  const puppeteer = puppeteerModule.default || puppeteerModule;
  browser = await puppeteer.launch({
    executablePath,
    headless: true,
    args: ['--disable-gpu', '--disable-crash-reporter', '--no-first-run']
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 800, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  await openAppToMap(page);

  await page.tap('#station-2');
  await waitForActiveScreen(page, 'screen-game-animals');
  await page.evaluate(() => window.animalsGame.qa.setRoundsGoal(1));
  await solveAnimalsRound(page);
  await screenshot(page, 'e2e_station_2_animals_result_1280x800.png');
  await page.tap('#btnAnimalsLevelExitToMap');
  await waitForActiveScreen(page, 'screen-map');

  await page.tap('#station-3');
  await waitForActiveScreen(page, 'screen-game-rescue');
  await page.evaluate(() => window.rescueGame.qa.setRoundsGoal(1));
  await solveRescueRound(page);
  await screenshot(page, 'e2e_station_3_rescue_result_1280x800.png');
  const rescueModal = await page.$('#modalRescueLevelComplete.show');
  await page.click(rescueModal ? '#btnRescueLevelExitToMap' : '#btnRescueVictoryNext');
  await waitForActiveScreen(page, 'screen-map');

  await page.tap('#station-4');
  await waitForActiveScreen(page, 'screen-game-aquarium');
  await page.evaluate(() => window.aquariumGame.qa.setRoundsGoal(1));
  await solveAquariumRound(page);
  await screenshot(page, 'e2e_station_4_aquarium_result_1280x800.png');
  await page.tap('#btnAquariumPhaseExitToMap');
  await waitForActiveScreen(page, 'screen-map');

  console.log(`[STATIONS E2E PASS] Estaciones 2, 3 y 4 ejecutaron un ensayo real mediante controles DOM con ${path.basename(executablePath)}; capturas nuevas generadas.`);
} finally {
  if (browser) await browser.close();
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  if (fs.existsSync(RUN_DIR)) fs.rmSync(RUN_DIR, { recursive: true, force: true });
}

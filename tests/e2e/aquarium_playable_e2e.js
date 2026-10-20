import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createDevServer } from '../../scripts/dev_server.js';

const chrome = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe']
  .find((candidate) => fs.existsSync(candidate));
assert.ok(chrome, 'Se necesita Chrome o Edge para la prueba visual de Estación 4');
const server = createDevServer();
await new Promise((resolve) => server.listen(8098, '127.0.0.1', resolve));
let browser;
try {
  const puppeteer = (await import('puppeteer-core')).default;
  browser = await puppeteer.launch({ executablePath: chrome, headless: true, args: ['--disable-gpu', '--disable-crash-reporter', '--no-first-run'] });
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 800 });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('http://127.0.0.1:8098/estaciones/estacion_4_acuario/index.html', { waitUntil: 'networkidle0' });
  await page.waitForFunction(() => window.aquariumCanvasEngine?.isRunning);
  const position = await page.evaluate(() => ({ x: window.aquariumCanvasEngine.trainer.x, y: window.aquariumCanvasEngine.trainer.y }));
  const ground = await page.evaluate(() => {
    const rect = document.getElementById('aquarium-game-canvas').getBoundingClientRect();
    return { x: rect.left + rect.width * .48, y: rect.top + rect.height * .85 };
  });
  await page.mouse.click(ground.x, ground.y);
  await page.waitForFunction((start) => Math.hypot(window.aquariumCanvasEngine.trainer.x - start.x, window.aquariumCanvasEngine.trainer.y - start.y) > 10, {}, position);
  await page.waitForFunction(async () => (await import('/estaciones/estacion_4_acuario/js/aquarium_game_coordinator.js')).getAquariumGame()?.state === 'EXECUTING_ORDERS', { timeout: 12000 });
  const order = await page.evaluate(async () => {
    const { getAquariumGame } = await import('/estaciones/estacion_4_acuario/js/aquarium_game_coordinator.js');
    const game = getAquariumGame();
    return game.targetOrders[game.currentStepIndex];
  });
  const target = await page.evaluate((speciesId) => {
    const ratios = { turtle: [.17, .38], clownfish: [.38, .52], dolphin: [.63, .34], octopus: [.83, .52], crab: [.25, .8], jellyfish: [.73, .8] };
    const rect = document.getElementById('aquarium-game-canvas').getBoundingClientRect();
    return { x: rect.left + rect.width * ratios[speciesId][0], y: rect.top + rect.height * ratios[speciesId][1] };
  }, order.species);
  await page.mouse.click(target.x, target.y);
  await page.waitForFunction(() => !document.getElementById('aquariumCareMenu').hidden);
  const beforeArrival = await page.evaluate(async () => {
    const { getAquariumGame } = await import('/estaciones/estacion_4_acuario/js/aquarium_game_coordinator.js');
    return getAquariumGame().totalAttempts;
  });
  await page.click(`[data-care-tool="${order.tool}"]`);
  const earlyAttempts = await page.evaluate(async () => {
    const { getAquariumGame } = await import('/estaciones/estacion_4_acuario/js/aquarium_game_coordinator.js');
    return getAquariumGame().totalAttempts;
  });
  assert.equal(earlyAttempts, beforeArrival, 'El cuidado no debe resolverse antes de llegar');
  await page.waitForFunction(async (attempts) => (await import('/estaciones/estacion_4_acuario/js/aquarium_game_coordinator.js')).getAquariumGame().totalAttempts > attempts, { timeout: 8000 }, beforeArrival);
  const outcome = await page.evaluate(async () => (await import('/estaciones/estacion_4_acuario/js/aquarium_game_coordinator.js')).getAquariumGame().lastTrialOutcome?.outcome);
  assert.equal(outcome, 'CORRECT');
  assert.deepEqual(errors, []);
  console.log('AQUARIUM_PLAYABLE_E2E_OK');
} finally {
  if (browser) await browser.close();
  await new Promise((resolve) => server.close(resolve));
}

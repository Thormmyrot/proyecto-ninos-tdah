import http from 'node:http';
import assert from 'node:assert/strict';
import { createDevServer } from '../../scripts/dev_server.js';

const PORT = 8091;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const server = createDevServer();
const wait = (ms) => new Promise(resolve => setTimeout(resolve, ms));
const active = async (page, id) => page.waitForFunction((screen) => document.getElementById(screen)?.classList.contains('active'), {}, id);

async function whaleLevel(page) {
  await page.waitForFunction(() => window.whaleGame?.qa?.getMetrics()?.isRunning);
  const goal = await page.evaluate(() => window.whaleGame.qa.getMetrics().targetGoal);
  for (let i = 0; i < goal; i++) {
    const target = await page.evaluate(() => {
      const qa = window.whaleGame.qa;
      let item = qa.getInteractiveTargets().whales.find(whale => whale.isInteractive);
      if (!item) { qa.spawnWhale({ immediate: true }); item = qa.getInteractiveTargets().whales.find(whale => whale.isInteractive); }
      return item;
    });
    assert.ok(target?.clientX, 'Debe existir una ballena interactiva');
    await page.evaluate(({ x, y }) => {
      const canvas = document.querySelector('#whale-game-canvas');
      canvas.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: x, clientY: y, pointerType: 'touch' }));
      canvas.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, clientX: x, clientY: y, pointerType: 'touch' }));
    }, target);
    await wait(180);
  }
  await page.waitForSelector('#modalLevelComplete.show, #modalWhaleVictory.show', { timeout: 8000 });
}

async function animalsLevel(page) {
  await page.waitForFunction(() => window.animalsGame?.state === 'RECALL');
  const sequence = await page.evaluate(() => window.animalsGame.qa.getPresentedSequence());
  for (const animal of sequence) {
    await page.click(`[data-animal="${animal}"]`);
    await wait(140);
  }
  await page.waitForSelector('#modalAnimalsLevelComplete.show, #modalAnimalsVictory.show', { timeout: 8000 });
}

async function rescueLevel(page) {
  await page.waitForFunction(() => ['DRIVING_GO', 'STOP_SIGNAL'].includes(window.rescueGame?.state));
  const state = await page.evaluate(() => window.rescueGame.qa.getState());
  if (state === 'STOP_SIGNAL') {
    // La respuesta inhibitoria debe superar el umbral de anticipación clínica
    // (<150 ms) y permanecer dentro de la ventana Stop del nivel.
    await wait(180);
    await page.tap('#btnRescueBrake');
  }
  else {
    const gas = await page.$('#btnRescueGas');
    const box = await gas?.boundingBox();
    assert.ok(box, 'El pedal Eco-Gas debe estar disponible para la interacción real');
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.waitForFunction(() => ['FEEDBACK', 'STOP_SIGNAL', 'LEVEL_COMPLETE', 'VICTORY'].includes(window.rescueGame?.state), { timeout: 5000 });
    await page.mouse.up();
    if (await page.evaluate(() => window.rescueGame?.qa?.getState() === 'STOP_SIGNAL')) {
      await wait(180);
      await page.tap('#btnRescueBrake');
    }
  }
  try {
    await page.waitForSelector('#modalRescueLevelComplete.show, #modalRescueVictory.show', { timeout: 8000 });
  } catch (error) {
    const diagnostic = await page.evaluate(() => ({
      state: window.rescueGame?.qa?.getState(),
      level: window.rescueGame?.qa?.getCurrentLevel(),
      goal: window.rescueGame?.qa?.getRoundsGoal(),
      won: window.rescueGame?.qa?.getRoundsWon(),
      outcome: window.rescueGame?.qa?.getLastOutcome()
    }));
    throw new Error(`Rescate no alcanzó el modal: ${JSON.stringify(diagnostic)}`);
  }
}

async function aquariumPhase(page) {
  await page.waitForFunction(() => window.aquariumGame?.state === 'EXECUTING_ORDERS');
  const count = await page.evaluate(() => window.aquariumGame.targetOrders.length);
  for (let i = 0; i < count; i++) {
    await page.waitForFunction(() => window.aquariumGame?.state === 'EXECUTING_ORDERS', { timeout: 5000 });
    const order = await page.evaluate(() => {
      const game = window.aquariumGame;
      return game.targetOrders[game.currentStepIndex];
    });
    assert.ok(order?.tool && order?.species, 'El orden activo debe existir');
    const point = await page.evaluate((speciesId) => {
      const ratios = { turtle: [.17, .38], clownfish: [.38, .52], dolphin: [.63, .34], octopus: [.83, .52], crab: [.25, .8], jellyfish: [.73, .8] };
      const rect = document.getElementById('aquarium-game-canvas').getBoundingClientRect();
      return { x: rect.left + rect.width * ratios[speciesId][0], y: rect.top + rect.height * ratios[speciesId][1] };
    }, order.species);
    await page.mouse.click(point.x, point.y);
    await page.waitForSelector('#aquariumCareMenu:not([hidden])');
    await page.click(`[data-care-tool="${order.tool}"]`);
    if (i < count - 1) await page.waitForFunction(() => window.aquariumGame?.state === 'EXECUTING_ORDERS', { timeout: 5000 });
  }
  await page.waitForSelector('#modalAquariumPhaseComplete.show, #modalAquariumVictory.show', { timeout: 8000 });
}

await new Promise(resolve => server.listen(PORT, '127.0.0.1', resolve));
let browser;
try {
  const { default: puppeteer } = await import('puppeteer-core');
  browser = await puppeteer.launch({ executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', headless: true, args: ['--disable-gpu', '--no-first-run'] });
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 800, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  await page.goto(`${BASE_URL}/`, { waitUntil: 'networkidle0' });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'networkidle0' });
  await page.click('#btnStartApp'); await active(page, 'screen-login');
  await page.click('.avatar-card'); await active(page, 'screen-narrative');
  await page.click('#btnNarrativeNext'); await active(page, 'screen-map');

  await page.click('#station-1'); await active(page, 'screen-game-whale');
  for (let level = 1; level <= 5; level++) {
    await whaleLevel(page);
    if (level < 5) { await page.click('#btnNextWhaleLevel'); await wait(250); }
  }
  await page.click('#btnNextWhaleLevel');
  await page.waitForSelector('#modalWhaleVictory.show', { timeout: 8000 });
  await page.click('#btnWhaleVictoryNext'); await active(page, 'screen-map');

  await page.click('#station-2'); await active(page, 'screen-game-animals');
  for (let level = 1; level <= 3; level++) {
    await page.evaluate(() => window.animalsGame.qa.setRoundsGoal(1));
    await animalsLevel(page);
    if (level < 3) await page.click('#btnNextAnimalsLevel');
  }
  await page.waitForSelector('#modalAnimalsVictory.show', { timeout: 8000 });
  await page.click('#btnAnimalsVictoryNext'); await active(page, 'screen-map');

  await page.click('#station-3'); await active(page, 'screen-game-rescue');
  for (let level = 1; level <= 3; level++) {
    await page.evaluate(() => window.rescueGame.qa.setRoundsGoal(1));
    console.log(`[FULL CIRCUIT] Rescate nivel ${level}, estado ${await page.evaluate(() => window.rescueGame.qa.getState())}`);
    await rescueLevel(page);
    if (level < 3) await page.click('#btnNextRescueLevel');
  }
  await page.waitForSelector('#modalRescueVictory.show', { timeout: 8000 });
  await page.click('#btnRescueVictoryNext'); await active(page, 'screen-map');

  await page.click('#station-4'); await active(page, 'screen-game-aquarium');
  for (let phase = 1; phase <= 4; phase++) {
    await page.evaluate(() => window.aquariumGame.qa.setRoundsGoal(1));
    await aquariumPhase(page);
    if (phase < 4) await page.click('#btnNextAquariumPhase');
  }
  await page.waitForSelector('#modalAquariumVictory.show', { timeout: 8000 });
  await page.click('#btnAquariumVictoryNext'); await active(page, 'screen-map');
  const final = await page.evaluate(() => ({ completed: window.sessionState.circuit.completed, unlocked: window.sessionState.circuit.unlocked }));
  assert.equal(final.completed, true, 'El circuito debe quedar completado');
  assert.deepEqual(final.unlocked, [1, 2, 3, 4], 'Las cuatro estaciones deben permanecer disponibles');
  console.log('[FULL CIRCUIT E2E PASS] Flujo productivo 1→2→3→4 completado mediante UI real.');
} finally {
  if (browser) await browser.close();
  await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
}

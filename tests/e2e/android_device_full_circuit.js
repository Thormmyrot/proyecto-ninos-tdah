import assert from 'node:assert/strict';

// Prueba de integración sobre WebView remoto de un dispositivo físico ya conectado.
// Requiere un `adb forward tcp:9222 localabstract:webview_devtools_remote_<pid>`
// preparado por el operador. No desbloquea estaciones ni edita almacenamiento:
// crea/usa el tercer avatar anónimo y recorre la UI productiva completa.
const wait = (ms) => new Promise(resolve => setTimeout(resolve, ms));

async function waitActive(page, id) {
  await page.waitForFunction(screen => document.getElementById(screen)?.classList.contains('active'), {}, id);
}

async function whaleLevel(page) {
  await page.waitForFunction(() => window.whaleGame?.qa?.getMetrics()?.isRunning);
  const goal = await page.evaluate(() => window.whaleGame.qa.getMetrics().targetGoal);
  for (let hit = 0; hit < goal; hit += 1) {
    const target = await page.evaluate(() => {
      const qa = window.whaleGame.qa;
      let whale = qa.getInteractiveTargets().whales.find(item => item.isInteractive);
      if (!whale) {
        qa.spawnWhale({ immediate: true });
        whale = qa.getInteractiveTargets().whales.find(item => item.isInteractive);
      }
      return whale;
    });
    assert.ok(target?.clientX, 'Ballenas debe presentar un objetivo interactivo');
    await page.evaluate(({ clientX, clientY }) => {
      const canvas = document.querySelector('#whale-game-canvas');
      canvas.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX, clientY, pointerType: 'touch' }));
      canvas.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, clientX, clientY, pointerType: 'touch' }));
    }, target);
    await wait(180);
  }
  await page.waitForSelector('#modalLevelComplete.show, #modalWhaleVictory.show', { timeout: 10000 });
}

async function animalsLevel(page) {
  await page.waitForFunction(() => window.animalsGame?.state === 'RECALL');
  const sequence = await page.evaluate(() => window.animalsGame.qa.getPresentedSequence());
  for (const animal of sequence) {
    await page.click(`[data-animal="${animal}"]`);
    await wait(160);
  }
  await page.waitForSelector('#modalAnimalsLevelComplete.show, #modalAnimalsVictory.show', { timeout: 10000 });
}

async function rescueLevel(page) {
  await page.waitForFunction(() => ['DRIVING_GO', 'STOP_SIGNAL'].includes(window.rescueGame?.state));
  const state = await page.evaluate(() => window.rescueGame.qa.getState());
  if (state === 'STOP_SIGNAL') {
    await wait(180);
    await page.tap('#btnRescueBrake');
  } else {
    const gas = await page.$('#btnRescueGas');
    const box = await gas?.boundingBox();
    assert.ok(box, 'Rescate debe mostrar el pedal Eco-Gas');
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.waitForFunction(() => ['FEEDBACK', 'STOP_SIGNAL', 'LEVEL_COMPLETE', 'VICTORY'].includes(window.rescueGame?.state), { timeout: 6000 });
    await page.mouse.up();
    if (await page.evaluate(() => window.rescueGame?.qa?.getState() === 'STOP_SIGNAL')) {
      await wait(180);
      await page.tap('#btnRescueBrake');
    }
  }
  await page.waitForSelector('#modalRescueLevelComplete.show, #modalRescueVictory.show', { timeout: 10000 });
}

async function aquariumPhase(page) {
  await page.waitForFunction(() => window.aquariumGame?.state === 'EXECUTING_ORDERS');
  const count = await page.evaluate(() => window.aquariumGame.targetOrders.length);
  for (let index = 0; index < count; index += 1) {
    const order = await page.evaluate(() => {
      const game = window.aquariumGame;
      return game.targetOrders[game.currentStepIndex];
    });
    assert.ok(order?.tool && order?.species, 'Acuario debe presentar una orden real');
    await page.click(`[data-tool="${order.tool}"]`);
    await wait(220);
    await page.click(`[data-species="${order.species}"]`);
    await page.waitForFunction(() => ['FEEDBACK', 'PHASE_COMPLETE', 'VICTORY'].includes(window.aquariumGame?.state), { timeout: 6000 });
    await wait(720);
    if (index < count - 1) {
      await page.waitForFunction(() => window.aquariumGame?.state === 'EXECUTING_ORDERS', { timeout: 6000 });
    }
  }
  await page.waitForSelector('#modalAquariumPhaseComplete.show, #modalAquariumVictory.show', { timeout: 10000 });
}

const { default: puppeteer } = await import('puppeteer-core');
const browser = await puppeteer.connect({ browserURL: 'http://127.0.0.1:9222' });
try {
  const [page] = await browser.pages();
  assert.ok(page, 'Debe existir un WebView remoto');
  assert.equal(await page.evaluate(() => document.getElementById('screen-splash')?.classList.contains('active')), true,
    'La prueba requiere la portada para iniciar un perfil de circuito limpio');

  await page.click('#btnStartApp'); await waitActive(page, 'screen-login');
  await page.click('.avatar-card:nth-of-type(3)'); await waitActive(page, 'screen-narrative');
  const profile = await page.evaluate(() => window.sessionState?.currentStudent?.id);
  assert.equal(profile, 'NINO_03', 'El circuito físico debe usar el perfil anónimo nuevo NINO_03');
  await page.click('#btnNarrativeNext'); await waitActive(page, 'screen-map');

  await page.click('#station-1'); await waitActive(page, 'screen-game-whale');
  for (let level = 1; level <= 5; level += 1) {
    await whaleLevel(page);
    if (level < 5) { await page.click('#btnNextWhaleLevel'); await wait(250); }
  }
  await page.click('#btnNextWhaleLevel');
  await page.waitForSelector('#modalWhaleVictory.show', { timeout: 10000 });
  await page.click('#btnWhaleVictoryNext'); await waitActive(page, 'screen-map');

  await page.click('#station-2'); await waitActive(page, 'screen-game-animals');
  for (let level = 1; level <= 3; level += 1) {
    await page.evaluate(() => window.animalsGame.qa.setRoundsGoal(1));
    await animalsLevel(page);
    if (level < 3) await page.click('#btnNextAnimalsLevel');
  }
  await page.waitForSelector('#modalAnimalsVictory.show', { timeout: 10000 });
  await page.click('#btnAnimalsVictoryNext'); await waitActive(page, 'screen-map');

  await page.click('#station-3'); await waitActive(page, 'screen-game-rescue');
  for (let level = 1; level <= 3; level += 1) {
    await page.evaluate(() => window.rescueGame.qa.setRoundsGoal(1));
    await rescueLevel(page);
    if (level < 3) await page.click('#btnNextRescueLevel');
  }
  await page.waitForSelector('#modalRescueVictory.show', { timeout: 10000 });
  await page.click('#btnRescueVictoryNext'); await waitActive(page, 'screen-map');

  await page.click('#station-4'); await waitActive(page, 'screen-game-aquarium');
  for (let phase = 1; phase <= 4; phase += 1) {
    await page.evaluate(() => window.aquariumGame.qa.setRoundsGoal(1));
    await aquariumPhase(page);
    if (phase < 4) await page.click('#btnNextAquariumPhase');
  }
  await page.waitForSelector('#modalAquariumVictory.show', { timeout: 10000 });
  await page.screenshot({ path: 'artifacts/android-device/tecno_api33_full_circuit_victory_webview.png' });
  await page.click('#btnAquariumVictoryNext'); await waitActive(page, 'screen-map');
  const final = await page.evaluate(() => ({
    completed: window.sessionState?.circuit?.completed,
    unlocked: window.sessionState?.circuit?.unlocked
  }));
  assert.equal(final.completed, true, 'El circuito físico debe quedar completado');
  assert.deepEqual(final.unlocked, [1, 2, 3, 4], 'Las estaciones deben quedar desbloqueadas por progresión');
  console.log(`[ANDROID DEVICE FULL CIRCUIT PASS] Perfil ${profile}: UI productiva 1→2→3→4 completada.`);
} finally {
  await browser.disconnect();
}

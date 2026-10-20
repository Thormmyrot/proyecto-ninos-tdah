import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';

const ROOT_DIR = path.resolve(process.cwd());
const OUT_DIR = path.join(ROOT_DIR, 'artifacts', 'android-device', 'station4_aquarium_narrative_20260925');
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const active = (id) => document.getElementById(id)?.classList.contains('active');
fs.mkdirSync(OUT_DIR, { recursive: true });

const { default: puppeteer } = await import('puppeteer-core');
const browser = await puppeteer.connect({ browserURL: 'http://127.0.0.1:9222' });
try {
  const [page] = await browser.pages();
  assert.ok(page, 'WebView físico no disponible');
  await page.waitForFunction(active, {}, 'screen-splash');
  await page.click('#btnStartApp');
  await page.waitForFunction(active, {}, 'screen-login');
  await page.click('.avatar-card');
  await page.waitForFunction(active, {}, 'screen-narrative');
  await page.click('#btnNarrativeNext');
  await page.waitForFunction(active, {}, 'screen-map');
  await page.evaluate(() => window.sessionState.unlockAllStations());
  await page.click('#station-4');
  await page.waitForFunction(active, {}, 'screen-game-aquarium');
  await page.waitForFunction(() => window.aquariumGame?.state === 'PREVIEW_ORDERS');
  await page.screenshot({ path: path.join(OUT_DIR, '01_preview_device.png') });

  await page.waitForFunction(() => window.aquariumGame?.state === 'EXECUTING_ORDERS');
  await page.screenshot({ path: path.join(OUT_DIR, '02_executing_device.png') });
  const previewHash = crypto.createHash('sha256').update(fs.readFileSync(path.join(OUT_DIR, '01_preview_device.png'))).digest('hex');
  const executingHash = crypto.createHash('sha256').update(fs.readFileSync(path.join(OUT_DIR, '02_executing_device.png'))).digest('hex');
  assert.notEqual(previewHash, executingHash, 'PREVIEW y EXECUTING deben producir evidencia visual distinta en el dispositivo');
  const order = await page.evaluate(() => window.aquariumGame.targetOrders[window.aquariumGame.currentStepIndex]);
  assert.ok(order?.tool && order?.species, 'orden físico ausente');
  const point = await page.evaluate((speciesId) => {
    const ratios = { turtle: [.17, .38], clownfish: [.38, .52], dolphin: [.63, .34], octopus: [.83, .52], crab: [.25, .8], jellyfish: [.73, .8] };
    const rect = document.getElementById('aquarium-game-canvas').getBoundingClientRect();
    return { x: rect.left + rect.width * ratios[speciesId][0], y: rect.top + rect.height * ratios[speciesId][1] };
  }, order.species);
  await page.mouse.click(point.x, point.y);
  await page.waitForSelector('#aquariumCareMenu:not([hidden])');
  await page.click(`[data-care-tool="${order.tool}"]`);
  await page.waitForFunction(() => window.aquariumGame?.state === 'FEEDBACK');
  await page.screenshot({ path: path.join(OUT_DIR, '02_care_feedback_device.png') });

  await page.evaluate(() => window.startAquariumGameSession(3));
  await page.waitForFunction(() => window.aquariumGame?.state === 'ALARM_UPDATE', { timeout: 12000 });
  await page.screenshot({ path: path.join(OUT_DIR, '03_alarm_device.png') });
  const alarm = await page.evaluate(() => ({
    state: window.aquariumGame.state,
    bannerVisible: document.getElementById('aquariumAlarmBanner')?.classList.contains('show'),
    worldAlarm: document.querySelector('.aquarium-game-viewport')?.classList.contains('alarm-active')
  }));
  assert.deepEqual(alarm, { state: 'ALARM_UPDATE', bannerVisible: true, worldAlarm: true }, 'la alarma física debe actualizar el mundo y el banner');

  await page.evaluate(() => window.startAquariumGameSession(4));
  await page.waitForFunction(() => window.aquariumGame?.state === 'PREVIEW_ORDERS');
  await page.waitForFunction(() => !document.getElementById('aquariumAlarmBanner')?.classList.contains('show'));
  await page.screenshot({ path: path.join(OUT_DIR, '04_phase4_device.png') });
  const evidence = await page.evaluate(() => ({
    state: window.aquariumGame.state,
    species: document.querySelectorAll('.aquarium-species-card').length,
    tools: document.querySelectorAll('.aquarium-tool-btn').length,
    viewport: { width: innerWidth, height: innerHeight },
    targetsInsideViewport: [...document.querySelectorAll('.aquarium-species-card, .aquarium-tool-btn')].every((el) => {
      const box = el.getBoundingClientRect();
      return box.width >= 48 && box.height >= 48 && box.left >= 0 && box.top >= 0 && box.right <= innerWidth && box.bottom <= innerHeight;
    })
  }));
  assert.equal(evidence.species, 6, 'fase 4 debe mostrar seis especies');
  assert.equal(evidence.tools, 5, 'fase 4 debe mostrar cinco herramientas');
  assert.equal(evidence.targetsInsideViewport, true, 'targets físicos deben permanecer en viewport');
  fs.writeFileSync(path.join(OUT_DIR, 'manifest.json'), `${JSON.stringify({ device: 'TECNO KJ6 Android 13/API 33; WebView remoto', route: 'splash -> perfil -> narrativa -> mapa -> Estación 4', testSeam: 'unlockAllStations para aislar el viewport; interacción herramienta/especie usa DOM productivo', evidence: { ...evidence, alarm, transition: { previewHash, executingHash, distinct: true } } }, null, 2)}\n`);
  console.log(JSON.stringify({ output: OUT_DIR, evidence }, null, 2));
} finally {
  await browser.disconnect();
}

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createDevServer } from '../../scripts/dev_server.js';

const ROOT_DIR = path.resolve(process.cwd());
const stage = process.env.WHALE_FEEDBACK_STAGE || 'final';
const OUT_DIR = process.env.WHALE_FEEDBACK_OUT_DIR
  ? path.resolve(ROOT_DIR, process.env.WHALE_FEEDBACK_OUT_DIR)
  : path.join(ROOT_DIR, 'artifacts', 'vertical-slice', 'station01_sprint_c', stage);
const PORT = 8092;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const activeScreen = (screenId) => document.getElementById(screenId)?.classList.contains('active');
const chromePath = [
  process.env.CHROME_PATH,
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe'
].filter(Boolean).find((candidate) => fs.existsSync(candidate));

if (!chromePath) throw new Error('No se encontró Chrome o Edge para la secuencia de feedback');

fs.mkdirSync(OUT_DIR, { recursive: true });
const server = createDevServer();
await new Promise((resolve) => server.listen(PORT, '127.0.0.1', resolve));
let browser;

try {
  const puppeteerModule = await import('puppeteer-core');
  const puppeteer = puppeteerModule.default || puppeteerModule;
  browser = await puppeteer.launch({ executablePath: chromePath, headless: true, args: ['--no-sandbox'] });
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 800, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  await page.goto(`${BASE_URL}/`, { waitUntil: 'networkidle0' });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'networkidle0' });
  await page.click('#btnStartApp');
  await page.waitForFunction(activeScreen, {}, 'screen-login');
  await page.click('.avatar-card');
  await page.waitForFunction(activeScreen, {}, 'screen-narrative');
  await page.click('#btnNarrativeNext');
  await page.waitForFunction(activeScreen, {}, 'screen-map');
  await page.click('#station-1');
  await page.waitForFunction(activeScreen, {}, 'screen-game-whale');
  await page.waitForFunction(() => window.whaleGame?.qa && document.getElementById('whale-game-canvas')?.width > 0);
  await new Promise((resolve) => setTimeout(resolve, 900));

  const cases = [
    { outcome: 'hit', delays: [0, 80, 180] },
    { outcome: 'commission', delays: [0, 80, 180] },
    { outcome: 'empty', delays: [0, 80, 180] }
  ];
  const frames = [];

  for (const scenario of cases) {
    const state = await page.evaluate((outcome) => {
      const game = window.whaleGame;
      game.qa.stopWhaleVisualPreview();
      game.whales.length = 0;
      game.distractors.length = 0;
      game.particles.length = 0;
      game.ripples.length = 0;
      game.popups.length = 0;
      game.lensSplashes.length = 0;
      game.activeReticle = null;
      game.flashAlpha = 0;
      game.screenShake = 0;
      game.irisElapsed = game.irisTime;

      let point;
      if (outcome === 'hit') {
        point = game.qa.spawnWhale({ immediate: true });
      } else if (outcome === 'commission') {
        point = game.qa.spawnDistractor('turtle', { immediate: true });
      } else {
        const empty = game.qa.getInteractiveTargets().emptyWater;
        point = game.qa.toCanvasCoordinates(empty.clientX, empty.clientY);
      }
      const result = game.processTapAt(point.x ?? point.canvasX, point.y ?? point.canvasY);
      game.render();
      return {
        outcome,
        result,
        flashAlpha: game.flashAlpha,
        screenShake: game.screenShake,
        irisElapsed: game.irisElapsed,
        irisTime: game.irisTime,
        reticle: game.activeReticle ? {
          color: game.activeReticle.color,
          badgeText: game.activeReticle.badgeText,
          life: game.activeReticle.life
        } : null
      };
    }, scenario.outcome);

    for (const delayMs of scenario.delays) {
      if (delayMs > 0) await new Promise((resolve) => setTimeout(resolve, delayMs));
      const name = `${scenario.outcome}_${String(delayMs).padStart(3, '0')}ms.png`;
      const output = path.join(OUT_DIR, name);
      await page.screenshot({ path: output, fullPage: false });
      frames.push({ outcome: scenario.outcome, delayMs, name, bytes: fs.statSync(output).size, capturedAt: new Date().toISOString() });
    }
    frames.push({ outcome: scenario.outcome, state });
  }

  const manifest = {
    source: 'Chromium real, Station 01 production feedback through processTapAt and identified QA placement seam',
    viewport: '1280x800',
    deviceScaleFactor: 1,
    sourceRevision: execFileSync('git', ['rev-parse', 'HEAD'], { cwd: ROOT_DIR, encoding: 'utf8' }).trim(),
    rendererBlob: execFileSync('git', ['hash-object', 'app_estudiante/js/whale_canvas_engine.js'], { cwd: ROOT_DIR, encoding: 'utf8' }).trim(),
    captureScriptBlob: execFileSync('git', ['hash-object', 'tests/e2e/whale_feedback_sequence.js'], { cwd: ROOT_DIR, encoding: 'utf8' }).trim(),
    stage,
    visualPreview: false,
    placementSeam: 'window.whaleGame.qa.spawnWhale/spawnDistractor + processTapAt',
    frames
  };
  fs.writeFileSync(path.join(OUT_DIR, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
  console.log(JSON.stringify({ output: OUT_DIR, frames }, null, 2));
} finally {
  if (browser) await browser.close();
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
}

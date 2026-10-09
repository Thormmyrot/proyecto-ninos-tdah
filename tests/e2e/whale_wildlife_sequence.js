import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createDevServer } from '../../scripts/dev_server.js';

const ROOT_DIR = path.resolve(process.cwd());
const stage = process.env.WHALE_WILDLIFE_STAGE || 'final';
const OUT_DIR = process.env.WHALE_WILDLIFE_OUT_DIR
  ? path.resolve(ROOT_DIR, process.env.WHALE_WILDLIFE_OUT_DIR)
  : path.join(ROOT_DIR, 'artifacts', 'vertical-slice', 'station01_sprint_b', stage);
const PORT = 8091;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const activeScreen = (screenId) => document.getElementById(screenId)?.classList.contains('active');
const chromePath = [
  process.env.CHROME_PATH,
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe'
].filter(Boolean).find((candidate) => fs.existsSync(candidate));

if (!chromePath) throw new Error('No se encontró Chrome o Edge para la secuencia visual');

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
  await new Promise((resolve) => setTimeout(resolve, 1200));

  const frames = [];
  for (const type of ['turtle', 'dolphin']) {
    await page.evaluate((actorType) => {
      const game = window.whaleGame;
      game.distractors.length = 0;
      game.whales.length = 0;
      game.qa.stopWhaleVisualPreview();
      game.qa.spawnDistractor(actorType, { immediate: true });
    }, type);
    for (let index = 0; index < 4; index += 1) {
      const name = `${type}_${String(index).padStart(2, '0')}_${index * 160}ms.png`;
      const output = path.join(OUT_DIR, name);
      await page.screenshot({ path: output, fullPage: false });
      frames.push({ type, name, bytes: fs.statSync(output).size, capturedAt: new Date().toISOString() });
      if (index < 3) await new Promise((resolve) => setTimeout(resolve, 160));
    }
  }

  const manifest = {
    source: 'Chromium real, Station 01 production renderer with identified QA placement seam',
    viewport: '1280x800',
    deviceScaleFactor: 1,
    sourceRevision: execFileSync('git', ['rev-parse', 'HEAD'], { cwd: ROOT_DIR, encoding: 'utf8' }).trim(),
    rendererBlob: execFileSync('git', ['hash-object', 'app_estudiante/js/whale_canvas_engine.js'], { cwd: ROOT_DIR, encoding: 'utf8' }).trim(),
    captureScriptBlob: execFileSync('git', ['hash-object', 'tests/e2e/whale_wildlife_sequence.js'], { cwd: ROOT_DIR, encoding: 'utf8' }).trim(),
    stage,
    visualPreview: false,
    placementSeam: 'window.whaleGame.qa.spawnDistractor(type, { immediate: true })',
    intervalMs: 160,
    frames
  };
  fs.writeFileSync(path.join(OUT_DIR, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
  console.log(JSON.stringify({ output: OUT_DIR, frames }, null, 2));
} finally {
  if (browser) await browser.close();
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
}

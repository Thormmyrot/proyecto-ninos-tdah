import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createDevServer } from '../../scripts/dev_server.js';

const ROOT_DIR = path.resolve(process.cwd());
const stage = process.env.WHALE_SEQUENCE_STAGE || 'final';
const visualPreview = process.env.WHALE_SEQUENCE_PREVIEW === '1';
const OUT_DIR = process.env.WHALE_SEQUENCE_OUT_DIR
  ? path.resolve(ROOT_DIR, process.env.WHALE_SEQUENCE_OUT_DIR)
  : path.join(ROOT_DIR, 'artifacts', 'vertical-slice', 'whale_quality_pass_20260924', stage);
const PORT = 8090;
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
  await page.waitForSelector('#whale-game-canvas');
  await page.waitForFunction(() => document.getElementById('whale-game-canvas')?.width > 0);
  await new Promise((resolve) => setTimeout(resolve, 2200));
  if (visualPreview) {
    await page.evaluate(() => window.whaleGame.qa.startWhaleVisualPreview());
  }
  const intervalMs = visualPreview ? 500 : 180;
  const frameCount = visualPreview ? 10 : 7;
  const frames = [];
  const sourceRevision = execFileSync('git', ['rev-parse', 'HEAD'], {
    cwd: ROOT_DIR,
    encoding: 'utf8'
  }).trim();
  const rendererBlob = execFileSync('git', ['hash-object', 'app_estudiante/js/whale_canvas_engine.js'], {
    cwd: ROOT_DIR,
    encoding: 'utf8'
  }).trim();
  const captureScriptBlob = execFileSync('git', ['hash-object', 'tests/e2e/whale_visual_sequence.js'], {
    cwd: ROOT_DIR,
    encoding: 'utf8'
  }).trim();
  const performanceSample = await page.evaluate(async () => {
    const frameTimes = [];
    let previous = performance.now();
    await new Promise((resolve) => {
      const sample = (now) => {
        frameTimes.push(now - previous);
        previous = now;
        if (frameTimes.length >= 180) resolve();
        else requestAnimationFrame(sample);
      };
      requestAnimationFrame(sample);
    });
    const sorted = [...frameTimes].sort((a, b) => a - b);
    return {
      frameCount: frameTimes.length,
      averageFrameTimeMs: frameTimes.reduce((sum, value) => sum + value, 0) / frameTimes.length,
      p95FrameTimeMs: sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))],
      maxFrameTimeMs: sorted[sorted.length - 1]
    };
  });
  for (let i = 0; i < frameCount; i += 1) {
    const name = `whale_${String(i).padStart(2, '0')}_${i * intervalMs}ms.png`;
    const output = path.join(OUT_DIR, name);
    await page.screenshot({ path: output, fullPage: false });
    frames.push({
      name,
      bytes: fs.statSync(output).size,
      capturedAt: new Date().toISOString()
    });
    if (i < frameCount - 1) await new Promise((resolve) => setTimeout(resolve, intervalMs));
  }
  fs.writeFileSync(path.join(OUT_DIR, 'manifest.json'), `${JSON.stringify({
    source: 'Chromium real, local production gameplay, station 1 Ballenas',
    viewport: '1280x800',
    deviceScaleFactor: 1,
    sourceRevision,
    rendererBlob,
    captureScriptBlob,
    stage,
    visualPreview,
    intervalMs,
    performanceSample,
    renderer: 'app_estudiante/js/whale_canvas_engine.js::renderWhaleHero',
    frames
  }, null, 2)}\n`);
  console.log(JSON.stringify({ output: OUT_DIR, frames }, null, 2));
} finally {
  if (browser) await browser.close();
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
}

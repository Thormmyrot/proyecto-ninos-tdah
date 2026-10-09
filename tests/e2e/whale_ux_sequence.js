import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createDevServer } from '../../scripts/dev_server.js';

const ROOT_DIR = path.resolve(process.cwd());
const stage = process.env.WHALE_UX_STAGE || 'after';
const OUT_DIR = path.resolve(ROOT_DIR, process.env.WHALE_UX_OUT_DIR || `artifacts/vertical-slice/station01_sprint_d_${stage}`);
const PORT = 8093;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const activeScreen = (screenId) => document.getElementById(screenId)?.classList.contains('active');
const viewports = [
  { name: 'desktop', width: 1280, height: 800 },
  { name: 'tablet', width: 1024, height: 768 },
  { name: 'compact', width: 915, height: 412 }
];
const chromePath = [
  process.env.CHROME_PATH,
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe'
].filter(Boolean).find((candidate) => fs.existsSync(candidate));

if (!chromePath) throw new Error('No se encontró Chrome o Edge para la secuencia UX');

fs.mkdirSync(OUT_DIR, { recursive: true });
const server = createDevServer();
await new Promise((resolve) => server.listen(PORT, '127.0.0.1', resolve));
let browser;

try {
  const puppeteerModule = await import('puppeteer-core');
  const puppeteer = puppeteerModule.default || puppeteerModule;
  browser = await puppeteer.launch({ executablePath: chromePath, headless: true, args: ['--no-sandbox'] });
  const frames = [];

  for (const viewport of viewports) {
    const page = await browser.newPage();
    await page.setViewport({ ...viewport, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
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
    await new Promise((resolve) => setTimeout(resolve, 500));
    await page.evaluate(() => {
      window.whaleGame?.callbacks?.onPolaroid?.([{
        level: 1,
        poseTitle: 'Salto de prueba UX',
        dataUrl: null
      }]);
    });

    const capture = async (state) => {
      const name = `${viewport.name}_${state}.png`;
      const output = path.join(OUT_DIR, name);
      await page.screenshot({ path: output, fullPage: false });
      frames.push({ viewport, state, name, bytes: fs.statSync(output).size, capturedAt: new Date().toISOString() });
    };

    await capture('gameplay');
    await page.click('#btnPauseGame');
    await page.waitForSelector('#modalGamePause.show');
    await capture('pause');
    await page.click('#btnResumePause');

    await page.evaluate(() => {
      const modal = document.getElementById('modalLevelComplete');
      if (modal) modal.classList.add('show');
    });
    await capture('result');

    const metrics = await page.evaluate(() => {
      const screen = document.getElementById('screen-game-whale');
      const instruction = document.getElementById('hudWhaleInstruction');
      const pause = document.getElementById('btnPauseGame');
      const timer = document.getElementById('hudGameTimer');
      const thumbnails = [...document.querySelectorAll('#polaroidTrayThumbnails .polaroid-thumbnail')];
      const rect = (element) => element ? element.getBoundingClientRect().toJSON() : null;
      return {
        screenOverflow: screen ? getComputedStyle(screen).overflow : null,
        instructionFontSize: instruction ? getComputedStyle(instruction).fontSize : null,
        pauseFontSize: pause ? getComputedStyle(pause).fontSize : null,
        timerFontSize: timer ? getComputedStyle(timer).fontSize : null,
        pauseRect: rect(pause),
        thumbnails: thumbnails.map((item) => ({
          tagName: item.tagName,
          type: item.getAttribute('type'),
          ariaLabel: item.getAttribute('aria-label'),
          tabIndex: item.tabIndex,
          rect: rect(item)
        }))
      };
    });
    frames.push({ viewport, metrics });
    await page.close();
  }

  const manifest = {
    source: 'Chromium real, Station 01 production navigation; result modal opened through a visual-state seam after gameplay/pause capture',
    sourceRevision: execFileSync('git', ['rev-parse', 'HEAD'], { cwd: ROOT_DIR, encoding: 'utf8' }).trim(),
    cssBlob: execFileSync('git', ['hash-object', 'app_estudiante/css/student_app.css'], { cwd: ROOT_DIR, encoding: 'utf8' }).trim(),
    coordinatorBlob: execFileSync('git', ['hash-object', 'app_estudiante/js/whale_game_coordinator.js'], { cwd: ROOT_DIR, encoding: 'utf8' }).trim(),
    captureScriptBlob: execFileSync('git', ['hash-object', 'tests/e2e/whale_ux_sequence.js'], { cwd: ROOT_DIR, encoding: 'utf8' }).trim(),
    stage,
    deviceScaleFactor: 1,
    visualPreview: false,
    frames
  };
  fs.writeFileSync(path.join(OUT_DIR, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
  console.log(JSON.stringify({ output: OUT_DIR, frameCount: frames.length }, null, 2));
} finally {
  if (browser) await browser.close();
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
}

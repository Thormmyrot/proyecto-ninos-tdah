import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import puppeteer from 'puppeteer-core';
import { createDevServer } from '../../scripts/dev_server.js';

const stage = process.argv[2];
assert.ok(['before', 'after'].includes(stage), 'Use before or after');
const out = path.resolve('artifacts/station01-whale-master-pass01', stage);
fs.mkdirSync(out, { recursive: true });
const executablePath = ['C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(fs.existsSync);
const server = createDevServer();
await new Promise(resolve => server.listen(8093, '127.0.0.1', resolve));
let browser;
const errors = [];
// El archivo productivo estaba limpio al iniciar el pase. HEAD es el antes.
const rendererSource = stage === 'before'
  ? execFileSync('git', ['show', 'HEAD:app_estudiante/js/whale_canvas_engine.js'], { encoding: 'utf8' })
  : fs.readFileSync('app_estudiante/js/whale_canvas_engine.js', 'utf8');
try {
  browser = await puppeteer.launch({ executablePath, headless: true });
  const page = await browser.newPage();
  page.on('pageerror', error => errors.push(error.message));
  if (stage === 'before') {
    await page.setRequestInterception(true);
    page.on('request', request => request.url().endsWith('/js/whale_canvas_engine.js')
      ? request.respond({ status: 200, contentType: 'application/javascript', body: rendererSource })
      : request.continue());
  }
  await page.setViewport({ width: 1280, height: 800, deviceScaleFactor: 1 });
  await page.goto('http://127.0.0.1:8093', { waitUntil: 'networkidle0' });
  for (const selector of ['#btnStartApp', '.avatar-card', '#btnNarrativeNext', '#station-1']) {
    await page.waitForSelector(selector, { visible: true });
    await page.click(selector);
  }
  await page.waitForFunction(() => window.whaleGame?.isRunning);
  await page.evaluate(() => {
    const g = window.whaleGame;
    g.pause({ supervisor: true });
    g.scheduler.cancelFrame(g.animId);
    g.animId = null;
    g.whales = [];
    g.distractors = [];
    g.particles = [];
    g.gameTime = 4;
  });
  for (let i = 0; i < 8; i++) {
    await page.evaluate(i => {
      const g = window.whaleGame;
      g.qa.startWhaleVisualPreview({ x: g.width * .5, y: g.height * .40,
        waterY: g.height * .54, phase: i * .85, scale: .82, z: .85 });
      g.updateWhaleVisualRig(g.qaVisualWhale, 0);
      g.isPaused = false;
      g.render();
      g.isPaused = true;
    }, i);
    await page.screenshot({ path: path.join(out, `phase-${i}.png`) });
  }
  // Actores reales a tiempos controlados: emergencia, pose y salida.
  for (const behavior of ['breach', 'fluke_dive']) {
    for (const progress of [0.06, 0.25, 0.5, 0.75, 0.98, 1.15, 1.32]) {
      await page.evaluate(({ behavior, progress }) => {
        const g = window.whaleGame;
        g.qa.stopWhaleVisualPreview();
        g.whales = [];
        g.particles = [];
        g.qa.spawnWhale();
        const w = g.whales[0];
        Object.assign(w, { behavior, progress: 0, startX: g.width * .38,
          targetX: g.width * .38, waterY: g.height * .43, scale: .82,
          z: .85, facing: 1, duration: 3.5, visualPhase: 0, visualSpeed: 2.9,
          angle: 0, hitCaptured: true, omissionCounted: true });
        for (let remaining = progress * w.duration; remaining > 0;) {
          const dt = Math.min(1 / 60, remaining);
          g.updateWhales(dt);
          g.updateParticles(dt);
          remaining -= dt;
        }
        g.isPaused = false;
        g.render();
        g.isPaused = true;
      }, { behavior, progress });
      await page.screenshot({ path: path.join(out, `${behavior}-${progress}.png`) });
    }
  }
  const regression = await page.evaluate(() => {
    const g = window.whaleGame;
    g.qa.stopWhaleVisualPreview();
    g.resume({ supervisor: true });
    g.qa.spawnWhale();
    return { running: g.isRunning, whales: g.whales.length, level: g.currentLevel };
  });
  assert.equal(regression.running, true);
  assert.ok(regression.whales > 0);
  assert.deepEqual(errors, []);
  fs.writeFileSync(path.join(out, 'manifest.json'), JSON.stringify({ stage,
    source: 'Real Chromium screenshots; fixed QA presentation, same scale and phase inputs',
    rendererSHA256: createHash('sha256').update(rendererSource).digest('hex'),
    regression, errors }, null, 2));
  console.log(JSON.stringify({ out, regression, errors }));
} finally {
  await browser?.close();
  await new Promise(resolve => server.close(resolve));
}

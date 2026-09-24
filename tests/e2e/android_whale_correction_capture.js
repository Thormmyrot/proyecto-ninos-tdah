import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const stage = process.env.WHALE_ANDROID_SEQUENCE_STAGE || 'correction';
const visualPreview = process.env.WHALE_ANDROID_VISUAL_PREVIEW === '1';
const OUT_DIR = path.join(ROOT_DIR, 'artifacts', 'android-device', 'whale_quality_pass_20260924', stage);
const wait = (ms) => new Promise(resolve => setTimeout(resolve, ms));

async function activeScreen(page) {
  return page.evaluate(() => document.querySelector('.app-screen.active')?.id || null);
}

async function enterWhales(page) {
  let screen = await activeScreen(page);
  if (screen === 'screen-splash') {
    await page.click('#btnStartApp');
    await wait(180);
    screen = await activeScreen(page);
  }
  if (screen === 'screen-login') {
    await page.click('.avatar-card:nth-of-type(3)');
    await wait(180);
    screen = await activeScreen(page);
  }
  if (screen === 'screen-narrative') {
    await page.click('#btnNarrativeNext');
    await wait(180);
    screen = await activeScreen(page);
  }
  assert.equal(screen, 'screen-map', `La ruta productiva debe llegar al mapa; actual: ${screen}`);
  await page.click('#station-1');
  await page.waitForFunction(() => window.whaleGame?.qa?.getMetrics()?.isRunning);
  await page.waitForSelector('.btn-select-lvl');
  await page.click('.btn-select-lvl');
  await page.waitForFunction(() => !document.querySelector('.btn-select-lvl')?.offsetParent);
  await page.evaluate(() => window.resumeWhaleGame());
  await page.waitForFunction(() => !window.whaleGame.qa.getMetrics().isPaused);
}

async function measureRaf(page) {
  return page.evaluate(() => new Promise(resolve => {
    const stamps = [];
    const started = performance.now();
    const sample = (now) => {
      stamps.push(now);
      if (now - started >= 5000) {
        const deltas = stamps.slice(1).map((stamp, index) => stamp - stamps[index]).sort((a, b) => a - b);
        const pick = (p) => deltas[Math.min(deltas.length - 1, Math.floor((deltas.length - 1) * p))];
        resolve({
          durationMs: stamps.at(-1) - stamps[0],
          frames: stamps.length,
          fps: (stamps.length - 1) * 1000 / (stamps.at(-1) - stamps[0]),
          medianFrameMs: pick(0.5),
          p95FrameMs: pick(0.95),
          maxFrameMs: deltas.at(-1)
        });
        return;
      }
      requestAnimationFrame(sample);
    };
    requestAnimationFrame(sample);
  }));
}

const { default: puppeteer } = await import('puppeteer-core');
await fs.mkdir(OUT_DIR, { recursive: true });
const browser = await puppeteer.connect({ browserURL: 'http://127.0.0.1:9222' });
try {
  const [page] = await browser.pages();
  assert.ok(page, 'Debe existir un WebView remoto del TECNO');
  await enterWhales(page);
  if (visualPreview) {
    await page.evaluate(() => window.whaleGame.qa.startWhaleVisualPreview());
  } else {
    await page.evaluate(() => window.whaleGame.qa.spawnWhale({ immediate: true }));
  }
  const raf = await measureRaf(page);
  if (!visualPreview) {
    await page.evaluate(() => window.whaleGame.qa.spawnWhale({ immediate: true }));
  }
  const frames = [];
  const intervalMs = visualPreview ? 500 : 180;
  const frameCount = visualPreview ? 10 : 7;
  for (let index = 0; index < frameCount; index += 1) {
    const name = `whale_${String(index).padStart(2, '0')}.png`;
    await page.screenshot({ path: path.join(OUT_DIR, name) });
    frames.push({ file: name, offsetMs: index * intervalMs });
    if (index < frameCount - 1) await wait(intervalMs);
  }
  const metrics = await page.evaluate(() => window.whaleGame.qa.getMetrics());
  await fs.writeFile(path.join(OUT_DIR, 'manifest.json'), `${JSON.stringify({
    schema: 'neuroaventura.android-whale-sequence.v1',
    capturedAt: new Date().toISOString(),
    stage,
    source: 'TECNO KJ6 WebView remote debugging, production route to Ballenas',
    visualPreview,
    intervalMs,
    frames,
    raf,
    whaleMetrics: metrics
  }, null, 2)}\n`);
  console.log(JSON.stringify({ outDir: OUT_DIR, frames: frames.length, raf }, null, 2));
} finally {
  await browser.disconnect();
}

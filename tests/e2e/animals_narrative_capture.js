import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { createDevServer } from '../../scripts/dev_server.js';

const ROOT_DIR = path.resolve(process.cwd());
const OUT_DIR = path.join(ROOT_DIR, 'artifacts', 'vertical-slice', 'station2_jungle_narrative_20260924');
const PORT = 8092;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const chromePath = [
  process.env.CHROME_PATH,
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe'
].filter(Boolean).find((candidate) => fs.existsSync(candidate));

if (!chromePath) throw new Error('No se encontró Chrome o Edge para la evidencia de la Selva');
fs.mkdirSync(OUT_DIR, { recursive: true });

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const activeScreen = (id) => document.getElementById(id)?.classList.contains('active');

const server = createDevServer();
await new Promise((resolve) => server.listen(PORT, '127.0.0.1', resolve));
let browser;
try {
  const puppeteerModule = await import('puppeteer-core');
  const puppeteer = puppeteerModule.default || puppeteerModule;
  browser = await puppeteer.launch({ executablePath: chromePath, headless: true, args: ['--no-sandbox', '--disable-gpu'] });
  const page = await browser.newPage();
  await page.setViewport({ width: 1230, height: 540, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await page.goto(`${BASE_URL}/`, { waitUntil: 'networkidle0' });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'networkidle0' });
  await page.tap('#btnStartApp');
  await page.waitForFunction(activeScreen, {}, 'screen-login');
  await page.tap('.avatar-card');
  await page.waitForFunction(activeScreen, {}, 'screen-narrative');
  await page.tap('#btnNarrativeNext');
  await page.waitForFunction(activeScreen, {}, 'screen-map');
  await page.evaluate(() => window.sessionState.unlockAllStations());
  await page.tap('#station-2');
  await page.waitForFunction(activeScreen, {}, 'screen-game-animals');
  await page.waitForFunction(() => window.animalsGame?.state === 'LISTENING');

  const listening = await page.evaluate(() => {
    const scene = document.getElementById('animalsExpeditionScene')?.getBoundingClientRect();
    const explorer = document.getElementById('animalsExplorer')?.getBoundingClientRect();
    const choicesVisible = document.getElementById('animalsRecallStage')?.style.display !== 'none';
    return {
      sceneVisible: Boolean(scene && scene.width > 300 && scene.top >= 0 && scene.bottom <= innerHeight),
      explorerVisible: Boolean(explorer && explorer.width > 20 && explorer.bottom <= innerHeight),
      choicesHidden: !choicesVisible
    };
  });
  assert.deepEqual(listening, { sceneVisible: true, explorerVisible: true, choicesHidden: true });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: path.join(OUT_DIR, '01_listening_tecno_css.png'), fullPage: false });
  const narrativeSequence = ['01_walking.png'];
  await page.screenshot({ path: path.join(OUT_DIR, narrativeSequence[0]), fullPage: false });

  await page.waitForFunction(() => window.animalsGame?.state === 'RETENTION', { timeout: 9000 });
  const retaining = await page.evaluate(() => {
    const explorer = document.getElementById('animalsExplorer');
    const rect = explorer?.getBoundingClientRect();
    const style = explorer ? getComputedStyle(explorer) : null;
    return {
      reacts: document.querySelector('.animals-game-viewport')?.classList.contains('is-retaining') || false,
      headline: document.getElementById('animalsListeningHeading')?.textContent || '',
      scrollY: window.scrollY,
      explorer: {
        fullyInsideViewport: Boolean(rect && rect.width > 20 && rect.left >= 0 && rect.top >= 0 && rect.right <= innerWidth && rect.bottom <= innerHeight),
        visible: Boolean(style && style.display !== 'none' && style.visibility !== 'hidden' && Number(style.opacity) > 0.5)
      }
    };
  });
  assert.equal(retaining.reacts, true);
  assert.match(retaining.headline, /mueve entre las hojas/i);
  assert.equal(retaining.scrollY, 0, 'la retención no debe desplazar el viewport');
  assert.deepEqual(retaining.explorer, { fullyInsideViewport: true, visible: true }, 'la reacción debe conservar al explorador completo y visible');
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: path.join(OUT_DIR, '02_retention_tecno_css.png'), fullPage: false });
  narrativeSequence.push('02_reacting.png');
  await page.screenshot({ path: path.join(OUT_DIR, narrativeSequence[1]), fullPage: false });

  await page.waitForFunction(() => window.animalsGame?.state === 'RECALL', { timeout: 9000 });
  const recall = await page.evaluate(() => {
    const banner = document.querySelector('.jungle-discovery-banner')?.getBoundingClientRect();
    const card = document.querySelector('.animal-choice-card-btn')?.getBoundingClientRect();
    return {
      discoveryVisible: Boolean(banner && banner.width > 100 && banner.top >= 0),
      choiceTarget: Boolean(card && card.width >= 48 && card.height >= 48),
      sceneVisible: document.getElementById('animalsListeningStage')?.style.display === 'flex',
      explorerVisible: (() => {
        const explorer = document.getElementById('animalsExplorer');
        const rect = explorer?.getBoundingClientRect();
        const style = explorer ? getComputedStyle(explorer) : null;
        return Boolean(rect && rect.width > 20 && rect.left >= 0 && rect.top >= 0 && rect.right <= innerWidth && rect.bottom <= innerHeight && style && style.visibility !== 'hidden' && Number(style.opacity) > 0.5);
      })()
    };
  });
  assert.deepEqual(recall, { discoveryVisible: true, choiceTarget: true, sceneVisible: true, explorerVisible: true });
  await page.evaluate(() => window.scrollTo(0, 0));
  const captureTemporalFrame = async (file) => {
    const metadata = await page.evaluate(async () => {
      document.documentElement.classList.add('capture-freeze');
      await new Promise((resolve) => requestAnimationFrame(resolve));
      return {
        state: window.animalsGame?.state || null,
        capturedAtMs: Math.round(performance.now()),
        scrollY: window.scrollY,
        visibleFauna: [...document.querySelectorAll('.animal-world-choice')].filter((node) => Number(getComputedStyle(node).opacity) > 0.05).length
      };
    });
    await page.screenshot({ path: path.join(OUT_DIR, file), fullPage: false });
    await page.evaluate(() => document.documentElement.classList.remove('capture-freeze'));
    return { file, ...metadata };
  };
  await wait(160);
  const faunaPartial = await captureTemporalFrame('03_fauna_partial.png');
  assert.equal(faunaPartial.scrollY, 0, 'la captura parcial no debe desplazar el viewport');
  assert.ok(faunaPartial.visibleFauna > 0 && faunaPartial.visibleFauna < 3, 'la captura parcial debe mostrar fauna emergiendo, no el estado final');
  await wait(700);
  const faunaFinal = await captureTemporalFrame('04_fauna_final.png');
  assert.equal(faunaFinal.scrollY, 0, 'la captura final no debe desplazar el viewport');
  assert.equal(faunaFinal.visibleFauna, 3, 'la captura final debe completar las tres opciones del nivel 1');

  await page.evaluate(() => window.startAnimalsGameSession(3));
  await page.waitForFunction(() => window.animalsGame?.state === 'RECALL', { timeout: 20000 });
  await wait(750);
  const levelThreeRecall = await page.evaluate(() => {
    const choices = [...document.querySelectorAll('.animal-world-choice')];
    const slots = [...document.querySelectorAll('.animals-slot-box')];
    return {
      choices: choices.length,
      slots: slots.length,
      allTargetsVisible: choices.every((choice) => {
        const rect = choice.getBoundingClientRect();
        return rect.width >= 48 && rect.height >= 48 && rect.top >= 0 && rect.bottom <= innerHeight;
      }),
      allSlotsVisible: slots.every((slot) => {
        const rect = slot.getBoundingClientRect();
        return rect.top >= 0 && rect.bottom <= innerHeight;
      })
    };
  });
  assert.deepEqual(levelThreeRecall, { choices: 5, slots: 4, allTargetsVisible: true, allSlotsVisible: true });
  await page.screenshot({ path: path.join(OUT_DIR, '05_recall_level3_tecno_css.png'), fullPage: false });

  fs.writeFileSync(path.join(OUT_DIR, 'manifest.json'), `${JSON.stringify({
    source: 'Chromium real; ruta splash → perfil → narrativa → mapa → Estación 2',
    viewport: '1230x540 CSS, DPR 2, mobile/touch emulation',
    checks: { listening, retaining, recall },
    evidence: ['01_listening_tecno_css.png', '02_retention_tecno_css.png', '03_fauna_partial.png', '04_fauna_final.png', '05_recall_level3_tecno_css.png'],
    temporalSequence: [...narrativeSequence, faunaPartial, faunaFinal],
    levelThreeRecall,
    limits: ['Evidencia web Chromium; no sustituye validación física TECNO.']
  }, null, 2)}\n`);
  console.log(JSON.stringify({ output: OUT_DIR, checks: { listening, retaining, recall } }, null, 2));
} finally {
  if (browser) await browser.close();
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
}

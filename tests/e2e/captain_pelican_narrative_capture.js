import fs from 'node:fs';
import path from 'node:path';
import { createDevServer } from '../../scripts/dev_server.js';

const ROOT_DIR = path.resolve(process.cwd());
const OUT_DIR = path.join(ROOT_DIR, 'artifacts', 'vertical-slice', 'station1_captain_pelican_20260924');
const PORT = 8091;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const chromePath = [
  process.env.CHROME_PATH,
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe'
].filter(Boolean).find((candidate) => fs.existsSync(candidate));

if (!chromePath) throw new Error('No se encontró Chrome o Edge para la evidencia del Capitán Pelícano');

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
  await page.tap('#btnStartApp');
  await page.waitForSelector('.avatar-card');
  await page.tap('.avatar-card');
  await page.waitForSelector('#screen-narrative.active .captain-pelican-stage img');
  await page.screenshot({ path: path.join(OUT_DIR, 'narrative_ready_1280x800.png'), fullPage: false });

  const before = await page.evaluate(() => ({
    assetLoaded: document.querySelector('.captain-pelican-stage img')?.complete,
    duckInNarrative: document.getElementById('screen-narrative')?.textContent.includes('🦆') || false,
    narrativeActive: document.getElementById('screen-narrative')?.classList.contains('active') || false
  }));
  if (!before.assetLoaded || before.duckInNarrative || !before.narrativeActive) {
    throw new Error(`Contrato narrativo inválido: ${JSON.stringify(before)}`);
  }

  await page.setViewport({ width: 1230, height: 540, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await page.screenshot({ path: path.join(OUT_DIR, 'narrative_ready_tecno_landscape_css.png'), fullPage: false });
  const mobileLayout = await page.evaluate(() => {
    const stage = document.querySelector('.captain-pelican-stage')?.getBoundingClientRect();
    const dialog = document.querySelector('.pelican-dialog-box')?.getBoundingClientRect();
    const next = document.getElementById('btnNarrativeNext')?.getBoundingClientRect();
    return {
      stageVisible: Boolean(stage && stage.width > 100 && stage.top >= 0),
      dialogVisible: Boolean(dialog && dialog.width > 0 && dialog.bottom <= window.innerHeight),
      nextTouchTarget: Boolean(next && next.width >= 48 && next.height >= 48)
    };
  });
  if (!mobileLayout.stageVisible || !mobileLayout.dialogVisible || !mobileLayout.nextTouchTarget) {
    throw new Error(`Layout TECNO inválido: ${JSON.stringify(mobileLayout)}`);
  }
  await page.setViewport({ width: 1280, height: 800, deviceScaleFactor: 1, isMobile: true, hasTouch: true });

  await page.waitForSelector('#btnNarrativeNext:not([disabled])');
  await page.click('#btnNarrativeNext');
  await page.waitForFunction(() => document.getElementById('screen-narrative')?.classList.contains('narrative-is-leaving'));
  await new Promise((resolve) => setTimeout(resolve, 80));
  await page.screenshot({ path: path.join(OUT_DIR, 'narrative_farewell_1280x800.png'), fullPage: false });
  await page.waitForSelector('#screen-map.active');
  fs.writeFileSync(path.join(OUT_DIR, 'manifest.json'), `${JSON.stringify({
    source: 'Chromium real, ruta productiva splash → perfil → narrativa → mapa',
    viewport: '1280x800',
    checks: { ...before, mobileLayout },
    evidence: ['narrative_ready_1280x800.png', 'narrative_ready_tecno_landscape_css.png', 'narrative_farewell_1280x800.png']
  }, null, 2)}\n`);
  console.log(JSON.stringify({ output: OUT_DIR, checks: before }, null, 2));
} finally {
  if (browser) await browser.close();
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
}

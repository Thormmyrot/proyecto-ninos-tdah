import puppeteer from 'puppeteer-core';
import { execSync } from 'child_process';

const delay = ms => new Promise(r => setTimeout(r, ms));

function screencap(filename) {
  execSync(`adb -s 10892373C79572E7 shell screencap -p /sdcard/${filename} && adb -s 10892373C79572E7 pull /sdcard/${filename} artifacts/${filename}`, { shell: 'cmd.exe' });
  console.log(`[DeviceTest] Screencap saved to artifacts/${filename}`);
}

async function run() {
  console.log('[DeviceTest] Detecting active WebView devtools socket...');
  const unixOut = execSync('adb -s 10892373C79572E7 shell "cat /proc/net/unix | grep webview_devtools_remote"').toString();
  const match = unixOut.match(/@(webview_devtools_remote_\d+)/);
  if (!match) throw new Error('Could not find webview devtools socket on device');
  const socketName = match[1];
  console.log('[DeviceTest] Found webview socket:', socketName);

  execSync(`adb -s 10892373C79572E7 forward tcp:9222 localabstract:${socketName}`);

  console.log('[DeviceTest] Connecting Puppeteer to physical device WebView at http://127.0.0.1:9222...');
  const browser = await puppeteer.connect({
    browserURL: 'http://127.0.0.1:9222',
    defaultViewport: null
  });

  const pages = await browser.pages();
  const page = pages.find(p => p.url().includes('localhost')) || pages[0];
  console.log('[DeviceTest] Connected to page:', page.url());

  // Disable pointer location debug overlay for clean screenshots
  execSync('adb -s 10892373C79572E7 shell settings put system pointer_location 0');

  // Navigate to map and start Station 2 cleanly
  console.log('[DeviceTest] Initializing Station 2 session...');
  await page.evaluate(() => {
    // If not at Station 2 screen, navigate to it
    if (window.showScreen) {
      window.showScreen('screen-game-animals');
    }
    if (window.startAnimalsGameSession) {
      window.startAnimalsGameSession(1);
    }
  });

  await delay(1200);

  // STEP 1: Capture Cabin Intro
  console.log('[DeviceTest] STEP 1: Capturing Cabin Intro...');
  screencap('device_station2_1_cabin.png');

  // STEP 2: Exit Cabin and enter Trail
  console.log('[DeviceTest] STEP 2: Starting trail exploration...');
  await page.evaluate(() => {
    const btn = document.getElementById('btnCabinStartTrail');
    if (btn) btn.click();
  });
  await delay(1200);
  screencap('device_station2_2_trail_exploration.png');

  // STEP 3: Walk to Toucan beacon and open Field Guide
  console.log('[DeviceTest] STEP 3: Discovering Toucan beacon...');
  await page.evaluate(() => {
    if (window.jungleCanvasEngine) {
      const beacon = window.jungleCanvasEngine.world?.beacons?.find(b => b.animalId === 'toucan');
      if (beacon) {
        window.jungleCanvasEngine.player.x = beacon.x;
        window.jungleCanvasEngine.player.y = beacon.y;
        window.jungleCanvasEngine.checkBeacons();
      }
    }
  });
  await delay(1500);
  screencap('device_station2_3_animal_discovery.png');

  // Play real audio on phone
  console.log('[DeviceTest] Playing Toucan sound on phone speaker...');
  await page.evaluate(async () => {
    if (window.audioEngine?.playAnimalSound) {
      await window.audioEngine.playAnimalSound('toucan');
    }
  });
  await delay(1000);

  // STEP 4: Discover all remaining 4 animals to complete tutorial
  console.log('[DeviceTest] STEP 4: Discovering all 5 animals...');
  const remaining = ['monkey', 'macaw', 'frog', 'jaguar'];
  for (const a of remaining) {
    await page.evaluate((animId) => {
      const btnCont = document.getElementById('btnFaunaModalContinue');
      if (btnCont) btnCont.click();

      const beacon = window.jungleCanvasEngine?.world?.beacons?.find(b => b.animalId === animId);
      if (beacon && window.jungleCanvasEngine) {
        window.jungleCanvasEngine.player.x = beacon.x;
        window.jungleCanvasEngine.player.y = beacon.y;
        window.jungleCanvasEngine.checkBeacons();
      }
    }, a);
    await delay(600);
  }

  // Click continue on final animal modal to trigger "Cuaderno de campo completo" modal
  console.log('[DeviceTest] Triggering tutorial complete modal...');
  await page.evaluate(() => {
    const btnCont = document.getElementById('btnFaunaModalContinue');
    if (btnCont) btnCont.click();
  });
  await delay(1200);
  screencap('device_station2_4_tutorial_complete.png');

  // STEP 5: Start Level 1 Encounters
  console.log('[DeviceTest] STEP 5: Transitioning to Level 1 Encounters...');
  await page.evaluate(() => {
    const btnStart = document.getElementById('btnStartAnimalsLevel1');
    if (btnStart) btnStart.click();
  });
  await delay(1500);
  screencap('device_station2_5_level1_trail.png');

  // STEP 6: Walk to First Encounter Group
  console.log('[DeviceTest] STEP 6: Approaching first 3-animal encounter group...');
  const encInfo = await page.evaluate(async () => {
    const enc = window.jungleCanvasEngine?.activeEncounters?.[0];
    if (enc && window.jungleCanvasEngine) {
      window.jungleCanvasEngine.player.x = enc.x;
      window.jungleCanvasEngine.player.y = enc.y;
      if (typeof window.jungleCanvasEngine.options?.onEncounterTrigger === 'function') {
        window.jungleCanvasEngine.options.onEncounterTrigger(enc);
      }
      return {
        id: enc.id,
        animals: enc.animals,
        order: enc.playbackOrder
      };
    }
    return null;
  });
  console.log('[DeviceTest] Encounter triggered:', JSON.stringify(encInfo));

  // Wait for the sequence audio to finish (3 sounds + pauses ~4.5s)
  console.log('[DeviceTest] Listening to audio sequence on phone speaker...');
  await delay(5000);

  // Capture encounter recall stage
  screencap('device_station2_6_encounter_recall.png');

  // STEP 7: Select animal choices in the recall interface
  console.log('[DeviceTest] STEP 7: Selecting correct sequence order on touch screen...');
  if (encInfo && encInfo.order) {
    for (const animalKey of encInfo.order) {
      await page.evaluate((key) => {
        const btn = document.querySelector(`.animal-choice-card-btn[data-animal="${key}"]`);
        if (btn) btn.click();
      }, animalKey);
      await delay(450);
    }

    await delay(600);

    // Confirm order
    console.log('[DeviceTest] Confirming sequence response...');
    await page.evaluate(() => {
      const btnConfirm = document.getElementById('btnAnimalsConfirmOrder');
      if (btnConfirm) btnConfirm.click();
    });

    await delay(1200);
    screencap('device_station2_7_feedback_success.png');
  }

  browser.disconnect();
  console.log('[DeviceTest] ALL PHYSICAL TESTS FINISHED SUCCESSFULLY!');
}

run().catch(err => {
  console.error('[DeviceTest] Error:', err);
  process.exit(1);
});

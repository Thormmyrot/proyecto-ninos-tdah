/**
 * Neuroaventura: Focal Test Suite for Modular Architecture (A-101)
 * Valida contratos de modulos ES nativos, integridad de datos clinicos
 * y aislamiento de responsabilidades sin mockups sinteticos ni dependencias pesadas.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

import * as navigation from '../app_estudiante/js/navigation.js';
import * as gameCoord from '../app_estudiante/js/whale_game_coordinator.js';
import * as journal from '../app_estudiante/js/field_journal.js';
import * as calib from '../app_estudiante/js/calibration_controller.js';
import * as app from '../app_estudiante/js/app.js';

test('Navigation Module - Contratos y funciones de accesibilidad', () => {
  assert.equal(typeof navigation.showScreen, 'function');
  assert.equal(typeof navigation.bindAccessibleActivation, 'function');
  assert.equal(typeof navigation.initScreenNavigation, 'function');
  assert.equal(typeof navigation.initLoginScreen, 'function');
  assert.equal(typeof navigation.initMapStations, 'function');
  assert.equal(typeof navigation.refreshMapCircuit, 'function');
  assert.equal(typeof navigation.showLockedStationModal, 'function');
  assert.equal(typeof navigation.openStationPreview, 'function');
  assert.equal(typeof navigation.closeLockedModal, 'function');
  assert.equal(typeof navigation.onScreenChange, 'function');

  // Validar contrato de accesibilidad tactil/teclado
  const listeners = {};
  const attributes = {};
  const mockElement = {
    setAttribute: (k, v) => { attributes[k] = v; },
    addEventListener: (evt, handler) => { listeners[evt] = handler; }
  };

  let invoked = 0;
  navigation.bindAccessibleActivation(mockElement, () => { invoked++; }, 'Boton Accesible');

  assert.equal(attributes['role'], 'button');
  assert.equal(attributes['tabindex'], '0');
  assert.equal(attributes['aria-label'], 'Boton Accesible');

  // Invocar click
  assert.equal(typeof listeners['click'], 'function');
  listeners['click']();
  assert.equal(invoked, 1);

  // Invocar Enter
  assert.equal(typeof listeners['keydown'], 'function');
  let prevented = false;
  listeners['keydown']({ key: 'Enter', preventDefault: () => { prevented = true; } });
  assert.equal(invoked, 2);
  assert.equal(prevented, true);

  // Invocar Espacio
  prevented = false;
  listeners['keydown']({ key: ' ', preventDefault: () => { prevented = true; } });
  assert.equal(invoked, 3);
  assert.equal(prevented, true);

  // Otra tecla no debe disparar
  listeners['keydown']({ key: 'Tab', preventDefault: () => {} });
  assert.equal(invoked, 3);
});

test('A-112C: mapa usa progreso real y layout compacto con estaciones acotadas', () => {
  const html = fs.readFileSync(path.join(ROOT_DIR, 'app_estudiante/index.html'), 'utf8');
  const css = fs.readFileSync(path.join(ROOT_DIR, 'app_estudiante/css/student_app.css'), 'utf8');
  const navigationSource = fs.readFileSync(path.join(ROOT_DIR, 'app_estudiante/js/navigation.js'), 'utf8');

  assert.match(html, /id=["']mapStars["']/);
  assert.doesNotMatch(html, /24\s+Estrellas/);
  assert.match(navigationSource, /mapStars/);
  assert.match(navigationSource, /sessionState\.totalStars/);
  assert.match(css, /#screen-map #station-1/);
  assert.match(css, /#screen-map #station-4/);
  assert.match(css, /#screen-map \.station-card[\s\S]*?min-width: 0/);
});

test('A-117B: portal supervisor expone exportacion y borrado local protegidos', () => {
  const html = fs.readFileSync(path.join(ROOT_DIR, 'app_estudiante/index.html'), 'utf8');
  const controller = fs.readFileSync(path.join(ROOT_DIR, 'app_estudiante/js/calibration_controller.js'), 'utf8');
  assert.match(html, /id=["']btnExportDataJson["']/);
  assert.match(html, /id=["']btnExportDataCsv["']/);
  assert.match(html, /id=["']btnClearLocalData["']/);
  assert.match(controller, /exportData/);
  assert.match(controller, /clearLocalData/);
});

test('A-117C: portal supervisor - gesto protegido, temporizador 2s, descarga controlada y reset', () => {
  const html = fs.readFileSync(path.join(ROOT_DIR, 'app_estudiante/index.html'), 'utf8');
  const controller = fs.readFileSync(path.join(ROOT_DIR, 'app_estudiante/js/calibration_controller.js'), 'utf8');

  // 1. Elementos estructurales en HTML
  assert.match(html, /id=["']btnSupervisorGate["']/);
  assert.match(html, /id=["']supervisorActionsPanel["']/);
  assert.match(html, /id=["']supervisorGateText["']/);
  assert.match(html, /id=["']btnExportDataJson["']/);
  assert.match(html, /id=["']btnExportDataCsv["']/);

  // 2. Gesto protegido: eventos pointer y temporizador de 2 segundos
  assert.match(controller, /pointerdown/);
  assert.match(controller, /pointerup/);
  assert.match(controller, /pointerleave/);
  assert.match(controller, /pointercancel/);
  assert.match(controller, /setTimeout\([^,]+,\s*2000\)/);

  // 3. Descarga segura: appendChild y revocación diferida
  assert.match(controller, /document\.body\.appendChild\(link\)/);
  assert.match(controller, /setTimeout\([^}]*revokeObjectURL/);

  // 4. Contrato de reseteo: resetSupervisorGate restaura display y remueve unlocked
  let gateDisplay = 'none';
  let gateClasses = new Set(['holding']);
  let panelClasses = new Set(['unlocked']);
  let text = 'Mantén presionado... ⏳';

  globalThis.document = {
    getElementById: (id) => {
      if (id === 'btnSupervisorGate') {
        return {
          style: {
            get display() { return gateDisplay; },
            set display(v) { gateDisplay = v; }
          },
          classList: {
            remove: (cls) => gateClasses.delete(cls),
            contains: (cls) => gateClasses.has(cls)
          }
        };
      }
      if (id === 'supervisorActionsPanel') {
        return {
          classList: {
            remove: (cls) => panelClasses.delete(cls),
            contains: (cls) => panelClasses.has(cls)
          }
        };
      }
      if (id === 'supervisorGateText') {
        return {
          get textContent() { return text; },
          set textContent(v) { text = v; }
        };
      }
      return null;
    }
  };

  calib.resetSupervisorGate();
  assert.equal(gateDisplay, 'inline-flex', 'resetSupervisorGate debe restaurar display a inline-flex');
  assert.equal(gateClasses.has('holding'), false, 'resetSupervisorGate debe retirar clase holding');
  assert.equal(panelClasses.has('unlocked'), false, 'resetSupervisorGate debe bloquear el panel retirando unlocked');
  assert.ok(text.includes('Zona Docente'), 'resetSupervisorGate debe restaurar texto de bloqueo');
});

test('Field Journal Module - Integridad del esquema de 5 niveles y sellos', () => {
  assert.equal(typeof journal.initFieldJournal, 'function');
  assert.equal(typeof journal.openFieldJournal, 'function');
  assert.equal(typeof journal.closeFieldJournal, 'function');
  assert.equal(typeof journal.renderFieldJournalTab, 'function');

  const data = journal.FIELD_JOURNAL_DATA;
  assert.ok(data, 'FIELD_JOURNAL_DATA debe estar exportado');
  assert.equal(Object.keys(data).length, 5, 'Debe haber exactamente 5 niveles en el diario');

  for (let lvl = 1; lvl <= 5; lvl++) {
    const lvlData = data[lvl];
    assert.ok(lvlData, `Nivel ${lvl} debe existir en el diario`);
    assert.ok(lvlData.title, `Nivel ${lvl} debe tener titulo`);
    assert.ok(lvlData.subtitle, `Nivel ${lvl} debe tener subtitulo`);
    assert.ok(lvlData.species, `Nivel ${lvl} debe tener especie`);
    assert.ok(lvlData.pelicanNote, `Nivel ${lvl} debe tener nota pedagogica del pelicano`);
    assert.ok(Array.isArray(lvlData.stamps), `Nivel ${lvl} debe tener array de sellos`);
    assert.equal(lvlData.stamps.length, 4, `Nivel ${lvl} debe contener exactamente 4 sellos dorados`);

    lvlData.stamps.forEach((stamp, idx) => {
      assert.ok(stamp.id, `Sello ${idx + 1} de nivel ${lvl} debe tener id`);
      assert.ok(stamp.title, `Sello ${idx + 1} de nivel ${lvl} debe tener titulo`);
      assert.ok(stamp.desc, `Sello ${idx + 1} de nivel ${lvl} debe tener descripcion`);
      assert.ok(stamp.icon, `Sello ${idx + 1} de nivel ${lvl} debe tener icono`);
    });
  }
});

test('Calibration Controller Module - Diccionario clinico de parametros y formateo', () => {
  assert.equal(typeof calib.formatMinutesSeconds, 'function');
  assert.equal(calib.formatMinutesSeconds(120), '2:00 (120s)');
  assert.equal(calib.formatMinutesSeconds(65), '1:05 (65s)');
  assert.equal(calib.formatMinutesSeconds(0), '0:00 (0s)');

  const info = calib.CALIB_PARAM_INFO;
  assert.ok(info, 'CALIB_PARAM_INFO debe estar exportado');

  const requiredParams = [
    'whaleIntervalMin',
    'whaleIntervalMax',
    'whaleDuration',
    'whaleScale',
    'targetGoal',
    'distractorInterval',
    'maxDistractors',
    'actorSpeed',
    'penaltyPoints',
    'countdownEnabled',
    'countdownTime'
  ];

  requiredParams.forEach(param => {
    assert.ok(info[param], `Parametro clinico ${param} debe existir en el diccionario`);
    assert.ok(info[param].title, `Parametro ${param} debe tener titulo descriptivo`);
    assert.ok(info[param].desc, `Parametro ${param} debe tener descripcion psicopedagogica`);
    assert.ok(info[param].up, `Parametro ${param} debe describir impacto al subir`);
    assert.ok(info[param].down, `Parametro ${param} debe describir impacto al bajar`);
  });
});

test('Whale Game Coordinator Module - Contratos del ciclo de vida', () => {
  assert.equal(typeof gameCoord.initWhaleGameControls, 'function');
  assert.equal(typeof gameCoord.startWhaleGameSession, 'function');
  assert.equal(typeof gameCoord.stopWhaleGameSession, 'function');
  assert.equal(typeof gameCoord.getWhaleGame, 'function');
  assert.equal(typeof gameCoord.getSavedLevelPolaroids, 'function');
  assert.equal(typeof gameCoord.pauseWhaleGame, 'function');
  assert.equal(typeof gameCoord.resumeWhaleGame, 'function');
  assert.equal(typeof gameCoord.openLevelSelectorModal, 'function');
  assert.equal(typeof gameCoord.closeLevelSelectorModal, 'function');
  assert.equal(typeof gameCoord.selectWhaleLevel, 'function');
  assert.equal(typeof gameCoord.syncGameTimerWithConfig, 'function');
  assert.equal(typeof gameCoord.handleWhaleGameTimeout, 'function');
  assert.equal(typeof gameCoord.openPolaroidModal, 'function');
  assert.equal(typeof gameCoord.closePolaroidModal, 'function');
  assert.equal(typeof gameCoord.openWhaleVictoryModal, 'function');
});

test('App Main Module - Inicializacion y re-exportacion de contratos', () => {
  assert.equal(typeof app.initApp, 'function');
  assert.equal(typeof app.registerServiceWorker, 'function');
  assert.equal(typeof app.showScreen, 'function');
  assert.equal(typeof app.startWhaleGameSession, 'function');
  assert.equal(typeof app.openFieldJournal, 'function');
  assert.equal(typeof app.openCalibrationModal, 'function');
});

test('WhaleCanvasEngine Integration - El coordinador resuelve la clase desde globalThis', async () => {
  // Simular la carga del script clasico whale_canvas_engine.js en el entorno
  await import('../app_estudiante/js/whale_canvas_engine.js');

  assert.equal(typeof globalThis.WhaleCanvasEngine, 'function', 'WhaleCanvasEngine debe estar expuesto en globalThis');
  assert.equal(typeof globalThis.WHALE_LEVELS, 'object', 'WHALE_LEVELS debe estar expuesto en globalThis');
  assert.equal(globalThis.WHALE_LEVELS.length, 5, 'WHALE_LEVELS debe contener 5 niveles');

  const EngineClass = gameCoord.getWhaleCanvasEngineClass();
  assert.equal(EngineClass, globalThis.WhaleCanvasEngine, 'getWhaleCanvasEngineClass debe resolver la clase expuesta');
  assert.equal(typeof EngineClass.prototype.start, 'function');
  assert.equal(typeof EngineClass.prototype.stop, 'function');
  assert.equal(typeof EngineClass.prototype.setLevel, 'function');
  assert.equal(typeof EngineClass.prototype.takePhoto, 'function');
});

test('A-101B: stopWhaleGameSession limpia temporizador window.whaleGameTimerInterval', () => {
  globalThis.window = globalThis.window || {};
  globalThis.window.whaleGameTimerInterval = setInterval(() => {}, 5000);
  assert.ok(globalThis.window.whaleGameTimerInterval !== null);

  gameCoord.stopWhaleGameSession();
  assert.equal(globalThis.window.whaleGameTimerInterval, null, 'stopWhaleGameSession debe cancelar y anular el timer interval');
});

test('A-101B: Polaroids aisladas por perfil de estudiante y clearStudentWhaleSession', () => {
  globalThis.window = globalThis.window || {};
  globalThis.window.sessionState = { currentStudent: { id: 'NINO_01' } };

  // Limpiar sesion de estudiante
  gameCoord.clearStudentWhaleSession();
  const polaroids1 = gameCoord.getSavedLevelPolaroids();
  assert.deepEqual(polaroids1, {}, 'Debe iniciar vacio para NINO_01');

  // Cambiar a NINO_02
  globalThis.window.sessionState.currentStudent = { id: 'NINO_02' };
  const polaroids2 = gameCoord.getSavedLevelPolaroids();
  assert.deepEqual(polaroids2, {}, 'NINO_02 debe tener su propio almacén de polaroids');
});

test('A-101B / A-120: Service Worker precachea los 4 modulos ES nuevos (CORE_SHELL_ASSETS) y gestiona version v1.0.5', () => {
  const swPath = path.resolve(ROOT_DIR, 'app_estudiante', 'sw.js');
  const swContent = fs.readFileSync(swPath, 'utf8');

  assert.ok(swContent.includes('neuroaventura-shell-v1.0.5'), 'sw.js debe incrementar version a v1.0.5');
  assert.ok(swContent.includes("'./js/navigation.js'"), 'sw.js debe precachear navigation.js');
  assert.ok(swContent.includes("'./js/whale_game_coordinator.js'"), 'sw.js debe precachear whale_game_coordinator.js');
  assert.ok(swContent.includes("'./js/field_journal.js'"), 'sw.js debe precachear field_journal.js');
  assert.ok(swContent.includes("'./js/calibration_controller.js'"), 'sw.js debe precachear calibration_controller.js');
});

test('A-120: Deteccion de plataforma nativa Capacitor vs PWA Web (isCapacitorNativePlatform)', () => {
  assert.equal(typeof app.isCapacitorNativePlatform, 'function');

  // Caso 1: Capacitor nativo detectado via window.Capacitor.isNativePlatform()
  globalThis.window = globalThis.window || {};
  globalThis.window.Capacitor = { isNativePlatform: () => true };
  assert.equal(app.isCapacitorNativePlatform(), true, 'Debe retornar true si Capacitor.isNativePlatform() es true');

  // Caso 2: Capacitor no nativo (p.ej. Capacitor en navegador web)
  globalThis.window.Capacitor = { isNativePlatform: () => false };
  globalThis.location = { protocol: 'http:' };
  assert.equal(app.isCapacitorNativePlatform(), false, 'Debe retornar false si Capacitor.isNativePlatform() es false');

  // Caso 3: Protocolo capacitor: o ionic: sin objeto Capacitor inicializado
  delete globalThis.window.Capacitor;
  globalThis.location = { protocol: 'capacitor:' };
  assert.equal(app.isCapacitorNativePlatform(), true, 'Debe retornar true si protocol es capacitor:');
  globalThis.location = { protocol: 'ionic:' };
  assert.equal(app.isCapacitorNativePlatform(), true, 'Debe retornar true si protocol es ionic:');

  // Caso 4: Navegador web estandar (http/https)
  globalThis.location = { protocol: 'https:' };
  assert.equal(app.isCapacitorNativePlatform(), false, 'Debe retornar false en contexto web https estandar');
});

test('A-120: registerServiceWorker omite registro en entorno nativo Capacitor', () => {
  assert.equal(typeof app.registerServiceWorker, 'function');

  let registerCalled = false;
  globalThis.window = {
    isSecureContext: true,
    addEventListener: (_event, cb) => cb(),
    Capacitor: { isNativePlatform: () => true }
  };
  globalThis.location = { hostname: 'localhost', protocol: 'http:' };

  const originalSW = Object.getOwnPropertyDescriptor(globalThis.navigator, 'serviceWorker');
  Object.defineProperty(globalThis.navigator, 'serviceWorker', {
    value: {
      register: () => {
        registerCalled = true;
        return Promise.resolve({ scope: '/' });
      }
    },
    configurable: true,
    writable: true
  });

  try {
    app.registerServiceWorker();
    assert.equal(registerCalled, false, 'En entorno nativo Capacitor, NO debe registrarse el Service Worker');

    // Restaurar a entorno web estandar
    delete globalThis.window.Capacitor;
    app.registerServiceWorker();
    assert.equal(registerCalled, true, 'En entorno web estandar, SI debe registrarse el Service Worker');
  } finally {
    if (originalSW) {
      Object.defineProperty(globalThis.navigator, 'serviceWorker', originalSW);
    } else {
      delete globalThis.navigator.serviceWorker;
    }
  }
});

test('A-120: Service Worker provee aislamiento de version y fallback offline para imagenes', () => {
  const swPath = path.resolve(ROOT_DIR, 'app_estudiante', 'sw.js');
  const swContent = fs.readFileSync(swPath, 'utf8');

  // 1. Purga con filtro de prefijo para evitar colisiones
  assert.ok(swContent.includes("key.startsWith('neuroaventura-') && key !== CACHE_VERSION"),
    'activate debe purgar versiones neuroaventura-* obsoletas');

  // 2. Busqueda aislada en caches.open(CACHE_VERSION)
  assert.ok(swContent.includes('caches.open(CACHE_VERSION).then(async (cache) => {'),
    'fetch debe aislar busquedas estrictamente a la CACHE_VERSION activa');

  // 3. Fallback grafico SVG offline para imagenes
  assert.ok(swContent.includes("'X-Neuroaventura-Offline': 'placeholder'"),
    'fetch debe responder con placeholder SVG y cabecera X-Neuroaventura-Offline para imagenes');
});

test('A-111: Separacion UX Infantil vs Supervisor - Retiro de controles adultos del HUD visible', () => {
  const htmlPath = path.resolve(ROOT_DIR, 'app_estudiante', 'index.html');
  const htmlContent = fs.readFileSync(htmlPath, 'utf8');

  // 1. Extraer bloque de .game-top-hud
  const hudMatch = htmlContent.match(/<div class="game-top-hud"[^>]*>([\s\S]*?)<\/div>\s*<!-- Bandeja de Fotos/);
  assert.ok(hudMatch, 'Debe existir .game-top-hud en index.html');
  const hudHtml = hudMatch[1];

  // 2. El HUD infantil NO debe contener btnOpenCalibration
  assert.equal(hudHtml.includes('id="btnOpenCalibration"'), false,
    'El HUD del nino NO debe contener el boton de calibracion');

  // 3. El badge de nivel debe ser un elemento no interactivo (div) sin selector desplegable
  assert.ok(hudHtml.includes('<div class="hud-pill hud-level-pill" id="hudWhaleLevelBadge"'),
    'hudWhaleLevelBadge debe ser un div informativo con clase hud-level-pill');
  assert.equal(hudHtml.includes('<button'), true);
  assert.equal(hudHtml.includes('<button class="hud-pill hud-level-pill" id="hudWhaleLevelBadge"'), false,
    'hudWhaleLevelBadge no debe ser un boton');
  assert.equal(hudHtml.includes('🌊 Nivel 1: Aguas Mansas ▾'), false,
    'El badge no debe incluir la flecha desplegable de seleccion libre');

  // 4. Controles infantiles esenciales deben estar presentes en el HUD
  const essentialChildControls = [
    'id="btnPauseGame"',
    'id="btnOpenJournalHUD"',
    'id="btnToggleAudio"',
    'id="hudGameTimer"',
    'id="btnExitGameToMap"',
    'id="hudWhaleScore"',
    'id="hudWhaleGoalProgress"',
    'id="hudWhaleInstruction"'
  ];
  essentialChildControls.forEach(ctrl => {
    assert.ok(hudHtml.includes(ctrl), `Control infantil esencial ${ctrl} debe estar en el HUD`);
  });
});

test('A-112: Rediseño HUD Infantil - Jerarquía en clusters, touch targets >= 48px y estados de control', () => {
  const htmlPath = path.resolve(ROOT_DIR, 'app_estudiante', 'index.html');
  const htmlContent = fs.readFileSync(htmlPath, 'utf8');
  const cssPath = path.resolve(ROOT_DIR, 'app_estudiante', 'css', 'student_app.css');
  const cssContent = fs.readFileSync(cssPath, 'utf8');

  // 1. Estructura de clusters en index.html
  assert.ok(htmlContent.includes('class="hud-cluster hud-cluster-mission"'), 'Debe existir hud-cluster-mission');
  assert.ok(htmlContent.includes('class="hud-cluster hud-cluster-center"'), 'Debe existir hud-cluster-center');
  assert.ok(htmlContent.includes('class="hud-cluster hud-cluster-actions"'), 'Debe existir hud-cluster-actions');

  // 2. Botones interactivos con clases hud-btn y accesibilidad
  assert.ok(htmlContent.includes('class="hud-pill hud-btn hud-btn-pause"'), 'btnPauseGame debe tener clase hud-btn');
  assert.ok(htmlContent.includes('class="hud-pill hud-btn hud-btn-journal"'), 'btnOpenJournalHUD debe tener clase hud-btn');
  assert.ok(htmlContent.includes('class="hud-pill hud-btn hud-btn-audio"'), 'btnToggleAudio debe tener clase hud-btn');
  assert.ok(htmlContent.includes('class="hud-pill hud-btn hud-btn-exit"'), 'btnExitGameToMap debe tener clase hud-btn');

  // 3. Reglas CSS: targets táctiles >= 48px (gate de ergonomía infantil)
  assert.ok(/\.hud-btn\s*\{[^}]*min-height:\s*48px;/s.test(cssContent), 'HUD debe definir min-height: 48px');
  assert.ok(/\.hud-btn\s*\{[^}]*min-width:\s*48px;/s.test(cssContent), 'HUD debe definir min-width: 48px');
  assert.ok(/\.hud-btn-audio\s*\{[^}]*width:\s*48px;[^}]*height:\s*48px;/s.test(cssContent),
    'Botón de audio debe definir dimensiones fijas 48x48px');

  // 4. Estados interactivos definidos en CSS
  assert.ok(cssContent.includes('.hud-btn:hover'), 'CSS debe definir estado :hover para hud-btn');
  assert.ok(cssContent.includes('.hud-btn:active'), 'CSS debe definir estado :active para hud-btn');
  assert.ok(cssContent.includes('.hud-btn:focus-visible'), 'CSS debe definir estado :focus-visible para accesibilidad');

  // 5. Consigna compacta anti-desborde
  assert.ok(/\.hud-instruction\s*\{[^}]*text-overflow:\s*ellipsis;/s.test(cssContent),
    '.hud-instruction debe definir text-overflow: ellipsis');
  assert.ok(/\.hud-instruction\s*\{[^}]*white-space:\s*nowrap;/s.test(cssContent),
    '.hud-instruction debe definir white-space: nowrap');

  // 6. A-112B: Consigna fuera del flujo horizontal con ancho adecuado y texto "Toca"
  assert.ok(/\.hud-cluster-center\s*\{[^}]*position:\s*absolute;/s.test(cssContent),
    '.hud-cluster-center debe estar posicionado absolutamente fuera del flujo horizontal');
  assert.ok(/\.hud-cluster-center\s*\{[^}]*left:\s*50%;/s.test(cssContent),
    '.hud-cluster-center debe estar centrado horizontalmente al 50%');
  assert.ok(/\.hud-cluster-center\s*\{[^}]*transform:\s*translateX\(-50%\);/s.test(cssContent),
    '.hud-cluster-center debe usar transform translateX(-50%)');

  const instructionMatch = htmlContent.match(/<div class="hud-instruction"[^>]*>([\s\S]*?)<\/div>/);
  assert.ok(instructionMatch, 'Debe existir .hud-instruction en index.html');
  assert.ok(instructionMatch[1].includes('Toca'),
    'El texto de la consigna debe incluir la palabra de acción "Toca"');
});

test('A-111 / A-111B: Portal Supervisor - Acceso protegido en modal de pausa y reset al salir de gameplay', () => {
  const htmlPath = path.resolve(ROOT_DIR, 'app_estudiante', 'index.html');
  const htmlContent = fs.readFileSync(htmlPath, 'utf8');

  // 1. Verificar portal supervisor en modalGamePause
  const pauseMatch = htmlContent.match(/<div class="modal-backdrop" id="modalGamePause">([\s\S]*?)<\/div>\s*<\/div>\s*<!-- ====/);
  assert.ok(pauseMatch, 'Debe existir modalGamePause en index.html');
  const pauseHtml = pauseMatch[1];

  assert.ok(pauseHtml.includes('id="btnSupervisorGate"'), 'modalGamePause debe incluir btnSupervisorGate');
  assert.ok(pauseHtml.includes('id="supervisorActionsPanel"'), 'modalGamePause debe incluir supervisorActionsPanel');
  assert.ok(pauseHtml.includes('id="btnOpenCalibration"'), 'supervisorActionsPanel debe contener btnOpenCalibration');
  assert.ok(pauseHtml.includes('id="btnOpenLevelSelect"'), 'supervisorActionsPanel debe contener btnOpenLevelSelect');

  // 2. Contratos exportados en app y calib
  assert.equal(typeof app.resetSupervisorGate, 'function', 'app debe re-exportar resetSupervisorGate');
  assert.equal(typeof calib.resetSupervisorGate, 'function', 'calib debe exportar resetSupervisorGate');

  // 3. Comportamiento de resetSupervisorGate en DOM
  const mockGate = { classList: { remove: () => {} }, style: { display: 'none' } };
  const mockPanel = { classList: { remove: () => {} } };
  const mockText = { textContent: '' };

  globalThis.document = {
    getElementById: (id) => {
      if (id === 'btnSupervisorGate') return mockGate;
      if (id === 'supervisorActionsPanel') return mockPanel;
      if (id === 'supervisorGateText') return mockText;
      return null;
    }
  };

  app.resetSupervisorGate();
  assert.equal(mockGate.style.display, 'inline-flex', 'resetSupervisorGate debe restaurar display del boton');
  assert.ok(mockText.textContent.includes('Zona Docente'), 'resetSupervisorGate debe restaurar texto de bloqueo');

  // 4. stopWhaleGameSession invoca resetSupervisorGate
  let gateResetCalled = false;
  globalThis.window = globalThis.window || {};
  globalThis.window.resetSupervisorGate = () => { gateResetCalled = true; };

  gameCoord.stopWhaleGameSession();
  assert.equal(gateResetCalled, true, 'stopWhaleGameSession debe invocar window.resetSupervisorGate');
});

test('A-201 / A-201A / A-201B: Contratos de Capacitor 8 y AndroidManifest (Offline estricto, sin permisos ni secretos)', () => {
  // 1. Configuración de Capacitor
  const capConfigPath = path.resolve(ROOT_DIR, 'capacitor.config.json');
  assert.ok(fs.existsSync(capConfigPath), 'capacitor.config.json debe existir en la raíz');
  const capConfig = JSON.parse(fs.readFileSync(capConfigPath, 'utf8'));
  assert.equal(capConfig.webDir, 'dist', 'webDir debe apuntar a dist');
  assert.equal(capConfig.appId, 'ec.gob.neuroaventura.estudiante', 'appId debe coincidir con el identificador institucional');
  assert.equal(capConfig.server?.androidScheme, 'https', 'androidScheme debe ser https');
  assert.equal(capConfig.plugins?.SystemBars?.insetsHandling, 'css', 'SystemBars debe entregar insets por CSS');
  assert.equal(capConfig.plugins?.SystemBars?.initialViewportFitValueHint, 'cover', 'SystemBars debe usar viewport-fit=cover');

  // 2. Variables de SDK Android (API 31 min, API 36 compile/target)
  const variablesPath = path.resolve(ROOT_DIR, 'android', 'variables.gradle');
  assert.ok(fs.existsSync(variablesPath), 'android/variables.gradle debe existir');
  const variablesContent = fs.readFileSync(variablesPath, 'utf8');
  assert.ok(/minSdkVersion\s*=\s*31/.test(variablesContent), 'minSdkVersion debe ser 31 (Android 12)');
  assert.ok(/compileSdkVersion\s*=\s*36/.test(variablesContent), 'compileSdkVersion debe ser 36 (Android 16)');
  assert.ok(/targetSdkVersion\s*=\s*36/.test(variablesContent), 'targetSdkVersion debe ser 36 (Android 16)');

  // 3. AndroidManifest: Orientación sensorLandscape y ausencia total de permisos
  const manifestPath = path.resolve(ROOT_DIR, 'android', 'app', 'src', 'main', 'AndroidManifest.xml');
  assert.ok(fs.existsSync(manifestPath), 'AndroidManifest.xml debe existir');
  const manifestContent = fs.readFileSync(manifestPath, 'utf8');
  assert.ok(manifestContent.includes('android:screenOrientation="sensorLandscape"'),
    'MainActivity debe especificar android:screenOrientation="sensorLandscape"');
  assert.ok(manifestContent.includes('android:allowBackup="false"'),
    'La aplicacion no debe permitir backup automatico de datos infantiles');
  assert.equal(manifestContent.includes('android.permission.INTERNET'), false,
    'AndroidManifest NO debe declarar android.permission.INTERNET (operación offline estricta)');
  assert.equal(/<uses-permission/.test(manifestContent), false,
    'AndroidManifest NO debe declarar permisos de runtime innecesarios');

  // 4. package.json: Capacitor fijado a 8.5.2 exacto
  const pkgPath = path.resolve(ROOT_DIR, 'package.json');
  const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
  assert.equal(pkg.dependencies?.['@capacitor/core'], '8.5.2', '@capacitor/core debe estar fijado exactamente a 8.5.2');
  assert.equal(pkg.devDependencies?.['@capacitor/cli'], '8.5.2', '@capacitor/cli debe estar fijado exactamente a 8.5.2');
  assert.equal(pkg.devDependencies?.['@capacitor/android'], '8.5.2', '@capacitor/android debe estar fijado exactamente a 8.5.2');
  assert.ok(pkg.scripts?.['cap'], 'Script cap debe estar definido');
  assert.ok(pkg.scripts?.['cap:sync'], 'Script cap:sync debe estar definido');

  // 5. android/.gitignore: Reglas de exclusión activas para secretos y keystores
  const gitignorePath = path.resolve(ROOT_DIR, 'android', '.gitignore');
  assert.ok(fs.existsSync(gitignorePath), 'android/.gitignore debe existir');
  const gitignoreContent = fs.readFileSync(gitignorePath, 'utf8');
  assert.ok(/^\*\.jks$/m.test(gitignoreContent), 'android/.gitignore debe ignorar *.jks de forma activa');
  assert.ok(/^\*\.keystore$/m.test(gitignoreContent), 'android/.gitignore debe ignorar *.keystore de forma activa');
  assert.ok(/^local\.properties$/m.test(gitignoreContent), 'android/.gitignore debe ignorar local.properties');
});

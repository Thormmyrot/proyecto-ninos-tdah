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

test('Estación 1: el Capitán Pelícano tiene asset propio y transición narrativa acotada', () => {
  const html = fs.readFileSync(path.join(ROOT_DIR, 'app_estudiante/index.html'), 'utf8');
  const css = fs.readFileSync(path.join(ROOT_DIR, 'app_estudiante/css/student_app.css'), 'utf8');
  const navigationSource = fs.readFileSync(path.join(ROOT_DIR, 'app_estudiante/js/navigation.js'), 'utf8');
  const pelicanAsset = path.join(ROOT_DIR, 'app_estudiante/assets/captain-pelican.svg');
  const narrativeStart = html.indexOf('id="screen-narrative"');
  const mapStart = html.indexOf('id="screen-map"');
  const narrativeMarkup = html.slice(narrativeStart, mapStart);

  assert.ok(fs.existsSync(pelicanAsset), 'El Capitán debe usar un SVG local reemplazable');
  assert.match(fs.readFileSync(pelicanAsset, 'utf8'), /bolsa gular/i);
  assert.ok(narrativeStart >= 0 && mapStart > narrativeStart, 'La narrativa debe estar delimitada antes del mapa');
  assert.match(narrativeMarkup, /captain-pelican\.svg/);
  assert.match(narrativeMarkup, /captain-pelican-stage/);
  assert.doesNotMatch(narrativeMarkup, /🦆/u);
  assert.match(css, /captain-perch/);
  assert.match(css, /narrative-is-leaving/);
  assert.match(css, /prefers-reduced-motion/);
  assert.match(navigationSource, /leaveNarrativeForMap/);
  assert.match(navigationSource, /NARRATIVE_FAREWELL_MS/);
});

test('Estación 2: la escucha integra exploración selvática sin revelar animales antes del recuerdo', () => {
  const html = fs.readFileSync(path.join(ROOT_DIR, 'app_estudiante/index.html'), 'utf8');
  const css = fs.readFileSync(path.join(ROOT_DIR, 'app_estudiante/css/student_app.css'), 'utf8');
  const coordinator = fs.readFileSync(path.join(ROOT_DIR, 'app_estudiante/js/animals_game_coordinator.js'), 'utf8');

  assert.match(html, /id="animalsExpeditionScene"/, 'la escucha debe presentar una escena de expedición');
  assert.match(html, /jungle-lagoon/, 'el mundo debe dar contexto de laguna al delfín');
  assert.match(html, /jungle-discovery-banner/, 'el descubrimiento debe ocurrir al entrar en recuerdo');
  assert.match(css, /faunaReveal/, 'los animales deben aparecer escalonadamente durante el recuerdo');
  assert.match(css, /jungle-foreground-vines/, 'la fauna debe conservar vegetación en primer plano');
  assert.match(css, /\.jungle-explorer/, 'la escena debe tener un explorador animado');
  assert.match(css, /\.animals-game-viewport\.is-retaining/, 'la retención debe producir una reacción visual');
  assert.match(coordinator, /is-recalling/, 'el coordinador debe sincronizar la fase narrativa con RECALL');
  assert.match(coordinator, /listenStage\.style\.display = 'flex'/, 'RECALL debe conservar la escena explorada');
  assert.match(coordinator, /animal-world-choice/, 'las respuestas deben presentarse como actores del mundo');
  assert.match(coordinator, /desde la vegetación/, 'la escucha no debe nombrar ni mostrar el animal antes del recuerdo');
});

test('Estación 3: la Ruta de Rescate presenta vehículo, carretera y controles dentro de la escena', () => {
  const html = fs.readFileSync(path.join(ROOT_DIR, 'app_estudiante/index.html'), 'utf8');
  const css = fs.readFileSync(path.join(ROOT_DIR, 'app_estudiante/css/student_app.css'), 'utf8');
  const coordinator = fs.readFileSync(path.join(ROOT_DIR, 'app_estudiante/js/rescue_game_coordinator.js'), 'utf8');

  assert.match(html, /id="rescue-game-canvas"/, 'el canvas 2.5D de la ambulancia y carretera debe existir dentro del mundo');
  assert.match(html, /id="rescueWorldStatus"/, 'la escena debe comunicar el propósito del viaje');
  assert.match(html, /id="btnRescueGas"/, 'el control de marcha Eco-Gas debe existir dentro de la escena');
  assert.match(html, /id="rescueNotificationRail"/, 'el carril de notificaciones periféricas debe existir dentro de la escena');
  assert.match(css, /\.rescue-game-viewport/, 'la estación debe tener layout propio y no depender de estilos inexistentes');
  assert.match(css, /rescue-road-rush/, 'acelerar debe producir desplazamiento visual de la carretera');
  assert.match(css, /\.rescue-vehicle\.driving/, 'el vehículo debe reaccionar al acelerador');
  assert.match(css, /\.rescue-pedals-bar/, 'los pedales deben tener layout explícito para móvil');
  assert.match(css, /\.rescue-world-status/, 'la consigna narrativa debe vivir dentro del mundo de conducción');
  assert.match(coordinator, /rescueVehicle|rescueCanvasEngine/, 'el coordinador debe sincronizar movimiento del vehículo con el estado existente');
  assert.match(coordinator, /is-stop-signal/, 'STOP debe cambiar visualmente el mundo sin alterar el modelo clínico');
});

test('Estación 4: el Acuario ocurre dentro de un santuario vivo y reacciona a cuidado/alarma', () => {
  const html = fs.readFileSync(path.join(ROOT_DIR, 'app_estudiante/index.html'), 'utf8');
  const css = fs.readFileSync(path.join(ROOT_DIR, 'app_estudiante/css/student_app.css'), 'utf8');
  const coordinator = fs.readFileSync(path.join(ROOT_DIR, 'app_estudiante/js/aquarium_game_coordinator.js'), 'utf8');

  assert.match(html, /aquarium-world-header/, 'el acuario debe comunicar un contexto de santuario');
  assert.match(html, /aquarium-reef-silhouette/, 'el entorno debe contener arrecife y profundidad');
  assert.match(html, /aquariumWorldMessage/, 'la transición de fase debe comunicar una misión de mundo');
  assert.match(css, /aquarium-game-viewport::before/, 'el agua debe tener movimiento ambiental');
  assert.match(css, /aquarium-sanctuary-fauna-v1\.png/, 'la fauna debe usar arte local y no depender de emoji');
  assert.match(css, /data-aquarium-state="PREVIEW_ORDERS"/, 'PREVIEW debe tener una lectura visual propia');
  assert.match(css, /data-aquarium-state="EXECUTING_ORDERS"/, 'EXECUTING debe tener una lectura visual propia');
  assert.match(css, /aquarium-species-card\.care-success/, 'la especie debe reaccionar al cuidado correcto');
  assert.match(css, /aquarium-game-viewport\.alarm-active/, 'la alarma debe alterar visualmente el mundo');
  assert.match(css, /prefers-reduced-motion/, 'la animación debe respetar accesibilidad');
  assert.match(coordinator, /selectedTool/, 'la herramienta seleccionada debe tener estado visual de mundo');
  assert.match(coordinator, /care-success/, 'el coordinador debe localizar la reacción en la especie atendida');
  assert.match(coordinator, /alarm-active/, 'el coordinador debe sincronizar la alarma con el entorno');
});

test('A-117B: portal supervisor simplificado conserva Panel de ajuste y selector de nivel en todas las estaciones', () => {
  const html = fs.readFileSync(path.join(ROOT_DIR, 'app_estudiante/index.html'), 'utf8');
  const gateJs = fs.readFileSync(path.join(ROOT_DIR, 'app_estudiante/js/panel_ajuste_gate.js'), 'utf8');
  assert.doesNotMatch(html, /id=["']btnExportDataJson["']/);
  assert.doesNotMatch(html, /id=["']btnExportDataCsv["']/);
  assert.doesNotMatch(html, /id=["']btnClearLocalData["']/);
  assert.doesNotMatch(html, /id=["']btnSaveAquariumSettings["']/);
  assert.doesNotMatch(html, /id=["']btnSaveAndRestartAquariumSettings["']/);
  assert.doesNotMatch(gateJs, /id=["']btnSubmitAdminPasswordGate["']/);
  assert.match(html, /id=["']btnResetAquariumDefaults["']/);
  assert.match(html, /id=["']aquariumResetDefaultsConfirmBox["']/);
  assert.match(html, /data-station1-play-level=["']1["']/);
  assert.match(html, /data-station2-play-level=["']1["']/);
  assert.match(html, /data-station3-play-level=["']1["']/);
  assert.match(html, /data-station4-play-level=["']1["']/);
});

test('A-117C: portal supervisor - desbloqueo directo con clave (sin mantener 2s) y reset', () => {
  const html = fs.readFileSync(path.join(ROOT_DIR, 'app_estudiante/index.html'), 'utf8');
  const controller = fs.readFileSync(path.join(ROOT_DIR, 'app_estudiante/js/calibration_controller.js'), 'utf8');

  // 1. Elementos estructurales en HTML
  assert.match(html, /id=["']btnSupervisorGate["']/);
  assert.match(html, /id=["']supervisorActionsPanel["']/);
  assert.match(html, /id=["']supervisorGateText["']/);
  assert.match(html, /id=["']btnOpenCalibration["']/);
  assert.match(html, /id=["']btnOpenLevelSelect["']/);

  // 2. Desbloqueo directo por clic con requestPanelAjusteAccess (sin temporizador de 2s)
  assert.match(controller, /requestPanelAjusteAccess/);
  assert.doesNotMatch(controller, /setTimeout\([^,]+,\s*2000\)/);

  // 3. Contrato de reseteo: resetSupervisorGate restaura display y remueve unlocked
  let gateDisplay = 'none';
  let gateClasses = new Set(['holding']);
  let panelClasses = new Set(['unlocked']);
  let text = 'Zona Docente...';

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

test('A-102: WhaleCanvasEngine delega spawning y efectos a this.random() sin invocar Math.random runtime directamente', () => {
  globalThis.window = globalThis.window || {};
  const EngineClass = gameCoord.getWhaleCanvasEngineClass();
  let customCalls = 0;
  const mockRng = {
    random: () => {
      customCalls++;
      return 0.5;
    }
  };

  const origMathRandom = Math.random;
  Math.random = () => {
    throw new Error('Math.random runtime directo prohibido en metodos de WhaleCanvasEngine (A-102)');
  };

  try {
    const fakeCanvas = { width: 1200, height: 700, getContext: () => null, addEventListener: () => {} };
    const engine = new EngineClass(fakeCanvas, {}, { rng: mockRng });

    assert.equal(engine.random(), 0.5);
    engine.spawnWhale();
    engine.spawnFlyingFishPair();
    engine.spawnDistractor('booby');
    engine.spawnDistractor('iguana');
    engine.spawnDistractor('turtle');
    engine.spawnDistractor('dolphin');
    engine.spawnDistractor('crab');
    engine.spawnDistractor('octopus');
    engine.spawnDistractor('seagull');
    engine.createWaterSpout(100, 100, 1.0);
    engine.createWaterSplash(100, 100, 10, 1.0);
    engine.addLensSplash(100, 100);
    engine.spawnConfetti();

    assert.ok(customCalls > 50, 'Debe haber usado el RNG inyectado para todo el spawning y efectos');
  } finally {
    Math.random = origMathRandom;
  }
});

test('A-102: WhaleCanvasEngine integra scheduler y lifecycle inyectables (idempotencia, cancelacion y liberacion de listener)', () => {
  globalThis.window = globalThis.window || {};
  const EngineClass = gameCoord.getWhaleCanvasEngineClass();

  // 1. Scheduler controlado con tracking de llamadas
  const scheduledFrames = new Map();
  const cancelledFrames = [];
  const scheduledTimers = new Map();
  const clearedTimers = [];
  let frameIdSeq = 0;
  let timerIdSeq = 0;

  const mockScheduler = {
    requestFrame: (cb) => {
      const id = ++frameIdSeq;
      scheduledFrames.set(id, cb);
      return id;
    },
    cancelFrame: (id) => {
      cancelledFrames.push(id);
      scheduledFrames.delete(id);
    },
    setTimeout: (cb, ms) => {
      const id = ++timerIdSeq;
      scheduledTimers.set(id, { cb, ms });
      return id;
    },
    clearTimeout: (id) => {
      clearedTimers.push(id);
      scheduledTimers.delete(id);
    }
  };

  // 2. Reloj y RNG deterministas
  let simulatedTime = 1000;
  const mockClock = {
    now: () => simulatedTime
  };
  const mockRng = {
    random: () => 0.5
  };

  // 3. FakeCanvas minimo con soporte seguro para 2D context y listeners
  const pointerListeners = new Set();
  const fakeCtx = new Proxy({}, {
    get: (_target, prop) => {
      if (prop === 'createLinearGradient' || prop === 'createRadialGradient') {
        return () => ({ addColorStop: () => {} });
      }
      if (prop === 'measureText') {
        return () => ({ width: 50, actualBoundingBoxAscent: 10, actualBoundingBoxDescent: 2 });
      }
      return () => {};
    },
    set: () => true
  });

  const fakeCanvas = {
    width: 1200,
    height: 700,
    getContext: (type) => (type === '2d' ? fakeCtx : null),
    addEventListener: (evt, handler) => {
      if (evt === 'pointerdown') pointerListeners.add(handler);
    },
    removeEventListener: (evt, handler) => {
      if (evt === 'pointerdown') pointerListeners.delete(handler);
    },
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 1200, height: 700 })
  };

  let levelCompletedCalled = false;
  const hudCallbacks = {
    onLevelComplete: () => { levelCompletedCalled = true; }
  };

  const engine = new EngineClass(fakeCanvas, hudCallbacks, {
    scheduler: mockScheduler,
    clock: mockClock,
    rng: mockRng
  });

  // A. Verificacion de inyeccion y estado inicial
  assert.equal(engine.scheduler, mockScheduler, 'Scheduler inyectado debe asignarse al motor');
  assert.equal(engine.clock, mockClock, 'Clock inyectado debe asignarse al motor');
  assert.equal(engine.rng, mockRng, 'RNG inyectado debe asignarse al motor');
  assert.equal(pointerListeners.size, 1, 'Constructor debe registrar listener pointerdown en el canvas');
  assert.equal(engine.isRunning, false, 'isRunning inicial debe ser false');
  assert.equal(engine.isPaused, false, 'isPaused inicial debe ser false');
  assert.equal(engine.isDestroyed, false, 'isDestroyed inicial debe ser false');
  assert.equal(engine.animId, null, 'animId inicial debe ser null');

  // B. Ciclo start() e idempotencia
  engine.start();
  assert.equal(engine.isRunning, true, 'start() activa isRunning');
  assert.equal(engine.isPaused, false, 'start() no inicia en pausa');
  assert.ok(engine.animId !== null, 'start() guarda animId');
  assert.equal(frameIdSeq, 1, 'start() programa el primer frame en scheduler');
  const initialAnimId = engine.animId;

  // Idempotencia de start(): llamadas repetidas no deben reprogramar frames
  engine.start();
  assert.equal(frameIdSeq, 1, 'start() repetido no debe solicitar nuevos frames (idempotente)');
  assert.equal(engine.animId, initialAnimId, 'start() repetido conserva animId');

  // C. Ejecucion controlada de frame por scheduler
  assert.ok(scheduledFrames.has(initialAnimId), 'El primer frame debe estar en scheduler');
  const frame1 = scheduledFrames.get(initialAnimId);
  scheduledFrames.delete(initialAnimId);
  simulatedTime += 16;
  frame1(simulatedTime);
  assert.equal(frameIdSeq, 2, 'loop() en ejecucion solicita el segundo frame');
  assert.ok(engine.animId !== null);

  // D. Ciclo pause() / resume() e idempotencia
  engine.pause();
  assert.equal(engine.isPaused, true, 'pause() debe marcar isPaused = true');
  assert.equal(engine.isRunning, true, 'pause() conserva isRunning = true');

  // Idempotencia de pause()
  engine.pause();
  assert.equal(engine.isPaused, true, 'pause() repetido conserva isPaused = true');

  // En pausa, ejecutar frame avanza render pero no gameTime
  const frame2Id = engine.animId;
  const frame2 = scheduledFrames.get(frame2Id);
  scheduledFrames.delete(frame2Id);
  const timeBeforePauseLoop = engine.gameTime;
  simulatedTime += 16;
  frame2(simulatedTime);
  assert.equal(engine.gameTime, timeBeforePauseLoop, 'loop() pausado no incrementa gameTime');
  assert.equal(frameIdSeq, 3, 'loop() pausado mantiene el ciclo de repintado');

  // resume() e idempotencia
  engine.resume();
  assert.equal(engine.isPaused, false, 'resume() debe restablecer isPaused = false');
  assert.equal(engine.isRunning, true);

  engine.resume();
  assert.equal(engine.isPaused, false, 'resume() repetido conserva isPaused = false');

  // E. Timers controlados (setTimeout / clearTimeout) y stop() idempotente
  engine.triggerLevelVictory();
  assert.ok(engine.victoryTimeout !== null, 'triggerLevelVictory programa victoryTimeout con scheduler');
  assert.equal(timerIdSeq, 1, 'scheduler.setTimeout fue invocado');
  const currentVictoryId = engine.victoryTimeout;

  const runningAnimId = engine.animId;
  engine.stop();
  assert.equal(engine.isRunning, false, 'stop() pone isRunning = false');
  assert.equal(engine.animId, null, 'stop() anula animId');
  assert.equal(engine.victoryTimeout, null, 'stop() anula victoryTimeout');
  assert.ok(cancelledFrames.includes(runningAnimId), 'stop() cancela animId via scheduler.cancelFrame');
  assert.ok(clearedTimers.includes(currentVictoryId), 'stop() cancela victoryTimeout via scheduler.clearTimeout');

  // Idempotencia de stop()
  const cancelledBeforeRepeatStop = cancelledFrames.length;
  const clearedBeforeRepeatStop = clearedTimers.length;
  engine.stop();
  assert.equal(engine.isRunning, false);
  assert.equal(cancelledFrames.length, cancelledBeforeRepeatStop, 'stop() repetido no debe invocar cancelFrame');
  assert.equal(clearedTimers.length, clearedBeforeRepeatStop, 'stop() repetido no debe invocar clearTimeout');

  // F. destroy() e idempotencia, liberacion de listeners y bloqueo de reprogramacion
  engine.start();
  assert.equal(engine.isRunning, true);
  const animIdPreDestroy = engine.animId;
  assert.equal(pointerListeners.size, 1, 'Listener de pointerdown presente antes de destroy');

  engine.destroy();
  assert.equal(engine.isDestroyed, true, 'destroy() marca isDestroyed = true');
  assert.equal(engine.isRunning, false, 'destroy() detiene ejecucion');
  assert.equal(engine.animId, null, 'destroy() limpia animId');
  assert.ok(cancelledFrames.includes(animIdPreDestroy), 'destroy() cancela frame pendiente');
  assert.equal(pointerListeners.size, 0, 'destroy() debe liberar el listener de pointerdown del canvas');

  // Idempotencia de destroy()
  assert.doesNotThrow(() => engine.destroy(), 'destroy() repetido debe ser seguro');
  assert.equal(engine.isDestroyed, true);
  assert.equal(pointerListeners.size, 0);

  // Verificacion de que NO reprograma frames tras destruir
  const framesAfterDestroy = frameIdSeq;

  // 1) start() no reactiva ni reprograma
  engine.start();
  assert.equal(engine.isRunning, false, 'start() tras destroy() debe ser no-op');
  assert.equal(frameIdSeq, framesAfterDestroy, 'start() tras destroy() no debe solicitar frames al scheduler');

  // 2) pause() y resume() no alteran estado tras destroy
  engine.pause();
  assert.equal(engine.isPaused, false);
  engine.resume();
  assert.equal(engine.isPaused, false);

  // 3) loop() invocado tras destroy() no reprograma frames ni renderiza
  engine.loop(simulatedTime + 200);
  assert.equal(frameIdSeq, framesAfterDestroy, 'loop() tras destroy() no debe reprogramar frames');

  // 4) Si un timer residual fuera invocado tras destroy, no dispara callbacks de negocio
  if (scheduledTimers.has(currentVictoryId)) {
    scheduledTimers.get(currentVictoryId).cb();
  }
  assert.equal(levelCompletedCalled, false, 'Callbacks diferidos tras destroy() no deben dispararse');

  // G. destroy() con canvas minimo sin removeEventListener
  const minimalEngine = new EngineClass({ width: 800, height: 600, getContext: () => null }, {}, {
    scheduler: mockScheduler
  });
  assert.doesNotThrow(() => minimalEngine.destroy(), 'destroy() debe ser tolerante si canvas no tiene removeEventListener');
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

test('A-101B / A-102 / A-120: Service Worker precachea los modulos ES del shell (CORE_SHELL_ASSETS) y gestiona version v1.0.8', () => {
  const swPath = path.resolve(ROOT_DIR, 'app_estudiante', 'sw.js');
  const swContent = fs.readFileSync(swPath, 'utf8');

  assert.ok(swContent.includes('neuroaventura-shell-v1.0.8'), 'sw.js debe incrementar version a v1.0.8');
  assert.ok(swContent.includes("'./js/game_module.js'"), 'sw.js debe precachear game_module.js en CORE_SHELL_ASSETS (A-102)');
  assert.ok(swContent.includes("'./js/navigation.js'"), 'sw.js debe precachear navigation.js');
  assert.ok(swContent.includes("'./js/whale_game_coordinator.js'"), 'sw.js debe precachear whale_game_coordinator.js');
  assert.ok(swContent.includes("'./js/field_journal.js'"), 'sw.js debe precachear field_journal.js');
  assert.ok(swContent.includes("'./js/calibration_controller.js'"), 'sw.js debe precachear calibration_controller.js');
  assert.ok(swContent.includes("'./js/animals_calibration_controller.js'"), 'sw.js debe precachear animals_calibration_controller.js');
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
  globalThis.window.location = globalThis.location;
  assert.equal(app.isCapacitorNativePlatform(), true, 'Debe retornar true si protocol es capacitor:');
  globalThis.location = { protocol: 'ionic:' };
  globalThis.window.location = globalThis.location;
  assert.equal(app.isCapacitorNativePlatform(), true, 'Debe retornar true si protocol es ionic:');

  // Caso 4: Navegador web estandar (http/https)
  globalThis.location = { protocol: 'https:' };
  globalThis.window.location = globalThis.location;
  assert.equal(app.isCapacitorNativePlatform(), false, 'Debe retornar false en contexto web https estandar');
});

test('A-120: registerServiceWorker omite registro en entorno nativo Capacitor', () => {
  assert.equal(typeof app.registerServiceWorker, 'function');

  let registerCalled = false;
  const originalWindow = globalThis.window;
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
    globalThis.window = originalWindow;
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

  // 4. El HUD conserva solo controles inmediatos; las funciones secundarias viven en pausa.
  const essentialHudControls = [
    'id="btnPauseGame"',
    'id="hudGameTimer"',
    'id="hudWhaleScore"',
    'id="hudWhaleGoalProgress"',
    'id="hudWhaleInstruction"'
  ];
  essentialHudControls.forEach(ctrl => {
    assert.ok(hudHtml.includes(ctrl), `Control inmediato ${ctrl} debe estar en el HUD`);
  });
  ['id="btnOpenJournalHUD"', 'id="btnToggleAudio"', 'id="btnExitGameToMap"'].forEach(ctrl => {
    assert.equal(hudHtml.includes(ctrl), false, `La funcion secundaria ${ctrl} no debe estar en el HUD`);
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
  assert.ok(htmlContent.includes('class="pause-secondary-actions"'), 'La pausa debe agrupar acciones secundarias');
  assert.ok(htmlContent.includes('class="pause-level-actions"'), 'La pausa debe agrupar controles del nivel en landscape');
  assert.ok(htmlContent.includes('id="btnOpenJournalHUD"'), 'La pausa debe conservar el acceso al diario');
  assert.ok(htmlContent.includes('id="btnToggleAudio"'), 'La pausa debe conservar el acceso al audio');
  assert.ok(htmlContent.includes('id="btnExitPauseToMap"'), 'La pausa debe conservar el acceso a salir');

  // 3. Reglas CSS: targets táctiles >= 48px (gate de ergonomía infantil)
  assert.ok(/\.hud-btn\s*\{[^}]*min-height:\s*48px;/s.test(cssContent), 'HUD debe definir min-height: 48px');
  assert.ok(/\.hud-btn\s*\{[^}]*min-width:\s*48px;/s.test(cssContent), 'HUD debe definir min-width: 48px');
  assert.ok(/\.hud-btn-audio\s*\{[^}]*width:\s*48px;[^}]*height:\s*48px;/s.test(cssContent),
    'Botón de audio debe definir dimensiones fijas 48x48px');
  assert.ok(cssContent.includes('--game-hud-opacity'), 'La opacidad del HUD debe estar centralizada en un token');
  assert.ok(cssContent.includes('.calibration-modal-card::-webkit-scrollbar-thumb'), 'Calibracion debe tener scrollbar visible');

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

test('Sprint D: HUD de Ballenas legible y carrete de Polaroids accesible', () => {
  const htmlContent = fs.readFileSync(path.join(ROOT_DIR, 'app_estudiante/index.html'), 'utf8');
  const cssContent = fs.readFileSync(path.join(ROOT_DIR, 'app_estudiante/css/student_app.css'), 'utf8');
  const coordinatorContent = fs.readFileSync(path.join(ROOT_DIR, 'app_estudiante/js/whale_game_coordinator.js'), 'utf8');

  assert.ok(
    /#screen-game-whale\s*\{[^}]*--game-hud-visual-scale:\s*0\.9;/s.test(cssContent),
    'La escala legible debe estar acotada a Station 01'
  );
  assert.ok(
    /#screen-game-whale \.game-top-hud \.hud-pill\s*\{[^}]*font-size:\s*clamp\(11px,/s.test(cssContent),
    'El HUD de Ballenas debe conservar texto operativo de al menos 11px'
  );
  assert.ok(cssContent.includes('.polaroid-thumbnail:focus-visible'), 'El carrete debe mostrar foco visible');
  assert.match(
    htmlContent,
    /<button type="button" class="polaroid-thumbnail"[^>]*aria-label="Foto de expedición aún no disponible"[^>]*disabled>/,
    'Los placeholders del carrete deben ser botones semánticos deshabilitados'
  );
  assert.ok(coordinatorContent.includes("document.createElement('button')"), 'Las Polaroids dinámicas deben crearse como botones');
  assert.ok(coordinatorContent.includes("item.type = 'button'"), 'Las Polaroids no deben enviar formularios');
  assert.ok(
    coordinatorContent.includes("item.setAttribute('aria-label', `Ver foto de expedición: ${p.poseTitle}`)"),
    'Cada Polaroid debe exponer un nombre accesible específico'
  );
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

  // 3. AndroidManifest: Orientación sensorLandscape y permisos acotados exclusivamente a red LAN/Hotspot
  const manifestPath = path.resolve(ROOT_DIR, 'android', 'app', 'src', 'main', 'AndroidManifest.xml');
  assert.ok(fs.existsSync(manifestPath), 'AndroidManifest.xml debe existir');
  const manifestContent = fs.readFileSync(manifestPath, 'utf8');
  assert.ok(manifestContent.includes('android:screenOrientation="sensorLandscape"'),
    'MainActivity debe especificar android:screenOrientation="sensorLandscape"');
  assert.ok(manifestContent.includes('android:allowBackup="false"'),
    'La aplicacion no debe permitir backup automatico de datos infantiles');
  assert.ok(manifestContent.includes('android.permission.INTERNET'),
    'AndroidManifest debe declarar android.permission.INTERNET para sincronización LAN/Hotspot con la App Docente');
  assert.ok(manifestContent.includes('android:usesCleartextTraffic="true"'),
    'AndroidManifest debe permitir tráfico local HTTP en Hotspot/LAN');
  assert.equal(/ACCESS_FINE_LOCATION|READ_CONTACTS|RECORD_AUDIO|CAMERA/.test(manifestContent), false,
    'AndroidManifest NO debe declarar permisos invasivos de ubicación, contactos, audio o cámara');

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

test('A-118 AudioEngine: Lifecycle de ambiente marino, detención inmediata, fade-out seguro y prevención de superposición', async () => {
  await import('../app_estudiante/js/audio_engine.js');
  const AudioEngineClass = globalThis.AudioEngine || window.AudioEngine;
  assert.equal(typeof AudioEngineClass, 'function', 'AudioEngine debe estar disponible');

  let stopCount = 0;
  let disconnectCount = 0;
  const mockGain = {
    gain: {
      setValueAtTime: () => {},
      exponentialRampToValueAtTime: () => {},
      cancelScheduledValues: () => {}
    },
    connect: () => {}
  };
  const mockSource = {
    start: () => {},
    stop: () => { stopCount++; },
    disconnect: () => { disconnectCount++; },
    connect: () => {}
  };
  const mockOsc = {
    start: () => {},
    stop: () => { stopCount++; },
    disconnect: () => { disconnectCount++; },
    connect: () => {},
    frequency: { setValueAtTime: () => {} }
  };
  const mockFilter = {
    type: '',
    frequency: { setValueAtTime: () => {} },
    connect: () => {}
  };

  const fakeCtx = {
    state: 'running',
    currentTime: 10,
    sampleRate: 44100,
    createBuffer: () => ({ getChannelData: () => new Float32Array(100) }),
    createBufferSource: () => mockSource,
    createBiquadFilter: () => mockFilter,
    createOscillator: () => mockOsc,
    createGain: () => mockGain,
    destination: {}
  };

  const engine = new AudioEngineClass();
  engine.ctx = fakeCtx;
  engine.soundEnabled = true;

  // 1. Iniciar ambiente
  engine.startOceanAmbience();
  assert.equal(engine.ambientPlaying, true, 'startOceanAmbience activa ambientPlaying');
  assert.ok(engine.ambientSource !== null);
  assert.ok(engine.lfo !== null);

  // 2. Anti-superposición: Llamada repetida a startOceanAmbience no crea nuevos nodos
  const currentSource = engine.ambientSource;
  engine.startOceanAmbience();
  assert.equal(engine.ambientSource, currentSource, 'No debe crear nueva fuente si ya está reproduciendo');

  // 3. Detención inmediata (usada en pausa, background y destroy)
  engine.stopOceanAmbience(true);
  assert.equal(engine.ambientPlaying, false, 'stopOceanAmbience(true) limpia ambientPlaying inmediatamente');
  assert.equal(engine.ambientSource, null, 'stopOceanAmbience(true) anula ambientSource');
  assert.equal(engine.lfo, null, 'stopOceanAmbience(true) anula lfo');
  assert.equal(engine.ambientStopTimer, null, 'No debe quedar ningún temporizador pendiente');
  assert.ok(stopCount >= 2, 'Debe haber detenido source y lfo');
  assert.ok(disconnectCount >= 2, 'Debe haber desconectado nodos');

  // 4. Detención progresiva con reactivación rápida (fade-out interrumpido por resume)
  engine.startOceanAmbience();
  assert.equal(engine.ambientPlaying, true);
  engine.stopOceanAmbience(false);
  assert.ok(engine.ambientStopTimer !== null, 'Fade-out programa temporizador');

  // Reanudar inmediatamente antes de que expire el fade-out
  engine.startOceanAmbience();
  assert.equal(engine.ambientStopTimer, null, 'startOceanAmbience cancela temporizador de fade-out');
  assert.equal(engine.ambientPlaying, true, 'Mantiene ambientPlaying activo sin recrear nodos');

  // Limpieza final
  engine.stopOceanAmbience(true);
});

test('A-118 AudioEngine: catalogo de estacion centraliza musica y ciclo de vida', async () => {
  await import('../app_estudiante/js/audio_engine.js');
  const AudioEngineClass = globalThis.AudioEngine || window.AudioEngine;
  const engine = new AudioEngineClass();

  assert.equal(globalThis.StationAudioCatalog.station_1.voice, 'captain_pelican');
  assert.equal(engine.getStationForScreen('screen-game-rescue'), 'station_3');
  assert.equal(engine.getStationAudioProfile('station_4').backgroundMusic.loop, true);

  const jungleProfile = engine.startStationAudio('station_2');
  assert.equal(jungleProfile.id, 'station_2');
  assert.equal(engine.activeStationAudio, 'station_2');

  engine.syncStationAudioForScreen('screen-map');
  assert.equal(engine.activeStationAudio, null, 'Salir de gameplay libera la musica de estacion');
});

test('A-118 WhaleGameCoordinator: cleanupWhaleGameControls libera listeners de resize y keydown', () => {
  const winListeners = new Map();
  const origAdd = globalThis.window.addEventListener;
  const origRemove = globalThis.window.removeEventListener;

  globalThis.window.addEventListener = (type, fn) => {
    if (!winListeners.has(type)) winListeners.set(type, new Set());
    winListeners.get(type).add(fn);
  };
  globalThis.window.removeEventListener = (type, fn) => {
    if (winListeners.has(type)) winListeners.get(type).delete(fn);
  };

  try {
    gameCoord.initWhaleGameControls();
    assert.ok(winListeners.get('keydown')?.size >= 2, 'Debe haber registrado listeners de keydown');
    assert.ok(winListeners.get('resize')?.size >= 1, 'Debe haber registrado listener de resize');

    gameCoord.cleanupWhaleGameControls();
    assert.equal(winListeners.get('keydown')?.size, 0, 'cleanupWhaleGameControls debe liberar listeners de keydown');
    assert.equal(winListeners.get('resize')?.size, 0, 'cleanupWhaleGameControls debe liberar listener de resize');
  } finally {
    globalThis.window.addEventListener = origAdd;
    globalThis.window.removeEventListener = origRemove;
  }
});

test('A-115 QA Seam: WhaleGameCoordinator y App exponen getWhaleGameQA de forma acotada y tipada', () => {
  assert.equal(typeof gameCoord.getWhaleGameQA, 'function', 'getWhaleGameQA debe ser una función en whale_game_coordinator');
  assert.equal(typeof app.getWhaleGameQA, 'function', 'getWhaleGameQA debe ser re-exportada en app');

  // Inicialmente sin motor activo debe retornar null
  assert.equal(gameCoord.getWhaleGameQA(), null);
  assert.equal(app.getWhaleGameQA(), null);
});

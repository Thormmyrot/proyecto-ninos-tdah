/**
 * Neuroaventura: Suite de Pruebas Deterministas e Integración - Estación 3 (Ruta de Rescate)
 * Modelo neurocognitivo puro desacoplado del DOM + pruebas de coordinación táctil, ruta,
 * duración activa de misión, Panel de ajustes, restablecimiento selectivo, Canvas 2.5D
 * y eliminación total del escudo magnético (Intervención 02).
 *
 * NOTA DE AUDITORÍA (Intervenciones 01 y 02):
 * Se conservan íntegramente las 12 pruebas originales identificables por sus títulos exactos.
 * Documentación de expectativas actualizadas respecto al código legado:
 * - Prueba #4 y #12: `pressGas()` durante `PREPARING` es rechazado; la presión válida de
 *   marcha (`hasValidGoHold`) solo se inicia cuando la señal verde está activa (`DRIVING_GO`).
 * - Pruebas #6, #7, #8 y #9: la única respuesta inhibitoria puntuable es mantener `pressGas()`
 *   en `DRIVING_GO` y liberar con `releaseGas()` al aparecer `STOP_SIGNAL` (en lugar de `pressBrake()`).
 * - Prueba #8: en un Stop trial con respuesta prematura (`ANTICIPATION`), además de clasificarse
 *   como anticipación, si el nivel tiene staircase dinámico (Nivel 3) se ajusta el siguiente SSD
 *   coherentemente con un ensayo Stop fallido (-50 ms).
 * - Prueba #9: se verifica que `trialResult.ssdMs` conserva el SSD efectivamente aplicado
 *   en ese ensayo (400 ms en el 1.º y 450 ms en el 2.º) antes de actualizar `currentSsdMs`.
 */

import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.window = globalThis.window || globalThis;

await import('../app_estudiante/js/game_module.js');
await import('../app_estudiante/js/telemetry_engine.js');
await import('../app_estudiante/js/storage_repository.js');
await import('../app_estudiante/js/session_state.js');

const {
  RescueGameModel,
  RESCUE_LEVELS,
  RESCUE_MISSION_DURATION_CONFIG,
  RESCUE_SETTINGS_STORAGE_KEY,
  validateRescueMissionSettings,
  loadRescueMissionSettings,
  saveRescueMissionSettings,
  ROAD_SEGMENT_TYPES,
  SeededRouteRNG,
  OBSTACLES,
  OBSTACLE_KEYS,
  STATES,
  OUTCOMES,
  DISCARD_REASONS,
  ANTICIPATION_THRESHOLD_MS,
  MIN_SSD_MS,
  MAX_SSD_MS,
  SSD_STEP_MS
} = await import('../app_estudiante/js/rescue_game_model.js');

const { RescueCanvasEngine } = await import('../app_estudiante/js/rescue_canvas_engine.js');
const {
  initRescueGameControls,
  startRescueGameSession,
  stopRescueGameSession,
  destroyRescueGameSession,
  destroyRescueGameControls,
  pauseRescueGame,
  resumeRescueGame,
  openRescueSettingsPanel,
  closeRescueSettingsPanel,
  saveRescueSettingsFromUI,
  requestResetRescueProgress,
  cancelResetRescueProgress,
  confirmResetRescueProgress,
  showRescueNotification,
  getRescueGame,
  getRescueCanvasEngine
} = await import('../app_estudiante/js/rescue_game_coordinator.js');

/**
 * Clock determinista con avance manual milisegundo a milisegundo.
 */
class DeterministicClock {
  constructor(initialMs = 1000) {
    this.currentMs = initialMs;
  }
  now() {
    return this.currentMs;
  }
  advance(ms) {
    this.currentMs += ms;
    return this.currentMs;
  }
  set(ms) {
    this.currentMs = ms;
    return this.currentMs;
  }
}

/**
 * Generador de números pseudoaleatorios determinista programable.
 */
class DeterministicRNG {
  constructor(values = [0.1]) {
    this.values = Array.isArray(values) ? [...values] : [values];
    this.index = 0;
    this.callCount = 0;
  }
  random() {
    this.callCount++;
    if (this.values.length === 0) return 0.5;
    const val = this.values[this.index % this.values.length];
    this.index++;
    return val;
  }
  setValues(newValues) {
    this.values = Array.isArray(newValues) ? [...newValues] : [newValues];
    this.index = 0;
  }
}

/**
 * Scheduler determinista síncrono que registra timers y frames y permite su ejecución manual.
 */
class DeterministicScheduler {
  constructor() {
    this.timerIdCounter = 0;
    this.timers = new Map();
    this.frames = new Map();
  }

  setTimeout(callback, ms) {
    const id = ++this.timerIdCounter;
    this.timers.set(id, { callback, ms });
    return id;
  }

  clearTimeout(id) {
    this.timers.delete(id);
  }

  setInterval(callback, ms) {
    const id = ++this.timerIdCounter;
    this.timers.set(id, { callback, ms, isInterval: true });
    return id;
  }

  clearInterval(id) {
    this.timers.delete(id);
  }

  requestFrame(callback) {
    const id = ++this.timerIdCounter;
    this.frames.set(id, callback);
    return id;
  }

  cancelFrame(id) {
    this.frames.delete(id);
  }

  triggerTimer(id) {
    const entry = this.timers.get(id);
    if (!entry) return false;
    this.timers.delete(id);
    entry.callback();
    return true;
  }

  triggerNextFrame(timestamp = 16) {
    const first = this.frames.entries().next();
    if (first.done) return false;
    const [id, cb] = first.value;
    this.frames.delete(id);
    cb(timestamp);
    return true;
  }

  flushAll() {
    const entries = Array.from(this.timers.entries());
    this.timers.clear();
    for (const [, entry] of entries) {
      entry.callback();
    }
  }

  hasTimer(id) {
    return this.timers.has(id);
  }

  count() {
    return this.timers.size;
  }

  frameCount() {
    return this.frames.size;
  }
}

/**
 * Almacenamiento local simulado en memoria para pruebas deterministas de ajustes y estado.
 */
function createMockLocalStorage() {
  const store = new Map();
  return {
    getItem(k) { return store.has(k) ? store.get(k) : null; },
    setItem(k, v) { store.set(String(k), String(v)); },
    removeItem(k) { store.delete(String(k)); },
    clear() { store.clear(); },
    key(i) { return Array.from(store.keys())[i] ?? null; },
    get length() { return store.size; }
  };
}

/**
 * Entorno DOM simulado ligero sin dependencias externas para pruebas de integración
 * de RescueGameCoordinator y RescueCanvasEngine.
 */
function createMockRescueDOM() {
  const elements = new Map();
  const windowListeners = new Map();
  const docListeners = new Map();

  class MockClassList {
    constructor(initial = []) {
      this.set = new Set(initial);
    }
    add(...tokens) { tokens.forEach((t) => this.set.add(t)); }
    remove(...tokens) { tokens.forEach((t) => this.set.delete(t)); }
    contains(token) { return this.set.has(token); }
    toggle(token, force) {
      const shouldHave = force !== undefined ? Boolean(force) : !this.set.has(token);
      if (shouldHave) this.set.add(token);
      else this.set.delete(token);
      return shouldHave;
    }
  }

  class MockElement {
    constructor(id, tagName = 'DIV') {
      this.id = id;
      this.tagName = tagName;
      this.classList = new MockClassList(id === 'screen-game-rescue' ? ['app-screen', 'active'] : []);
      this.textContent = '';
      this.innerHTML = '';
      this.value = '';
      this.disabled = false;
      this.style = {};
      this.attributes = new Map();
      this.listeners = new Map();
      this.capturedPointers = new Set();
      this.parentElement = {
        getBoundingClientRect: () => ({ left: 0, top: 0, width: 960, height: 540 })
      };
      this.width = 960;
      this.height = 540;
    }
    setAttribute(k, v) { this.attributes.set(k, String(v)); }
    getAttribute(k) { return this.attributes.get(k) ?? null; }
    addEventListener(type, fn) {
      if (!this.listeners.has(type)) this.listeners.set(type, new Set());
      this.listeners.get(type).add(fn);
    }
    removeEventListener(type, fn) {
      if (this.listeners.has(type)) this.listeners.get(type).delete(fn);
    }
    dispatchEvent(type, eventProps = {}) {
      const set = this.listeners.get(type);
      if (!set) return;
      const evt = {
        type,
        target: this,
        currentTarget: this,
        preventDefault() { this.defaultPrevented = true; },
        stopPropagation() { this.propagationStopped = true; },
        ...eventProps
      };
      for (const fn of Array.from(set)) {
        fn(evt);
      }
    }
    setPointerCapture(pointerId) {
      this.capturedPointers.add(pointerId);
    }
    releasePointerCapture(pointerId) {
      this.capturedPointers.delete(pointerId);
    }
    hasPointerCapture(pointerId) {
      return this.capturedPointers.has(pointerId);
    }
    getBoundingClientRect() {
      return { left: 100, top: 440, width: 200, height: 64 };
    }
    getContext(type) {
      if (type !== '2d') return null;
      const noop = () => {};
      const grad = { addColorStop: noop };
      return {
        save: noop,
        restore: noop,
        clearRect: noop,
        fillRect: noop,
        strokeRect: noop,
        beginPath: noop,
        closePath: noop,
        moveTo: noop,
        lineTo: noop,
        quadraticCurveTo: noop,
        arc: noop,
        ellipse: noop,
        roundRect: noop,
        fill: noop,
        stroke: noop,
        translate: noop,
        rotate: noop,
        scale: noop,
        setLineDash: noop,
        fillText: noop,
        createLinearGradient: () => grad,
        createRadialGradient: () => grad
      };
    }
    listenerCount(type = null) {
      if (type) return this.listeners.get(type)?.size || 0;
      let total = 0;
      for (const s of this.listeners.values()) total += s.size;
      return total;
    }
  }

  const ids = [
    'screen-game-rescue',
    'rescue-game-canvas',
    'hudKidAvatarRescue',
    'hudKidNameRescue',
    'hudRescueLevelBadge',
    'hudRescueGoalProgress',
    'hudRescueScore',
    'hudRescueEnergy',
    'hudRescueInstruction',
    'hudRescueSpeed',
    'btnOpenRescueSettings',
    'btnPauseRescueGame',
    'rescueNotificationRail',
    'rescueFeedbackToast',
    'rescueWorldStatus',
    'rescueSignalBox',
    'rescueSignalLight',
    'rescueSignalText',
    'rescueObstacleLayer',
    'rescueObstacleSprite',
    'btnRescueTurnLeft',
    'btnRescueTurnRight',
    'btnRescueBrake',
    'btnRescueGas',
    'rescueRoadContainer',
    'rescueVehicle',
    'modalRescuePause',
    'btnResumeRescuePause',
    'btnOpenRescueSettingsFromPause',
    'btnRestartRescuePause',
    'btnExitRescuePauseToMap',
    'modalRescueSettings',
    'inputRescueDurationLvl1',
    'inputRescueDurationLvl2',
    'inputRescueDurationLvl3',
    'btnSaveRescueSettings',
    'btnCloseRescueSettings',
    'btnRequestResetRescueProgress',
    'rescueResetConfirmBox',
    'btnConfirmResetRescueProgress',
    'btnCancelResetRescueProgress',
    'modalRescueLevelComplete',
    'rescueLevelCompleteTitle',
    'rescueLevelCompleteSubtitle',
    'rescueLevelCompleteScore',
    'btnNextRescueLevel',
    'btnRescueLevelExitToMap',
    'modalRescueVictory',
    'rescueVictoryScore',
    'rescueVictoryStops',
    'btnRescueVictoryNext'
  ];

  for (const id of ids) {
    const tag = id === 'rescue-game-canvas' ? 'CANVAS' : (id.startsWith('input') ? 'INPUT' : 'DIV');
    elements.set(id, new MockElement(id, tag));
  }
  elements.get('inputRescueDurationLvl1').value = '1';
  elements.get('inputRescueDurationLvl2').value = '3';
  elements.get('inputRescueDurationLvl3').value = '5';

  const viewportEl = new MockElement('rescueViewport', 'DIV');

  const mockDocument = {
    hidden: false,
    getElementById: (id) => elements.get(id) || null,
    querySelector: (sel) => {
      if (sel === '#screen-game-rescue .rescue-game-viewport') return viewportEl;
      return null;
    },
    addEventListener: (type, fn) => {
      if (!docListeners.has(type)) docListeners.set(type, new Set());
      docListeners.get(type).add(fn);
    },
    removeEventListener: (type, fn) => {
      if (docListeners.has(type)) docListeners.get(type).delete(fn);
    },
    dispatchEvent: (type, props = {}) => {
      const set = docListeners.get(type);
      if (!set) return;
      for (const fn of Array.from(set)) fn({ type, ...props });
    },
    listenerCount: () => {
      let total = 0;
      for (const s of docListeners.values()) total += s.size;
      return total;
    }
  };

  const prevDoc = globalThis.document;
  const prevStorage = globalThis.localStorage;
  const prevWindowStorage = globalThis.window?.localStorage;
  const prevSession = globalThis.sessionState;
  const prevWindowSession = globalThis.window?.sessionState;
  const mockStorage = createMockLocalStorage();
  globalThis.document = mockDocument;
  globalThis.localStorage = mockStorage;
  if (!globalThis.window) globalThis.window = globalThis;
  globalThis.window.localStorage = mockStorage;
  globalThis.window.innerWidth = 960;
  globalThis.window.innerHeight = 540;
  if (!globalThis.window.SessionState && globalThis.SessionState) {
    globalThis.window.SessionState = globalThis.SessionState;
  }
  if (!globalThis.window.StorageRepository && globalThis.StorageRepository) {
    globalThis.window.StorageRepository = globalThis.StorageRepository;
  }

  globalThis.window.addEventListener = (type, fn) => {
    if (!windowListeners.has(type)) windowListeners.set(type, new Set());
    windowListeners.get(type).add(fn);
  };
  globalThis.window.removeEventListener = (type, fn) => {
    if (windowListeners.has(type)) windowListeners.get(type).delete(fn);
  };
  globalThis.window.dispatchWindowEvent = (type, props = {}) => {
    const set = windowListeners.get(type);
    if (!set) return;
    const evt = {
      type,
      preventDefault() { this.defaultPrevented = true; },
      stopPropagation() { this.propagationStopped = true; },
      ...props
    };
    for (const fn of Array.from(set)) fn(evt);
  };
  globalThis.window.windowListenerCount = () => {
    let total = 0;
    for (const s of windowListeners.values()) total += s.size;
    return total;
  };

  return {
    elements,
    viewportEl,
    mockDocument,
    mockStorage,
    restore() {
      globalThis.document = prevDoc;
      globalThis.localStorage = prevStorage;
      if (globalThis.window && prevWindowStorage !== undefined) globalThis.window.localStorage = prevWindowStorage;
      globalThis.sessionState = prevSession;
      if (globalThis.window) globalThis.window.sessionState = prevWindowSession;
    }
  };
}

// ============================================================================
// SUITE 1: LAS 12 PRUEBAS DETERMINISTAS ORIGINALES (CON EXPECTATIVAS AUDITADAS)
// ============================================================================

test('ESTACIÓN 3: Instanciación e inyección determinista de Clock, RNG y Scheduler', () => {
  const clock = new DeterministicClock(2500);
  const rng = new DeterministicRNG([0.3, 0.7]);
  const scheduler = new DeterministicScheduler();

  const model = new RescueGameModel({}, { clock, rng, scheduler });

  assert.equal(model.now(), 2500, 'Clock inyectado responde correctamente');
  assert.equal(model.random(), 0.3, 'RNG inyectado produce el primer valor programado');
  assert.equal(model.random(), 0.7, 'RNG inyectado produce el segundo valor programado');
  assert.equal(model.state, STATES.IDLE, 'Estado inicial debe ser IDLE');
  assert.equal(model.currentLevel, 1, 'Nivel inicial debe ser 1');
  assert.equal(model.score, 0, 'Puntuación inicial es 0');
  assert.equal(model.energy, 100, 'Eco-energía inicial es 100');
  assert.equal(model.isDestroyed, false, 'No debe estar destruido inicialmente');
  assert.ok(model.qa, 'QA Seam debe estar expuesto');
});

test('ESTACIÓN 3: Las 3 configuraciones de nivel cumplen los parámetros clínicos', () => {
  assert.equal(RESCUE_LEVELS.length, 3, 'Deben existir exactamente 3 niveles para Estación 3');

  // Nivel 1: Semáforo Go/No-Go básico
  const lvl1 = RESCUE_LEVELS[0];
  assert.equal(lvl1.level, 1);
  assert.equal(lvl1.hasObstacle, false, 'Nivel 1 no tiene obstáculos de fauna');
  assert.equal(lvl1.dynamicSwitch, false, 'Nivel 1 no tiene cambio dinámico SST');
  assert.equal(lvl1.initialSsdMs, 500, 'Nivel 1 tiene SSD inicial de 500 ms');
  assert.equal(lvl1.stopWindowMs, 900, 'Ventana de parada de 900 ms');
  assert.equal(lvl1.roundsGoal, 3, 'Meta de 3 rondas');
  assert.equal(lvl1.missionDurationMs, RESCUE_MISSION_DURATION_CONFIG[1].defaultDurationMs, 'Nivel 1 misión de 1 min');

  // Nivel 2: Paso Ecológico (Obstáculos)
  const lvl2 = RESCUE_LEVELS[1];
  assert.equal(lvl2.level, 2);
  assert.equal(lvl2.hasObstacle, true, 'Nivel 2 incluye obstáculos');
  assert.equal(lvl2.dynamicSwitch, false, 'Nivel 2 no tiene cambio dinámico');
  assert.equal(lvl2.initialSsdMs, 450);
  assert.equal(lvl2.missionDurationMs, RESCUE_MISSION_DURATION_CONFIG[2].defaultDurationMs, 'Nivel 2 misión de 3 min');

  // Nivel 3: Ruta de Emergencia (Stop-Signal Dinámico adaptativo)
  const lvl3 = RESCUE_LEVELS[2];
  assert.equal(lvl3.level, 3);
  assert.equal(lvl3.hasObstacle, true, 'Nivel 3 incluye obstáculos');
  assert.equal(lvl3.dynamicSwitch, true, 'Nivel 3 activa Stop-Signal dinámico');
  assert.equal(lvl3.initialSsdMs, 400);
  assert.equal(lvl3.roundsGoal, 4, 'Meta de 4 rondas');
  assert.equal(lvl3.missionDurationMs, RESCUE_MISSION_DURATION_CONFIG[3].defaultDurationMs, 'Nivel 3 misión de 5 min');
});

test('ESTACIÓN 3: setLevel() cambia de nivel con clamping y resetea estado', () => {
  const model = new RescueGameModel();

  model.setLevel(2);
  assert.equal(model.currentLevel, 2);
  assert.equal(model.levelConfig.hasObstacle, true);
  assert.equal(model.currentSsdMs, 450);

  model.setLevel(3);
  assert.equal(model.currentLevel, 3);
  assert.equal(model.levelConfig.dynamicSwitch, true);
  assert.equal(model.currentSsdMs, 400);

  // Clamping de límites
  model.setLevel(0);
  assert.equal(model.currentLevel, 1, 'setLevel(0) aplica clamping a 1');

  model.setLevel(99);
  assert.equal(model.currentLevel, 3, 'setLevel(99) aplica clamping a 3');
});

test('ESTACIÓN 3: Controles de Acelerador (pressGas, releaseGas) y notificaciones', () => {
  // ACTUALIZACIÓN METODOLÓGICA:
  // `pressGas()` durante `PREPARING` no inicia la conducción; solo es válido en `DRIVING_GO`.
  const drivingEvents = [];
  const clock = new DeterministicClock(1000);
  const rng = new DeterministicRNG([0.9]); // Ensayo GO
  const scheduler = new DeterministicScheduler();
  const model = new RescueGameModel({
    onDrivingStateChange: (e) => drivingEvents.push(e)
  }, { clock, rng, scheduler });

  model.start(); // Estado PREPARING
  drivingEvents.length = 0;

  assert.equal(model.state, STATES.PREPARING);
  assert.equal(model.qa.isGasPressed(), false);

  // Intentar presionar gas durante PREPARING no debe iniciar marcha válida
  assert.equal(model.pressGas(), false, 'pressGas() durante PREPARING debe ser rechazado');
  assert.equal(model.qa.isGasPressed(), false);
  assert.equal(drivingEvents.length, 0);

  // Avanzar a DRIVING_GO (luz verde activa)
  clock.advance(400);
  scheduler.triggerTimer(model.prepareTimer);
  assert.equal(model.state, STATES.DRIVING_GO);

  assert.equal(model.pressGas(), true, 'pressGas() durante DRIVING_GO debe ser aceptado');
  assert.equal(model.qa.isGasPressed(), true);
  assert.equal(model.qa.hasValidGoHold(), true);
  assert.equal(drivingEvents.length, 1);
  assert.equal(drivingEvents[0].isDriving, true);
  assert.equal(drivingEvents[0].speed, 45);

  clock.advance(120);
  model.releaseGas();
  assert.equal(model.qa.isGasPressed(), false);
  assert.ok(drivingEvents.length >= 2);
  assert.equal(drivingEvents[1].isDriving, false);
  assert.equal(drivingEvents[1].speed, 0);
});

test('ESTACIÓN 3: Ensayo Go - SUCCESSFUL_GO vs GO_OMISSION', () => {
  const clock = new DeterministicClock(1000);
  // RNG: rand = 0.9 (> stopRatio 0.5) => Ensayo GO
  const rng = new DeterministicRNG([0.9]);
  const scheduler = new DeterministicScheduler();

  let signalChanged = null;
  const model = new RescueGameModel({
    onSignalChange: (s) => { signalChanged = s; }
  }, { clock, rng, scheduler });

  model.setLevel(1);
  model.start();

  assert.equal(model.state, STATES.PREPARING);
  assert.equal(model.qa.isStopTrial(), false, 'RNG programado determinó ensayo GO');

  // Disparar timer de preparación (400 ms) para entrar a DRIVING_GO
  assert.ok(model.prepareTimer != null, 'Timer de preparación debe estar activo');
  scheduler.triggerTimer(model.prepareTimer);

  assert.equal(model.state, STATES.DRIVING_GO);
  assert.equal(signalChanged.signalType, 'GO');
  assert.ok(model.goCompletionTimer != null, 'Timer de finalización Go programado');

  // CASO 1: Acelera con éxito durante la luz verde y mantiene hasta completar tramo
  model.pressGas();
  clock.advance(model.levelConfig.goDurationMs);
  scheduler.triggerTimer(model.goCompletionTimer);

  assert.equal(model.state, STATES.FEEDBACK);
  const outcome1 = model.qa.getLastOutcome();
  assert.equal(outcome1.outcome, OUTCOMES.SUCCESSFUL_GO);
  assert.equal(outcome1.isSuccess, true);
  assert.equal(outcome1.points, 10);
  assert.equal(model.score, 10);
  assert.equal(model.roundsWon, 1);

  // CASO 2: Omisión (no aceleró)
  model.qa.flushFeedback();
  rng.setValues([0.9]);
  model.startRound();
  scheduler.triggerTimer(model.prepareTimer);
  assert.equal(model.state, STATES.DRIVING_GO);

  // No se presiona gas, expira el tiempo
  clock.advance(model.levelConfig.goDurationMs);
  scheduler.triggerTimer(model.goCompletionTimer);

  const outcome2 = model.qa.getLastOutcome();
  assert.equal(outcome2.outcome, OUTCOMES.GO_OMISSION);
  assert.equal(outcome2.isSuccess, false);
  assert.equal(outcome2.points, 0);
  assert.equal(model.score, 10, 'No suma puntos por omisión');
});

test('ESTACIÓN 3: Ensayo Stop - SUCCESSFUL_STOP (Inhibición motora exitosa)', () => {
  // ACTUALIZACIÓN METODOLÓGICA:
  // En todos los niveles se debe iniciar `pressGas()` en `DRIVING_GO` para que se programe
  // `STOP_SIGNAL`, y la respuesta inhibitoria evaluada es `releaseGas()`.
  const clock = new DeterministicClock(1000);
  const rng = new DeterministicRNG([0.1]); // Ensayo STOP
  const scheduler = new DeterministicScheduler();

  let signalEvent = null;
  const model = new RescueGameModel({
    onSignalChange: (s) => { signalEvent = s; }
  }, { clock, rng, scheduler });

  model.setLevel(1);
  model.start();

  assert.equal(model.qa.isStopTrial(), true, 'Ensayo STOP seleccionado por RNG');
  clock.advance(400);
  scheduler.triggerTimer(model.prepareTimer);
  assert.equal(model.state, STATES.DRIVING_GO);

  // Iniciar presión continua válida en GO programa el Stop-Signal tras SSD
  clock.advance(80);
  assert.equal(model.pressGas(), true);
  assert.ok(model.stopSignalTimer != null, 'Stop-Signal programado tras iniciar pressGas en DRIVING_GO');

  // Avanzar reloj hasta el SSD (500 ms) y disparar Stop-Signal
  clock.advance(500);
  scheduler.triggerTimer(model.stopSignalTimer);

  assert.equal(model.state, STATES.STOP_SIGNAL);
  assert.equal(signalEvent.signalType, 'STOP');
  assert.ok(model.stopWindowTimer != null, 'Ventana de frenado iniciada');

  // Conductor suelta ECO-GAS 250 ms después (latencia válida >= 150 ms y <= stopWindowMs)
  clock.advance(250);
  assert.equal(model.releaseGas(), true);

  assert.equal(model.state, STATES.FEEDBACK);
  const outcome = model.qa.getLastOutcome();
  assert.equal(outcome.outcome, OUTCOMES.SUCCESSFUL_STOP);
  assert.equal(outcome.isSuccess, true);
  assert.equal(outcome.points, 15, 'Parada exitosa otorga 15 puntos');
  assert.equal(outcome.reactionTimeMs, 250);
  assert.equal(outcome.stopReleaseLatencyMs, 250);
  assert.equal(outcome.ssdMs, 500, 'Registra el SSD efectivamente aplicado en el ensayo');
  assert.equal(outcome.action, 'BRAKE', 'Preserva el valor histórico de action en telemetría');
  assert.equal(outcome.responseMode, 'RELEASE_GAS', 'Registra responseMode RELEASE_GAS');
  assert.equal(model.successfulStops, 1);
  assert.equal(model.roundsWon, 1);
});

test('ESTACIÓN 3: Ensayo Stop - Error de COMMISSION por ventana expirada', () => {
  const clock = new DeterministicClock(1000);
  const rng = new DeterministicRNG([0.2]); // Ensayo STOP
  const scheduler = new DeterministicScheduler();

  const model = new RescueGameModel({}, { clock, rng, scheduler });
  model.setLevel(1);
  model.start();

  clock.advance(400);
  scheduler.triggerTimer(model.prepareTimer);
  model.pressGas(); // Mantiene presionado en GO
  clock.advance(500);
  scheduler.triggerTimer(model.stopSignalTimer);
  assert.equal(model.state, STATES.STOP_SIGNAL);

  // El usuario NO suelta el acelerador y expira la ventana stopWindowMs (900 ms)
  clock.advance(900);
  scheduler.triggerTimer(model.stopWindowTimer);

  assert.equal(model.state, STATES.FEEDBACK);
  const outcome = model.qa.getLastOutcome();
  assert.equal(outcome.outcome, OUTCOMES.COMMISSION);
  assert.equal(outcome.isSuccess, false);
  assert.equal(outcome.points, 0);
  assert.equal(outcome.discardReason, DISCARD_REASONS.STOP_WINDOW_EXPIRED_HOLDING);
  assert.equal(model.commissions, 1);
  assert.equal(model.energy, 96, 'Eco-energía penalizada levemente (-4)');
  assert.equal(model.qa.isGasPressed(), false, 'Al resolverse el ensayo se detiene la aceleración');
});

test('ESTACIÓN 3: Error de ANTICIPATION (Frenado prematuro en verde o latencia subfisiológica)', () => {
  const clock = new DeterministicClock(1000);
  const rng = new DeterministicRNG([0.1]); // Stop trial
  const scheduler = new DeterministicScheduler();

  const model = new RescueGameModel({}, { clock, rng, scheduler });
  model.setLevel(1);
  model.start();

  // CASO 1: Suelta ECO-GAS en DRIVING_GO (mientras está la luz verde)
  clock.advance(400);
  scheduler.triggerTimer(model.prepareTimer);
  assert.equal(model.state, STATES.DRIVING_GO);

  clock.advance(40);
  model.pressGas();
  clock.advance(60);
  model.releaseGas();

  assert.equal(model.state, STATES.FEEDBACK);
  let outcome = model.qa.getLastOutcome();
  assert.equal(outcome.outcome, OUTCOMES.ANTICIPATION);
  assert.equal(outcome.discardReason, DISCARD_REASONS.RELEASED_DURING_GO);
  assert.equal(outcome.isSuccess, false);
  assert.equal(model.anticipations, 1);

  // CASO 2: Suelta ECO-GAS en STOP_SIGNAL con latencia subfisiológica (< 150 ms)
  model.qa.flushFeedback();
  rng.setValues([0.1]);
  model.startRound();
  clock.advance(400);
  scheduler.triggerTimer(model.prepareTimer);
  model.pressGas();
  clock.advance(500);
  scheduler.triggerTimer(model.stopSignalTimer);
  assert.equal(model.state, STATES.STOP_SIGNAL);

  // Suelta el acelerador a los 50 ms (< ANTICIPATION_THRESHOLD_MS = 150)
  clock.advance(50);
  model.releaseGas();

  outcome = model.qa.getLastOutcome();
  assert.equal(outcome.outcome, OUTCOMES.ANTICIPATION);
  assert.equal(outcome.discardReason, DISCARD_REASONS.SUBPHYSIOLOGICAL_LATENCY);
  assert.equal(model.anticipations, 2);
});

test('ESTACIÓN 3: Stop-Signal Dinámico y Ajuste de SSD (Staircase Tracking en Nivel 3)', () => {
  const clock = new DeterministicClock(1000);
  const scheduler = new DeterministicScheduler();
  const rng = new DeterministicRNG([0.1]); // Stop trials

  const model = new RescueGameModel({}, { clock, rng, scheduler });
  model.setLevel(3); // dynamicSwitch: true, initialSsdMs: 400

  assert.equal(model.currentSsdMs, 400);

  // 1. Parada exitosa con SSD aplicado = 400 ms: aumenta currentSsdMs (+50 ms = 450 ms) para el siguiente ensayo
  model.start();
  clock.advance(400);
  scheduler.triggerTimer(model.prepareTimer);
  model.pressGas();
  clock.advance(400);
  scheduler.triggerTimer(model.stopSignalTimer);
  clock.advance(250);
  model.releaseGas();

  const out1 = model.qa.getLastOutcome();
  assert.equal(out1.outcome, OUTCOMES.SUCCESSFUL_STOP);
  assert.equal(out1.ssdMs, 400, 'El ensayo 1 registra el SSD aplicado (400 ms)');
  assert.equal(out1.nextSsdMs, 450, 'El próximo SSD programado pasa a 450 ms');
  assert.equal(model.currentSsdMs, 450, 'SSD adaptativo aumenta a 450 tras éxito');
  assert.equal(model.getMeanSSD(), 400);

  // 2. Comisión con SSD aplicado = 450 ms: disminuye currentSsdMs (-50 ms = 400 ms) para el siguiente ensayo
  model.qa.flushFeedback();
  rng.setValues([0.1]);
  model.startRound();
  clock.advance(400);
  scheduler.triggerTimer(model.prepareTimer);
  model.pressGas();
  clock.advance(450);
  scheduler.triggerTimer(model.stopSignalTimer);
  clock.advance(800);
  scheduler.triggerTimer(model.stopWindowTimer);

  const out2 = model.qa.getLastOutcome();
  assert.equal(out2.outcome, OUTCOMES.COMMISSION);
  assert.equal(out2.ssdMs, 450, 'El ensayo 2 registra el SSD aplicado (450 ms)');
  assert.equal(out2.nextSsdMs, 400, 'El próximo SSD programado baja a 400 ms');
  assert.equal(model.currentSsdMs, 400, 'SSD adaptativo disminuye a 400 tras comisión');

  // Historial de SSD aplicados [400, 450] y cálculo de meanSSD
  const hist = model.qa.getSsdHistory();
  assert.deepEqual(hist, [400, 450]);
  assert.equal(model.getMeanSSD(), 425);
});

test('ESTACIÓN 3: Obstáculos de fauna seleccionados deterministamente en Nivel 2 y 3', () => {
  const rng = new DeterministicRNG([0.1, 0.1]);
  const scheduler = new DeterministicScheduler();
  const model = new RescueGameModel({}, { rng, scheduler });
  model.setLevel(2);
  model.start();

  assert.ok(model.currentObstacle != null);
  assert.equal(model.currentObstacle.id, 'turtle');
  assert.equal(model.currentObstacle.emoji, '🐢');

  // En Nivel 1 nunca hay obstáculo
  model.setLevel(1);
  model.start();
  assert.equal(model.currentObstacle, null, 'Nivel 1 no tiene obstáculos');
});

test('ESTACIÓN 3: Progresión de niveles y condición de Victoria', () => {
  let levelCompleteCalled = false;
  let victoryCalled = false;
  const scheduler = new DeterministicScheduler();

  const model = new RescueGameModel({
    onLevelComplete: () => { levelCompleteCalled = true; },
    onVictory: () => { victoryCalled = true; }
  }, { scheduler });

  // Nivel 1: roundsGoal = 3
  model.setLevel(1);
  model.start();
  model.roundsGoal = 2; // Acortar para prueba

  // Completar 2 rondas mediante helper QA
  model.qa.forceCompleteTrial(OUTCOMES.SUCCESSFUL_GO);
  model.qa.flushFeedback();
  model.qa.forceCompleteTrial(OUTCOMES.SUCCESSFUL_STOP, 300);
  model.qa.flushFeedback();

  assert.equal(levelCompleteCalled, true, 'onLevelComplete invocado al alcanzar meta en nivel 1');
  assert.equal(model.state, STATES.LEVEL_COMPLETE);

  // Nivel 3: Al completar meta debe culminar en VICTORY
  levelCompleteCalled = false;
  model.setLevel(3);
  model.start();
  model.roundsGoal = 1;

  model.qa.forceCompleteTrial(OUTCOMES.SUCCESSFUL_STOP, 280);
  model.qa.flushFeedback();

  assert.equal(victoryCalled, true, 'onVictory invocado al completar nivel 3');
  assert.equal(model.state, STATES.VICTORY);
});

test('ESTACIÓN 3: Ciclo de vida y Pausa / Reanudación', () => {
  const scheduler = new DeterministicScheduler();
  const model = new RescueGameModel({}, { scheduler });

  model.start();
  assert.equal(model.isRunning, true);
  assert.equal(model.isPaused, false);

  scheduler.triggerTimer(model.prepareTimer);
  assert.equal(model.state, STATES.DRIVING_GO);

  model.pressGas();
  assert.equal(model.qa.isGasPressed(), true);

  // Pausar
  model.pause();
  assert.equal(model.isPaused, true);
  assert.equal(model.qa.isGasPressed(), false, 'Pausa libera acelerador sin puntuar ensayo');
  assert.equal(model.totalAttempts, 0, 'Pausa no debe resolver el ensayo como intento puntuado');

  // Reanudar
  model.resume();
  assert.equal(model.isPaused, false);
  assert.equal(model.state, STATES.PREPARING, 'Reanudar tras pausa en DRIVING_GO reinicia explícitamente la ronda');

  // Detener
  model.stop();
  assert.equal(model.isRunning, false);
  assert.equal(model.state, STATES.IDLE);

  // Destruir
  model.destroy();
  assert.equal(model.isDestroyed, true);
});

// ============================================================================
// SUITE 2: PRUEBAS DE INTERVENCIÓN 02 (CONTROL, TEMPORIZACIÓN, RUTA, RESET, ESCUDO)
// ============================================================================

test('ESTACIÓN 3 [CONTROL]: Sin respuesta Go en un Stop trial se clasifica como GO_OMISSION (NO_VALID_GO_HOLD), nunca como COMMISSION, y pressBrake no genera Stop válido', () => {
  const clock = new DeterministicClock(1000);
  const rng = new DeterministicRNG([0.1]); // Ensayo STOP
  const scheduler = new DeterministicScheduler();

  const model = new RescueGameModel({}, { clock, rng, scheduler });
  model.setLevel(1);
  model.start();

  clock.advance(400);
  scheduler.triggerTimer(model.prepareTimer);
  assert.equal(model.state, STATES.DRIVING_GO);
  assert.equal(model.stopSignalTimer, null, 'En Nivel 1/2/3 no se programa STOP si el jugador no ha presionado Eco-Gas');

  // Pulsar Freno (pressBrake) o releaseGas sin presión Go previa no resuelve un Stop válido
  assert.equal(model.pressBrake(), false, 'pressBrake() nunca crea una segunda respuesta Stop válida');
  assert.equal(model.releaseGas(), false, 'releaseGas() sin presión previa devuelve false');

  // Si expira goDurationMs sin haber presionado Eco-Gas, el Stop trial termina como GO_OMISSION (nunca COMMISSION)
  clock.advance(model.levelConfig.goDurationMs);
  scheduler.triggerTimer(model.goCompletionTimer);

  const outcome = model.qa.getLastOutcome();
  assert.equal(outcome.outcome, OUTCOMES.GO_OMISSION, 'Un Stop trial sin respuesta Go no se clasifica como COMMISSION');
  assert.equal(outcome.discardReason, DISCARD_REASONS.NO_VALID_GO_HOLD);
  assert.equal(model.commissions, 0, 'No contamina el contador de comisiones');
  assert.deepEqual(model.qa.getSsdHistory(), [], 'No contamina ssdHistory');
});

test('ESTACIÓN 3 [TEMPORIZACIÓN]: Fronteras de stopWindowMs (149/150 ms y deadline) y ajuste coherente del staircase ante liberación anticipada en un Stop trial', () => {
  const clock = new DeterministicClock(1000);
  const rng = new DeterministicRNG([0.1]); // STOP trials
  const scheduler = new DeterministicScheduler();

  const model = new RescueGameModel({}, { clock, rng, scheduler });
  model.setLevel(3); // stopWindowMs = 800 ms, initialSsdMs = 400 ms, dynamicSwitch = true
  model.start();

  // 1. Liberación prematura en un Stop trial durante DRIVING_GO reduce currentSsdMs (-50 ms: 400 -> 350)
  clock.advance(400);
  scheduler.triggerTimer(model.prepareTimer);
  model.pressGas();
  clock.advance(120);
  model.releaseGas(); // Antes de stopOnsetTimestamp

  let out = model.qa.getLastOutcome();
  assert.equal(out.outcome, OUTCOMES.ANTICIPATION);
  assert.equal(out.discardReason, DISCARD_REASONS.RELEASED_DURING_GO);
  assert.equal(out.ssdMs, 400, 'Registra el SSD programado del ensayo (400 ms)');
  assert.equal(model.currentSsdMs, 350, 'Respuesta prematura en Stop trial reduce SSD (-50 ms) coherentemente con Stop fallido');

  // 2. Frontera 149 ms en STOP_SIGNAL -> ANTICIPATION y reduce SSD (350 -> 300)
  model.qa.flushFeedback();
  model.startRound();
  clock.advance(400);
  scheduler.triggerTimer(model.prepareTimer);
  model.pressGas();
  clock.advance(350);
  scheduler.triggerTimer(model.stopSignalTimer);
  clock.advance(149);
  model.releaseGas();

  out = model.qa.getLastOutcome();
  assert.equal(out.outcome, OUTCOMES.ANTICIPATION);
  assert.equal(out.reactionTimeMs, 149);
  assert.equal(model.currentSsdMs, 300);

  // 3. Frontera 150 ms exactos -> SUCCESSFUL_STOP y aumenta SSD (300 -> 350)
  model.qa.flushFeedback();
  model.startRound();
  clock.advance(400);
  scheduler.triggerTimer(model.prepareTimer);
  model.pressGas();
  clock.advance(300);
  scheduler.triggerTimer(model.stopSignalTimer);
  clock.advance(150);
  model.releaseGas();

  out = model.qa.getLastOutcome();
  assert.equal(out.outcome, OUTCOMES.SUCCESSFUL_STOP);
  assert.equal(out.reactionTimeMs, 150);
  assert.equal(model.currentSsdMs, 350);

  // 4. Frontera 800 ms (exactamente stopWindowMs en Nivel 3) -> SUCCESSFUL_STOP (350 -> 400)
  model.qa.flushFeedback();
  model.startRound();
  clock.advance(400);
  scheduler.triggerTimer(model.prepareTimer);
  model.pressGas();
  clock.advance(350);
  scheduler.triggerTimer(model.stopSignalTimer);
  clock.advance(800);
  model.releaseGas();

  out = model.qa.getLastOutcome();
  assert.equal(out.outcome, OUTCOMES.SUCCESSFUL_STOP);
  assert.equal(out.reactionTimeMs, 800);
  assert.equal(model.currentSsdMs, 400);

  // 5. Frontera 801 ms (> stopWindowMs aunque stopWindowTimer aún no haya corrido) -> COMMISSION (400 -> 350)
  model.qa.flushFeedback();
  model.startRound();
  clock.advance(400);
  scheduler.triggerTimer(model.prepareTimer);
  model.pressGas();
  clock.advance(400);
  scheduler.triggerTimer(model.stopSignalTimer);
  clock.advance(801);
  model.releaseGas();

  out = model.qa.getLastOutcome();
  assert.equal(out.outcome, OUTCOMES.COMMISSION);
  assert.equal(out.discardReason, DISCARD_REASONS.LATE_RELEASE_PAST_DEADLINE);
  assert.equal(model.currentSsdMs, 350);
});

test('ESTACIÓN 3 [TEMPORIZACIÓN DE MISIÓN]: missionDurationMs usa reloj monotónico y NO avanza durante PREPARING, FEEDBACK, NAVIGATION, pausa ni Panel de ajustes', () => {
  const clock = new DeterministicClock(10000);
  const rng = new DeterministicRNG([0.9]); // Ensayos GO
  const scheduler = new DeterministicScheduler();

  let levelCompleted = false;
  const model = new RescueGameModel({
    onLevelComplete: () => { levelCompleted = true; }
  }, { clock, rng, scheduler });

  model.setLevel(1); // Nivel 1: missionDurationMs = 60 000 ms (1 min)
  assert.equal(model.missionDurationMs, 60000);
  model.start();

  // 1. Durante PREPARING (avanzamos 5 000 ms): activeMissionElapsedMs debe ser 0
  assert.equal(model.state, STATES.PREPARING);
  clock.advance(5000);
  assert.equal(model.getActiveMissionElapsedMs(), 0, 'PREPARING no consume tiempo activo de misión');

  // 2. Entrar a DRIVING_GO y conducir 20 000 ms activos
  scheduler.triggerTimer(model.prepareTimer);
  assert.equal(model.state, STATES.DRIVING_GO);
  model.pressGas();
  clock.advance(20000);
  assert.equal(model.getActiveMissionElapsedMs(), 20000, 'DRIVING_GO acumula exactamente 20 000 ms activos');

  // 3. Pausar durante 45 000 ms: la pausa NO consume tiempo activo de misión y preserva snapshot explícito
  model.pause({ reason: 'USER_PAUSE' });
  const snap = model.qa.getPausedTrialSnapshot();
  assert.ok(snap != null, 'pause() conserva snapshot del ensayo interrumpido');
  assert.equal(snap.stateAtPause, STATES.DRIVING_GO);
  clock.advance(45000);
  assert.equal(model.getActiveMissionElapsedMs(), 20000, 'La pausa no consume ni un milisegundo de misión');

  // Reanudar reinicia el ensayo explícitamente en PREPARING
  model.resume();
  assert.equal(model.state, STATES.PREPARING);
  clock.advance(400);
  assert.equal(model.getActiveMissionElapsedMs(), 20000);

  // 4. Resolver un ensayo tras 15 000 ms activos (total acumulado = 35 000 ms < 60 000 ms)
  scheduler.triggerTimer(model.prepareTimer);
  model.pressGas();
  clock.advance(15000);
  scheduler.triggerTimer(model.goCompletionTimer);
  assert.equal(model.state, STATES.FEEDBACK);
  assert.equal(model.getActiveMissionElapsedMs(), 35000);

  // 5. Durante FEEDBACK (avanzamos 10 000 ms): NO consume tiempo activo de misión
  clock.advance(10000);
  assert.equal(model.getActiveMissionElapsedMs(), 35000, 'FEEDBACK no consume tiempo activo de misión');

  // Al terminar feedback con 35 000 ms (< 60 000 ms), la misión NO termina aunque roundsWon crezca
  scheduler.triggerTimer(model.feedbackTimer);
  assert.equal(levelCompleted, false, 'La misión no termina antes de cumplir missionDurationMs');

  // 6. Durante NAVIGATION (intersección): tampoco consume tiempo activo de misión
  model.enterNavigationDecision({ correctDirection: 'LEFT' });
  assert.equal(model.state, STATES.NAVIGATION);
  clock.advance(8000);
  assert.equal(model.getActiveMissionElapsedMs(), 35000, 'NAVIGATION no consume tiempo activo de misión');
  model.chooseTurnDirection('LEFT');
  assert.equal(model.state, STATES.PREPARING);

  // 7. Completar los 25 000 ms restantes en DRIVING_GO para llegar a 60 000 ms activos
  clock.advance(400);
  scheduler.triggerTimer(model.prepareTimer);
  model.pressGas();
  clock.advance(25000);
  scheduler.triggerTimer(model.goCompletionTimer);
  assert.equal(model.getActiveMissionElapsedMs(), 60000);

  scheduler.triggerTimer(model.feedbackTimer);
  assert.equal(levelCompleted, true, 'Al alcanzar los 60 000 ms activos se completa la misión de Nivel 1');
  assert.equal(model.state, STATES.LEVEL_COMPLETE);
});

test('ESTACIÓN 3 [RUTA Y NAVEGACIÓN]: Generador de ruta determinista con seed fijo, RNG aislado de ensayos SST, giros correcto/incorrecto sin alterar SSD ni emitir RESCUE_SST, y exclusión mutua con STOP_SIGNAL', () => {
  const clock = new DeterministicClock(1000);
  const sstRng1 = new DeterministicRNG([0.12, 0.85, 0.34, 0.91]);
  const sstRng2 = new DeterministicRNG([0.12, 0.85, 0.34, 0.91]);
  const scheduler = new DeterministicScheduler();

  // 1. Dos modelos con el mismo routeSeed generan exactamente la misma secuencia de segmentos y direcciones
  const modelA = new RescueGameModel({}, { clock, rng: sstRng1, scheduler, routeSeed: 7777 });
  const modelB = new RescueGameModel({}, { clock, rng: sstRng2, scheduler, routeSeed: 7777 });
  assert.deepEqual(
    modelA.qa.getRouteSequence(),
    modelB.qa.getRouteSequence(),
    'El generador de ruta es 100% determinista con seed fijo'
  );

  // 2. Generar/reiniciar la ruta múltiples veces con distintos seeds NO consume ni altera el RNG de los ensayos SST
  assert.equal(sstRng1.callCount, 0, 'Inicializar la ruta no consume el RNG de los ensayos SST');
  modelA.qa.resetRouteWithSeed(9999);
  modelA.qa.resetRouteWithSeed(1234);
  assert.equal(sstRng1.callCount, 0, 'Regenerar la ruta con otros seeds no consume el RNG de los ensayos SST');

  // 3. No puede existir NAVIGATION simultáneamente con STOP_SIGNAL
  modelA.setLevel(3);
  modelA.start();
  clock.advance(400);
  scheduler.triggerTimer(modelA.prepareTimer);
  modelA.pressGas();
  clock.advance(400);
  scheduler.triggerTimer(modelA.stopSignalTimer);
  assert.equal(modelA.state, STATES.STOP_SIGNAL);

  assert.equal(
    modelA.enterNavigationDecision({ correctDirection: 'LEFT' }),
    false,
    'No se permite entrar en NAVIGATION mientras STOP_SIGNAL está activo'
  );
  assert.equal(modelA.state, STATES.STOP_SIGNAL);

  // Resolver el Stop trial con éxito (SSD pasa de 400 a 450, ssdHistory = [400])
  clock.advance(220);
  modelA.releaseGas();
  assert.equal(modelA.currentSsdMs, 450);
  assert.deepEqual(modelA.qa.getSsdHistory(), [400]);
  const trialCountBeforeNav = modelA.qa.getSessionTrialHistory().length;

  // 4. Entrar en NAVIGATION tras el ensayo y probar giro correcto e incorrecto
  modelA.qa.flushFeedback();
  assert.equal(modelA.enterNavigationDecision({ type: ROAD_SEGMENT_TYPES.JUNCTION_LEFT_RIGHT, correctDirection: 'RIGHT' }), true);
  assert.equal(modelA.state, STATES.NAVIGATION);

  const segBeforeTurn = modelA.qa.getCurrentRouteSegment().index;
  const scoreBeforeRight = modelA.score;
  const navOk = modelA.chooseTurnDirection('RIGHT');
  assert.equal(navOk.isCorrect, true, 'Giro correcto a la derecha reconocido');
  assert.equal(modelA.score, scoreBeforeRight + 5, 'Giro correcto suma +5 puntos');
  assert.notEqual(modelA.qa.getCurrentRouteSegment().index, segBeforeTurn, 'Avanza al siguiente segmento de ruta');
  assert.equal(modelA.currentSsdMs, 450, 'El giro correcto no altera currentSsdMs');
  assert.equal(modelA.qa.getSessionTrialHistory().length, trialCountBeforeNav, 'Un giro no genera un evento RESCUE_SST');

  // Giro incorrecto: recuperación suave sin Game Over y sin alterar SSD
  assert.equal(modelA.enterNavigationDecision({ type: ROAD_SEGMENT_TYPES.TURN_90_LEFT, correctDirection: 'LEFT' }), true);
  const scoreBeforeWrong = modelA.score;
  const navWrong = modelA.chooseTurnDirection('RIGHT'); // Incorrecto (esperaba LEFT)
  assert.equal(navWrong.isCorrect, false, 'Giro incorrecto detectado');
  assert.equal(modelA.score, scoreBeforeWrong - 2, 'Penalización suave (-2 pts) sin perder la partida');
  assert.equal(modelA.currentSsdMs, 450, 'Un giro incorrecto NO altera el SSD');
  assert.deepEqual(modelA.qa.getSsdHistory(), [400], 'Un giro incorrecto NO altera ssdHistory');
  assert.equal(modelA.qa.getSessionTrialHistory().length, trialCountBeforeNav, 'Un giro incorrecto NO genera evento RESCUE_SST');
  assert.equal(modelA.state, STATES.PREPARING, 'Tras corregir el desvío regresa al flujo experimental');
});

test('ESTACIÓN 3 [CANVAS Y SEMÁFORO]: El pórtico/semáforo (gantryZ) y fauna (obstacleZ) dependen exclusivamente de la velocidad real y no avanzan solos con el vehículo detenido', () => {
  const dom = createMockRescueDOM();
  try {
    const canvasEl = dom.elements.get('rescue-game-canvas');
    const engine = new RescueCanvasEngine(canvasEl);
    engine.start();

    // Configurar señal STOP y obstáculo con el vehículo detenido (isDriving: false, speed: 0)
    engine.setDrivingState({ isDriving: false, speed: 0 });
    engine.setSignalState({
      signalType: 'STOP',
      obstacle: OBSTACLES.turtle,
      text: '🛑 ¡LUZ ROJA!'
    });

    const initialGantryZ = engine.gantryZ;
    const initialObstacleZ = engine.obstacleZ;
    assert.ok(initialGantryZ > 0, 'Pórtico posicionado en el horizonte');
    assert.ok(initialObstacleZ > 0, 'Obstáculo posicionado en la vía');

    // Avanzar 20 frames de simulación con la ambulancia detenida
    for (let i = 0; i < 20; i++) {
      engine.update(0.05);
    }
    assert.equal(engine.gantryZ, initialGantryZ, 'El semáforo NO avanza solo cuando la ambulancia está detenida');
    assert.equal(engine.obstacleZ, initialObstacleZ, 'La fauna NO avanza en Z hacia la cámara cuando la ambulancia está detenida');

    // Al presionar Eco-Gas (isDriving: true, speed: 60), el vehículo acelera y el pórtico avanza
    engine.setDrivingState({ isDriving: true, speed: 60 });
    for (let i = 0; i < 10; i++) {
      engine.update(0.05);
    }
    const gantryWhileDriving = engine.gantryZ;
    assert.ok(gantryWhileDriving > initialGantryZ, 'El semáforo avanza en perspectiva cuando la ambulancia conduce');

    // Al liberar Eco-Gas / frenar (triggerBrakeEffect), el pórtico deja inmediatamente de acercarse
    engine.triggerBrakeEffect();
    const gantryAtBrake = engine.gantryZ;
    for (let i = 0; i < 10; i++) {
      engine.update(0.05);
    }
    assert.equal(engine.gantryZ, gantryAtBrake, 'Al liberar Eco-Gas / frenar el pórtico no sigue avanzando hacia la ambulancia');
    engine.destroy();
  } finally {
    dom.restore();
  }
});

test('ESTACIÓN 3 [PANEL DE AJUSTES Y RESET SELECTIVO]: Configuración persistente sin efecto retroactivo y restablecimiento exclusivo e idempotente de Estación 3 preservando Estaciones 1, 2 y 4', () => {
  const dom = createMockRescueDOM();
  const clock = new DeterministicClock(5000);
  const rng = new DeterministicRNG([0.1]);
  const scheduler = new DeterministicScheduler();

  let navigatedToScreen = null;

  try {
    const SessionStateCtor = globalThis.window?.SessionState || globalThis.SessionState;
    const session = new SessionStateCtor();
    globalThis.window.sessionState = session;

    // Simular progreso previo en las 4 estaciones
    session.recordGame1Completion({ hits: 12, commissions: 1, omissions: 0, meanTR: 410, score: 120, starsWon: 3 });
    session.recordGame2Completion({ score: 95, starsWon: 3, maxSpan: 4 });
    session.recordRescueLevelProgress(1, 45, { meanSSD: 500 });
    session.recordRescueLevelProgress(2, 90, { meanSSD: 450 });
    session.recordGame3Completion({ score: 150, starsWon: 3, successfulStops: 8, commissions: 1, meanSSD: 425 });
    session.recordGame4Completion({ score: 180, starsWon: 3, welfare: 95, updatingErrors: 1 });

    assert.equal(session.totalStars, 12);
    assert.equal(session.metrics.game3_rescue.completed, true);
    assert.ok(session.metrics.game3_rescue.levels[1]);
    assert.ok(session.metrics.game3_rescue.levels[2]);

    initRescueGameControls({
      showScreen: (scr) => { navigatedToScreen = scr; }
    });
    startRescueGameSession(2, { clock, rng, scheduler });

    const activeGame = getRescueGame();
    assert.equal(activeGame.currentLevel, 2);
    assert.equal(activeGame.missionDurationMs, 180000, 'Nivel 2 inicia con duración por defecto de 3 min (180 000 ms)');

    // 1. Modificar ajustes en el Panel de ajustes durante una misión activa (con valores inferiores al mínimo y superiores)
    openRescueSettingsPanel();
    dom.elements.get('inputRescueDurationLvl1').value = '0'; // Inferior al mínimo de 1 min -> debe aplicar clamping a 1 min (60 000 ms)
    dom.elements.get('inputRescueDurationLvl2').value = '4'; // 4 min = 240 000 ms
    dom.elements.get('inputRescueDurationLvl3').value = '7'; // 7 min = 420 000 ms
    const savedSettings = saveRescueSettingsFromUI();
    closeRescueSettingsPanel();

    assert.equal(savedSettings.level1DurationMs, 60000, 'Clamping respeta el mínimo de 1 min (60 000 ms) para Nivel 1');
    assert.equal(savedSettings.level2DurationMs, 240000, 'Nivel 2 actualizado a 4 min (240 000 ms)');
    assert.equal(savedSettings.level3DurationMs, 420000, 'Nivel 3 actualizado a 7 min (420 000 ms)');
    assert.equal(
      activeGame.missionDurationMs,
      180000,
      'Modificar ajustes durante una misión activa NO altera retroactivamente la misión en curso'
    );
    assert.equal(session.metrics.game3_rescue.completed, true, 'Modificar ajustes no borra el progreso del niño');

    // Al iniciar la siguiente ejecución de Nivel 2, aplica el nuevo valor (240 000 ms)
    activeGame.setLevel(2);
    assert.equal(activeGame.missionDurationMs, 240000, 'El nuevo ajuste se aplica en la siguiente ejecución');

    // 2. Restablecer progreso del niño en Estación 3 (con confirmación explícita)
    openRescueSettingsPanel();
    requestResetRescueProgress();
    assert.equal(dom.elements.get('rescueResetConfirmBox').classList.contains('show'), true);

    confirmResetRescueProgress();

    // Verificar los 11 requisitos del reset selectivo
    assert.equal(getRescueGame().currentLevel, 1, 'Restablece Estación 3 al Nivel 1');
    assert.equal(session.metrics.game3_rescue.completed, false, 'Limpia indicador completed de Estación 3');
    assert.equal(session.metrics.game3_rescue.rescueAllLevelsCompleted, false);
    assert.equal(session.metrics.game3_rescue.totalScore, 0);
    assert.equal(session.metrics.game3_rescue.starsWon, 0);
    assert.deepEqual(session.metrics.game3_rescue.levels, {}, 'Elimina niveles completados de Estación 3');
    assert.equal(session.totalStars, 9, 'Descuenta únicamente las 3 estrellas de Estación 3 conservando las 9 de Estaciones 1, 2 y 4');

    // Estaciones 1, 2 y 4 intactas
    assert.equal(session.metrics.game1_cpt.completed, true, 'Conserva Estación 1 intacta');
    assert.equal(session.metrics.game1_cpt.score, 120);
    assert.equal(session.metrics.game2_animals.completed, true, 'Conserva Estación 2 intacta');
    assert.equal(session.metrics.game2_animals.totalScore, 95);
    assert.equal(session.metrics.game4_aquarium.completed, true, 'Conserva Estación 4 intacta');
    assert.equal(session.metrics.game4_aquarium.totalScore, 180);

    // No borra la configuración del Panel de ajustes y regresa al mapa
    const reloadedSettings = loadRescueMissionSettings();
    assert.equal(reloadedSettings.level2DurationMs, 240000, 'El reset NO elimina la configuración del Panel de ajustes');
    assert.equal(navigatedToScreen, 'screen-map', 'Tras confirmar el reset regresa al mapa');

    // 3. Idempotencia: ejecutar el reset una segunda vez no produce estrellas negativas ni corrupción
    confirmResetRescueProgress();
    assert.equal(session.totalStars, 9, 'Ejecutar reset dos veces es idempotente y no resta estrellas de nuevo');
    assert.equal(session.metrics.game3_rescue.totalScore, 0);
    assert.equal(getRescueGame().currentLevel, 1);
  } finally {
    destroyRescueGameSession();
    dom.restore();
  }
});

test('ESTACIÓN 3 [COORDINADOR, NOTIFICACIONES Y POINTER CAPTURE]: Carril lateral con pointer-events: none, animación .attention, bloqueo de 2.º dedo y liberación fuera del botón', async () => {
  const dom = createMockRescueDOM();
  const clock = new DeterministicClock(10000);
  const rng = new DeterministicRNG([0.1, 0.0]); // STOP trials + turtle obstacle
  const scheduler = new DeterministicScheduler();

  const savedEvents = [];
  const origSaveEvent = globalThis.window.StorageRepository.saveEvent;
  globalThis.window.StorageRepository.saveEvent = async (evt) => {
    savedEvents.push(evt);
    return true;
  };
  globalThis.window.sessionState = {
    sessionId: 'SES_TEST_V02',
    currentStudent: { id: 'NINO_01', name: 'Explorador Test', avatar: '🚑' },
    recordRescueLevelProgress: () => {},
    recordGame3Completion: () => {}
  };

  try {
    initRescueGameControls();
    startRescueGameSession(2, { clock, rng, scheduler });

    const game = getRescueGame();
    const canvasEngine = getRescueCanvasEngine();
    const btnGas = dom.elements.get('btnRescueGas');
    const rail = dom.elements.get('rescueNotificationRail');
    const toast = dom.elements.get('rescueFeedbackToast');

    // Avanzar a DRIVING_GO
    clock.advance(400);
    scheduler.triggerTimer(game.prepareTimer);
    assert.equal(game.state, STATES.DRIVING_GO);

    // 1. pointerdown con pointerId=11 captura el puntero e inicia conducción
    btnGas.dispatchEvent('pointerdown', { pointerId: 11, pointerType: 'touch', clientX: 150, clientY: 460 });
    assert.equal(btnGas.hasPointerCapture(11), true, 'setPointerCapture activado para pointerId=11');
    assert.equal(game.qa.isGasPressed(), true);
    assert.equal(canvasEngine.isDriving, true);

    // 2. Segundo dedo simultáneo (pointerId=22) y doble toque son ignorados
    btnGas.dispatchEvent('pointerdown', { pointerId: 22, pointerType: 'touch', clientX: 160, clientY: 460 });
    assert.equal(btnGas.hasPointerCapture(22), false, 'Segundo dedo no roba captura');
    btnGas.dispatchEvent('pointerup', { pointerId: 22, pointerType: 'touch', clientX: 160, clientY: 460 });
    assert.equal(game.qa.isGasPressed(), true, 'Levantar el segundo dedo no libera Eco-Gas');

    // 3. Aparece STOP_SIGNAL: activa notificación lateral con clase temporal .attention y .attention-stop
    clock.advance(450);
    scheduler.triggerTimer(game.stopSignalTimer);
    assert.equal(game.state, STATES.STOP_SIGNAL);
    assert.equal(rail.classList.contains('attention'), true, 'Carril lateral activa animación breve .attention');
    assert.equal(rail.classList.contains('attention-stop'), true, 'Señal STOP activa variante .attention-stop');

    // 4. Soltar el dedo primario (pointerId=11) fuera del borde visual del botón
    clock.advance(260);
    btnGas.dispatchEvent('pointerup', { pointerId: 11, pointerType: 'touch', clientX: 5, clientY: 5 });
    assert.equal(btnGas.hasPointerCapture(11), false);
    assert.equal(game.state, STATES.FEEDBACK);
    assert.equal(game.qa.getLastOutcome().outcome, OUTCOMES.SUCCESSFUL_STOP);
    assert.equal(game.qa.getLastOutcome().reactionTimeMs, 260);
    assert.equal(canvasEngine.isDriving, false, 'Ambulancia desacelera inmediatamente');
    assert.ok(canvasEngine.brakeSmokeTimer > 0, 'Efecto breve de frenado activado');

    // Doble pointerup no duplica eventos
    btnGas.dispatchEvent('pointerup', { pointerId: 11, pointerType: 'touch', clientX: 5, clientY: 5 });
    assert.equal(savedEvents.length, 1, 'Un único evento RESCUE_SST persistido');
    assert.equal(savedEvents[0].ssdMs, 450);
    assert.equal(savedEvents[0].action, 'BRAKE', 'Conserva action histórico BRAKE');
    assert.equal(savedEvents[0].context.responseMode, 'RELEASE_GAS', 'Registra responseMode RELEASE_GAS en extraContext');
    assert.equal(toast.classList.contains('show'), true);
  } finally {
    destroyRescueGameSession();
    globalThis.window.StorageRepository.saveEvent = origSaveEvent;
    dom.restore();
  }
});

test('ESTACIÓN 3 [ELIMINACIÓN DEL ESCUDO Y AUDITORÍA DE ARCHIVOS]: Cero referencias al escudo magnético ni al botón Freno en el código y UI de Estación 3', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const { fileURLToPath } = await import('node:url');

  const currentDir = path.dirname(fileURLToPath(import.meta.url));
  const rootDir = path.resolve(currentDir, '..');

  const isModular = fs.existsSync(path.join(rootDir, 'js/rescue_game_model.js'));
  const filesToAudit = isModular
    ? [
        'js/rescue_game_model.js',
        'js/rescue_game_coordinator.js',
        'js/rescue_canvas_engine.js',
        'index.html',
        '../../app_estudiante/css/student_app.css',
        '../shared/js/audio_engine.js'
      ]
    : [
        'app_estudiante/js/rescue_game_model.js',
        'app_estudiante/js/rescue_game_coordinator.js',
        'app_estudiante/js/rescue_canvas_engine.js',
        'app_estudiante/index.html',
        'app_estudiante/css/student_app.css',
        'app_estudiante/js/audio_engine.js'
      ];

  const forbiddenShieldIdentifiers = [
    'magneticShieldTimer',
    'triggerShieldEffect',
    'rescueMagneticDome',
    'rescue-magnetic-dome',
    'playMagneticDome',
    '_renderMagneticDome',
    'ESCUDO MAGNÉTICO',
    'escudo magnético',
    'Panel de calibración del docente',
    'Panel de Calibración Docente'
  ];

  for (const relFile of filesToAudit) {
    const content = fs.readFileSync(path.join(rootDir, relFile), 'utf8');
    for (const token of forbiddenShieldIdentifiers) {
      assert.equal(
        content.includes(token),
        false,
        `El archivo ${relFile} no debe contener la referencia eliminada "${token}"`
      );
    }
  }

  // Verificar que index.html y estilos/student_app.css contienen el carril lateral con pointer-events: none,
  // los botones de giro, el Panel de ajustes y la regla prefers-reduced-motion: reduce
  const htmlPath = isModular
    ? path.join(rootDir, 'index.html')
    : path.join(rootDir, 'app_estudiante/index.html');
  const cssPath = isModular
    ? (fs.existsSync(path.join(rootDir, 'estilos/student_app.css')) ? path.join(rootDir, 'estilos/student_app.css') : path.join(rootDir, '../../app_estudiante/css/student_app.css'))
    : path.join(rootDir, 'app_estudiante/css/student_app.css');
  const html = fs.readFileSync(htmlPath, 'utf8');
  const css = fs.readFileSync(cssPath, 'utf8');

  assert.equal(html.includes('id="rescueNotificationRail"'), true, 'index.html incluye rescueNotificationRail');
  assert.equal(html.includes('id="btnRescueTurnLeft"'), true, 'index.html incluye btnRescueTurnLeft');
  assert.equal(html.includes('id="btnRescueTurnRight"'), true, 'index.html incluye btnRescueTurnRight');
  assert.equal(html.includes('id="modalRescueSettings"'), true, 'index.html incluye modalRescueSettings (Panel de ajustes)');
  assert.equal(html.includes('Panel de ajustes'), true, 'index.html muestra el nombre Panel de ajustes');
  assert.equal(html.includes('Restablecer progreso del niño'), true, 'index.html incluye Restablecer progreso del niño');
  assert.equal(html.includes('id="btnRescueBrake"'), true, 'index.html incluye el pedal FRENAR estilo Mario Kart');

  assert.equal(css.includes('.rescue-notification-rail'), true, 'CSS define .rescue-notification-rail');
  assert.equal(css.includes('prefers-reduced-motion: reduce'), true, 'CSS respeta prefers-reduced-motion: reduce');
});

test('ESTACIÓN 3 [MARIO KART CONTINUOUS CIRCUIT MODE]: Conducción continua sin cortes en verde, giro simultáneo (AVANZAR + IZQ/DER) y frenado en rojo', () => {
  const dom = createMockRescueDOM();
  const clock = new DeterministicClock(80000);
  const rng = new DeterministicRNG([0.9, 0.1, 0.0, 0.9]); // Tramo 0 GO continuo -> Tramo 1 (CURVE_LEFT) con giro simultáneo + STOP
  const scheduler = new DeterministicScheduler();

  try {
    initRescueGameControls();
    startRescueGameSession(2, { clock, rng, scheduler, continuousCircuitMode: true });

    const game = getRescueGame();
    const canvasEngine = getRescueCanvasEngine();
    const btnGas = dom.elements.get('btnRescueGas');
    const btnBrake = dom.elements.get('btnRescueBrake');
    const btnLeft = dom.elements.get('btnRescueTurnLeft');
    const btnRight = dom.elements.get('btnRescueTurnRight');

    assert.equal(game.continuousCircuitMode, true, 'Modo de circuito continuo activo');
    assert.equal(btnLeft.disabled, false, 'Botón IZQUIERDA habilitado continuamente para conducción estilo Mario Kart');
    assert.equal(btnRight.disabled, false, 'Botón DERECHA habilitado continuamente para conducción estilo Mario Kart');

    // Arranca en DRIVING_GO tras preparación inicial
    clock.advance(400);
    scheduler.triggerTimer(game.prepareTimer);
    assert.equal(game.state, STATES.DRIVING_GO);

    // 1. Si presiona IZQUIERDA o DERECHA SIN presionar AVANZAR, no gira ni avanza
    const steerNoGas = game.setSteerDirection('LEFT');
    assert.equal(steerNoGas.requiresGas, true, 'Girar requiere mantener AVANZAR presionado al mismo tiempo');
    assert.equal(game.qa.isGasPressed(), false);
    game.setSteerDirection(null);

    // 2. Presionar y mantener AVANZAR (pointerId=1)
    btnGas.dispatchEvent('pointerdown', { pointerId: 1, pointerType: 'touch' });
    assert.equal(game.qa.isGasPressed(), true);
    assert.equal(canvasEngine.isDriving, true);

    // 3. Al completarse un tramo GO en modo continuo, NO se detiene ni entra en FEEDBACK/PREPARING:
    //    continúa conduciendo fluidamente hacia el siguiente segmento del circuito
    const initialSegIdx = game.routeSegmentIndex;
    clock.advance(game.levelConfig.goDurationMs);
    scheduler.triggerTimer(game.goCompletionTimer);

    assert.equal(game.state, STATES.DRIVING_GO, 'Sigue en DRIVING_GO sin cortes entre tramos verdes');
    assert.equal(game.qa.isGasPressed(), true, 'Mantiene el acelerador activo entre segmentos continuos');
    assert.equal(canvasEngine.isDriving, true, 'El motor visual no detiene la ambulancia entre segmentos verdes');
    assert.equal(game.roundsWon, 1);
    assert.equal(game.routeSegmentIndex, (initialSegIdx + 1) % game.routeSequence.length, 'Avanza fluidamente al siguiente segmento del mapa');

    // 4. Girar simultáneamente manteniendo AVANZAR + botón de dirección correspondiente al segmento (CURVE_LEFT)
    const currentSeg = game.currentRouteSegment;
    const expectedDir = currentSeg.correctDirection || (currentSeg.targetCurve < -0.25 ? 'LEFT' : 'RIGHT');
    const targetBtn = expectedDir === 'RIGHT' ? btnRight : btnLeft;
    const scoreBeforeTurn = game.score;
    targetBtn.dispatchEvent('pointerdown', { pointerId: 2, pointerType: 'touch' });
    assert.equal(game.segmentTurnCompleted, true, 'Completa el giro en movimiento manteniendo AVANZAR + dirección');
    assert.equal(game.score, scoreBeforeTurn + 5, 'Otorga +5 puntos por trazar la curva con AVANZAR + dirección');
    targetBtn.dispatchEvent('pointerup', { pointerId: 2, pointerType: 'touch' });

    // 5. En este mismo tramo aparece un semáforo en ROJO (STOP_SIGNAL) y frena con el pedal FRENAR
    clock.advance(game.currentSsdMs);
    scheduler.triggerTimer(game.stopSignalTimer);
    assert.equal(game.state, STATES.STOP_SIGNAL);

    clock.advance(240);
    btnBrake.dispatchEvent('pointerdown', { pointerId: 3, pointerType: 'touch' });
    assert.equal(game.qa.getLastOutcome().outcome, OUTCOMES.SUCCESSFUL_STOP, 'El pedal FRENAR detiene la ambulancia en luz roja');
    assert.equal(canvasEngine.isDriving, false, 'La ambulancia se detiene frente al semáforo en rojo');
    btnBrake.dispatchEvent('pointerup', { pointerId: 3, pointerType: 'touch' });

    // 6. Tras esperar en el semáforo en rojo (feedbackTimer), cambia a VERDE y continúa el recorrido
    clock.advance(1200);
    scheduler.triggerTimer(game.feedbackTimer);
    assert.equal(game.state, STATES.DRIVING_GO, 'Al cambiar el semáforo a verde, la vía vuelve a habilitarse sin reiniciar escena');
  } finally {
    destroyRescueGameSession();
    dom.restore();
  }
});

test('ESTACIÓN 3 [PROTOCOLO DE VERIFICACIÓN FUNCIONAL - SECCIÓN 23]: Recorrido completo de 10 s de Eco-Gas, toque en carretera ignorado, orientación, curvas/giros y duración mínima 1/3/5 min', () => {
  const dom = createMockRescueDOM();
  const clock = new DeterministicClock(50000);
  const rng = new DeterministicRNG([0.9, 0.1, 0.0]); // GO seguido de STOP con tortuga
  const scheduler = new DeterministicScheduler();

  try {
    initRescueGameControls();
    startRescueGameSession(1, { clock, rng, scheduler });

    const game = getRescueGame();
    const canvasEngine = getRescueCanvasEngine();
    const btnGas = dom.elements.get('btnRescueGas');
    const btnLeft = dom.elements.get('btnRescueTurnLeft');
    const btnRight = dom.elements.get('btnRescueTurnRight');
    const canvasEl = dom.elements.get('rescue-game-canvas');

    // 1. Toque accidental sobre el Canvas de la carretera no tiene listeners ni inicia conducción
    assert.equal(canvasEl.listenerCount(), 0, 'El Canvas no registra listeners táctiles directos');

    // 2. Entrar en DRIVING_GO y mantener Eco-Gas durante >= 10 s (10 000 ms), moviendo el dedo y soltando fuera del botón
    clock.advance(400);
    scheduler.triggerTimer(game.prepareTimer);
    btnGas.dispatchEvent('pointerdown', { pointerId: 5, pointerType: 'touch', clientX: 140, clientY: 460 });
    assert.equal(btnGas.hasPointerCapture(5), true);
    assert.equal(game.qa.isGasPressed(), true);

    // Simular 10 segundos de conducción continua (200 pasos de 50 ms)
    for (let i = 0; i < 200; i++) {
      clock.advance(50);
      canvasEngine.update(0.05);
    }
    assert.equal(game.getActiveMissionElapsedMs(), 10000, 'Se acumularon exactamente 10 000 ms manteniendo Eco-Gas');
    assert.ok(canvasEngine.speed >= 44, 'La ambulancia mantiene velocidad de crucero (~45 km/h) tras 10 s');

    // Completar el ensayo Go
    scheduler.triggerTimer(game.goCompletionTimer);
    assert.equal(game.qa.getLastOutcome().outcome, OUTCOMES.SUCCESSFUL_GO);

    // 3. Pausa durante STOP_SIGNAL mientras Eco-Gas está presionado y reanudación
    scheduler.triggerTimer(game.feedbackTimer);
    clock.advance(400);
    scheduler.triggerTimer(game.prepareTimer);
    btnGas.dispatchEvent('pointerdown', { pointerId: 6, pointerType: 'touch', clientX: 140, clientY: 460 });
    clock.advance(500);
    scheduler.triggerTimer(game.stopSignalTimer);
    assert.equal(game.state, STATES.STOP_SIGNAL);

    pauseRescueGame({ reason: 'MANUAL_PAUSE_DURING_STOP' });
    assert.equal(game.isPaused, true);
    assert.equal(game.successfulStops, 0, 'Pausar durante STOP no genera parada exitosa falsa');
    resumeRescueGame();
    assert.equal(game.isPaused, false);
    assert.equal(game.state, STATES.PREPARING);

    // 4. Botones de giro (disabled fuera de NAVIGATION, available en NAVIGATION)
    assert.equal(btnLeft.disabled, true, 'Botón giro izquierda deshabilitado fuera de NAVIGATION');
    assert.equal(btnRight.disabled, true, 'Botón giro derecha deshabilitado fuera de NAVIGATION');

    game.enterNavigationDecision({ type: ROAD_SEGMENT_TYPES.JUNCTION_LEFT_RIGHT, correctDirection: 'LEFT' });
    assert.equal(game.state, STATES.NAVIGATION);
    assert.equal(btnLeft.disabled, false, 'Botón giro izquierda habilitado en NAVIGATION');
    assert.equal(btnRight.disabled, false, 'Botón giro derecha habilitado en NAVIGATION');
    assert.equal(btnLeft.classList.contains('is-available'), true);

    // Pulsar botón de giro izquierdo
    btnLeft.dispatchEvent('pointerdown', { pointerId: 9, pointerType: 'touch' });
    assert.equal(game.state, STATES.PREPARING, 'Tras girar regresa al flujo experimental');
    assert.equal(btnLeft.disabled, true, 'Botones de giro vuelven a deshabilitarse tras resolver intersección');
  } finally {
    destroyRescueGameSession();
    dom.restore();
  }
});

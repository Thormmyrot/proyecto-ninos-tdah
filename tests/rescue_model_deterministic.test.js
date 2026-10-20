/**
 * Neuroaventura: Suite de Pruebas Deterministas e Integración - Estación 3 (Ruta de Rescate)
 * Modelo neurocognitivo puro desacoplado del DOM + pruebas de coordinación táctil y Canvas 2.5D
 * para entrenamiento de Control Inhibitorio Motor (Touch-and-Hold con liberación ante STOP).
 *
 * NOTA DE AUDITORÍA (Intervención 01):
 * Se conservan íntegramente las 12 pruebas originales identificables por sus títulos exactos.
 * Se documenta explícitamente dónde cambiaron las expectativas que antes probaban comportamiento
 * defectuoso:
 * - Prueba #4 y #12: `pressGas()` durante `PREPARING` ahora es rechazado; la presión válida de
 *   marcha (`hasValidGoHold`) solo puede iniciarse cuando la señal verde está activa (`DRIVING_GO`).
 * - Pruebas #6, #8 y #9: la acción evaluada es mantener `pressGas()` en `DRIVING_GO` y ejecutar
 *   `releaseGas()` al aparecer `STOP_SIGNAL` (en lugar de `pressBrake()` sin presión previa).
 * - Prueba #9: se verifica además que `trialResult.ssdMs` conserva el SSD efectivamente aplicado
 *   en ese ensayo (400 ms en el 1.º y 450 ms en el 2.º) antes de actualizar `currentSsdMs`
 *   para el intento futuro.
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
    'btnPauseRescueGame',
    'rescueWorldStatus',
    'rescueSignalBox',
    'rescueSignalLight',
    'rescueSignalText',
    'rescueObstacleLayer',
    'rescueObstacleSprite',
    'rescueMagneticDome',
    'btnRescueBrake',
    'btnRescueGas',
    'rescueFeedbackToast',
    'rescueRoadContainer',
    'rescueVehicle',
    'modalRescuePause',
    'btnResumeRescuePause',
    'btnRestartRescuePause',
    'btnExitRescuePauseToMap',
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
    elements.set(id, new MockElement(id, id === 'rescue-game-canvas' ? 'CANVAS' : 'DIV'));
  }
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
  globalThis.document = mockDocument;
  globalThis.window.innerWidth = 960;
  globalThis.window.innerHeight = 540;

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
    restore() {
      globalThis.document = prevDoc;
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

  // Nivel 2: Paso Ecológico (Obstáculos)
  const lvl2 = RESCUE_LEVELS[1];
  assert.equal(lvl2.level, 2);
  assert.equal(lvl2.hasObstacle, true, 'Nivel 2 incluye obstáculos');
  assert.equal(lvl2.dynamicSwitch, false, 'Nivel 2 no tiene cambio dinámico');
  assert.equal(lvl2.initialSsdMs, 450);

  // Nivel 3: Ruta de Emergencia (Stop-Signal Dinámico adaptativo)
  const lvl3 = RESCUE_LEVELS[2];
  assert.equal(lvl3.level, 3);
  assert.equal(lvl3.hasObstacle, true, 'Nivel 3 incluye obstáculos');
  assert.equal(lvl3.dynamicSwitch, true, 'Nivel 3 activa Stop-Signal dinámico');
  assert.equal(lvl3.initialSsdMs, 400);
  assert.equal(lvl3.roundsGoal, 4, 'Meta de 4 rondas');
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
  // ACTUALIZACIÓN METODOLÓGICA (Intervención 01):
  // En la versión defectuosa anterior, `pressGas()` permitía activar la conducción durante `PREPARING`.
  // Ahora `pressGas()` es rechazado durante `PREPARING` y solo inicia presión válida en `DRIVING_GO`.
  // Al soltar en `DRIVING_GO` se notifica desaceleración (`isDriving: false, speed: 0`) y se clasifica anticipación.
  const drivingEvents = [];
  const clock = new DeterministicClock(1000);
  const rng = new DeterministicRNG([0.9]); // Ensayo GO
  const scheduler = new DeterministicScheduler();
  const model = new RescueGameModel({
    onDrivingStateChange: (e) => drivingEvents.push(e)
  }, { clock, rng, scheduler });

  model.start(); // Estado PREPARING (emite 1 evento inicial de seguridad isDriving: false)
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
  // Forzar siguiente ensayo como GO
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
  // ACTUALIZACIÓN METODOLÓGICA (Intervención 01):
  // La inhibición exitosa en el paradigma Touch-and-Hold requiere haber iniciado una presión
  // continua válida en `DRIVING_GO` (`pressGas()`) y liberar el pedal (`releaseGas()`) en `STOP_SIGNAL`.
  const clock = new DeterministicClock(1000);
  // RNG: rand = 0.1 (< stopRatio 0.5) => Ensayo STOP
  const rng = new DeterministicRNG([0.1]);
  const scheduler = new DeterministicScheduler();

  let signalEvent = null;
  const model = new RescueGameModel({
    onSignalChange: (s) => { signalEvent = s; }
  }, { clock, rng, scheduler });

  model.setLevel(1);
  model.start();

  assert.equal(model.qa.isStopTrial(), true, 'Ensayo STOP seleccionado por RNG');
  // Avanzar preparación
  clock.advance(400);
  scheduler.triggerTimer(model.prepareTimer);
  assert.equal(model.state, STATES.DRIVING_GO);

  // Iniciar presión continua válida en GO
  clock.advance(80);
  assert.equal(model.pressGas(), true);

  // Avanzar reloj hasta el SSD (500 ms desde GO) y disparar Stop-Signal
  clock.advance(420);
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
  // ACTUALIZACIÓN METODOLÓGICA (Intervención 01):
  // La anticipación se evalúa al soltar `ECO-GAS` (`releaseGas()`) tras haber iniciado presión en `DRIVING_GO`:
  // - Caso 1: soltar durante `DRIVING_GO` antes de que aparezca `STOP_SIGNAL` (`RELEASED_DURING_GO`).
  // - Caso 2: soltar en `STOP_SIGNAL` con latencia < 150 ms (`SUBPHYSIOLOGICAL_LATENCY`).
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
  // ACTUALIZACIÓN METODOLÓGICA (Intervención 01):
  // Además de verificar `currentSsdMs` (400 -> 450 -> 400) y `getMeanSSD() === 425`,
  // se comprueba explícitamente que `trialResult.ssdMs` preserva el SSD aplicado en cada ensayo
  // (400 en el ensayo 1 y 450 en el ensayo 2) sin contaminarse con el valor adaptado posterior.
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
  assert.equal(out1.ssdMs, 400, 'El ensayo 1 debe registrar el SSD aplicado (400 ms), no el adaptado');
  assert.equal(out1.nextSsdMs, 450, 'El próximo SSD programado pasa a 450 ms');
  assert.equal(model.currentSsdMs, 450, 'SSD adaptativo aumenta a 450 tras éxito');
  assert.equal(model.getMeanSSD(), 400, 'Tras el primer ensayo la media de SSD aplicado es 400 ms');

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
  assert.equal(out2.ssdMs, 450, 'El ensayo 2 debe registrar el SSD aplicado (450 ms), no el adaptado');
  assert.equal(out2.nextSsdMs, 400, 'El próximo SSD programado baja a 400 ms');
  assert.equal(model.currentSsdMs, 400, 'SSD adaptativo disminuye a 400 tras comisión');

  // Historial de SSD aplicados [400, 450] y cálculo de meanSSD
  const hist = model.qa.getSsdHistory();
  assert.deepEqual(hist, [400, 450]);
  assert.equal(model.getMeanSSD(), 425);
});

test('ESTACIÓN 3: Obstáculos de fauna seleccionados deterministamente en Nivel 2 y 3', () => {
  // Configurar RNG para elegir Stop trial (0.1) y obstáculo índice 0 ('turtle')
  // rand < stopRatio (0.1 < 0.6) => isStopTrial = true
  // obstacleIndex = floor(0.1 * 3) = 0 ('turtle')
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

  // Completar 2 rondas
  model.qa.forceCompleteTrial(OUTCOMES.SUCCESSFUL_GO);
  model.qa.flushFeedback();
  model.qa.forceCompleteTrial(OUTCOMES.SUCCESSFUL_STOP, 300);
  model.qa.flushFeedback();

  assert.equal(levelCompleteCalled, true, 'onLevelComplete invocado al alcanzar meta en nivel 1');
  assert.equal(model.state, STATES.LEVEL_COMPLETE);

  // Nivel 3: Al completar roundsGoal debe culminar en VICTORY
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
  // ACTUALIZACIÓN METODOLÓGICA (Intervención 01):
  // Se avanza `prepareTimer` para entrar en `DRIVING_GO` antes de `pressGas()`, y se verifica
  // que `pause()` libera la marcha sin puntuar el ensayo como anticipación ni parada exitosa.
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
  assert.equal(model.state, STATES.PREPARING, 'Reanudar tras pausa en DRIVING_GO reinicia limpiamente la ronda');

  // Detener
  model.stop();
  assert.equal(model.isRunning, false);
  assert.equal(model.state, STATES.IDLE);

  // Destruir
  model.destroy();
  assert.equal(model.isDestroyed, true);
});

// ============================================================================
// SUITE 2: PRUEBAS NUEVAS DE CASOS DE BORDE, INTERACCIÓN TÁCTIL Y TELEMETRÍA
// ============================================================================

test('ESTACIÓN 3 [NUEVA 13]: Detener sin haber presionado ECO-GAS nunca produce SUCCESSFUL_STOP (ni con releaseGas ni con pressBrake)', () => {
  const clock = new DeterministicClock(1000);
  const rng = new DeterministicRNG([0.1]); // Ensayo STOP
  const scheduler = new DeterministicScheduler();

  const model = new RescueGameModel({}, { clock, rng, scheduler });
  model.setLevel(1);
  model.start();

  clock.advance(400);
  scheduler.triggerTimer(model.prepareTimer);
  assert.equal(model.state, STATES.DRIVING_GO);
  assert.equal(model.qa.hasValidGoHold(), false);

  // Aparece STOP_SIGNAL en Nivel 1 aunque nunca presionó gas
  clock.advance(500);
  scheduler.triggerTimer(model.stopSignalTimer);
  assert.equal(model.state, STATES.STOP_SIGNAL);

  // Intentar frenar con releaseGas() o pressBrake() a los 250 ms sin haber mantenido gas en GO
  clock.advance(250);
  assert.equal(model.releaseGas(), false, 'releaseGas() sin presión previa en GO debe retornar false');
  assert.equal(model.pressBrake(), false, 'pressBrake() legado no debe resolver ensayo puntuable');
  assert.equal(model.state, STATES.STOP_SIGNAL, 'El ensayo no se resuelve como éxito sin presión previa');
  assert.equal(model.successfulStops, 0);
  assert.equal(model.qa.getLegacyBrakeAttempts(), 1);
  assert.equal(model.qa.getUnheldStopAttempts(), 2);

  // Tampoco se permite iniciar pressGas() una vez que ya está en STOP_SIGNAL
  assert.equal(model.pressGas(), false, 'No se puede iniciar pressGas() durante STOP_SIGNAL');

  // Cuando expira stopWindowTimer, se clasifica como COMMISSION con motivo NO_VALID_GO_HOLD
  clock.advance(650);
  scheduler.triggerTimer(model.stopWindowTimer);
  const outcome = model.qa.getLastOutcome();
  assert.equal(outcome.outcome, OUTCOMES.COMMISSION);
  assert.equal(outcome.hadValidGoHold, false);
  assert.equal(outcome.discardReason, DISCARD_REASONS.NO_VALID_GO_HOLD);
  assert.equal(model.successfulStops, 0);
});

test('ESTACIÓN 3 [NUEVA 14]: Frontera exacta 149 ms vs 150 ms y frontera del deadline (stopWindowMs vs stopWindowMs + 1 aunque el callback no haya corrido)', () => {
  const clock = new DeterministicClock(1000);
  const rng = new DeterministicRNG([0.1]); // STOP trials
  const scheduler = new DeterministicScheduler();

  const model = new RescueGameModel({}, { clock, rng, scheduler });
  model.setLevel(1); // stopWindowMs = 900 ms
  model.start();

  // 1. Latencia = 149 ms -> ANTICIPATION (SUBPHYSIOLOGICAL_LATENCY)
  clock.advance(400);
  scheduler.triggerTimer(model.prepareTimer);
  model.pressGas();
  clock.advance(500);
  scheduler.triggerTimer(model.stopSignalTimer);
  clock.advance(149);
  model.releaseGas();

  let out = model.qa.getLastOutcome();
  assert.equal(out.outcome, OUTCOMES.ANTICIPATION, '149 ms debe clasificarse como ANTICIPATION');
  assert.equal(out.reactionTimeMs, 149);
  assert.equal(out.discardReason, DISCARD_REASONS.SUBPHYSIOLOGICAL_LATENCY);

  // 2. Latencia = 150 ms -> SUCCESSFUL_STOP
  model.qa.flushFeedback();
  model.startRound();
  clock.advance(400);
  scheduler.triggerTimer(model.prepareTimer);
  model.pressGas();
  clock.advance(500);
  scheduler.triggerTimer(model.stopSignalTimer);
  clock.advance(150);
  model.releaseGas();

  out = model.qa.getLastOutcome();
  assert.equal(out.outcome, OUTCOMES.SUCCESSFUL_STOP, '150 ms exactos debe ser SUCCESSFUL_STOP');
  assert.equal(out.reactionTimeMs, 150);
  assert.equal(out.discardReason, null);

  // 3. Latencia = 900 ms (exactamente en la frontera stopWindowMs) -> SUCCESSFUL_STOP
  model.qa.flushFeedback();
  model.startRound();
  clock.advance(400);
  scheduler.triggerTimer(model.prepareTimer);
  model.pressGas();
  clock.advance(500);
  scheduler.triggerTimer(model.stopSignalTimer);
  clock.advance(900);
  model.releaseGas();

  out = model.qa.getLastOutcome();
  assert.equal(out.outcome, OUTCOMES.SUCCESSFUL_STOP, '900 ms exactos (límite de ventana) debe ser SUCCESSFUL_STOP');
  assert.equal(out.reactionTimeMs, 900);

  // 4. Latencia = 901 ms (posterior al deadline de 900 ms, SIN que stopWindowTimer haya corrido aún) -> COMMISSION
  model.qa.flushFeedback();
  model.roundsGoal = 10;
  model.startRound();
  clock.advance(400);
  scheduler.triggerTimer(model.prepareTimer);
  model.pressGas();
  clock.advance(500);
  scheduler.triggerTimer(model.stopSignalTimer);

  // El reloj avanza 901 ms (> 900 ms), pero el callback del timer aún sigue pendiente en el scheduler
  assert.ok(scheduler.hasTimer(model.stopWindowTimer), 'El timer aún no se ha ejecutado');
  clock.advance(901);
  model.releaseGas();

  out = model.qa.getLastOutcome();
  assert.equal(out.outcome, OUTCOMES.COMMISSION, '901 ms tras STOP debe ser COMMISSION aunque el timer no haya corrido');
  assert.equal(out.reactionTimeMs, 901);
  assert.equal(out.discardReason, DISCARD_REASONS.LATE_RELEASE_PAST_DEADLINE);
  assert.equal(model.stopWindowTimer, null, 'El timer de ventana debe cancelarse al resolver el ensayo tardío');
});

test('ESTACIÓN 3 [NUEVA 15]: Clamping de SSD [150, 650], no adaptación en ensayos GO ni ANTICIPATION, y trazabilidad de marcas temporales', () => {
  const clock = new DeterministicClock(5000);
  const rng = new DeterministicRNG([0.1]);
  const scheduler = new DeterministicScheduler();

  const model = new RescueGameModel({}, { clock, rng, scheduler });
  model.setLevel(3); // dynamicSwitch: true
  model.roundsGoal = 20;
  model.start();

  // Forzar SSD cerca del límite superior (650 ms)
  model.qa.setCurrentSsdMs(MAX_SSD_MS);
  clock.advance(400);
  scheduler.triggerTimer(model.prepareTimer); // goOnsetTimestamp = 5400
  clock.advance(75);
  model.pressGas(); // gasPressTimestamp = 5475 (goReactionTimeMs = 75)
  clock.advance(MAX_SSD_MS);
  scheduler.triggerTimer(model.stopSignalTimer); // stopOnsetTimestamp = 6125
  clock.advance(220);
  model.releaseGas(); // gasReleaseTimestamp = 6345 (stopReleaseLatencyMs = 220, holdDurationMs = 870)

  let out = model.qa.getLastOutcome();
  assert.equal(out.outcome, OUTCOMES.SUCCESSFUL_STOP);
  assert.equal(out.ssdMs, 650, 'SSD aplicado fue 650');
  assert.equal(out.nextSsdMs, 650, 'Clamping superior en MAX_SSD_MS (650)');
  assert.equal(out.goOnsetTimestamp, 5400);
  assert.equal(out.gasPressTimestamp, 5475);
  assert.equal(out.stopOnsetTimestamp, 6125);
  assert.equal(out.gasReleaseTimestamp, 6345);
  assert.equal(out.goReactionTimeMs, 75);
  assert.equal(out.holdDurationMs, 870);
  assert.equal(out.stopReleaseLatencyMs, 220);

  // Una ANTICIPATION en un ensayo STOP de Nivel 3 NO debe modificar currentSsdMs ni contaminar ssdHistory
  model.qa.flushFeedback();
  model.qa.setCurrentSsdMs(350);
  model.startRound();
  clock.advance(400);
  scheduler.triggerTimer(model.prepareTimer);
  model.pressGas();
  clock.advance(100);
  model.releaseGas(); // Soltó en DRIVING_GO antes de STOP_SIGNAL

  out = model.qa.getLastOutcome();
  assert.equal(out.outcome, OUTCOMES.ANTICIPATION);
  assert.equal(model.currentSsdMs, 350, 'ANTICIPATION no debe alterar el staircase currentSsdMs');
  assert.deepEqual(model.qa.getSsdHistory(), [650], 'ANTICIPATION no debe agregarse al ssdHistory de inhibición evaluada');

  // Forzar SSD en el límite inferior (150 ms) y fallar por COMMISSION -> se mantiene en MIN_SSD_MS (150)
  model.qa.flushFeedback();
  model.qa.setCurrentSsdMs(MIN_SSD_MS);
  model.startRound();
  clock.advance(400);
  scheduler.triggerTimer(model.prepareTimer);
  model.pressGas();
  clock.advance(MIN_SSD_MS);
  scheduler.triggerTimer(model.stopSignalTimer);
  clock.advance(800);
  scheduler.triggerTimer(model.stopWindowTimer);

  out = model.qa.getLastOutcome();
  assert.equal(out.outcome, OUTCOMES.COMMISSION);
  assert.equal(out.ssdMs, 150);
  assert.equal(out.nextSsdMs, 150, 'Clamping inferior en MIN_SSD_MS (150)');
});

test('ESTACIÓN 3 [NUEVA 16]: Separación de historiales y media de SSD por sesión/nivel e indexación sin duplicados tras reinicios', () => {
  const clock = new DeterministicClock(1000);
  const rng = new DeterministicRNG([0.1]); // STOP trials
  const scheduler = new DeterministicScheduler();

  const model = new RescueGameModel({}, { clock, rng, scheduler });

  // Nivel 1 (SSD fijo = 500 ms)
  model.setLevel(1);
  model.start();
  clock.advance(400);
  scheduler.triggerTimer(model.prepareTimer);
  model.pressGas();
  clock.advance(500);
  scheduler.triggerTimer(model.stopSignalTimer);
  clock.advance(200);
  model.releaseGas();

  const lvl1Trial = model.qa.getLastOutcome();
  assert.equal(lvl1Trial.trialIndex, 1);
  assert.equal(lvl1Trial.levelTrialIndex, 1);
  assert.equal(model.getMeanSSD(), 500);
  assert.equal(model.getMeanSSD(1), 500);

  // Cambiar a Nivel 3 (SSD inicial = 400 ms): el historial activo de Nivel 3 debe estar limpio
  model.setLevel(3);
  model.start();
  assert.deepEqual(model.qa.getSsdHistory(), [], 'setLevel(3) + start() limpia ssdHistory del nivel activo');
  assert.equal(model.getMeanSSD(), 400, 'MeanSSD inicial en Nivel 3 es 400 ms sin contaminarse con los 500 ms del Nivel 1');
  assert.equal(model.getMeanSSD(1), 500, 'El bucket histórico del Nivel 1 conserva su media de 500 ms');

  // Ejecutar un ensayo en Nivel 3
  clock.advance(400);
  scheduler.triggerTimer(model.prepareTimer);
  model.pressGas();
  clock.advance(400);
  scheduler.triggerTimer(model.stopSignalTimer);
  clock.advance(210);
  model.releaseGas();

  const lvl3Trial = model.qa.getLastOutcome();
  assert.equal(lvl3Trial.trialIndex, 2, 'trialIndex de sesión es monotónico (2) y no duplica el 1 tras cambio de nivel');
  assert.equal(lvl3Trial.levelTrialIndex, 1, 'levelTrialIndex se reinicia a 1 dentro del Nivel 3');
  assert.equal(model.qa.getSessionTrialHistory().length, 2);
});

test('ESTACIÓN 3 [NUEVA 17]: Pausa/Reanudación en todas las fases (PREPARING, DRIVING_GO, STOP_SIGNAL, FEEDBACK) e interrupciones involuntarias', () => {
  const clock = new DeterministicClock(1000);
  const rng = new DeterministicRNG([0.1]); // STOP trials
  const scheduler = new DeterministicScheduler();

  const model = new RescueGameModel({}, { clock, rng, scheduler });
  model.setLevel(1);
  model.start();

  // 1. Pausa durante PREPARING: al reanudar debe reprogramar prepareTimer y avanzar a DRIVING_GO
  assert.equal(model.state, STATES.PREPARING);
  model.pause({ reason: 'TEST_PAUSE_PREPARING' });
  assert.equal(model.prepareTimer, null, 'Pausa en PREPARING cancela prepareTimer');
  model.resume();
  assert.equal(model.state, STATES.PREPARING);
  assert.ok(model.prepareTimer != null, 'Reanudar en PREPARING reprograma prepareTimer sin bloquear la partida');

  // 2. Pausa durante STOP_SIGNAL con gas presionado: nunca cuenta como éxito y al reanudar reinicia ronda
  clock.advance(400);
  scheduler.triggerTimer(model.prepareTimer);
  model.pressGas();
  clock.advance(500);
  scheduler.triggerTimer(model.stopSignalTimer);
  assert.equal(model.state, STATES.STOP_SIGNAL);

  model.pause({ reason: 'TEST_PAUSE_STOP_SIGNAL' });
  assert.equal(model.successfulStops, 0, 'Pausar durante STOP_SIGNAL jamás cuenta como SUCCESSFUL_STOP');
  assert.equal(model.totalAttempts, 0);
  model.resume();
  assert.equal(model.state, STATES.PREPARING, 'Reanudar tras pausa en STOP_SIGNAL reinicia limpiamente la ronda');

  // 3. Interrupción involuntaria (interruptHold por pointercancel) durante STOP_SIGNAL: nunca cuenta como éxito
  clock.advance(400);
  scheduler.triggerTimer(model.prepareTimer);
  model.pressGas();
  clock.advance(500);
  scheduler.triggerTimer(model.stopSignalTimer);
  assert.equal(model.state, STATES.STOP_SIGNAL);

  assert.equal(model.interruptHold('POINTER_CANCEL'), true);
  assert.equal(model.successfulStops, 0, 'pointercancel jamás cuenta como SUCCESSFUL_STOP');
  assert.equal(model.totalAttempts, 0);
  assert.equal(model.state, STATES.PREPARING, 'Tras interrupción con juego activo se reinicia la ronda');
  assert.ok(model.qa.getInterruptedTrials().length >= 3, 'Se registran diagnósticos de ensayos interrumpidos');

  // 4. Pausa durante FEEDBACK: al reanudar reprograma feedbackTimer y avanza al siguiente tramo
  clock.advance(400);
  scheduler.triggerTimer(model.prepareTimer);
  model.pressGas();
  clock.advance(500);
  scheduler.triggerTimer(model.stopSignalTimer);
  clock.advance(250);
  model.releaseGas();
  assert.equal(model.state, STATES.FEEDBACK);
  assert.equal(model.successfulStops, 1);

  model.pause({ reason: 'TEST_PAUSE_FEEDBACK' });
  assert.equal(model.feedbackTimer, null, 'Pausa en FEEDBACK cancela feedbackTimer');
  model.resume();
  assert.ok(model.feedbackTimer != null, 'Reanudar en FEEDBACK reprograma feedbackTimer');
  scheduler.triggerTimer(model.feedbackTimer);
  assert.equal(model.state, STATES.PREPARING, 'Al dispararse feedbackTimer tras reanudar avanza a la siguiente ronda');
});

test('ESTACIÓN 3 [NUEVA 18]: Coordinador DOM + Canvas + Telemetría (setPointerCapture, liberación fuera de área, multitouch, pointercancel, no doble registro y destroy)', async () => {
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
    sessionId: 'SES_TEST_INT_01',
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
    const btnBrake = dom.elements.get('btnRescueBrake');

    assert.ok(game, 'Juego instanciado');
    assert.ok(canvasEngine, 'CanvasEngine instanciado');

    // Avanzar a DRIVING_GO
    clock.advance(400);
    scheduler.triggerTimer(game.prepareTimer);
    assert.equal(game.state, STATES.DRIVING_GO);

    // 1. pointerdown con pointerId=11 captura el puntero e inicia conducción
    btnGas.dispatchEvent('pointerdown', { pointerId: 11, pointerType: 'touch', clientX: 150, clientY: 460 });
    assert.equal(btnGas.hasPointerCapture(11), true, 'setPointerCapture activado para pointerId=11');
    assert.equal(game.qa.isGasPressed(), true);
    assert.equal(canvasEngine.isDriving, true);

    // 2. Segundo dedo (pointerId=22) y repetición de pointerdown son ignorados
    const firstPressTs = game.qa.getLastOutcome();
    btnGas.dispatchEvent('pointerdown', { pointerId: 22, pointerType: 'touch', clientX: 160, clientY: 460 });
    assert.equal(btnGas.hasPointerCapture(22), false, 'Segundo dedo no debe robar captura');
    btnGas.dispatchEvent('pointerup', { pointerId: 22, pointerType: 'touch', clientX: 160, clientY: 460 });
    assert.equal(game.qa.isGasPressed(), true, 'Levantar el segundo dedo no debe soltar el acelerador del primer dedo');

    // 3. Aparece STOP_SIGNAL con obstáculo
    clock.advance(450);
    scheduler.triggerTimer(game.stopSignalTimer);
    assert.equal(game.state, STATES.STOP_SIGNAL);
    assert.equal(canvasEngine.signalType, 'STOP');
    assert.ok(canvasEngine.obstacle != null, 'Obstáculo presente en Canvas durante STOP_SIGNAL');

    // 4. Tocar el botón legado STOP-FRENO (#btnRescueBrake) NO resuelve el ensayo
    clock.advance(200);
    btnBrake.dispatchEvent('pointerdown', { pointerId: 33, pointerType: 'touch' });
    assert.equal(game.state, STATES.STOP_SIGNAL, 'El botón legado STOP-FRENO no puntúa el ensayo de liberación');
    assert.equal(savedEvents.length, 0);

    // 5. Soltar el dedo capturado (pointerId=11) FUERA del área del botón (clientX: 10, clientY: 10)
    clock.advance(60); // Latencia total tras STOP = 260 ms
    btnGas.dispatchEvent('pointerup', { pointerId: 11, pointerType: 'touch', clientX: 10, clientY: 10 });
    assert.equal(btnGas.hasPointerCapture(11), false, 'Captura liberada tras pointerup');
    assert.equal(game.state, STATES.FEEDBACK);
    assert.equal(game.qa.getLastOutcome().outcome, OUTCOMES.SUCCESSFUL_STOP);
    assert.equal(game.qa.getLastOutcome().reactionTimeMs, 260);
    assert.equal(canvasEngine.isDriving, false, 'Ambulancia en Canvas desacelera inmediatamente tras resolver ensayo');
    assert.ok(canvasEngine.brakeSmokeTimer > 0, 'Efecto visual de frenado activado en Canvas');

    // Repetir pointerup del mismo puntero no genera un segundo evento ni doble resultado
    btnGas.dispatchEvent('pointerup', { pointerId: 11, pointerType: 'touch', clientX: 10, clientY: 10 });
    assert.equal(savedEvents.length, 1, 'Exactamente 1 evento de telemetría persistido para el gesto');
    assert.equal(savedEvents[0].ssdMs, 450);
    assert.equal(savedEvents[0].action, 'GAS_RELEASE');
    assert.equal(savedEvents[0].context.inputParadigm, 'TOUCH_HOLD_RELEASE');

    // 6. Al avanzar al siguiente tramo (PREPARING), se limpia el STOP/obstáculo visual previo
    scheduler.triggerTimer(game.feedbackTimer);
    assert.equal(game.state, STATES.PREPARING);
    assert.equal(canvasEngine.signalType, 'PREPARING');
    assert.equal(canvasEngine.obstacle, null, 'Obstáculo visual retirado en PREPARING');
    assert.equal(canvasEngine.obstacleZ, -1);
    assert.equal(dom.elements.get('rescueObstacleSprite').classList.contains('visible'), false);

    // 7. Verificar que pointercancel durante STOP_SIGNAL reinicia la ronda sin éxito ni evento telemétrico
    clock.advance(400);
    scheduler.triggerTimer(game.prepareTimer);
    btnGas.dispatchEvent('pointerdown', { pointerId: 44, pointerType: 'touch' });
    clock.advance(450);
    scheduler.triggerTimer(game.stopSignalTimer);
    assert.equal(game.state, STATES.STOP_SIGNAL);

    clock.advance(250);
    btnGas.dispatchEvent('pointercancel', { pointerId: 44, pointerType: 'touch' });
    assert.equal(game.state, STATES.PREPARING, 'pointercancel invalida y reinicia la ronda');
    assert.equal(game.successfulStops, 1, 'pointercancel no incrementa successfulStops');
    assert.equal(savedEvents.length, 1, 'pointercancel no persiste un evento de ensayo puntuado');

    // 8. Verificar cierre limpio de listeners y RAF en destroyRescueGameSession()
    assert.ok(btnGas.listenerCount() > 0);
    assert.ok(globalThis.window.windowListenerCount() > 0);
    destroyRescueGameSession();
    assert.equal(btnGas.listenerCount(), 0, 'Todos los listeners de btnGas eliminados tras destroy');
    assert.equal(btnBrake.listenerCount(), 0, 'Todos los listeners de btnBrake eliminados tras destroy');
    assert.equal(globalThis.window.windowListenerCount(), 0, 'Todos los listeners de window eliminados tras destroy');
    assert.equal(dom.mockDocument.listenerCount(), 0, 'Todos los listeners de document eliminados tras destroy');
    assert.equal(scheduler.frameCount(), 0, 'Ningún RAF pendiente tras destroy');
    assert.equal(scheduler.count(), 0, 'Ningún timer pendiente tras destroy');
  } finally {
    destroyRescueGameSession();
    globalThis.window.StorageRepository.saveEvent = origSaveEvent;
    dom.restore();
  }
});

test('ESTACIÓN 3 [NUEVA 19]: Interrupciones de sistema (lostpointercapture, blur, visibilitychange, rotación portrait) y equivalencia de teclado', () => {
  const dom = createMockRescueDOM();
  const clock = new DeterministicClock(20000);
  const rng = new DeterministicRNG([0.1]); // STOP trials
  const scheduler = new DeterministicScheduler();

  globalThis.window.sessionState = {
    sessionId: 'SES_TEST_INT_02',
    currentStudent: { id: 'NINO_02', name: 'Explorador Teclado', avatar: '🦜' },
    recordRescueLevelProgress: () => {},
    recordGame3Completion: () => {}
  };

  try {
    initRescueGameControls();
    startRescueGameSession(1, { clock, rng, scheduler });

    const game = getRescueGame();
    const btnGas = dom.elements.get('btnRescueGas');

    // 1. lostpointercapture anormal durante STOP_SIGNAL no otorga éxito y reinicia ronda
    clock.advance(400);
    scheduler.triggerTimer(game.prepareTimer);
    btnGas.dispatchEvent('pointerdown', { pointerId: 77, pointerType: 'touch' });
    clock.advance(500);
    scheduler.triggerTimer(game.stopSignalTimer);
    assert.equal(game.state, STATES.STOP_SIGNAL);

    clock.advance(220);
    btnGas.dispatchEvent('lostpointercapture', { pointerId: 77, pointerType: 'touch' });
    assert.equal(game.successfulStops, 0, 'lostpointercapture sin pointerup no cuenta como éxito');
    assert.equal(game.state, STATES.PREPARING, 'lostpointercapture reinicia ronda');

    // 2. Pérdida de foco (window blur) durante STOP_SIGNAL pausa la partida e invalida el ensayo
    clock.advance(400);
    scheduler.triggerTimer(game.prepareTimer);
    btnGas.dispatchEvent('pointerdown', { pointerId: 88, pointerType: 'touch' });
    clock.advance(500);
    scheduler.triggerTimer(game.stopSignalTimer);
    assert.equal(game.state, STATES.STOP_SIGNAL);

    globalThis.window.dispatchWindowEvent('blur');
    assert.equal(game.isPaused, true, 'window blur pausa el juego');
    assert.equal(game.successfulStops, 0, 'window blur nunca otorga éxito Stop');
    assert.equal(dom.elements.get('modalRescuePause').classList.contains('show'), true);

    resumeRescueGame();
    assert.equal(game.isPaused, false);
    assert.equal(game.state, STATES.PREPARING);

    // 3. Cambio de orientación a vertical (portrait: innerHeight > innerWidth) pausa e invalida ensayo
    clock.advance(400);
    scheduler.triggerTimer(game.prepareTimer);
    btnGas.dispatchEvent('pointerdown', { pointerId: 99, pointerType: 'touch' });
    globalThis.window.innerWidth = 540;
    globalThis.window.innerHeight = 960;
    globalThis.window.dispatchWindowEvent('orientationchange');
    assert.equal(game.isPaused, true, 'Rotación a portrait pausa el juego');
    assert.equal(game.successfulStops, 0);

    // Restaurar landscape y reanudar
    globalThis.window.innerWidth = 960;
    globalThis.window.innerHeight = 540;
    resumeRescueGame();

    // 4. Equivalencia por teclado: Space keydown (ignora repeat) -> STOP_SIGNAL -> Space keyup
    clock.advance(400);
    scheduler.triggerTimer(game.prepareTimer);
    assert.equal(game.state, STATES.DRIVING_GO);

    globalThis.window.dispatchWindowEvent('keydown', { code: 'Space', repeat: false });
    assert.equal(game.qa.isGasPressed(), true, 'Space keydown inicia presión Go');
    const pressTs = game.gasPressTimestamp;

    // Repetición automática del teclado no altera gasPressTimestamp
    clock.advance(50);
    globalThis.window.dispatchWindowEvent('keydown', { code: 'Space', repeat: true });
    assert.equal(game.gasPressTimestamp, pressTs);

    clock.advance(450);
    scheduler.triggerTimer(game.stopSignalTimer);
    assert.equal(game.state, STATES.STOP_SIGNAL);

    clock.advance(240);
    globalThis.window.dispatchWindowEvent('keyup', { code: 'Space' });
    assert.equal(game.state, STATES.FEEDBACK);
    assert.equal(game.qa.getLastOutcome().outcome, OUTCOMES.SUCCESSFUL_STOP);
    assert.equal(game.qa.getLastOutcome().reactionTimeMs, 240);
  } finally {
    destroyRescueGameSession();
    dom.restore();
  }
});

test('ESTACIÓN 3 [NUEVA 20]: Continuidad de progresión Nivel 1 -> Nivel 2 -> Nivel 3 -> Victoria y desaceleración física en Canvas', () => {
  const dom = createMockRescueDOM();
  const clock = new DeterministicClock(30000);
  const rng = new DeterministicRNG([0.1, 0.0]); // STOP trials
  const scheduler = new DeterministicScheduler();

  let station3CompletedPayload = null;
  globalThis.window.sessionState = {
    sessionId: 'SES_TEST_INT_03',
    currentStudent: { id: 'NINO_03', name: 'Vigía Tortuga', avatar: '🐢' },
    recordRescueLevelProgress: () => {},
    recordGame3Completion: (payload) => { station3CompletedPayload = payload; }
  };

  try {
    initRescueGameControls();
    startRescueGameSession(1, { clock, rng, scheduler });

    const btnGas = dom.elements.get('btnRescueGas');
    const btnNextLevel = dom.elements.get('btnNextRescueLevel');

    // Helper para completar una ronda exitosa con gesto de 1 dedo y verificar desaceleración en Canvas
    const completeOneStopRound = (expectedSsd) => {
      const game = getRescueGame();
      const canvasEngine = getRescueCanvasEngine();
      clock.advance(400);
      scheduler.triggerTimer(game.prepareTimer);
      btnGas.dispatchEvent('pointerdown', { pointerId: 1, pointerType: 'touch' });

      // Simular cuadros de animación acelerando la ambulancia
      canvasEngine.update(0.05);
      canvasEngine.update(0.05);
      const speedWhileDriving = canvasEngine.speed;
      assert.ok(speedWhileDriving > 0, 'La ambulancia gana velocidad mientras se mantiene ECO-GAS');

      clock.advance(expectedSsd);
      scheduler.triggerTimer(game.stopSignalTimer);
      clock.advance(220);
      btnGas.dispatchEvent('pointerup', { pointerId: 1, pointerType: 'touch' });

      assert.equal(canvasEngine.isDriving, false);
      canvasEngine.update(0.05);
      assert.ok(canvasEngine.speed < speedWhileDriving, 'La ambulancia desacelera físicamente tras resolver el ensayo');

      scheduler.triggerTimer(game.feedbackTimer);
    };

    // Nivel 1: acortar meta a 1 ronda y superarlo
    getRescueGame().qa.setRoundsGoal(1);
    completeOneStopRound(500);
    assert.equal(getRescueGame().state, STATES.LEVEL_COMPLETE);
    assert.equal(dom.elements.get('modalRescueLevelComplete').classList.contains('show'), true);

    // Avanzar a Nivel 2 mediante botón del modal
    btnNextLevel.dispatchEvent('click');
    assert.equal(getRescueGame().currentLevel, 2);
    assert.equal(getRescueGame().state, STATES.PREPARING);

    getRescueGame().qa.setRoundsGoal(1);
    completeOneStopRound(450);
    assert.equal(getRescueGame().state, STATES.LEVEL_COMPLETE);

    // Avanzar a Nivel 3 mediante botón del modal
    btnNextLevel.dispatchEvent('click');
    assert.equal(getRescueGame().currentLevel, 3);
    assert.equal(getRescueGame().state, STATES.PREPARING);

    getRescueGame().qa.setRoundsGoal(1);
    completeOneStopRound(400);
    assert.equal(getRescueGame().state, STATES.VICTORY);
    assert.equal(dom.elements.get('modalRescueVictory').classList.contains('show'), true);
    assert.ok(station3CompletedPayload != null, 'recordGame3Completion invocado al ganar Nivel 3');
    assert.equal(station3CompletedPayload.meanSSD, 400);
  } finally {
    destroyRescueGameSession();
    dom.restore();
  }
});

test('ESTACIÓN 3 [NUEVA 21]: Verificación estática y de módulos del visor aislado offline (index.html)', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const { fileURLToPath } = await import('node:url');

  const currentDir = path.dirname(fileURLToPath(import.meta.url));
  const rootDir = path.resolve(currentDir, '..');
  const indexHtmlPath = path.join(rootDir, 'estaciones', 'estacion_3_rescate', 'index.html');
  const baseDir = path.dirname(indexHtmlPath);
  const html = fs.readFileSync(indexHtmlPath, 'utf8');

  // 1. Sin dependencia obligatoria de Google Fonts ni rutas externas inexistentes
  assert.equal(html.includes('fonts.googleapis.com'), false, 'index.html no debe depender de Google Fonts externas');
  assert.equal(html.includes('fonts.gstatic.com'), false, 'index.html no debe depender de gstatic externo');
  assert.equal(html.includes('initAudioEngine'), false, 'index.html no debe importar initAudioEngine inexistente');

  // 2. Todos los imports ES module de index.html existen físicamente dentro del paquete
  const importRegex = /(?:import|from)\s+['"](\.[^'"]+\.js)['"]/g;
  const importedPaths = [];
  let match;
  while ((match = importRegex.exec(html)) !== null) {
    importedPaths.push(match[1]);
  }
  assert.ok(importedPaths.length >= 5, 'index.html debe importar los módulos del paquete');
  for (const relImport of importedPaths) {
    const resolved = path.resolve(baseDir, relImport);
    assert.equal(fs.existsSync(resolved), true, `El módulo importado ${relImport} debe existir en el paquete`);
  }

  // 3. Presencia de todos los identificadores DOM requeridos por RescueGameCoordinator para avanzar entre niveles
  const requiredDomIds = [
    'screen-game-rescue',
    'rescue-game-canvas',
    'hudRescueInstruction',
    'btnRescueGas',
    'btnRescueBrake',
    'btnPauseRescueGame',
    'modalRescueLevelComplete',
    'rescueLevelCompleteTitle',
    'rescueLevelCompleteSubtitle',
    'rescueLevelCompleteScore',
    'btnNextRescueLevel',
    'btnRescueLevelExitToMap',
    'modalRescueVictory',
    'rescueVictoryScore',
    'rescueVictoryStops',
    'btnRescueVictoryNext',
    'modalRescuePause',
    'btnResumeRescuePause',
    'btnRestartRescuePause',
    'btnExitRescuePauseToMap'
  ];

  for (const id of requiredDomIds) {
    assert.equal(
      html.includes(`id="${id}"`),
      true,
      `index.html debe incluir el elemento con id="${id}" para progresión y control completos`
    );
  }
});
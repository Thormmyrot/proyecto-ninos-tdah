/**
 * Neuroaventura: Suite de Pruebas Deterministas - Estación 3 (Ruta de Rescate)
 * Modelo neurocognitivo puro desacoplado del DOM para entrenamiento de
 * Control Inhibitorio Motor y Paradigma Stop-Signal Task infantil (SST / Go / No-Go).
 *
 * Cubre de forma 100% determinista:
 * 1. Inyección de dependencias (Clock, RNG, Scheduler) y contrato GameModule.
 * 2. Las 3 configuraciones de nivel (Nivel 1 Go/No-Go semáforo, Nivel 2 Obstáculos, Nivel 3 SST dinámico).
 * 3. Ciclo de estados (IDLE, PREPARING, DRIVING_GO, STOP_SIGNAL, FEEDBACK, LEVEL_COMPLETE, VICTORY).
 * 4. Control del acelerador (pressGas, releaseGas) y notificaciones de conducción.
 * 5. Clasificación clínica de respuestas:
 *    - SUCCESSFUL_GO (aceleración sostenida en vía libre)
 *    - GO_OMISSION (omisión de aceleración en verde)
 *    - SUCCESSFUL_STOP (inhibición motora / frenado oportuno tras Stop-Signal)
 *    - COMMISSION (error de comisión / fallo inhibitorio por ventana expirada)
 *    - ANTICIPATION (frenado prematuro en verde o con TR < 150 ms subfisiológico)
 * 6. Ajuste dinámico de SSD (Staircase tracking adaptativo en Nivel 3) e historial meanSSD.
 * 7. Selección determinista de obstáculos de fauna según RNG en niveles 2 y 3.
 * 8. Puntuación lúdica (+15 stop, +10 go, eco-energía) y progresión de niveles.
 * 9. Ciclo de vida completo: pause, resume, stop y destroy.
 */

import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.window = globalThis.window || globalThis;

await import('../app_estudiante/js/game_module.js');
const {
  RescueGameModel,
  RESCUE_LEVELS,
  OBSTACLES,
  OBSTACLE_KEYS,
  STATES,
  OUTCOMES,
  ANTICIPATION_THRESHOLD_MS,
  MIN_SSD_MS,
  MAX_SSD_MS,
  SSD_STEP_MS
} = await import('../app_estudiante/js/rescue_game_model.js');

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
 * Scheduler determinista síncrono que registra timers y permite su ejecución manual.
 */
class DeterministicScheduler {
  constructor() {
    this.timerIdCounter = 0;
    this.timers = new Map();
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
    return ++this.timerIdCounter;
  }

  cancelFrame(id) {}

  triggerTimer(id) {
    const entry = this.timers.get(id);
    if (!entry) return false;
    this.timers.delete(id);
    entry.callback();
    return true;
  }

  flushAll() {
    const entries = Array.from(this.timers.entries());
    this.timers.clear();
    for (const [id, entry] of entries) {
      entry.callback();
    }
  }

  hasTimer(id) {
    return this.timers.has(id);
  }

  count() {
    return this.timers.size;
  }
}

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
  let drivingEvents = [];
  const scheduler = new DeterministicScheduler();
  const model = new RescueGameModel({
    onDrivingStateChange: (e) => drivingEvents.push(e)
  }, { scheduler });

  model.start(); // Estado PREPARING
  assert.equal(model.qa.isGasPressed(), false);

  model.pressGas();
  assert.equal(model.qa.isGasPressed(), true);
  assert.equal(drivingEvents.length, 1);
  assert.equal(drivingEvents[0].isDriving, true);
  assert.equal(drivingEvents[0].speed, 45);

  model.releaseGas();
  assert.equal(model.qa.isGasPressed(), false);
  assert.equal(drivingEvents.length, 2);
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

  // CASO 1: Acelera con éxito durante la luz verde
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
  scheduler.triggerTimer(model.prepareTimer);
  assert.equal(model.state, STATES.DRIVING_GO);

  // Avanzar reloj hasta el SSD (500 ms) y disparar Stop-Signal
  clock.advance(500);
  scheduler.triggerTimer(model.stopSignalTimer);

  assert.equal(model.state, STATES.STOP_SIGNAL);
  assert.equal(signalEvent.signalType, 'STOP');
  assert.ok(model.stopWindowTimer != null, 'Ventana de frenado iniciada');

  // Conductor pisa el freno 250 ms después (TR válido >= 150 ms)
  clock.advance(250);
  model.pressBrake();

  assert.equal(model.state, STATES.FEEDBACK);
  const outcome = model.qa.getLastOutcome();
  assert.equal(outcome.outcome, OUTCOMES.SUCCESSFUL_STOP);
  assert.equal(outcome.isSuccess, true);
  assert.equal(outcome.points, 15, 'Parada exitosa otorga 15 puntos');
  assert.equal(outcome.reactionTimeMs, 250);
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

  scheduler.triggerTimer(model.prepareTimer);
  scheduler.triggerTimer(model.stopSignalTimer);
  assert.equal(model.state, STATES.STOP_SIGNAL);

  // El usuario NO frena y expira la ventana stopWindowMs (900 ms)
  clock.advance(900);
  scheduler.triggerTimer(model.stopWindowTimer);

  assert.equal(model.state, STATES.FEEDBACK);
  const outcome = model.qa.getLastOutcome();
  assert.equal(outcome.outcome, OUTCOMES.COMMISSION);
  assert.equal(outcome.isSuccess, false);
  assert.equal(outcome.points, 0);
  assert.equal(model.commissions, 1);
  assert.equal(model.energy, 96, 'Eco-energía penalizada levemente (-4)');
});

test('ESTACIÓN 3: Error de ANTICIPATION (Frenado prematuro en verde o latencia subfisiológica)', () => {
  const clock = new DeterministicClock(1000);
  const rng = new DeterministicRNG([0.1]); // Stop trial
  const scheduler = new DeterministicScheduler();

  const model = new RescueGameModel({}, { clock, rng, scheduler });
  model.setLevel(1);
  model.start();

  // CASO 1: Frena en DRIVING_GO (mientras está la luz verde)
  scheduler.triggerTimer(model.prepareTimer);
  assert.equal(model.state, STATES.DRIVING_GO);

  clock.advance(100);
  model.pressBrake();

  assert.equal(model.state, STATES.FEEDBACK);
  let outcome = model.qa.getLastOutcome();
  assert.equal(outcome.outcome, OUTCOMES.ANTICIPATION);
  assert.equal(outcome.isSuccess, false);
  assert.equal(model.anticipations, 1);

  // CASO 2: Frena en STOP_SIGNAL con latencia subfisiológica (< 150 ms)
  model.qa.flushFeedback();
  rng.setValues([0.1]);
  model.startRound();
  scheduler.triggerTimer(model.prepareTimer);
  scheduler.triggerTimer(model.stopSignalTimer);
  assert.equal(model.state, STATES.STOP_SIGNAL);

  // Pisa el freno a los 50 ms (< ANTICIPATION_THRESHOLD_MS = 150)
  clock.advance(50);
  model.pressBrake();

  outcome = model.qa.getLastOutcome();
  assert.equal(outcome.outcome, OUTCOMES.ANTICIPATION);
  assert.equal(model.anticipations, 2);
});

test('ESTACIÓN 3: Stop-Signal Dinámico y Ajuste de SSD (Staircase Tracking en Nivel 3)', () => {
  const clock = new DeterministicClock(1000);
  const scheduler = new DeterministicScheduler();
  const rng = new DeterministicRNG([0.1]); // Stop trials

  const model = new RescueGameModel({}, { clock, rng, scheduler });
  model.setLevel(3); // dynamicSwitch: true, initialSsdMs: 400

  assert.equal(model.currentSsdMs, 400);

  // 1. Parada exitosa: debe aumentar SSD (+50 ms) para mayor dificultad
  model.start();
  scheduler.triggerTimer(model.prepareTimer);
  model.pressGas();
  scheduler.triggerTimer(model.stopSignalTimer);
  clock.advance(250);
  model.pressBrake();

  assert.equal(model.qa.getLastOutcome().outcome, OUTCOMES.SUCCESSFUL_STOP);
  assert.equal(model.currentSsdMs, 450, 'SSD adaptativo aumenta a 450 tras éxito');

  // 2. Comisión: debe disminuir SSD (-50 ms) para facilitar la tarea
  model.qa.flushFeedback();
  rng.setValues([0.1]);
  model.startRound();
  scheduler.triggerTimer(model.prepareTimer);
  model.pressGas();
  scheduler.triggerTimer(model.stopSignalTimer);
  clock.advance(800);
  scheduler.triggerTimer(model.stopWindowTimer);

  assert.equal(model.qa.getLastOutcome().outcome, OUTCOMES.COMMISSION);
  assert.equal(model.currentSsdMs, 400, 'SSD adaptativo disminuye a 400 tras comisión');

  // Historial de SSD y cálculo de meanSSD
  const hist = model.qa.getSsdHistory();
  assert.equal(hist.length, 2);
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
  const scheduler = new DeterministicScheduler();
  const model = new RescueGameModel({}, { scheduler });

  model.start();
  assert.equal(model.isRunning, true);
  assert.equal(model.isPaused, false);

  model.pressGas();
  assert.equal(model.qa.isGasPressed(), true);

  // Pausar
  model.pause();
  assert.equal(model.isPaused, true);
  assert.equal(model.qa.isGasPressed(), false, 'Pausa libera acelerador');

  // Reanudar
  model.resume();
  assert.equal(model.isPaused, false);

  // Detener
  model.stop();
  assert.equal(model.isRunning, false);
  assert.equal(model.state, STATES.IDLE);

  // Destruir
  model.destroy();
  assert.equal(model.isDestroyed, true);
});

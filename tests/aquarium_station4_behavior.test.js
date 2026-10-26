/**
 * Neuroaventura — Estación 4: Parque Acuario Marino
 * Suite de Pruebas de Comportamiento Supervisado (pruebas/aquarium_station4_behavior.test.js)
 *
 * Verifica de forma 100% determinista las 34 pruebas obligatorias especificadas en la sección 19:
 * - Acción (1 a 8)
 * - Penalización (1 a 4)
 * - Misión (1 a 4)
 * - Updating (1 a 4)
 * - Modos (1 a 3)
 * - Restablecimiento de progreso (1 a 7)
 * - Lifecycle (1 a 4)
 */

import test from 'node:test';
import assert from 'node:assert/strict';

import '../app_estudiante/js/storage_repository.js';
import '../app_estudiante/js/session_state.js';
import '../app_estudiante/js/telemetry_engine.js';

import {
  AquariumGameModel,
  STATES,
  OUTCOMES,
  INTERACTION_MODES,
  TRAINING_EVALUATION_MODES,
  ACTION_CLASSIFICATIONS,
  ERROR_SUBTYPES,
  isActionValidForHabitat,
  normalizeStation4Config
} from '../app_estudiante/js/aquarium_game_model.js';

import {
  resetAquariumChildProgress,
  startAquariumMissionSession,
  getAquariumStation4ProgressState,
  updateAquariumStation4Config
} from '../app_estudiante/js/aquarium_game_coordinator.js';

class BehaviorClock {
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

class BehaviorRNG {
  constructor(values = [0.1]) {
    this.values = Array.isArray(values) ? [...values] : [values];
    this.index = 0;
  }
  random() {
    if (this.values.length === 0) return 0.5;
    const val = this.values[this.index % this.values.length];
    this.index++;
    return val;
  }
}

class BehaviorScheduler {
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
    this.timers.set(id, { callback, ms });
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
  flushAll() {
    const entries = Array.from(this.timers.entries());
    this.timers.clear();
    for (const [, entry] of entries) {
      entry.callback();
    }
  }
  count() {
    return this.timers.size;
  }
}

function createPopulatedSessionState() {
  const SessionStateClass = globalThis.SessionState;
  const sessionState = new SessionStateClass();
  sessionState.currentStudent = { id: 'NINO_TEST', name: 'Valeria', avatar: '🐬' };
  sessionState.totalStars = 11;
  sessionState.circuit = {
    unlocked: [1, 2, 3, 4],
    completed: true
  };
  sessionState.metrics = {
    game1_cpt: { completed: true, totalScore: 120, starsWon: 3, hits: 15, commissions: 1 },
    game2_animals: { completed: true, totalScore: 95, starsWon: 3, correct: 12 },
    game3_rescue: { completed: true, totalScore: 110, starsWon: 2, rescues: 8 },
    game4_aquarium: {
      completed: true,
      totalScore: 185,
      starsWon: 3,
      welfare: 92,
      updatingErrors: 2,
      repetitions: 1,
      phases: { 1: { completed: true, score: 50 }, 2: { completed: true, score: 65 } }
    }
  };
  return sessionState;
}

// ============================================================================
// BLOQUE 1: ACCIÓN (1 A 8)
// ============================================================================

test('Acción 1: Acción correcta suma puntos y completa el micropaso', () => {
  const clock = new BehaviorClock(1000);
  const scheduler = new BehaviorScheduler();
  const model = new AquariumGameModel({}, { clock, scheduler });

  model.startMission('mission_lvl1_clownfish_reef');
  scheduler.flushAll();
  scheduler.flushAll();

  assert.equal(model.state, STATES.EXECUTING_ORDERS);
  model.selectTool('scan');
  clock.advance(350);
  const res = model.applyToolToSpecies('clownfish');

  assert.equal(res.outcome, OUTCOMES.CORRECT);
  assert.equal(res.actionClassification, ACTION_CLASSIFICATIONS.CORRECT);
  assert.equal(res.errorSubtype, null);
  assert.equal(res.points, 15);
  assert.equal(model.score, 15);
  assert.equal(model.getMissionState().completedCount, 1);
  model.destroy();
});

test('Acción 2: Herramienta incorrecta sobre hábitat correcto produce INCORRECT (WRONG_TOOL)', () => {
  const clock = new BehaviorClock(1000);
  const scheduler = new BehaviorScheduler();
  const model = new AquariumGameModel({}, { clock, scheduler });

  model.start();
  scheduler.flushAll();
  scheduler.flushAll();
  model.qa.setCustomOrders([
    { step: 1, tool: 'feed', species: 'clownfish', text: 'Alimentar Arrecife Payaso' }
  ]);

  model.selectTool('brush');
  const res = model.applyToolToSpecies('clownfish');

  assert.equal(res.outcome, OUTCOMES.INCORRECT);
  assert.equal(res.actionClassification, ACTION_CLASSIFICATIONS.INCORRECT);
  assert.equal(res.errorSubtype, ERROR_SUBTYPES.WRONG_TOOL);
  assert.equal(model.currentStepIndex, 0, 'Mantiene el mismo micropaso para reintento formativo');
  model.destroy();
});

test('Acción 3: Herramienta correcta sobre hábitat incorrecto produce INCORRECT (WRONG_HABITAT)', () => {
  const clock = new BehaviorClock(1000);
  const scheduler = new BehaviorScheduler();
  const model = new AquariumGameModel({}, { clock, scheduler });

  model.start();
  scheduler.flushAll();
  scheduler.flushAll();
  model.qa.setCustomOrders([
    { step: 1, tool: 'feed', species: 'clownfish', text: 'Alimentar Arrecife Payaso' }
  ]);

  model.selectTool('feed');
  const res = model.applyToolToSpecies('turtle');

  assert.equal(res.outcome, OUTCOMES.INCORRECT);
  assert.equal(res.actionClassification, ACTION_CLASSIFICATIONS.INCORRECT);
  assert.equal(res.errorSubtype, ERROR_SUBTYPES.WRONG_HABITAT);
  assert.equal(model.currentStepIndex, 0);
  model.destroy();
});

test('Acción 4: Tocar suelo o decoración produce IRRELEVANT sin penalización ni ensayo cognitivo', () => {
  const clock = new BehaviorClock(1000);
  const scheduler = new BehaviorScheduler();
  const model = new AquariumGameModel({}, { clock, scheduler });

  model.start();
  scheduler.flushAll();
  scheduler.flushAll();
  model.score = 30;

  const irr = model.recordIrrelevantInteraction(ERROR_SUBTYPES.GROUND_OR_DECORATION, { x: 100, y: 400 });

  assert.equal(irr.outcome, OUTCOMES.IRRELEVANT);
  assert.equal(irr.actionClassification, ACTION_CLASSIFICATIONS.IRRELEVANT);
  assert.equal(irr.errorSubtype, ERROR_SUBTYPES.GROUND_OR_DECORATION);
  assert.equal(irr.isCognitiveTrial, false);
  assert.equal(irr.penaltyPoints, 0);
  assert.equal(model.score, 30, 'No descuenta puntos');
  assert.equal(model.totalAttempts, 0, 'No genera ensayo cognitivo');
  assert.equal(model.qa.getTrialHistory().length, 0);
  assert.equal(model.qa.getIrrelevantInteractionsHistory().length, 1);
  model.destroy();
});

test('Acción 5: Tocar hábitat sin herramienta seleccionada orienta, no penaliza y no genera ensayo', () => {
  const clock = new BehaviorClock(1000);
  const scheduler = new BehaviorScheduler();
  let promptMeta = null;
  const model = new AquariumGameModel({
    onSelectedToolChange: (tool, meta) => { promptMeta = meta; }
  }, { clock, scheduler });

  model.start();
  scheduler.flushAll();
  scheduler.flushAll();
  model.score = 20;

  const res = model.applyToolToSpecies('clownfish');
  const lastClass = model.qa.getLastClassificationResult();

  assert.equal(res, null);
  assert.ok(promptMeta && promptMeta.promptSelect, 'Emite orientación para seleccionar herramienta');
  assert.equal(lastClass.actionClassification, ACTION_CLASSIFICATIONS.IRRELEVANT);
  assert.equal(lastClass.errorSubtype, ERROR_SUBTYPES.NO_TOOL_SELECTED);
  assert.equal(model.score, 20, 'No penaliza puntuación');
  assert.equal(model.totalAttempts, 0, 'No genera ensayo cognitivo');
  assert.equal(model.qa.getTrialHistory().length, 0);
  model.destroy();
});

test('Acción 6: Repetir una acción ya realizada produce REPETITION', () => {
  const clock = new BehaviorClock(1000);
  const scheduler = new BehaviorScheduler();
  const model = new AquariumGameModel({}, { clock, scheduler });

  model.start();
  scheduler.flushAll();
  scheduler.flushAll();
  model.qa.setCustomOrders([
    { step: 1, tool: 'feed', species: 'turtle', text: 'Alimentar Tortuga' },
    { step: 2, tool: 'brush', species: 'clownfish', text: 'Limpiar Pez Payaso' }
  ]);

  model.selectTool('feed');
  model.applyToolToSpecies('turtle');
  scheduler.flushAll();

  model.selectTool('feed');
  const rep = model.applyToolToSpecies('turtle');

  assert.equal(rep.outcome, OUTCOMES.REPETITION);
  assert.equal(rep.actionClassification, ACTION_CLASSIFICATIONS.REPETITION);
  assert.equal(rep.errorSubtype, ERROR_SUBTYPES.REPETITION);
  model.destroy();
});

test('Acción 7: Vencimiento de tiempo produce OMISSION', () => {
  const clock = new BehaviorClock(1000);
  const scheduler = new BehaviorScheduler();
  const model = new AquariumGameModel({}, { clock, scheduler });

  model.start();
  scheduler.flushAll();
  scheduler.flushAll();

  clock.advance(9000);
  scheduler.flushAll();

  const last = model.qa.getLastOutcome();
  assert.equal(last.outcome, OUTCOMES.OMISSION);
  assert.equal(last.actionClassification, ACTION_CLASSIFICATIONS.OMISSION);
  assert.equal(last.errorSubtype, ERROR_SUBTYPES.STEP_TIMEOUT);
  model.destroy();
});

test('Acción 8: Ninguna herramienta (incluido filter) puede saltarse el modelo durante una tarea cognitiva', () => {
  const clock = new BehaviorClock(1000);
  const scheduler = new BehaviorScheduler();
  const model = new AquariumGameModel({}, { clock, scheduler });

  model.startMission('mission_lvl1_clownfish_reef');
  scheduler.flushAll();
  scheduler.flushAll();

  assert.equal(model.qa.getInteractionMode(), INTERACTION_MODES.COGNITIVE_TASK);
  assert.equal(model.completeHabitatCare('clownfish', 'filter'), false);
  assert.equal(model.completeHabitatCare('clownfish', 'scan'), false);
  assert.equal(model.selectTool('filter'), false, 'filter no es una herramienta cognitiva válida');
  assert.equal(model.qa.getEnvironmentalCareHistory().length, 0);
  model.destroy();
});

// ============================================================================
// BLOQUE 2: PENALIZACIÓN (1 A 4)
// ============================================================================

test('Penalización 1: Error aplica descuento configurado en penalties', () => {
  const clock = new BehaviorClock(1000);
  const scheduler = new BehaviorScheduler();
  const model = new AquariumGameModel({}, {
    clock,
    scheduler,
    config: {
      penalties: { incorrect: 6, repetition: 4, updatingError: 7, omission: 3 }
    }
  });

  model.start();
  scheduler.flushAll();
  scheduler.flushAll();
  model.score = 30;
  model.qa.setCustomOrders([
    { step: 1, tool: 'feed', species: 'turtle', text: 'Alimentar Tortuga' }
  ]);

  model.selectTool('brush');
  const res = model.applyToolToSpecies('turtle');

  assert.equal(res.penaltyPoints, 6);
  assert.equal(model.score, 24);
  model.destroy();
});

test('Penalización 2: La puntuación nunca baja de 0', () => {
  const clock = new BehaviorClock(1000);
  const scheduler = new BehaviorScheduler();
  const model = new AquariumGameModel({}, {
    clock,
    scheduler,
    config: {
      penalties: { incorrect: 10, repetition: 10, updatingError: 10, omission: 10 }
    }
  });

  model.start();
  scheduler.flushAll();
  scheduler.flushAll();
  model.score = 4;
  model.qa.setCustomOrders([
    { step: 1, tool: 'feed', species: 'turtle', text: 'Alimentar Tortuga' }
  ]);

  model.selectTool('brush');
  const res1 = model.applyToolToSpecies('turtle');
  assert.equal(res1.pointsBefore, 4);
  assert.equal(res1.penaltyPoints, 10);
  assert.equal(res1.pointsAfter, 0);
  assert.equal(model.score, 0);

  scheduler.flushAll();
  model.selectTool('brush');
  const res2 = model.applyToolToSpecies('turtle');
  assert.equal(res2.pointsBefore, 0);
  assert.equal(res2.pointsAfter, 0);
  assert.equal(model.score, 0);
  model.destroy();
});

test('Penalización 3: Se registran separadamente pointsBefore, penaltyPoints y pointsAfter sin perder el outcome bruto', () => {
  const clock = new BehaviorClock(1000);
  const scheduler = new BehaviorScheduler();
  const model = new AquariumGameModel({}, { clock, scheduler });

  model.start();
  scheduler.flushAll();
  scheduler.flushAll();
  model.score = 25;
  model.qa.setCustomOrders([
    { step: 1, tool: 'feed', species: 'clownfish', text: 'Alimentar Peces Payaso' }
  ]);

  model.selectTool('scan');
  const res = model.applyToolToSpecies('clownfish');

  assert.equal(res.outcome, OUTCOMES.INCORRECT);
  assert.equal(res.pointsBefore, 25);
  assert.equal(res.penaltyPoints, 5);
  assert.equal(res.pointsAfter, 20);
  assert.equal(model.score, 20);
  model.destroy();
});

test('Penalización 4: Error cognitivo no reduce automáticamente welfare (separación cognitivo vs ecológico)', () => {
  const clock = new BehaviorClock(1000);
  const scheduler = new BehaviorScheduler();
  const model = new AquariumGameModel({}, { clock, scheduler });

  model.start();
  scheduler.flushAll();
  scheduler.flushAll();

  assert.equal(model.welfare, 100);
  model.qa.forceResolveStep(OUTCOMES.INCORRECT);
  model.qa.forceResolveStep(OUTCOMES.REPETITION);
  model.qa.forceResolveStep(OUTCOMES.UPDATING_ERROR);
  model.qa.forceResolveStep(OUTCOMES.OMISSION);

  assert.equal(model.welfare, 100, 'El bienestar ecológico permanece en 100% ante errores cognitivos');
  model.destroy();
});

// ============================================================================
// BLOQUE 3: MISIÓN (1 A 4)
// ============================================================================

test('Misión 1: Micropaso con prerrequisito bloqueado no se completa prematuramente', () => {
  const clock = new BehaviorClock(1000);
  const scheduler = new BehaviorScheduler();
  const model = new AquariumGameModel({}, { clock, scheduler });

  model.startMission('mission_lvl1_clownfish_reef');
  scheduler.flushAll();
  scheduler.flushAll();

  model.selectTool('brush');
  const res = model.applyToolToSpecies('clownfish');

  assert.equal(res.outcome, OUTCOMES.INCORRECT);
  assert.equal(res.errorSubtype, ERROR_SUBTYPES.PREREQUISITE_LOCKED);
  assert.equal(model.getMissionState().completedCount, 0);
  model.destroy();
});

test('Misión 2: Completar micropaso actualiza la tarea, el recinto y la notificación', () => {
  const clock = new BehaviorClock(1000);
  const scheduler = new BehaviorScheduler();
  const model = new AquariumGameModel({}, { clock, scheduler });

  model.startMission('mission_lvl1_clownfish_reef');
  scheduler.flushAll();
  scheduler.flushAll();

  assert.equal(model.getEnclosureState('clownfish').notification.text, '📋 Revisar');
  model.selectTool('scan');
  model.applyToolToSpecies('clownfish');
  scheduler.flushAll();

  const ms = model.getMissionState();
  assert.equal(ms.tasks[0].status, 'COMPLETED');
  assert.equal(ms.tasks[1].status, 'IN_PROGRESS');
  assert.equal(model.getEnclosureState('clownfish').visualCondition.inspected, true);
  assert.equal(model.getEnclosureState('clownfish').notification.text, '🧽 Limpiar');
  model.destroy();
});

test('Misión 3: Completar todos los micropasos completa la tarea, el objetivo y la misión', () => {
  const clock = new BehaviorClock(1000);
  const scheduler = new BehaviorScheduler();
  const model = new AquariumGameModel({}, { clock, scheduler });

  model.startMission('mission_lvl2_coastal_lagoon');
  scheduler.flushAll();
  scheduler.flushAll();

  const expectedSequence = [
    { tool: 'scan', species: 'turtle' },
    { tool: 'brush', species: 'turtle' },
    { tool: 'feed', species: 'turtle' },
    { tool: 'feed', species: 'clownfish' }
  ];

  for (const step of expectedSequence) {
    model.selectTool(step.tool);
    clock.advance(400);
    const r = model.applyToolToSpecies(step.species);
    assert.equal(r.outcome, OUTCOMES.CORRECT);
    scheduler.flushAll();
  }

  const finalState = model.getMissionState();
  assert.equal(finalState.isCompleted, true);
  assert.ok(finalState.objectives.every((o) => o.status === 'COMPLETED'));
  assert.ok(finalState.tasks.every((t) => t.status === 'COMPLETED'));
  assert.equal(model.state, STATES.PHASE_COMPLETE);
  model.destroy();
});

test('Misión 4: Ninguna tarea generada aleatoriamente solicita una acción incoherente con el hábitat', () => {
  const clock = new BehaviorClock(1000);
  const scheduler = new BehaviorScheduler();
  const rng = new BehaviorRNG([0.05, 0.25, 0.45, 0.65, 0.85, 0.95]);
  const model = new AquariumGameModel({}, { clock, rng, scheduler });

  for (let phase = 1; phase <= 4; phase++) {
    model.setPhase(phase);
    for (let round = 0; round < 10; round++) {
      model._generateOrders();
      for (const ord of model.qa.getTargetOrders()) {
        assert.equal(
          isActionValidForHabitat(ord.species, ord.tool),
          true,
          `La acción ${ord.tool} debe ser biológicamente coherente para ${ord.species} en fase ${phase}`
        );
      }
    }
  }
  model.destroy();
});

// ============================================================================
// BLOQUE 4: UPDATING (1 A 4)
// ============================================================================

test('Updating 1: Cambio de prioridad durante la ejecución tras paso 1 actualiza la orden esperada', () => {
  const clock = new BehaviorClock(1000);
  const scheduler = new BehaviorScheduler();
  const model = new AquariumGameModel({}, { clock, scheduler });

  model.startMission('mission_lvl3_pelagic_updating');
  scheduler.flushAll();
  scheduler.flushAll();

  assert.equal(model.qa.getTargetOrders()[0].species, 'dolphin');
  assert.equal(model.qa.getTargetOrders()[1].species, 'clownfish');
  assert.equal(model.qa.getTargetOrders()[2].species, 'turtle');

  model.selectTool('scan');
  clock.advance(400);
  model.applyToolToSpecies('dolphin');

  scheduler.flushAll();
  assert.equal(model.state, STATES.ALARM_UPDATE, 'Se dispara ALARM_UPDATE tras completar el paso 1');
  assert.equal(model.qa.isAlarmFired(), true);

  const newOrders = model.qa.getTargetOrders();
  assert.equal(newOrders[1].species, 'turtle');
  assert.equal(newOrders[1].tool, 'medicine');
  assert.equal(newOrders[2].species, 'clownfish');
  model.destroy();
});

test('Updating 2: Ejecutar el plan antiguo tras cambio de prioridad produce UPDATING_ERROR', () => {
  const clock = new BehaviorClock(1000);
  const scheduler = new BehaviorScheduler();
  const model = new AquariumGameModel({}, { clock, scheduler });

  model.startMission('mission_lvl3_pelagic_updating');
  scheduler.flushAll();
  scheduler.flushAll();

  model.selectTool('scan');
  model.applyToolToSpecies('dolphin');
  scheduler.flushAll();
  scheduler.flushAll();

  model.selectTool('brush');
  const res = model.applyToolToSpecies('clownfish');

  assert.equal(res.outcome, OUTCOMES.UPDATING_ERROR);
  assert.equal(res.actionClassification, ACTION_CLASSIFICATIONS.UPDATING_ERROR);
  assert.equal(res.errorSubtype, ERROR_SUBTYPES.UPDATING_PERSEVERATION);
  model.destroy();
});

test('Updating 3: Ejecutar el nuevo plan tras cambio de prioridad produce CORRECT', () => {
  const clock = new BehaviorClock(1000);
  const scheduler = new BehaviorScheduler();
  const model = new AquariumGameModel({}, { clock, scheduler });

  model.startMission('mission_lvl3_pelagic_updating');
  scheduler.flushAll();
  scheduler.flushAll();

  model.selectTool('scan');
  model.applyToolToSpecies('dolphin');
  scheduler.flushAll();
  scheduler.flushAll();

  model.selectTool('medicine');
  const res = model.applyToolToSpecies('turtle');

  assert.equal(res.outcome, OUTCOMES.CORRECT);
  assert.equal(res.isSuccess, true);
  model.destroy();
});

test('Updating 4: reorganizationLatencyMs se calcula correctamente desde el cambio hasta la primera acción correcta', () => {
  const clock = new BehaviorClock(1000);
  const scheduler = new BehaviorScheduler();
  const model = new AquariumGameModel({}, { clock, scheduler });

  model.startMission('mission_lvl3_pelagic_updating');
  scheduler.flushAll();
  scheduler.flushAll();

  model.selectTool('scan');
  model.applyToolToSpecies('dolphin');

  clock.set(5000);
  scheduler.flushAll();

  clock.advance(1600);
  scheduler.flushAll();

  clock.advance(750);
  model.selectTool('medicine');
  const res = model.applyToolToSpecies('turtle');

  assert.equal(res.outcome, OUTCOMES.CORRECT);
  assert.equal(res.reorganizationLatencyMs, 2350, '7350 - 5000 = 2350 ms de latencia de reorganización');
  assert.equal(model.qa.getLastReorganizationLatencyMs(), 2350);
  assert.ok(res.priorityChangeId);
  model.destroy();
});

// ============================================================================
// BLOQUE 5: MODOS (1 A 3)
// ============================================================================

test('Modos 1: FREE_CARE permite cuidado libre sin contaminar métricas cognitivas', () => {
  const clock = new BehaviorClock(1000);
  const scheduler = new BehaviorScheduler();
  const model = new AquariumGameModel({}, { clock, scheduler });

  model.isRunning = true;
  model.setInteractionMode(INTERACTION_MODES.FREE_CARE);
  model.tickHabitatCare(40);

  const ok = model.completeHabitatCare('turtle', 'feed');
  assert.equal(ok, true);
  assert.equal(model.score, 0);
  assert.equal(model.totalAttempts, 0);
  assert.equal(model.qa.getTrialHistory().length, 0);
  assert.equal(model.qa.getEnvironmentalCareHistory().length, 1);
  model.destroy();
});

test('Modos 2: Modo training permite ayudas y feedback formativo', () => {
  const clock = new BehaviorClock(1000);
  const scheduler = new BehaviorScheduler();
  const model = new AquariumGameModel({}, {
    clock,
    scheduler,
    config: { trainingEvaluationMode: TRAINING_EVALUATION_MODES.TRAINING, helpEnabled: true }
  });

  model.startMission('mission_lvl1_clownfish_reef');
  scheduler.flushAll();
  scheduler.flushAll();

  const help = model.requestHelp();
  assert.equal(help.allowed, true);
  assert.equal(help.targetTool, 'scan');
  assert.ok(help.hint.length > 0);

  model.selectTool('scan');
  const res = model.applyToolToSpecies('clownfish');
  assert.equal(res.helpUsed, true);
  assert.equal(res.trainingEvaluationMode, TRAINING_EVALUATION_MODES.TRAINING);
  assert.equal(model.qa.getTrainingTrialHistory().length, 1);
  assert.equal(model.qa.getEvaluationTrialHistory().length, 0);
  model.destroy();
});

test('Modos 3: Modo evaluation bloquea ayudas no autorizadas y separa métricas de training', () => {
  const clock = new BehaviorClock(1000);
  const scheduler = new BehaviorScheduler();
  const model = new AquariumGameModel({}, {
    clock,
    scheduler,
    config: { trainingEvaluationMode: TRAINING_EVALUATION_MODES.EVALUATION, helpEnabled: false }
  });

  model.startMission('mission_lvl1_clownfish_reef');
  scheduler.flushAll();
  scheduler.flushAll();

  const help = model.requestHelp();
  assert.equal(help.allowed, false);
  assert.equal(help.hint, null);

  model.selectTool('brush');
  const errRes = model.applyToolToSpecies('clownfish');
  assert.equal(errRes.helpUsed, false);
  assert.equal(errRes.trainingEvaluationMode, TRAINING_EVALUATION_MODES.EVALUATION);
  assert.equal(
    errRes.formativeGuidance,
    'Intento registrado. Observa las instrucciones y vuelve a intentarlo.'
  );
  assert.equal(model.qa.getEvaluationTrialHistory().length, 1);
  assert.equal(model.qa.getTrainingTrialHistory().length, 0);
  model.destroy();
});

// ============================================================================
// BLOQUE 6: RESTABLECIMIENTO DE PROGRESO (1 A 7)
// ============================================================================

test('Reset 1: Restablecer progreso del niño reinicia las métricas y el estado de la Estación 4', () => {
  const sessionState = createPopulatedSessionState();
  const resetResult = resetAquariumChildProgress({ sessionState });

  assert.equal(resetResult.ok, true);
  assert.equal(sessionState.metrics.game4_aquarium.completed, false);
  assert.equal(sessionState.metrics.game4_aquarium.totalScore, 0);
  assert.equal(sessionState.metrics.game4_aquarium.starsWon, 0);
  assert.equal(sessionState.metrics.game4_aquarium.welfare, 100);
  assert.deepEqual(sessionState.metrics.game4_aquarium.phases, {});
  assert.equal(sessionState.totalStars, 8, 'Descuenta solo las 3 estrellas de Estación 4');
});

test('Reset 2: Restablecer progreso del niño conserva intactas las Estaciones 1, 2 y 3', () => {
  const sessionState = createPopulatedSessionState();
  resetAquariumChildProgress({ sessionState });

  assert.equal(sessionState.metrics.game1_cpt.completed, true);
  assert.equal(sessionState.metrics.game1_cpt.totalScore, 120);
  assert.equal(sessionState.metrics.game2_animals.completed, true);
  assert.equal(sessionState.metrics.game2_animals.totalScore, 95);
  assert.equal(sessionState.metrics.game3_rescue.completed, true);
  assert.equal(sessionState.metrics.game3_rescue.totalScore, 110);
});

test('Reset 3: Restablecer progreso del niño mantiene desbloqueada la Estación 4', () => {
  const sessionState = createPopulatedSessionState();
  const resetResult = resetAquariumChildProgress({ sessionState });

  assert.equal(sessionState.circuit.unlocked.includes(4), true);
  assert.equal(resetResult.station4Unlocked, true);
});

test('Reset 4: Restablecer progreso del niño cancela timers, animaciones y estado activo', () => {
  const sessionState = createPopulatedSessionState();
  const runningModel = startAquariumMissionSession('mission_lvl2_coastal_lagoon');
  assert.equal(runningModel.isRunning, true);

  resetAquariumChildProgress({ sessionState });
  assert.equal(runningModel.isDestroyed, true, 'La instancia activa se detiene y destruye limpiamente');
});

test('Reset 5: Restablecer progreso del niño devuelve a screen-map', () => {
  const sessionState = createPopulatedSessionState();
  let navigatedScreen = null;
  const resetResult = resetAquariumChildProgress({
    sessionState,
    showScreen: (screenId) => { navigatedScreen = screenId; }
  });

  assert.equal(navigatedScreen, 'screen-map');
  assert.equal(resetResult.returnedToScreen, 'screen-map');
});

test('Reset 6: Restablecer progreso del niño permite volver a entrar a Estación 4 como primera vez', () => {
  const sessionState = createPopulatedSessionState();
  resetAquariumChildProgress({ sessionState });
  assert.equal(getAquariumStation4ProgressState().isFirstEntry, true);

  const model = startAquariumMissionSession('mission_lvl1_clownfish_reef');
  assert.equal(getAquariumStation4ProgressState().wasFirstEntryOnLastStart, true);
  assert.equal(getAquariumStation4ProgressState().isFirstEntry, false);
  model.destroy();
});

test('Reset 7: Tras restablecer progreso, Estación 4 inicia desde el Nivel 1', () => {
  const sessionState = createPopulatedSessionState();
  updateAquariumStation4Config({ pedagogicalLevel: 3 });
  resetAquariumChildProgress({ sessionState });

  assert.equal(getAquariumStation4ProgressState().currentPedagogicalLevel, 1);
  const model = startAquariumMissionSession('mission_lvl1_clownfish_reef');
  assert.equal(model.pedagogicalLevel, 1);
  assert.equal(model.getMissionState().id, 'mission_lvl1_clownfish_reef');
  model.destroy();
});

// ============================================================================
// BLOQUE 7: LIFECYCLE (1 A 4)
// ============================================================================

test('Lifecycle 1: pause() detiene timers activos', () => {
  const clock = new BehaviorClock(1000);
  const scheduler = new BehaviorScheduler();
  const model = new AquariumGameModel({}, { clock, scheduler });

  model.startMission('mission_lvl1_clownfish_reef');
  scheduler.flushAll();
  scheduler.flushAll();
  assert.equal(scheduler.count(), 1);

  model.pause();
  assert.equal(model.isPaused, true);
  assert.equal(scheduler.count(), 0);
  model.destroy();
});

test('Lifecycle 2: resume() reanuda sin duplicar timers', () => {
  const clock = new BehaviorClock(1000);
  const scheduler = new BehaviorScheduler();
  const model = new AquariumGameModel({}, { clock, scheduler });

  model.startMission('mission_lvl1_clownfish_reef');
  scheduler.flushAll();
  scheduler.flushAll();

  model.pause();
  model.resume();
  assert.equal(model.isPaused, false);
  assert.equal(scheduler.count(), 1);
  model.destroy();
});

test('Lifecycle 3: restart() limpia el estado anterior y reinicia a 0 sin fugas', () => {
  const clock = new BehaviorClock(1000);
  const scheduler = new BehaviorScheduler();
  const model = new AquariumGameModel({}, { clock, scheduler });

  model.startMission('mission_lvl1_clownfish_reef');
  scheduler.flushAll();
  scheduler.flushAll();
  model.score = 45;

  model.restart();
  assert.equal(model.score, 0);
  assert.equal(model.currentStepIndex, 0);
  assert.equal(scheduler.count(), 1);
  model.destroy();
});

test('Lifecycle 4: destroy() libera todos los timers, callbacks y valida configuración', () => {
  const clock = new BehaviorClock(1000);
  const scheduler = new BehaviorScheduler();
  const model = new AquariumGameModel({}, { clock, scheduler });

  model.startMission('mission_lvl1_clownfish_reef');
  model.destroy();
  assert.equal(model.isDestroyed, true);
  assert.equal(scheduler.count(), 0);

  const normalizedCfg = normalizeStation4Config({
    pedagogicalLevel: 99,
    objectivesCount: -3,
    stepsPerTask: 50,
    stepDurationMs: 100,
    penalties: { incorrect: -10, repetition: 999 }
  });
  assert.equal(normalizedCfg.pedagogicalLevel, 3);
  assert.equal(normalizedCfg.objectivesCount, 1);
  assert.equal(normalizedCfg.stepsPerTask, 4);
  assert.equal(normalizedCfg.stepDurationMs, 4000);
  assert.equal(normalizedCfg.penalties.incorrect, 0);
  assert.equal(normalizedCfg.penalties.repetition, 25);
});

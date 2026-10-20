/**
 * Neuroaventura: Suite de Pruebas Deterministas - Estación 4 (Acuario Marino)
 * Modelo neurocognitivo puro desacoplado del DOM para entrenamiento de
 * Memoria de Trabajo y Flexibilidad Cognitiva / Actualización (Updating).
 *
 * Cubre de forma 100% determinista:
 * - Tests 1 a 15: Suite determinista original preservada íntegramente.
 * - Tests 16 a 23: Nuevas pruebas deterministas exigidas para la primera entrega supervisada:
 *   1. Correspondencia entre necesidad, notificación y herramienta (fuente de verdad única).
 *   2. Progresión y bloqueo correcto de micropasos por prerrequisitos lógicos.
 *   3. Finalización completa de la misión piloto del Nivel 1 y actualización de estado del recinto.
 *   4. Rechazo de acciones incompatibles y orientación formativa.
 *   5. Separación estricta entre cuidados ambientales y métricas cognitivas.
 *   6. Pausa, reanudación (incluyendo ALARM_UPDATE y FEEDBACK) y reinicio sin fugas de timers.
 *   7. Configuraciones inválidas y manejo seguro de errores + ciclo de vida de AquariumCanvasEngine.
 */

import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.window = globalThis.window || globalThis;

await import('../app_estudiante/js/game_module.js');
const {
  AquariumGameModel,
  AQUARIUM_PHASES,
  AQUARIUM_LEVELS,
  AQUARIUM_TOOLS,
  AQUARIUM_NEED_TYPES,
  AQUARIUM_SPECIES,
  AQUARIUM_MISSIONS_CATALOG,
  AQUARIUM_HABITAT_LEVELS_BLUEPRINT,
  validateMissionConfig,
  STATES,
  OUTCOMES
} = await import('../app_estudiante/js/aquarium_game_model.js');
const {
  AquariumCanvasEngine,
  AQUARIUM_HABITATS
} = await import('../app_estudiante/js/aquarium_canvas_engine.js');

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

class DeterministicScheduler {
  constructor() {
    this.timerIdCounter = 0;
    this.timers = new Map();
    this.frames = new Map();
  }

  setTimeout(callback, ms) {
    const id = ++this.timerIdCounter;
    this.timers.set(id, { callback, ms, isInterval: false });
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

// ============================================================================
// PRUEBAS ORIGINALES (1 A 15) — INTACTAS
// ============================================================================

test('ESTACIÓN 4: Instanciación e inyección determinista de Clock, RNG y Scheduler', () => {
  const clock = new DeterministicClock(3000);
  const rng = new DeterministicRNG([0.2, 0.5]);
  const scheduler = new DeterministicScheduler();

  const model = new AquariumGameModel({}, { clock, rng, scheduler });

  assert.equal(model.now(), 3000, 'Clock inyectado responde correctamente');
  assert.equal(model.random(), 0.2, 'RNG inyectado produce el primer valor');
  assert.equal(model.random(), 0.5, 'RNG inyectado produce el segundo valor');
  assert.equal(model.state, STATES.IDLE, 'Estado inicial debe ser IDLE');
  assert.equal(model.currentPhase, 1, 'Fase inicial debe ser 1');
  assert.equal(model.currentLevel, 1, 'Alias currentLevel debe reflejar currentPhase');
  assert.equal(model.score, 0, 'Puntuación inicial es 0');
  assert.equal(model.welfare, 100, 'Bienestar marino inicial es 100%');
  assert.equal(model.isDestroyed, false);
  assert.ok(model.qa, 'QA Seam debe estar expuesto');
  assert.equal(AQUARIUM_LEVELS, AQUARIUM_PHASES, 'Alias AQUARIUM_LEVELS debe coincidir con AQUARIUM_PHASES');
  model.destroy();
});

test('ESTACIÓN 4: Las 4 fases cumplen los requisitos clínicos de memoria y updating', () => {
  assert.equal(AQUARIUM_PHASES.length, 4, 'Deben existir exactamente 4 fases');

  // Fase 1: 2 pasos
  const p1 = AQUARIUM_PHASES[0];
  assert.equal(p1.phase, 1);
  assert.equal(p1.stepsCount, 2, 'Fase 1 debe tener 2 pasos');
  assert.equal(p1.hasAlarm, false, 'Fase 1 no tiene alarma');
  assert.equal(p1.hasDistractors, false, 'Fase 1 no tiene distractores');
  assert.equal(p1.roundsGoal, 3);

  // Fase 2: 3 pasos
  const p2 = AQUARIUM_PHASES[1];
  assert.equal(p2.phase, 2);
  assert.equal(p2.stepsCount, 3, 'Fase 2 debe tener 3 pasos');
  assert.equal(p2.hasAlarm, false);
  assert.equal(p2.hasDistractors, false);
  assert.equal(p2.roundsGoal, 3);

  // Fase 3: Alarma que reordena pasos (Updating)
  const p3 = AQUARIUM_PHASES[2];
  assert.equal(p3.phase, 3);
  assert.equal(p3.stepsCount, 3);
  assert.equal(p3.hasAlarm, true, 'Fase 3 debe tener alarma de actualización');
  assert.equal(p3.hasDistractors, false);

  // Fase 4: Múltiples especies y distractores
  const p4 = AQUARIUM_PHASES[3];
  assert.equal(p4.phase, 4);
  assert.equal(p4.hasAlarm, true);
  assert.equal(p4.hasDistractors, true, 'Fase 4 debe tener distractores concurrentes');
  assert.ok(p4.activeSpecies.includes('crab'), 'Debe incluir especie distractor cangrejo');
  assert.ok(p4.activeSpecies.includes('jellyfish'), 'Debe incluir especie distractor medusa');
});

test('ESTACIÓN 4: setPhase() y setLevel() cambian de fase con clamping y resetean estado', () => {
  const scheduler = new DeterministicScheduler();
  const model = new AquariumGameModel({}, { scheduler });

  model.setPhase(2);
  assert.equal(model.currentPhase, 2);
  assert.equal(model.phaseConfig.phase, 2);

  model.setLevel(3);
  assert.equal(model.currentPhase, 3);
  assert.equal(model.currentLevel, 3);

  // Clamping
  model.setPhase(99);
  assert.equal(model.currentPhase, 4);

  model.setPhase(-5);
  assert.equal(model.currentPhase, 1);
  model.destroy();
});

test('ESTACIÓN 4: Ciclo de preparación y previsualización de órdenes', () => {
  const clock = new DeterministicClock(1000);
  const scheduler = new DeterministicScheduler();
  const rng = new DeterministicRNG([0.0, 0.0, 0.99, 0.99]);

  const model = new AquariumGameModel({}, { clock, rng, scheduler });
  model.start();

  assert.equal(model.state, STATES.PREPARING);
  assert.equal(model.targetOrders.length, 2, 'Fase 1 debe generar 2 órdenes');

  // Ejecutar timer de preparación (300 ms)
  scheduler.flushAll();
  assert.equal(model.state, STATES.PREVIEW_ORDERS);

  // Ejecutar timer de previsualización (3000 ms) -> entra a ejecución
  scheduler.flushAll();
  assert.equal(model.state, STATES.EXECUTING_ORDERS);
  assert.equal(model.currentStepIndex, 0);
  model.destroy();
});

test('ESTACIÓN 4: Clasificación de acción CORRECT y progreso de pasos', () => {
  const clock = new DeterministicClock(1000);
  const scheduler = new DeterministicScheduler();
  const model = new AquariumGameModel({}, { clock, scheduler });

  model.start();
  scheduler.flushAll(); // PREPARING -> PREVIEW
  scheduler.flushAll(); // PREVIEW -> EXECUTING

  // Configurar órdenes explícitas para prueba determinista
  model.qa.setCustomOrders([
    { step: 1, tool: 'feed', species: 'turtle', text: 'Alimentar Tortuga' },
    { step: 2, tool: 'brush', species: 'clownfish', text: 'Limpiar Pez Payaso' }
  ]);

  // Paso 1: Seleccionar herramienta y aplicar a especie correcta
  model.selectTool('feed');
  assert.equal(model.qa.getSelectedTool(), 'feed');

  clock.advance(500);
  model.applyToolToSpecies('turtle');

  assert.equal(model.state, STATES.FEEDBACK);
  const last = model.qa.getLastOutcome();
  assert.equal(last.outcome, OUTCOMES.CORRECT);
  assert.equal(last.isSuccess, true);
  assert.equal(last.points, 15);
  assert.equal(last.reactionTimeMs, 500);
  assert.equal(model.score, 15);
  assert.equal(model.welfare, 100);

  // Resolver feedback
  scheduler.flushAll();
  assert.equal(model.state, STATES.EXECUTING_ORDERS);
  assert.equal(model.currentStepIndex, 1, 'Avanza al paso 2');

  // Paso 2: Seleccionar segunda herramienta y aplicar a pez payaso
  model.selectTool('brush');
  clock.advance(600);
  model.applyToolToSpecies('clownfish');

  assert.equal(model.qa.getLastOutcome().outcome, OUTCOMES.CORRECT);
  scheduler.flushAll(); // Ronda completada con bonus limpio (+15 + 20 = 50 total)
  assert.equal(model.score, 50, '15 + 15 + 20 bonus ronda limpia = 50 pts');
  assert.equal(model.roundsWon, 1);
  model.destroy();
});

test('ESTACIÓN 4: Tocar especie sin haber seleccionado herramienta emite prompt formativo sin penalizar', () => {
  let promptEmitted = false;
  const scheduler = new DeterministicScheduler();
  const model = new AquariumGameModel({
    onSelectedToolChange: (tool, meta) => {
      if (meta && meta.promptSelect) {
        promptEmitted = true;
      }
    }
  }, { scheduler });

  model.start();
  model.state = STATES.EXECUTING_ORDERS;
  model.selectedTool = null;

  model.applyToolToSpecies('turtle');
  assert.equal(promptEmitted, true, 'Debe emitir prompt para elegir herramienta');
  assert.equal(model.totalAttempts, 0, 'No debe contar como intento penalizado');
  assert.equal(model.welfare, 100, 'El bienestar no disminuye por explorar sin herramienta');
  model.destroy();
});

test('ESTACIÓN 4: Clasificación de INCORRECT (herramienta errónea o especie errónea)', () => {
  const clock = new DeterministicClock(1000);
  const scheduler = new DeterministicScheduler();
  const model = new AquariumGameModel({}, { clock, scheduler });

  model.start();
  scheduler.flushAll();
  scheduler.flushAll();

  model.qa.setCustomOrders([
    { step: 1, tool: 'feed', species: 'turtle', text: 'Alimentar Tortuga' },
    { step: 2, tool: 'brush', species: 'clownfish', text: 'Limpiar Pez' }
  ]);

  // Error: Aplica herramienta incorrecta (brush en vez de feed a turtle)
  model.selectTool('brush');
  model.applyToolToSpecies('turtle');

  const outcome = model.qa.getLastOutcome();
  assert.equal(outcome.outcome, OUTCOMES.INCORRECT);
  assert.equal(outcome.isSuccess, false);
  assert.equal(model.score, 0, 'No suma puntos en error');
  assert.equal(model.welfare, 95, 'Bienestar disminuye suavemente en error (-5)');
  assert.equal(model.qa.getState(), STATES.FEEDBACK);

  // Reintento formativo tras feedback
  scheduler.flushAll();
  assert.equal(model.state, STATES.EXECUTING_ORDERS);
  assert.equal(model.currentStepIndex, 0, 'Mantiene el paso para reintento');
  model.destroy();
});

test('ESTACIÓN 4: Clasificación de REPETITION (aplicar sobre especie ya completada)', () => {
  const clock = new DeterministicClock(1000);
  const scheduler = new DeterministicScheduler();
  const model = new AquariumGameModel({}, { clock, scheduler });

  model.start();
  scheduler.flushAll();
  scheduler.flushAll();

  model.qa.setCustomOrders([
    { step: 1, tool: 'feed', species: 'turtle', text: 'Alimentar Tortuga' },
    { step: 2, tool: 'brush', species: 'clownfish', text: 'Limpiar Pez' }
  ]);

  // Completar paso 1 exitosamente con turtle
  model.selectTool('feed');
  model.applyToolToSpecies('turtle');
  scheduler.flushAll(); // Entra a paso 2 (espera clownfish)

  assert.equal(model.currentStepIndex, 1);

  // Intentar aplicar herramienta a turtle de nuevo (repetición)
  model.selectTool('brush');
  model.applyToolToSpecies('turtle');

  const outcome = model.qa.getLastOutcome();
  assert.equal(outcome.outcome, OUTCOMES.REPETITION);
  assert.equal(outcome.isSuccess, false);
  assert.equal(model.welfare, 97, 'Bienestar descuenta 3 en repetición');
  model.destroy();
});

test('ESTACIÓN 4: Clasificación de OMISSION por vencimiento del temporizador', () => {
  const clock = new DeterministicClock(1000);
  const scheduler = new DeterministicScheduler();
  const model = new AquariumGameModel({}, { clock, scheduler });

  model.start();
  scheduler.flushAll(); // PREPARING -> PREVIEW
  scheduler.flushAll(); // PREVIEW -> EXECUTING

  // No realiza ninguna acción; el temporizador de paso expira
  scheduler.flushAll(); // stepTimer expira

  const outcome = model.qa.getLastOutcome();
  assert.equal(outcome.outcome, OUTCOMES.OMISSION);
  assert.equal(outcome.isSuccess, false);
  assert.equal(model.welfare, 96, 'Descuenta 4 en omisión');
  model.destroy();
});

test('ESTACIÓN 4: Alarma de actualización (Updating) y detección de UPDATING_ERROR', () => {
  const clock = new DeterministicClock(1000);
  const scheduler = new DeterministicScheduler();
  const model = new AquariumGameModel({}, { clock, scheduler });

  model.setPhase(3); // Fase 3 tiene alarma de actualización
  model.start();

  scheduler.flushAll(); // PREPARING -> PREVIEW_ORDERS
  assert.equal(model.state, STATES.PREVIEW_ORDERS);

  // Fijar órdenes conocidas previas a la alarma
  model.qa.setCustomOrders([
    { step: 1, tool: 'feed', species: 'turtle', text: 'Alimentar Tortuga' },
    { step: 2, tool: 'brush', species: 'clownfish', text: 'Limpiar Pez' },
    { step: 3, tool: 'medicine', species: 'dolphin', text: 'Curar Delfín' }
  ]);

  // Al terminar la previsualización, la fase 3 dispara ALARM_UPDATE
  scheduler.flushAll();
  assert.equal(model.state, STATES.ALARM_UPDATE);
  assert.equal(model.qa.isAlarmFired(), true);

  // Las órdenes se invierten en la actualización:
  // Nuevo paso 1: medicine a dolphin
  // Nuevo paso 2: brush a clownfish
  // Nuevo paso 3: feed a turtle
  const updatedOrders = model.qa.getTargetOrders();
  assert.equal(updatedOrders[0].species, 'dolphin');
  assert.equal(updatedOrders[0].tool, 'medicine');

  // Termina el tiempo de visualización de alarma y pasa a ejecución
  scheduler.flushAll();
  assert.equal(model.state, STATES.EXECUTING_ORDERS);

  // Error de actualización: El niño ejecuta la orden del plan ANTIGUO (feed a turtle)
  model.selectTool('feed');
  model.applyToolToSpecies('turtle');

  const outcome = model.qa.getLastOutcome();
  assert.equal(outcome.outcome, OUTCOMES.UPDATING_ERROR, 'Debe clasificar UPDATING_ERROR');
  assert.equal(outcome.isSuccess, false);
  assert.equal(model.welfare, 95);

  // Reintento con el plan nuevo y actualizado: medicine a dolphin
  scheduler.flushAll(); // Regresa a EXECUTING_ORDERS
  model.selectTool('medicine');
  model.applyToolToSpecies('dolphin');

  const correctOutcome = model.qa.getLastOutcome();
  assert.equal(correctOutcome.outcome, OUTCOMES.CORRECT, 'Plan actualizado produce CORRECT');
  assert.equal(correctOutcome.isSuccess, true);
  model.destroy();
});

test('ESTACIÓN 4: Fase 4 maneja especies distractoras concurrentes', () => {
  const clock = new DeterministicClock(1000);
  const scheduler = new DeterministicScheduler();
  const model = new AquariumGameModel({}, { clock, scheduler });

  model.setPhase(4);
  assert.equal(model.phaseConfig.hasDistractors, true);
  assert.ok(AQUARIUM_SPECIES.crab.isDistractor);
  assert.ok(AQUARIUM_SPECIES.jellyfish.isDistractor);

  model.start();
  scheduler.flushAll(); // PREPARING -> PREVIEW
  scheduler.flushAll(); // PREVIEW -> ALARM
  scheduler.flushAll(); // ALARM -> EXECUTING

  // Tocar un distractor (cangrejo ermitaño) con cualquier herramienta
  model.selectTool('feed');
  model.applyToolToSpecies('crab');

  const outcome = model.qa.getLastOutcome();
  assert.equal(outcome.outcome, OUTCOMES.INCORRECT, 'Tocar distractor clasifica como INCORRECT');
  assert.equal(outcome.isSuccess, false);
  model.destroy();
});

test('ESTACIÓN 4: Bienestar ecológico se mantiene confinado en rango clínico [60, 100]', () => {
  const scheduler = new DeterministicScheduler();
  const model = new AquariumGameModel({}, { scheduler });
  model.start();
  model.state = STATES.EXECUTING_ORDERS;

  // Forzar múltiples errores sucesivos
  for (let i = 0; i < 20; i++) {
    model.qa.forceResolveStep(OUTCOMES.INCORRECT);
  }
  assert.equal(model.welfare, 60, 'El bienestar no debe descender de 60%');

  // Forzar múltiples aciertos sucesivos
  for (let i = 0; i < 20; i++) {
    model.qa.forceResolveStep(OUTCOMES.CORRECT);
  }
  assert.equal(model.welfare, 100, 'El bienestar no debe exceder 100%');
  model.destroy();
});

test('ESTACIÓN 4: Progresión de Fase 1 a Fase 2 (PHASE_COMPLETE / LEVEL_COMPLETE)', () => {
  let phaseCompleteEmitted = false;
  let receivedData = null;
  const scheduler = new DeterministicScheduler();

  const model = new AquariumGameModel({
    onPhaseComplete: (data) => {
      phaseCompleteEmitted = true;
      receivedData = data;
    }
  }, { scheduler });

  model.setPhase(1);
  model.qa.setRoundsGoal(1);
  model.start();

  model.qa.setCustomOrders([
    { step: 1, tool: 'feed', species: 'turtle', text: 'Alimentar Tortuga' }
  ]);
  model.state = STATES.EXECUTING_ORDERS;

  model.selectTool('feed');
  model.applyToolToSpecies('turtle');
  model.qa.flushFeedback();

  assert.equal(model.state, STATES.PHASE_COMPLETE);
  assert.equal(phaseCompleteEmitted, true);
  assert.equal(receivedData.phase, 1);
  assert.ok(receivedData.starsWon >= 1);
  model.destroy();
});

test('ESTACIÓN 4: Victoria y compleción de la estación tras superar Fase 4', () => {
  let victoryTriggered = false;
  let victoryData = null;
  const scheduler = new DeterministicScheduler();

  const model = new AquariumGameModel({
    onVictory: (data) => {
      victoryTriggered = true;
      victoryData = data;
    }
  }, { scheduler });

  model.setPhase(4);
  model.qa.setRoundsGoal(1); // 1 ronda para finalizar la prueba
  model.start();

  // Forzar compleción de pasos hasta cumplir la meta
  model.qa.setCustomOrders([
    { step: 1, tool: 'feed', species: 'turtle', text: 'Alimentar Tortuga' }
  ]);
  model.state = STATES.EXECUTING_ORDERS;

  model.selectTool('feed');
  model.applyToolToSpecies('turtle');
  model.qa.flushFeedback();

  assert.equal(model.state, STATES.VICTORY);
  assert.equal(victoryTriggered, true);
  assert.ok(victoryData.totalScore > 0);
  assert.ok(victoryData.starsWon >= 1);
  model.destroy();
});

test('ESTACIÓN 4: Ciclo de vida pause, resume, stop y destroy', () => {
  const scheduler = new DeterministicScheduler();
  const model = new AquariumGameModel({}, { scheduler });

  model.start();
  assert.equal(model.isRunning, true);
  assert.equal(model.isPaused, false);

  model.pause();
  assert.equal(model.isPaused, true);

  model.resume();
  assert.equal(model.isPaused, false);

  model.stop();
  assert.equal(model.isRunning, false);
  assert.equal(model.state, STATES.IDLE);

  model.destroy();
  assert.equal(model.isDestroyed, true);
});

// ============================================================================
// NUEVAS PRUEBAS EXIGIDAS (16 A 23) — PRIMERA IMPLEMENTACIÓN SUPERVISADA
// ============================================================================

test('ESTACIÓN 4 [NUEVA 1]: Correspondencia biunívoca entre necesidad, notificación y herramienta', () => {
  const clock = new DeterministicClock(1000);
  const scheduler = new DeterministicScheduler();
  const model = new AquariumGameModel({}, { clock, scheduler });

  model.start();
  scheduler.flushAll(); // PREPARING -> PREVIEW
  scheduler.flushAll(); // PREVIEW -> EXECUTING

  const allToolKeys = ['feed', 'brush', 'scan', 'medicine', 'net'];
  for (const toolKey of allToolKeys) {
    const needDef = AQUARIUM_NEED_TYPES[toolKey];
    assert.ok(needDef, `Debe existir definición de necesidad para ${toolKey}`);

    model.qa.setCustomOrders([
      { step: 1, tool: toolKey, species: 'clownfish', text: `${needDef.actionName} Arrecife Payaso` }
    ]);

    const clownfishState = model.getEnclosureState('clownfish');
    const turtleState = model.getEnclosureState('turtle');

    assert.equal(clownfishState.status, 'NEEDS_CARE');
    assert.ok(clownfishState.activeNeed, 'El recinto objetivo debe exponer activeNeed');
    assert.ok(clownfishState.notification, 'El recinto objetivo debe exponer notification visible');
    assert.equal(clownfishState.activeNeed.toolId, toolKey, 'activeNeed.toolId debe coincidir con la herramienta requerida');
    assert.equal(clownfishState.notification.toolId, toolKey, 'notification.toolId debe coincidir con la herramienta requerida');
    assert.equal(clownfishState.notification.needId, needDef.needId, 'notification.needId debe coincidir con needDef.needId');
    assert.equal(clownfishState.notification.text, needDef.badgeText, 'El texto de notificación debe indicar la acción exacta');
    assert.notEqual(clownfishState.notification.text, '✨ Atender', 'Nunca debe mostrar etiquetas ambiguas como "✨ Atender"');

    assert.equal(turtleState.status, 'SATISFIED', 'El recinto sin orden activa debe estar SATISFIED');
    assert.equal(turtleState.notification, null, 'El recinto sin necesidad activa no debe mostrar notificación falsa');
  }

  model.destroy();
});

test('ESTACIÓN 4 [NUEVA 2]: Misión Piloto Nivel 1 — Progresión jerárquica y bloqueo por prerrequisitos', () => {
  const clock = new DeterministicClock(2000);
  const scheduler = new DeterministicScheduler();
  const model = new AquariumGameModel({}, { clock, scheduler });

  const res = model.startMission('mission_lvl1_clownfish_reef');
  assert.equal(res.ok, true, 'La misión piloto debe iniciar correctamente');

  scheduler.flushAll(); // PREPARING -> PREVIEW_ORDERS
  scheduler.flushAll(); // PREVIEW_ORDERS -> EXECUTING_ORDERS
  assert.equal(model.state, STATES.EXECUTING_ORDERS);

  const initialMission = model.getMissionState();
  assert.equal(initialMission.id, 'mission_lvl1_clownfish_reef');
  assert.equal(initialMission.tasks.length, 3, 'Debe tener 3 tareas jerárquicas');
  assert.equal(initialMission.totalMicroSteps, 4, 'Debe tener 4 micropasos verificables');
  assert.equal(initialMission.activeMicroStep.id, 'ms_1_inspect_reef');
  assert.equal(initialMission.activeMicroStep.tool, 'scan');
  assert.equal(initialMission.tasks[0].microSteps[0].status, 'ACTIVE');
  assert.equal(initialMission.tasks[1].microSteps[0].status, 'LOCKED', 'El micropaso 2 debe iniciar bloqueado por prerrequisito');
  assert.equal(initialMission.tasks[2].microSteps[0].status, 'LOCKED', 'El micropaso 3 debe iniciar bloqueado por prerrequisito');

  // Intento prematuro: tratar de alimentar (micropaso 3) antes de revisar (micropaso 1) y limpiar (micropaso 2)
  model.selectTool('feed');
  const blockedAttempt = model.applyToolToSpecies('clownfish');

  assert.equal(blockedAttempt.outcome, OUTCOMES.INCORRECT);
  assert.equal(blockedAttempt.rejectionReason, 'PREREQUISITE_LOCKED', 'Debe detectar bloqueo por prerrequisito lógico');
  assert.equal(blockedAttempt.blockedMicroStepId, 'ms_3_feed_clownfish');
  assert.equal(blockedAttempt.requiredMicroStepId, 'ms_1_inspect_reef');
  assert.ok(blockedAttempt.formativeGuidance.includes('Revisar el Arrecife Payaso'), 'Debe orientar formativamente qué paso toca primero');

  scheduler.flushAll(); // sale de FEEDBACK -> sigue en micropaso 0
  assert.equal(model.currentStepIndex, 0, 'No debe avanzar de micropaso cuando falla el prerrequisito');
  assert.equal(model.getEnclosureState('clownfish').visualCondition.hungerLevel, 1, 'El estado de hambre no debe cambiar si la acción fue bloqueada');

  model.destroy();
});

test('ESTACIÓN 4 [NUEVA 3]: Finalización completa de la Misión Piloto Nivel 1 y actualización de estado del recinto', () => {
  const clock = new DeterministicClock(5000);
  const scheduler = new DeterministicScheduler();
  let completedMissionPayload = null;
  let phaseCompletePayload = null;

  const model = new AquariumGameModel({
    onMissionComplete: (payload) => { completedMissionPayload = payload; },
    onPhaseComplete: (payload) => { phaseCompletePayload = payload; }
  }, { clock, scheduler });

  model.startMission('mission_lvl1_clownfish_reef');
  scheduler.flushAll(); // PREPARING -> PREVIEW
  scheduler.flushAll(); // PREVIEW -> EXECUTING

  // Estado inicial del Arrecife Payaso: algas=1, hambre=1, inspected=false, verified=false
  let reef = model.getEnclosureState('clownfish');
  assert.equal(reef.visualCondition.algaeLevel, 1);
  assert.equal(reef.visualCondition.hungerLevel, 1);
  assert.equal(reef.visualCondition.inspected, false);
  assert.equal(reef.notification.text, '📋 Revisar');

  // Micropaso 1: Revisar estado del recinto (scan)
  model.selectTool('scan');
  clock.advance(400);
  model.applyToolToSpecies('clownfish');
  assert.equal(model.qa.getLastOutcome().outcome, OUTCOMES.CORRECT);
  scheduler.flushAll();

  reef = model.getEnclosureState('clownfish');
  assert.equal(reef.visualCondition.inspected, true, 'Micropaso 1 actualiza inspected=true');
  assert.equal(reef.notification.text, '🧽 Limpiar', 'La notificación cambia inmediatamente al micropaso 2 (Limpiar)');
  assert.equal(model.getMissionState().tasks[0].status, 'COMPLETED', 'Tarea 1 queda completada');

  // Micropaso 2: Limpiar el cristal del arrecife (brush)
  model.selectTool('brush');
  clock.advance(450);
  model.applyToolToSpecies('clownfish');
  assert.equal(model.qa.getLastOutcome().outcome, OUTCOMES.CORRECT);
  scheduler.flushAll();

  reef = model.getEnclosureState('clownfish');
  assert.equal(reef.visualCondition.algaeLevel, 0, 'Micropaso 2 limpia las algas del recinto (algaeLevel=0)');
  assert.equal(reef.notification.text, '🐟 Alimentar', 'La notificación cambia al micropaso 3 (Alimentar)');
  assert.equal(model.getMissionState().tasks[1].status, 'COMPLETED', 'Tarea 2 queda completada');

  // Micropaso 3: Alimentar a los peces payaso (feed)
  model.selectTool('feed');
  clock.advance(500);
  model.applyToolToSpecies('clownfish');
  assert.equal(model.qa.getLastOutcome().outcome, OUTCOMES.CORRECT);
  scheduler.flushAll();

  reef = model.getEnclosureState('clownfish');
  assert.equal(reef.visualCondition.hungerLevel, 0, 'Micropaso 3 sacia el hambre de los peces payaso (hungerLevel=0)');
  assert.equal(reef.notification.text, '📋 Revisar', 'La notificación cambia al micropaso 4 (Verificar resultado)');

  // Micropaso 4: Verificar el resultado en la libreta (scan)
  model.selectTool('scan');
  clock.advance(400);
  model.applyToolToSpecies('clownfish');
  assert.equal(model.qa.getLastOutcome().outcome, OUTCOMES.CORRECT);
  scheduler.flushAll();

  reef = model.getEnclosureState('clownfish');
  assert.equal(reef.visualCondition.verified, true, 'Micropaso 4 marca el recinto como verificado');
  assert.equal(reef.status, 'SATISFIED', 'Al terminar la misión el recinto queda SATISFIED');
  assert.equal(reef.notification, null, 'Al satisfacerse todas las necesidades desaparece la notificación');

  const finalMissionState = model.getMissionState();
  assert.equal(finalMissionState.isCompleted, true, 'La misión queda marcada como completada');
  assert.equal(finalMissionState.completedCount, 4);
  assert.ok(completedMissionPayload, 'Debe haberse emitido el callback onMissionComplete');
  assert.equal(completedMissionPayload.missionId, 'mission_lvl1_clownfish_reef');
  assert.equal(model.qa.getCompletedMissions().length, 1, 'La misión se registra en completedMissions');
  assert.equal(model.state, STATES.PHASE_COMPLETE);
  assert.equal(phaseCompletePayload.missionCompleted, true);

  model.destroy();
});

test('ESTACIÓN 4 [NUEVA 4]: Rechazo de acciones incompatibles y orientación formativa', () => {
  const clock = new DeterministicClock(1000);
  const scheduler = new DeterministicScheduler();
  const model = new AquariumGameModel({}, { clock, scheduler });

  model.startMission('mission_lvl1_clownfish_reef');
  scheduler.flushAll();
  scheduler.flushAll();

  // El micropaso 1 requiere 'scan' en 'clownfish'
  // Caso A: Herramienta incompatible ('medicine' no corresponde a INSPECTION)
  model.selectTool('medicine');
  const resIncompatibleTool = model.applyToolToSpecies('clownfish');
  assert.equal(resIncompatibleTool.outcome, OUTCOMES.INCORRECT);
  assert.equal(resIncompatibleTool.rejectionReason, 'INCOMPATIBLE_TOOL');
  assert.ok(resIncompatibleTool.formativeGuidance.includes('Libreta de Biólogo'));
  scheduler.flushAll();

  // Caso B: Recinto equivocado ('turtle' en lugar de 'clownfish')
  model.selectTool('scan');
  const resWrongSpecies = model.applyToolToSpecies('turtle');
  assert.equal(resWrongSpecies.outcome, OUTCOMES.INCORRECT);
  assert.equal(resWrongSpecies.rejectionReason, 'WRONG_SPECIES');
  assert.ok(resWrongSpecies.formativeGuidance.includes('Arrecife Payaso'));
  scheduler.flushAll();

  // Caso C: Especie distractora ('crab')
  model.selectTool('scan');
  const resDistractor = model.applyToolToSpecies('crab');
  assert.equal(resDistractor.outcome, OUTCOMES.INCORRECT);
  assert.equal(resDistractor.rejectionReason, 'DISTRACTOR_SPECIES');
  scheduler.flushAll();

  // Caso D: Cuidado ambiental con herramienta incompatible respecto a la necesidad activa del recinto
  const envResult = model.completeHabitatCare('clownfish', 'feed');
  assert.equal(envResult, false, 'completeHabitatCare debe rechazar herramientas incompatibles con la necesidad activa del recinto');

  model.destroy();
});

test('ESTACIÓN 4 [NUEVA 5]: Separación estricta entre cuidados ambientales y métricas cognitivas', () => {
  const clock = new DeterministicClock(1000);
  const scheduler = new DeterministicScheduler();
  const model = new AquariumGameModel({}, { clock, scheduler });

  model.start();
  // Dejar en estado PREPARING/IDLE o fuera de resolución cognitiva para probar ciclos ambientales
  const initialScore = model.score;
  const initialWelfare = model.welfare;
  const initialAttempts = model.totalAttempts;

  // Avanzar tiempo ambiental para que venza feedingTimer de turtle (24s)
  model.tickHabitatCare(25);
  assert.equal(model.getHabitatCare().turtle.feedingTimer, 0);

  // Intentar completar cuidado ambiental de turtle con herramienta incompatible ('brush' cuando venció 'feed')
  assert.equal(model.completeHabitatCare('turtle', 'brush'), false, 'No permite completar necesidad ambiental de alimentación con cepillo');

  // Completar cuidado ambiental con la herramienta correcta ('feed')
  const careApplied = model.completeHabitatCare('turtle', 'feed');
  assert.equal(careApplied, true, 'El cuidado ambiental compatible se aplica correctamente');
  assert.equal(model.getHabitatCare().turtle.feedingTimer, 35, 'Reinicia el temporizador ambiental de alimentación');

  // Verificar que NINGUNA métrica cognitiva fue alterada por el cuidado ambiental
  assert.equal(model.score, initialScore, 'El cuidado ambiental no debe alterar score');
  assert.equal(model.welfare, initialWelfare, 'El cuidado ambiental no debe alterar welfare');
  assert.equal(model.totalAttempts, initialAttempts, 'El cuidado ambiental no debe incrementar totalAttempts');
  assert.equal(model.correctCount, 0, 'El cuidado ambiental no debe incrementar correctCount');
  assert.equal(model.incorrectCount, 0, 'El cuidado ambiental no debe incrementar incorrectCount');
  assert.equal(model.qa.getTrialHistory().length, 0, 'El cuidado ambiental no debe generar registros en trialHistory cognitivo');
  assert.equal(model.qa.getEnvironmentalCareHistory().length, 1, 'Se registra únicamente en el historial ambiental separado');

  model.destroy();
});

test('ESTACIÓN 4 [NUEVA 6]: Pausa, reanudación (EXECUTING, ALARM_UPDATE, FEEDBACK) y reinicio sin duplicar timers', () => {
  const clock = new DeterministicClock(1000);
  const scheduler = new DeterministicScheduler();
  const model = new AquariumGameModel({}, { clock, scheduler });

  // 1. Pausa y reanudación en ALARM_UPDATE (Fase 3) sin invertir dos veces las órdenes
  model.setPhase(3);
  model.start();
  scheduler.flushAll(); // PREPARING -> PREVIEW_ORDERS

  model.qa.setCustomOrders([
    { step: 1, tool: 'feed', species: 'turtle', text: 'Alimentar Tortuga' },
    { step: 2, tool: 'brush', species: 'clownfish', text: 'Limpiar Pez' },
    { step: 3, tool: 'medicine', species: 'dolphin', text: 'Medicar Delfín' }
  ]);

  scheduler.flushAll(); // PREVIEW_ORDERS -> ALARM_UPDATE (invierte a dolphin, clownfish, turtle)
  assert.equal(model.state, STATES.ALARM_UPDATE);
  assert.equal(model.qa.getTargetOrders()[0].species, 'dolphin');

  model.pause();
  assert.equal(model.isPaused, true);
  assert.equal(scheduler.count(), 0, 'Al pausar se cancelan todos los temporizadores activos');

  model.resume();
  assert.equal(model.isPaused, false);
  assert.equal(scheduler.count(), 1, 'Al reanudar se programa exactamente 1 temporizador');
  assert.equal(model.qa.getTargetOrders()[0].species, 'dolphin', 'Reanudar en ALARM_UPDATE no debe volver a invertir las órdenes');

  scheduler.flushAll(); // ALARM_UPDATE -> EXECUTING_ORDERS
  assert.equal(model.state, STATES.EXECUTING_ORDERS);

  // 2. Pausa y reanudación durante FEEDBACK sin bloquear el flujo
  model.selectTool('medicine');
  model.applyToolToSpecies('dolphin');
  assert.equal(model.state, STATES.FEEDBACK);

  model.pause();
  assert.equal(scheduler.count(), 0);
  model.resume();
  assert.equal(scheduler.count(), 1, 'Reanudar en FEEDBACK reprograma el temporizador de post-feedback');
  scheduler.flushAll(); // FEEDBACK -> EXECUTING_ORDERS (paso 2)
  assert.equal(model.state, STATES.EXECUTING_ORDERS);
  assert.equal(model.currentStepIndex, 1);

  // 3. Reinicio limpio (restart) durante una misión sin duplicar temporizadores
  model.startMission('mission_lvl1_clownfish_reef');
  scheduler.flushAll();
  scheduler.flushAll();
  model.selectTool('scan');
  model.applyToolToSpecies('clownfish');
  scheduler.flushAll();
  assert.equal(model.currentStepIndex, 1);

  model.restart();
  assert.equal(model.state, STATES.PREPARING);
  assert.equal(model.currentStepIndex, 0, 'restart() reinicia el índice de micropaso a 0');
  assert.equal(model.score, 0, 'restart() reinicia la puntuación a 0');
  assert.equal(scheduler.count(), 1, 'restart() mantiene un único temporizador activo sin duplicados');

  model.destroy();
  assert.equal(scheduler.count(), 0);
});

test('ESTACIÓN 4 [NUEVA 7]: Configuraciones inválidas de misión y manejo seguro de errores', () => {
  const scheduler = new DeterministicScheduler();
  const errorsReceived = [];
  const model = new AquariumGameModel({
    onError: (err) => errorsReceived.push(err)
  }, { scheduler });

  // 1. Configuración nula o vacía
  const vNull = validateMissionConfig(null);
  assert.equal(vNull.valid, false);

  // 2. Configuración con especie inexistente, distractora, herramienta inválida y prerrequisito cíclico
  const invalidConfig = {
    id: 'bad_mission',
    title: 'Misión Inválida',
    tasks: [
      {
        id: 't1',
        title: 'Tarea con defectos',
        microSteps: [
          {
            id: 'ms_a',
            species: 'crab', // Distractor no permitido como target
            tool: 'feed',
            prerequisites: ['ms_b'] // Prerrequisito posterior / cíclico
          },
          {
            id: 'ms_b',
            species: 'unknown_fish', // Especie inexistente
            tool: 'laser_beam', // Herramienta inexistente
            prerequisites: ['non_existent_step']
          }
        ]
      }
    ]
  };

  const validation = validateMissionConfig(invalidConfig);
  assert.equal(validation.valid, false);
  assert.ok(validation.errors.length >= 4, 'Debe reportar todos los defectos estructurales detectados');

  const startBad = model.startMission(invalidConfig);
  assert.equal(startBad.ok, false, 'startMission debe rechazar configuraciones inválidas de forma segura');
  assert.ok(model.qa.getLastError(), 'Debe registrar el último error en el modelo');
  assert.equal(errorsReceived.length, 1, 'Debe notificar al callback onError');

  // 3. Misión inexistente por ID
  const startMissing = model.startMission('mision_que_no_existe');
  assert.equal(startMissing.ok, false);
  assert.equal(model.qa.getLastError().code, 'MISSION_NOT_FOUND');

  // 4. Selección de herramienta inválida y especie inválida durante ejecución
  model.startMission('mission_lvl1_clownfish_reef');
  scheduler.flushAll();
  scheduler.flushAll();
  assert.equal(model.selectTool('invalid_tool'), false);
  assert.equal(model.applyToolToSpecies('invalid_species'), null);

  // Verificar que el blueprint de 3 niveles existe y está congelado
  assert.equal(AQUARIUM_HABITAT_LEVELS_BLUEPRINT.length, 3);
  assert.equal(AQUARIUM_HABITAT_LEVELS_BLUEPRINT[0].defaultMissionId, 'mission_lvl1_clownfish_reef');

  model.destroy();
});

test('ESTACIÓN 4 [NUEVA 8]: AquariumCanvasEngine ejecuta animaciones por herramienta y limpia frames/listeners en pause/stop/destroy', () => {
  const clock = new DeterministicClock(1000);
  const scheduler = new DeterministicScheduler();
  const rng = new DeterministicRNG([0.3, 0.6]);

  const addedListeners = [];
  const removedListeners = [];
  const mockCtx = {
    clearRect: () => {},
    fillRect: () => {},
    strokeRect: () => {},
    beginPath: () => {},
    closePath: () => {},
    moveTo: () => {},
    lineTo: () => {},
    quadraticCurveTo: () => {},
    arc: () => {},
    ellipse: () => {},
    roundRect: () => {},
    fill: () => {},
    stroke: () => {},
    clip: () => {},
    save: () => {},
    restore: () => {},
    translate: () => {},
    scale: () => {},
    fillText: () => {},
    strokeText: () => {},
    measureText: (txt) => ({ width: String(txt).length * 7 }),
    createLinearGradient: () => ({ addColorStop: () => {} }),
    createRadialGradient: () => ({ addColorStop: () => {} }),
    drawImage: () => {}
  };

  const mockCanvas = {
    width: 960,
    height: 540,
    getContext: () => mockCtx,
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 960, height: 540 }),
    addEventListener: (type, fn) => addedListeners.push({ type, fn }),
    removeEventListener: (type, fn) => removedListeners.push({ type, fn })
  };

  const engine = new AquariumCanvasEngine(mockCanvas, {}, { clock, rng, scheduler });
  assert.equal(addedListeners.length, 1, 'Registra pointerdown en el canvas');

  engine.start();
  assert.equal(scheduler.frameCount(), 1, 'Programa un único requestAnimationFrame al iniciar');

  // Disparar animación de herramienta 'brush' sobre 'clownfish'
  engine.triggerCareEffect('clownfish', true, 15, 'brush');
  const anim = engine.habitatAnim.get('clownfish');
  assert.equal(anim.toolEffect.toolId, 'brush');
  assert.equal(engine.trainer.currentAction, 'brushing');

  engine.update(0.5);
  engine.render();
  assert.ok(anim.toolEffect.timer < 1.25, 'El temporizador de la animación de herramienta progresa con update(dt)');

  engine.pause();
  assert.equal(scheduler.frameCount(), 0, 'pause() cancela el frame programado');

  engine.resume();
  assert.equal(scheduler.frameCount(), 1, 'resume() vuelve a programar un único frame');

  engine.destroy();
  assert.equal(scheduler.frameCount(), 0, 'destroy() cancela cualquier frame pendiente');
  assert.equal(removedListeners.length, 1, 'destroy() desregistra el listener pointerdown del canvas');
});

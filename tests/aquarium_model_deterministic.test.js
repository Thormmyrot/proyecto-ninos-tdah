/**
 * Neuroaventura: Suite de Pruebas Deterministas - Estación 4 (Acuario Marino)
 * Modelo neurocognitivo puro desacoplado del DOM para entrenamiento de
 * Memoria de Trabajo y Flexibilidad Cognitiva / Actualización (Updating).
 *
 * Cubre de forma 100% determinista:
 * 1. Inyección de dependencias (Clock, RNG, Scheduler) y herencia GameModule.
 * 2. Las 4 configuraciones de fases (2 pasos, 3 pasos, alarma reordenadora, múltiples especies y distractores).
 * 3. Ciclo de estados (IDLE, PREPARING, PREVIEW_ORDERS, ALARM_UPDATE, EXECUTING_ORDERS, FEEDBACK, PHASE_COMPLETE, VICTORY).
 * 4. Selección de herramientas y aplicación sobre especies marinas.
 * 5. Clasificación clínica de respuestas:
 *    - CORRECT (herramienta y especie coincidentes con el paso activo)
 *    - INCORRECT (herramienta equivocada o especie errónea)
 *    - OMISSION (tiempo de paso expirado sin respuesta)
 *    - REPETITION (aplicación sobre especie ya atendida en paso previo de la ronda)
 *    - UPDATING_ERROR (ejecución del plan previo a la alarma en vez del actualizado)
 * 6. Manejo de distractores en Fase 4 (cangrejo ermitaño, medusa de cristal).
 * 7. Dinámica de bienestar marino (eco-salud 60-100%) y scoring (+15 acierto, +20 bonus ronda limpia).
 * 8. Progresión de fases y condición de victoria final de la estación.
 * 9. Ciclo de vida completo: pause, resume, stop y destroy.
 * 10. QA Seams completos para observabilidad e integración.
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
  AQUARIUM_SPECIES,
  STATES,
  OUTCOMES
} = await import('../app_estudiante/js/aquarium_game_model.js');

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

/**
 * Neuroaventura: Suite de Pruebas Deterministas - Estación 2 (Selva de los Animales)
 * Modelo neurocognitivo puro desacoplado del DOM para entrenamiento de
 * Memoria de Trabajo Auditiva Secuencial (Span Auditivo).
 *
 * Cubre:
 * 1. Seams e inyección determinista de Clock, RNG y Scheduler (GameModule).
 * 2. Las 3 configuraciones de nivel (span 2, 3, 4; poolSize 3, 5, 5; distractor ambiental en lvl 3).
 * 3. Generación determinista de secuencias y distractores usando this.random().
 * 4. Clasificación clínica y pedagógica de outcomes:
 *    - HIT (secuencia exacta en orden)
 *    - INTRUSION (elemento distractor ajeno)
 *    - INVERSION (elementos correctos en orden invertido o alterado)
 *    - REPETITION (repetición incorrecta del mismo elemento)
 *    - OMISSION (secuencia incompleta o vacía)
 * 5. Ciclo de vida: start, pause, resume, stop, destroy (idempotencia y limpieza de temporizadores).
 * 6. Progresión, puntuación lúdica, estrellas y desbloqueo de la Estación 3 en SessionState.
 * 7. QA Seam y simulación determinista sin timers reales.
 * 8. Telemetría de memoria de trabajo (createMemoryTrialEvent) compatible con esquema de exportación.
 */

import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.window = globalThis.window || globalThis;

await import('../app_estudiante/js/game_module.js');
await import('../app_estudiante/js/telemetry_engine.js');
await import('../app_estudiante/js/storage_repository.js');
await import('../app_estudiante/js/session_state.js');
const {
  AnimalsGameModel,
  ANIMALS,
  ANIMAL_KEYS,
  ANIMAL_LEVELS,
  STATES,
  OUTCOMES
} = await import('../app_estudiante/js/animals_game_model.js');

/**
 * Clock determinista para simular paso del tiempo.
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
 * RNG determinista programable.
 */
class DeterministicRNG {
  constructor(values = [0.1, 0.5, 0.9]) {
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
 * Scheduler síncrono controlado.
 */
class DeterministicScheduler {
  constructor() {
    this.frameId = 0;
  }
  requestFrame(callback) {
    this.frameId++;
    return this.frameId;
  }
  cancelFrame(id) {}
}

test('ESTACIÓN 2: Seams e instanciación con Clock, RNG y Scheduler inyectados', () => {
  const clock = new DeterministicClock(5000);
  const rng = new DeterministicRNG([0.2, 0.4]);
  const scheduler = new DeterministicScheduler();

  const model = new AnimalsGameModel({}, { clock, rng, scheduler });

  assert.equal(model.now(), 5000, 'Clock inyectado responde correctamente');
  assert.equal(model.random(), 0.2, 'RNG inyectado genera el primer valor programado');
  assert.equal(model.random(), 0.4, 'RNG inyectado genera el segundo valor');
  assert.equal(model.state, STATES.IDLE, 'Estado inicial debe ser IDLE');
  assert.equal(model.currentLevel, 1, 'Nivel inicial debe ser 1');
  assert.equal(model.isDestroyed, false, 'No debe estar destruido inicialmente');
});

test('ESTACIÓN 2: Las 3 configuraciones de nivel cumplen los parámetros clínicos especificados', () => {
  assert.equal(ANIMAL_LEVELS.length, 3, 'Deben existir exactamente 3 niveles para Estación 2');

  // Nivel 1: Selva Baja (Span 2, pool 3, 1 distractor, sin distractor ambiental)
  const lvl1 = ANIMAL_LEVELS[0];
  assert.equal(lvl1.level, 1);
  assert.equal(lvl1.span, 2, 'Nivel 1 debe tener span 2');
  assert.equal(lvl1.poolSize, 3, 'Nivel 1 debe tener 3 opciones (2 targets + 1 distractor)');
  assert.equal(lvl1.environmentalDistractor, false, 'Nivel 1 sin distractor ambiental');
  assert.equal(lvl1.roundsGoal, 2, 'Meta de 2 rondas correctas por nivel');

  // Nivel 2: Ecos de la Selva (Span 3, pool 5, 2 distractores)
  const lvl2 = ANIMAL_LEVELS[1];
  assert.equal(lvl2.level, 2);
  assert.equal(lvl2.span, 3, 'Nivel 2 debe tener span 3');
  assert.equal(lvl2.poolSize, 5, 'Nivel 2 debe tener 5 opciones (3 targets + 2 distractores)');
  assert.equal(lvl2.environmentalDistractor, false, 'Nivel 2 sin distractor ambiental');

  // Nivel 3: Coro Isleño (Span 4, pool 5, con distractor ambiental)
  const lvl3 = ANIMAL_LEVELS[2];
  assert.equal(lvl3.level, 3);
  assert.equal(lvl3.span, 4, 'Nivel 3 debe tener span 4');
  assert.equal(lvl3.poolSize, 5, 'Nivel 3 debe tener pool 5');
  assert.equal(lvl3.environmentalDistractor, true, 'Nivel 3 activa distractor suave de viento ambiental');
});

test('ESTACIÓN 2: setLevel() cambia de nivel con clamping válido y resetea estado de ronda', () => {
  const model = new AnimalsGameModel();

  model.setLevel(2);
  assert.equal(model.currentLevel, 2, 'setLevel(2) actualiza el nivel');
  assert.equal(model.levelConfig.span, 3, 'Configuración de span actualizada');

  model.setLevel(3);
  assert.equal(model.currentLevel, 3, 'setLevel(3) actualiza el nivel');
  assert.equal(model.levelConfig.environmentalDistractor, true);

  // Clamping de límites válidos (1 a 3)
  model.setLevel(0);
  assert.equal(model.currentLevel, 1, 'setLevel(0) aplica clamping a 1');

  model.setLevel(99);
  assert.equal(model.currentLevel, 3, 'setLevel(99) aplica clamping a 3');
});

test('ESTACIÓN 2: Generación determinista de secuencia y opciones mediante RNG', () => {
  // Con RNG determinista fijo, la secuencia debe ser 100% predecible
  const rng = new DeterministicRNG([0.0, 0.25, 0.5, 0.75, 0.99]);
  const model = new AnimalsGameModel({}, { rng });
  model.setLevel(1); // span 2, poolSize 3

  const trial = model.generateTrialData();
  assert.equal(trial.sequence.length, 2, 'Secuencia debe tener longitud 2 (span 1)');
  assert.equal(trial.choices.length, 3, 'Choices debe tener longitud 3 (poolSize 3)');

  // Todos los elementos de sequence deben estar incluidos en choices
  trial.sequence.forEach((item) => {
    assert.ok(trial.choices.includes(item), `Elemento ${item} de la secuencia debe estar en choices`);
  });

  // No debe haber elementos contiguos repetidos en la secuencia
  for (let i = 1; i < trial.sequence.length; i++) {
    assert.notEqual(trial.sequence[i], trial.sequence[i - 1], 'No debe haber animales contiguos idénticos');
  }
});

test('ESTACIÓN 2: Clasificación de Outcomes - HIT (Acierto Secuencial Exacto)', () => {
  const model = new AnimalsGameModel();
  const target = ['toucan', 'monkey'];
  const user = ['toucan', 'monkey'];

  const outcome = model.classifyOutcome(target, user);
  assert.equal(outcome, OUTCOMES.HIT, 'Coincidencia exacta de orden debe clasificarse como HIT');
});

test('ESTACIÓN 2: Clasificación de Outcomes - INTRUSION (Elemento Distractor Ajeno)', () => {
  const model = new AnimalsGameModel();
  const target = ['toucan', 'monkey'];
  const user = ['toucan', 'frog']; // 'frog' no estaba en el target

  const outcome = model.classifyOutcome(target, user);
  assert.equal(outcome, OUTCOMES.INTRUSION, 'Contener un elemento no presentado debe ser INTRUSION');
});

test('ESTACIÓN 2: Clasificación de Outcomes - INVERSION (Elementos Correctos en Orden Incorrecto)', () => {
  const model = new AnimalsGameModel();
  const target = ['toucan', 'monkey'];
  const user = ['monkey', 'toucan']; // orden invertido

  const outcome = model.classifyOutcome(target, user);
  assert.equal(outcome, OUTCOMES.INVERSION, 'Elementos correctos con orden alterado debe ser INVERSION');
});

test('ESTACIÓN 2: Clasificación de Outcomes - REPETITION (Duplicación Indebida)', () => {
  const model = new AnimalsGameModel();
  const target = ['toucan', 'monkey'];
  const user = ['toucan', 'toucan']; // el usuario repitió el tucán

  const outcome = model.classifyOutcome(target, user);
  assert.equal(outcome, OUTCOMES.REPETITION, 'Duplicar un animal debe clasificarse como REPETITION');
});

test('ESTACIÓN 2: Clasificación de Outcomes - OMISSION (Secuencia Incompleta o Vacía)', () => {
  const model = new AnimalsGameModel();
  const target = ['toucan', 'monkey', 'frog'];

  assert.equal(model.classifyOutcome(target, []), OUTCOMES.OMISSION, 'Arreglo vacío es OMISSION');
  assert.equal(model.classifyOutcome(target, ['toucan']), OUTCOMES.OMISSION, 'Menos elementos que el span es OMISSION');
});

test('ESTACIÓN 2: Interacción con casillas - selectAnimal, removeSlot y clearSlots', () => {
  const model = new AnimalsGameModel();
  model.setLevel(1); // span 2
  model.state = STATES.RECALL;
  model.availableChoices = ['toucan', 'monkey', 'frog'];

  // Seleccionar animal 1
  assert.equal(model.selectAnimal('toucan'), true);
  assert.deepEqual(model.userSelection, ['toucan']);

  // Seleccionar animal 2
  assert.equal(model.selectAnimal('monkey'), true);
  // Al llenar el span (2 elementos), se evalúa automáticamente la selección
  assert.equal(model.state, STATES.FEEDBACK, 'Al completar span pasa a FEEDBACK');

  // Limpiar casillas
  model.state = STATES.RECALL;
  model.userSelection = ['toucan'];
  model.clearSlots();
  assert.deepEqual(model.userSelection, [], 'clearSlots vacía la selección');

  // Retirar casilla individual
  model.userSelection = ['toucan', 'monkey'];
  model.removeSlot(0);
  assert.deepEqual(model.userSelection, ['monkey'], 'removeSlot retira la casilla indicada');
});

test('ESTACIÓN 2: Puntuación lúdica y racha de calma sostenida', () => {
  let latestScore = 0;
  const model = new AnimalsGameModel({
    onScoreChange: (s) => { latestScore = s; }
  });
  model.setLevel(1);
  model.roundsGoal = 5;
  model.qa.forceRecallPhase();
  model.presentedSequence = ['toucan', 'monkey'];

  // Ensayo 1: Acierto
  const res1 = model.submitSequence(['toucan', 'monkey']);
  assert.equal(res1.isSuccess, true);
  assert.equal(model.score, 10, 'Acierto otorga base de 10 puntos');
  assert.equal(latestScore, 10);
  assert.equal(model.roundsWon, 1);

  // Ensayo 2: Segundo acierto consecutivo (bonus de racha)
  model.qa.forceRecallPhase();
  model.presentedSequence = ['frog', 'jaguar'];
  const res2 = model.submitSequence(['frog', 'jaguar']);
  assert.equal(res2.isSuccess, true);
  assert.equal(model.score, 22, 'Segundo acierto otorga bonificación por racha (+2)');
  assert.equal(model.roundsWon, 2);
});

test('ESTACIÓN 2: Progresión de nivel y victoria completa (3 niveles)', () => {
  let levelCompletedCalled = false;
  let victoryCalled = false;

  const model = new AnimalsGameModel({
    onLevelComplete: () => { levelCompletedCalled = true; },
    onVictory: () => { victoryCalled = true; }
  });

  model.setLevel(1);
  model.roundsGoal = 1; // 1 ronda para completar nivel en prueba
  model.qa.forceRecallPhase();
  model.presentedSequence = ['toucan', 'monkey'];

  // Ganar Nivel 1
  model.submitSequence(['toucan', 'monkey']);
  model.qa.flushFeedback();
  assert.equal(levelCompletedCalled, true, 'Callback onLevelComplete disparado en nivel 1');
  assert.equal(model.state, STATES.LEVEL_COMPLETE);

  // Pasar a Nivel 3 y ganar
  levelCompletedCalled = false;
  model.setLevel(3);
  model.roundsGoal = 1;
  model.qa.forceRecallPhase();
  model.presentedSequence = ['toucan', 'monkey', 'frog', 'jaguar'];

  model.submitSequence(['toucan', 'monkey', 'frog', 'jaguar']);
  model.qa.flushFeedback();
  assert.equal(victoryCalled, true, 'Completar nivel 3 dispara onVictory');
  assert.equal(model.state, STATES.VICTORY);
});

test('ESTACIÓN 2: Pausa y reanudación congelan estado y cancelan temporizadores', () => {
  const clock = new DeterministicClock(1000);
  const model = new AnimalsGameModel({}, { clock });

  model.start();
  assert.equal(model.isRunning, true);
  assert.equal(model.isPaused, false);

  // Pausar
  model.pause();
  assert.equal(model.isPaused, true);
  assert.equal(model.selectAnimal('toucan'), false, 'No permite selección durante pausa');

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

test('ESTACIÓN 2: Integración con TelemetryEngine (createMemoryTrialEvent)', async () => {
  const trialEvent = window.TelemetryEngine.createMemoryTrialEvent({
    sessionId: 'SES_TEST_01',
    anonChildId: 'NINO_01',
    trialIndex: 1,
    level: 2,
    span: 3,
    presentedSequence: ['toucan', 'monkey', 'frog'],
    recalledSequence: ['toucan', 'monkey', 'frog'],
    outcome: OUTCOMES.HIT,
    onsetTimestamp: 2000,
    tapTimestamp: 3450,
    extraContext: { score: 20 }
  });

  assert.equal(trialEvent.game, 'ANIMALS_WM', 'Identificador de juego ANIMALS_WM');
  assert.equal(trialEvent.level, 2);
  assert.equal(trialEvent.span, 3);
  assert.equal(trialEvent.outcome, 'HIT');
  assert.equal(trialEvent.rawReactionTimeMs, 1450, 'TR = 3450 - 2000 = 1450 ms');
  assert.equal(trialEvent.stimulus, 'toucan-monkey-frog', 'Cadena stimulus formateada para CSV');
  assert.ok(trialEvent.eventId.startsWith('EVT_WM_'));

  // El almacenamiento y la exportación tienen pruebas aisladas propias; aquí
  // verificamos el contrato que el coordinador entrega al repositorio sin
  // depender del estado global compartido por el runner de pruebas.
  assert.equal(Array.isArray(trialEvent.presentedSequence), true);
  assert.equal(Array.isArray(trialEvent.recalledSequence), true);
  assert.equal(trialEvent.context.score, 20);
});

test('ESTACIÓN 2: Desbloqueo de Estación 3 en SessionState al completar nivel 3 de animales', () => {
  const SessionState = globalThis.SessionState || window.SessionState;
  const state = new SessionState();
  state.resetCircuit();

  assert.deepEqual(state.circuit.unlocked, [1], 'Inicialmente solo estación 1 desbloqueada');

  // Completar Estación 1
  state.recordGame1Completion({ hits: 15, commissions: 0, omissions: 0, score: 180, starsWon: 3 });
  assert.ok(state.circuit.unlocked.includes(2), 'Estación 2 desbloqueada tras Estación 1');
  assert.equal(state.circuit.unlocked.includes(3), false, 'Estación 3 aún bloqueada');

  // Registrar progreso en nivel 1 y 2 de animales
  state.recordAnimalLevelProgress(1, 30);
  assert.equal(state.circuit.unlocked.includes(3), false);

  state.recordAnimalLevelProgress(2, 60);
  assert.equal(state.circuit.unlocked.includes(3), false);

  // Completar nivel 3 de animales (o llamar recordGame2Completion)
  state.recordGame2Completion({ score: 90, starsWon: 3, maxSpan: 4, level: 3 });
  assert.ok(state.circuit.unlocked.includes(3), 'Estación 3 debe desbloquearse al completar Estación 2');
  assert.equal(state.canAccessGame(3), true, 'canAccessGame(3) debe retornar true');
});

test('ESTACIÓN 2: Modo de confirmación manual permite selección completa, retiro y sustitución sin evaluación prematura', () => {
  const clock = new DeterministicClock(2000);
  const rng = new DeterministicRNG([0.1, 0.4, 0.7, 0.2]);
  const model = new AnimalsGameModel({}, { clock, rng, manualConfirm: true });

  model.setLevel(1); // span 2
  model.qa.forceRecallPhase();
  model.presentedSequence = ['toucan', 'monkey'];
  model.availableChoices = ['toucan', 'monkey', 'frog'];

  assert.equal(model.qa.isManualConfirm(), true, 'Modo de confirmación manual debe estar activo');

  // 1. Seleccionar hasta completar el span (2 animales)
  assert.equal(model.selectAnimal('toucan'), true);
  clock.advance(350);
  assert.equal(model.selectAnimal('frog'), true);

  // No debe evaluarse automáticamente al llenar las casillas
  assert.equal(model.state, STATES.RECALL, 'Debe permanecer en RECALL al completar selección en modo manual');
  assert.deepEqual(model.userSelection, ['toucan', 'frog']);
  assert.equal(model.totalAttempts, 0, 'No debe registrar intento antes de confirmar');
  assert.equal(model.lastTrialOutcome, null, 'No debe existir resultado antes de confirmar');

  // 2. Retirar y sustituir selección antes de confirmar
  model.removeSlot(1);
  assert.deepEqual(model.userSelection, ['toucan'], 'Permite retirar casilla con selección completa previa');
  assert.equal(model.selectAnimal('jaguar'), true);
  assert.deepEqual(model.userSelection, ['toucan', 'jaguar']);

  // Sustitución directa mediante replaceSlot
  assert.equal(model.replaceSlot(1, 'monkey'), true, 'replaceSlot sustituye el animal antes de confirmar');
  assert.deepEqual(model.userSelection, ['toucan', 'monkey']);
  assert.equal(model.state, STATES.RECALL, 'Sigue en RECALL tras sustituir');

  // 3. Evaluar únicamente al confirmar explícitamente
  clock.advance(400);
  const result = model.confirmSelection();
  assert.ok(result, 'confirmSelection() devuelve el resultado del ensayo');
  assert.equal(result.isSuccess, true);
  assert.equal(result.outcome, OUTCOMES.HIT);
  assert.equal(model.totalAttempts, 1);
  assert.equal(model.state, STATES.FEEDBACK);

  model.destroy();
});

test('ESTACIÓN 2 (V02): Catálogo único de fauna exporta las 5 especies canónicas y metadatos completos', async () => {
  const { FAUNA_CATALOG, FAUNA_SPECIES_IDS } = await import('../app_estudiante/js/animals_fauna_catalog.js');
  assert.deepEqual(FAUNA_SPECIES_IDS, ['toucan', 'monkey', 'macaw', 'frog', 'jaguar']);
  assert.equal(ANIMALS, FAUNA_CATALOG, 'ANIMALS en AnimalsGameModel debe referenciar el catálogo único');

  const expectedScientific = {
    toucan: 'Ramphastos ambiguus',
    monkey: 'Alouatta palliata',
    macaw: 'Ara macao',
    frog: 'Agalychnis callidryas',
    jaguar: 'Panthera onca'
  };

  for (const id of FAUNA_SPECIES_IDS) {
    const entry = ANIMALS[id];
    assert.ok(entry, `Debe existir ${id} en el catálogo`);
    assert.equal(entry.scientific, expectedScientific[id], `Nombre científico exacto para ${id}`);
    assert.ok(entry.imagePath && entry.imagePath.startsWith('assets/fauna/'), `Ruta local de imagen válida para ${id}`);
    assert.ok(!entry.imagePath.endsWith('.svg'), `La imagen de ${id} no debe ser el SVG anterior`);
    assert.ok(entry.audioPath && entry.audioPath.startsWith('assets/audio/'), `Ruta local de audio válida para ${id}`);
    assert.ok(entry.description && entry.description.length > 10, `Descripción breve para ${id}`);
    assert.ok(entry.educationalFact && entry.educationalFact.length > 10, `Dato educativo para ${id}`);
    assert.ok(entry.imageLicense && entry.audioLicense, `Licencias registradas para ${id}`);
  }
});

test('ESTACIÓN 2 (V02): startRound({ sequence, choices }) aplica secuencia y opciones explícitas en Nivel 1 (2 objetivos + 1 distractor)', () => {
  const clock = new DeterministicClock(1000);
  const rng = new DeterministicRNG([0.2, 0.6, 0.8]);
  const model = new AnimalsGameModel({}, { clock, rng, manualConfirm: true });
  model.setLevel(1); // span 2, poolSize 3

  model.startRound({
    sequence: ['jaguar', 'frog'],
    choices: ['jaguar', 'frog', 'toucan']
  });

  assert.equal(model.state, STATES.LISTENING);
  assert.deepEqual(model.presentedSequence, ['jaguar', 'frog']);
  assert.deepEqual(model.availableChoices, ['jaguar', 'frog', 'toucan']);
  model.destroy();
});

test('ESTACIÓN 2 (V02): startRound({ sequence }) sin choices genera poolSize opciones incluyendo todos los objetivos', () => {
  const rng = new DeterministicRNG([0.1, 0.5, 0.9]);
  const model = new AnimalsGameModel({}, { rng, manualConfirm: true });
  model.setLevel(1); // span 2, poolSize 3

  model.startRound({
    sequence: ['macaw', 'monkey']
  });

  assert.deepEqual(model.presentedSequence, ['macaw', 'monkey']);
  assert.equal(model.availableChoices.length, 3, 'Nivel 1 debe generar 3 opciones en total');
  assert.ok(model.availableChoices.includes('macaw'));
  assert.ok(model.availableChoices.includes('monkey'));
  model.destroy();
});

test('ESTACIÓN 2 (V02): startRound({ sequence, choices }) valida longitud de span, especies válidas e inclusión de objetivos en choices', () => {
  const model = new AnimalsGameModel({}, { manualConfirm: true });
  model.setLevel(1); // span 2, poolSize 3

  // Longitud incorrecta de sequence
  assert.throws(() => {
    model.startRound({ sequence: ['toucan', 'monkey', 'frog'] });
  }, /Secuencia inválida/);

  // Especie inexistente
  assert.throws(() => {
    model.startRound({ sequence: ['toucan', 'dinosaur'] });
  }, /Especie inválida/);

  // Repetición contigua en sequence
  assert.throws(() => {
    model.startRound({ sequence: ['toucan', 'toucan'] });
  }, /repeticiones contiguas/);

  // Choices que no incluyen un animal objetivo de sequence
  assert.throws(() => {
    model.startRound({
      sequence: ['toucan', 'monkey'],
      choices: ['toucan', 'frog', 'jaguar']
    });
  }, /debe estar incluido en choices/);

  // Choices con longitud distinta a poolSize
  assert.throws(() => {
    model.startRound({
      sequence: ['toucan', 'monkey'],
      choices: ['toucan', 'monkey']
    });
  }, /Opciones inválidas/);

  model.destroy();
});


/**
 * Neuroaventura: E2E Integration Flow - Estación 2 (Selva de los Animales)
 *
 * Simula el flujo completo de un usuario escolar:
 * 1. Acceso desde el mapa tras desbloquear la estación 1 (Ballenas).
 * 2. Carga de la pantalla #screen-game-animals y sincronización del carné de explorador.
 * 3. Fase de escucha (tarjetas ocultas para evitar sesgo de memoria).
 * 4. Transición a fase de recuerdo (tarjetas y casillas visibles).
 * 5. Selección táctil simulada mediante eventos de puntero (PointerEvent / Click).
 * 6. Clasificación de ensayo (intento con error amable, corrección y acierto).
 * 7. Transición de niveles (Nivel 1 -> Nivel 2 -> Nivel 3).
 * 8. Victoria de la estación, persistencia en SessionState y desbloqueo de la Estación 3 en el mapa.
 * 9. Cascada de botón Atrás y modal de pausa.
 */

import test from 'node:test';
import assert from 'node:assert/strict';

// Mock del DOM mínimo necesario para simular el navegador
class MockElement {
  constructor(tagName = 'div', id = '') {
    this.tagName = tagName.toUpperCase();
    this.id = id;
    this.className = '';
    this.classList = {
      _classes: new Set(),
      add: (c) => this.classList._classes.add(c),
      remove: (c) => this.classList._classes.delete(c),
      contains: (c) => this.classList._classes.has(c)
    };
    this.style = {};
    this.children = [];
    this.innerHTML = '';
    this.textContent = '';
    this.innerText = '';
    this.attributes = {};
    this.listeners = {};
  }

  setAttribute(k, v) { this.attributes[k] = String(v); }
  getAttribute(k) { return this.attributes[k] || null; }

  addEventListener(evt, fn) {
    if (!this.listeners[evt]) this.listeners[evt] = [];
    this.listeners[evt].push(fn);
  }

  dispatchEvent(evt) {
    const type = typeof evt === 'string' ? evt : evt.type;
    const handlers = this.listeners[type] || [];
    for (const h of handlers) h(evt);
    return true;
  }

  click() {
    this.dispatchEvent({ type: 'click', pointerType: 'touch' });
  }

  appendChild(el) {
    this.children.push(el);
    return el;
  }
}

class MockDocument {
  constructor() {
    this.elements = new Map();
  }

  createElement(tag) {
    return new MockElement(tag);
  }

  getElementById(id) {
    if (!this.elements.has(id)) {
      this.elements.set(id, new MockElement('div', id));
    }
    return this.elements.get(id);
  }

  querySelector(sel) {
    if (sel.startsWith('#')) return this.getElementById(sel.slice(1));
    return new MockElement('div');
  }

  querySelectorAll(sel) {
    return [];
  }
}

globalThis.window = globalThis.window || globalThis;
globalThis.document = new MockDocument();

// Mock AudioEngine
globalThis.window.audioEngine = {
  playToucanCall: () => {},
  playMonkeyCall: () => {},
  playDolphinCall: () => {},
  playJaguarRoar: () => {},
  playBoobyCall: () => {},
  playAnimalSound: () => {},
  startWindDistractor: () => {},
  stopWindDistractor: () => {},
  playSequenceStep: () => {},
  playSequenceCorrect: () => {},
  playSequenceGentleError: () => {},
  playVictoryFanfare: () => {},
  playButtonTap: () => {},
  playMildAlert: () => {}
};

await import('../app_estudiante/js/game_module.js');
await import('../app_estudiante/js/telemetry_engine.js');
await import('../app_estudiante/js/storage_repository.js');
await import('../app_estudiante/js/session_state.js');
const {
  AnimalsGameModel,
  STATES,
  OUTCOMES
} = await import('../app_estudiante/js/animals_game_model.js');

const {
  startAnimalsGameSession,
  stopAnimalsGameSession,
  pauseAnimalsGame,
  resumeAnimalsGame,
  getAnimalsGame,
  getAnimalsGameQA,
  initAnimalsGameControls
} = await import('../app_estudiante/js/animals_game_coordinator.js');

test('E2E FLOW: Inicialización y flujo completo de la Estación 2', () => {
  // 1. Configurar estado de sesión del estudiante
  if (!window.StorageRepository) {
    window.StorageRepository = globalThis.StorageRepository;
  }
  const SessionState = globalThis.SessionState || window.SessionState;
  const state = new SessionState();
  state.resetCircuit();
  window.sessionState = state;
  state.setStudent('NINO_01');

  // Inicialmente Estación 2 bloqueada
  assert.equal(state.canAccessGame(2), false);

  // Completar Ballenas (Estación 1)
  state.recordGame1Completion({ hits: 15, commissions: 0, omissions: 0, score: 200, starsWon: 3 });
  assert.equal(state.canAccessGame(2), true, 'Estación 2 debe estar desbloqueada tras completar Ballenas');
  assert.equal(state.canAccessGame(3), false, 'Estación 3 debe estar bloqueada');

  // 2. Inicializar controles y arrancar sesión de la Estación 2
  let targetScreen = null;
  initAnimalsGameControls({
    showScreen: (s) => { targetScreen = s; }
  });

  startAnimalsGameSession(1);
  const game = getAnimalsGame();
  assert.ok(game, 'Instancia de juego creada');
  assert.equal(game.currentLevel, 1);
  assert.equal(game.isRunning, true);

  // 3. Simular fase de recuerdo forzada para test determinista
  const qa = getAnimalsGameQA();
  assert.ok(qa, 'QA seam disponible');
  qa.forceRecallPhase();
  assert.equal(qa.getState(), STATES.RECALL);

  const presented = qa.getPresentedSequence();
  assert.equal(presented.length, 2, 'Nivel 1 presenta span 2');

  // 4. Simular selección de usuario con intento fallido amable (Inversión)
  const inverted = [presented[1], presented[0]];
  const wrongResult = qa.submitTestSequence(inverted);
  assert.equal(wrongResult.isSuccess, false);
  assert.equal(wrongResult.outcome, OUTCOMES.INVERSION, 'Clasifica correctamente inversión de orden');

  // 5. Simular selección correcta (HIT)
  qa.forceRecallPhase();
  const correctResult = qa.submitTestSequence(presented);
  assert.equal(correctResult.isSuccess, true);
  assert.equal(correctResult.outcome, OUTCOMES.HIT);

  // 6. Pausar y reanudar
  pauseAnimalsGame();
  assert.equal(game.isPaused, true);
  resumeAnimalsGame();
  assert.equal(game.isPaused, false);

  // 7. Simular avance y completación de todos los niveles hasta victoria
  qa.forceRecallPhase();
  qa.submitTestSequence(qa.getPresentedSequence());

  // Simular registro de victoria de juego 2
  state.recordGame2Completion({
    score: 90,
    starsWon: 3,
    maxSpan: 4,
    level: 3
  });

  assert.equal(state.hasCompletedAnimalLevel3(), true);
  assert.equal(state.canAccessGame(3), true, 'Estación 3 debe estar desbloqueada en el circuito');

  // 8. Detener sesión limpia
  stopAnimalsGameSession();
  assert.equal(game.isRunning, false);
});

const {
  openVoluntaryChallengePrompt,
  acceptVoluntaryChallenge,
  returnToTrailFromRecall,
  getPendingChallengeTarget
} = await import('../app_estudiante/js/animals_game_coordinator.js');

test('E2E FLOW: Selección completa en Cuaderno de Campo espera al botón Confirmar Orden y permite sustituir casillas', () => {
  initAnimalsGameControls();
  startAnimalsGameSession(1);
  const game = getAnimalsGame();
  const qa = getAnimalsGameQA();

  qa.forceRecallPhase();
  game.presentedSequence = ['toucan', 'monkey'];
  game.availableChoices = ['toucan', 'monkey', 'frog'];

  // Seleccionar hasta completar el span (2 animales)
  game.selectAnimal('toucan');
  game.selectAnimal('frog');

  const btnConfirm = document.getElementById('btnAnimalsConfirmOrder');
  assert.equal(game.state, STATES.RECALL, 'No debe evaluar prematuramente al llenar las casillas');
  assert.equal(game.totalAttempts, 0, 'Cero evaluaciones antes de pulsar Confirmar Orden');
  assert.equal(btnConfirm.disabled, false, 'El botón Confirmar Orden debe habilitarse al completar la selección');

  // Sustituir la segunda casilla antes de confirmar
  game.removeSlot(1);
  assert.equal(btnConfirm.disabled, true, 'El botón Confirmar Orden se deshabilita al retirar una casilla');
  game.selectAnimal('monkey');
  assert.equal(btnConfirm.disabled, false, 'El botón Confirmar Orden vuelve a habilitarse al completar');
  assert.deepEqual(game.userSelection, ['toucan', 'monkey']);

  // Pulsar Confirmar Orden ejecuta la evaluación
  btnConfirm.click();
  assert.equal(game.totalAttempts, 1, 'La evaluación ocurre exactamente al pulsar Confirmar Orden');
  assert.equal(qa.getLastTrialOutcome().outcome, OUTCOMES.HIT);

  stopAnimalsGameSession();
});

test('E2E FLOW: Permanencia en fase de corrección tras respuesta equivocada incluso después de 1,5 segundos', async () => {
  initAnimalsGameControls();
  startAnimalsGameSession(1);
  const game = getAnimalsGame();
  const qa = getAnimalsGameQA();

  qa.forceRecallPhase();
  game.presentedSequence = ['toucan', 'monkey'];
  game.availableChoices = ['toucan', 'monkey', 'frog'];

  // Seleccionar orden invertido y pulsar Confirmar Orden
  game.selectAnimal('monkey');
  game.selectAnimal('toucan');
  const btnConfirm = document.getElementById('btnAnimalsConfirmOrder');
  btnConfirm.click();

  assert.equal(qa.getLastTrialOutcome().isSuccess, false);
  assert.equal(qa.getLastTrialOutcome().outcome, OUTCOMES.INVERSION);
  assert.equal(game.state, STATES.RECALL, 'Debe mantenerse en RECALL tras error');

  // Esperar más de 1,5 segundos (1600 ms) para comprobar que ningún temporizador cierre o reinicie la ronda
  await new Promise((resolve) => setTimeout(resolve, 1600));

  const recallStage = document.getElementById('animalsRecallStage');
  assert.equal(game.state, STATES.RECALL, 'Sigue en fase de corrección (RECALL) después de 1,6 segundos');
  assert.deepEqual(game.presentedSequence, ['toucan', 'monkey'], 'Conserva la misma secuencia objetivo para corrección o re-escucha');
  assert.equal(recallStage.classList.contains('show'), true, 'El Cuaderno de Campo permanece visible');
  assert.equal(recallStage.classList.contains('is-correcting'), true, 'Mantiene el estado visual de corrección');

  // Corregir respuesta y confirmar con éxito
  game.clearSlots();
  game.selectAnimal('toucan');
  game.selectAnimal('monkey');
  btnConfirm.click();
  assert.equal(qa.getLastTrialOutcome().isSuccess, true);

  stopAnimalsGameSession();
});

test('E2E FLOW: Conservación de estado y ausencia de transiciones tardías al volver al sendero', async () => {
  initAnimalsGameControls();
  startAnimalsGameSession(2);
  const game = getAnimalsGame();
  const qa = getAnimalsGameQA();

  // Configurar progreso parcial en Nivel 2
  qa.forceRecallPhase();
  const seq1 = qa.getPresentedSequence();
  qa.submitTestSequence(seq1); // Gana 1 de 2 rondas (+10 pts)

  assert.equal(game.currentLevel, 2);
  assert.equal(game.roundsWon, 1);
  assert.equal(game.score, 10);

  // Iniciar segunda ronda y volver inmediatamente al sendero antes de que venzan temporizadores
  game.startRound();
  assert.equal(game.state, STATES.LISTENING);

  returnToTrailFromRecall();
  assert.equal(game.state, STATES.IDLE, 'Al volver al sendero pasa a IDLE');

  // Esperar 1,6 segundos para verificar que ningún temporizador antiguo cambie la fase
  await new Promise((resolve) => setTimeout(resolve, 1600));

  const recallStage = document.getElementById('animalsRecallStage');
  assert.equal(game.state, STATES.IDLE, 'No ocurren transiciones tardías tras 1,6 segundos en el sendero');
  assert.equal(recallStage.classList.contains('show'), false, 'El Cuaderno de Campo sigue cerrado');
  assert.equal(game.currentLevel, 2, 'Conserva el nivel actual');
  assert.equal(game.roundsWon, 1, 'Conserva las rondas ganadas en el nivel');
  assert.equal(game.score, 10, 'Conserva la puntuación acumulada');

  stopAnimalsGameSession();
});

test('E2E FLOW: Correspondencia estricta entre el desafío voluntario anunciado y los estímulos generados', () => {
  initAnimalsGameControls();
  startAnimalsGameSession(1);
  const game = getAnimalsGame();

  // Nivel 1 (Span 2): anunciar encuentro con Jaguar, Rana y Tucán
  openVoluntaryChallengePrompt({
    type: 'encounter',
    primaryAnimalId: 'jaguar',
    label: 'Altar de Ruinas Antiguas',
    animals: ['jaguar', 'frog', 'toucan']
  });

  const announcedLvl1 = getPendingChallengeTarget();
  assert.ok(announcedLvl1, 'Objetivo de desafío voluntario registrado');
  assert.deepEqual(announcedLvl1.animals, ['jaguar', 'frog', 'toucan']);

  acceptVoluntaryChallenge();

  assert.equal(game.presentedSequence.length, 2);
  assert.ok(
    game.presentedSequence.includes('jaguar'),
    'El animal principal anunciado (jaguar) debe formar parte de la secuencia'
  );
  for (const stim of game.presentedSequence) {
    assert.ok(
      announcedLvl1.animals.includes(stim),
      `El estímulo generado (${stim}) debe pertenecer al conjunto anunciado (${announcedLvl1.animals.join(', ')})`
    );
  }
  for (const announced of announcedLvl1.animals) {
    assert.ok(
      game.availableChoices.includes(announced),
      `El animal anunciado (${announced}) debe estar presente en las opciones del Cuaderno de Campo`
    );
  }

  // Nivel 2 (Span 3): anunciar encuentro específico de 3 especies
  game.setLevel(2);
  openVoluntaryChallengePrompt({
    type: 'encounter',
    primaryAnimalId: 'macaw',
    label: 'Mirador del Dosel',
    animals: ['macaw', 'monkey', 'frog']
  });
  const announcedLvl2 = getPendingChallengeTarget();
  acceptVoluntaryChallenge();

  assert.equal(game.presentedSequence.length, 3);
  assert.deepEqual(
    [...game.presentedSequence].sort(),
    ['frog', 'macaw', 'monkey'],
    'En Nivel 2 (Span 3), los 3 animales que cantan coinciden exactamente con los 3 anunciados'
  );
  for (const stim of game.presentedSequence) {
    assert.ok(announcedLvl2.animals.includes(stim));
  }

  stopAnimalsGameSession();
});

test('E2E FLOW: Funcionamiento completo de las transiciones entre niveles (Nivel 1 -> 2 -> 3 -> Victoria)', () => {
  initAnimalsGameControls();
  startAnimalsGameSession(1);
  const game = getAnimalsGame();
  const qa = getAnimalsGameQA();
  const btnNextLevel = document.getElementById('btnAnimalsNextLevel');
  const lvlModal = document.getElementById('modalAnimalsLevelComplete');
  const vicModal = document.getElementById('modalAnimalsVictory');

  // Superar Nivel 1 (2 rondas de Span 2)
  for (let r = 0; r < 2; r++) {
    qa.forceRecallPhase();
    qa.submitTestSequence(qa.getPresentedSequence());
  }
  qa.flushFeedback();
  assert.equal(game.state, STATES.LEVEL_COMPLETE, 'Nivel 1 completado');
  assert.equal(lvlModal.classList.contains('show'), true, 'Modal de nivel superado visible tras Nivel 1');

  // Transición a Nivel 2 mediante botón Siguiente Nivel
  btnNextLevel.click();
  assert.equal(lvlModal.classList.contains('show'), false, 'Modal de nivel superado se cierra al avanzar');
  assert.equal(game.currentLevel, 2, 'Avanza a Nivel 2');
  assert.equal(game.levelConfig.span, 3, 'Nivel 2 configura Span 3');
  assert.equal(game.roundsWon, 0, 'Reinicia contador de rondas para Nivel 2');

  // Superar Nivel 2 (2 rondas de Span 3)
  for (let r = 0; r < 2; r++) {
    qa.forceRecallPhase();
    qa.submitTestSequence(qa.getPresentedSequence());
  }
  qa.flushFeedback();
  assert.equal(game.state, STATES.LEVEL_COMPLETE, 'Nivel 2 completado');
  assert.equal(lvlModal.classList.contains('show'), true, 'Modal de nivel superado visible tras Nivel 2');

  // Transición a Nivel 3 mediante botón Siguiente Nivel
  btnNextLevel.click();
  assert.equal(game.currentLevel, 3, 'Avanza a Nivel 3');
  assert.equal(game.levelConfig.span, 4, 'Nivel 3 configura Span 4');
  assert.equal(game.levelConfig.environmentalDistractor, true, 'Nivel 3 activa distractor ambiental');

  // Superar Nivel 3 (2 rondas de Span 4) -> Victoria final
  for (let r = 0; r < 2; r++) {
    qa.forceRecallPhase();
    qa.submitTestSequence(qa.getPresentedSequence());
  }
  qa.flushFeedback();
  assert.equal(game.state, STATES.VICTORY, 'Al superar Nivel 3 alcanza estado VICTORY');
  assert.equal(vicModal.classList.contains('show'), true, 'Modal de victoria final visible');
  assert.equal(window.sessionState.canAccessGame(3), true, 'Estación 3 desbloqueada tras victoria en Nivel 3');

  stopAnimalsGameSession();
});

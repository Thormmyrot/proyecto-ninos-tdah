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
      contains: (c) => this.classList._classes.has(c),
      toggle: (c, force) => {
        if (typeof force !== 'undefined') {
          if (force) this.classList._classes.add(c);
          else this.classList._classes.delete(c);
          return force;
        }
        if (this.classList._classes.has(c)) {
          this.classList._classes.delete(c);
          return false;
        }
        this.classList._classes.add(c);
        return true;
      }
    };
    this.dataset = {};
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
function createMockAudioEngine() {
  return {
    simulateAudioFailure: false,
    loadFaunaBuffer: async (animalId) => {
      if (globalThis.window?.audioEngine?.simulateAudioFailure) return null;
      return { duration: 1.25, numberOfChannels: 1, sampleRate: 44100 };
    },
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
}
globalThis.window.audioEngine = createMockAudioEngine();
test.beforeEach(() => {
  globalThis.window.audioEngine = createMockAudioEngine();
});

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
  FLOW_STAGES,
  openVoluntaryChallengePrompt,
  acceptVoluntaryChallenge,
  returnToTrailFromRecall,
  getPendingChallengeTarget,
  getFieldSigns,
  getCompletedFieldSignsCount,
  isFieldGuideComplete,
  isGateOpen,
  isGateCrossed,
  getCurrentFlowStage,
  openFieldSignModal,
  closeFieldSignModal,
  playFieldSignRealAudio,
  handleGateCrossed,
  handleEncounterTrigger
} = await import('../app_estudiante/js/animals_game_coordinator.js');
const { JungleCanvasEngine } = await import('../app_estudiante/js/jungle_canvas_engine.js');
const { FAUNA_CATALOG, FAUNA_SPECIES_IDS } = await import('../app_estudiante/js/animals_fauna_catalog.js');
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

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

test('E2E FLOW: Correspondencia estricta entre el desafío voluntario anunciado y los estímulos generados', async () => {
  initAnimalsGameControls();
  startAnimalsGameSession(1);
  const game = getAnimalsGame();

  // Completar primero los 5 letreros del corredor y cruzar la puerta física hacia el Nivel 1
  for (const sign of getFieldSigns()) {
    openFieldSignModal(sign);
    await playFieldSignRealAudio(sign);
    closeFieldSignModal();
  }
  assert.equal(isGateOpen(), true);
  assert.equal(handleGateCrossed(), true);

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

test('E2E FLOW (V02 - PUERTA): 0/5, 4/5 y 5/5 sin sonido NO abren la puerta; ningún temporizador la abre', async () => {
  initAnimalsGameControls();
  startAnimalsGameSession(1);

  const signs = getFieldSigns();
  assert.equal(signs.length, 5, 'Deben existir exactamente 5 letreros en el corredor');

  // Caso 1: 0/5 completados -> puerta cerrada
  assert.equal(getCompletedFieldSignsCount(), 0);
  assert.equal(isFieldGuideComplete(), false);
  assert.equal(isGateOpen(), false);
  assert.equal(handleGateCrossed(), false, 'No permite cruzar la puerta con 0/5');
  assert.equal(document.getElementById('hudAnimalsGoalProgress').textContent, '📖 Guía: 0 / 5');

  // Caso 2: 5/5 con información consultada pero SIN reproducir sonido -> puerta sigue cerrada
  for (const s of signs) {
    openFieldSignModal(s);
    closeFieldSignModal();
  }
  assert.equal(signs.every((s) => s.infoConsulted === true), true, 'Las 5 fichas fueron consultadas');
  assert.equal(signs.every((s) => s.soundPlayed === false), true, 'Ningún sonido fue reproducido aún');
  assert.equal(isFieldGuideComplete(), false, '5/5 infoConsulted sin soundPlayed NO completa la guía');
  assert.equal(isGateOpen(), false, 'La puerta permanece cerrada sin los 5 sonidos reales');

  // Caso 3: 4/5 completos (info + sonido) y el 5º solo con info -> puerta sigue cerrada
  for (let i = 0; i < 4; i++) {
    openFieldSignModal(signs[i]);
    const ok = await playFieldSignRealAudio(signs[i]);
    assert.equal(ok, true);
    closeFieldSignModal();
  }
  assert.equal(getCompletedFieldSignsCount(), 4);
  assert.equal(isFieldGuideComplete(), false, 'Con 4/5 completos la guía sigue incompleta');
  assert.equal(isGateOpen(), false, 'Con 4/5 la puerta sigue cerrada');
  assert.equal(document.getElementById('hudAnimalsGoalProgress').textContent, '📖 Guía: 4 / 5');

  // Verificar que ningún temporizador abre la puerta tras esperar
  await new Promise((r) => setTimeout(r, 350));
  assert.equal(isGateOpen(), false, 'La puerta NUNCA se abre por temporizador');

  stopAnimalsGameSession();
});

test('E2E FLOW (V02 - PUERTA): Idempotencia de modal y fallo de audio real impide marcar soundPlayed = true', async () => {
  initAnimalsGameControls();
  startAnimalsGameSession(1);

  const signs = getFieldSigns();

  // Abrir y cerrar 3 veces el mismo letrero sin reproducir sonido es idempotente
  for (let k = 0; k < 3; k++) {
    openFieldSignModal(signs[0]);
    closeFieldSignModal();
  }
  assert.equal(signs[0].infoConsulted, true);
  assert.equal(signs[0].soundPlayed, false);
  assert.equal(signs[0].completed, false);
  assert.equal(getCompletedFieldSignsCount(), 0);

  // Completar 4 letreros y simular fallo de carga de audio real en el 5º (jaguar)
  for (let i = 0; i < 4; i++) {
    openFieldSignModal(signs[i]);
    await playFieldSignRealAudio(signs[i]);
    closeFieldSignModal();
  }

  window.audioEngine.simulateAudioFailure = true;
  openFieldSignModal(signs[4]);
  const failedPlay = await playFieldSignRealAudio(signs[4]);
  assert.equal(failedPlay, false, 'Si falla la carga del audio real, retorna false');
  assert.equal(signs[4].soundPlayed, false, 'No debe marcar soundPlayed = true cuando falla el audio real');
  assert.equal(signs[4].completed, false);
  assert.equal(isGateOpen(), false, 'La puerta NO se abre si falla un audio real');
  const errBanner = document.getElementById('faunaModalAudioError');
  assert.equal(errBanner.style.display, 'block', 'Muestra aviso amigable permitiendo reintentar');

  // Restaurar disponibilidad de audio y reintentar el 5º letrero -> ahora completa 5/5 y abre la puerta
  window.audioEngine.simulateAudioFailure = false;
  const retryPlay = await playFieldSignRealAudio(signs[4]);
  assert.equal(retryPlay, true, 'El reintento con audio real disponible tiene éxito');
  assert.equal(signs[4].soundPlayed, true);
  assert.equal(signs[4].completed, true);
  assert.equal(isFieldGuideComplete(), true);
  assert.equal(isGateOpen(), true, 'Con 5/5 (infoConsulted && soundPlayed) se abre la puerta');
  assert.equal(getCurrentFlowStage(), FLOW_STAGES.GATE_OPEN);
  assert.equal(document.getElementById('hudAnimalsGoalProgress').textContent, '📖 Guía: 5 / 5');

  stopAnimalsGameSession();
});

test('E2E FLOW (V02 - PUERTA): Bloqueo estricto de desafíos antes de cruzar la puerta y activación de Nivel 1 al cruzarla físicamente', async () => {
  initAnimalsGameControls();
  startAnimalsGameSession(1);

  // Intentar iniciar un desafío antes de cruzar la puerta debe bloquearse
  const blockedEncounter = handleEncounterTrigger({
    id: 'enc_1',
    x: 960,
    y: 420,
    animals: ['toucan', 'monkey', 'frog'],
    completed: false
  });
  assert.equal(blockedEncounter, false, 'handleEncounterTrigger debe bloquearse antes de cruzar la puerta');
  assert.equal(
    openVoluntaryChallengePrompt({
      type: 'encounter',
      primaryAnimalId: 'toucan',
      animals: ['toucan', 'monkey', 'frog']
    }),
    false,
    'openVoluntaryChallengePrompt debe bloquearse antes de cruzar la puerta'
  );
  assert.equal(acceptVoluntaryChallenge(), false, 'acceptVoluntaryChallenge debe bloquearse antes de cruzar la puerta');

  // Completar 5/5 letreros -> Puerta se abre (GATE_OPEN), pero aún NO se ha cruzado físicamente
  for (const s of getFieldSigns()) {
    openFieldSignModal(s);
    await playFieldSignRealAudio(s);
    closeFieldSignModal();
  }
  assert.equal(isGateOpen(), true);
  assert.equal(isGateCrossed(), false);
  assert.equal(getCurrentFlowStage(), FLOW_STAGES.GATE_OPEN);

  // Antes de cruzar físicamente la puerta, los desafíos siguen bloqueados
  assert.equal(acceptVoluntaryChallenge(), false, 'Incluso con puerta abierta, debe cruzarse físicamente antes de iniciar desafíos');

  // Cruzar físicamente la puerta -> activa LEVEL1_EXPLORATION y desbloquea los desafíos del Nivel 1
  const crossed = handleGateCrossed();
  assert.equal(crossed, true);
  assert.equal(isGateCrossed(), true);
  assert.equal(getCurrentFlowStage(), FLOW_STAGES.LEVEL1_EXPLORATION);
  assert.equal(document.getElementById('hudAnimalsGoalProgress').textContent, '🎵 Desafíos: 0 / 2');

  // Ahora sí permite abrir y aceptar un desafío de 3 animales en Nivel 1
  openVoluntaryChallengePrompt({
    type: 'encounter',
    primaryAnimalId: 'toucan',
    label: 'Claro de Ceibos',
    animals: ['toucan', 'monkey', 'frog']
  });
  assert.equal(getCurrentFlowStage(), FLOW_STAGES.CHALLENGE_PROMPT);
  assert.equal(acceptVoluntaryChallenge(), true);
  assert.equal(getCurrentFlowStage(), FLOW_STAGES.CHALLENGE_ACTIVE);
  assert.equal(getAnimalsGame().availableChoices.length, 3, 'El desafío en Nivel 1 presenta exactamente 3 animales (2 objetivos + 1 distractor)');

  stopAnimalsGameSession();
});

test('E2E FLOW (V02 - CORREDOR Y PROXIMIDAD): Caminar cerca de los letreros NO abre el modal automáticamente y la puerta cerrada bloquea x > 820', () => {
  const mockCtx = {
    save: () => {},
    restore: () => {},
    clearRect: () => {},
    translate: () => {},
    scale: () => {},
    rotate: () => {},
    beginPath: () => {},
    closePath: () => {},
    moveTo: () => {},
    lineTo: () => {},
    bezierCurveTo: () => {},
    quadraticCurveTo: () => {},
    arc: () => {},
    ellipse: () => {},
    rect: () => {},
    roundRect: () => {},
    fillRect: () => {},
    strokeRect: () => {},
    fill: () => {},
    stroke: () => {},
    clip: () => {},
    fillText: () => {},
    setLineDash: () => {},
    drawImage: () => {},
    createLinearGradient: () => ({ addColorStop: () => {} }),
    createRadialGradient: () => ({ addColorStop: () => {} })
  };
  const fakeCanvas = {
    width: 960,
    height: 540,
    clientWidth: 960,
    clientHeight: 540,
    getContext: () => mockCtx,
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 960, height: 540 }),
    addEventListener: () => {},
    removeEventListener: () => {}
  };

  let signSelectedCount = 0;
  let gateCrossedCalled = false;
  const engine = new JungleCanvasEngine(fakeCanvas, {
    onSignSelect: () => { signSelectedCount++; },
    onGateCrossed: () => { gateCrossedCalled = true; }
  });

  // 1. Acercar al jugador al primer letrero (x=310, y=382): solo activa isPlayerNear, NO abre modal automáticamente
  engine.player.x = 310;
  engine.player.y = 405;
  engine.update(0.05);
  assert.equal(engine.fieldSigns[0].isPlayerNear, true, 'Detecta cercanía para mostrar aviso discreto');
  assert.equal(signSelectedCount, 0, 'Caminar cerca del letrero NUNCA abre el modal automáticamente');

  // 2. Intentar caminar más allá de la puerta cerrada (x = 820): colisión física lo impide
  assert.equal(engine.gate.isOpen, false);
  assert.equal(engine.isObstacleAt(820, 430, 12), true, 'La puerta cerrada bloquea físicamente el paso en x = 820');
  engine.player.x = 800;
  engine.player.y = 430;
  engine.setJoystickVector(1, 0);
  for (let step = 0; step < 30; step++) {
    engine.update(0.05);
  }
  assert.ok(engine.player.x < 820, `Con la puerta cerrada el jugador no puede cruzar x=820 (actual: ${engine.player.x})`);
  assert.equal(gateCrossedCalled, false);

  // 3. Abrir la puerta (5/5) y caminar a través de x = 820 -> cruza físicamente y dispara onGateCrossed
  engine.setGateOpen(true, 5);
  assert.equal(engine.isObstacleAt(820, 430, 12), false, 'Con la puerta abierta el vano central permite el paso');
  for (let step = 0; step < 30; step++) {
    engine.update(0.05);
  }
  assert.ok(engine.player.x > 820, `Con la puerta abierta el jugador cruza físicamente x=820 (actual: ${engine.player.x})`);
  assert.equal(gateCrossedCalled, true, 'Cruzar físicamente la puerta dispara onGateCrossed');

  engine.destroy();
});

test('E2E FLOW (V02 - RECURSOS): Existen las 5 fotografías en assets/fauna/, los 5 audios en assets/audio/ y FAUNA_MEDIA_LICENSES.md', () => {
  const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../app_estudiante');
  const licensePath = path.join(rootDir, 'assets/fauna/FAUNA_MEDIA_LICENSES.md');
  assert.equal(fs.existsSync(licensePath), true, 'Debe existir assets/fauna/FAUNA_MEDIA_LICENSES.md');
  const licenseText = fs.readFileSync(licensePath, 'utf-8');

  for (const id of FAUNA_SPECIES_IDS) {
    const sp = FAUNA_CATALOG[id];
    const imgFull = path.join(rootDir, sp.imagePath);
    const audioFull = path.join(rootDir, sp.audioPath);
    const mp3Full = path.join(rootDir, sp.audioMp3Path);

    assert.equal(fs.existsSync(imgFull), true, `Debe existir imagen local ${sp.imagePath}`);
    assert.ok(fs.statSync(imgFull).size > 1000, `La imagen ${sp.imagePath} no debe estar vacía`);

    assert.equal(fs.existsSync(audioFull), true, `Debe existir audio local ${sp.audioPath}`);
    assert.ok(fs.statSync(audioFull).size > 1000, `El audio ${sp.audioPath} no debe estar vacío`);

    assert.equal(fs.existsSync(mp3Full), true, `Debe existir audio MP3 local ${sp.audioMp3Path}`);
    assert.ok(fs.statSync(mp3Full).size > 1000, `El audio MP3 ${sp.audioMp3Path} no debe estar vacío`);

    assert.ok(licenseText.includes(sp.scientific), `FAUNA_MEDIA_LICENSES.md debe documentar ${sp.scientific}`);
  }
});

test('E2E FLOW (UX SENDEROS): Solo joystick, botón derecho de interacción y sendero sobre estanque caminable', async () => {
  const { JungleCanvasEngine } = await import('../app_estudiante/js/jungle_canvas_engine.js');
  const fakeCanvas = {
    width: 960,
    height: 540,
    style: {},
    getContext: () => ({
      save() {}, restore() {}, translate() {}, scale() {}, rotate() {},
      clearRect() {}, fillRect() {}, strokeRect() {}, beginPath() {}, closePath() {},
      moveTo() {}, lineTo() {}, bezierCurveTo() {}, quadraticCurveTo() {}, arc() {}, ellipse() {}, roundRect() {},
      fill() {}, stroke() {}, clip() {}, fillText() {}, drawImage() {}, setLineDash() {},
      createLinearGradient: () => ({ addColorStop() {} }),
      createRadialGradient: () => ({ addColorStop() {} })
    }),
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 960, height: 540 }),
    addEventListener() {},
    removeEventListener() {}
  };

  let triggeredSign = null;
  let triggeredEnc = null;
  const engine = new JungleCanvasEngine(fakeCanvas, {
    onSignSelect: (s) => { triggeredSign = s; },
    onEncounterTrigger: (e) => { triggeredEnc = e; }
  });
  engine.isRunning = true;

  // 1. Movimiento por click/tap en pantalla deshabilitado
  assert.equal(engine.onCanvasClick, undefined, 'No debe existir onCanvasClick para tap-to-move');

  // 2. Sendero sobre el estanque/laguna es caminable, mientras el agua fuera del sendero bloquea
  engine.setGateOpen(true, 5);
  engine.setGateCrossed(true);
  assert.equal(engine.isObstacleAt(2320, 1120, 12), false, 'El sendero dibujado sobre el estanque debe ser caminable');
  assert.equal(engine.isObstacleAt(2150, 1050, 12), true, 'El agua del estanque fuera del sendero debe seguir bloqueando');
  assert.equal(engine.isObstacleAt(1248, 220, 12), false, 'La entrada izquierda del puente debe ser caminable');
  assert.equal(engine.isObstacleAt(1522, 220, 12), false, 'La salida derecha del puente debe ser caminable');

  // 3. Interacción mediante botón derecho (triggerNearestInteraction) en letrero y desafío
  const sign0 = engine.fieldSigns[0];
  engine.player.x = sign0.x;
  engine.player.y = sign0.y;
  engine.update(0.016);
  assert.equal(engine.getNearInteractable()?.type, 'sign');
  assert.equal(engine.triggerNearestInteraction(), true);
  assert.equal(triggeredSign, sign0);

  const enc = { id: 'enc_test', x: 2280, y: 410, animals: ['toucan', 'monkey', 'frog'], completed: false };
  engine.setEncounters([enc]);
  engine.player.x = enc.x;
  engine.player.y = enc.y;
  engine.update(0.016);
  assert.equal(triggeredEnc, null, 'Acercarse al desafío NO lo abre automáticamente sin pulsar interactuar');
  assert.equal(engine.getNearInteractable()?.type, 'encounter');
  assert.equal(engine.triggerNearestInteraction(), true);
  assert.equal(triggeredEnc, enc);

  engine.destroy();
});


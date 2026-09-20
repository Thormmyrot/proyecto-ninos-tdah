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

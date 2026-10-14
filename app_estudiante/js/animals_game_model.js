/**
 * Neuroaventura: AnimalsGameModel (Estación 2 - Selva de los Animales)
 * Modelo neurocognitivo puro desacoplado del DOM para entrenamiento de
 * Memoria de Trabajo Auditiva y Memoria Secuencial (Span Auditivo).
 *
 * Integra el contrato GameModule con seams inyectables (Clock, RNG, Scheduler)
 * para garantizar pruebas unitarias 100% deterministas.
 */

import {
  GameModule,
  SystemClock,
  SystemRNG,
  SystemScheduler
} from './game_module.js';

export const ANIMALS = Object.freeze({
  toucan: { id: 'toucan', name: 'Tucán', emoji: '🦜', color: '#10b981' },
  monkey: { id: 'monkey', name: 'Mono', emoji: '🐒', color: '#f59e0b' },
  macaw: { id: 'macaw', name: 'Guacamayo', emoji: '🦜', color: '#ef4444' },
  frog: { id: 'frog', name: 'Rana', emoji: '🐸', color: '#06b6d4' },
  jaguar: { id: 'jaguar', name: 'Jaguar', emoji: '🐆', color: '#ec4899' }
});

export const ANIMAL_KEYS = Object.freeze(Object.keys(ANIMALS));

export const ANIMAL_LEVELS = Object.freeze([
  {
    level: 1,
    name: 'Primeros Cantos',
    badge: '🦜 Nivel 1',
    span: 2,
    poolSize: 3, // 2 targets + 1 distractor
    roundsGoal: 2,
    environmentalDistractor: false,
    retentionMs: 1500,
    stepDurationMs: 900,
    stepPauseMs: 400
  },
  {
    level: 2,
    name: 'Ecos de la Selva',
    badge: '🦜 Nivel 2',
    span: 3,
    poolSize: 5, // 3 targets + 2 distractors
    roundsGoal: 2,
    environmentalDistractor: false,
    retentionMs: 1500,
    stepDurationMs: 900,
    stepPauseMs: 400
  },
  {
    level: 3,
    name: 'Coro Isleño',
    badge: '🦜 Nivel 3',
    span: 4,
    poolSize: 5, // 4 targets + 1 distractor
    roundsGoal: 2,
    environmentalDistractor: true,
    retentionMs: 1500,
    stepDurationMs: 850,
    stepPauseMs: 350
  }
]);

export const STATES = Object.freeze({
  IDLE: 'IDLE',
  LISTENING: 'LISTENING',
  RETENTION: 'RETENTION',
  RECALL: 'RECALL',
  FEEDBACK: 'FEEDBACK',
  LEVEL_COMPLETE: 'LEVEL_COMPLETE',
  VICTORY: 'VICTORY'
});

export const OUTCOMES = Object.freeze({
  HIT: 'HIT',
  INTRUSION: 'INTRUSION',
  INVERSION: 'INVERSION',
  REPETITION: 'REPETITION',
  OMISSION: 'OMISSION'
});

export class AnimalsGameModel extends GameModule {
  /**
   * @param {Object} [callbacks]
   * @param {Function} [callbacks.onStateChange]
   * @param {Function} [callbacks.onListeningStep]
   * @param {Function} [callbacks.onRecallStart]
   * @param {Function} [callbacks.onSelectionChange]
   * @param {Function} [callbacks.onTrialFeedback]
   * @param {Function} [callbacks.onLevelComplete]
   * @param {Function} [callbacks.onVictory]
   * @param {Function} [callbacks.onScoreChange]
   * @param {Object} [options]
   * @param {SystemClock} [options.clock]
   * @param {SystemRNG} [options.rng]
   * @param {SystemScheduler} [options.scheduler]
   */
  constructor(callbacks = {}, options = {}) {
    super(options);
    this.callbacks = callbacks || {};

    this.currentLevel = 1;
    this.levelConfig = this.getLevelConfig(1);
    this.state = STATES.IDLE;

    this.score = 0;
    this.roundsWon = 0;
    this.roundsGoal = this.levelConfig.roundsGoal;
    this.totalAttempts = 0;
    this.streak = 0;

    this.presentedSequence = [];
    this.availableChoices = [];
    this.userSelection = [];

    this.listeningStepIndex = 0;
    this.listeningTimer = null;
    this.retentionTimer = null;
    this.feedbackTimer = null;

    this.onsetTimestamp = null;
    this.lastTrialOutcome = null;
    this.trialHistory = [];

    // QA Seam explícito (A-115 pattern)
    this.qa = Object.freeze({
      getState: () => this.state,
      getCurrentLevel: () => this.currentLevel,
      getLevelConfig: () => ({ ...this.levelConfig }),
      getPresentedSequence: () => [...this.presentedSequence],
      getAvailableChoices: () => [...this.availableChoices],
      getUserSelection: () => [...this.userSelection],
      getScore: () => this.score,
      getRoundsWon: () => this.roundsWon,
      getRoundsGoal: () => this.roundsGoal,
      setRoundsGoal: (n) => { this.roundsGoal = Number(n); },
      submitTestSequence: (seq) => this.submitSequence(seq),
      forceRecallPhase: () => {
        this._cancelAllTimers();
        this._enterRecallPhase();
      },
      flushFeedback: () => {
        if (this.feedbackTimer) {
          this.scheduler.clearTimeout(this.feedbackTimer);
          this.feedbackTimer = null;
        }
        this._handlePostFeedback(this.lastTrialOutcome ? this.lastTrialOutcome.isSuccess : false);
      },
      getLastTrialOutcome: () => this.lastTrialOutcome ? { ...this.lastTrialOutcome } : null,
      getTrialHistory: () => [...this.trialHistory]
    });
  }

  getLevelConfig(levelNumber) {
    const found = ANIMAL_LEVELS.find((l) => l.level === Number(levelNumber));
    return found || ANIMAL_LEVELS[0];
  }

  setLevel(levelNumber) {
    this._cancelAllTimers();
    this.currentLevel = Math.max(1, Math.min(3, Number(levelNumber) || 1));
    this.levelConfig = this.getLevelConfig(this.currentLevel);
    this.roundsGoal = this.levelConfig.roundsGoal;
    this.roundsWon = 0;
    this.presentedSequence = [];
    this.availableChoices = [];
    this.userSelection = [];
    this._setState(STATES.IDLE);
  }

  _setState(newState) {
    if (this.state === newState) return;
    this.state = newState;
    if (typeof this.callbacks.onStateChange === 'function') {
      this.callbacks.onStateChange(this.state, {
        level: this.currentLevel,
        roundsWon: this.roundsWon,
        roundsGoal: this.roundsGoal,
        score: this.score
      });
    }
  }

  _cancelAllTimers() {
    if (this.listeningTimer) {
      this.scheduler.clearTimeout(this.listeningTimer);
      this.listeningTimer = null;
    }
    if (this.retentionTimer) {
      this.scheduler.clearTimeout(this.retentionTimer);
      this.retentionTimer = null;
    }
    if (this.feedbackTimer) {
      this.scheduler.clearTimeout(this.feedbackTimer);
      this.feedbackTimer = null;
    }
  }

  /**
   * Genera de forma determinista la secuencia target y los distractores usando this.random().
   */
  generateTrialData() {
    const span = this.levelConfig.span;
    const poolSize = this.levelConfig.poolSize;

    // 1. Elegir secuencia de animales sin repetición dentro del mismo ensayo (para span <= total de especies)
    const seq = [];
    const allKeys = [...ANIMAL_KEYS];

    while (seq.length < span) {
      const remainingCandidates = allKeys.filter(
        (key) => !seq.includes(key)
      );
      const candidates = remainingCandidates.length > 0
        ? remainingCandidates
        : allKeys.filter((key) => key !== seq[seq.length - 1]);
      const randIdx = Math.floor(this.random() * candidates.length);
      seq.push(candidates[randIdx]);
    }

    // 2. Extraer los elementos únicos requeridos para la bandeja de opciones
    const uniqueTargets = Array.from(new Set(seq));
    const distractorCandidates = allKeys.filter((key) => !uniqueTargets.includes(key));

    // Desordenar candidatos a distractor
    for (let i = distractorCandidates.length - 1; i > 0; i--) {
      const j = Math.floor(this.random() * (i + 1));
      [distractorCandidates[i], distractorCandidates[j]] = [distractorCandidates[j], distractorCandidates[i]];
    }

    // Completar el pool hasta poolSize con distractores
    const pool = [...uniqueTargets];
    while (pool.length < poolSize && distractorCandidates.length > 0) {
      pool.push(distractorCandidates.pop());
    }

    // 3. Mezclar la bandeja de selección
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(this.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }

    return {
      sequence: seq,
      choices: pool
    };
  }

  /**
   * Inicia una ronda de presentación auditiva.
   */
  startRound() {
    if (this.isDestroyed || this.isPaused) return;

    this._cancelAllTimers();
    const trial = this.generateTrialData();
    this.presentedSequence = trial.sequence;
    this.availableChoices = trial.choices;
    this.userSelection = [];
    this.listeningStepIndex = 0;
    this.onsetTimestamp = null;
    this.lastTrialOutcome = null;

    this._setState(STATES.LISTENING);
    this._playNextListeningStep();
  }

  _playNextListeningStep() {
    if (this.isDestroyed || this.isPaused || this.state !== STATES.LISTENING) return;

    if (this.listeningStepIndex < this.presentedSequence.length) {
      const currentAnimalId = this.presentedSequence[this.listeningStepIndex];
      const stepIndex = this.listeningStepIndex;
      this.listeningStepIndex++;

      if (typeof this.callbacks.onListeningStep === 'function') {
        this.callbacks.onListeningStep({
          stepIndex,
          totalSteps: this.presentedSequence.length,
          animalId: currentAnimalId,
          animal: ANIMALS[currentAnimalId]
        });
      }

      // Tiempo que dura el sonido más la pausa antes del siguiente
      const delay = this.levelConfig.stepDurationMs + this.levelConfig.stepPauseMs;
      this.listeningTimer = this.scheduler.setTimeout(() => {
        this._playNextListeningStep();
      }, delay);
    } else {
      // Todos los sonidos terminaron: ingresar al intervalo de retención silenciosa
      this._enterRetentionPhase();
    }
  }

  _enterRetentionPhase() {
    this._setState(STATES.RETENTION);
    this.retentionTimer = this.scheduler.setTimeout(() => {
      this._enterRecallPhase();
    }, this.levelConfig.retentionMs);
  }

  _enterRecallPhase() {
    this.onsetTimestamp = this.now();
    this._setState(STATES.RECALL);
    if (typeof this.callbacks.onRecallStart === 'function') {
      this.callbacks.onRecallStart({
        span: this.levelConfig.span,
        choices: [...this.availableChoices],
        onsetTimestamp: this.onsetTimestamp
      });
    }
  }

  selectAnimal(animalId) {
    if (this.state !== STATES.RECALL || this.isPaused || this.isDestroyed) return false;
    if (this.userSelection.length >= this.levelConfig.span) return false;

    this.userSelection.push(animalId);

    if (typeof this.callbacks.onSelectionChange === 'function') {
      this.callbacks.onSelectionChange([...this.userSelection]);
    }

    // Auto-evaluar si se completaron todos los espacios del span
    if (this.userSelection.length === this.levelConfig.span) {
      this.submitSequence(this.userSelection);
    }

    return true;
  }

  removeSlot(index) {
    if (this.state !== STATES.RECALL || this.isPaused || this.isDestroyed) return;
    if (index >= 0 && index < this.userSelection.length) {
      this.userSelection.splice(index, 1);
      if (typeof this.callbacks.onSelectionChange === 'function') {
        this.callbacks.onSelectionChange([...this.userSelection]);
      }
    }
  }

  clearSlots() {
    if (this.state !== STATES.RECALL || this.isPaused || this.isDestroyed) return;
    this.userSelection = [];
    if (typeof this.callbacks.onSelectionChange === 'function') {
      this.callbacks.onSelectionChange([...this.userSelection]);
    }
  }

  /**
   * Clasifica rigurosamente el resultado neurocognitivo según Diamond/Barkley:
   * - HIT: coincidencia exacta y ordenada.
   * - INTRUSION: selección de un animal no presente en la secuencia original.
   * - INVERSION: animales correctos pero en orden invertido o alterado.
   * - REPETITION: repetición indebida de un estímulo.
   * - OMISSION: respuesta incompleta o tiempo agotado.
   */
  classifyOutcome(presented, recalled) {
    if (!presented || !recalled || recalled.length < presented.length) {
      return OUTCOMES.OMISSION;
    }

    // 1. Comprobar acierto exacto
    let exact = true;
    for (let i = 0; i < presented.length; i++) {
      if (presented[i] !== recalled[i]) {
        exact = false;
        break;
      }
    }
    if (exact && recalled.length === presented.length) return OUTCOMES.HIT;

    // 2. Comprobar intrusión (elemento no perteneciente al set target)
    const presentedSet = new Set(presented);
    for (const item of recalled) {
      if (!presentedSet.has(item)) {
        return OUTCOMES.INTRUSION;
      }
    }

    // 3. Comprobar repetición indebida
    const countInPresented = {};
    const countInRecalled = {};
    presented.forEach((x) => { countInPresented[x] = (countInPresented[x] || 0) + 1; });
    recalled.forEach((x) => { countInRecalled[x] = (countInRecalled[x] || 0) + 1; });

    let hasRepetition = false;
    for (const key of Object.keys(countInRecalled)) {
      if (countInRecalled[key] > (countInPresented[key] || 0)) {
        hasRepetition = true;
        break;
      }
    }
    if (hasRepetition) return OUTCOMES.REPETITION;

    // 4. Si contiene los mismos elementos pero en diferente orden: Inversión
    return OUTCOMES.INVERSION;
  }

  submitSequence(selection = null) {
    if (this.state !== STATES.RECALL && this.state !== STATES.IDLE) return null;

    const chosen = selection ? [...selection] : [...this.userSelection];
    const submitTimestamp = this.now();
    const rawTR = this.onsetTimestamp != null ? Math.max(0, Math.round(submitTimestamp - this.onsetTimestamp)) : 0;

    const outcome = this.classifyOutcome(this.presentedSequence, chosen);
    this.totalAttempts++;

    const isSuccess = outcome === OUTCOMES.HIT;
    if (isSuccess) {
      this.streak++;
      const streakBonus = this.streak >= 2 ? 2 : 0;
      this.score += 10 + streakBonus;
      this.roundsWon++;
    } else {
      this.streak = 0;
    }

    const trialResult = {
      level: this.currentLevel,
      span: this.levelConfig.span,
      presentedSequence: [...this.presentedSequence],
      recalledSequence: chosen,
      outcome,
      rawReactionTimeMs: rawTR,
      onsetTimestamp: this.onsetTimestamp,
      submitTimestamp,
      isSuccess,
      roundsWon: this.roundsWon,
      roundsGoal: this.roundsGoal,
      score: this.score
    };

    this.lastTrialOutcome = trialResult;
    this.trialHistory.push(trialResult);

    this._setState(STATES.FEEDBACK);

    if (typeof this.callbacks.onTrialFeedback === 'function') {
      this.callbacks.onTrialFeedback(trialResult);
    }
    if (typeof this.callbacks.onScoreChange === 'function') {
      this.callbacks.onScoreChange(this.score);
    }

    // Comprobar fin de nivel o victoria
    this.feedbackTimer = this.scheduler.setTimeout(() => {
      this._handlePostFeedback(isSuccess);
    }, 1400);

    return trialResult;
  }

  _handlePostFeedback(wasSuccess) {
    if (this.isDestroyed || this.isPaused) return;

    if (this.roundsWon >= this.roundsGoal) {
      if (this.currentLevel < 3) {
        this._setState(STATES.LEVEL_COMPLETE);
        if (typeof this.callbacks.onLevelComplete === 'function') {
          this.callbacks.onLevelComplete({
            level: this.currentLevel,
            score: this.score,
            span: this.levelConfig.span
          });
        }
      } else {
        this._setState(STATES.VICTORY);
        if (typeof this.callbacks.onVictory === 'function') {
          this.callbacks.onVictory({
            totalScore: this.score,
            maxSpan: this.levelConfig.span,
            levelsCompleted: 3,
            starsWon: 3
          });
        }
      }
    } else {
      // Siguiente ronda dentro del mismo nivel (o reintento tras error sin frustración)
      this.startRound();
    }
  }

  start() {
    super.start();
    if (this.state === STATES.IDLE) {
      this.startRound();
    }
  }

  pause(options = {}) {
    super.pause(options);
    this._cancelAllTimers();
  }

  resume(options = {}) {
    super.resume(options);
    if (this.state === STATES.LISTENING || this.state === STATES.RETENTION) {
      // Por simplicidad neurocognitiva, reanudar en escucha reinicia la secuencia para evitar distorsión
      this.startRound();
    }
  }

  stop() {
    super.stop();
    this._cancelAllTimers();
    this._setState(STATES.IDLE);
  }

  destroy() {
    super.destroy();
    this._cancelAllTimers();
    this.presentedSequence = [];
    this.availableChoices = [];
    this.userSelection = [];
    this.callbacks = {};
  }
}

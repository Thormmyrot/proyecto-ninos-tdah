/**
 * Neuroaventura: AnimalsGameModel (Estación 2 - Selva de los Animales)
 * Modelo neurocognitivo puro desacoplado del DOM para entrenamiento de
 * Memoria de Trabajo Auditiva Secuencial (Auditory Sequential Span - Baddeley / Barkley).
 *
 * Inspiración de Diseño y Clínica:
 * - Alba: A Wildlife Adventure (Vínculo empático con la fauna, registro bioacústico, cuaderno de campo).
 * - A Short Hike (Exploración cálida, descubrimiento sin presiones punitivas).
 * - EndeavorRx (Dosificación dopaminérgica calibrada, control de carga perceptual durante codificación,
 *   scaffolding adaptativo y clasificación diagnóstica fina de errores ejecutivos).
 *
 * Integra el contrato GameModule con seams inyectables (Clock, RNG, Scheduler)
 * para garantizar pruebas unitarias y de integración 100% deterministas.
 */

import {
  GameModule,
  SystemClock,
  SystemRNG,
  SystemScheduler
} from './game_module.js';
import {
  FAUNA_CATALOG,
  FAUNA_SPECIES_IDS
} from './animals_fauna_catalog.js';

export const ANIMALS = FAUNA_CATALOG;

export const ANIMAL_KEYS = FAUNA_SPECIES_IDS;

export const ANIMAL_LEVELS = Object.freeze([
  Object.freeze({
    level: 1,
    name: 'Primeros Cantos',
    subtitle: 'Sendero de los Ceibos',
    badge: '🦜 Nivel 1',
    span: 2,
    poolSize: 3, // 2 targets + 1 distractor
    roundsGoal: 2,
    environmentalDistractor: false,
    maxReplaysPerRound: 2,
    retentionMs: 1500,
    stepDurationMs: 900,
    stepPauseMs: 400,
    narrativeBrief: 'Sintoniza tu radio VHF: dos habitantes del bosque seco cantarán en orden. Escucha con calma antes de registrar sus voces.'
  }),
  Object.freeze({
    level: 2,
    name: 'Ecos de la Selva',
    subtitle: 'Quebrada del Manglar y Puente Colgante',
    badge: '🦜 Nivel 2',
    span: 3,
    poolSize: 5, // 3 targets + 2 distractors
    roundsGoal: 2,
    environmentalDistractor: false,
    maxReplaysPerRound: 2,
    retentionMs: 1500,
    stepDurationMs: 900,
    stepPauseMs: 400,
    narrativeBrief: 'El bosque cobra vida: tres especies se comunican entre las copas. Cierra un instante los ojos o mira las ondas doradas y retén su secuencia.'
  }),
  Object.freeze({
    level: 3,
    name: 'Coro Isleño',
    subtitle: 'Santuario del Mirador Alto',
    badge: '🦜 Nivel 3',
    span: 4,
    poolSize: 5, // 4 targets + 1 distractor
    roundsGoal: 2,
    environmentalDistractor: true,
    maxReplaysPerRound: 2,
    retentionMs: 1500,
    stepDurationMs: 850,
    stepPauseMs: 350,
    narrativeBrief: 'Sopla la brisa marina entre las hojas (distractor acústico). Filtra el viento y registra los cuatro cantos del gran coro.'
  })
]);

export const ANIMALS_CALIBRATION_KEY = 'neuroaventura_animals_custom_levels';
export const ANIMAL_LEVEL_LIMITS = Object.freeze({
  span: [1, 6], poolSize: [2, 5], roundsGoal: [1, 8], maxReplaysPerRound: [0, 10],
  stepDurationMs: [350, 2500], stepPauseMs: [100, 1500], retentionMs: [200, 5000]
});

function normalizeLevel(base, changes) {
  if (!changes || typeof changes !== 'object' || Array.isArray(changes)) throw new TypeError('Invalid configuration');
  const next = { ...base };
  for (const [key, value] of Object.entries(changes)) {
    if (key === 'environmentalDistractor') {
      if (typeof value !== 'boolean') throw new RangeError('Invalid distractor');
    } else if (Object.hasOwn(ANIMAL_LEVEL_LIMITS, key)) {
      const [min, max] = ANIMAL_LEVEL_LIMITS[key];
      if (typeof value !== 'number' || !Number.isFinite(value)) throw new RangeError(`${key} must be numeric`);
      next[key] = Math.max(min, Math.min(max, Math.round(value)));
    } else throw new RangeError(`Unknown parameter: ${key}`);
    if (key === 'environmentalDistractor') next[key] = value;
  }
  next.poolSize = Math.min(5, Math.max(next.poolSize, next.span));
  return next;
}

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

export const SLOT_STATUS = Object.freeze({
  CORRECT: 'correct',
  MISPLACED: 'misplaced',
  INTRUSION: 'intrusion',
  REPEATED: 'repeated',
  OMITTED: 'omitted'
});

export class AnimalsGameModel extends GameModule {
  /**
   * @param {Object} [callbacks]
   * @param {Function} [callbacks.onStateChange]
   * @param {Function} [callbacks.onListeningStep]
   * @param {Function} [callbacks.onRetentionStart]
   * @param {Function} [callbacks.onRecallStart]
   * @param {Function} [callbacks.onSelectionChange]
   * @param {Function} [callbacks.onReplayTriggered]
   * @param {Function} [callbacks.onTrialFeedback]
   * @param {Function} [callbacks.onLevelComplete]
   * @param {Function} [callbacks.onVictory]
   * @param {Function} [callbacks.onScoreChange]
   * @param {Function} [callbacks.onRadioBroadcast]
   * @param {Object} [options]
   * @param {SystemClock} [options.clock]
   * @param {SystemRNG} [options.rng]
   * @param {SystemScheduler} [options.scheduler]
   * @param {boolean} [options.manualConfirm=false] Si es true, selectAnimal() no evalúa automáticamente al completar el span; espera confirmSelection()/submitSequence().
   * @param {boolean} [options.autoSubmitOnFull=true] Alias inverso retrocompatible para controlar la evaluación automática.
   */
  constructor(callbacks = {}, options = {}) {
    super(options);
    this.callbacks = callbacks || {};
    this.manualConfirm = Boolean(
      options.manualConfirm ||
      options.requireManualConfirm ||
      options.autoSubmitOnFull === false
    );
    this.customLevels = new Map();
    this.loadCustomLevels();

    this.currentLevel = 1;
    this.levelConfig = this.getLevelConfig(1);
    this.state = STATES.IDLE;

    this.score = 0;
    this.roundsWon = 0;
    this.roundsGoal = this.levelConfig.roundsGoal;
    this.totalAttempts = 0;
    this.streak = 0;
    this.maxStreak = 0;
    this.consecutiveErrors = 0;

    this.presentedSequence = [];
    this.availableChoices = [];
    this.userSelection = [];
    this.stepSelectionTimestamps = [];

    this.replaysRemaining = this.levelConfig.maxReplaysPerRound;
    this.replaysUsedInRound = 0;
    this.totalReplaysUsed = 0;

    // Registro de vínculo con la fauna (estilo Alba: A Wildlife Adventure)
    this.speciesAffinity = {
      toucan: { heard: 0, recalledCorrectly: 0, masteryStars: 0 },
      monkey: { heard: 0, recalledCorrectly: 0, masteryStars: 0 },
      macaw: { heard: 0, recalledCorrectly: 0, masteryStars: 0 },
      frog: { heard: 0, recalledCorrectly: 0, masteryStars: 0 },
      jaguar: { heard: 0, recalledCorrectly: 0, masteryStars: 0 }
    };

    this.listeningStepIndex = 0;
    this.listeningTimer = null;
    this.retentionTimer = null;
    this.feedbackTimer = null;

    this.onsetTimestamp = null;
    this.firstSelectionTimestamp = null;
    this.lastTrialOutcome = null;
    this.trialHistory = [];

    // QA Seam explícito (A-115 pattern) - 100% retrocompatible y enriquecido
    this.qa = Object.freeze({
      getState: () => this.state,
      getCurrentLevel: () => this.currentLevel,
      getLevelConfig: () => ({ ...this.levelConfig }),
      getPresentedSequence: () => [...this.presentedSequence],
      getAvailableChoices: () => [...this.availableChoices],
      getUserSelection: () => [...this.userSelection],
      getScore: () => this.score,
      getStreak: () => this.streak,
      getRoundsWon: () => this.roundsWon,
      getRoundsGoal: () => this.roundsGoal,
      getReplaysRemaining: () => this.replaysRemaining,
      getSpeciesAffinity: () => JSON.parse(JSON.stringify(this.speciesAffinity)),
      isManualConfirm: () => this.manualConfirm,
      setManualConfirm: (enabled) => { this.setManualConfirmMode(enabled); },
      setRoundsGoal: (n) => { this.roundsGoal = Number(n); },
      submitTestSequence: (seq) => this.submitSequence(seq),
      confirmCurrentSelection: () => this.confirmSelection(),
      replayCurrentSequence: () => this.replaySequence(),
      forceRecallPhase: () => {
        this._cancelAllTimers();
        if (this.presentedSequence.length === 0) {
          const trial = this.generateTrialData();
          this.presentedSequence = trial.sequence;
          this.availableChoices = trial.choices;
        }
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

  /**
   * Activa o desactiva el modo de confirmación manual para el Cuaderno de Campo.
   * @param {boolean} enabled
   */
  setManualConfirmMode(enabled) {
    this.manualConfirm = Boolean(enabled);
  }

  getLevelConfig(levelNumber) {
    const found = ANIMAL_LEVELS.find((l) => l.level === Number(levelNumber));
    return { ...(this.customLevels.get(found?.level || 1) || found || ANIMAL_LEVELS[0]) };
  }

  updateLevelConfig(levelNumber, changes) {
    const level = Number(levelNumber);
    if (!Number.isInteger(level) || level < 1 || level > ANIMAL_LEVELS.length) throw new RangeError('Invalid level');
    const next = normalizeLevel(this.getLevelConfig(level), changes);
    this.customLevels.set(level, next);
    if (this.currentLevel === level) {
      this.levelConfig = { ...next };
      this.roundsGoal = next.roundsGoal;
      this.replaysRemaining = Math.max(0, next.maxReplaysPerRound - this.replaysUsedInRound);
      if (this.isRunning) {
        this._cancelAllTimers();
        this.presentedSequence = [];
        this.availableChoices = [];
        this.userSelection = [];
        this._setState(STATES.LISTENING);
        if (!this.isPaused) this.startRound();
      }
    }
    return { ...next };
  }

  resetLevelConfigs() {
    this.customLevels.clear();
    this.levelConfig = this.getLevelConfig(this.currentLevel);
    this.roundsGoal = this.levelConfig.roundsGoal;
    this.replaysRemaining = Math.max(0, this.levelConfig.maxReplaysPerRound - this.replaysUsedInRound);
    if (this.isRunning) {
      this._cancelAllTimers();
      this.presentedSequence = [];
      this.availableChoices = [];
      this.userSelection = [];
      this._setState(STATES.LISTENING);
      if (!this.isPaused) this.startRound();
    }
  }

  loadCustomLevels(storage = typeof localStorage !== 'undefined' ? localStorage : null) {
    try {
      const stored = JSON.parse(storage?.getItem(ANIMALS_CALIBRATION_KEY) || '{}');
      if (!stored || typeof stored !== 'object' || Array.isArray(stored)) return;
      for (const base of ANIMAL_LEVELS) {
        if (!stored[base.level]) continue;
        try { this.customLevels.set(base.level, normalizeLevel(base, stored[base.level])); } catch (_) {}
      }
      if (this.levelConfig) {
        this.levelConfig = this.getLevelConfig(this.currentLevel);
        this.roundsGoal = this.levelConfig.roundsGoal;
      }
    } catch (_) {}
  }

  saveCustomLevels(storage = typeof localStorage !== 'undefined' ? localStorage : null) {
    if (!storage) return false;
    try {
      storage.setItem(ANIMALS_CALIBRATION_KEY, JSON.stringify(Object.fromEntries(
        [...this.customLevels].map(([level, config]) => [level, Object.fromEntries(
          [...Object.keys(ANIMAL_LEVEL_LIMITS), 'environmentalDistractor'].map(key => [key, config[key]])
        )])
      )));
      return true;
    } catch (_) { return false; }
  }

  setLevel(levelNumber) {
    this._cancelAllTimers();
    this.currentLevel = Math.max(1, Math.min(3, Number(levelNumber) || 1));
    this.levelConfig = this.getLevelConfig(this.currentLevel);
    this.roundsGoal = this.levelConfig.roundsGoal;
    this.roundsWon = 0;
    this.consecutiveErrors = 0;
    this.presentedSequence = [];
    this.availableChoices = [];
    this.userSelection = [];
    this.stepSelectionTimestamps = [];
    this.replaysRemaining = this.levelConfig.maxReplaysPerRound;
    this.replaysUsedInRound = 0;
    this._setState(STATES.IDLE);
  }

  _setState(newState) {
    if (this.state === newState) return;
    this.state = newState;
    if (typeof this.callbacks.onStateChange === 'function') {
      this.callbacks.onStateChange(this.state, {
        level: this.currentLevel,
        levelName: this.levelConfig.name,
        span: this.levelConfig.span,
        roundsWon: this.roundsWon,
        roundsGoal: this.roundsGoal,
        score: this.score,
        streak: this.streak,
        replaysRemaining: this.replaysRemaining
      });
    }
  }

  _emitRadioBroadcast(speaker, text, mood = 'calm') {
    if (typeof this.callbacks.onRadioBroadcast === 'function') {
      this.callbacks.onRadioBroadcast({
        speaker,
        text,
        mood,
        level: this.currentLevel,
        state: this.state,
        timestamp: this.now()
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
   * Mantiene exactamente el orden de llamadas a this.random() cuando se invoca sin restricciones,
   * y admite un conjunto opcional de especies anunciadas (preferredAnimals / primaryAnimalId)
   * para garantizar correspondencia exacta con el desafío voluntario en el sendero.
   *
   * @param {Object} [options]
   * @param {string[]} [options.preferredAnimals] Conjunto de animales anunciados para el encuentro.
   * @param {string} [options.primaryAnimalId] Especie principal del hábitat que debe incluirse en la secuencia.
   */
  generateTrialData(options = {}) {
    const span = this.levelConfig.span;
    const poolSize = this.levelConfig.poolSize;
    const allKeys = [...ANIMAL_KEYS];

    const hasPreferred = Array.isArray(options?.preferredAnimals) && options.preferredAnimals.length > 0;
    const primaryId = (options?.primaryAnimalId && allKeys.includes(options.primaryAnimalId))
      ? options.primaryAnimalId
      : null;

    // Ruta rápida 100% original cuando no se especifican restricciones de encuentro
    if (!hasPreferred && !primaryId) {
      // 1. Elegir secuencia de animales sin repetición dentro del mismo ensayo (para span <= total de especies)
      const seq = [];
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

    // Ruta con correspondencia de encuentro/hábitat anunciado
    const preferredSet = [];
    if (primaryId) preferredSet.push(primaryId);
    if (hasPreferred) {
      for (const k of options.preferredAnimals) {
        if (allKeys.includes(k) && !preferredSet.includes(k)) {
          preferredSet.push(k);
        }
      }
    }

    const seq = [];
    if (primaryId) {
      seq.push(primaryId);
    }

    while (seq.length < span) {
      const preferredRemaining = preferredSet.filter((k) => !seq.includes(k));
      const globalRemaining = allKeys.filter((k) => !seq.includes(k));
      const candidates = preferredRemaining.length > 0
        ? preferredRemaining
        : (globalRemaining.length > 0 ? globalRemaining : allKeys.filter((k) => k !== seq[seq.length - 1]));
      const randIdx = Math.floor(this.random() * candidates.length);
      seq.push(candidates[randIdx]);
    }

    // Mezclar el orden de aparición dentro de la secuencia para que el animal primario
    // pueda cantar en cualquier posición (1º, 2º, etc.) de forma determinista con this.random()
    for (let i = seq.length - 1; i > 0; i--) {
      const j = Math.floor(this.random() * (i + 1));
      [seq[i], seq[j]] = [seq[j], seq[i]];
    }

    const uniqueTargets = Array.from(new Set(seq));
    const pool = [...uniqueTargets];

    // Incorporar primero el resto de especies anunciadas en el encuentro
    for (const k of preferredSet) {
      if (pool.length >= poolSize) break;
      if (!pool.includes(k)) {
        pool.push(k);
      }
    }

    // Completar hasta poolSize con distractores restantes
    const distractorCandidates = allKeys.filter((key) => !pool.includes(key));
    for (let i = distractorCandidates.length - 1; i > 0; i--) {
      const j = Math.floor(this.random() * (i + 1));
      [distractorCandidates[i], distractorCandidates[j]] = [distractorCandidates[j], distractorCandidates[i]];
    }
    while (pool.length < poolSize && distractorCandidates.length > 0) {
      pool.push(distractorCandidates.pop());
    }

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
   * Inicia una ronda de presentación auditiva nueva.
   * @param {Object} [options]
   * @param {boolean} [options.preserveSequence=false] Si es true, reutiliza la secuencia actual (para scaffolding tras error o re-escucha).
   * @param {string[]} [options.preferredAnimals] Animales anunciados en el encuentro voluntario.
   * @param {string} [options.primaryAnimalId] Animal principal del hábitat donde se inició el desafío.
   */
  startRound(options = {}) {
    if (this.isDestroyed || this.isPaused) return;

    this._cancelAllTimers();

    const span = this.levelConfig.span;
    const poolSize = this.levelConfig.poolSize;
    const hasExplicitSequence = options && options.sequence !== undefined;
    const hasExplicitChoices = options && options.choices !== undefined;
    const preserve = Boolean(!hasExplicitSequence && !hasExplicitChoices && options && options.preserveSequence && this.presentedSequence.length === span);

    if (hasExplicitSequence || hasExplicitChoices) {
      let nextSequence = null;
      let nextChoices = null;

      if (hasExplicitSequence) {
        if (!Array.isArray(options.sequence) || options.sequence.length !== span) {
          throw new RangeError(`Secuencia inválida: se esperaban ${span} animales para el Nivel ${this.currentLevel}.`);
        }
        for (let i = 0; i < options.sequence.length; i++) {
          const animalId = options.sequence[i];
          if (!ANIMAL_KEYS.includes(animalId)) {
            throw new Error(`Especie inválida en secuencia: ${String(animalId)}`);
          }
          if (i > 0 && options.sequence[i] === options.sequence[i - 1]) {
            throw new Error(`La secuencia no admite repeticiones contiguas (${animalId}).`);
          }
        }
        nextSequence = [...options.sequence];
      }

      if (hasExplicitChoices) {
        if (!Array.isArray(options.choices) || options.choices.length !== poolSize) {
          throw new RangeError(`Opciones inválidas: se esperaban ${poolSize} opciones para el Nivel ${this.currentLevel}.`);
        }
        const uniqueSet = new Set(options.choices);
        if (uniqueSet.size !== options.choices.length) {
          throw new Error('Las opciones de choices no deben contener especies duplicadas.');
        }
        for (const choiceId of options.choices) {
          if (!ANIMAL_KEYS.includes(choiceId)) {
            throw new Error(`Especie inválida en choices: ${String(choiceId)}`);
          }
        }
        nextChoices = [...options.choices];
      }

      if (nextSequence && nextChoices) {
        for (const targetId of nextSequence) {
          if (!nextChoices.includes(targetId)) {
            throw new Error(`El animal objetivo "${targetId}" debe estar incluido en choices.`);
          }
        }
      } else if (nextSequence && !nextChoices) {
        const uniqueTargets = Array.from(new Set(nextSequence));
        const distractorCandidates = ANIMAL_KEYS.filter((k) => !uniqueTargets.includes(k));
        for (let i = distractorCandidates.length - 1; i > 0; i--) {
          const j = Math.floor(this.random() * (i + 1));
          [distractorCandidates[i], distractorCandidates[j]] = [distractorCandidates[j], distractorCandidates[i]];
        }
        const pool = [...uniqueTargets];
        while (pool.length < poolSize && distractorCandidates.length > 0) {
          pool.push(distractorCandidates.pop());
        }
        for (let i = pool.length - 1; i > 0; i--) {
          const j = Math.floor(this.random() * (i + 1));
          [pool[i], pool[j]] = [pool[j], pool[i]];
        }
        nextChoices = pool;
      } else if (!nextSequence && nextChoices) {
        const generated = this.generateTrialData({
          preferredAnimals: nextChoices,
          primaryAnimalId: options?.primaryAnimalId
        });
        nextSequence = generated.sequence;
      }

      this.presentedSequence = nextSequence;
      this.availableChoices = nextChoices;
      this.replaysRemaining = this.levelConfig.maxReplaysPerRound;
      this.replaysUsedInRound = 0;
    } else {
      if (!preserve) {
        const trial = this.generateTrialData({
          preferredAnimals: options?.preferredAnimals,
          primaryAnimalId: options?.primaryAnimalId
        });
        this.presentedSequence = trial.sequence;
        this.availableChoices = trial.choices;
        this.replaysRemaining = this.levelConfig.maxReplaysPerRound;
        this.replaysUsedInRound = 0;
      }
    }

    this.userSelection = [];
    this.stepSelectionTimestamps = [];
    this.listeningStepIndex = 0;
    this.onsetTimestamp = null;
    this.firstSelectionTimestamp = null;
    this.lastTrialOutcome = null;

    this._setState(STATES.LISTENING);
    this._emitRadioBroadcast(
      'Guardaparque Mateo',
      preserve
        ? `🔊 Re-sintonizando el transceptor... Escucha de nuevo los ${this.levelConfig.span} cantos en calma.`
        : `📡 Canal bioacústico abierto. Presta atención a los ${this.levelConfig.span} cantos del bosque.`,
      'focus'
    );
    this._playNextListeningStep();
  }

  /**
   * Scaffolding neurocognitivo para TDAH:
   * Permite al niño re-escuchar la MISMA secuencia durante la fase de RECALL
   * sin cambiar los animales objetivo, reduciendo frustración por lapsos atencionales.
   * @returns {boolean} true si se inició la re-escucha.
   */
  replaySequence() {
    if (this.isDestroyed || this.isPaused) return false;
    if (this.state !== STATES.RECALL) return false;
    if (this.replaysRemaining <= 0) return false;

    this.replaysRemaining--;
    this.replaysUsedInRound++;
    this.totalReplaysUsed++;

    if (typeof this.callbacks.onReplayTriggered === 'function') {
      this.callbacks.onReplayTriggered({
        replaysRemaining: this.replaysRemaining,
        replaysUsedInRound: this.replaysUsedInRound,
        sequenceLength: this.presentedSequence.length
      });
    }

    this.startRound({ preserveSequence: true });
    return true;
  }

  _playNextListeningStep() {
    if (this.isDestroyed || this.isPaused || this.state !== STATES.LISTENING) return;

    if (this.listeningStepIndex < this.presentedSequence.length) {
      const currentAnimalId = this.presentedSequence[this.listeningStepIndex];
      const stepIndex = this.listeningStepIndex;
      this.listeningStepIndex++;

      if (this.speciesAffinity[currentAnimalId]) {
        this.speciesAffinity[currentAnimalId].heard++;
      }

      if (typeof this.callbacks.onListeningStep === 'function') {
        this.callbacks.onListeningStep({
          stepIndex,
          totalSteps: this.presentedSequence.length,
          animalId: currentAnimalId,
          animal: ANIMALS[currentAnimalId],
          replaysRemaining: this.replaysRemaining
        });
      }

      // Tiempo que dura el sonido más la pausa inter-estímulo antes del siguiente
      const delay = this.levelConfig.stepDurationMs + this.levelConfig.stepPauseMs;
      this.listeningTimer = this.scheduler.setTimeout(() => {
        this._playNextListeningStep();
      }, delay);
    } else {
      // Todos los sonidos terminaron: ingresar al intervalo de retención silenciosa (bucle fonológico activo)
      this._enterRetentionPhase();
    }
  }

  _enterRetentionPhase() {
    this._setState(STATES.RETENTION);
    this._emitRadioBroadcast(
      'Guardaparque Mateo',
      '🌿 Silencio en el sendero... Guarda el eco de las voces en tu mente.',
      'calm'
    );
    if (typeof this.callbacks.onRetentionStart === 'function') {
      this.callbacks.onRetentionStart({
        retentionMs: this.levelConfig.retentionMs,
        span: this.levelConfig.span
      });
    }
    this.retentionTimer = this.scheduler.setTimeout(() => {
      this._enterRecallPhase();
    }, this.levelConfig.retentionMs);
  }

  _enterRecallPhase() {
    this.onsetTimestamp = this.now();
    this.firstSelectionTimestamp = null;
    this.stepSelectionTimestamps = [];
    this._setState(STATES.RECALL);
    this._emitRadioBroadcast(
      'Guardaparque Mateo',
      `📖 Abre tu Cuaderno de Guardián: registra los ${this.levelConfig.span} animales en el orden exacto en que cantaron.`,
      'action'
    );
    if (typeof this.callbacks.onRecallStart === 'function') {
      this.callbacks.onRecallStart({
        span: this.levelConfig.span,
        choices: [...this.availableChoices],
        onsetTimestamp: this.onsetTimestamp,
        replaysRemaining: this.replaysRemaining
      });
    }
  }

  selectAnimal(animalId) {
    if (this.state !== STATES.RECALL || this.isPaused || this.isDestroyed) return false;
    if (this.userSelection.length >= this.levelConfig.span) return false;

    const nowTs = this.now();
    if (this.firstSelectionTimestamp === null) {
      this.firstSelectionTimestamp = nowTs;
    }
    this.stepSelectionTimestamps.push(nowTs);
    this.userSelection.push(animalId);

    if (typeof this.callbacks.onSelectionChange === 'function') {
      this.callbacks.onSelectionChange([...this.userSelection], {
        addedAnimalId: animalId,
        slotIndex: this.userSelection.length - 1,
        span: this.levelConfig.span
      });
    }

    // Auto-evaluar solo si no está activo el modo de confirmación manual
    if (!this.manualConfirm && this.userSelection.length === this.levelConfig.span) {
      this.submitSequence(this.userSelection);
    }

    return true;
  }

  /**
   * Sustituye directamente el animal en una casilla existente antes de confirmar.
   * @param {number} index Índice de la casilla (0..span-1)
   * @param {string} animalId Identificador del nuevo animal
   * @returns {boolean}
   */
  replaceSlot(index, animalId) {
    if (this.state !== STATES.RECALL || this.isPaused || this.isDestroyed) return false;
    if (index < 0 || index >= this.userSelection.length) return false;
    if (!ANIMALS[animalId]) return false;

    const previous = this.userSelection[index];
    this.userSelection[index] = animalId;
    this.stepSelectionTimestamps[index] = this.now();

    if (typeof this.callbacks.onSelectionChange === 'function') {
      this.callbacks.onSelectionChange([...this.userSelection], {
        replacedIndex: index,
        previousAnimalId: previous,
        addedAnimalId: animalId,
        span: this.levelConfig.span
      });
    }
    return true;
  }

  /**
   * Confirma manualmente la secuencia seleccionada en el Cuaderno de Campo.
   * @returns {Object|null} Resultado del ensayo o null si aún está incompleta.
   */
  confirmSelection() {
    if (this.state !== STATES.RECALL || this.isPaused || this.isDestroyed) return null;
    if (this.userSelection.length < this.levelConfig.span) return null;
    return this.submitSequence(this.userSelection);
  }

  removeSlot(index) {
    if (this.state !== STATES.RECALL || this.isPaused || this.isDestroyed) return;
    if (index >= 0 && index < this.userSelection.length) {
      const removed = this.userSelection.splice(index, 1)[0];
      this.stepSelectionTimestamps.splice(index, 1);
      if (typeof this.callbacks.onSelectionChange === 'function') {
        this.callbacks.onSelectionChange([...this.userSelection], {
          removedAnimalId: removed,
          removedIndex: index,
          span: this.levelConfig.span
        });
      }
    }
  }

  clearSlots() {
    if (this.state !== STATES.RECALL || this.isPaused || this.isDestroyed) return;
    this.userSelection = [];
    this.stepSelectionTimestamps = [];
    if (typeof this.callbacks.onSelectionChange === 'function') {
      this.callbacks.onSelectionChange([...this.userSelection], {
        cleared: true,
        span: this.levelConfig.span
      });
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

  /**
   * Diagnóstico detallado casilla por casilla para feedback formativo no punitivo (TDAH).
   * Permite mostrar al niño exactamente qué posiciones acertó y cuáles intercambió.
   */
  classifyOutcomeDetails(presented, recalled) {
    const outcome = this.classifyOutcome(presented, recalled);
    const presentedArr = Array.isArray(presented) ? presented : [];
    const recalledArr = Array.isArray(recalled) ? recalled : [];
    const presentedSet = new Set(presentedArr);

    const seenCounts = {};
    const slotEvaluations = presentedArr.map((expectedId, idx) => {
      const chosenId = recalledArr[idx];
      if (!chosenId) {
        return {
          slotIndex: idx,
          expectedId,
          chosenId: null,
          status: SLOT_STATUS.OMITTED
        };
      }
      seenCounts[chosenId] = (seenCounts[chosenId] || 0) + 1;
      if (chosenId === expectedId) {
        return {
          slotIndex: idx,
          expectedId,
          chosenId,
          status: SLOT_STATUS.CORRECT
        };
      }
      if (!presentedSet.has(chosenId)) {
        return {
          slotIndex: idx,
          expectedId,
          chosenId,
          status: SLOT_STATUS.INTRUSION
        };
      }
      const expectedTotal = presentedArr.filter((x) => x === chosenId).length;
      if (seenCounts[chosenId] > expectedTotal) {
        return {
          slotIndex: idx,
          expectedId,
          chosenId,
          status: SLOT_STATUS.REPEATED
        };
      }
      return {
        slotIndex: idx,
        expectedId,
        chosenId,
        status: SLOT_STATUS.MISPLACED
      };
    });

    const correctCount = slotEvaluations.filter((s) => s.status === SLOT_STATUS.CORRECT).length;

    return {
      outcome,
      slotEvaluations,
      correctPositionsCount: correctCount,
      totalPositions: presentedArr.length
    };
  }

  /**
   * Construye un mensaje de coaching formativo y empático adaptado al perfil de error TDAH.
   */
  _buildFormativeCoaching(outcome, details) {
    if (outcome === OUTCOMES.HIT) {
      return {
        headline: '¡Sintonía Bioacústica Perfecta!',
        message: `¡Registraste los ${details.totalPositions} cantos en el orden exacto! Los animales confían más en ti.`,
        tip: 'Sigue respirando con calma para mantener tu racha de Guardián.'
      };
    }

    if (outcome === OUTCOMES.INVERSION) {
      const correctSlots = details.slotEvaluations
        .filter((s) => s.status === SLOT_STATUS.CORRECT)
        .map((s) => `${s.slotIndex + 1}º`);
      const prefix = correctSlots.length > 0
        ? `¡Acertaste la posición ${correctSlots.join(' y ')}! `
        : '¡Identificaste todas las especies que cantaron! ';
      return {
        headline: '¡Oído agudo! Solo cambiaron de lugar',
        message: `${prefix}Dos voces se intercambiaron en el orden. Escucha la melodía mentalmente del primero al último.`,
        tip: 'Truco de Guardaparque: susurra el primer animal apenas lo escuches.'
      };
    }

    if (outcome === OUTCOMES.INTRUSION) {
      const intruderSlot = details.slotEvaluations.find((s) => s.status === SLOT_STATUS.INTRUSION);
      const intruderName = intruderSlot && ANIMALS[intruderSlot.chosenId]
        ? ANIMALS[intruderSlot.chosenId].name
        : 'Uno de los animales';
      return {
        headline: '¡Un vecino curioso se coló en el registro!',
        message: `${intruderName} estaba cerca en el sendero, pero no cantó en esta secuencia.`,
        tip: 'Usa el botón de Re-escucha si necesitas confirmar quién cantó.'
      };
    }

    if (outcome === OUTCOMES.REPETITION) {
      return {
        headline: '¡Eco duplicado en el cuaderno!',
        message: 'Marcaste al mismo animal más de una vez. En cada ronda cantan especies distintas.',
        tip: 'Observa qué casillas ya llenaste antes de sellar la siguiente.'
      };
    }

    return {
      headline: '¡Sin prisa, Guardián!',
      message: 'Faltaron casillas por completar en tu cuaderno de campo.',
      tip: 'Completa todas las casillas del coro antes de enviar tu registro.'
    };
  }

  submitSequence(selection = null) {
    if (this.state !== STATES.RECALL && this.state !== STATES.IDLE) return null;

    this._cancelAllTimers();

    const chosen = selection ? [...selection] : [...this.userSelection];
    const submitTimestamp = this.now();
    const rawTR = this.onsetTimestamp != null ? Math.max(0, Math.round(submitTimestamp - this.onsetTimestamp)) : 0;
    const firstTouchLatencyMs = (this.onsetTimestamp != null && this.firstSelectionTimestamp != null)
      ? Math.max(0, Math.round(this.firstSelectionTimestamp - this.onsetTimestamp))
      : rawTR;

    const details = this.classifyOutcomeDetails(this.presentedSequence, chosen);
    const outcome = details.outcome;
    this.totalAttempts++;

    const isSuccess = outcome === OUTCOMES.HIT;
    if (isSuccess) {
      this.streak++;
      if (this.streak > this.maxStreak) {
        this.maxStreak = this.streak;
      }
      this.consecutiveErrors = 0;
      const streakBonus = this.streak >= 2 ? 2 : 0;
      this.score += 10 + streakBonus;
      this.roundsWon++;

      // Actualizar vínculo/maestría por especie en el cuaderno de campo
      chosen.forEach((animalId) => {
        if (this.speciesAffinity[animalId]) {
          this.speciesAffinity[animalId].recalledCorrectly++;
          this.speciesAffinity[animalId].masteryStars = Math.min(
            3,
            Math.ceil(this.speciesAffinity[animalId].recalledCorrectly / 2)
          );
        }
      });
    } else {
      this.streak = 0;
      this.consecutiveErrors++;
    }

    const coaching = this._buildFormativeCoaching(outcome, details);

    const trialResult = {
      level: this.currentLevel,
      span: this.levelConfig.span,
      presentedSequence: [...this.presentedSequence],
      recalledSequence: chosen,
      outcome,
      slotEvaluations: details.slotEvaluations,
      correctPositionsCount: details.correctPositionsCount,
      coaching,
      rawReactionTimeMs: rawTR,
      firstTouchLatencyMs,
      replaysUsed: this.replaysUsedInRound,
      replaysRemaining: this.replaysRemaining,
      onsetTimestamp: this.onsetTimestamp,
      submitTimestamp,
      isSuccess,
      streak: this.streak,
      roundsWon: this.roundsWon,
      roundsGoal: this.roundsGoal,
      score: this.score
    };

    this.lastTrialOutcome = trialResult;
    this.trialHistory.push(trialResult);

    if (this.manualConfirm && !isSuccess) {
      // En modo de confirmación manual, un error mantiene al niño en RECALL (fase de corrección)
      // sin programar auto-avance que cierre el cuaderno tras 1.4 s.
      this.state = STATES.RECALL;
      this._emitRadioBroadcast(
        'Guardaparque Mateo',
        `${coaching.headline} ${coaching.message}`,
        'support'
      );
      if (typeof this.callbacks.onTrialFeedback === 'function') {
        this.callbacks.onTrialFeedback(trialResult);
      }
      if (typeof this.callbacks.onScoreChange === 'function') {
        this.callbacks.onScoreChange(this.score);
      }
      return trialResult;
    }

    this._setState(STATES.FEEDBACK);
    this._emitRadioBroadcast(
      'Guardaparque Mateo',
      `${coaching.headline} ${coaching.message}`,
      isSuccess ? 'celebrate' : 'support'
    );

    // Programar temporizador post-feedback ANTES de invocar onTrialFeedback,
    // para que el coordinador pueda cancelarlo limpiamente si gestiona su propia transición al sendero.
    this.feedbackTimer = this.scheduler.setTimeout(() => {
      this.feedbackTimer = null;
      this._handlePostFeedback(isSuccess);
    }, 1400);

    if (typeof this.callbacks.onTrialFeedback === 'function') {
      this.callbacks.onTrialFeedback(trialResult);
    }
    if (typeof this.callbacks.onScoreChange === 'function') {
      this.callbacks.onScoreChange(this.score);
    }

    return trialResult;
  }

  _handlePostFeedback(wasSuccess) {
    if (this.isDestroyed || this.isPaused) return;

    if (this.roundsWon >= this.roundsGoal) {
      if (this.currentLevel < 3) {
        this._setState(STATES.LEVEL_COMPLETE);
        this._emitRadioBroadcast(
          'Guardaparque Mateo',
          `🎖️ ¡Sector ${this.currentLevel} completado! Tu memoria auditiva de ${this.levelConfig.span} voces está lista para el siguiente sendero.`,
          'celebrate'
        );
        if (typeof this.callbacks.onLevelComplete === 'function') {
          this.callbacks.onLevelComplete({
            level: this.currentLevel,
            levelName: this.levelConfig.name,
            score: this.score,
            span: this.levelConfig.span,
            maxStreak: this.maxStreak,
            speciesAffinity: JSON.parse(JSON.stringify(this.speciesAffinity))
          });
        }
      } else {
        this._setState(STATES.VICTORY);
        this._emitRadioBroadcast(
          'Guardaparque Mateo',
          '🏆 ¡Misión cumplida, Guardián Bioacústico! Has censado todo el Coro Isleño de la Isla de la Plata.',
          'celebrate'
        );
        if (typeof this.callbacks.onVictory === 'function') {
          this.callbacks.onVictory({
            totalScore: this.score,
            maxSpan: this.levelConfig.span,
            levelsCompleted: 3,
            starsWon: 3,
            maxStreak: this.maxStreak,
            totalReplaysUsed: this.totalReplaysUsed,
            speciesAffinity: JSON.parse(JSON.stringify(this.speciesAffinity))
          });
        }
      }
    } else {
      // Siguiente ronda dentro del mismo nivel (en modo automático/tests)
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
      // Por higiene neurocognitiva, reanudar en mitad de la escucha reinicia la secuencia actual sin penalizar
      this.startRound({ preserveSequence: true });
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
    this.stepSelectionTimestamps = [];
    this.callbacks = {};
  }
}

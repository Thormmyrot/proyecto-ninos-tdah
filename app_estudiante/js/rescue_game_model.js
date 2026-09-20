/**
 * Neuroaventura: RescueGameModel (Estación 3 - Ruta de Rescate)
 * Modelo neurocognitivo puro desacoplado del DOM para entrenamiento de
 * Control Inhibitorio Motor y Paradigma Stop-Signal Task (SST / Go / No-Go).
 *
 * Integra el contrato GameModule con seams inyectables (Clock, RNG, Scheduler)
 * para garantizar pruebas unitarias y de simulación 100% deterministas.
 */

import {
  GameModule,
  SystemClock,
  SystemRNG,
  SystemScheduler
} from './game_module.js';

export const OBSTACLES = Object.freeze({
  turtle: { id: 'turtle', name: 'Tortuga Marina', emoji: '🐢', description: 'Paso ecológico de tortuga marina' },
  iguana: { id: 'iguana', name: 'Iguana Marina', emoji: '🦎', description: 'Cruce costero de iguana' },
  booby: { id: 'booby', name: 'Piquero Patas Azules', emoji: '🦆', description: 'Ave marina en la calzada' }
});

export const OBSTACLE_KEYS = Object.freeze(Object.keys(OBSTACLES));

export const RESCUE_LEVELS = Object.freeze([
  {
    level: 1,
    name: 'Semáforo de Rescate',
    badge: '🚑 Nivel 1',
    description: 'Semáforo Go/No-Go. Acelera en verde y frena al ver la luz roja.',
    roundsGoal: 3,
    hasObstacle: false,
    dynamicSwitch: false,
    initialSsdMs: 500,
    stopWindowMs: 900,
    goDurationMs: 2200,
    stopRatio: 0.5
  },
  {
    level: 2,
    name: 'Paso Ecológico',
    badge: '🚑 Nivel 2',
    description: 'Obstáculos de fauna en el camino. ¡Protege a las tortuguitas e iguanas!',
    roundsGoal: 3,
    hasObstacle: true,
    dynamicSwitch: false,
    initialSsdMs: 450,
    stopWindowMs: 850,
    goDurationMs: 2200,
    stopRatio: 0.6
  },
  {
    level: 3,
    name: 'Ruta de Emergencia',
    badge: '🚑 Nivel 3',
    description: 'Cambio dinámico de verde a rojo en marcha con Stop-Signal Delay (SSD).',
    roundsGoal: 4,
    hasObstacle: true,
    dynamicSwitch: true,
    initialSsdMs: 400,
    stopWindowMs: 800,
    goDurationMs: 2000,
    stopRatio: 0.65
  }
]);

export const STATES = Object.freeze({
  IDLE: 'IDLE',
  PREPARING: 'PREPARING',
  DRIVING_GO: 'DRIVING_GO',
  STOP_SIGNAL: 'STOP_SIGNAL',
  FEEDBACK: 'FEEDBACK',
  LEVEL_COMPLETE: 'LEVEL_COMPLETE',
  VICTORY: 'VICTORY'
});

export const OUTCOMES = Object.freeze({
  SUCCESSFUL_STOP: 'SUCCESSFUL_STOP',
  COMMISSION: 'COMMISSION',
  ANTICIPATION: 'ANTICIPATION',
  SUCCESSFUL_GO: 'SUCCESSFUL_GO',
  GO_OMISSION: 'GO_OMISSION'
});

export const ANTICIPATION_THRESHOLD_MS = 150;
export const MIN_SSD_MS = 150;
export const MAX_SSD_MS = 650;
export const SSD_STEP_MS = 50;

export class RescueGameModel extends GameModule {
  /**
   * @param {Object} [callbacks]
   * @param {Function} [callbacks.onStateChange]
   * @param {Function} [callbacks.onSignalChange]
   * @param {Function} [callbacks.onDrivingStateChange]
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
    this.successfulStops = 0;
    this.commissions = 0;
    this.anticipations = 0;
    this.goOmissions = 0;
    this.successfulGos = 0;
    this.energy = 100; // Eco-Energía lúdica

    // Parámetros de ensayo actual
    this.isStopTrial = false;
    this.currentObstacle = null;
    this.currentSsdMs = this.levelConfig.initialSsdMs;
    this.ssdHistory = [];
    this.isGasPressed = false;
    this.drivingStartTime = null;
    this.goOnsetTimestamp = null;
    this.stopOnsetTimestamp = null;
    this.lastTrialOutcome = null;
    this.trialHistory = [];

    // Temporizadores administrados por el scheduler inyectado
    this.prepareTimer = null;
    this.stopSignalTimer = null;
    this.stopWindowTimer = null;
    this.goCompletionTimer = null;
    this.feedbackTimer = null;

    // QA Seam explícito para pruebas deterministas
    this.qa = Object.freeze({
      getState: () => this.state,
      getCurrentLevel: () => this.currentLevel,
      getLevelConfig: () => ({ ...this.levelConfig }),
      getScore: () => this.score,
      getRoundsWon: () => this.roundsWon,
      getRoundsGoal: () => this.roundsGoal,
      setRoundsGoal: (n) => { this.roundsGoal = Number(n); },
      isGasPressed: () => this.isGasPressed,
      isStopTrial: () => this.isStopTrial,
      setStopTrial: (val) => { this.isStopTrial = Boolean(val); },
      getCurrentObstacle: () => this.currentObstacle,
      setObstacle: (obs) => { this.currentObstacle = obs; },
      getCurrentSsdMs: () => this.currentSsdMs,
      setCurrentSsdMs: (ms) => { this.currentSsdMs = Number(ms); },
      getSsdHistory: () => [...this.ssdHistory],
      getMeanSSD: () => this.getMeanSSD(),
      getTrialHistory: () => [...this.trialHistory],
      getLastOutcome: () => (this.lastTrialOutcome ? { ...this.lastTrialOutcome } : null),
      pressGas: () => this.pressGas(),
      releaseGas: () => this.releaseGas(),
      pressBrake: () => this.pressBrake(),
      enterDrivingGo: () => this._enterDrivingGo(),
      triggerStopSignal: () => this._triggerStopSignal(),
      forceCompleteTrial: (outcome, reactionTimeMs = null) => this._resolveTrial(outcome, this.now(), reactionTimeMs),
      flushFeedback: () => {
        if (this.feedbackTimer) {
          this.scheduler.clearTimeout(this.feedbackTimer);
          this.feedbackTimer = null;
        }
        this._handlePostFeedback(this.lastTrialOutcome ? this.lastTrialOutcome.isSuccess : false);
      },
      flushTimers: () => this._cancelAllTimers()
    });
  }

  /**
   * Obtiene la configuración de un nivel con validación de límites.
   * @param {number} levelNumber
   * @returns {Object}
   */
  getLevelConfig(levelNumber) {
    const validLevel = Math.max(1, Math.min(3, Number(levelNumber) || 1));
    const found = RESCUE_LEVELS.find((l) => l.level === validLevel);
    return found ? { ...found } : { ...RESCUE_LEVELS[0] };
  }

  /**
   * Cambia el nivel de juego y restablece parámetros de progresión de tramo.
   * @param {number} levelNumber
   */
  setLevel(levelNumber) {
    this.currentLevel = Math.max(1, Math.min(3, Number(levelNumber) || 1));
    this.levelConfig = this.getLevelConfig(this.currentLevel);
    this.roundsGoal = this.levelConfig.roundsGoal;
    this.roundsWon = 0;
    this.currentSsdMs = this.levelConfig.initialSsdMs;
    this._cancelAllTimers();
    this.state = STATES.IDLE;
    this.isGasPressed = false;
  }

  /**
   * Inicia el módulo de juego y arranca la primera ronda.
   */
  start() {
    super.start();
    this.roundsWon = 0;
    this.totalAttempts = 0;
    this.successfulStops = 0;
    this.commissions = 0;
    this.anticipations = 0;
    this.goOmissions = 0;
    this.successfulGos = 0;
    this.energy = 100;
    this.startRound();
  }

  /**
   * Reinicia la puntuación a 0.
   */
  resetScore() {
    this.score = 0;
    if (typeof this.callbacks.onScoreChange === 'function') {
      this.callbacks.onScoreChange(this.score);
    }
  }

  /**
   * Calcula el SSD promedio registrado en los ensayos de Stop.
   * @returns {number}
   */
  getMeanSSD() {
    if (this.ssdHistory.length === 0) return this.currentSsdMs;
    const sum = this.ssdHistory.reduce((acc, val) => acc + val, 0);
    return Math.round(sum / this.ssdHistory.length);
  }

  /**
   * Inicia una nueva ronda/tramo de rescate.
   */
  startRound() {
    if (this.isDestroyed || !this.isRunning) return;
    this._cancelAllTimers();
    this.isGasPressed = false;
    this.drivingStartTime = null;
    this.goOnsetTimestamp = null;
    this.stopOnsetTimestamp = null;
    this.lastTrialOutcome = null;

    // Decidir tipo de ensayo: STOP vs GO según stopRatio del nivel
    const rand = this.random();
    this.isStopTrial = rand < this.levelConfig.stopRatio;

    // Selección de obstáculo si el nivel lo incluye y es ensayo Stop
    if (this.levelConfig.hasObstacle && this.isStopTrial) {
      const obstacleIndex = Math.floor(this.random() * OBSTACLE_KEYS.length);
      const chosenKey = OBSTACLE_KEYS[obstacleIndex] || 'turtle';
      this.currentObstacle = OBSTACLES[chosenKey];
    } else {
      this.currentObstacle = null;
    }

    this._transitionState(STATES.PREPARING, {
      level: this.currentLevel,
      isStopTrial: this.isStopTrial,
      obstacle: this.currentObstacle
    });

    // Pequeño retardo de preparación (400 ms) antes de la luz verde
    this.prepareTimer = this.scheduler.setTimeout(() => {
      this.prepareTimer = null;
      this._enterDrivingGo();
    }, 400);
  }

  /**
   * Activa el estado DRIVING_GO (luz verde / vía libre).
   */
  _enterDrivingGo() {
    if (this.isDestroyed || !this.isRunning || this.isPaused) return;

    this.goOnsetTimestamp = this.now();
    this._transitionState(STATES.DRIVING_GO, {
      signalType: 'GO',
      obstacle: null
    });

    if (typeof this.callbacks.onSignalChange === 'function') {
      this.callbacks.onSignalChange({
        signalType: 'GO',
        obstacle: null,
        text: 'VÍA LIBRE: ACELERAR'
      });
    }

    // Programación de timers según el tipo de ensayo y el nivel
    if (!this.isStopTrial) {
      // Ensayo Go: programar finalización por tiempo de viaje
      this.goCompletionTimer = this.scheduler.setTimeout(() => {
        this.goCompletionTimer = null;
        if (this.isGasPressed) {
          this._resolveTrial(OUTCOMES.SUCCESSFUL_GO, this.now());
        } else {
          this._resolveTrial(OUTCOMES.GO_OMISSION, this.now());
        }
      }, this.levelConfig.goDurationMs);
    } else if (!this.levelConfig.dynamicSwitch) {
      // Niveles 1 y 2: Stop-Signal tras retardo SSD fijo
      this.stopSignalTimer = this.scheduler.setTimeout(() => {
        this.stopSignalTimer = null;
        this._triggerStopSignal();
      }, this.currentSsdMs);
    } else {
      // Nivel 3: Stop-Signal Dinámico en marcha
      if (this.isGasPressed) {
        this.drivingStartTime = this.now();
        this.stopSignalTimer = this.scheduler.setTimeout(() => {
          this.stopSignalTimer = null;
          this._triggerStopSignal();
        }, this.currentSsdMs);
      } else {
        // Si el usuario no pisa el acelerador dentro del tiempo de viaje, omisión Go
        this.goCompletionTimer = this.scheduler.setTimeout(() => {
          this.goCompletionTimer = null;
          if (!this.isGasPressed) {
            this._resolveTrial(OUTCOMES.GO_OMISSION, this.now());
          }
        }, this.levelConfig.goDurationMs);
      }
    }
  }

  /**
   * Acción del acelerador (Eco-Gas).
   */
  pressGas() {
    if (this.isDestroyed || !this.isRunning || this.isPaused) return;
    this.isGasPressed = true;

    if (typeof this.callbacks.onDrivingStateChange === 'function') {
      this.callbacks.onDrivingStateChange({ isDriving: true, speed: 45 });
    }

    // En Nivel 3 dinámico: al pisar acelerador en marcha verde, se programa el Stop-Signal
    if (this.state === STATES.DRIVING_GO && this.isStopTrial && this.levelConfig.dynamicSwitch) {
      if (this.goCompletionTimer) {
        this.scheduler.clearTimeout(this.goCompletionTimer);
        this.goCompletionTimer = null;
      }
      if (!this.stopSignalTimer) {
        this.drivingStartTime = this.now();
        this.stopSignalTimer = this.scheduler.setTimeout(() => {
          this.stopSignalTimer = null;
          this._triggerStopSignal();
        }, this.currentSsdMs);
      }
    }
  }

  /**
   * Acción de soltar el acelerador.
   */
  releaseGas() {
    this.isGasPressed = false;
    if (typeof this.callbacks.onDrivingStateChange === 'function') {
      this.callbacks.onDrivingStateChange({ isDriving: false, speed: 0 });
    }
  }

  /**
   * Acción del freno (Eco-Freno / Control Inhibitorio).
   */
  pressBrake() {
    if (this.isDestroyed || !this.isRunning || this.isPaused) return;
    const tapTime = this.now();
    this.isGasPressed = false;

    if (this.state === STATES.STOP_SIGNAL) {
      // Frenado durante señal de Stop activa
      const reactionTime = Math.round(tapTime - this.stopOnsetTimestamp);

      if (reactionTime < ANTICIPATION_THRESHOLD_MS) {
        // Latencia subfisiológica (< 150 ms): respuesta anticipatoria prematura
        this._resolveTrial(OUTCOMES.ANTICIPATION, tapTime, reactionTime);
      } else {
        // Frenado exitoso dentro de la ventana inhibitoria
        this._resolveTrial(OUTCOMES.SUCCESSFUL_STOP, tapTime, reactionTime);
      }
    } else if (this.state === STATES.DRIVING_GO) {
      // Frenó mientras la señal estaba en verde (falso frenado / anticipación)
      const rawRT = this.goOnsetTimestamp != null ? Math.round(tapTime - this.goOnsetTimestamp) : 0;
      this._resolveTrial(OUTCOMES.ANTICIPATION, tapTime, rawRT);
    } else if (this.state === STATES.PREPARING) {
      // Frenó antes del inicio de la marcha
      this._resolveTrial(OUTCOMES.ANTICIPATION, tapTime, 0);
    }
  }

  /**
   * Dispara la señal de Stop (luz roja y/u obstáculo en la calzada).
   */
  _triggerStopSignal() {
    if (this.isDestroyed || !this.isRunning || this.isPaused) return;
    if (this.state !== STATES.DRIVING_GO) return;

    this.stopOnsetTimestamp = this.now();
    this._transitionState(STATES.STOP_SIGNAL, {
      signalType: 'STOP',
      obstacle: this.currentObstacle,
      ssdMs: this.currentSsdMs
    });

    if (typeof this.callbacks.onSignalChange === 'function') {
      this.callbacks.onSignalChange({
        signalType: 'STOP',
        obstacle: this.currentObstacle,
        text: this.currentObstacle
          ? `🛑 ¡ALERTA: ${this.currentObstacle.name.toUpperCase()}! FRENA`
          : '🛑 ¡SEÑAL ROJA: FRENA!'
      });
    }

    // Iniciar ventana máxima de frenado antes de clasificar error de comisión
    this.stopWindowTimer = this.scheduler.setTimeout(() => {
      this.stopWindowTimer = null;
      this._resolveTrial(OUTCOMES.COMMISSION, this.now(), this.levelConfig.stopWindowMs);
    }, this.levelConfig.stopWindowMs);
  }

  /**
   * Resuelve el ensayo, clasifica outcome, ajusta SSD y calcula puntuación.
   * @param {string} outcome
   * @param {number} actionTimestamp
   * @param {number|null} reactionTimeMs
   */
  _resolveTrial(outcome, actionTimestamp, reactionTimeMs = null) {
    this._cancelAllTimers();
    this.totalAttempts++;

    // Registrar SSD en historial de ensayos Stop
    if (this.isStopTrial) {
      this.ssdHistory.push(this.currentSsdMs);
    }

    let isSuccess = false;
    let points = 0;

    if (outcome === OUTCOMES.SUCCESSFUL_STOP) {
      isSuccess = true;
      points = 15;
      this.successfulStops++;
      this.roundsWon++;
      // Adaptar SSD hacia mayor dificultad (aumentar SSD para que la señal sea más tardía)
      if (this.levelConfig.dynamicSwitch) {
        this.currentSsdMs = Math.min(MAX_SSD_MS, this.currentSsdMs + SSD_STEP_MS);
      }
    } else if (outcome === OUTCOMES.SUCCESSFUL_GO) {
      isSuccess = true;
      points = 10;
      this.successfulGos++;
      this.roundsWon++;
    } else if (outcome === OUTCOMES.COMMISSION) {
      isSuccess = false;
      points = 0;
      this.commissions++;
      this.energy = Math.max(70, this.energy - 4);
      // Reducir SSD para facilitar la inhibición motora en el siguiente ensayo Stop
      if (this.levelConfig.dynamicSwitch) {
        this.currentSsdMs = Math.max(MIN_SSD_MS, this.currentSsdMs - SSD_STEP_MS);
      }
    } else if (outcome === OUTCOMES.ANTICIPATION) {
      isSuccess = false;
      points = 0;
      this.anticipations++;
    } else if (outcome === OUTCOMES.GO_OMISSION) {
      isSuccess = false;
      points = 0;
      this.goOmissions++;
    }

    this.score += points;
    if (typeof this.callbacks.onScoreChange === 'function') {
      this.callbacks.onScoreChange(this.score);
    }

    const trialResult = {
      trialIndex: this.totalAttempts,
      level: this.currentLevel,
      signalType: this.isStopTrial ? 'STOP' : 'GO',
      obstacle: this.currentObstacle ? this.currentObstacle.id : null,
      obstacleName: this.currentObstacle ? this.currentObstacle.name : null,
      outcome,
      isSuccess,
      points,
      score: this.score,
      ssdMs: this.isStopTrial ? this.currentSsdMs : null,
      goOnsetTimestamp: this.goOnsetTimestamp,
      stopOnsetTimestamp: this.stopOnsetTimestamp,
      actionTimestamp: actionTimestamp || this.now(),
      reactionTimeMs: reactionTimeMs,
      roundsWon: this.roundsWon,
      roundsGoal: this.roundsGoal,
      energy: this.energy,
      meanSSD: this.getMeanSSD()
    };

    this.lastTrialOutcome = trialResult;
    this.trialHistory.push(trialResult);

    this._transitionState(STATES.FEEDBACK, trialResult);

    if (typeof this.callbacks.onTrialFeedback === 'function') {
      this.callbacks.onTrialFeedback(trialResult);
    }

    // Breve pausa para asimilar feedback formativo antes del siguiente tramo
    this.feedbackTimer = this.scheduler.setTimeout(() => {
      this.feedbackTimer = null;
      this._handlePostFeedback(isSuccess);
    }, 1200);
  }

  /**
   * Gestiona el avance de tramo o condición de nivel completado post-feedback.
   * @param {boolean} isSuccess
   */
  _handlePostFeedback(isSuccess) {
    if (this.isDestroyed || !this.isRunning || this.isPaused) return;

    if (this.roundsWon >= this.roundsGoal) {
      this._handleLevelComplete();
    } else {
      this.startRound();
    }
  }

  /**
   * Maneja la finalización de un nivel o la victoria completa de la estación.
   */
  _handleLevelComplete() {
    this._cancelAllTimers();
    const starsWon = this.commissions === 0 ? 3 : (this.commissions <= 2 ? 2 : 1);
    const meanSSD = this.getMeanSSD();

    if (this.currentLevel >= 3) {
      const victoryData = {
        totalScore: this.score,
        starsWon,
        successfulStops: this.successfulStops,
        commissions: this.commissions,
        anticipations: this.anticipations,
        totalAttempts: this.totalAttempts,
        meanSSD
      };

      this._transitionState(STATES.VICTORY, victoryData);

      if (typeof this.callbacks.onVictory === 'function') {
        this.callbacks.onVictory(victoryData);
      }
    } else {
      const completeData = {
        level: this.currentLevel,
        score: this.score,
        starsWon,
        meanSSD
      };

      this._transitionState(STATES.LEVEL_COMPLETE, completeData);

      if (typeof this.callbacks.onLevelComplete === 'function') {
        this.callbacks.onLevelComplete(completeData);
      }
    }
  }

  /**
   * Transición de estado con notificación al callback onStateChange.
   * @param {string} newState
   * @param {Object} meta
   */
  _transitionState(newState, meta = {}) {
    this.state = newState;
    if (typeof this.callbacks.onStateChange === 'function') {
      this.callbacks.onStateChange(newState, meta);
    }
  }

  /**
   * Cancela todos los temporizadores activos en el scheduler inyectado.
   */
  _cancelAllTimers() {
    if (this.prepareTimer) {
      this.scheduler.clearTimeout(this.prepareTimer);
      this.prepareTimer = null;
    }
    if (this.stopSignalTimer) {
      this.scheduler.clearTimeout(this.stopSignalTimer);
      this.stopSignalTimer = null;
    }
    if (this.stopWindowTimer) {
      this.scheduler.clearTimeout(this.stopWindowTimer);
      this.stopWindowTimer = null;
    }
    if (this.goCompletionTimer) {
      this.scheduler.clearTimeout(this.goCompletionTimer);
      this.goCompletionTimer = null;
    }
    if (this.feedbackTimer) {
      this.scheduler.clearTimeout(this.feedbackTimer);
      this.feedbackTimer = null;
    }
  }

  pause(options = {}) {
    if (!this.isRunning || this.isPaused || this.isDestroyed) return;
    super.pause(options);
    this._cancelAllTimers();
    this.releaseGas();
  }

  resume(options = {}) {
    if (!this.isRunning || !this.isPaused || this.isDestroyed) return;
    super.resume(options);
    if (this.state === STATES.DRIVING_GO || this.state === STATES.STOP_SIGNAL) {
      this.startRound();
    }
  }

  stop() {
    super.stop();
    this._cancelAllTimers();
    this.releaseGas();
    this.state = STATES.IDLE;
  }

  destroy() {
    this.stop();
    super.destroy();
    this.callbacks = {};
  }
}

// Exposición dual global para entornos de navegador y Node
if (typeof globalThis !== 'undefined') {
  globalThis.RescueGameModel = RescueGameModel;
  globalThis.RESCUE_LEVELS = RESCUE_LEVELS;
  globalThis.OBSTACLES = OBSTACLES;
  globalThis.OBSTACLE_KEYS = OBSTACLE_KEYS;
  globalThis.STATES = STATES;
  globalThis.OUTCOMES = OUTCOMES;
  globalThis.ANTICIPATION_THRESHOLD_MS = ANTICIPATION_THRESHOLD_MS;
}
if (typeof window !== 'undefined') {
  window.RescueGameModel = RescueGameModel;
  window.RESCUE_LEVELS = RESCUE_LEVELS;
  window.OBSTACLES = OBSTACLES;
  window.OBSTACLE_KEYS = OBSTACLE_KEYS;
  window.STATES = STATES;
  window.OUTCOMES = OUTCOMES;
  window.ANTICIPATION_THRESHOLD_MS = ANTICIPATION_THRESHOLD_MS;
}

/**
 * Neuroaventura: RescueGameModel (Estación 3 - Ruta de Rescate)
 * Modelo neurocognitivo puro desacoplado del DOM para entrenamiento de
 * Control Inhibitorio Motor y Paradigma Stop-Signal Task (SST / Go / No-Go)
 * bajo modalidad Touch-and-Hold con liberación ante señal de parada.
 *
 * NOTA METODOLÓGICA Y DE CALIBRACIÓN TEMPORAL (Intervención 01):
 * 1. Todas las marcas temporales (goOnsetTimestamp, gasPressTimestamp,
 *    stopOnsetTimestamp, gasReleaseTimestamp, actionTimestamp) provienen del
 *    mismo reloj monotónico inyectable (SystemClock / performance.now).
 * 2. El instante de activación lógica del estímulo en el modelo no equivale
 *    automáticamente a la emisión física de fotones en el panel ni descuenta
 *    la latencia del digitalizador táctil; requiere calibración de latencia
 *    física en el dispositivo Android/WebView objetivo.
 * 3. El SSD medio (meanSSD) NO equivale a SSRT, y la latencia observable de
 *    liberación tras STOP (stopReleaseLatencyMs) tampoco equivale de forma
 *    directa al SSRT clásico (que en SST estándar estima un proceso inhibitorio
 *    latente ante ausencia de respuesta). El paradigma Touch-and-Hold con
 *    liberación requiere validación experimental independiente.
 * 4. El umbral de 150 ms (ANTICIPATION_THRESHOLD_MS) se conserva como regla
 *    operativa provisional del producto para separar respuestas anticipatorias o
 *    subfisiológicas, registrando explícitamente el motivo de descarte
 *    (discardReason) sin asumirlo como constante clínica universal.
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
    description: 'Semáforo Go/No-Go. Mantén ECO-GAS en verde y suéltalo al ver la luz roja.',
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
    description: 'Obstáculos de fauna en el camino. ¡Suelta ECO-GAS para proteger a las tortuguitas e iguanas!',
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

export const DISCARD_REASONS = Object.freeze({
  RELEASED_DURING_GO: 'RELEASED_DURING_GO',
  SUBPHYSIOLOGICAL_LATENCY: 'SUBPHYSIOLOGICAL_LATENCY',
  LATE_RELEASE_PAST_DEADLINE: 'LATE_RELEASE_PAST_DEADLINE',
  STOP_WINDOW_EXPIRED_HOLDING: 'STOP_WINDOW_EXPIRED_HOLDING',
  NO_VALID_GO_HOLD: 'NO_VALID_GO_HOLD',
  GO_HOLD_OMITTED: 'GO_HOLD_OMITTED'
});

export const ANTICIPATION_THRESHOLD_MS = 150;
export const MIN_SSD_MS = 150;
export const MAX_SSD_MS = 650;
export const SSD_STEP_MS = 50;

function createEmptyLevelBucket(levelNumber, initialSsdMs) {
  return {
    level: levelNumber,
    initialSsdMs,
    ssdHistory: [],
    trialHistory: [],
    interruptedTrials: [],
    totalAttempts: 0,
    successfulStops: 0,
    commissions: 0,
    anticipations: 0,
    goOmissions: 0,
    successfulGos: 0
  };
}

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

    // Contadores de sesión para evitar indexación duplicada tras reinicios o cambios de nivel
    this.sessionRunId = 1;
    this.sessionTrialIndex = 0;
    this.sessionTrialHistory = [];
    this.interruptedTrials = [];
    this.legacyBrakeAttempts = 0;
    this.unheldStopAttempts = 0;

    // Separación explícita de datos por nivel dentro de la sesión
    this.levelBuckets = {
      1: createEmptyLevelBucket(1, this.getLevelConfig(1).initialSsdMs),
      2: createEmptyLevelBucket(2, this.getLevelConfig(2).initialSsdMs),
      3: createEmptyLevelBucket(3, this.getLevelConfig(3).initialSsdMs)
    };

    // Parámetros de ensayo actual
    this.activeTrialId = 0;
    this.trialResolved = false;
    this.isStopTrial = false;
    this.currentObstacle = null;
    this.currentSsdMs = this.levelConfig.initialSsdMs;
    this.trialSsdMs = null; // Copia inmutable del SSD programado para el ensayo actual
    this.ssdHistory = [];
    this.isGasPressed = false;
    this.hasValidGoHold = false;
    this.drivingStartTime = null;
    this.goOnsetTimestamp = null;
    this.gasPressTimestamp = null;
    this.stopOnsetTimestamp = null;
    this.stopDeadlineTimestamp = null;
    this.gasReleaseTimestamp = null;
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
      hasValidGoHold: () => this.hasValidGoHold,
      isStopTrial: () => this.isStopTrial,
      setStopTrial: (val) => {
        this.isStopTrial = Boolean(val);
        this.trialSsdMs = this.isStopTrial ? Number(this.currentSsdMs) : null;
      },
      getCurrentObstacle: () => this.currentObstacle,
      setObstacle: (obs) => { this.currentObstacle = obs; },
      getCurrentSsdMs: () => this.currentSsdMs,
      getTrialSsdMs: () => this.trialSsdMs,
      setCurrentSsdMs: (ms) => {
        this.currentSsdMs = Number(ms);
        if (this.state !== STATES.STOP_SIGNAL && this.state !== STATES.FEEDBACK) {
          this.trialSsdMs = this.isStopTrial ? this.currentSsdMs : null;
        }
      },
      getSsdHistory: (level = null) => {
        if (level != null && this.levelBuckets[level]) {
          return [...this.levelBuckets[level].ssdHistory];
        }
        return [...this.ssdHistory];
      },
      getMeanSSD: (level = null) => this.getMeanSSD(level),
      getTrialHistory: (level = null) => {
        if (level != null && this.levelBuckets[level]) {
          return [...this.levelBuckets[level].trialHistory];
        }
        return [...this.trialHistory];
      },
      getSessionTrialHistory: () => [...this.sessionTrialHistory],
      getInterruptedTrials: () => [...this.interruptedTrials],
      getLevelStats: (level = this.currentLevel) => {
        const b = this.levelBuckets[level];
        if (!b) return null;
        return {
          ...b,
          ssdHistory: [...b.ssdHistory],
          trialHistory: [...b.trialHistory],
          interruptedTrials: [...b.interruptedTrials],
          meanSSD: this.getMeanSSD(level)
        };
      },
      getLegacyBrakeAttempts: () => this.legacyBrakeAttempts,
      getUnheldStopAttempts: () => this.unheldStopAttempts,
      getLastOutcome: () => (this.lastTrialOutcome ? { ...this.lastTrialOutcome } : null),
      pressGas: () => this.pressGas(),
      releaseGas: () => this.releaseGas(),
      pressBrake: () => this.pressBrake(),
      interruptHold: (reason) => this.interruptHold(reason),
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
   * Cambia el nivel de juego y restablece parámetros e historiales de ese tramo/nivel.
   * @param {number} levelNumber
   */
  setLevel(levelNumber) {
    this._cancelAllTimers();
    this._clearActiveHold('SET_LEVEL', true);

    this.currentLevel = Math.max(1, Math.min(3, Number(levelNumber) || 1));
    this.levelConfig = this.getLevelConfig(this.currentLevel);
    this.roundsGoal = this.levelConfig.roundsGoal;
    this.roundsWon = 0;
    this.currentSsdMs = this.levelConfig.initialSsdMs;
    this.trialSsdMs = null;

    this._resetCurrentLevelTracking();
    this.state = STATES.IDLE;
  }

  /**
   * Limpia las colecciones y contadores del nivel activo sin mezclar niveles previos
   * ni reiniciar el contador monotónico de ensayos de sesión (sessionTrialIndex).
   */
  _resetCurrentLevelTracking() {
    this.totalAttempts = 0;
    this.successfulStops = 0;
    this.commissions = 0;
    this.anticipations = 0;
    this.goOmissions = 0;
    this.successfulGos = 0;
    this.ssdHistory = [];
    this.trialHistory = [];
    this.lastTrialOutcome = null;
    this.trialResolved = false;
    this.levelBuckets[this.currentLevel] = createEmptyLevelBucket(
      this.currentLevel,
      this.levelConfig.initialSsdMs
    );
  }

  /**
   * Inicia el módulo de juego y arranca la primera ronda del nivel actual.
   */
  start() {
    super.start();
    this.sessionRunId++;
    this.roundsWon = 0;
    this.currentSsdMs = this.levelConfig.initialSsdMs;
    this.energy = 100;
    this._resetCurrentLevelTracking();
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
   * Calcula el SSD promedio registrado en los ensayos de Stop evaluados.
   * NOTA: El SSD promedio NO es equivalente a SSRT.
   * @param {number|null} [level] Si se indica, calcula para ese nivel específico.
   * @returns {number}
   */
  getMeanSSD(level = null) {
    const history = (level != null && this.levelBuckets[level])
      ? this.levelBuckets[level].ssdHistory
      : this.ssdHistory;
    const fallbackSsd = (level != null && this.levelBuckets[level])
      ? this.levelBuckets[level].initialSsdMs
      : this.currentSsdMs;

    if (!history || history.length === 0) return fallbackSsd;
    const sum = history.reduce((acc, val) => acc + val, 0);
    return Math.round(sum / history.length);
  }

  /**
   * Inicia una nueva ronda/tramo de rescate.
   */
  startRound() {
    if (this.isDestroyed || !this.isRunning) return;
    this._cancelAllTimers();

    this.activeTrialId++;
    this.trialResolved = false;
    this.isGasPressed = false;
    this.hasValidGoHold = false;
    this.drivingStartTime = null;
    this.goOnsetTimestamp = null;
    this.gasPressTimestamp = null;
    this.stopOnsetTimestamp = null;
    this.stopDeadlineTimestamp = null;
    this.gasReleaseTimestamp = null;
    this.lastTrialOutcome = null;

    // Asegurar que la ambulancia esté desacelerando/detenida al preparar nuevo ensayo
    if (typeof this.callbacks.onDrivingStateChange === 'function') {
      this.callbacks.onDrivingStateChange({ isDriving: false, speed: 0, phase: STATES.PREPARING });
    }

    // Decidir tipo de ensayo: STOP vs GO según stopRatio del nivel
    const rand = this.random();
    this.isStopTrial = rand < this.levelConfig.stopRatio;

    // Fijar copia inmutable del SSD programado para este ensayo antes de cualquier adaptación futura
    this.trialSsdMs = this.isStopTrial ? Number(this.currentSsdMs) : null;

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
      obstacle: this.currentObstacle,
      scheduledSsdMs: this.trialSsdMs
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

    this.trialResolved = false;
    this.isGasPressed = false;
    this.hasValidGoHold = false;
    this.gasPressTimestamp = null;
    this.gasReleaseTimestamp = null;
    this.stopOnsetTimestamp = null;
    this.stopDeadlineTimestamp = null;
    this.trialSsdMs = this.isStopTrial ? Number(this.currentSsdMs) : null;

    this.goOnsetTimestamp = this.now();
    this._transitionState(STATES.DRIVING_GO, {
      signalType: 'GO',
      obstacle: null,
      scheduledSsdMs: this.trialSsdMs
    });

    if (typeof this.callbacks.onSignalChange === 'function') {
      this.callbacks.onSignalChange({
        signalType: 'GO',
        obstacle: null,
        text: 'VÍA LIBRE: MANTÉN ECO-GAS'
      });
    }

    // Programación de timers según el tipo de ensayo y el nivel
    if (!this.isStopTrial) {
      // Ensayo Go: programar finalización por tiempo de viaje
      this.goCompletionTimer = this.scheduler.setTimeout(() => {
        this.goCompletionTimer = null;
        if (this.isGasPressed && this.hasValidGoHold) {
          this._resolveTrial(OUTCOMES.SUCCESSFUL_GO, this.now(), null, {
            action: 'GAS_HOLD_COMPLETE',
            discardReason: null
          });
        } else {
          this._resolveTrial(OUTCOMES.GO_OMISSION, this.now(), null, {
            action: 'NO_GAS_HOLD',
            discardReason: DISCARD_REASONS.GO_HOLD_OMITTED
          });
        }
      }, this.levelConfig.goDurationMs);
    } else if (!this.levelConfig.dynamicSwitch) {
      // Niveles 1 y 2: Stop-Signal tras retardo SSD fijo del nivel
      const scheduledSsd = this.trialSsdMs ?? this.currentSsdMs;
      this.stopSignalTimer = this.scheduler.setTimeout(() => {
        this.stopSignalTimer = null;
        this._triggerStopSignal();
      }, scheduledSsd);
    } else {
      // Nivel 3: Stop-Signal Dinámico en marcha (requiere iniciar presión en DRIVING_GO)
      // Si el usuario no pisa el acelerador dentro del tiempo de viaje, omisión Go
      this.goCompletionTimer = this.scheduler.setTimeout(() => {
        this.goCompletionTimer = null;
        if (!this.isGasPressed || !this.hasValidGoHold) {
          this._resolveTrial(OUTCOMES.GO_OMISSION, this.now(), null, {
            action: 'NO_GAS_HOLD',
            discardReason: DISCARD_REASONS.GO_HOLD_OMITTED
          });
        }
      }, this.levelConfig.goDurationMs);
    }
  }

  /**
   * Inicia mantener pulsado el acelerador (Eco-Gas).
   * Única fuente de verdad para iniciar la respuesta motora Go:
   * solo es válida cuando el ensayo se encuentra en estado DRIVING_GO.
   * @returns {boolean} true si la presión fue aceptada como inicio válido de marcha.
   */
  pressGas() {
    if (this.isDestroyed || !this.isRunning || this.isPaused) return false;
    if (this.trialResolved) return false;

    // Solo se acepta iniciar aceleración durante la señal verde activa (DRIVING_GO)
    if (this.state !== STATES.DRIVING_GO) {
      return false;
    }

    // Idempotencia ante repetición de pointerdown o keydown repeat sin liberación previa
    if (this.isGasPressed && this.hasValidGoHold) {
      return true;
    }

    const pressTime = this.now();
    this.isGasPressed = true;
    this.hasValidGoHold = true;
    this.gasPressTimestamp = pressTime;
    this.drivingStartTime = pressTime;

    if (typeof this.callbacks.onDrivingStateChange === 'function') {
      this.callbacks.onDrivingStateChange({ isDriving: true, speed: 45 });
    }

    // En Nivel 3 dinámico: al pisar acelerador en marcha verde, se programa el Stop-Signal con el SSD inmutable del ensayo
    if (this.isStopTrial && this.levelConfig.dynamicSwitch) {
      if (this.goCompletionTimer) {
        this.scheduler.clearTimeout(this.goCompletionTimer);
        this.goCompletionTimer = null;
      }
      if (!this.stopSignalTimer) {
        const scheduledSsd = this.trialSsdMs ?? this.currentSsdMs;
        this.trialSsdMs = scheduledSsd;
        this.stopSignalTimer = this.scheduler.setTimeout(() => {
          this.stopSignalTimer = null;
          this._triggerStopSignal();
        }, scheduledSsd);
      }
    }

    return true;
  }

  /**
   * Acción evaluada de soltar el acelerador (liberación del mismo puntero sobre ECO-GAS).
   * - Durante DRIVING_GO (antes de STOP): clasifica como ANTICIPATION (RELEASED_DURING_GO), nunca inhibición exitosa.
   * - Durante STOP_SIGNAL con presión continua válida iniciada en GO:
   *   * latencia < 150 ms -> ANTICIPATION (SUBPHYSIOLOGICAL_LATENCY)
   *   * 150 ms <= latencia <= stopWindowMs -> SUCCESSFUL_STOP
   *   * latencia > stopWindowMs (aunque el timer no haya corrido) -> COMMISSION (LATE_RELEASE_PAST_DEADLINE)
   * - Sin presión continua válida iniciada en GO: se ignora para puntuación (nunca éxito).
   * @returns {boolean} true si la liberación procesó una acción activa.
   */
  releaseGas() {
    if (this.isDestroyed || !this.isRunning || this.isPaused) {
      this._clearActiveHold('RELEASE_WHILE_INACTIVE', false);
      return false;
    }

    // Si no existía presión activa válida iniciada en GO, no puede evaluarse ni producir éxito Stop
    if (!this.isGasPressed || !this.hasValidGoHold) {
      this.isGasPressed = false;
      if (this.state === STATES.STOP_SIGNAL) {
        this.unheldStopAttempts++;
      }
      if (typeof this.callbacks.onDrivingStateChange === 'function') {
        this.callbacks.onDrivingStateChange({ isDriving: false, speed: 0 });
      }
      return false;
    }

    if (this.trialResolved) {
      this.isGasPressed = false;
      this.hasValidGoHold = false;
      return false;
    }

    const releaseTime = this.now();
    this.isGasPressed = false;
    this.gasReleaseTimestamp = releaseTime;

    if (typeof this.callbacks.onDrivingStateChange === 'function') {
      this.callbacks.onDrivingStateChange({ isDriving: false, speed: 0 });
    }

    if (this.state === STATES.DRIVING_GO) {
      // Soltó el acelerador en verde antes de que apareciera cualquier señal de STOP
      const rawRT = this.goOnsetTimestamp != null ? Math.round(releaseTime - this.goOnsetTimestamp) : 0;
      this._resolveTrial(OUTCOMES.ANTICIPATION, releaseTime, rawRT, {
        action: 'GAS_RELEASE_EARLY',
        discardReason: DISCARD_REASONS.RELEASED_DURING_GO
      });
      return true;
    }

    if (this.state === STATES.STOP_SIGNAL) {
      // Verificar que la señal de STOP ya se haya emitido con marca válida
      if (this.stopOnsetTimestamp == null) {
        this._resolveTrial(OUTCOMES.ANTICIPATION, releaseTime, 0, {
          action: 'GAS_RELEASE_EARLY',
          discardReason: DISCARD_REASONS.RELEASED_DURING_GO
        });
        return true;
      }

      // Cálculo directo por reloj monotónico sin depender del orden del callback de setTimeout
      const reactionTime = Math.round(releaseTime - this.stopOnsetTimestamp);
      const stopWindowMs = this.levelConfig.stopWindowMs;

      if (reactionTime < ANTICIPATION_THRESHOLD_MS) {
        // Latencia < 150 ms (regla provisional de producto para respuesta anticipatoria/subfisiológica)
        this._resolveTrial(OUTCOMES.ANTICIPATION, releaseTime, reactionTime, {
          action: 'GAS_RELEASE_EARLY',
          discardReason: DISCARD_REASONS.SUBPHYSIOLOGICAL_LATENCY
        });
      } else if (reactionTime > stopWindowMs) {
        // Liberación posterior al deadline aunque el callback de stopWindowTimer aún no haya corrido
        this._resolveTrial(OUTCOMES.COMMISSION, releaseTime, reactionTime, {
          action: 'GAS_RELEASE_LATE',
          discardReason: DISCARD_REASONS.LATE_RELEASE_PAST_DEADLINE
        });
      } else {
        // Detención exitosa dentro de la ventana inhibitoria [150 ms, stopWindowMs]
        this._resolveTrial(OUTCOMES.SUCCESSFUL_STOP, releaseTime, reactionTime, {
          action: 'GAS_RELEASE',
          discardReason: null
        });
      }
      return true;
    }

    return false;
  }

  /**
   * Método conservado exclusivamente por compatibilidad de firma pública / legado.
   * En el paradigma Touch-and-Hold con liberación sobre ECO-GAS, el botón STOP-FRENO
   * NO mide ni puntúa una acción alternativa en los ensayos evaluables.
   * @returns {boolean} false en ensayos puntuables de liberación.
   */
  pressBrake() {
    if (this.isDestroyed || !this.isRunning || this.isPaused) return false;
    this.legacyBrakeAttempts++;
    if (this.state === STATES.STOP_SIGNAL && !this.hasValidGoHold) {
      this.unheldStopAttempts++;
    }
    // No resuelve el ensayo ni altera isGasPressed si hay un hold activo, evitando un segundo canal de puntuación.
    // Si no hay presión activa de gas, garantiza que la ambulancia esté en estado desacelerado.
    if (!this.isGasPressed && typeof this.callbacks.onDrivingStateChange === 'function') {
      this.callbacks.onDrivingStateChange({ isDriving: false, speed: 0, legacyBrake: true });
    }
    return false;
  }

  /**
   * Interrumpe el ensayo actual por causas involuntarias (pointercancel, lostpointercapture,
   * pérdida de foco, cambio de orientación o navegación) sin clasificarlo como éxito ni error.
   * Si la sesión continúa activa y no está en pausa, reinicia limpiamente el tramo.
   * @param {string} [reason='INTERRUPTED']
   * @returns {boolean}
   */
  interruptHold(reason = 'INTERRUPTED') {
    if (this.isDestroyed || !this.isRunning) return false;

    const prevState = this.state;
    const wasActiveTrial = (
      prevState === STATES.PREPARING ||
      prevState === STATES.DRIVING_GO ||
      prevState === STATES.STOP_SIGNAL
    );

    this._cancelAllTimers();
    this._clearActiveHold(reason, true);

    if (!wasActiveTrial) {
      return false;
    }

    const interruptionRecord = {
      sessionRunId: this.sessionRunId,
      level: this.currentLevel,
      stateAtInterruption: prevState,
      reason: String(reason || 'INTERRUPTED'),
      timestamp: this.now(),
      scheduledSsdMs: this.trialSsdMs
    };

    this.interruptedTrials.push(interruptionRecord);
    if (this.levelBuckets[this.currentLevel]) {
      this.levelBuckets[this.currentLevel].interruptedTrials.push(interruptionRecord);
    }

    if (!this.isPaused) {
      this.startRound();
    }

    return true;
  }

  /**
   * Limpia el estado de presión del acelerador sin evaluar el ensayo.
   * @param {string} reason
   * @param {boolean} notifyDriving
   */
  _clearActiveHold(reason = 'CLEAR', notifyDriving = true) {
    const wasPressed = this.isGasPressed;
    this.isGasPressed = false;
    this.hasValidGoHold = false;
    if ((wasPressed || notifyDriving) && typeof this.callbacks.onDrivingStateChange === 'function') {
      this.callbacks.onDrivingStateChange({ isDriving: false, speed: 0, reason });
    }
  }

  /**
   * Dispara la señal de Stop (luz roja y/u obstáculo en la calzada).
   */
  _triggerStopSignal() {
    if (this.isDestroyed || !this.isRunning || this.isPaused) return;
    if (this.state !== STATES.DRIVING_GO || this.trialResolved) return;

    const appliedSsdMs = this.trialSsdMs ?? this.currentSsdMs;
    this.trialSsdMs = appliedSsdMs;
    this.stopOnsetTimestamp = this.now();
    this.stopDeadlineTimestamp = this.stopOnsetTimestamp + this.levelConfig.stopWindowMs;

    this._transitionState(STATES.STOP_SIGNAL, {
      signalType: 'STOP',
      obstacle: this.currentObstacle,
      ssdMs: appliedSsdMs
    });

    if (typeof this.callbacks.onSignalChange === 'function') {
      this.callbacks.onSignalChange({
        signalType: 'STOP',
        obstacle: this.currentObstacle,
        text: this.currentObstacle
          ? `🛑 ¡ALERTA: ${this.currentObstacle.name.toUpperCase()}! SUELTA ECO-GAS`
          : '🛑 ¡SEÑAL ROJA: SUELTA ECO-GAS!'
      });
    }

    // Iniciar ventana máxima de frenado antes de clasificar error de comisión
    this.stopWindowTimer = this.scheduler.setTimeout(() => {
      this.stopWindowTimer = null;
      const discardReason = this.hasValidGoHold
        ? DISCARD_REASONS.STOP_WINDOW_EXPIRED_HOLDING
        : DISCARD_REASONS.NO_VALID_GO_HOLD;
      const actionCode = this.hasValidGoHold ? 'GAS_CONTINUE' : 'NO_GAS_HOLD';
      this._resolveTrial(OUTCOMES.COMMISSION, this.now(), this.levelConfig.stopWindowMs, {
        action: actionCode,
        discardReason
      });
    }, this.levelConfig.stopWindowMs);
  }

  /**
   * Resuelve el ensayo una única vez, clasifica outcome, registra el SSD aplicado
   * antes de actualizar el staircase y detiene la marcha de la ambulancia.
   * @param {string} outcome
   * @param {number} actionTimestamp
   * @param {number|null} reactionTimeMs
   * @param {Object} [meta]
   */
  _resolveTrial(outcome, actionTimestamp, reactionTimeMs = null, meta = {}) {
    if (this.trialResolved || this.isDestroyed || !this.isRunning) return null;
    this.trialResolved = true;

    this._cancelAllTimers();

    const resolvedAt = actionTimestamp != null ? actionTimestamp : this.now();
    const hadValidGoHold = Boolean(this.hasValidGoHold);
    const gasPressTs = this.gasPressTimestamp;
    const gasReleaseTs = this.gasReleaseTimestamp;

    // Detener siempre el comando de aceleración y notificar desaceleración visual al resolver cualquier ensayo
    this.isGasPressed = false;
    this.hasValidGoHold = false;
    if (typeof this.callbacks.onDrivingStateChange === 'function') {
      this.callbacks.onDrivingStateChange({ isDriving: false, speed: 0, outcome });
    }

    this.totalAttempts++;
    this.sessionTrialIndex++;

    const bucket = this.levelBuckets[this.currentLevel] || createEmptyLevelBucket(
      this.currentLevel,
      this.levelConfig.initialSsdMs
    );
    this.levelBuckets[this.currentLevel] = bucket;
    bucket.totalAttempts++;

    // Capturar copia inmutable del SSD programado y aplicado en este ensayo ANTES de adaptar currentSsdMs
    const isStopContext = Boolean(this.isStopTrial || outcome === OUTCOMES.SUCCESSFUL_STOP || outcome === OUTCOMES.COMMISSION);
    const appliedSsdMs = isStopContext ? Number(this.trialSsdMs ?? this.currentSsdMs) : null;

    // Registrar SSD aplicado en el historial solo para ensayos Stop evaluados (SUCCESSFUL_STOP / COMMISSION)
    // No se contamina con ensayos GO ni con anticipaciones previas a la inhibición evaluable.
    if (isStopContext && (outcome === OUTCOMES.SUCCESSFUL_STOP || outcome === OUTCOMES.COMMISSION)) {
      this.ssdHistory.push(appliedSsdMs);
      bucket.ssdHistory.push(appliedSsdMs);
    }

    let isSuccess = false;
    let points = 0;

    if (outcome === OUTCOMES.SUCCESSFUL_STOP) {
      isSuccess = true;
      points = 15;
      this.successfulStops++;
      bucket.successfulStops++;
      this.roundsWon++;
      // Adaptar SSD hacia mayor dificultad únicamente para el siguiente intento en Nivel 3
      if (this.levelConfig.dynamicSwitch && isStopContext) {
        this.currentSsdMs = Math.min(MAX_SSD_MS, appliedSsdMs + SSD_STEP_MS);
      }
    } else if (outcome === OUTCOMES.SUCCESSFUL_GO) {
      isSuccess = true;
      points = 10;
      this.successfulGos++;
      bucket.successfulGos++;
      this.roundsWon++;
    } else if (outcome === OUTCOMES.COMMISSION) {
      isSuccess = false;
      points = 0;
      this.commissions++;
      bucket.commissions++;
      this.energy = Math.max(70, this.energy - 4);
      // Reducir SSD para facilitar la inhibición motora únicamente para el siguiente intento en Nivel 3
      if (this.levelConfig.dynamicSwitch && isStopContext) {
        this.currentSsdMs = Math.max(MIN_SSD_MS, appliedSsdMs - SSD_STEP_MS);
      }
    } else if (outcome === OUTCOMES.ANTICIPATION) {
      isSuccess = false;
      points = 0;
      this.anticipations++;
      bucket.anticipations++;
    } else if (outcome === OUTCOMES.GO_OMISSION) {
      isSuccess = false;
      points = 0;
      this.goOmissions++;
      bucket.goOmissions++;
    }

    this.score += points;
    if (typeof this.callbacks.onScoreChange === 'function') {
      this.callbacks.onScoreChange(this.score);
    }

    const nextSsdMs = isStopContext ? this.currentSsdMs : null;
    const meanSSD = this.getMeanSSD();
    const goReactionTimeMs = (gasPressTs != null && this.goOnsetTimestamp != null)
      ? Math.round(gasPressTs - this.goOnsetTimestamp)
      : null;
    const holdEndTs = gasReleaseTs != null ? gasReleaseTs : resolvedAt;
    const holdDurationMs = (gasPressTs != null && holdEndTs != null)
      ? Math.max(0, Math.round(holdEndTs - gasPressTs))
      : null;
    const stopReleaseLatencyMs = (gasReleaseTs != null && this.stopOnsetTimestamp != null)
      ? Math.round(gasReleaseTs - this.stopOnsetTimestamp)
      : null;

    const defaultAction = outcome === OUTCOMES.SUCCESSFUL_STOP
      ? 'GAS_RELEASE'
      : (outcome === OUTCOMES.COMMISSION
        ? (hadValidGoHold ? 'GAS_CONTINUE' : 'NO_GAS_HOLD')
        : (outcome === OUTCOMES.SUCCESSFUL_GO
          ? 'GAS_HOLD_COMPLETE'
          : (outcome === OUTCOMES.GO_OMISSION ? 'NO_GAS_HOLD' : 'GAS_RELEASE_EARLY')));

    const trialResult = {
      trialUid: `TR_${this.sessionRunId}_${this.sessionTrialIndex}`,
      sessionRunId: this.sessionRunId,
      trialIndex: this.sessionTrialIndex,
      levelTrialIndex: this.totalAttempts,
      level: this.currentLevel,
      signalType: isStopContext ? 'STOP' : 'GO',
      obstacle: this.currentObstacle ? this.currentObstacle.id : null,
      obstacleName: this.currentObstacle ? this.currentObstacle.name : null,
      outcome,
      action: meta.action || defaultAction,
      discardReason: meta.discardReason !== undefined ? meta.discardReason : null,
      hadValidGoHold,
      isSuccess,
      points,
      score: this.score,
      ssdMs: appliedSsdMs,
      nextSsdMs,
      goOnsetTimestamp: this.goOnsetTimestamp,
      gasPressTimestamp: gasPressTs,
      stopOnsetTimestamp: this.stopOnsetTimestamp,
      gasReleaseTimestamp: gasReleaseTs,
      actionTimestamp: resolvedAt,
      goReactionTimeMs,
      holdDurationMs,
      stopReleaseLatencyMs,
      reactionTimeMs,
      roundsWon: this.roundsWon,
      roundsGoal: this.roundsGoal,
      energy: this.energy,
      meanSSD
    };

    this.lastTrialOutcome = trialResult;
    this.trialHistory.push(trialResult);
    bucket.trialHistory.push(trialResult);
    this.sessionTrialHistory.push(trialResult);

    this._transitionState(STATES.FEEDBACK, trialResult);

    if (typeof this.callbacks.onTrialFeedback === 'function') {
      this.callbacks.onTrialFeedback(trialResult);
    }

    // Breve pausa para asimilar feedback formativo antes del siguiente tramo
    this.feedbackTimer = this.scheduler.setTimeout(() => {
      this.feedbackTimer = null;
      this._handlePostFeedback(isSuccess);
    }, 1200);

    return trialResult;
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
    this._clearActiveHold('LEVEL_COMPLETE', true);

    const starsWon = this.commissions === 0 ? 3 : (this.commissions <= 2 ? 2 : 1);
    const meanSSD = this.getMeanSSD();
    const levelsSummary = {
      1: this.qa.getLevelStats(1),
      2: this.qa.getLevelStats(2),
      3: this.qa.getLevelStats(3)
    };

    if (this.currentLevel >= 3) {
      const victoryData = {
        totalScore: this.score,
        starsWon,
        successfulStops: this.successfulStops,
        commissions: this.commissions,
        anticipations: this.anticipations,
        totalAttempts: this.totalAttempts,
        meanSSD,
        levels: levelsSummary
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
        meanSSD,
        levelStats: this.qa.getLevelStats(this.currentLevel)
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

  /**
   * Pausa el modelo en cualquier fase cancelando temporizadores y liberando la marcha
   * sin evaluar la liberación como respuesta de ensayo.
   * @param {Object} [options]
   */
  pause(options = {}) {
    if (!this.isRunning || this.isPaused || this.isDestroyed) return;
    super.pause(options);
    this._cancelAllTimers();

    if (
      this.state === STATES.PREPARING ||
      this.state === STATES.DRIVING_GO ||
      this.state === STATES.STOP_SIGNAL
    ) {
      const pauseRecord = {
        sessionRunId: this.sessionRunId,
        level: this.currentLevel,
        stateAtInterruption: this.state,
        reason: (options && options.reason) ? String(options.reason) : 'PAUSE',
        timestamp: this.now(),
        scheduledSsdMs: this.trialSsdMs
      };
      this.interruptedTrials.push(pauseRecord);
      if (this.levelBuckets[this.currentLevel]) {
        this.levelBuckets[this.currentLevel].interruptedTrials.push(pauseRecord);
      }
    }

    this._clearActiveHold('PAUSE', true);
  }

  /**
   * Reanuda el modelo tras una pausa:
   * - Si estaba en una fase de ensayo incompleto (PREPARING, DRIVING_GO, STOP_SIGNAL),
   *   reinicia limpiamente la ronda para no reprogramar tiempos ambiguos.
   * - Si estaba en FEEDBACK (ensayo ya resuelto), reprograma la transición post-feedback
   *   para no bloquear la progresión de la partida.
   * @param {Object} [options]
   */
  resume(options = {}) {
    if (!this.isRunning || !this.isPaused || this.isDestroyed) return;
    super.resume(options);

    if (
      this.state === STATES.PREPARING ||
      this.state === STATES.DRIVING_GO ||
      this.state === STATES.STOP_SIGNAL
    ) {
      this.startRound();
    } else if (this.state === STATES.FEEDBACK) {
      const wasSuccess = this.lastTrialOutcome ? Boolean(this.lastTrialOutcome.isSuccess) : false;
      this.feedbackTimer = this.scheduler.setTimeout(() => {
        this.feedbackTimer = null;
        this._handlePostFeedback(wasSuccess);
      }, 400);
    }
  }

  stop() {
    super.stop();
    this._cancelAllTimers();
    this._clearActiveHold('STOP', true);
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
  globalThis.DISCARD_REASONS = DISCARD_REASONS;
  globalThis.ANTICIPATION_THRESHOLD_MS = ANTICIPATION_THRESHOLD_MS;
}
if (typeof window !== 'undefined') {
  window.RescueGameModel = RescueGameModel;
  window.RESCUE_LEVELS = RESCUE_LEVELS;
  window.OBSTACLES = OBSTACLES;
  window.OBSTACLE_KEYS = OBSTACLE_KEYS;
  window.STATES = STATES;
  window.OUTCOMES = OUTCOMES;
  window.DISCARD_REASONS = DISCARD_REASONS;
  window.ANTICIPATION_THRESHOLD_MS = ANTICIPATION_THRESHOLD_MS;
}
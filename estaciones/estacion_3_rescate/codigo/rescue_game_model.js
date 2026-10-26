/**
 * Neuroaventura: RescueGameModel (Estación 3 - Ruta de Rescate)
 * Modelo neurocognitivo puro desacoplado del DOM para entrenamiento de
 * Control Inhibitorio Motor y Paradigma Stop-Signal Task (SST / Go / No-Go)
 * bajo modalidad Touch-and-Hold con liberación ante señal de parada.
 *
 * NOTAS METODOLÓGICAS Y DE ARQUITECTURA (Intervención 02):
 * 1. Única respuesta inhibitoria evaluada: mantener presionado ECO-GAS en DRIVING_GO
 *    (pressGas) y liberar ECO-GAS (releaseGas) al aparecer STOP_SIGNAL.
 *    pressBrake() se mantiene como no-op (retorna false) para compatibilidad de firma
 *    sin constituir jamás una segunda vía de respuesta experimental.
 * 2. En todos los niveles (1, 2 y 3), la señal STOP solo se programa una vez que el
 *    jugador ha iniciado una presión válida de ECO-GAS en DRIVING_GO. Si nunca inicia
 *    ECO-GAS, el ensayo finaliza como GO_OMISSION (NO_VALID_GO_HOLD) sin clasificarse
 *    como COMMISSION ni contaminar la estimación de inhibición ni ssdHistory.
 * 3. En ensayos Stop con staircase dinámico (Nivel 3), una liberación prematura
 *    (ANTICIPATION) se trata coherentemente como un ensayo Stop fallido para el ajuste
 *    del siguiente SSD (-50 ms hasta MIN_SSD_MS), sin convertirla jamás en éxito.
 * 4. La duración de misión (missionDurationMs: mín. 60 s / 180 s / 300 s en niveles 1/2/3)
 *    es independiente de goDurationMs (duración máxima de un ensayo individual) y acumula
 *    exclusivamente tiempo activo de conducción/ensayo mediante el reloj monotónico inyectado
 *    (excluyendo PREPARING, FEEDBACK, NAVIGATION, pausas, modales y ajustes).
 * 5. La generación de ruta (curvas, giros de 90° e intersecciones) utiliza un PRNG
 *    determinista propio (SeededRouteRNG) completamente aislado de this.rng para no
 *    alterar nunca la secuencia pseudoaleatoria de ensayos SST.
 * 6. Las decisiones de giro ocurren en el estado no experimental NAVIGATION, nunca
 *    simultáneamente con STOP_SIGNAL ni durante la ventana SSD, y no emiten eventos RESCUE_SST.
 * 7. El SSD medio (meanSSD) NO equivale a SSRT. Las marcas temporales observadas por JS
 *    representan tiempos de software y no descuentan la latencia física del panel/digitalizador.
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

const ONE_MINUTE_MS = 60 * 1000;

export const RESCUE_SETTINGS_STORAGE_KEY = 'neuroaventura_rescue_settings_v1';

/**
 * Configuración centralizada y validada de duración mínima de misión por nivel.
 */
export const RESCUE_MISSION_DURATION_CONFIG = Object.freeze({
  1: Object.freeze({
    level: 1,
    minMinutes: 1,
    defaultMinutes: 1,
    maxMinutes: 30,
    minDurationMs: 1 * ONE_MINUTE_MS,
    defaultDurationMs: 1 * ONE_MINUTE_MS,
    maxDurationMs: 30 * ONE_MINUTE_MS
  }),
  2: Object.freeze({
    level: 2,
    minMinutes: 3,
    defaultMinutes: 3,
    maxMinutes: 30,
    minDurationMs: 3 * ONE_MINUTE_MS,
    defaultDurationMs: 3 * ONE_MINUTE_MS,
    maxDurationMs: 30 * ONE_MINUTE_MS
  }),
  3: Object.freeze({
    level: 3,
    minMinutes: 5,
    defaultMinutes: 5,
    maxMinutes: 30,
    minDurationMs: 5 * ONE_MINUTE_MS,
    defaultDurationMs: 5 * ONE_MINUTE_MS,
    maxDurationMs: 30 * ONE_MINUTE_MS
  })
});

/**
 * Valida y normaliza un objeto de ajustes de duración de misión garantizando
 * que ningún nivel quede por debajo de su mínimo clínico/operativo (1, 3 y 5 min).
 * @param {Object} [rawSettings]
 * @returns {{ level1DurationMs: number, level2DurationMs: number, level3DurationMs: number }}
 */
export function validateRescueMissionSettings(rawSettings = {}) {
  const src = rawSettings && typeof rawSettings === 'object' ? rawSettings : {};
  const clampLevelDuration = (lvl, candidateMs, candidateMinutes) => {
    const cfg = RESCUE_MISSION_DURATION_CONFIG[lvl];
    let ms = cfg.defaultDurationMs;
    if (Number.isFinite(Number(candidateMs)) && Number(candidateMs) > 0) {
      ms = Math.round(Number(candidateMs));
    } else if (Number.isFinite(Number(candidateMinutes)) && Number(candidateMinutes) > 0) {
      ms = Math.round(Number(candidateMinutes) * ONE_MINUTE_MS);
    }
    return Math.max(cfg.minDurationMs, Math.min(cfg.maxDurationMs, ms));
  };

  return {
    level1DurationMs: clampLevelDuration(1, src.level1DurationMs ?? src[1], src.level1Minutes),
    level2DurationMs: clampLevelDuration(2, src.level2DurationMs ?? src[2], src.level2Minutes),
    level3DurationMs: clampLevelDuration(3, src.level3DurationMs ?? src[3], src.level3Minutes)
  };
}

/**
 * Lee la configuración persistida del Panel de ajustes de Estación 3.
 * @param {Storage} [storage]
 * @returns {{ level1DurationMs: number, level2DurationMs: number, level3DurationMs: number }}
 */
export function loadRescueMissionSettings(storage = null) {
  const targetStorage = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
  if (!targetStorage || typeof targetStorage.getItem !== 'function') {
    return validateRescueMissionSettings({});
  }
  try {
    const raw = targetStorage.getItem(RESCUE_SETTINGS_STORAGE_KEY);
    if (!raw) return validateRescueMissionSettings({});
    return validateRescueMissionSettings(JSON.parse(raw));
  } catch (_) {
    return validateRescueMissionSettings({});
  }
}

/**
 * Guarda la configuración validada del Panel de ajustes de Estación 3 sin tocar progreso ni telemetría.
 * @param {Object} newSettings
 * @param {Storage} [storage]
 * @returns {{ level1DurationMs: number, level2DurationMs: number, level3DurationMs: number }}
 */
export function saveRescueMissionSettings(newSettings = {}, storage = null) {
  const validated = validateRescueMissionSettings(newSettings);
  const targetStorage = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
  if (targetStorage && typeof targetStorage.setItem === 'function') {
    try {
      targetStorage.setItem(RESCUE_SETTINGS_STORAGE_KEY, JSON.stringify({
        version: 1,
        ...validated,
        updatedAt: new Date().toISOString()
      }));
    } catch (_) {}
  }
  return validated;
}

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
    missionDurationMs: RESCUE_MISSION_DURATION_CONFIG[1].defaultDurationMs,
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
    missionDurationMs: RESCUE_MISSION_DURATION_CONFIG[2].defaultDurationMs,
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
    missionDurationMs: RESCUE_MISSION_DURATION_CONFIG[3].defaultDurationMs,
    stopRatio: 0.65
  }
]);

export const STATES = Object.freeze({
  IDLE: 'IDLE',
  PREPARING: 'PREPARING',
  DRIVING_GO: 'DRIVING_GO',
  STOP_SIGNAL: 'STOP_SIGNAL',
  NAVIGATION: 'NAVIGATION',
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

export const ROAD_SEGMENT_TYPES = Object.freeze({
  STRAIGHT: 'STRAIGHT',
  CURVE_LEFT: 'CURVE_LEFT',
  CURVE_RIGHT: 'CURVE_RIGHT',
  SHARP_LEFT: 'SHARP_LEFT',
  SHARP_RIGHT: 'SHARP_RIGHT',
  TURN_90_LEFT: 'TURN_90_LEFT',
  TURN_90_RIGHT: 'TURN_90_RIGHT',
  JUNCTION_LEFT_RIGHT: 'JUNCTION_LEFT_RIGHT'
});

/**
 * Generador pseudoaleatorio determinista con semilla propia para la ruta/visuales.
 * Garantiza que la generación de carretera e intersecciones jamás consuma valores
 * del RNG de los ensayos experimentales SST.
 */
export class SeededRouteRNG {
  constructor(seed = 4203) {
    this.initialSeed = (Number(seed) >>> 0) || 4203;
    this.state = this.initialSeed;
    this.callCount = 0;
  }

  reset(seed = this.initialSeed) {
    this.initialSeed = (Number(seed) >>> 0) || 4203;
    this.state = this.initialSeed;
    this.callCount = 0;
  }

  random() {
    this.callCount++;
    let t = (this.state += 0x6D2B79F5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
}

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
    navigationHistory: [],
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
   * @param {Function} [callbacks.onNavigationChange]
   * @param {Function} [callbacks.onNavigationResult]
   * @param {Function} [callbacks.onRouteSegmentChange]
   * @param {Function} [callbacks.onLevelComplete]
   * @param {Function} [callbacks.onVictory]
   * @param {Function} [callbacks.onScoreChange]
   * @param {Object} [options]
   * @param {SystemClock} [options.clock]
   * @param {SystemRNG} [options.rng]
   * @param {SystemScheduler} [options.scheduler]
   * @param {number} [options.routeSeed]
   * @param {SeededRouteRNG} [options.routeRng]
   * @param {Object} [options.missionSettings]
   */
  constructor(callbacks = {}, options = {}) {
    super(options);
    this.callbacks = callbacks || {};

    // RNG independiente para la ruta para no alterar jamás la secuencia RNG de ensayos SST
    this.routeSeed = options.routeSeed ?? 4203;
    this.routeRng = options.routeRng || new SeededRouteRNG(this.routeSeed);

    // Configuración de duración de misión (aplicada al iniciar nivel/misión)
    this.configuredSettings = validateRescueMissionSettings(
      options.missionSettings || loadRescueMissionSettings(options.storage)
    );
    this.pendingSettings = { ...this.configuredSettings };

    this.currentLevel = 1;
    this.levelConfig = this.getLevelConfig(1);
    this.state = STATES.IDLE;

    this.score = 0;
    this.roundsWon = 0;
    this.roundsGoal = this.levelConfig.roundsGoal;
    this.missionDurationMs = this._getConfiguredDurationForLevel(1, this.configuredSettings);
    this.activeMissionElapsedMs = 0;
    this._activeSegmentStartTs = null;
    this.isOverlayOpen = false;

    this.totalAttempts = 0;
    this.successfulStops = 0;
    this.commissions = 0;
    this.anticipations = 0;
    this.goOmissions = 0;
    this.successfulGos = 0;
    this.energy = 100;

    // Contadores de sesión para evitar indexación duplicada tras reinicios o cambios de nivel
    this.sessionRunId = 1;
    this.sessionTrialIndex = 0;
    this.sessionTrialHistory = [];
    this.interruptedTrials = [];
    this.pausedTrialSnapshot = null;
    this.legacyBrakeAttempts = 0;
    this.unheldStopAttempts = 0;

    // Estado de ruta y navegación (no experimental)
    this.routeSequence = [];
    this.routeSegmentIndex = 0;
    this.currentRouteSegment = null;
    this.navigationCorrectCount = 0;
    this.navigationErrorCount = 0;
    this.navigationHistory = [];
    this._initRouteSequence(this.routeSeed);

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
      getMissionDurationMs: () => this.missionDurationMs,
      setMissionDurationMs: (ms) => { this.missionDurationMs = Math.max(0, Number(ms)); },
      getActiveMissionElapsedMs: () => this.getActiveMissionElapsedMs(),
      setActiveMissionElapsedMs: (ms) => {
        this.activeMissionElapsedMs = Math.max(0, Number(ms));
        if (this._activeSegmentStartTs != null) {
          this._activeSegmentStartTs = this.now();
        }
      },
      getConfiguredSettings: () => ({ ...this.configuredSettings }),
      getPendingSettings: () => ({ ...this.pendingSettings }),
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
      getPausedTrialSnapshot: () => (this.pausedTrialSnapshot ? { ...this.pausedTrialSnapshot } : null),
      getRouteSequence: () => this.routeSequence.map((s) => ({ ...s })),
      getCurrentRouteSegment: () => (this.currentRouteSegment ? { ...this.currentRouteSegment } : null),
      getNavigationHistory: () => [...this.navigationHistory],
      resetRouteWithSeed: (seed) => this._initRouteSequence(seed),
      startNavigation: (segmentOverride = null) => this.enterNavigationDecision(segmentOverride),
      chooseTurnDirection: (dir) => this.chooseTurnDirection(dir),
      getLevelStats: (level = this.currentLevel) => {
        const b = this.levelBuckets[level];
        if (!b) return null;
        return {
          ...b,
          ssdHistory: [...b.ssdHistory],
          trialHistory: [...b.trialHistory],
          interruptedTrials: [...b.interruptedTrials],
          navigationHistory: [...b.navigationHistory],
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
      forceCompleteTrial: (outcome, reactionTimeMs = null) => {
        if (outcome === OUTCOMES.SUCCESSFUL_GO || outcome === OUTCOMES.SUCCESSFUL_STOP) {
          this.hasValidGoHold = true;
        }
        const res = this._resolveTrial(outcome, this.now(), reactionTimeMs);
        if (this.roundsWon >= this.roundsGoal && this.activeMissionElapsedMs === 0) {
          this.activeMissionElapsedMs = this.missionDurationMs;
        }
        return res;
      },
      flushFeedback: () => {
        if (this.feedbackTimer) {
          this.scheduler.clearTimeout(this.feedbackTimer);
          this.feedbackTimer = null;
        }
        this._handlePostFeedback(this.lastTrialOutcome ? this.lastTrialOutcome.isSuccess : false, { skipAutoNavigation: true });
      },
      flushTimers: () => this._cancelAllTimers()
    });
  }

  _getConfiguredDurationForLevel(levelNumber, settingsObj = this.configuredSettings) {
    const validLevel = Math.max(1, Math.min(3, Number(levelNumber) || 1));
    const validated = validateRescueMissionSettings(settingsObj);
    if (validLevel === 1) return validated.level1DurationMs;
    if (validLevel === 2) return validated.level2DurationMs;
    return validated.level3DurationMs;
  }

  /**
   * Actualiza los ajustes para futuras ejecuciones de misión sin alterar retroactivamente
   * la duración de una misión que ya se encuentre activa en curso.
   * @param {Object} newSettings
   * @returns {{ level1DurationMs: number, level2DurationMs: number, level3DurationMs: number }}
   */
  updateMissionSettingsForNextRun(newSettings = {}) {
    this.pendingSettings = validateRescueMissionSettings(newSettings);
    if (!this.isRunning || this.state === STATES.IDLE || this.state === STATES.LEVEL_COMPLETE || this.state === STATES.VICTORY) {
      this.configuredSettings = { ...this.pendingSettings };
      this.missionDurationMs = this._getConfiguredDurationForLevel(this.currentLevel, this.configuredSettings);
    }
    return { ...this.pendingSettings };
  }

  /**
   * Genera una secuencia determinista de tramos de carretera usando exclusivamente
   * this.routeRng (aislado del RNG de ensayos SST).
   * @param {number} [seed]
   * @param {number} [count=24]
   */
  _initRouteSequence(seed = this.routeSeed, count = 24) {
    this.routeSeed = (Number(seed) >>> 0) || 4203;
    this.routeRng.reset(this.routeSeed);

    const patternTypes = [
      ROAD_SEGMENT_TYPES.STRAIGHT,
      ROAD_SEGMENT_TYPES.CURVE_LEFT,
      ROAD_SEGMENT_TYPES.JUNCTION_LEFT_RIGHT,
      ROAD_SEGMENT_TYPES.CURVE_RIGHT,
      ROAD_SEGMENT_TYPES.SHARP_LEFT,
      ROAD_SEGMENT_TYPES.TURN_90_RIGHT,
      ROAD_SEGMENT_TYPES.STRAIGHT,
      ROAD_SEGMENT_TYPES.SHARP_RIGHT,
      ROAD_SEGMENT_TYPES.TURN_90_LEFT
    ];

    this.routeSequence = [];
    for (let i = 0; i < count; i++) {
      const baseType = patternTypes[i % patternTypes.length];
      const rngVal = this.routeRng.random();
      let type = baseType;
      let correctDirection = null;
      let targetCurve = 0;
      let requiresTurnDecision = false;

      if (type === ROAD_SEGMENT_TYPES.STRAIGHT) {
        targetCurve = 0;
      } else if (type === ROAD_SEGMENT_TYPES.CURVE_LEFT) {
        targetCurve = -0.45;
      } else if (type === ROAD_SEGMENT_TYPES.CURVE_RIGHT) {
        targetCurve = 0.45;
      } else if (type === ROAD_SEGMENT_TYPES.SHARP_LEFT) {
        targetCurve = -0.82;
      } else if (type === ROAD_SEGMENT_TYPES.SHARP_RIGHT) {
        targetCurve = 0.82;
      } else if (type === ROAD_SEGMENT_TYPES.TURN_90_LEFT) {
        requiresTurnDecision = true;
        correctDirection = 'LEFT';
        targetCurve = -1.15;
      } else if (type === ROAD_SEGMENT_TYPES.TURN_90_RIGHT) {
        requiresTurnDecision = true;
        correctDirection = 'RIGHT';
        targetCurve = 1.15;
      } else if (type === ROAD_SEGMENT_TYPES.JUNCTION_LEFT_RIGHT) {
        requiresTurnDecision = true;
        correctDirection = rngVal < 0.5 ? 'LEFT' : 'RIGHT';
        targetCurve = correctDirection === 'LEFT' ? -0.95 : 0.95;
      }

      this.routeSequence.push({
        index: i,
        type,
        requiresTurnDecision,
        correctDirection,
        targetCurve,
        label: requiresTurnDecision
          ? (correctDirection === 'LEFT' ? '⬅️ GIRA A LA IZQUIERDA' : '➡️ GIRA A LA DERECHA')
          : (targetCurve < -0.6 ? '↩️ CURVA CERRADA IZQUIERDA' : (targetCurve > 0.6 ? '↪️ CURVA CERRADA DERECHA' : '🛣️ RUTA PRINCIPAL'))
      });
    }

    this.routeSegmentIndex = 0;
    this.currentRouteSegment = this.routeSequence[0] || null;
    return this.routeSequence;
  }

  _advanceRouteSegment() {
    if (!this.routeSequence || this.routeSequence.length === 0) {
      this._initRouteSequence(this.routeSeed);
    }
    this.routeSegmentIndex = (this.routeSegmentIndex + 1) % this.routeSequence.length;
    this.currentRouteSegment = this.routeSequence[this.routeSegmentIndex];
    if (typeof this.callbacks.onRouteSegmentChange === 'function') {
      this.callbacks.onRouteSegmentChange({ ...this.currentRouteSegment });
    }
    return this.currentRouteSegment;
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
    this._flushActiveMissionTime();
    this._activeSegmentStartTs = null;
    this._cancelAllTimers();
    this._clearActiveHold('SET_LEVEL', true);

    this.configuredSettings = { ...this.pendingSettings };
    this.currentLevel = Math.max(1, Math.min(3, Number(levelNumber) || 1));
    this.levelConfig = this.getLevelConfig(this.currentLevel);
    this.roundsGoal = this.levelConfig.roundsGoal;
    this.missionDurationMs = this._getConfiguredDurationForLevel(this.currentLevel, this.configuredSettings);
    this.activeMissionElapsedMs = 0;
    this.roundsWon = 0;
    this.currentSsdMs = this.levelConfig.initialSsdMs;
    this.trialSsdMs = null;
    this.pausedTrialSnapshot = null;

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
    this.configuredSettings = { ...this.pendingSettings };
    this.missionDurationMs = this._getConfiguredDurationForLevel(this.currentLevel, this.configuredSettings);
    this.activeMissionElapsedMs = 0;
    this._activeSegmentStartTs = null;
    this.pausedTrialSnapshot = null;
    this.roundsWon = 0;
    this.currentSsdMs = this.levelConfig.initialSsdMs;
    this.energy = 100;
    this._resetCurrentLevelTracking();

    if (typeof this.callbacks.onRouteSegmentChange === 'function' && this.currentRouteSegment) {
      this.callbacks.onRouteSegmentChange({ ...this.currentRouteSegment });
    }

    this.startRound();
  }

  /**
   * Calcula y sincroniza el tiempo activo de misión transcurrido usando exclusivamente
   * el reloj monotónico inyectado (solo avanza en DRIVING_GO y STOP_SIGNAL cuando no hay pausa ni overlay).
   * @returns {number}
   */
  getActiveMissionElapsedMs() {
    this._flushActiveMissionTime();
    return this.activeMissionElapsedMs;
  }

  _startActiveMissionClock() {
    if (!this.isRunning || this.isPaused || this.isDestroyed || this.isOverlayOpen) {
      this._activeSegmentStartTs = null;
      return;
    }
    if (this.state === STATES.DRIVING_GO || this.state === STATES.STOP_SIGNAL) {
      if (this._activeSegmentStartTs == null) {
        this._activeSegmentStartTs = this.now();
      }
    }
  }

  _flushActiveMissionTime() {
    if (
      this._activeSegmentStartTs != null &&
      this.isRunning &&
      !this.isPaused &&
      !this.isDestroyed &&
      !this.isOverlayOpen &&
      (this.state === STATES.DRIVING_GO || this.state === STATES.STOP_SIGNAL)
    ) {
      const currentTs = this.now();
      const delta = Math.max(0, currentTs - this._activeSegmentStartTs);
      this.activeMissionElapsedMs += delta;
      this._activeSegmentStartTs = currentTs;
    } else {
      this._activeSegmentStartTs = null;
    }
  }

  /**
   * Notifica apertura/cierre de paneles superpuestos (ajustes, confirmación) para no acumular
   * tiempo activo de misión mientras el niño no está en conducción activa.
   * @param {boolean} isOpen
   */
  setOverlayOpen(isOpen) {
    this._flushActiveMissionTime();
    this.isOverlayOpen = Boolean(isOpen);
    if (this.isOverlayOpen) {
      this._activeSegmentStartTs = null;
    } else {
      this._startActiveMissionClock();
    }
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
   * Inicia una nueva ronda/tramo experimental SST.
   * Nota: durante PREPARING no avanza el tiempo activo de misión.
   */
  startRound() {
    if (this.isDestroyed || !this.isRunning) return;
    this._flushActiveMissionTime();
    this._activeSegmentStartTs = null;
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

    if (typeof this.callbacks.onDrivingStateChange === 'function') {
      this.callbacks.onDrivingStateChange({ isDriving: false, speed: 0, phase: STATES.PREPARING });
    }

    if (typeof this.callbacks.onNavigationChange === 'function') {
      this.callbacks.onNavigationChange({
        isActive: false,
        segment: this.currentRouteSegment ? { ...this.currentRouteSegment } : null
      });
    }

    // Decidir tipo de ensayo: STOP vs GO según stopRatio del nivel usando exclusivamente this.rng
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
      scheduledSsdMs: this.trialSsdMs,
      routeSegment: this.currentRouteSegment ? { ...this.currentRouteSegment } : null
    });

    // Pequeño retardo de preparación (400 ms) antes de la luz verde
    this.prepareTimer = this.scheduler.setTimeout(() => {
      this.prepareTimer = null;
      this._enterDrivingGo();
    }, 400);
  }

  /**
   * Activa el estado DRIVING_GO (luz verde / vía libre).
   * En todos los niveles (1, 2 y 3), la señal STOP solo se programa cuando el jugador
   * inicia efectivamente la respuesta Go (pressGas). Si no presiona ECO-GAS dentro de
   * goDurationMs, el ensayo concluye como GO_OMISSION sin emitir un Stop inválido.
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
      scheduledSsdMs: this.trialSsdMs,
      routeSegment: this.currentRouteSegment ? { ...this.currentRouteSegment } : null
    });

    // Iniciar cómputo de tiempo activo de misión al entrar en DRIVING_GO
    this._startActiveMissionClock();

    if (typeof this.callbacks.onSignalChange === 'function') {
      this.callbacks.onSignalChange({
        signalType: 'GO',
        obstacle: null,
        text: 'VÍA LIBRE: MANTÉN ECO-GAS'
      });
    }

    // Si el jugador no inicia ECO-GAS dentro de goDurationMs (tanto en ensayo GO como STOP),
    // se resuelve como GO_OMISSION y nunca como COMMISSION ni como ensayo Stop válido.
    this.goCompletionTimer = this.scheduler.setTimeout(() => {
      this.goCompletionTimer = null;
      if (!this.isStopTrial && this.isGasPressed && this.hasValidGoHold) {
        this._resolveTrial(OUTCOMES.SUCCESSFUL_GO, this.now(), null, {
          action: 'GAS_HOLD',
          physicalAction: 'HOLD_GAS',
          discardReason: null
        });
      } else {
        this._resolveTrial(OUTCOMES.GO_OMISSION, this.now(), null, {
          action: 'NO_ACTION',
          physicalAction: 'NO_GAS_HOLD',
          discardReason: this.isStopTrial
            ? DISCARD_REASONS.NO_VALID_GO_HOLD
            : DISCARD_REASONS.GO_HOLD_OMITTED
        });
      }
    }, this.levelConfig.goDurationMs);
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

    // Si es un ensayo STOP (en cualquier nivel 1, 2 o 3), al iniciar la respuesta Go
    // se cancela el timer de omisión Go y se programa el Stop-Signal con el SSD inmutable del ensayo.
    if (this.isStopTrial) {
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
        action: 'BRAKE_EARLY',
        physicalAction: 'RELEASE_GAS',
        discardReason: DISCARD_REASONS.RELEASED_DURING_GO
      });
      return true;
    }

    if (this.state === STATES.STOP_SIGNAL) {
      if (this.stopOnsetTimestamp == null) {
        this._resolveTrial(OUTCOMES.ANTICIPATION, releaseTime, 0, {
          action: 'BRAKE_EARLY',
          physicalAction: 'RELEASE_GAS',
          discardReason: DISCARD_REASONS.RELEASED_DURING_GO
        });
        return true;
      }

      // Cálculo directo por reloj monotónico sin depender del orden del callback de setTimeout
      const reactionTime = Math.round(releaseTime - this.stopOnsetTimestamp);
      const stopWindowMs = this.levelConfig.stopWindowMs;

      if (reactionTime < ANTICIPATION_THRESHOLD_MS) {
        // Latencia < 150 ms: respuesta anticipatoria/subfisiológica
        this._resolveTrial(OUTCOMES.ANTICIPATION, releaseTime, reactionTime, {
          action: 'BRAKE_EARLY',
          physicalAction: 'RELEASE_GAS',
          discardReason: DISCARD_REASONS.SUBPHYSIOLOGICAL_LATENCY
        });
      } else if (reactionTime > stopWindowMs) {
        // Liberación posterior al deadline aunque el callback de stopWindowTimer aún no haya corrido
        this._resolveTrial(OUTCOMES.COMMISSION, releaseTime, reactionTime, {
          action: 'GAS_CONTINUE',
          physicalAction: 'RELEASE_GAS_LATE',
          discardReason: DISCARD_REASONS.LATE_RELEASE_PAST_DEADLINE
        });
      } else {
        // Detención exitosa dentro de la ventana inhibitoria [150 ms, stopWindowMs]
        this._resolveTrial(OUTCOMES.SUCCESSFUL_STOP, releaseTime, reactionTime, {
          action: 'BRAKE',
          physicalAction: 'RELEASE_GAS',
          discardReason: null
        });
      }
      return true;
    }

    return false;
  }

  /**
   * Método conservado exclusivamente por compatibilidad de firma pública.
   * No constituye una respuesta Stop válida ni altera el estado de ensayos puntuables.
   * @returns {boolean} siempre false.
   */
  pressBrake() {
    if (this.isDestroyed || !this.isRunning || this.isPaused) return false;
    this.legacyBrakeAttempts++;
    if (this.state === STATES.STOP_SIGNAL && !this.hasValidGoHold) {
      this.unheldStopAttempts++;
    }
    return false;
  }

  /**
   * Entra explícitamente en el estado no experimental NAVIGATION (intersección o giro de 90°).
   * Jamás puede activarse durante STOP_SIGNAL ni con un timer SSD activo.
   * @param {Object|null} [segmentOverride]
   * @returns {boolean}
   */
  enterNavigationDecision(segmentOverride = null) {
    if (this.isDestroyed || !this.isRunning || this.isPaused) return false;
    // Prohibición estricta: nunca entrar en NAVIGATION durante STOP_SIGNAL ni con stopSignalTimer activo
    if (this.state === STATES.STOP_SIGNAL || this.stopSignalTimer != null) {
      return false;
    }

    this._flushActiveMissionTime();
    this._activeSegmentStartTs = null;
    this._cancelAllTimers();
    this._clearActiveHold('ENTER_NAVIGATION', true);

    if (segmentOverride && typeof segmentOverride === 'object') {
      const dir = segmentOverride.correctDirection === 'RIGHT' ? 'RIGHT' : 'LEFT';
      this.currentRouteSegment = {
        index: this.routeSegmentIndex,
        type: segmentOverride.type || ROAD_SEGMENT_TYPES.JUNCTION_LEFT_RIGHT,
        requiresTurnDecision: true,
        correctDirection: dir,
        targetCurve: dir === 'LEFT' ? -1.0 : 1.0,
        label: dir === 'LEFT' ? '⬅️ GIRA A LA IZQUIERDA' : '➡️ GIRA A LA DERECHA',
        ...segmentOverride
      };
    } else if (!this.currentRouteSegment || !this.currentRouteSegment.requiresTurnDecision) {
      // Buscar el siguiente segmento con decisión o promover el actual a intersección determinista
      const dir = this.routeRng.random() < 0.5 ? 'LEFT' : 'RIGHT';
      this.currentRouteSegment = {
        index: this.routeSegmentIndex,
        type: ROAD_SEGMENT_TYPES.JUNCTION_LEFT_RIGHT,
        requiresTurnDecision: true,
        correctDirection: dir,
        targetCurve: dir === 'LEFT' ? -0.95 : 0.95,
        label: dir === 'LEFT' ? '⬅️ GIRA A LA IZQUIERDA' : '➡️ GIRA A LA DERECHA'
      };
    }

    const navPayload = {
      isActive: true,
      segment: { ...this.currentRouteSegment },
      correctDirection: this.currentRouteSegment.correctDirection,
      promptText: this.currentRouteSegment.correctDirection === 'LEFT'
        ? '⬅️ ¡Intersección! Pulsa GIRAR IZQUIERDA'
        : '➡️ ¡Intersección! Pulsa GIRAR DERECHA'
    };

    this._transitionState(STATES.NAVIGATION, navPayload);

    if (typeof this.callbacks.onNavigationChange === 'function') {
      this.callbacks.onNavigationChange(navPayload);
    }

    return true;
  }

  /**
   * Procesa la decisión de giro del niño durante el estado no experimental NAVIGATION.
   * No altera currentSsdMs ni ssdHistory y jamás emite un evento RESCUE_SST.
   * @param {'LEFT'|'RIGHT'} direction
   * @returns {Object|null}
   */
  chooseTurnDirection(direction) {
    if (this.isDestroyed || !this.isRunning || this.isPaused) return null;
    if (this.state !== STATES.NAVIGATION || !this.currentRouteSegment) return null;

    const normalizedDir = String(direction || '').toUpperCase() === 'RIGHT' ? 'RIGHT' : 'LEFT';
    const expectedDir = this.currentRouteSegment.correctDirection || 'LEFT';
    const isCorrect = normalizedDir === expectedDir;

    let pointsDelta = 0;
    if (isCorrect) {
      this.navigationCorrectCount++;
      pointsDelta = 5;
      this.score += pointsDelta;
    } else {
      // Consecuencia suave ante giro incorrecto: pequeño desvío corregido y pérdida leve (máx 2 pts, nunca negativo)
      this.navigationErrorCount++;
      pointsDelta = -Math.min(2, this.score);
      this.score = Math.max(0, this.score + pointsDelta);
    }

    if (typeof this.callbacks.onScoreChange === 'function') {
      this.callbacks.onScoreChange(this.score);
    }

    const navResult = {
      level: this.currentLevel,
      segmentIndex: this.currentRouteSegment.index,
      segmentType: this.currentRouteSegment.type,
      chosenDirection: normalizedDir,
      correctDirection: expectedDir,
      isCorrect,
      pointsDelta,
      score: this.score,
      timestamp: this.now(),
      message: isCorrect
        ? (expectedDir === 'LEFT' ? '⬅️ ¡Giro a la izquierda correcto! (+5 Pts)' : '➡️ ¡Giro a la derecha correcto! (+5 Pts)')
        : '🔄 Pequeño desvío corregido. ¡Retomamos la ruta de rescate!'
    };

    this.navigationHistory.push(navResult);
    if (this.levelBuckets[this.currentLevel]) {
      this.levelBuckets[this.currentLevel].navigationHistory.push(navResult);
    }

    if (typeof this.callbacks.onNavigationChange === 'function') {
      this.callbacks.onNavigationChange({
        isActive: false,
        segment: { ...this.currentRouteSegment },
        lastResult: navResult
      });
    }

    if (typeof this.callbacks.onNavigationResult === 'function') {
      this.callbacks.onNavigationResult(navResult);
    }

    // Avanzar al siguiente segmento de carretera y regresar al flujo experimental
    this._advanceRouteSegment();
    this.startRound();
    return navResult;
  }

  turnLeft() {
    return this.chooseTurnDirection('LEFT');
  }

  turnRight() {
    return this.chooseTurnDirection('RIGHT');
  }

  /**
   * Interrumpe el ensayo actual por causas involuntarias (pointercancel, lostpointercapture,
   * pérdida de foco, cambio de orientación o navegación) sin clasificarlo como éxito ni error.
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

    this._flushActiveMissionTime();
    this._activeSegmentStartTs = null;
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
      status: 'INTERRUPTED_EXPLICIT_RESTART',
      timestamp: this.now(),
      scheduledSsdMs: this.trialSsdMs,
      activeMissionElapsedMs: this.activeMissionElapsedMs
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
   * Requiere que el ensayo esté en DRIVING_GO y que exista una respuesta Go iniciada (hasValidGoHold).
   */
  _triggerStopSignal() {
    if (this.isDestroyed || !this.isRunning || this.isPaused) return false;
    if (this.state !== STATES.DRIVING_GO || this.trialResolved) return false;

    // Nunca presentar un Stop-Signal inválido si el jugador no inició la respuesta Go
    if (!this.hasValidGoHold || !this.isGasPressed) {
      this._resolveTrial(OUTCOMES.GO_OMISSION, this.now(), null, {
        action: 'NO_ACTION',
        physicalAction: 'NO_GAS_HOLD',
        discardReason: DISCARD_REASONS.NO_VALID_GO_HOLD
      });
      return false;
    }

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
          ? `🛑 ¡${this.currentObstacle.name.toUpperCase()}! SUELTA ECO-GAS`
          : '🛑 ¡LUZ ROJA! SUELTA ECO-GAS'
      });
    }

    // Iniciar ventana máxima de frenado antes de clasificar error de comisión
    this.stopWindowTimer = this.scheduler.setTimeout(() => {
      this.stopWindowTimer = null;
      if (!this.hasValidGoHold) {
        this._resolveTrial(OUTCOMES.GO_OMISSION, this.now(), null, {
          action: 'NO_ACTION',
          physicalAction: 'NO_GAS_HOLD',
          discardReason: DISCARD_REASONS.NO_VALID_GO_HOLD
        });
        return;
      }
      this._resolveTrial(OUTCOMES.COMMISSION, this.now(), this.levelConfig.stopWindowMs, {
        action: 'GAS_CONTINUE',
        physicalAction: 'HOLD_GAS',
        discardReason: DISCARD_REASONS.STOP_WINDOW_EXPIRED_HOLDING
      });
    }, this.levelConfig.stopWindowMs);

    return true;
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

    // Consolidar tiempo activo de misión antes de pasar a FEEDBACK (FEEDBACK no suma tiempo de misión)
    this._flushActiveMissionTime();
    this._activeSegmentStartTs = null;
    this._cancelAllTimers();

    const resolvedAt = actionTimestamp != null ? actionTimestamp : this.now();
    const hadValidGoHold = Boolean(this.hasValidGoHold);
    const gasPressTs = this.gasPressTimestamp;
    const gasReleaseTs = this.gasReleaseTimestamp;

    // Si se intentó resolver como COMMISSION un Stop trial donde nunca hubo respuesta Go válida,
    // reclasificar defensivamente como GO_OMISSION para no contaminar métricas de inhibición.
    let finalOutcome = outcome;
    let finalDiscardReason = meta.discardReason !== undefined ? meta.discardReason : null;
    if (finalOutcome === OUTCOMES.COMMISSION && !hadValidGoHold) {
      finalOutcome = OUTCOMES.GO_OMISSION;
      finalDiscardReason = DISCARD_REASONS.NO_VALID_GO_HOLD;
    }

    // Detener siempre el comando de aceleración y notificar desaceleración visual al resolver cualquier ensayo
    this.isGasPressed = false;
    this.hasValidGoHold = false;
    if (typeof this.callbacks.onDrivingStateChange === 'function') {
      this.callbacks.onDrivingStateChange({ isDriving: false, speed: 0, outcome: finalOutcome });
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
    const isStopContext = Boolean(
      this.isStopTrial ||
      finalOutcome === OUTCOMES.SUCCESSFUL_STOP ||
      finalOutcome === OUTCOMES.COMMISSION
    );
    const appliedSsdMs = isStopContext ? Number(this.trialSsdMs ?? this.currentSsdMs) : null;

    // Registrar SSD aplicado en el historial solo para ensayos Stop evaluados donde hubo respuesta Go
    if (isStopContext && (finalOutcome === OUTCOMES.SUCCESSFUL_STOP || finalOutcome === OUTCOMES.COMMISSION)) {
      this.ssdHistory.push(appliedSsdMs);
      bucket.ssdHistory.push(appliedSsdMs);
    }

    let isSuccess = false;
    let points = 0;

    if (finalOutcome === OUTCOMES.SUCCESSFUL_STOP) {
      isSuccess = true;
      points = 15;
      this.successfulStops++;
      bucket.successfulStops++;
      this.roundsWon++;
      // Adaptar SSD hacia mayor dificultad (+50 ms) únicamente para el siguiente intento en Nivel 3
      if (this.levelConfig.dynamicSwitch && isStopContext) {
        this.currentSsdMs = Math.min(MAX_SSD_MS, appliedSsdMs + SSD_STEP_MS);
      }
    } else if (finalOutcome === OUTCOMES.SUCCESSFUL_GO) {
      isSuccess = true;
      points = 10;
      this.successfulGos++;
      bucket.successfulGos++;
      this.roundsWon++;
    } else if (finalOutcome === OUTCOMES.COMMISSION) {
      isSuccess = false;
      points = 0;
      this.commissions++;
      bucket.commissions++;
      this.energy = Math.max(70, this.energy - 4);
      // Reducir SSD (-50 ms) para facilitar la inhibición en el siguiente intento en Nivel 3
      if (this.levelConfig.dynamicSwitch && isStopContext) {
        this.currentSsdMs = Math.max(MIN_SSD_MS, appliedSsdMs - SSD_STEP_MS);
      }
    } else if (finalOutcome === OUTCOMES.ANTICIPATION) {
      isSuccess = false;
      points = 0;
      this.anticipations++;
      bucket.anticipations++;
      // Tratar una respuesta prematura en un Stop trial coherentemente con un Stop fallido en el staircase
      if (this.levelConfig.dynamicSwitch && isStopContext && appliedSsdMs != null) {
        this.currentSsdMs = Math.max(MIN_SSD_MS, appliedSsdMs - SSD_STEP_MS);
      }
    } else if (finalOutcome === OUTCOMES.GO_OMISSION) {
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

    // Preservar valores históricos de `action` para compatibilidad con consumidores de TelemetryEngine,
    // exponiendo el modo físico de respuesta (`RELEASE_GAS`) en `responseMode` / `extraContext`.
    const defaultAction = finalOutcome === OUTCOMES.SUCCESSFUL_STOP
      ? 'BRAKE'
      : (finalOutcome === OUTCOMES.COMMISSION
        ? 'GAS_CONTINUE'
        : (finalOutcome === OUTCOMES.SUCCESSFUL_GO
          ? 'GAS_HOLD'
          : (finalOutcome === OUTCOMES.GO_OMISSION ? 'NO_ACTION' : 'BRAKE_EARLY')));

    const trialResult = {
      trialUid: `TR_${this.sessionRunId}_${this.sessionTrialIndex}`,
      sessionRunId: this.sessionRunId,
      trialIndex: this.sessionTrialIndex,
      levelTrialIndex: this.totalAttempts,
      level: this.currentLevel,
      signalType: isStopContext ? 'STOP' : 'GO',
      obstacle: this.currentObstacle ? this.currentObstacle.id : null,
      obstacleName: this.currentObstacle ? this.currentObstacle.name : null,
      outcome: finalOutcome,
      action: meta.action || defaultAction,
      responseMode: 'RELEASE_GAS',
      physicalAction: meta.physicalAction || (
        finalOutcome === OUTCOMES.SUCCESSFUL_STOP || finalOutcome === OUTCOMES.ANTICIPATION
          ? 'RELEASE_GAS'
          : (finalOutcome === OUTCOMES.GO_OMISSION ? 'NO_GAS_HOLD' : 'HOLD_GAS')
      ),
      discardReason: finalDiscardReason,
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
      missionDurationMs: this.missionDurationMs,
      activeMissionElapsedMs: this.activeMissionElapsedMs,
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
   * Gestiona el avance de tramo, intersección de ruta o condición de misión completada post-feedback.
   * La misión finaliza cuando se alcanza la duración mínima activa (activeMissionElapsedMs >= missionDurationMs).
   * @param {boolean} isSuccess
   * @param {Object} [options]
   */
  _handlePostFeedback(isSuccess, options = {}) {
    if (this.isDestroyed || !this.isRunning || this.isPaused) return;

    this._flushActiveMissionTime();
    const durationReached = this.activeMissionElapsedMs >= this.missionDurationMs;

    if (durationReached && (this.roundsWon >= 1 || this.totalAttempts >= 1)) {
      this._handleLevelComplete();
      return;
    }

    // Avanzar al siguiente segmento de carretera
    const nextSeg = this._advanceRouteSegment();
    if (!options.skipAutoNavigation && nextSeg && nextSeg.requiresTurnDecision) {
      this.enterNavigationDecision(nextSeg);
    } else {
      this.startRound();
    }
  }

  /**
   * Maneja la finalización de un nivel o la victoria completa de la estación.
   */
  _handleLevelComplete() {
    this._flushActiveMissionTime();
    this._activeSegmentStartTs = null;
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
        missionDurationMs: this.missionDurationMs,
        activeMissionElapsedMs: this.activeMissionElapsedMs,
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
        missionDurationMs: this.missionDurationMs,
        activeMissionElapsedMs: this.activeMissionElapsedMs,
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
   * Pausa el modelo consolidando el tiempo activo de misión transcurrido hasta ese instante,
   * preservando un snapshot explícito del contexto y marcando el ensayo en curso como interrumpido
   * sin generar datos falsos.
   * @param {Object} [options]
   */
  pause(options = {}) {
    if (!this.isRunning || this.isPaused || this.isDestroyed) return;
    this._flushActiveMissionTime();
    this._activeSegmentStartTs = null;

    const pauseTs = this.now();
    const pauseReason = (options && options.reason) ? String(options.reason) : 'PAUSE';

    this.pausedTrialSnapshot = {
      sessionRunId: this.sessionRunId,
      level: this.currentLevel,
      stateAtPause: this.state,
      pausedAtTimestamp: pauseTs,
      reason: pauseReason,
      isStopTrial: this.isStopTrial,
      scheduledSsdMs: this.trialSsdMs,
      obstacle: this.currentObstacle ? { ...this.currentObstacle } : null,
      hadValidGoHold: this.hasValidGoHold,
      goOnsetTimestamp: this.goOnsetTimestamp,
      gasPressTimestamp: this.gasPressTimestamp,
      stopOnsetTimestamp: this.stopOnsetTimestamp,
      activeMissionElapsedMs: this.activeMissionElapsedMs,
      routeSegment: this.currentRouteSegment ? { ...this.currentRouteSegment } : null
    };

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
        reason: pauseReason,
        status: 'PAUSED_TRIAL_INTERRUPTED_EXPLICIT',
        timestamp: pauseTs,
        scheduledSsdMs: this.trialSsdMs,
        activeMissionElapsedMs: this.activeMissionElapsedMs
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
   * - Si se pausó durante un ensayo experimental activo (PREPARING, DRIVING_GO, STOP_SIGNAL),
   *   registra la duración de la pausa en el snapshot y ejecuta un reinicio explícito del ensayo
   *   preservando intacto activeMissionElapsedMs.
   * - Si se pausó durante NAVIGATION, restaura la decisión de giro pendiente.
   * - Si se pausó durante FEEDBACK, reprograma la transición post-feedback.
   * @param {Object} [options]
   */
  resume(options = {}) {
    if (!this.isRunning || !this.isPaused || this.isDestroyed) return;
    super.resume(options);

    const resumeTs = this.now();
    const snapshot = this.pausedTrialSnapshot;
    if (snapshot) {
      snapshot.resumedAtTimestamp = resumeTs;
      snapshot.pauseDurationMs = Math.max(0, resumeTs - snapshot.pausedAtTimestamp);
    }

    if (
      this.state === STATES.PREPARING ||
      this.state === STATES.DRIVING_GO ||
      this.state === STATES.STOP_SIGNAL
    ) {
      this.startRound();
    } else if (this.state === STATES.NAVIGATION) {
      if (typeof this.callbacks.onNavigationChange === 'function' && this.currentRouteSegment) {
        this.callbacks.onNavigationChange({
          isActive: true,
          segment: { ...this.currentRouteSegment },
          correctDirection: this.currentRouteSegment.correctDirection
        });
      }
    } else if (this.state === STATES.FEEDBACK) {
      const wasSuccess = this.lastTrialOutcome ? Boolean(this.lastTrialOutcome.isSuccess) : false;
      this.feedbackTimer = this.scheduler.setTimeout(() => {
        this.feedbackTimer = null;
        this._handlePostFeedback(wasSuccess);
      }, 400);
    }
  }

  stop() {
    this._flushActiveMissionTime();
    this._activeSegmentStartTs = null;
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
  globalThis.RESCUE_MISSION_DURATION_CONFIG = RESCUE_MISSION_DURATION_CONFIG;
  globalThis.RESCUE_SETTINGS_STORAGE_KEY = RESCUE_SETTINGS_STORAGE_KEY;
  globalThis.validateRescueMissionSettings = validateRescueMissionSettings;
  globalThis.loadRescueMissionSettings = loadRescueMissionSettings;
  globalThis.saveRescueMissionSettings = saveRescueMissionSettings;
  globalThis.ROAD_SEGMENT_TYPES = ROAD_SEGMENT_TYPES;
  globalThis.SeededRouteRNG = SeededRouteRNG;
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
  window.RESCUE_MISSION_DURATION_CONFIG = RESCUE_MISSION_DURATION_CONFIG;
  window.RESCUE_SETTINGS_STORAGE_KEY = RESCUE_SETTINGS_STORAGE_KEY;
  window.validateRescueMissionSettings = validateRescueMissionSettings;
  window.loadRescueMissionSettings = loadRescueMissionSettings;
  window.saveRescueMissionSettings = saveRescueMissionSettings;
  window.ROAD_SEGMENT_TYPES = ROAD_SEGMENT_TYPES;
  window.SeededRouteRNG = SeededRouteRNG;
  window.OBSTACLES = OBSTACLES;
  window.OBSTACLE_KEYS = OBSTACLE_KEYS;
  window.STATES = STATES;
  window.OUTCOMES = OUTCOMES;
  window.DISCARD_REASONS = DISCARD_REASONS;
  window.ANTICIPATION_THRESHOLD_MS = ANTICIPATION_THRESHOLD_MS;
}

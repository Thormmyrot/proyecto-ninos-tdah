/**
 * Neuroaventura: AquariumGameModel (Estación 4 - Parque Acuario Marino)
 * Modelo neurocognitivo puro desacoplado del DOM para entrenamiento y evaluación de
 * Seguimiento de Instrucciones, Memoria de Trabajo y Flexibilidad Cognitiva / Actualización (Updating).
 *
 * Incluye:
 * 1. Fuente de verdad única por recinto (`enclosureStates`) con invariante estricto
 *    Necesidad <-> Instrucción <-> Acción esperada <-> Clasificación <-> Feedback <-> Telemetría.
 * 2. Clasificación explícita de interacciones: CORRECT, INCORRECT, IRRELEVANT, OMISSION,
 *    REPETITION y UPDATING_ERROR (con subtipos granulares como WRONG_TOOL, WRONG_HABITAT,
 *    UPDATING_PERSEVERATION, NO_TOOL_SELECTED, etc.).
 * 3. Separación estricta entre puntuación cognitiva (`score` con `pointsBefore`, `penaltyPoints`,
 *    `pointsAfter` nunca < 0) y bienestar ecológico (`welfare`).
 * 4. Separación estricta entre `FREE_CARE` y `COGNITIVE_TASK` sin atajos que salten el modelo.
 * 5. Motor de Misiones Jerárquicas (Mission -> Objective -> Task -> Microstep) para los 3 niveles
 *    pedagógicos y conservación íntegra de las 4 fases heredadas.
 * 6. Updating durante la ejecución (`afterStep: 1 | 2`) y pre-ejecución con cálculo de
 *    `reorganizationLatencyMs` y estrategias configurables.
 * 7. Separación entre modo `training` (formativo con ayudas) y `evaluation` (sin ayudas reveladoras).
 */

import {
  GameModule,
  SystemClock,
  SystemRNG,
  SystemScheduler
} from './game_module.js';

import {
  INTERACTION_MODES,
  TRAINING_EVALUATION_MODES,
  INSTRUCTION_VISIBILITY_MODES,
  PRIORITY_CHANGE_STRATEGIES,
  ACTION_CLASSIFICATIONS,
  ERROR_SUBTYPES,
  AQUARIUM_ACTIONS_CATALOG,
  AQUARIUM_TOOLS,
  AQUARIUM_TOOL_KEYS,
  AQUARIUM_NEED_TYPES,
  AQUARIUM_HABITAT_PROFILES,
  AQUARIUM_SPECIES,
  AQUARIUM_SPECIES_KEYS,
  DEFAULT_AQUARIUM_PENALTIES,
  AQUARIUM_PEDAGOGICAL_LEVELS,
  AQUARIUM_PHASES,
  AQUARIUM_PHASES_CONFIG,
  AQUARIUM_LEVELS,
  DEFAULT_STATION4_CONFIG,
  mapLegacyPhaseToPedagogicalLevel,
  mapPedagogicalLevelToLegacyPhase,
  isActionValidForHabitat,
  selectCoherentToolForSpecies,
  normalizeStation4Config
} from './aquarium_station4_config.js';

import {
  AQUARIUM_MISSIONS_CATALOG,
  AQUARIUM_HABITAT_LEVELS_BLUEPRINT,
  validateMissionConfig,
  getDefaultMissionForPedagogicalLevel
} from './aquarium_mission_catalog.js';

export {
  INTERACTION_MODES,
  TRAINING_EVALUATION_MODES,
  INSTRUCTION_VISIBILITY_MODES,
  PRIORITY_CHANGE_STRATEGIES,
  ACTION_CLASSIFICATIONS,
  ERROR_SUBTYPES,
  AQUARIUM_ACTIONS_CATALOG,
  AQUARIUM_TOOLS,
  AQUARIUM_TOOL_KEYS,
  AQUARIUM_NEED_TYPES,
  AQUARIUM_HABITAT_PROFILES,
  AQUARIUM_SPECIES,
  AQUARIUM_SPECIES_KEYS,
  DEFAULT_AQUARIUM_PENALTIES,
  AQUARIUM_PEDAGOGICAL_LEVELS,
  AQUARIUM_PHASES,
  AQUARIUM_PHASES_CONFIG,
  AQUARIUM_LEVELS,
  DEFAULT_STATION4_CONFIG,
  AQUARIUM_MISSIONS_CATALOG,
  AQUARIUM_HABITAT_LEVELS_BLUEPRINT,
  validateMissionConfig,
  getDefaultMissionForPedagogicalLevel,
  mapLegacyPhaseToPedagogicalLevel,
  mapPedagogicalLevelToLegacyPhase,
  isActionValidForHabitat,
  selectCoherentToolForSpecies,
  normalizeStation4Config
};

export const STATES = Object.freeze({
  IDLE: 'IDLE',
  PREPARING: 'PREPARING',
  PREVIEW_ORDERS: 'PREVIEW_ORDERS',
  ALARM_UPDATE: 'ALARM_UPDATE',
  EXECUTING_ORDERS: 'EXECUTING_ORDERS',
  FEEDBACK: 'FEEDBACK',
  PHASE_COMPLETE: 'PHASE_COMPLETE',
  LEVEL_COMPLETE: 'LEVEL_COMPLETE',
  VICTORY: 'VICTORY'
});

export const OUTCOMES = Object.freeze({
  CORRECT: 'CORRECT',
  INCORRECT: 'INCORRECT',
  IRRELEVANT: 'IRRELEVANT',
  OMISSION: 'OMISSION',
  REPETITION: 'REPETITION',
  UPDATING_ERROR: 'UPDATING_ERROR'
});

export class AquariumGameModel extends GameModule {
  /**
   * @param {Object} [callbacks]
   * @param {Function} [callbacks.onStateChange]
   * @param {Function} [callbacks.onOrdersChange]
   * @param {Function} [callbacks.onAlarm]
   * @param {Function} [callbacks.onSelectedToolChange]
   * @param {Function} [callbacks.onStepFeedback]
   * @param {Function} [callbacks.onTrialFeedback]
   * @param {Function} [callbacks.onIrrelevantInteraction]
   * @param {Function} [callbacks.onPhaseComplete]
   * @param {Function} [callbacks.onLevelComplete]
   * @param {Function} [callbacks.onVictory]
   * @param {Function} [callbacks.onScoreChange]
   * @param {Function} [callbacks.onWelfareChange]
   * @param {Function} [callbacks.onMissionChange]
   * @param {Function} [callbacks.onMissionComplete]
   * @param {Function} [callbacks.onEnclosureStateChange]
   * @param {Function} [callbacks.onConfigChange]
   * @param {Function} [callbacks.onError]
   * @param {Object} [options]
   * @param {SystemClock} [options.clock]
   * @param {SystemRNG} [options.rng]
   * @param {SystemScheduler} [options.scheduler]
   * @param {Object} [options.config]
   * @param {Object} [options.missionCatalog]
   */
  constructor(callbacks = {}, options = {}) {
    super(options);
    this.callbacks = callbacks && typeof callbacks === 'object' ? callbacks : {};

    // Configuración normalizada de Estación 4
    this.config = normalizeStation4Config(options?.config || {});
    this._hasExplicitMidExecutionTiming = Boolean(
      options?.config && options.config.priorityChangeTiming === 'MID_EXECUTION'
    );

    this.currentPhase = this.config.legacyPhase || 1;
    this.pedagogicalLevel = this.config.pedagogicalLevel || mapLegacyPhaseToPedagogicalLevel(this.currentPhase);
    this.phaseConfig = this.getPhaseConfig(this.currentPhase);
    this.levelConfig = this.phaseConfig;
    this.state = STATES.IDLE;
    this.interactionMode = INTERACTION_MODES.FREE_CARE;
    this.trainingEvaluationMode = this.config.trainingEvaluationMode || TRAINING_EVALUATION_MODES.TRAINING;

    // Métricas globales acumuladas (puntuación cognitiva separada del bienestar ecológico)
    this.score = 0;
    this.welfare = 100; // Bienestar ecológico marino (promedio de hábitats activos, 0 - 100%)
    this.habitatWelfare = { turtle: 100, clownfish: 100, dolphin: 100, octopus: 100 };
    this.habitatPendingSince = { turtle: null, clownfish: null, dolphin: null, octopus: null };
    this.roundsWon = 0;
    this.roundsGoal = this.phaseConfig.roundsGoal;
    this.totalAttempts = 0;

    // Conteo de respuestas cognitivas
    this.correctCount = 0;
    this.incorrectCount = 0;
    this.omissionCount = 0;
    this.repetitionCount = 0;
    this.updatingErrorCount = 0;
    this.irrelevantCount = 0;
    this.helpCount = 0;

    // Parámetros de la ronda o misión actual
    this.targetOrders = [];       // Órdenes vigentes a ejecutar: [{ step, tool, species, text, ... }]
    this.preAlarmOrders = [];     // Órdenes previas al cambio de prioridad (para detección de UPDATING_ERROR)
    this.alarmFired = false;      // Indica si un evento de Updating modificó el plan en esta ronda/misión
    this.priorityChangeId = null;
    this.priorityChangeStrategy = null;
    this.priorityChangeOnsetTimestamp = null;
    this.reorganizationPending = false;
    this.lastReorganizationLatencyMs = null;

    this.currentStepIndex = 0;    // Índice de orden/micropaso actual a ejecutar (0, 1, ...)
    this.completedSteps = [];     // Historial de pasos completados en la ronda
    this.selectedTool = null;     // Herramienta activa seleccionada por el usuario
    this.roundErrorCount = 0;     // Errores en la ronda actual (para bonus de ronda limpia)
    this.helpUsedInCurrentStep = false;

    // Catálogo de misiones jerárquicas (Niveles 1, 2, 3 y misiones personalizadas)
    this.missionCatalog = {
      ...AQUARIUM_MISSIONS_CATALOG,
      ...(options && options.missionCatalog && typeof options.missionCatalog === 'object' ? options.missionCatalog : {})
    };
    this.activeMission = null;
    this.completedMissions = [];
    this.lastError = null;

    // Timestamps e historiales separados (cognitivo vs entrenamiento/evaluación vs irrelevante vs ambiental)
    this.stepOnsetTimestamp = null;
    this.remainingStepMs = null;
    this.trialHistory = [];
    this.trainingTrialHistory = [];
    this.evaluationTrialHistory = [];
    this.irrelevantInteractionsHistory = [];
    this.environmentalCareHistory = [];
    this.lastTrialOutcome = null;
    this.lastClassificationResult = null;

    // Temporizadores administrados por el scheduler inyectado
    this.prepareTimer = null;
    this.previewTimer = null;
    this.alarmTimer = null;
    this.stepTimer = null;
    this.feedbackTimer = null;

    // Ciclos ambientales independientes de los ensayos clínicos
    this.habitatCare = this._createInitialHabitatCare();

    // Fuente de verdad única para el estado de cada recinto
    this.enclosureStates = this._createInitialEnclosureStates();

    // QA Seam para pruebas 100% deterministas
    this.qa = Object.freeze({
      getState: () => this.state,
      getInteractionMode: () => this.interactionMode,
      getTrainingEvaluationMode: () => this.trainingEvaluationMode,
      getCurrentPhase: () => this.currentPhase,
      getCurrentLevel: () => this.currentPhase,
      getPedagogicalLevel: () => this.pedagogicalLevel,
      getPhaseConfig: () => ({ ...this.phaseConfig }),
      getLevelConfig: () => ({ ...this.phaseConfig }),
      getConfig: () => this.getConfig(),
      setConfig: (partial) => this.setConfig(partial),
      getScore: () => this.score,
      getWelfare: () => this.welfare,
      getRoundsWon: () => this.roundsWon,
      getRoundsGoal: () => this.roundsGoal,
      setRoundsGoal: (n) => {
        const parsed = Number(n);
        if (Number.isFinite(parsed) && parsed >= 1) {
          this.roundsGoal = Math.floor(parsed);
        }
      },
      getTargetOrders: () => this.targetOrders.map((o) => ({ ...o })),
      getPreAlarmOrders: () => this.preAlarmOrders.map((o) => ({ ...o })),
      getCurrentStepIndex: () => this.currentStepIndex,
      getSelectedTool: () => this.selectedTool,
      isAlarmFired: () => this.alarmFired,
      getPriorityChangeId: () => this.priorityChangeId,
      getLastReorganizationLatencyMs: () => this.lastReorganizationLatencyMs,
      getTrialHistory: () => [...this.trialHistory],
      getTrainingTrialHistory: () => [...this.trainingTrialHistory],
      getEvaluationTrialHistory: () => [...this.evaluationTrialHistory],
      getIrrelevantInteractionsHistory: () => [...this.irrelevantInteractionsHistory],
      getEnvironmentalCareHistory: () => [...this.environmentalCareHistory],
      getLastOutcome: () => (this.lastTrialOutcome ? { ...this.lastTrialOutcome } : null),
      getLastTrialOutcome: () => (this.lastTrialOutcome ? { ...this.lastTrialOutcome } : null),
      getLastClassificationResult: () => (this.lastClassificationResult ? { ...this.lastClassificationResult } : null),
      getEnclosureState: (speciesId) => this.getEnclosureState(speciesId),
      getAllEnclosureStates: () => this.getAllEnclosureStates(),
      getMissionState: () => this.getMissionState(),
      getCompletedMissions: () => [...this.completedMissions],
      getLastError: () => (this.lastError ? { ...this.lastError } : null),
      selectTool: (toolId) => this.selectTool(toolId),
      applyToolToSpecies: (speciesId) => this.applyToolToSpecies(speciesId),
      recordIrrelevantInteraction: (subtype, details) => this.recordIrrelevantInteraction(subtype, details),
      requestHelp: () => this.requestHelp(),
      adjustEcologicalWelfare: (delta, reason) => this.adjustEcologicalWelfare(delta, reason),
      startMission: (missionIdOrConfig) => this.startMission(missionIdOrConfig),
      triggerAlarm: (opts) => this._executeAlarmUpdate(opts),
      forceResolveStep: (outcome, reactionTimeMs = null, meta = {}) => this._resolveStep(outcome, this.now(), reactionTimeMs, meta),
      setCustomOrders: (orders, preAlarm = null) => {
        if (!Array.isArray(orders)) return;
        this.targetOrders = orders.map((o, idx) => this._normalizeOrder(o, idx));
        this.preAlarmOrders = Array.isArray(preAlarm)
          ? preAlarm.map((o, idx) => this._normalizeOrder(o, idx))
          : this.targetOrders.map((o) => ({ ...o }));
        this._syncEnclosureStates();
      },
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
   * Devuelve una copia de la configuración vigente de Estación 4.
   * @returns {Object}
   */
  getConfig() {
    return {
      ...this.config,
      activeSpecies: [...this.config.activeSpecies],
      activeTools: [...this.config.activeTools],
      penalties: { ...this.config.penalties }
    };
  }

  /**
   * Actualiza y valida los parámetros configurables del Panel de Ajustes.
   * @param {Object} partialConfig
   * @returns {Object} Configuración normalizada aplicada
   */
  setConfig(partialConfig = {}) {
    if (!partialConfig || typeof partialConfig !== 'object') {
      return this.getConfig();
    }
    if (partialConfig.priorityChangeTiming === 'MID_EXECUTION') {
      this._hasExplicitMidExecutionTiming = true;
    } else if (partialConfig.priorityChangeTiming === 'PRE_EXECUTION') {
      this._hasExplicitMidExecutionTiming = false;
    } else if (partialConfig.priorityChangeAfterStep !== undefined && Number(partialConfig.priorityChangeAfterStep) >= 1) {
      this._hasExplicitMidExecutionTiming = true;
    }

    const merged = {
      ...this.config,
      ...partialConfig,
      penalties: {
        ...(this.config?.penalties || DEFAULT_AQUARIUM_PENALTIES),
        ...(partialConfig.penalties || {})
      }
    };
    this.config = normalizeStation4Config(merged);
    this.trainingEvaluationMode = this.config.trainingEvaluationMode;
    this.pedagogicalLevel = this.config.pedagogicalLevel;

    // Actualizar configuración de fase vigente si se modificaron parámetros operativos
    if (this.phaseConfig) {
      if (partialConfig.stepDurationMs !== undefined) {
        this.phaseConfig.stepDurationMs = this.config.stepDurationMs;
      }
      if (partialConfig.previewDurationMs !== undefined) {
        this.phaseConfig.previewDurationMs = this.config.previewDurationMs;
      }
      if (Array.isArray(partialConfig.activeSpecies) && partialConfig.activeSpecies.length > 0) {
        this.phaseConfig.activeSpecies = [...this.config.activeSpecies];
      }
      if (Array.isArray(partialConfig.activeTools) && partialConfig.activeTools.length > 0) {
        this.phaseConfig.activeTools = [...this.config.activeTools];
      }
      if (partialConfig.stepsPerTask !== undefined) {
        this.phaseConfig.stepsCount = this.config.stepsPerTask;
      }
      if (partialConfig.priorityChangeEnabled !== undefined) {
        this.phaseConfig.hasAlarm = Boolean(this.config.priorityChangeEnabled);
      }
    }

    this._syncEnclosureStates();
    if (typeof this.callbacks.onConfigChange === 'function') {
      this.callbacks.onConfigChange(this.getConfig());
    }
    return this.getConfig();
  }

  /**
   * Configura directamente uno de los 3 niveles pedagógicos (1: Guiado, 2: Autónomo, 3: Flexible)
   * manteniendo sincronizada la fase heredada correspondiente.
   * @param {number} pedagogicalLevel
   * @param {Object} [overrides]
   */
  setPedagogicalLevel(pedagogicalLevel, overrides = {}) {
    const level = Math.max(1, Math.min(3, Math.round(Number(pedagogicalLevel) || 1)));
    const mappedPhase = mapPedagogicalLevelToLegacyPhase(level);
    this.setPhase(mappedPhase);
    this.pedagogicalLevel = level;
    this.setConfig({
      pedagogicalLevel: level,
      legacyPhase: mappedPhase,
      ...overrides
    });
  }

  /**
   * Cambia explícitamente entre modo FREE_CARE y COGNITIVE_TASK (solo permitido en IDLE).
   * @param {string} mode
   * @returns {string}
   */
  setInteractionMode(mode) {
    if (mode === INTERACTION_MODES.COGNITIVE_TASK) {
      this.interactionMode = INTERACTION_MODES.COGNITIVE_TASK;
    } else if (!this._isCognitiveStateActive()) {
      this.interactionMode = INTERACTION_MODES.FREE_CARE;
    }
    return this.interactionMode;
  }

  getInteractionMode() {
    return this.interactionMode;
  }

  /**
   * Cambia entre modo 'training' y 'evaluation'.
   * @param {string} mode
   * @returns {string}
   */
  setTrainingEvaluationMode(mode) {
    const normalizedMode = mode === TRAINING_EVALUATION_MODES.EVALUATION
      ? TRAINING_EVALUATION_MODES.EVALUATION
      : TRAINING_EVALUATION_MODES.TRAINING;
    this.setConfig({
      trainingEvaluationMode: normalizedMode,
      helpEnabled: normalizedMode === TRAINING_EVALUATION_MODES.TRAINING
    });
    return this.trainingEvaluationMode;
  }

  _isCognitiveStateActive() {
    return (
      this.state === STATES.PREPARING ||
      this.state === STATES.PREVIEW_ORDERS ||
      this.state === STATES.ALARM_UPDATE ||
      this.state === STATES.EXECUTING_ORDERS ||
      this.state === STATES.FEEDBACK
    );
  }

  _createInitialHabitatCare() {
    return Object.fromEntries(Object.keys(AQUARIUM_SPECIES).map((id, index) => [id, {
      feedingTimer: 24 + index * 4,
      cleaningTimer: 38 + index * 5,
      healthTimer: 55 + index * 6,
      inspectionTimer: 62 + index * 6,
      enrichmentTimer: 68 + index * 7,
      maintenanceTimer: 68 + index * 7
    }]));
  }

  _createInitialEnclosureStates() {
    const activeSet = new Set(this.phaseConfig?.activeSpecies || ['turtle', 'clownfish']);
    return Object.fromEntries(Object.entries(AQUARIUM_SPECIES).map(([id, sp]) => [id, {
      speciesId: id,
      name: sp.name,
      species: sp.species,
      enclosure: sp.enclosure || 'Hábitat Marino',
      emoji: sp.emoji,
      isDistractor: Boolean(sp.isDistractor),
      validCares: Array.isArray(sp.validCares) ? [...sp.validCares] : [],
      activeInPhase: activeSet.has(id),
      status: sp.isDistractor ? 'DISTRACTOR' : 'SATISFIED',
      activeNeed: null,
      notification: null,
      visualCondition: {
        algaeLevel: 0,
        hungerLevel: 0,
        inspected: false,
        verified: false,
        vitalityBoost: false,
        trained: false,
        lastToolApplied: null,
        careCompletedCount: 0
      }
    }]));
  }

  /**
   * Normaliza una orden de cuidado garantizando que incluya los metadatos de necesidad/herramienta.
   * @param {Object} rawOrder
   * @param {number} idx
   * @returns {Object}
   */
  _normalizeOrder(rawOrder, idx = 0) {
    const toolKey = rawOrder?.tool && AQUARIUM_TOOLS[rawOrder.tool] ? rawOrder.tool : 'feed';
    const speciesKey = rawOrder?.species && AQUARIUM_SPECIES[rawOrder.species] ? rawOrder.species : 'turtle';
    const toolObj = AQUARIUM_TOOLS[toolKey];
    const needDef = AQUARIUM_NEED_TYPES[toolKey];
    const speciesObj = AQUARIUM_SPECIES[speciesKey];

    return {
      ...rawOrder,
      step: Number(rawOrder?.step) || idx + 1,
      objectiveId: rawOrder?.objectiveId || `obj_${this.currentPhase}`,
      taskId: rawOrder?.taskId || `task_${idx + 1}`,
      microStepId: rawOrder?.microStepId || rawOrder?.microstepId || `ms_${idx + 1}`,
      microstepId: rawOrder?.microstepId || rawOrder?.microStepId || `ms_${idx + 1}`,
      tool: toolKey,
      toolName: rawOrder?.toolName || toolObj.name,
      toolEmoji: rawOrder?.toolEmoji || toolObj.emoji,
      actionName: rawOrder?.actionName || needDef.actionName,
      needId: rawOrder?.needId || needDef.needId,
      badgeText: rawOrder?.badgeText || needDef.badgeText,
      compactBadge: rawOrder?.compactBadge || needDef.compactBadge || `[${needDef.icon}]`,
      pillText: rawOrder?.pillText || needDef.pillText || `${needDef.icon} / ${needDef.actionName}`,
      species: speciesKey,
      speciesName: rawOrder?.speciesName || speciesObj.name,
      speciesEmoji: rawOrder?.speciesEmoji || speciesObj.emoji,
      text: rawOrder?.text || `${needDef.actionName} a ${speciesObj.name}`,
      instruction: rawOrder?.instruction || `${needDef.icon} ${needDef.actionName} → ${speciesObj.emoji} ${speciesObj.name}`,
      hint: rawOrder?.hint || `Selecciona ${toolObj.name} (${toolObj.emoji}) y toca ${speciesObj.name} (${speciesObj.emoji}).`
    };
  }

  /**
   * Formatea la instrucción visible según el modo de visibilidad configurado (`FULL`, `PARTIAL`, `MINIMAL`).
   * @param {Object} order
   * @returns {{ mode: string, label: string, compact: string, iconOnly: string }}
   */
  getVisibleInstructionForOrder(order) {
    if (!order) {
      return { mode: this.config.instructionVisibility, label: '', compact: '', iconOnly: '' };
    }
    const mode = this.config.instructionVisibility || INSTRUCTION_VISIBILITY_MODES.FULL;
    const needDef = AQUARIUM_NEED_TYPES[order.tool] || AQUARIUM_NEED_TYPES.feed;
    const speciesObj = AQUARIUM_SPECIES[order.species] || AQUARIUM_SPECIES.clownfish;

    const fullLabel = order.text || `${needDef.actionName} a ${speciesObj.name}`;
    const partialLabel = `${needDef.icon} ${needDef.actionName} → ${speciesObj.emoji}`;
    const minimalLabel = `${needDef.icon} → ${speciesObj.emoji}`;

    return {
      mode,
      label: mode === INSTRUCTION_VISIBILITY_MODES.MINIMAL
        ? minimalLabel
        : (mode === INSTRUCTION_VISIBILITY_MODES.PARTIAL ? partialLabel : fullLabel),
      compact: needDef.pillText || `${needDef.icon} / ${needDef.actionName}`,
      iconOnly: needDef.compactBadge || `[${needDef.icon}]`
    };
  }

  /**
   * Sincroniza la fuente de verdad única (`this.enclosureStates`) de todos los recintos.
   * Garantiza el invariante: ninguna notificación indica una acción que no corresponda
   * con la necesidad real y la herramienta que la resuelve.
   */
  _syncEnclosureStates() {
    if (!this.enclosureStates) return;
    const activeSpeciesList = this.activeMission
      ? this.activeMission.config.activeSpecies
      : (this.phaseConfig?.activeSpecies || []);
    const activeSet = new Set(activeSpeciesList);

    const isCognitiveOrderPhase = this._isCognitiveStateActive();

    const currentOrder = isCognitiveOrderPhase
      ? this.targetOrders[this.currentStepIndex]
      : null;

    const baseCareTimeSec = Math.max(3, Number(this.config?.baseCareTimeSec ?? 12));
    const elapsedStepSec = isCognitiveOrderPhase && this.stepOnsetTimestamp != null
      ? Math.max(0, (this.now() - this.stepOnsetTimestamp) / 1000)
      : 0;
    const queuedOrderBySpecies = {};
    if (isCognitiveOrderPhase && Array.isArray(this.targetOrders)) {
      for (let i = this.currentStepIndex + 1; i < this.targetOrders.length; i++) {
        const k = i - this.currentStepIndex;
        // La siguiente instrucción (k === 1) ya aparece sobre su hábitat; las siguientes se acumulan conforme pasa el tiempo base
        if (k === 1 || elapsedStepSec >= (k - 1) * baseCareTimeSec) {
          const ord = this.targetOrders[i];
          if (ord && ord.species && (!currentOrder || currentOrder.species !== ord.species) && !queuedOrderBySpecies[ord.species]) {
            queuedOrderBySpecies[ord.species] = { order: ord, queuePosition: k + 1 };
          }
        }
      }
    }

    Object.entries(AQUARIUM_SPECIES).forEach(([speciesId, sp]) => {
      const prev = this.enclosureStates[speciesId] || {};
      const prevVisual = prev.visualCondition || {
        algaeLevel: 0,
        hungerLevel: 0,
        inspected: false,
        verified: false,
        vitalityBoost: false,
        trained: false,
        lastToolApplied: null,
        careCompletedCount: 0
      };

      if (sp.isDistractor) {
        this.enclosureStates[speciesId] = {
          speciesId,
          name: sp.name,
          species: sp.species,
          enclosure: sp.enclosure || 'Hábitat Marino',
          emoji: sp.emoji,
          isDistractor: true,
          validCares: [],
          activeInPhase: activeSet.has(speciesId),
          status: 'DISTRACTOR',
          activeNeed: null,
          notification: null,
          visualCondition: { ...prevVisual }
        };
        return;
      }

      let activeNeed = null;

      // 1. Prioridad máxima: Necesidad de la misión u orden activa para este recinto
      if (currentOrder && currentOrder.species === speciesId) {
        const needDef = AQUARIUM_NEED_TYPES[currentOrder.tool];
        if (needDef) {
          activeNeed = {
            needId: needDef.needId,
            toolId: needDef.toolId,
            action: needDef.action,
            actionName: needDef.actionName,
            badgeText: needDef.badgeText,
            compactBadge: needDef.compactBadge,
            pillText: needDef.pillText,
            icon: needDef.icon,
            visualEffect: needDef.visualEffect,
            origin: this.activeMission ? 'mission' : 'clinical_order',
            stepIndex: this.currentStepIndex,
            objectiveId: currentOrder.objectiveId || null,
            microStepId: currentOrder.microStepId || null,
            microstepId: currentOrder.microstepId || currentOrder.microStepId || null,
            taskId: currentOrder.taskId || null,
            taskTitle: currentOrder.taskTitle || null,
            title: currentOrder.title || currentOrder.text,
            instruction: currentOrder.instruction || currentOrder.text
          };
        }
      } else if (!isCognitiveOrderPhase && this.interactionMode === INTERACTION_MODES.FREE_CARE) {
        // 2. Solo en FREE_CARE (fuera de tareas cognitivas), reflejar necesidad ambiental vencida si existe
        const envNeedTool = this._getDueEnvironmentalTool(speciesId);
        if (envNeedTool && AQUARIUM_NEED_TYPES[envNeedTool]) {
          const needDef = AQUARIUM_NEED_TYPES[envNeedTool];
          activeNeed = {
            needId: needDef.needId,
            toolId: needDef.toolId,
            action: needDef.action,
            actionName: needDef.actionName,
            badgeText: needDef.badgeText,
            compactBadge: needDef.compactBadge,
            pillText: needDef.pillText,
            icon: needDef.icon,
            visualEffect: needDef.visualEffect,
            origin: 'environmental',
            stepIndex: null,
            objectiveId: null,
            microStepId: null,
            microstepId: null,
            taskId: null,
            taskTitle: null,
            title: `${needDef.actionName} ${sp.name}`,
            instruction: `${needDef.description}`
          };
        }
      }

      const queuedEntry = !activeNeed ? queuedOrderBySpecies[speciesId] : null;
      let notification = activeNeed
        ? {
          visible: true,
          needId: activeNeed.needId,
          toolId: activeNeed.toolId,
          action: activeNeed.action,
          text: activeNeed.badgeText,
          compactBadge: activeNeed.compactBadge,
          pillText: activeNeed.pillText,
          icon: activeNeed.icon,
          origin: activeNeed.origin,
          anchor: sp.notificationAnchor || 'top-right',
          isQueued: false,
          queuePosition: 1,
          isUrgent: Boolean(this.alarmFired && activeNeed.origin !== 'environmental')
        }
        : null;

      if (!notification && queuedEntry && AQUARIUM_NEED_TYPES[queuedEntry.order.tool]) {
        const qNeed = AQUARIUM_NEED_TYPES[queuedEntry.order.tool];
        notification = {
          visible: true,
          needId: qNeed.needId,
          toolId: qNeed.toolId,
          action: qNeed.action,
          text: qNeed.badgeText,
          compactBadge: qNeed.compactBadge,
          pillText: qNeed.pillText,
          icon: qNeed.icon,
          origin: 'queued_order',
          anchor: sp.notificationAnchor || 'top-right',
          isQueued: true,
          queuePosition: queuedEntry.queuePosition,
          isUrgent: false
        };
      }

      const habWelfare = Math.max(0, Math.min(100, Math.round(this.habitatWelfare?.[speciesId] ?? 100)));
      if (this.habitatPendingSince) {
        if ((activeNeed || queuedEntry) && this.state === STATES.EXECUTING_ORDERS) {
          if (this.habitatPendingSince[speciesId] == null) {
            this.habitatPendingSince[speciesId] = this.now();
          }
        } else if (!activeNeed && !queuedEntry && this.state === STATES.IDLE) {
          this.habitatPendingSince[speciesId] = null;
        }
      }

      this.enclosureStates[speciesId] = {
        speciesId,
        name: sp.name,
        species: sp.species,
        enclosure: sp.enclosure || 'Hábitat Marino',
        emoji: sp.emoji,
        isDistractor: false,
        validCares: Array.isArray(sp.validCares) ? [...sp.validCares] : [],
        activeInPhase: activeSet.has(speciesId),
        status: activeNeed ? 'NEEDS_CARE' : (queuedEntry ? 'QUEUED_CARE' : 'SATISFIED'),
        welfare: habWelfare,
        activeNeed,
        queuedNeed: queuedEntry ? queuedEntry.order : null,
        notification,
        visualCondition: { ...prevVisual }
      };
    });

    if (typeof this.callbacks.onEnclosureStateChange === 'function') {
      this.callbacks.onEnclosureStateChange(this._snapshotEnclosureStates());
    }
  }

  _snapshotEnclosureStates() {
    return Object.fromEntries(
      Object.entries(this.enclosureStates).map(([id, st]) => [
        id,
        {
          ...st,
          validCares: Array.isArray(st.validCares) ? [...st.validCares] : [],
          activeNeed: st.activeNeed ? { ...st.activeNeed } : null,
          notification: st.notification ? { ...st.notification } : null,
          visualCondition: { ...st.visualCondition }
        }
      ])
    );
  }

  _getDueEnvironmentalTool(speciesId) {
    const care = this.habitatCare?.[speciesId];
    const profile = AQUARIUM_SPECIES[speciesId];
    if (!care || !profile || profile.isDistractor) return null;

    const candidates = [
      { tool: 'feed', timer: care.feedingTimer },
      { tool: 'brush', timer: care.cleaningTimer },
      { tool: 'medicine', timer: care.healthTimer },
      { tool: 'scan', timer: care.inspectionTimer },
      { tool: 'net', timer: care.enrichmentTimer }
    ];
    for (const c of candidates) {
      if (c.timer !== undefined && c.timer <= 0 && isActionValidForHabitat(speciesId, c.tool)) {
        return c.tool;
      }
    }
    return null;
  }

  /**
   * Devuelve una copia inmutable del estado canónico de un recinto.
   * @param {string} speciesId
   * @returns {Object|null}
   */
  getEnclosureState(speciesId) {
    this._syncEnclosureStates();
    const state = this.enclosureStates[speciesId];
    if (!state) return null;
    return {
      ...state,
      validCares: Array.isArray(state.validCares) ? [...state.validCares] : [],
      activeNeed: state.activeNeed ? { ...state.activeNeed } : null,
      notification: state.notification ? { ...state.notification } : null,
      visualCondition: { ...state.visualCondition }
    };
  }

  /**
   * Devuelve el mapa completo de estados canónicos de todos los recintos.
   * @returns {Object}
   */
  getAllEnclosureStates() {
    this._syncEnclosureStates();
    return this._snapshotEnclosureStates();
  }

  /**
   * Avanza los temporizadores de cuidado ambiental.
   * Nunca modifica métricas cognitivas.
   * @param {number} dt Segundos transcurridos
   */
  tickHabitatCare(dt) {
    if (!this.isRunning || this.isPaused || this.isDestroyed) return;
    const elapsed = Math.max(0, Number(dt) || 0);
    if (elapsed <= 0) return;
    Object.values(this.habitatCare).forEach((care) => {
      Object.keys(care).forEach((key) => {
        care[key] = Math.max(0, care[key] - elapsed);
      });
    });
    if (this.state === STATES.IDLE && this.interactionMode === INTERACTION_MODES.FREE_CARE) {
      this._syncEnclosureStates();
    }
  }

  getHabitatCare() {
    return Object.fromEntries(Object.entries(this.habitatCare).map(([id, care]) => [id, { ...care }]));
  }

  /**
   * Resetea internamente el temporizador ambiental asociado a una herramienta tras un cuidado válido.
   * @param {string} speciesId
   * @param {string} toolId
   */
  _resetHabitatTimerForTool(speciesId, toolId) {
    const care = this.habitatCare?.[speciesId];
    if (!care) return;
    const timerByTool = {
      feed: 'feedingTimer',
      brush: 'cleaningTimer',
      medicine: 'healthTimer',
      scan: 'inspectionTimer',
      net: 'enrichmentTimer',
      filter: 'maintenanceTimer'
    };
    const resetValues = {
      feedingTimer: 35,
      cleaningTimer: 50,
      healthTimer: 70,
      inspectionTimer: 65,
      enrichmentTimer: 80,
      maintenanceTimer: 85
    };
    const key = timerByTool[toolId];
    if (key && Object.prototype.hasOwnProperty.call(care, key)) {
      care[key] = resetValues[key];
    }
  }

  /**
   * Aplica un cuidado ambiental libre (`FREE_CARE`) sobre un recinto sin alterar métricas cognitivas
   * (`score`, `welfare`, `trialHistory`, `totalAttempts` ni conteos de errores).
   * BLOQUEADO estrictamente durante cualquier `COGNITIVE_TASK` activa para impedir que un clic
   * o herramienta ambiental puentee el modelo cognitivo.
   *
   * @param {string} speciesId
   * @param {string} toolId
   * @returns {boolean}
   */
  completeHabitatCare(speciesId, toolId) {
    if (this.isPaused || !this.isRunning || this.isDestroyed) return false;
    // Regla crítica: durante COGNITIVE_TASK ninguna acción puede ejecutarse fuera del flujo cognitivo
    if (this.interactionMode === INTERACTION_MODES.COGNITIVE_TASK || this._isCognitiveStateActive()) {
      return false;
    }

    const species = AQUARIUM_SPECIES[speciesId];
    if (!species || species.isDistractor) return false;

    // Validar coherencia biológica de la herramienta con el hábitat
    if (toolId !== 'filter' && !isActionValidForHabitat(speciesId, toolId)) {
      return false;
    }

    const timerByTool = {
      feed: 'feedingTimer',
      brush: 'cleaningTimer',
      medicine: 'healthTimer',
      scan: 'inspectionTimer',
      net: 'enrichmentTimer',
      filter: 'maintenanceTimer'
    };
    const key = timerByTool[toolId];
    const care = this.habitatCare[speciesId];
    if (!key || !care) return false;

    const enclosure = this.enclosureStates[speciesId];
    if (enclosure && enclosure.activeNeed && enclosure.activeNeed.toolId !== toolId) {
      return false;
    }

    const dueTool = this._getDueEnvironmentalTool(speciesId);
    if (dueTool && dueTool !== toolId && care[key] > 0) {
      return false;
    }

    this._resetHabitatTimerForTool(speciesId, toolId);
    this._applyEnclosureVisualUpdate(speciesId, toolId);

    this.environmentalCareHistory.push({
      speciesId,
      toolId,
      mode: INTERACTION_MODES.FREE_CARE,
      timestamp: this.now(),
      type: 'ENVIRONMENTAL_CARE'
    });

    this._syncEnclosureStates();
    return true;
  }

  /**
   * Ajusta explícitamente el bienestar ecológico del acuario (simulación ambiental),
   * manteniéndolo separado de la penalización por errores cognitivos y acotado a [60, 100].
   * @param {number} delta
   * @param {string} [reason='ECOLOGICAL_SIMULATION']
   * @returns {number}
   */
  adjustEcologicalWelfare(delta, reason = 'ECOLOGICAL_SIMULATION') {
    const numDelta = Number(delta) || 0;
    this.welfare = Math.max(60, Math.min(100, Math.round(this.welfare + numDelta)));
    if (typeof this.callbacks.onWelfareChange === 'function') {
      this.callbacks.onWelfareChange(this.welfare, { reason, delta: numDelta });
    }
    return this.welfare;
  }

  _recomputeOverallWelfare() {
    const activeList = (this.activeMission?.config?.activeSpecies || this.phaseConfig?.activeSpecies || ['turtle', 'clownfish'])
      .filter((id) => AQUARIUM_SPECIES[id] && !AQUARIUM_SPECIES[id].isDistractor);
    if (!activeList.length) return this.welfare;
    const sum = activeList.reduce((acc, id) => acc + (this.habitatWelfare?.[id] ?? 100), 0);
    this.welfare = Math.max(0, Math.min(100, Math.round(sum / activeList.length)));
    return this.welfare;
  }

  /**
   * Reduce el bienestar de cada hábitat con cuidado pendiente acumulado una vez vencido el tiempo base.
   * @param {number} dtSec
   * @returns {number}
   */
  tickHabitatWelfare(dtSec = 1) {
    if (this.state !== STATES.EXECUTING_ORDERS) return this.welfare;
    const safeDt = Math.max(0, Number(dtSec) || 0);
    if (safeDt <= 0) return this.welfare;

    const baseCareTimeSec = Math.max(3, Number(this.config?.baseCareTimeSec ?? 5));
    const decayPerSec = Math.max(1, Number(this.config?.welfareDecayPerSec ?? 4));
    const nowTs = this.now();

    // Sincronizar primero para registrar nuevas necesidades acumuladas si pasó el tiempo base
    this._syncEnclosureStates();

    let changed = false;
    Object.keys(this.habitatWelfare || {}).forEach((spId) => {
      const pendingTs = this.habitatPendingSince?.[spId];
      if (pendingTs != null) {
        const waitSec = Math.max(0, (nowTs - pendingTs) / 1000);
        if (waitSec >= baseCareTimeSec) {
          const prevVal = this.habitatWelfare[spId];
          const nextVal = Math.max(0, prevVal - decayPerSec * safeDt);
          if (nextVal !== prevVal) {
            this.habitatWelfare[spId] = nextVal;
            changed = true;
          }
        }
      }
    });

    if (changed) {
      this._recomputeOverallWelfare();
      this._syncEnclosureStates();
      if (typeof this.callbacks.onWelfareChange === 'function') {
        this.callbacks.onWelfareChange(this.welfare, { reason: 'HABITAT_CARE_DELAY' });
      }
    }
    return this.welfare;
  }

  /**
   * Actualiza la condición visual del recinto cuando se completa un cuidado efectivo.
   * @param {string} speciesId
   * @param {string} toolId
   * @param {Object} [explicitChanges]
   */
  _applyEnclosureVisualUpdate(speciesId, toolId, explicitChanges = {}) {
    const enclosure = this.enclosureStates[speciesId];
    if (!enclosure) return;
    const vc = enclosure.visualCondition;

    if (toolId === 'brush') vc.algaeLevel = 0;
    else if (toolId === 'feed') vc.hungerLevel = 0;
    else if (toolId === 'scan') vc.inspected = true;
    else if (toolId === 'medicine') vc.vitalityBoost = true;
    else if (toolId === 'net') vc.trained = true;

    Object.assign(vc, explicitChanges);
    vc.lastToolApplied = toolId;
    vc.careCompletedCount = (vc.careCompletedCount || 0) + 1;
  }

  get currentLevel() {
    return this.currentPhase;
  }

  set currentLevel(val) {
    this.setPhase(val);
  }

  /**
   * Obtiene la configuración de la fase con límites controlados (1 a 4).
   * @param {number} phaseNumber
   * @returns {Object}
   */
  getPhaseConfig(phaseNumber) {
    const validPhase = Math.max(1, Math.min(4, Number(phaseNumber) || 1));
    const found = AQUARIUM_PHASES.find((p) => p.phase === validPhase);
    const base = found ? { ...found } : { ...AQUARIUM_PHASES[0] };
    return {
      ...base,
      activeSpecies: [...base.activeSpecies],
      activeTools: [...base.activeTools]
    };
  }

  getLevelConfig(levelNumber) {
    return this.getPhaseConfig(levelNumber);
  }

  /**
   * Cambia la fase del acuario y reinicia métricas de progresión interna.
   * @param {number} phaseNumber
   */
  setPhase(phaseNumber) {
    this.currentPhase = Math.max(1, Math.min(4, Number(phaseNumber) || 1));
    this.pedagogicalLevel = mapLegacyPhaseToPedagogicalLevel(this.currentPhase);
    this.phaseConfig = this.getPhaseConfig(this.currentPhase);
    this.levelConfig = this.phaseConfig;
    this.roundsGoal = this.phaseConfig.roundsGoal;
    this.roundsWon = 0;
    this.activeMission = null;
    this._cancelAllTimers();
    this.state = STATES.IDLE;
    this.interactionMode = INTERACTION_MODES.FREE_CARE;
    this.selectedTool = null;
    this.enclosureStates = this._createInitialEnclosureStates();
    this._syncEnclosureStates();
  }

  setLevel(levelNumber) {
    this.setPhase(levelNumber);
  }

  /**
   * Registra una nueva misión en el catálogo en caliente (previa validación).
   * @param {Object} missionConfig
   * @returns {{ valid: boolean, errors: string[], missionId: string|null }}
   */
  registerMission(missionConfig) {
    const validation = validateMissionConfig(missionConfig);
    if (!validation.valid) {
      this._recordError('INVALID_MISSION_CONFIG', validation.errors.join(' '), { errors: validation.errors });
      return { valid: false, errors: validation.errors, missionId: null };
    }
    this.missionCatalog[validation.normalized.id] = validation.normalized;
    return { valid: true, errors: [], missionId: validation.normalized.id };
  }

  /**
   * Inicia una misión jerárquica (por ID del catálogo o pasando un objeto de configuración).
   * @param {string|Object} [missionIdOrConfig='mission_lvl1_clownfish_reef']
   * @returns {{ ok: boolean, error?: string, errors?: string[], missionState?: Object }}
   */
  startMission(missionIdOrConfig = 'mission_lvl1_clownfish_reef') {
    if (this.isDestroyed) {
      return { ok: false, error: 'El modelo ha sido destruido.' };
    }

    let rawConfig = null;
    if (typeof missionIdOrConfig === 'string') {
      rawConfig = this.missionCatalog[missionIdOrConfig] || null;
      if (!rawConfig) {
        const msg = `No se encontró la misión "${missionIdOrConfig}" en el catálogo.`;
        this._recordError('MISSION_NOT_FOUND', msg, { missionId: missionIdOrConfig });
        return { ok: false, error: msg, errors: [msg] };
      }
    } else if (missionIdOrConfig && typeof missionIdOrConfig === 'object') {
      rawConfig = missionIdOrConfig;
    } else {
      const msg = 'Parámetro de misión inválido.';
      this._recordError('INVALID_MISSION_PARAM', msg);
      return { ok: false, error: msg, errors: [msg] };
    }

    const validation = validateMissionConfig(rawConfig);
    if (!validation.valid) {
      const msg = validation.errors.join(' ');
      this._recordError('INVALID_MISSION_CONFIG', msg, { errors: validation.errors });
      return { ok: false, error: msg, errors: validation.errors };
    }

    const normalized = validation.normalized;
    this._cancelAllTimers();

    this.currentPhase = normalized.phase;
    this.pedagogicalLevel = normalized.pedagogicalLevel || mapLegacyPhaseToPedagogicalLevel(normalized.phase);
    this.phaseConfig = {
      ...this.getPhaseConfig(normalized.phase),
      name: normalized.title,
      badge: normalized.badge,
      description: normalized.objective,
      stepsCount: normalized.flatMicroSteps.length,
      roundsGoal: 1,
      hasAlarm: Boolean(normalized.priorityChangeConfig?.enabled),
      hasDistractors: normalized.activeSpecies.some((sp) => AQUARIUM_SPECIES[sp]?.isDistractor),
      activeSpecies: [...normalized.activeSpecies],
      activeTools: [...normalized.activeTools],
      previewDurationMs: normalized.previewDurationMs,
      stepDurationMs: normalized.stepDurationMs
    };
    this.levelConfig = this.phaseConfig;

    super.start();
    this.interactionMode = INTERACTION_MODES.COGNITIVE_TASK;
    this.roundsWon = 0;
    this.roundsGoal = 1;
    this.totalAttempts = 0;
    this.correctCount = 0;
    this.incorrectCount = 0;
    this.omissionCount = 0;
    this.repetitionCount = 0;
    this.updatingErrorCount = 0;
    this.welfare = 100;
    this.selectedTool = null;
    this.currentStepIndex = 0;
    this.completedSteps = [];
    this.roundErrorCount = 0;
    this.alarmFired = false;
    this.priorityChangeId = null;
    this.priorityChangeStrategy = null;
    this.priorityChangeOnsetTimestamp = null;
    this.reorganizationPending = false;
    this.lastReorganizationLatencyMs = null;
    this.helpUsedInCurrentStep = false;
    this.lastTrialOutcome = null;

    this.activeMission = {
      id: normalized.id,
      config: normalized,
      completedMicroStepIds: new Set(),
      isCompleted: false,
      startedAt: this.now(),
      completedAt: null
    };

    // Inicializar estado de los recintos con las condiciones iniciales de la misión
    this.enclosureStates = this._createInitialEnclosureStates();
    Object.entries(normalized.initialEnclosureConditions).forEach(([spId, cond]) => {
      if (this.enclosureStates[spId]) {
        Object.assign(this.enclosureStates[spId].visualCondition, cond);
      }
    });

    // Construir órdenes ejecutables a partir de los micropasos jerárquicos
    this.targetOrders = normalized.flatMicroSteps.map((ms, idx) => {
      const toolObj = AQUARIUM_TOOLS[ms.tool];
      const needDef = AQUARIUM_NEED_TYPES[ms.tool];
      const speciesObj = AQUARIUM_SPECIES[ms.species];
      return {
        step: idx + 1,
        objectiveId: ms.objectiveId,
        objectiveTitle: ms.objectiveTitle,
        microStepId: ms.id,
        microstepId: ms.id,
        taskId: ms.taskId,
        taskTitle: ms.taskTitle,
        type: ms.type,
        target: ms.target,
        requiredAction: ms.requiredAction,
        prerequisites: [...ms.prerequisites],
        completionCondition: { ...ms.completionCondition },
        tool: ms.tool,
        toolName: toolObj.name,
        toolEmoji: toolObj.emoji,
        actionName: ms.actionName,
        needId: ms.needId,
        badgeText: ms.badgeText,
        compactBadge: ms.compactBadge || needDef.compactBadge,
        pillText: ms.pillText || needDef.pillText,
        species: ms.species,
        speciesName: speciesObj.name,
        speciesEmoji: speciesObj.emoji,
        title: ms.title,
        instruction: ms.instruction,
        hint: ms.hint,
        successFeedback: ms.successFeedback,
        failureFeedback: ms.failureFeedback,
        expectedStateChange: { ...ms.expectedStateChange },
        text: ms.title || `${ms.actionName} a ${speciesObj.name}`
      };
    });
    this.preAlarmOrders = this.targetOrders.map((o) => ({ ...o }));

    this._syncEnclosureStates();
    this._emitMissionChange();

    this._transitionState(STATES.PREPARING, {
      phase: this.currentPhase,
      level: this.currentPhase,
      pedagogicalLevel: this.pedagogicalLevel,
      roundsWon: this.roundsWon,
      orders: this.targetOrders,
      mission: this.getMissionState()
    });

    this.prepareTimer = this.scheduler.setTimeout(() => {
      this.prepareTimer = null;
      this._enterPreviewOrders();
    }, 300);

    return { ok: true, missionState: this.getMissionState() };
  }

  /**
   * Devuelve una instantánea estructurada del estado de la misión jerárquica activa
   * incluyendo la jerarquía completa Mission -> Objective -> Task -> Microstep.
   * @returns {Object|null}
   */
  getMissionState() {
    if (!this.activeMission) return null;
    const { config, completedMicroStepIds, isCompleted } = this.activeMission;
    const currentOrder = this.targetOrders[this.currentStepIndex] || null;
    const activeMicroStepId = currentOrder ? currentOrder.microStepId : null;

    const mapTask = (task) => {
      const microSteps = task.microSteps.map((ms) => {
        const isDone = completedMicroStepIds.has(ms.id);
        const isCurrent = Boolean(!isCompleted && activeMicroStepId === ms.id);
        const prerequisitesMet = ms.prerequisites.every((pId) => completedMicroStepIds.has(pId));
        return {
          id: ms.id,
          order: ms.order,
          objectiveId: ms.objectiveId,
          taskId: task.id,
          type: ms.type,
          target: ms.target,
          requiredAction: ms.requiredAction,
          title: ms.title,
          instruction: ms.instruction,
          hint: ms.hint,
          species: ms.species,
          speciesName: AQUARIUM_SPECIES[ms.species]?.name || ms.species,
          speciesEmoji: AQUARIUM_SPECIES[ms.species]?.emoji || '🐠',
          tool: ms.tool,
          toolName: AQUARIUM_TOOLS[ms.tool]?.name || ms.tool,
          toolEmoji: AQUARIUM_TOOLS[ms.tool]?.emoji || '🔧',
          needId: ms.needId,
          badgeText: ms.badgeText,
          compactBadge: ms.compactBadge,
          pillText: ms.pillText,
          prerequisites: [...ms.prerequisites],
          prerequisitesMet,
          completionCondition: { ...ms.completionCondition },
          successFeedback: ms.successFeedback,
          failureFeedback: ms.failureFeedback,
          status: isDone ? 'COMPLETED' : (isCurrent ? 'ACTIVE' : (prerequisitesMet ? 'AVAILABLE' : 'LOCKED'))
        };
      });

      const allDone = microSteps.every((m) => m.status === 'COMPLETED');
      const hasActive = microSteps.some((m) => m.status === 'ACTIVE');
      return {
        id: task.id,
        objectiveId: task.objectiveId,
        order: task.order,
        title: task.title,
        description: task.description,
        status: allDone ? 'COMPLETED' : (hasActive ? 'IN_PROGRESS' : 'PENDING'),
        microSteps,
        microsteps: microSteps
      };
    };

    const tasks = config.tasks.map(mapTask);
    const objectives = Array.isArray(config.objectives)
      ? config.objectives.map((obj) => {
        const objTasks = tasks.filter((t) => t.objectiveId === obj.id);
        const allObjDone = objTasks.length > 0 && objTasks.every((t) => t.status === 'COMPLETED');
        const hasObjActive = objTasks.some((t) => t.status === 'IN_PROGRESS');
        return {
          id: obj.id,
          order: obj.order,
          title: obj.title,
          description: obj.description,
          status: allObjDone ? 'COMPLETED' : (hasObjActive ? 'IN_PROGRESS' : 'PENDING'),
          tasks: objTasks
        };
      })
      : [];

    const activeMicroStep = currentOrder
      ? {
        id: currentOrder.microStepId,
        objectiveId: currentOrder.objectiveId,
        taskId: currentOrder.taskId,
        taskTitle: currentOrder.taskTitle,
        title: currentOrder.title,
        instruction: currentOrder.instruction,
        hint: currentOrder.hint,
        species: currentOrder.species,
        tool: currentOrder.tool,
        needId: currentOrder.needId,
        badgeText: currentOrder.badgeText,
        compactBadge: currentOrder.compactBadge,
        pillText: currentOrder.pillText
      }
      : null;

    return {
      id: config.id,
      level: config.level,
      pedagogicalLevel: config.pedagogicalLevel || config.level,
      phase: config.phase,
      title: config.title,
      badge: config.badge,
      objective: config.objective,
      narrativeIntro: config.narrativeIntro,
      isCompleted,
      currentMicroStepIndex: this.currentStepIndex,
      totalMicroSteps: config.flatMicroSteps.length,
      completedCount: completedMicroStepIds.size,
      activeMicroStep,
      objectives,
      tasks
    };
  }

  _emitMissionChange() {
    if (this.activeMission && typeof this.callbacks.onMissionChange === 'function') {
      this.callbacks.onMissionChange(this.getMissionState());
    }
  }

  _recordError(code, message, details = {}) {
    this.lastError = {
      code,
      message,
      details,
      timestamp: this.now()
    };
    if (typeof this.callbacks.onError === 'function') {
      this.callbacks.onError({ ...this.lastError });
    }
  }

  /**
   * Inicia el módulo de juego en modo de fases clásicas y arranca la primera ronda de cuidados.
   */
  start() {
    super.start();
    this.activeMission = null;
    this.interactionMode = INTERACTION_MODES.COGNITIVE_TASK;
    this.roundsWon = 0;
    this.totalAttempts = 0;
    this.correctCount = 0;
    this.incorrectCount = 0;
    this.omissionCount = 0;
    this.repetitionCount = 0;
    this.updatingErrorCount = 0;
    this.welfare = 100;
    this.enclosureStates = this._createInitialEnclosureStates();
    this.startRound();
  }

  /**
   * Reinicia de forma limpia la misión o la fase activa sin duplicar temporizadores.
   */
  restart() {
    this._cancelAllTimers();
    this.score = 0;
    if (typeof this.callbacks.onScoreChange === 'function') {
      this.callbacks.onScoreChange(this.score);
    }
    if (this.activeMission) {
      const missionId = this.activeMission.id;
      const customCfg = this.missionCatalog[missionId] || this.activeMission.config;
      return this.startMission(customCfg);
    }
    this.setPhase(this.currentPhase);
    this.start();
    return { ok: true };
  }

  /**
   * Inicia una nueva ronda de atención y genera las órdenes a memorizar.
   */
  startRound() {
    if (this.isDestroyed || !this.isRunning) return;
    this._cancelAllTimers();

    this.interactionMode = INTERACTION_MODES.COGNITIVE_TASK;
    this.selectedTool = null;
    this.currentStepIndex = 0;
    this.completedSteps = [];
    this.roundErrorCount = 0;
    this.alarmFired = false;
    this.priorityChangeId = null;
    this.priorityChangeStrategy = null;
    this.priorityChangeOnsetTimestamp = null;
    this.reorganizationPending = false;
    this.lastReorganizationLatencyMs = null;
    this.helpUsedInCurrentStep = false;
    this.lastTrialOutcome = null;

    // Generar secuencia de órdenes coherente según perfiles de hábitat y RNG
    this._generateOrders();
    this._syncEnclosureStates();

    this._transitionState(STATES.PREPARING, {
      phase: this.currentPhase,
      level: this.currentPhase,
      pedagogicalLevel: this.pedagogicalLevel,
      roundsWon: this.roundsWon,
      orders: this.targetOrders
    });

    this.prepareTimer = this.scheduler.setTimeout(() => {
      this.prepareTimer = null;
      this._enterPreviewOrders();
    }, 300);
  }

  /**
   * Genera las órdenes de cuidado garantizando coherencia biológica y visual entre
   * cada especie y la herramienta asignada según `AQUARIUM_HABITAT_PROFILES`.
   */
  _generateOrders() {
    const { stepsCount, activeSpecies, activeTools } = this.phaseConfig;
    const targetCandidateSpecies = activeSpecies.filter((k) => AQUARIUM_SPECIES[k] && !AQUARIUM_SPECIES[k].isDistractor);

    const orders = [];
    const usedSpecies = new Set();

    for (let i = 0; i < stepsCount; i++) {
      let available = targetCandidateSpecies.filter((s) => !usedSpecies.has(s));
      if (available.length === 0) available = targetCandidateSpecies;

      const speciesIndex = Math.floor(this.random() * available.length);
      const chosenSpeciesKey = available[speciesIndex] || targetCandidateSpecies[0] || 'clownfish';
      usedSpecies.add(chosenSpeciesKey);

      const chosenToolKey = selectCoherentToolForSpecies(
        chosenSpeciesKey,
        activeTools,
        () => this.random()
      );

      const toolObj = AQUARIUM_TOOLS[chosenToolKey];
      const needDef = AQUARIUM_NEED_TYPES[chosenToolKey];
      const speciesObj = AQUARIUM_SPECIES[chosenSpeciesKey];

      orders.push({
        step: i + 1,
        objectiveId: `obj_phase_${this.currentPhase}_round_${this.roundsWon + 1}`,
        taskId: `task_phase_${this.currentPhase}_step_${i + 1}`,
        microStepId: `ms_phase_${this.currentPhase}_r${this.roundsWon + 1}_s${i + 1}`,
        microstepId: `ms_phase_${this.currentPhase}_r${this.roundsWon + 1}_s${i + 1}`,
        tool: chosenToolKey,
        toolName: toolObj.name,
        toolEmoji: toolObj.emoji,
        actionName: needDef.actionName,
        needId: needDef.needId,
        badgeText: needDef.badgeText,
        compactBadge: needDef.compactBadge,
        pillText: needDef.pillText,
        species: chosenSpeciesKey,
        speciesName: speciesObj.name,
        speciesEmoji: speciesObj.emoji,
        text: `${toolObj.actionName} a ${speciesObj.name}`,
        instruction: `${needDef.icon} ${needDef.actionName} → ${speciesObj.emoji} ${speciesObj.name}`,
        hint: `Usa ${toolObj.name} (${toolObj.emoji}) en ${speciesObj.name} (${speciesObj.emoji}).`
      });
    }

    this.targetOrders = orders;
    this.preAlarmOrders = orders.map((o) => ({ ...o }));
  }

  /**
   * Presenta las órdenes al niño para memorización antes de la ejecución.
   */
  _enterPreviewOrders() {
    if (this.isDestroyed || !this.isRunning || this.isPaused) return;

    this._syncEnclosureStates();
    this._transitionState(STATES.PREVIEW_ORDERS, {
      orders: this.targetOrders,
      previewDurationMs: this.phaseConfig.previewDurationMs,
      instructionVisibility: this.config.instructionVisibility,
      mission: this.getMissionState()
    });

    if (typeof this.callbacks.onOrdersChange === 'function') {
      this.callbacks.onOrdersChange({
        orders: this.targetOrders,
        isAlarm: false,
        activeStepIndex: 0,
        instructionVisibility: this.config.instructionVisibility,
        mission: this.getMissionState()
      });
    }

    this.previewTimer = this.scheduler.setTimeout(() => {
      this.previewTimer = null;
      if (this._shouldTriggerPreExecutionAlarm()) {
        this._scheduleOrTriggerAlarm();
      } else {
        this._enterExecutingOrders();
      }
    }, this.phaseConfig.previewDurationMs);
  }

  skipPreviewToExecution() {
    if (this.isDestroyed || !this.isRunning || this.isPaused) return false;
    if (this.state !== STATES.PREVIEW_ORDERS) return false;
    if (this.previewTimer) {
      this.scheduler.clearTimeout(this.previewTimer);
      this.previewTimer = null;
    }
    if (this._shouldTriggerPreExecutionAlarm()) {
      this._scheduleOrTriggerAlarm();
    } else {
      this._enterExecutingOrders();
    }
    return true;
  }

  _shouldTriggerPreExecutionAlarm() {
    if (this.activeMission) return false;
    if (!this.phaseConfig.hasAlarm) return false;
    // En fases 3 y 4 clásicas, el cambio por defecto es tras preview a menos que se configure explícitamente MID_EXECUTION
    return !this._hasExplicitMidExecutionTiming;
  }

  _shouldTriggerMidExecutionAlarm() {
    if (this.alarmFired) return false;
    if (this.activeMission) {
      const pc = this.activeMission.config.priorityChangeConfig;
      if (pc && pc.enabled) {
        const afterStep = Number(pc.afterStep) || 1;
        return this.currentStepIndex === afterStep && this.currentStepIndex < this.targetOrders.length;
      }
    }
    if (this._hasExplicitMidExecutionTiming && (this.config.priorityChangeEnabled || this.phaseConfig.hasAlarm)) {
      const afterStep = Number(this.config.priorityChangeAfterStep) || 1;
      return this.currentStepIndex === afterStep && this.currentStepIndex < this.targetOrders.length;
    }
    return false;
  }

  /**
   * En fases 3 y 4: Dispara la alarma de actualización que reordena las órdenes.
   */
  _scheduleOrTriggerAlarm() {
    if (this.isDestroyed || !this.isRunning || this.isPaused) return;
    this._executeAlarmUpdate();
  }

  /**
   * Ejecuta la lógica de actualización clínica (reordenamiento / cambio de prioridad en memoria).
   * Soporta tanto cambio pre-ejecución (`currentStepIndex === 0`) como cambio a mitad de
   * ejecución (`afterStep: 1 | 2`) con múltiples estrategias (`MOVE_TO_FRONT`, `REORDER`,
   * `NEW_PRIORITY`, `REPLACE_PENDING_TASK`, `REVERSE`).
   * @param {Object} [options]
   */
  _executeAlarmUpdate(options = {}) {
    this.alarmFired = true;

    const missionPc = this.activeMission?.config?.priorityChangeConfig || null;
    const strategy = options.strategy
      || (missionPc && missionPc.strategy)
      || (this._hasExplicitMidExecutionTiming ? this.config.priorityChangeStrategy : PRIORITY_CHANGE_STRATEGIES.REVERSE);

    this.priorityChangeStrategy = strategy;
    this.priorityChangeId = options.id
      || (missionPc && missionPc.id)
      || `pc_p${this.currentPhase}_r${this.roundsWon + 1}_s${this.currentStepIndex}`;
    this.priorityChangeOnsetTimestamp = this.now();
    this.reorganizationPending = true;

    // Guardar instantánea exacta del plan previo antes del cambio para detectar perseveración (UPDATING_ERROR)
    this.preAlarmOrders = this.targetOrders.map((o) => ({ ...o }));

    const completedPrefix = this.targetOrders.slice(0, this.currentStepIndex).map((o) => ({ ...o }));
    const pendingSlice = this.targetOrders.slice(this.currentStepIndex).map((o) => ({ ...o }));

    let newPending = pendingSlice;

    if (strategy === PRIORITY_CHANGE_STRATEGIES.REPLACE_PENDING_TASK || strategy === PRIORITY_CHANGE_STRATEGIES.NEW_PRIORITY) {
      if (options.replacementOrder && typeof options.replacementOrder === 'object') {
        const normalizedReplacement = this._normalizeOrder(options.replacementOrder, this.currentStepIndex);
        if (strategy === PRIORITY_CHANGE_STRATEGIES.REPLACE_PENDING_TASK && newPending.length > 0) {
          newPending[0] = normalizedReplacement;
        } else {
          newPending = [normalizedReplacement, ...newPending];
        }
      } else if (newPending.length >= 2) {
        // Promover la última tarea urgente al frente del tramo pendiente
        const urgentItem = newPending.pop();
        newPending.unshift(urgentItem);
      }
    } else if (strategy === PRIORITY_CHANGE_STRATEGIES.MOVE_TO_FRONT) {
      if (newPending.length >= 2) {
        const targetSpecies = options.targetSpecies || missionPc?.targetSpecies || null;
        let idxToPromote = newPending.length - 1;
        if (targetSpecies) {
          const foundIdx = newPending.findIndex((o, idx) => idx > 0 && o.species === targetSpecies);
          if (foundIdx > 0) idxToPromote = foundIdx;
        }
        const [promoted] = newPending.splice(idxToPromote, 1);
        newPending.unshift(promoted);
      }
    } else {
      // REVERSE / REORDER
      if (newPending.length >= 2) {
        newPending.reverse();
      }
    }

    const combinedOrders = [...completedPrefix, ...newPending].map((ord, idx) => ({
      ...ord,
      step: idx + 1
    }));

    this.targetOrders = combinedOrders;
    this._syncEnclosureStates();

    const message = options.message
      || (missionPc && missionPc.message)
      || '🚨 ¡MEGAFONÍA! Cambió la prioridad de atención en el parque marino.';

    this._transitionState(STATES.ALARM_UPDATE, {
      priorityChangeId: this.priorityChangeId,
      strategy: this.priorityChangeStrategy,
      afterStep: this.currentStepIndex,
      oldOrders: this.preAlarmOrders,
      newOrders: this.targetOrders,
      message
    });

    if (typeof this.callbacks.onAlarm === 'function') {
      this.callbacks.onAlarm({
        priorityChangeId: this.priorityChangeId,
        strategy: this.priorityChangeStrategy,
        afterStep: this.currentStepIndex,
        oldOrders: this.preAlarmOrders,
        newOrders: this.targetOrders,
        message
      });
    }

    if (typeof this.callbacks.onOrdersChange === 'function') {
      this.callbacks.onOrdersChange({
        orders: this.targetOrders,
        isAlarm: true,
        priorityChangeId: this.priorityChangeId,
        strategy: this.priorityChangeStrategy,
        activeStepIndex: this.currentStepIndex,
        instructionVisibility: this.config.instructionVisibility,
        mission: this.getMissionState()
      });
    }

    this._scheduleAlarmTransitionTimer(1600);
  }

  _scheduleAlarmTransitionTimer(durationMs = 1600) {
    if (this.alarmTimer) {
      this.scheduler.clearTimeout(this.alarmTimer);
      this.alarmTimer = null;
    }
    this.alarmTimer = this.scheduler.setTimeout(() => {
      this.alarmTimer = null;
      this._enterExecutingOrders();
    }, durationMs);
  }

  /**
   * Activa el estado de ejecución donde el niño interactúa con herramientas y especies.
   */
  _enterExecutingOrders() {
    if (this.isDestroyed || !this.isRunning || this.isPaused) return;

    this.stepOnsetTimestamp = this.now();
    this.remainingStepMs = this.phaseConfig.stepDurationMs;
    this.helpUsedInCurrentStep = false;
    this._syncEnclosureStates();
    this._emitMissionChange();

    this._transitionState(STATES.EXECUTING_ORDERS, {
      activeStepIndex: this.currentStepIndex,
      targetOrder: this.targetOrders[this.currentStepIndex],
      instructionVisibility: this.config.instructionVisibility,
      mission: this.getMissionState(),
      enclosures: this.getAllEnclosureStates()
    });

    if (typeof this.callbacks.onOrdersChange === 'function') {
      this.callbacks.onOrdersChange({
        orders: this.targetOrders,
        isAlarm: this.alarmFired,
        activeStepIndex: this.currentStepIndex,
        instructionVisibility: this.config.instructionVisibility,
        mission: this.getMissionState()
      });
    }

    this._startStepTimer(this.remainingStepMs);
  }

  /**
   * Inicia el temporizador de tiempo límite para la acción actual.
   * @param {number} [durationMs]
   */
  _startStepTimer(durationMs = this.phaseConfig.stepDurationMs) {
    if (this.stepTimer) {
      this.scheduler.clearTimeout(this.stepTimer);
      this.stepTimer = null;
    }

    const timeoutMs = Math.max(50, Number(durationMs) || this.phaseConfig.stepDurationMs);
    this.stepTimer = this.scheduler.setTimeout(() => {
      this.stepTimer = null;
      this._resolveStep(OUTCOMES.OMISSION, this.now(), this.phaseConfig.stepDurationMs, {
        rejectionReason: 'STEP_TIMEOUT',
        errorSubtype: ERROR_SUBTYPES.STEP_TIMEOUT
      });
    }, timeoutMs);
  }

  /**
   * Solicita una pista o ayuda formativa sobre el micropaso actual.
   * Permitido únicamente en modo 'training' con `helpEnabled = true`.
   * En modo 'evaluation' rechaza ayudas no autorizadas.
   * @returns {{ allowed: boolean, mode: string, hint: string|null, targetTool?: string, targetSpecies?: string, reason?: string }}
   */
  requestHelp() {
    if (this.trainingEvaluationMode === TRAINING_EVALUATION_MODES.EVALUATION || !this.config.helpEnabled) {
      return {
        allowed: false,
        mode: this.trainingEvaluationMode,
        hint: null,
        reason: 'HELP_DISABLED_IN_EVALUATION'
      };
    }

    const currentTarget = this.targetOrders[this.currentStepIndex] || null;
    if (!currentTarget) {
      return {
        allowed: false,
        mode: this.trainingEvaluationMode,
        hint: null,
        reason: 'NO_ACTIVE_STEP'
      };
    }

    this.helpUsedInCurrentStep = true;
    this.helpCount++;

    return {
      allowed: true,
      mode: this.trainingEvaluationMode,
      hint: currentTarget.hint || currentTarget.instruction || currentTarget.text,
      targetTool: currentTarget.tool,
      targetSpecies: currentTarget.species
    };
  }

  /**
   * Registra una interacción irrelevante (tocar suelo, decoración, mover al acuarista
   * o tocar un hábitat sin herramienta seleccionada).
   * Nunca penaliza puntuación ni bienestar, ni genera un ensayo cognitivo.
   *
   * @param {string} [subtype=ERROR_SUBTYPES.GROUND_OR_DECORATION]
   * @param {Object} [details={}]
   * @returns {Object}
   */
  recordIrrelevantInteraction(subtype = ERROR_SUBTYPES.GROUND_OR_DECORATION, details = {}) {
    this.irrelevantCount++;
    const currentTarget = this.targetOrders[this.currentStepIndex] || null;
    const record = {
      outcome: OUTCOMES.IRRELEVANT,
      actionClassification: ACTION_CLASSIFICATIONS.IRRELEVANT,
      errorSubtype: subtype || ERROR_SUBTYPES.GROUND_OR_DECORATION,
      isCognitiveTrial: false,
      isSuccess: false,
      points: 0,
      pointsBefore: this.score,
      penaltyPoints: 0,
      pointsAfter: this.score,
      score: this.score,
      welfare: this.welfare,
      speciesId: details.speciesId || null,
      usedTool: this.selectedTool || null,
      targetTool: currentTarget ? currentTarget.tool : null,
      targetSpecies: currentTarget ? currentTarget.species : null,
      formativeGuidance: details.formativeGuidance || 'Selecciona primero una herramienta en la barra inferior y luego toca el hábitat indicado.',
      timestamp: this.now(),
      ...details
    };

    this.lastClassificationResult = record;
    this.irrelevantInteractionsHistory.push(record);

    if (typeof this.callbacks.onIrrelevantInteraction === 'function') {
      this.callbacks.onIrrelevantInteraction(record);
    }

    return record;
  }

  /**
   * Selecciona una herramienta de cuidado del acuario.
   * Seleccionar una herramienta, por sí solo, nunca cuenta como error ni ensayo cognitivo.
   * @param {string} toolId
   * @returns {boolean}
   */
  selectTool(toolId) {
    if (this.isDestroyed || !this.isRunning || this.isPaused) return false;
    if (
      this.state !== STATES.EXECUTING_ORDERS &&
      this.state !== STATES.PREVIEW_ORDERS &&
      this.interactionMode !== INTERACTION_MODES.FREE_CARE
    ) {
      return false;
    }

    if (!toolId || !AQUARIUM_TOOLS[toolId]) {
      this._recordError('INVALID_TOOL_SELECTION', `Herramienta desconocida: "${String(toolId)}"`, { toolId });
      return false;
    }

    this.selectedTool = toolId;
    if (typeof this.callbacks.onSelectedToolChange === 'function') {
      this.callbacks.onSelectedToolChange(this.selectedTool);
    }
    return true;
  }

  /**
   * Aplica la herramienta seleccionada a una especie del acuario.
   * Evalúa la respuesta cognitiva del jugador contra la fuente única de verdad.
   * @param {string} speciesId
   * @returns {Object|null}
   */
  applyToolToSpecies(speciesId) {
    if (this.isDestroyed || !this.isRunning || this.isPaused) return null;
    if (this.state !== STATES.EXECUTING_ORDERS) return null;

    if (!speciesId || !AQUARIUM_SPECIES[speciesId]) {
      this._recordError('INVALID_SPECIES_TARGET', `Especie desconocida: "${String(speciesId)}"`, { speciesId });
      return null;
    }

    const currentTarget = this.targetOrders[this.currentStepIndex];
    if (!currentTarget) return null;

    // Si el usuario toca un hábitat sin herramienta seleccionada:
    // Clasificar como IRRELEVANT (NO_TOOL_SELECTED), orientar, no penalizar y no generar ensayo cognitivo.
    if (!this.selectedTool) {
      const expectedToolObj = AQUARIUM_TOOLS[currentTarget.tool];
      const guidance = this.trainingEvaluationMode === TRAINING_EVALUATION_MODES.EVALUATION
        ? 'Selecciona primero una herramienta de la barra inferior antes de tocar un recinto.'
        : `Primero elige una herramienta en la barra inferior (por ejemplo, ${expectedToolObj ? expectedToolObj.name : 'la herramienta indicada'}) y luego toca el recinto.`;

      if (typeof this.callbacks.onSelectedToolChange === 'function') {
        this.callbacks.onSelectedToolChange(null, {
          promptSelect: true,
          expectedTool: currentTarget.tool,
          expectedSpecies: currentTarget.species,
          guidance
        });
      }

      this.recordIrrelevantInteraction(ERROR_SUBTYPES.NO_TOOL_SELECTED, {
        speciesId,
        formativeGuidance: guidance
      });
      return null;
    }

    const actionTime = this.now();
    const rawTR = this.stepOnsetTimestamp != null ? Math.round(actionTime - this.stepOnsetTimestamp) : null;

    const usedTool = this.selectedTool;
    const isSpeciesDistractor = AQUARIUM_SPECIES[speciesId].isDistractor;

    // Verificación específica de prerrequisitos en modo Misión Jerárquica
    if (this.activeMission) {
      const prereqs = Array.isArray(currentTarget.prerequisites) ? currentTarget.prerequisites : [];
      const prereqsMet = prereqs.every((pId) => this.activeMission.completedMicroStepIds.has(pId));
      if (!prereqsMet) {
        return this._resolveStep(OUTCOMES.INCORRECT, actionTime, rawTR, {
          usedTool,
          speciesId,
          rejectionReason: 'PREREQUISITE_NOT_MET',
          errorSubtype: ERROR_SUBTYPES.PREREQUISITE_LOCKED,
          formativeGuidance: `Completa primero el paso previo antes de ${currentTarget.title || 'continuar'}.`
        });
      }

      // Detectar si el jugador intenta adelantar un micropaso posterior cuyos prerrequisitos aún están bloqueados
      if (speciesId === currentTarget.species && usedTool !== currentTarget.tool) {
        const futureStep = this.targetOrders.slice(this.currentStepIndex + 1).find(
          (ord) => ord.species === speciesId && ord.tool === usedTool
        );
        if (futureStep) {
          const reqToolObj = AQUARIUM_TOOLS[currentTarget.tool];
          return this._resolveStep(OUTCOMES.INCORRECT, actionTime, rawTR, {
            usedTool,
            speciesId,
            rejectionReason: 'PREREQUISITE_LOCKED',
            errorSubtype: ERROR_SUBTYPES.PREREQUISITE_LOCKED,
            blockedMicroStepId: futureStep.microStepId,
            requiredMicroStepId: currentTarget.microStepId,
            formativeGuidance: `¡Buena iniciativa! Pero antes de "${futureStep.title}", primero debemos "${currentTarget.title}" con ${reqToolObj ? reqToolObj.name : currentTarget.tool}.`
          });
        }
      }
    }

    // 1. Detección de UPDATING_ERROR (UPDATING_PERSEVERATION):
    // En rondas/misiones con cambio de prioridad activo, si el jugador ejecuta el paso que correspondía
    // al plan previo no actualizado en el índice actual, se clasifica con prioridad como UPDATING_ERROR.
    if (this.alarmFired && this.preAlarmOrders[this.currentStepIndex]) {
      const oldPlanTarget = this.preAlarmOrders[this.currentStepIndex];
      const matchesOldPlan = (usedTool === oldPlanTarget.tool && speciesId === oldPlanTarget.species);
      const differsFromCurrent = (usedTool !== currentTarget.tool || speciesId !== currentTarget.species);

      if (matchesOldPlan && differsFromCurrent) {
        return this._resolveStep(OUTCOMES.UPDATING_ERROR, actionTime, rawTR, {
          usedTool,
          speciesId,
          rejectionReason: 'OLD_PLAN_PERSEVERATION',
          errorSubtype: ERROR_SUBTYPES.UPDATING_PERSEVERATION,
          formativeGuidance: `📢 ¡Recuerda el aviso de prioridad! Ahora primero debes ${AQUARIUM_TOOLS[currentTarget.tool]?.actionName || 'atender'} en ${AQUARIUM_SPECIES[currentTarget.species]?.name}.`
        });
      }
    }

    // 2. Detección de REPETITION:
    // Intentó repetir la misma acción o cuidar una especie ya atendida en un paso previo cuando no toca ahora
    const alreadyCared = this.completedSteps.some((step) => step.species === speciesId);
    if (alreadyCared && speciesId !== currentTarget.species) {
      return this._resolveStep(OUTCOMES.REPETITION, actionTime, rawTR, {
        usedTool,
        speciesId,
        rejectionReason: 'SPECIES_ALREADY_CARED',
        errorSubtype: ERROR_SUBTYPES.REPETITION,
        formativeGuidance: `¡${AQUARIUM_SPECIES[speciesId].name} ya fue atendido! Ahora toca ${AQUARIUM_TOOLS[currentTarget.tool]?.actionName || 'atender'} en ${AQUARIUM_SPECIES[currentTarget.species]?.name || currentTarget.species}.`
      });
    }

    // Repetición del mismo micropaso ya completado en el mismo recinto con la misma herramienta ya usada
    const exactSameStepAlreadyDone = this.completedSteps.some(
      (step) => step.species === speciesId && step.tool === usedTool
    );
    if (exactSameStepAlreadyDone && (speciesId !== currentTarget.species || usedTool !== currentTarget.tool)) {
      return this._resolveStep(OUTCOMES.REPETITION, actionTime, rawTR, {
        usedTool,
        speciesId,
        rejectionReason: 'ACTION_ALREADY_COMPLETED',
        errorSubtype: ERROR_SUBTYPES.REPETITION,
        formativeGuidance: `Ya realizaste ${AQUARIUM_TOOLS[usedTool]?.actionName || usedTool} en ${AQUARIUM_SPECIES[speciesId].name}. Ahora toca ${AQUARIUM_TOOLS[currentTarget.tool]?.actionName || 'atender'} en ${AQUARIUM_SPECIES[currentTarget.species]?.name}.`
      });
    }

    // 3. Detección de CORRECT vs INCORRECT (con subtipo granular WRONG_TOOL / WRONG_HABITAT)
    if (usedTool === currentTarget.tool && speciesId === currentTarget.species && !isSpeciesDistractor) {
      return this._resolveStep(OUTCOMES.CORRECT, actionTime, rawTR, {
        usedTool,
        speciesId,
        rejectionReason: null,
        errorSubtype: null,
        formativeGuidance: currentTarget.successFeedback || null
      });
    }

    let rejectionReason = 'INCOMPATIBLE_ACTION';
    let errorSubtype = ERROR_SUBTYPES.WRONG_TOOL_AND_HABITAT;
    let formativeGuidance = currentTarget.failureFeedback || 'Revisa la herramienta y el hábitat indicados.';
    const expectedToolObj = AQUARIUM_TOOLS[currentTarget.tool];
    const expectedSpeciesObj = AQUARIUM_SPECIES[currentTarget.species];

    if (isSpeciesDistractor) {
      rejectionReason = 'DISTRACTOR_SPECIES';
      errorSubtype = ERROR_SUBTYPES.DISTRACTOR_SPECIES;
      formativeGuidance = `${AQUARIUM_SPECIES[speciesId].name} está descansando en calma. Dirígete a ${expectedSpeciesObj?.name || 'el recinto indicado'}.`;
    } else if (speciesId === currentTarget.species && usedTool !== currentTarget.tool) {
      rejectionReason = 'INCOMPATIBLE_TOOL';
      errorSubtype = ERROR_SUBTYPES.WRONG_TOOL;
      formativeGuidance = currentTarget.failureFeedback
        || `En ${expectedSpeciesObj?.name}, la acción solicitada es "${AQUARIUM_NEED_TYPES[currentTarget.tool]?.badgeText || currentTarget.tool}". Usa ${expectedToolObj?.name || currentTarget.tool}.`;
    } else if (speciesId !== currentTarget.species && usedTool === currentTarget.tool) {
      rejectionReason = 'WRONG_SPECIES';
      errorSubtype = ERROR_SUBTYPES.WRONG_HABITAT;
      formativeGuidance = `Tienes la herramienta correcta (${expectedToolObj?.name}), pero ahora la necesita ${expectedSpeciesObj?.name}.`;
    } else {
      rejectionReason = 'WRONG_TOOL_AND_SPECIES';
      errorSubtype = ERROR_SUBTYPES.WRONG_TOOL_AND_HABITAT;
      formativeGuidance = `Ahora debemos ${expectedToolObj?.actionName?.toLowerCase() || 'atender'} en ${expectedSpeciesObj?.name} usando ${expectedToolObj?.name}.`;
    }

    return this._resolveStep(OUTCOMES.INCORRECT, actionTime, rawTR, {
      usedTool,
      speciesId,
      rejectionReason,
      errorSubtype,
      formativeGuidance
    });
  }

  /**
   * Resuelve el paso actual, calcula puntuación cognitiva (con descuento configurable nunca < 0),
   * mantiene separado el bienestar ecológico (`welfare` no desciende por error cognitivo),
   * y emite retroalimentación y telemetría enriquecida.
   *
   * @param {string} outcome
   * @param {number} actionTimestamp
   * @param {number|null} reactionTimeMs
   * @param {Object} [meta]
   */
  _resolveStep(outcome, actionTimestamp, reactionTimeMs = null, meta = {}) {
    this._cancelAllTimers();
    this.totalAttempts++;

    const currentTarget = this.targetOrders[this.currentStepIndex] || {};
    const usedTool = meta.usedTool || this.selectedTool || null;
    const speciesId = meta.speciesId || null;
    const nowTs = actionTimestamp != null ? actionTimestamp : this.now();

    const pointsBefore = this.score;
    let penaltyPoints = 0;
    let pointsAfter = pointsBefore;
    let points = 0;
    let isSuccess = false;
    let errorSubtype = meta.errorSubtype || null;
    let reorganizationLatencyMs = null;

    const penaltiesCfg = this.config?.penalties || DEFAULT_AQUARIUM_PENALTIES;

    if (outcome === OUTCOMES.CORRECT) {
      isSuccess = true;
      points = 15;
      penaltyPoints = 0;
      pointsAfter = pointsBefore + points;
      this.score = pointsAfter;
      this.correctCount++;
      this.welfare = Math.min(100, this.welfare + 5);

      if (this.alarmFired && this.reorganizationPending) {
        const onsetRef = this.priorityChangeOnsetTimestamp != null
          ? this.priorityChangeOnsetTimestamp
          : (this.stepOnsetTimestamp != null ? this.stepOnsetTimestamp : nowTs);
        reorganizationLatencyMs = Math.max(0, Math.round(nowTs - onsetRef));
        this.lastReorganizationLatencyMs = reorganizationLatencyMs;
        this.reorganizationPending = false;
      }

      const targetSpeciesId = speciesId || currentTarget.species;
      const targetToolId = usedTool || currentTarget.tool;

      this.completedSteps.push({
        step: this.currentStepIndex + 1,
        objectiveId: currentTarget.objectiveId || null,
        taskId: currentTarget.taskId || null,
        microStepId: currentTarget.microStepId || null,
        tool: targetToolId,
        species: targetSpeciesId,
        outcome
      });

      if (this.activeMission && currentTarget.microStepId) {
        this.activeMission.completedMicroStepIds.add(currentTarget.microStepId);
        if (this.activeMission.completedMicroStepIds.size >= this.activeMission.config.flatMicroSteps.length) {
          this.activeMission.isCompleted = true;
          this.activeMission.completedAt = nowTs;
        }
      }

      if (targetSpeciesId && targetToolId) {
        if (this.habitatPendingSince && this.habitatPendingSince[targetSpeciesId] !== undefined) {
          this.habitatPendingSince[targetSpeciesId] = null;
        }
        if (this.habitatWelfare && this.habitatWelfare[targetSpeciesId] !== undefined) {
          this.habitatWelfare[targetSpeciesId] = Math.min(100, this.habitatWelfare[targetSpeciesId] + 18);
          this._recomputeOverallWelfare();
        }
        this._resetHabitatTimerForTool(targetSpeciesId, targetToolId);
        this._applyEnclosureVisualUpdate(
          targetSpeciesId,
          targetToolId,
          currentTarget.expectedStateChange || {}
        );
      }
    } else if (outcome === OUTCOMES.INCORRECT) {
      isSuccess = false;
      this.incorrectCount++;
      this.roundErrorCount++;
      errorSubtype = errorSubtype || ERROR_SUBTYPES.WRONG_TOOL;
      penaltyPoints = Math.max(0, Number(penaltiesCfg.incorrect ?? DEFAULT_AQUARIUM_PENALTIES.incorrect));
      pointsAfter = Math.max(0, pointsBefore - penaltyPoints);
      points = pointsAfter - pointsBefore;
      this.score = pointsAfter;
    } else if (outcome === OUTCOMES.OMISSION) {
      isSuccess = false;
      this.omissionCount++;
      this.roundErrorCount++;
      errorSubtype = errorSubtype || ERROR_SUBTYPES.STEP_TIMEOUT;
      penaltyPoints = Math.max(0, Number(penaltiesCfg.omission ?? DEFAULT_AQUARIUM_PENALTIES.omission));
      pointsAfter = Math.max(0, pointsBefore - penaltyPoints);
      points = pointsAfter - pointsBefore;
      this.score = pointsAfter;
    } else if (outcome === OUTCOMES.REPETITION) {
      isSuccess = false;
      this.repetitionCount++;
      this.roundErrorCount++;
      errorSubtype = errorSubtype || ERROR_SUBTYPES.REPETITION;
      penaltyPoints = Math.max(0, Number(penaltiesCfg.repetition ?? DEFAULT_AQUARIUM_PENALTIES.repetition));
      pointsAfter = Math.max(0, pointsBefore - penaltyPoints);
      points = pointsAfter - pointsBefore;
      this.score = pointsAfter;
    } else if (outcome === OUTCOMES.UPDATING_ERROR) {
      isSuccess = false;
      this.updatingErrorCount++;
      this.roundErrorCount++;
      errorSubtype = errorSubtype || ERROR_SUBTYPES.UPDATING_PERSEVERATION;
      penaltyPoints = Math.max(0, Number(penaltiesCfg.updatingError ?? DEFAULT_AQUARIUM_PENALTIES.updatingError));
      pointsAfter = Math.max(0, pointsBefore - penaltyPoints);
      points = pointsAfter - pointsBefore;
      this.score = pointsAfter;
    }

    // Opción explícita de ajuste ecológico solo si se invoca deliberadamente con meta.ecologicalWelfareDelta
    if (Number.isFinite(meta.ecologicalWelfareDelta) && meta.ecologicalWelfareDelta !== 0) {
      this.adjustEcologicalWelfare(meta.ecologicalWelfareDelta, 'EXPLICIT_ECOLOGICAL_EVENT');
    }

    if (typeof this.callbacks.onScoreChange === 'function') {
      this.callbacks.onScoreChange(this.score, {
        pointsBefore,
        penaltyPoints,
        pointsAfter,
        outcome
      });
    }
    if (typeof this.callbacks.onWelfareChange === 'function') {
      this.callbacks.onWelfareChange(this.welfare);
    }

    // En modo evaluation, el feedback tras error es neutro y no revela la respuesta exacta
    let feedbackGuidance = meta.formativeGuidance || (isSuccess ? currentTarget.successFeedback || null : null);
    if (!isSuccess && this.trainingEvaluationMode === TRAINING_EVALUATION_MODES.EVALUATION) {
      feedbackGuidance = 'Intento registrado. Observa las instrucciones y vuelve a intentarlo.';
    }

    const trialResult = {
      trialIndex: this.totalAttempts,
      phase: this.currentPhase,
      level: this.currentPhase,
      pedagogicalLevel: this.pedagogicalLevel,
      legacyPhase: this.currentPhase,
      stepIndex: this.currentStepIndex,
      missionId: this.activeMission ? this.activeMission.id : null,
      objectiveId: currentTarget.objectiveId || null,
      taskId: currentTarget.taskId || null,
      microStepId: currentTarget.microStepId || null,
      microstepId: currentTarget.microstepId || currentTarget.microStepId || null,
      targetTool: currentTarget.tool || null,
      targetSpecies: currentTarget.species || null,
      targetNeedId: currentTarget.needId || (AQUARIUM_NEED_TYPES[currentTarget.tool]?.needId || null),
      usedTool,
      speciesId,
      speciesName: speciesId && AQUARIUM_SPECIES[speciesId] ? AQUARIUM_SPECIES[speciesId].name : null,
      outcome,
      actionClassification: outcome,
      errorSubtype,
      isCognitiveTrial: true,
      isSuccess,
      points,
      pointsBefore,
      penaltyPoints,
      pointsAfter,
      score: this.score,
      welfare: this.welfare,
      helpUsed: Boolean(this.helpUsedInCurrentStep),
      trainingEvaluationMode: this.trainingEvaluationMode,
      priorityChangeId: this.priorityChangeId,
      reorganizationLatencyMs,
      onsetTimestamp: this.stepOnsetTimestamp,
      actionTimestamp: nowTs,
      reactionTimeMs,
      alarmFired: this.alarmFired,
      roundsWon: this.roundsWon,
      roundsGoal: this.roundsGoal,
      rejectionReason: meta.rejectionReason || null,
      blockedMicroStepId: meta.blockedMicroStepId || null,
      requiredMicroStepId: meta.requiredMicroStepId || null,
      formativeGuidance: feedbackGuidance
    };

    this.lastTrialOutcome = trialResult;
    this.lastClassificationResult = trialResult;
    this.trialHistory.push(trialResult);
    if (this.trainingEvaluationMode === TRAINING_EVALUATION_MODES.EVALUATION) {
      this.evaluationTrialHistory.push(trialResult);
    } else {
      this.trainingTrialHistory.push(trialResult);
    }

    this._syncEnclosureStates();
    this._emitMissionChange();

    this._transitionState(STATES.FEEDBACK, trialResult);

    if (typeof this.callbacks.onStepFeedback === 'function') {
      this.callbacks.onStepFeedback(trialResult);
    }
    if (typeof this.callbacks.onTrialFeedback === 'function') {
      this.callbacks.onTrialFeedback(trialResult);
    }

    // Deseleccionar herramienta tras resolver la acción
    this.selectedTool = null;
    if (typeof this.callbacks.onSelectedToolChange === 'function') {
      this.callbacks.onSelectedToolChange(null);
    }

    this._scheduleFeedbackTimer(isSuccess, 1100);
    return trialResult;
  }

  _scheduleFeedbackTimer(isSuccess, durationMs = 1100) {
    if (this.feedbackTimer) {
      this.scheduler.clearTimeout(this.feedbackTimer);
      this.feedbackTimer = null;
    }
    this.feedbackTimer = this.scheduler.setTimeout(() => {
      this.feedbackTimer = null;
      this._handlePostFeedback(isSuccess);
    }, durationMs);
  }

  /**
   * Decide la continuación del flujo post-feedback: siguiente paso, evento de Updating
   * a mitad de ejecución (`afterStep`), o siguiente ronda/misión.
   * @param {boolean} isSuccess
   */
  _handlePostFeedback(isSuccess) {
    if (this.isDestroyed || !this.isRunning || this.isPaused) return;

    if (isSuccess) {
      this.currentStepIndex++;
      if (this.currentStepIndex >= this.targetOrders.length) {
        // Ronda o misión completada con éxito
        this.roundsWon++;
        if (this.roundErrorCount === 0) {
          const pointsBefore = this.score;
          this.score += 20;
          if (typeof this.callbacks.onScoreChange === 'function') {
            this.callbacks.onScoreChange(this.score, {
              pointsBefore,
              penaltyPoints: 0,
              pointsAfter: this.score,
              outcome: 'CLEAN_ROUND_BONUS'
            });
          }
        }

        if (this.activeMission) {
          this.activeMission.isCompleted = true;
          this.activeMission.completedAt = this.now();
          const missionRecord = {
            missionId: this.activeMission.id,
            title: this.activeMission.config.title,
            level: this.activeMission.config.level,
            pedagogicalLevel: this.pedagogicalLevel,
            phase: this.currentPhase,
            score: this.score,
            welfare: this.welfare,
            totalMicroSteps: this.activeMission.config.flatMicroSteps.length,
            completedMicroSteps: Array.from(this.activeMission.completedMicroStepIds),
            errorsCount: this.roundErrorCount,
            completedAt: this.activeMission.completedAt
          };
          this.completedMissions.push(missionRecord);
          this._emitMissionChange();
          if (typeof this.callbacks.onMissionComplete === 'function') {
            this.callbacks.onMissionComplete(missionRecord);
          }
        }

        if (this.roundsWon >= this.roundsGoal) {
          this._handlePhaseComplete();
        } else {
          this.startRound();
        }
      } else if (this._shouldTriggerMidExecutionAlarm()) {
        // Cambio de prioridad durante la ejecución tras completar el paso configurado (ej. afterStep: 1 o 2)
        this._executeAlarmUpdate({ afterStep: this.currentStepIndex });
      } else {
        this._enterExecutingOrders();
      }
    } else {
      // En caso de error formativo (omisión, error, repetición, updating_error), el niño reintenta el mismo micropaso
      this._enterExecutingOrders();
    }
  }

  /**
   * Gestiona la compleción de una fase o la victoria completa de la Estación 4.
   */
  _handlePhaseComplete() {
    this._cancelAllTimers();
    this.interactionMode = INTERACTION_MODES.FREE_CARE;
    this._syncEnclosureStates();

    const totalErrors = this.incorrectCount + this.omissionCount + this.repetitionCount + this.updatingErrorCount;
    const starsWon = totalErrors === 0 ? 3 : (totalErrors <= 3 ? 2 : 1);

    if (this.currentPhase >= 4 && !this.activeMission) {
      const victoryData = {
        totalScore: this.score,
        starsWon,
        welfare: this.welfare,
        correctCount: this.correctCount,
        incorrectCount: this.incorrectCount,
        omissionCount: this.omissionCount,
        repetitionCount: this.repetitionCount,
        updatingErrorCount: this.updatingErrorCount,
        totalAttempts: this.totalAttempts
      };

      this._transitionState(STATES.VICTORY, victoryData);

      if (typeof this.callbacks.onVictory === 'function') {
        this.callbacks.onVictory(victoryData);
      }
    } else {
      const completeData = {
        phase: this.currentPhase,
        level: this.currentPhase,
        pedagogicalLevel: this.pedagogicalLevel,
        score: this.score,
        starsWon,
        welfare: this.welfare,
        updatingErrors: this.updatingErrorCount,
        missionId: this.activeMission ? this.activeMission.id : null,
        missionTitle: this.activeMission ? this.activeMission.config.title : null,
        missionCompleted: this.activeMission ? Boolean(this.activeMission.isCompleted) : false
      };

      this._transitionState(STATES.PHASE_COMPLETE, completeData);

      if (typeof this.callbacks.onPhaseComplete === 'function') {
        this.callbacks.onPhaseComplete(completeData);
      }
      if (typeof this.callbacks.onLevelComplete === 'function') {
        this.callbacks.onLevelComplete(completeData);
      }
    }
  }

  /**
   * Notifica cambio de estado al observador o coordinador.
   * @param {string} newState
   * @param {Object} meta
   */
  _transitionState(newState, meta = {}) {
    this.state = newState;
    if (this._isCognitiveStateActive()) {
      this.interactionMode = INTERACTION_MODES.COGNITIVE_TASK;
    } else if (newState === STATES.IDLE) {
      this.interactionMode = INTERACTION_MODES.FREE_CARE;
    }
    this._syncEnclosureStates();
    if (typeof this.callbacks.onStateChange === 'function') {
      this.callbacks.onStateChange(newState, {
        phase: this.currentPhase,
        level: this.currentPhase,
        pedagogicalLevel: this.pedagogicalLevel,
        interactionMode: this.interactionMode,
        trainingEvaluationMode: this.trainingEvaluationMode,
        roundsWon: this.roundsWon,
        roundsGoal: this.roundsGoal,
        score: this.score,
        welfare: this.welfare,
        ...meta
      });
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
    if (this.previewTimer) {
      this.scheduler.clearTimeout(this.previewTimer);
      this.previewTimer = null;
    }
    if (this.alarmTimer) {
      this.scheduler.clearTimeout(this.alarmTimer);
      this.alarmTimer = null;
    }
    if (this.stepTimer) {
      this.scheduler.clearTimeout(this.stepTimer);
      this.stepTimer = null;
    }
    if (this.feedbackTimer) {
      this.scheduler.clearTimeout(this.feedbackTimer);
      this.feedbackTimer = null;
    }
  }

  pause(options = {}) {
    if (!this.isRunning || this.isPaused || this.isDestroyed) return;
    if (this.state === STATES.EXECUTING_ORDERS && this.stepOnsetTimestamp != null) {
      const elapsed = Math.max(0, this.now() - this.stepOnsetTimestamp);
      const baseDuration = this.remainingStepMs || this.phaseConfig.stepDurationMs;
      this.remainingStepMs = Math.max(100, baseDuration - elapsed);
    }
    super.pause(options);
    this._cancelAllTimers();
  }

  resume(options = {}) {
    if (!this.isRunning || !this.isPaused || this.isDestroyed) return;
    super.resume(options);

    if (this.state === STATES.EXECUTING_ORDERS) {
      this.stepOnsetTimestamp = this.now();
      this._startStepTimer(this.remainingStepMs || this.phaseConfig.stepDurationMs);
    } else if (this.state === STATES.PREPARING) {
      this.prepareTimer = this.scheduler.setTimeout(() => {
        this.prepareTimer = null;
        this._enterPreviewOrders();
      }, 300);
    } else if (this.state === STATES.PREVIEW_ORDERS) {
      this._enterPreviewOrders();
    } else if (this.state === STATES.ALARM_UPDATE) {
      this._scheduleAlarmTransitionTimer(800);
    } else if (this.state === STATES.FEEDBACK) {
      this._scheduleFeedbackTimer(this.lastTrialOutcome ? this.lastTrialOutcome.isSuccess : false, 600);
    }
  }

  stop() {
    super.stop();
    this._cancelAllTimers();
    this.selectedTool = null;
    this.state = STATES.IDLE;
    this.interactionMode = INTERACTION_MODES.FREE_CARE;
    this._syncEnclosureStates();
  }

  destroy() {
    this.stop();
    super.destroy();
    this.callbacks = {};
  }
}

// Exposición dual global para entornos de navegador y Node
if (typeof globalThis !== 'undefined') {
  globalThis.AquariumGameModel = AquariumGameModel;
  globalThis.AQUARIUM_PHASES = AQUARIUM_PHASES;
  globalThis.AQUARIUM_LEVELS = AQUARIUM_LEVELS;
  globalThis.AQUARIUM_PEDAGOGICAL_LEVELS = AQUARIUM_PEDAGOGICAL_LEVELS;
  globalThis.AQUARIUM_TOOLS = AQUARIUM_TOOLS;
  globalThis.AQUARIUM_TOOL_KEYS = AQUARIUM_TOOL_KEYS;
  globalThis.AQUARIUM_NEED_TYPES = AQUARIUM_NEED_TYPES;
  globalThis.AQUARIUM_SPECIES = AQUARIUM_SPECIES;
  globalThis.AQUARIUM_SPECIES_KEYS = AQUARIUM_SPECIES_KEYS;
  globalThis.AQUARIUM_MISSIONS_CATALOG = AQUARIUM_MISSIONS_CATALOG;
  globalThis.AQUARIUM_HABITAT_LEVELS_BLUEPRINT = AQUARIUM_HABITAT_LEVELS_BLUEPRINT;
  globalThis.validateMissionConfig = validateMissionConfig;
  globalThis.STATES = STATES;
  globalThis.OUTCOMES = OUTCOMES;
}
if (typeof window !== 'undefined') {
  window.AquariumGameModel = AquariumGameModel;
  window.AQUARIUM_PHASES = AQUARIUM_PHASES;
  window.AQUARIUM_LEVELS = AQUARIUM_LEVELS;
  window.AQUARIUM_PEDAGOGICAL_LEVELS = AQUARIUM_PEDAGOGICAL_LEVELS;
  window.AQUARIUM_TOOLS = AQUARIUM_TOOLS;
  window.AQUARIUM_TOOL_KEYS = AQUARIUM_TOOL_KEYS;
  window.AQUARIUM_NEED_TYPES = AQUARIUM_NEED_TYPES;
  window.AQUARIUM_SPECIES = AQUARIUM_SPECIES;
  window.AQUARIUM_SPECIES_KEYS = AQUARIUM_SPECIES_KEYS;
  window.AQUARIUM_MISSIONS_CATALOG = AQUARIUM_MISSIONS_CATALOG;
  window.AQUARIUM_HABITAT_LEVELS_BLUEPRINT = AQUARIUM_HABITAT_LEVELS_BLUEPRINT;
  window.validateMissionConfig = validateMissionConfig;
  window.STATES = STATES;
  window.OUTCOMES = OUTCOMES;
}

/**
 * Neuroaventura: AquariumGameModel (Estación 4 - Acuario Marino)
 * Modelo neurocognitivo puro desacoplado del DOM para entrenamiento de
 * Memoria de Trabajo y Flexibilidad Cognitiva / Actualización (Updating).
 *
 * Mecánica clínica:
 * El cuidador del acuario atiende a diversas especies marinas aplicando órdenes
 * de herramientas específicas en secuencia.
 * Cuatro fases progresivas:
 * 1. 2 pasos directos (Retención y span básico de memoria de trabajo)
 * 2. 3 pasos directos (Expansión de span de memoria de trabajo)
 * 3. Alarma que reordena pasos (Actualización de memoria de trabajo / Updating)
 * 4. Múltiples especies y distractores concurrentes (Control de interferencia y carga cognitiva)
 *
 * Clasificación de respuestas:
 * - CORRECT (acción correcta en herramienta y especie para el paso activo)
 * - INCORRECT (herramienta o especie errónea, o interacción con distractor)
 * - OMISSION (tiempo de paso expirado sin respuesta)
 * - REPETITION (aplicación redundante sobre especie ya atendida en esta ronda)
 * - UPDATING_ERROR (ejecución del plan previo a la alarma en vez del actualizado)
 *
 * Arquitectura:
 * Extiende GameModule para seams inyectables (Clock, RNG, Scheduler)
 * garantizando pruebas unitarias 100% deterministas.
 */

import {
  GameModule,
  SystemClock,
  SystemRNG,
  SystemScheduler
} from './game_module.js';

export const AQUARIUM_TOOLS = Object.freeze({
  feed: { id: 'feed', name: 'Pescado Fresco 🐟', action: 'Alimentar', actionName: 'Alimentar', icon: '🐟', emoji: '🐟', description: 'Ración de pescado y krill fresco para las especies' },
  brush: { id: 'brush', name: 'Cepillo de Estanque 🧽', action: 'Limpiar', actionName: 'Limpiar', icon: '🧽', emoji: '🧽', description: 'Limpia algas y purifica el cristal del estanque' },
  medicine: { id: 'medicine', name: 'Kit de Vitaminas 🩺', action: 'Medicar', actionName: 'Medicar', icon: '🩺', emoji: '🩺', description: 'Vitaminas y atención veterinaria marina' },
  scan: { id: 'scan', name: 'Libreta de Biólogo 📋', action: 'Revisar', actionName: 'Revisar', icon: '📋', emoji: '📋', description: 'Chequeo de salud y signos vitales' },
  net: { id: 'net', name: 'Aro de Entrenamiento 🎯', action: 'Entrenar', actionName: 'Entrenar', icon: '🎯', emoji: '🎯', description: 'Aro de destreza y enriquecimiento lúdico' }
});

export const AQUARIUM_TOOL_KEYS = Object.freeze(Object.keys(AQUARIUM_TOOLS));

export const AQUARIUM_SPECIES = Object.freeze({
  turtle: { id: 'turtle', name: 'Laguna de Tortugas', species: 'Tortuga Verde', icon: '🐢', emoji: '🐢', enclosure: 'Estanque Costero', isDistractor: false },
  clownfish: { id: 'clownfish', name: 'Arrecife Payaso', species: 'Peces Payaso', icon: '🐠', emoji: '🐠', enclosure: 'Tanque Coralino', isDistractor: false },
  dolphin: { id: 'dolphin', name: 'Bahía de Delfines', species: 'Delfín Saltarín', icon: '🐬', emoji: '🐬', enclosure: 'Laguna Marina', isDistractor: false },
  octopus: { id: 'octopus', name: 'Gruta del Pulpo', species: 'Pulpo de Arrecife', icon: '🐙', emoji: '🐙', enclosure: 'Cueva Rocosa', isDistractor: false },
  crab: { id: 'crab', name: 'Roca de Cangrejos', species: 'Cangrejo Ermitaño', icon: '🦀', emoji: '🦀', isDistractor: true },
  jellyfish: { id: 'jellyfish', name: 'Torre de Medusas', species: 'Medusas de Cristal', icon: '🪼', emoji: '🪼', isDistractor: true }
});

export const AQUARIUM_SPECIES_KEYS = Object.freeze(Object.keys(AQUARIUM_SPECIES));

export const AQUARIUM_PHASES = Object.freeze([
  {
    phase: 1,
    level: 1,
    name: 'Primeros Cuidados del Acuario',
    badge: '🐠 Fase 1',
    description: 'Secuencia de 2 pasos. Selecciona la herramienta y cuida el hábitat de la especie indicada.',
    stepsCount: 2,
    roundsGoal: 3,
    hasAlarm: false,
    hasDistractors: false,
    activeSpecies: ['turtle', 'clownfish'],
    activeTools: ['feed', 'brush'],
    previewDurationMs: 3000,
    stepDurationMs: 9000
  },
  {
    phase: 2,
    level: 2,
    name: 'Recorrido del Acuarista',
    badge: '🐠 Fase 2',
    description: 'Secuencia de 3 pasos. Memoriza y ejecuta las órdenes de cuidado de los hábitats en orden.',
    stepsCount: 3,
    roundsGoal: 3,
    hasAlarm: false,
    hasDistractors: false,
    activeSpecies: ['turtle', 'clownfish', 'dolphin'],
    activeTools: ['feed', 'brush', 'medicine'],
    previewDurationMs: 3500,
    stepDurationMs: 8500
  },
  {
    phase: 3,
    level: 3,
    name: 'Llegada de Visitantes / Actualización',
    badge: '🐠 Fase 3',
    description: 'Llegan visitantes al acuario. Memoriza 3 cuidados; si suena la alarma de megafonía, actualiza el orden de atención.',
    stepsCount: 3,
    roundsGoal: 3,
    hasAlarm: true,
    hasDistractors: false,
    activeSpecies: ['turtle', 'clownfish', 'dolphin'],
    activeTools: ['feed', 'brush', 'medicine', 'scan'],
    previewDurationMs: 3500,
    stepDurationMs: 8500
  },
  {
    phase: 4,
    level: 4,
    name: 'Parque Marino Completo',
    badge: '🐠 Fase 4',
    description: 'Cuida 4 hábitats del parque marino entre especies distractoras y alarmas de megafonía para recibir a los visitantes.',
    stepsCount: 4,
    roundsGoal: 4,
    hasAlarm: true,
    hasDistractors: true,
    activeSpecies: ['turtle', 'clownfish', 'dolphin', 'octopus', 'crab', 'jellyfish'],
    activeTools: ['feed', 'brush', 'medicine', 'scan', 'net'],
    previewDurationMs: 4000,
    stepDurationMs: 8000
  }
]);

export const AQUARIUM_PHASES_CONFIG = AQUARIUM_PHASES;
export const AQUARIUM_LEVELS = AQUARIUM_PHASES;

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
   * @param {Function} [callbacks.onPhaseComplete]
   * @param {Function} [callbacks.onLevelComplete]
   * @param {Function} [callbacks.onVictory]
   * @param {Function} [callbacks.onScoreChange]
   * @param {Function} [callbacks.onWelfareChange]
   * @param {Object} [options]
   * @param {SystemClock} [options.clock]
   * @param {SystemRNG} [options.rng]
   * @param {SystemScheduler} [options.scheduler]
   */
  constructor(callbacks = {}, options = {}) {
    super(options);
    this.callbacks = callbacks || {};

    this.currentPhase = 1;
    this.phaseConfig = this.getPhaseConfig(1);
    this.levelConfig = this.phaseConfig;
    this.state = STATES.IDLE;

    // Métricas globales acumuladas
    this.score = 0;
    this.welfare = 100; // Bienestar marino (rango clínico saludable 60 - 100%)
    this.roundsWon = 0;
    this.roundsGoal = this.phaseConfig.roundsGoal;
    this.totalAttempts = 0;

    // Conteo de respuestas clínicas
    this.correctCount = 0;
    this.incorrectCount = 0;
    this.omissionCount = 0;
    this.repetitionCount = 0;
    this.updatingErrorCount = 0;

    // Parámetros de la ronda actual
    this.targetOrders = [];       // Órdenes vigentes a ejecutar: [{ step, tool, species, text }]
    this.preAlarmOrders = [];     // Órdenes iniciales previas a la alarma (para detección de UPDATING_ERROR)
    this.alarmFired = false;      // Indica si la alarma modificó el plan en esta ronda
    this.currentStepIndex = 0;    // Índice de orden actual a ejecutar (0, 1, ...)
    this.completedSteps = [];     // Historial de pasos completados en la ronda: [{ step, tool, species, outcome }]
    this.selectedTool = null;     // Herramienta activa seleccionada por el usuario
    this.roundErrorCount = 0;     // Errores en la ronda actual (para bonus de ronda limpia)

    // Timestamps e historial de ensayos
    this.stepOnsetTimestamp = null;
    this.trialHistory = [];
    this.lastTrialOutcome = null;

    // Temporizadores administrados por el scheduler inyectado
    this.prepareTimer = null;
    this.previewTimer = null;
    this.alarmTimer = null;
    this.stepTimer = null;
    this.feedbackTimer = null;

    // Ciclos ambientales independientes de los ensayos clínicos. Nunca alteran
    // score, welfare, historial ni el orden vigente de Updating.
    this.habitatCare = Object.fromEntries(Object.keys(AQUARIUM_SPECIES).map((id, index) => [id, {
      feedingTimer: 24 + index * 4,
      cleaningTimer: 38 + index * 5,
      healthTimer: 55 + index * 6,
      maintenanceTimer: 68 + index * 7
    }]));

    // QA Seam para pruebas 100% deterministas
    this.qa = Object.freeze({
      getState: () => this.state,
      getCurrentPhase: () => this.currentPhase,
      getCurrentLevel: () => this.currentPhase,
      getPhaseConfig: () => ({ ...this.phaseConfig }),
      getLevelConfig: () => ({ ...this.phaseConfig }),
      getScore: () => this.score,
      getWelfare: () => this.welfare,
      getRoundsWon: () => this.roundsWon,
      getRoundsGoal: () => this.roundsGoal,
      setRoundsGoal: (n) => { this.roundsGoal = Number(n); },
      getTargetOrders: () => this.targetOrders.map((o) => ({ ...o })),
      getPreAlarmOrders: () => this.preAlarmOrders.map((o) => ({ ...o })),
      getCurrentStepIndex: () => this.currentStepIndex,
      getSelectedTool: () => this.selectedTool,
      isAlarmFired: () => this.alarmFired,
      getTrialHistory: () => [...this.trialHistory],
      getLastOutcome: () => (this.lastTrialOutcome ? { ...this.lastTrialOutcome } : null),
      getLastTrialOutcome: () => (this.lastTrialOutcome ? { ...this.lastTrialOutcome } : null),
      selectTool: (toolId) => this.selectTool(toolId),
      applyToolToSpecies: (speciesId) => this.applyToolToSpecies(speciesId),
      triggerAlarm: () => this._executeAlarmUpdate(),
      forceResolveStep: (outcome, reactionTimeMs = null) => this._resolveStep(outcome, this.now(), reactionTimeMs),
      setCustomOrders: (orders, preAlarm = null) => {
        this.targetOrders = orders.map((o) => ({ ...o }));
        this.preAlarmOrders = preAlarm ? preAlarm.map((o) => ({ ...o })) : orders.map((o) => ({ ...o }));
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

  tickHabitatCare(dt) {
    if (!this.isRunning || this.isPaused || this.isDestroyed) return;
    const elapsed = Math.max(0, Number(dt) || 0);
    Object.values(this.habitatCare).forEach((care) => {
      Object.keys(care).forEach((key) => { care[key] = Math.max(0, care[key] - elapsed); });
    });
  }

  getHabitatCare() {
    return Object.fromEntries(Object.entries(this.habitatCare).map(([id, care]) => [id, { ...care }]));
  }

  completeHabitatCare(speciesId, toolId) {
    const timerByTool = { feed: 'feedingTimer', brush: 'cleaningTimer', medicine: 'healthTimer', scan: 'healthTimer', filter: 'maintenanceTimer' };
    const key = timerByTool[toolId];
    const care = this.habitatCare[speciesId];
    if (!key || !care || this.isPaused || !this.isRunning) return false;
    care[key] = { feedingTimer: 35, cleaningTimer: 50, healthTimer: 70, maintenanceTimer: 85 }[key];
    return true;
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
    return found ? { ...found } : { ...AQUARIUM_PHASES[0] };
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
    this.phaseConfig = this.getPhaseConfig(this.currentPhase);
    this.levelConfig = this.phaseConfig;
    this.roundsGoal = this.phaseConfig.roundsGoal;
    this.roundsWon = 0;
    this._cancelAllTimers();
    this.state = STATES.IDLE;
    this.selectedTool = null;
  }

  setLevel(levelNumber) {
    this.setPhase(levelNumber);
  }

  /**
   * Inicia el módulo de juego y arranca la primera ronda de cuidados.
   */
  start() {
    super.start();
    this.roundsWon = 0;
    this.totalAttempts = 0;
    this.correctCount = 0;
    this.incorrectCount = 0;
    this.omissionCount = 0;
    this.repetitionCount = 0;
    this.updatingErrorCount = 0;
    this.welfare = 100;
    this.startRound();
  }

  /**
   * Inicia una nueva ronda de atención y genera las órdenes a memorizar.
   */
  startRound() {
    if (this.isDestroyed || !this.isRunning) return;
    this._cancelAllTimers();

    this.selectedTool = null;
    this.currentStepIndex = 0;
    this.completedSteps = [];
    this.roundErrorCount = 0;
    this.alarmFired = false;
    this.lastTrialOutcome = null;

    // Generar secuencia de órdenes determinista según RNG
    this._generateOrders();

    this._transitionState(STATES.PREPARING, {
      phase: this.currentPhase,
      level: this.currentPhase,
      roundsWon: this.roundsWon,
      orders: this.targetOrders
    });

    // Breve pausa inicial antes de mostrar el panel de órdenes (300 ms)
    this.prepareTimer = this.scheduler.setTimeout(() => {
      this.prepareTimer = null;
      this._enterPreviewOrders();
    }, 300);
  }

  /**
   * Genera las órdenes de cuidado según la configuración de la fase y el RNG inyectado.
   */
  _generateOrders() {
    const { stepsCount, activeSpecies, activeTools } = this.phaseConfig;
    // Filtrar especies no distractoras para los targets principales
    const targetCandidateSpecies = activeSpecies.filter((k) => !AQUARIUM_SPECIES[k].isDistractor);

    const orders = [];
    const usedSpecies = new Set();

    for (let i = 0; i < stepsCount; i++) {
      // Priorizar especies no repetidas en la secuencia para evitar ambigüedades
      let available = targetCandidateSpecies.filter((s) => !usedSpecies.has(s));
      if (available.length === 0) available = targetCandidateSpecies;

      const speciesIndex = Math.floor(this.random() * available.length);
      const chosenSpeciesKey = available[speciesIndex] || targetCandidateSpecies[0];
      usedSpecies.add(chosenSpeciesKey);

      const toolIndex = Math.floor(this.random() * activeTools.length);
      const chosenToolKey = activeTools[toolIndex] || activeTools[0];

      const toolObj = AQUARIUM_TOOLS[chosenToolKey];
      const speciesObj = AQUARIUM_SPECIES[chosenSpeciesKey];

      orders.push({
        step: i + 1,
        tool: chosenToolKey,
        toolName: toolObj.name,
        toolEmoji: toolObj.emoji,
        species: chosenSpeciesKey,
        speciesName: speciesObj.name,
        speciesEmoji: speciesObj.emoji,
        text: `${toolObj.actionName} a ${speciesObj.name}`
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

    this._transitionState(STATES.PREVIEW_ORDERS, {
      orders: this.targetOrders,
      previewDurationMs: this.phaseConfig.previewDurationMs
    });

    if (typeof this.callbacks.onOrdersChange === 'function') {
      this.callbacks.onOrdersChange({
        orders: this.targetOrders,
        isAlarm: false,
        activeStepIndex: 0
      });
    }

    this.previewTimer = this.scheduler.setTimeout(() => {
      this.previewTimer = null;
      if (this.phaseConfig.hasAlarm) {
        this._scheduleOrTriggerAlarm();
      } else {
        this._enterExecutingOrders();
      }
    }, this.phaseConfig.previewDurationMs);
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
   */
  _executeAlarmUpdate() {
    this.alarmFired = true;

    // Invertir el orden de atención para exigir actualización en memoria de trabajo
    const newOrders = this.targetOrders.map((o) => ({ ...o }));
    if (newOrders.length >= 2) {
      newOrders.reverse();
      newOrders.forEach((ord, idx) => {
        ord.step = idx + 1;
      });
    }

    this.targetOrders = newOrders;

    this._transitionState(STATES.ALARM_UPDATE, {
      oldOrders: this.preAlarmOrders,
      newOrders: this.targetOrders,
      message: '🚨 ¡MEGAFONÍA! Cambió el orden de atención en el parque marino.'
    });

    if (typeof this.callbacks.onAlarm === 'function') {
      this.callbacks.onAlarm({
        oldOrders: this.preAlarmOrders,
        newOrders: this.targetOrders,
        message: '🚨 ¡MEGAFONÍA! El orden de atención ha cambiado. Revisa las nuevas órdenes.'
      });
    }

    if (typeof this.callbacks.onOrdersChange === 'function') {
      this.callbacks.onOrdersChange({
        orders: this.targetOrders,
        isAlarm: true,
        activeStepIndex: 0
      });
    }

    // Intervalo de asimilación de la alarma antes de comenzar a actuar
    this.alarmTimer = this.scheduler.setTimeout(() => {
      this.alarmTimer = null;
      this._enterExecutingOrders();
    }, 1600);
  }

  /**
   * Activa el estado de ejecución donde el niño interactúa con herramientas y especies.
   */
  _enterExecutingOrders() {
    if (this.isDestroyed || !this.isRunning || this.isPaused) return;

    this.stepOnsetTimestamp = this.now();
    this._transitionState(STATES.EXECUTING_ORDERS, {
      activeStepIndex: this.currentStepIndex,
      targetOrder: this.targetOrders[this.currentStepIndex]
    });

    if (typeof this.callbacks.onOrdersChange === 'function') {
      this.callbacks.onOrdersChange({
        orders: this.targetOrders,
        isAlarm: this.alarmFired,
        activeStepIndex: this.currentStepIndex
      });
    }

    // Iniciar temporizador de tiempo límite de paso
    this._startStepTimer();
  }

  /**
   * Inicia el temporizador de tiempo límite para la acción actual.
   */
  _startStepTimer() {
    if (this.stepTimer) {
      this.scheduler.clearTimeout(this.stepTimer);
      this.stepTimer = null;
    }

    this.stepTimer = this.scheduler.setTimeout(() => {
      this.stepTimer = null;
      this._resolveStep(OUTCOMES.OMISSION, this.now(), this.phaseConfig.stepDurationMs);
    }, this.phaseConfig.stepDurationMs);
  }

  /**
   * Selecciona una herramienta de cuidado del acuario.
   * @param {string} toolId
   */
  selectTool(toolId) {
    if (this.isDestroyed || !this.isRunning || this.isPaused) return;
    if (this.state !== STATES.EXECUTING_ORDERS) return;

    if (!AQUARIUM_TOOLS[toolId]) return;

    this.selectedTool = toolId;
    if (typeof this.callbacks.onSelectedToolChange === 'function') {
      this.callbacks.onSelectedToolChange(this.selectedTool);
    }
  }

  /**
   * Aplica la herramienta seleccionada a una especie del acuario.
   * @param {string} speciesId
   */
  applyToolToSpecies(speciesId) {
    if (this.isDestroyed || !this.isRunning || this.isPaused) return;
    if (this.state !== STATES.EXECUTING_ORDERS) return;

    if (!AQUARIUM_SPECIES[speciesId]) return;

    // Si el usuario aún no seleccionó herramienta, orientar con feedback formativo sin penalizar
    if (!this.selectedTool) {
      if (typeof this.callbacks.onSelectedToolChange === 'function') {
        this.callbacks.onSelectedToolChange(null, { promptSelect: true });
      }
      return;
    }

    const actionTime = this.now();
    const rawTR = this.stepOnsetTimestamp != null ? Math.round(actionTime - this.stepOnsetTimestamp) : null;

    const currentTarget = this.targetOrders[this.currentStepIndex];
    if (!currentTarget) return;

    const usedTool = this.selectedTool;
    const isSpeciesDistractor = AQUARIUM_SPECIES[speciesId].isDistractor;

    // 1. Detección de REPETITION: Intentó cuidar una especie ya atendida en un paso previo de esta ronda
    const alreadyCared = this.completedSteps.some((step) => step.species === speciesId);
    if (alreadyCared && speciesId !== currentTarget.species) {
      this._resolveStep(OUTCOMES.REPETITION, actionTime, rawTR, { usedTool, speciesId });
      return;
    }

    // 2. Detección de UPDATING_ERROR:
    // En rondas con alarma, el usuario ejecuta el paso que correspondía al plan previo no actualizado
    if (this.alarmFired && this.preAlarmOrders[this.currentStepIndex]) {
      const oldPlanTarget = this.preAlarmOrders[this.currentStepIndex];
      const matchesOldPlan = (usedTool === oldPlanTarget.tool && speciesId === oldPlanTarget.species);
      const differsFromCurrent = (usedTool !== currentTarget.tool || speciesId !== currentTarget.species);

      if (matchesOldPlan && differsFromCurrent) {
        this._resolveStep(OUTCOMES.UPDATING_ERROR, actionTime, rawTR, { usedTool, speciesId });
        return;
      }
    }

    // 3. Detección de CORRECT vs INCORRECT
    if (usedTool === currentTarget.tool && speciesId === currentTarget.species && !isSpeciesDistractor) {
      this._resolveStep(OUTCOMES.CORRECT, actionTime, rawTR, { usedTool, speciesId });
    } else {
      this._resolveStep(OUTCOMES.INCORRECT, actionTime, rawTR, { usedTool, speciesId });
    }
  }

  /**
   * Resuelve el paso actual, calcula bienestar, puntuación y retroalimentación.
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

    let isSuccess = false;
    let points = 0;

    if (outcome === OUTCOMES.CORRECT) {
      isSuccess = true;
      points = 15;
      this.correctCount++;
      this.welfare = Math.min(100, this.welfare + 5);
      this.completedSteps.push({
        step: this.currentStepIndex + 1,
        tool: usedTool,
        species: speciesId,
        outcome
      });
    } else if (outcome === OUTCOMES.INCORRECT) {
      isSuccess = false;
      points = 0;
      this.incorrectCount++;
      this.roundErrorCount++;
      this.welfare = Math.max(60, this.welfare - 5);
    } else if (outcome === OUTCOMES.OMISSION) {
      isSuccess = false;
      points = 0;
      this.omissionCount++;
      this.roundErrorCount++;
      this.welfare = Math.max(60, this.welfare - 4);
    } else if (outcome === OUTCOMES.REPETITION) {
      isSuccess = false;
      points = 0;
      this.repetitionCount++;
      this.roundErrorCount++;
      this.welfare = Math.max(60, this.welfare - 3);
    } else if (outcome === OUTCOMES.UPDATING_ERROR) {
      isSuccess = false;
      points = 0;
      this.updatingErrorCount++;
      this.roundErrorCount++;
      this.welfare = Math.max(60, this.welfare - 5);
    }

    this.score += points;

    if (typeof this.callbacks.onScoreChange === 'function') {
      this.callbacks.onScoreChange(this.score);
    }
    if (typeof this.callbacks.onWelfareChange === 'function') {
      this.callbacks.onWelfareChange(this.welfare);
    }

    const trialResult = {
      trialIndex: this.totalAttempts,
      phase: this.currentPhase,
      level: this.currentPhase,
      stepIndex: this.currentStepIndex,
      targetTool: currentTarget.tool || null,
      targetSpecies: currentTarget.species || null,
      usedTool,
      speciesId,
      speciesName: speciesId && AQUARIUM_SPECIES[speciesId] ? AQUARIUM_SPECIES[speciesId].name : null,
      outcome,
      isSuccess,
      points,
      score: this.score,
      welfare: this.welfare,
      onsetTimestamp: this.stepOnsetTimestamp,
      actionTimestamp: actionTimestamp || this.now(),
      reactionTimeMs,
      alarmFired: this.alarmFired,
      roundsWon: this.roundsWon,
      roundsGoal: this.roundsGoal
    };

    this.lastTrialOutcome = trialResult;
    this.trialHistory.push(trialResult);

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

    // Intervalo para percibir el feedback formativo
    this.feedbackTimer = this.scheduler.setTimeout(() => {
      this.feedbackTimer = null;
      this._handlePostFeedback(isSuccess);
    }, 1100);
  }

  /**
   * Decide la continuación del flujo post-feedback: siguiente paso o siguiente ronda.
   * @param {boolean} isSuccess
   */
  _handlePostFeedback(isSuccess) {
    if (this.isDestroyed || !this.isRunning || this.isPaused) return;

    if (isSuccess) {
      this.currentStepIndex++;
      if (this.currentStepIndex >= this.targetOrders.length) {
        // Ronda completada con éxito
        this.roundsWon++;
        if (this.roundErrorCount === 0) {
          // Bonus de ronda limpia perfecta
          this.score += 20;
          if (typeof this.callbacks.onScoreChange === 'function') {
            this.callbacks.onScoreChange(this.score);
          }
        }

        if (this.roundsWon >= this.roundsGoal) {
          this._handlePhaseComplete();
        } else {
          this.startRound();
        }
      } else {
        // Continuar con el siguiente paso de la secuencia
        this._enterExecutingOrders();
      }
    } else {
      // En caso de error formativo (omisión, error, repetición), el niño reintenta el paso
      this._enterExecutingOrders();
    }
  }

  /**
   * Gestiona la compleción de una fase o la victoria completa de la Estación 4.
   */
  _handlePhaseComplete() {
    this._cancelAllTimers();

    const totalErrors = this.incorrectCount + this.omissionCount + this.repetitionCount + this.updatingErrorCount;
    const starsWon = totalErrors === 0 ? 3 : (totalErrors <= 3 ? 2 : 1);

    if (this.currentPhase >= 4) {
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
        score: this.score,
        starsWon,
        welfare: this.welfare,
        updatingErrors: this.updatingErrorCount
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
    if (typeof this.callbacks.onStateChange === 'function') {
      this.callbacks.onStateChange(newState, {
        phase: this.currentPhase,
        level: this.currentPhase,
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
    super.pause(options);
    this._cancelAllTimers();
  }

  resume(options = {}) {
    if (!this.isRunning || !this.isPaused || this.isDestroyed) return;
    super.resume(options);
    if (this.state === STATES.EXECUTING_ORDERS) {
      this._enterExecutingOrders();
    } else if (this.state === STATES.PREPARING || this.state === STATES.PREVIEW_ORDERS || this.state === STATES.ALARM_UPDATE) {
      this._enterPreviewOrders();
    }
  }

  stop() {
    super.stop();
    this._cancelAllTimers();
    this.selectedTool = null;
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
  globalThis.AquariumGameModel = AquariumGameModel;
  globalThis.AQUARIUM_PHASES = AQUARIUM_PHASES;
  globalThis.AQUARIUM_LEVELS = AQUARIUM_LEVELS;
  globalThis.AQUARIUM_TOOLS = AQUARIUM_TOOLS;
  globalThis.AQUARIUM_TOOL_KEYS = AQUARIUM_TOOL_KEYS;
  globalThis.AQUARIUM_SPECIES = AQUARIUM_SPECIES;
  globalThis.AQUARIUM_SPECIES_KEYS = AQUARIUM_SPECIES_KEYS;
  globalThis.STATES = STATES;
  globalThis.OUTCOMES = OUTCOMES;
}
if (typeof window !== 'undefined') {
  window.AquariumGameModel = AquariumGameModel;
  window.AQUARIUM_PHASES = AQUARIUM_PHASES;
  window.AQUARIUM_LEVELS = AQUARIUM_LEVELS;
  window.AQUARIUM_TOOLS = AQUARIUM_TOOLS;
  window.AQUARIUM_TOOL_KEYS = AQUARIUM_TOOL_KEYS;
  window.AQUARIUM_SPECIES = AQUARIUM_SPECIES;
  window.AQUARIUM_SPECIES_KEYS = AQUARIUM_SPECIES_KEYS;
  window.STATES = STATES;
  window.OUTCOMES = OUTCOMES;
}

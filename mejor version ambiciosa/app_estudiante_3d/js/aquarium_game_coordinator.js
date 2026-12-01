/**
 * Neuroaventura: AquariumGameCoordinator (Estación 4 - Parque Acuario Marino)
 * Orquestador UI/DOM y puente entre AquariumGameModel, AquariumCanvasEngine,
 * AudioEngine, SessionState, StorageRepository y TelemetryEngine.
 *
 * Incluye:
 * - Coordinación de los 3 niveles pedagógicos (Misiones Jerárquicas) y las 4 fases heredadas.
 * - Eliminación total de bypasses durante tareas cognitivas (`COGNITIVE_TASK`): toda acción
 *   sobre un hábitat pasa por `AquariumGameModel`.
 * - Panel de Ajustes de supervisor con validación y normalización (`normalizeStation4Config`).
 * - Restablecimiento exclusivo del progreso del niño en Estación 4 (`resetAquariumChildProgress`)
 *   conservando intactas las Estaciones 1, 2 y 3, el desbloqueo de Estación 4 y la telemetría histórica,
 *   retornando a `screen-map` y preparando la reentrada como primera vez en el Nivel 1.
 * - Telemetría enriquecida en `TelemetryEngine.createAquariumTrialEvent` con todos los campos clínicos.
 */

import {
  AquariumGameModel,
  STATES,
  OUTCOMES,
  INTERACTION_MODES,
  TRAINING_EVALUATION_MODES,
  INSTRUCTION_VISIBILITY_MODES,
  PRIORITY_CHANGE_STRATEGIES,
  ERROR_SUBTYPES,
  AQUARIUM_TOOLS,
  AQUARIUM_NEED_TYPES,
  AQUARIUM_SPECIES,
  AQUARIUM_MISSIONS_CATALOG,
  DEFAULT_STATION4_CONFIG,
  normalizeStation4Config,
  getDefaultMissionForPedagogicalLevel
} from './aquarium_game_model.js';
import { AquariumCanvasEngine } from './aquarium_canvas_engine.js';
import { requestPanelAjusteAccess } from './panel_ajuste_gate.js';
import {
  mountDifficultyModeControl,
  buildStation4PresetForMode,
  recordDifficultyAuditEvent
} from './difficulty_profiles.js';

const STATION4_CONFIG_STORAGE_KEY = 'neuroaventura_station4_config_v1';

let aquariumGame = null;
let aquariumCanvasEngine = null;
let extShowScreen = null;
let controlsInitialized = false;
let selectedHabitat = null;
let arrivedHabitat = null;
let pendingCareTool = null;
let lastCareDisplaySecond = -1;
let currentStation4Config = normalizeStation4Config(DEFAULT_STATION4_CONFIG);
const STATION4_LEVEL_CONFIGS_KEY = 'neuroaventura_aquarium_station4_levels_v1';

function loadSavedLevelConfigsMap() {
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(STATION4_LEVEL_CONFIGS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') return parsed;
      }
    }
  } catch (_) {}
  return {};
}

function readLevelConfigMap() {
  return loadSavedLevelConfigsMap();
}

function writeLevelConfigMap(map) {
  try {
    if (typeof localStorage !== 'undefined' && map && typeof map === 'object') {
      localStorage.setItem(STATION4_LEVEL_CONFIGS_KEY, JSON.stringify(map));
    }
  } catch (_) {}
}

function saveLevelConfigToMap(cfg) {
  try {
    if (typeof localStorage !== 'undefined' && cfg) {
      const map = loadSavedLevelConfigsMap();
      const lvl = Number(cfg.pedagogicalLevel || 1);
      map[lvl] = cfg;
      writeLevelConfigMap(map);
    }
  } catch (_) {}
}

let station4ProgressState = {
  isFirstEntry: true,
  wasFirstEntryOnLastStart: false,
  currentPedagogicalLevel: 1,
  currentLegacyPhase: 1,
  lastScreenNavigated: null
};

let activeSessionMode = {
  mode: 'mission',
  phase: 1,
  pedagogicalLevel: 1,
  missionId: 'mission_lvl1_clownfish_reef'
};

const uiTimers = new Set();

function hasDOM() {
  return typeof document !== 'undefined' && typeof document.getElementById === 'function';
}

function getEl(id) {
  return hasDOM() ? document.getElementById(id) : null;
}

function queryEl(selector) {
  return hasDOM() && typeof document.querySelector === 'function' ? document.querySelector(selector) : null;
}

function queryAll(selector) {
  return hasDOM() && typeof document.querySelectorAll === 'function'
    ? Array.from(document.querySelectorAll(selector))
    : [];
}

function scheduleUITimeout(fn, delayMs) {
  const id = setTimeout(() => {
    uiTimers.delete(id);
    fn();
  }, delayMs);
  uiTimers.add(id);
  return id;
}

function clearAllUITimeouts() {
  uiTimers.forEach((id) => clearTimeout(id));
  uiTimers.clear();
}

function loadSavedStation4Config() {
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(STATION4_CONFIG_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        currentStation4Config = normalizeStation4Config(parsed);
      }
    }
  } catch (err) {
    // Ignorar errores de almacenamiento
  }
  return currentStation4Config;
}

function saveStation4ConfigToStorage(cfg) {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STATION4_CONFIG_STORAGE_KEY, JSON.stringify(cfg));
    }
  } catch (err) {
    // Ignorar errores de almacenamiento
  }
}

export function getAquariumStation4Config() {
  return {
    ...currentStation4Config,
    activeSpecies: [...currentStation4Config.activeSpecies],
    activeTools: [...currentStation4Config.activeTools],
    penalties: { ...currentStation4Config.penalties }
  };
}

export function getAquariumStation4ProgressState() {
  return { ...station4ProgressState };
}

/**
 * Actualiza, valida y aplica la configuración del Panel de Ajustes de Estación 4.
 * @param {Object} partialConfig
 * @param {Object} [options]
 * @param {boolean} [options.restartSession=false]
 * @returns {Object} Configuración normalizada aplicada
 */
function buildMissionConfigFromStation4Config(cfg, baseMission) {
  const base = baseMission || getDefaultMissionForPedagogicalLevel(cfg?.pedagogicalLevel || 1);
  const nonDistractors = (cfg?.activeSpecies || ['turtle', 'clownfish']).filter((id) => AQUARIUM_SPECIES[id] && !AQUARIUM_SPECIES[id].isDistractor);
  const mainSpecies = nonDistractors.length > 0 ? nonDistractors : ['turtle', 'clownfish'];
  const activeTools = Array.isArray(cfg?.activeTools) && cfg.activeTools.length > 0 ? cfg.activeTools : ['scan', 'brush', 'feed'];
  const objectivesCount = Math.max(1, Math.min(3, Number(cfg?.objectivesCount || 1)));
  const stepsPerTask = Math.max(1, Math.min(4, Number(cfg?.stepsPerTask || 2)));
  const microstepsPerStep = Math.max(1, Math.min(4, Number(cfg?.microstepsPerStep || 1)));

  const tasks = [];
  for (let tIdx = 0; tIdx < objectivesCount; tIdx++) {
    const spId = mainSpecies[tIdx % mainSpecies.length];
    const spObj = AQUARIUM_SPECIES[spId] || { name: spId };
    const totalMicros = stepsPerTask * microstepsPerStep;
    const microSteps = [];
    for (let mIdx = 0; mIdx < totalMicros; mIdx++) {
      const toolId = activeTools[(tIdx + mIdx) % activeTools.length];
      const toolObj = AQUARIUM_TOOLS[toolId] || { actionName: toolId, name: toolId };
      microSteps.push({
        id: `custom_t${tIdx + 1}_m${mIdx + 1}`,
        order: mIdx + 1,
        species: spId,
        tool: toolId,
        title: `${toolObj.actionName} (${spObj.name})`,
        prerequisites: mIdx > 0 ? [`custom_t${tIdx + 1}_m${mIdx}`] : []
      });
    }
    tasks.push({
      id: `custom_task_${tIdx + 1}`,
      title: `Cuidado de ${spObj.name}`,
      species: spId,
      microSteps
    });
  }

  const finalSpecies = cfg?.hasDistractors
    ? Array.from(new Set([...mainSpecies, 'crab', 'jellyfish']))
    : mainSpecies;

  return {
    ...base,
    pedagogicalLevel: cfg.pedagogicalLevel,
    activeSpecies: finalSpecies,
    activeTools,
    stepDurationMs: cfg.stepDurationMs,
    previewDurationMs: cfg.previewDurationMs,
    priorityChangeConfig: {
      ...(base.priorityChangeConfig || {}),
      enabled: Boolean(cfg.priorityChangeEnabled),
      afterStep: Number(cfg.priorityChangeAfterStep || 1),
      strategy: cfg.priorityChangeStrategy || PRIORITY_CHANGE_STRATEGIES.MOVE_TO_FRONT
    },
    tasks
  };
}

export function updateAquariumStation4Config(partialConfig = {}, options = {}) {
  const merged = {
    ...currentStation4Config,
    ...(partialConfig || {}),
    penalties: {
      ...(currentStation4Config.penalties || {}),
      ...(partialConfig?.penalties || {})
    }
  };
  currentStation4Config = normalizeStation4Config(merged);
  station4ProgressState.currentPedagogicalLevel = currentStation4Config.pedagogicalLevel;
  station4ProgressState.currentLegacyPhase = currentStation4Config.legacyPhase;
  saveStation4ConfigToStorage(currentStation4Config);

  if (aquariumGame && !aquariumGame.isDestroyed) {
    aquariumGame.setConfig(currentStation4Config);
    if (aquariumCanvasEngine) {
      aquariumCanvasEngine.setGameState({
        instructionVisibility: currentStation4Config.instructionVisibility,
        activeSpecies: aquariumGame.phaseConfig?.activeSpecies || currentStation4Config.activeSpecies
      });
    }
    syncHelpButtonState();
    updateHUD();
  }

  if (options.restartSession) {
    const defaultMission = getDefaultMissionForPedagogicalLevel(currentStation4Config.pedagogicalLevel);
    const customMission = buildMissionConfigFromStation4Config(currentStation4Config, defaultMission);
    startAquariumMissionSession(customMission);
  }

  return getAquariumStation4Config();
}

/**
 * Restablece EXCLUSIVAMENTE el progreso del niño en la Estación 4 (Parque Acuario Marino),
 * sin modificar el progreso de las Estaciones 1, 2 y 3, manteniendo desbloqueada la Estación 4
 * en el mapa, preservando los eventos históricos de StorageRepository y regresando a `screen-map`.
 *
 * @param {Object} [options={}]
 * @param {Object} [options.sessionState] Instancia opcional de SessionState (para pruebas o inyección)
 * @param {Function} [options.showScreen] Callback opcional de navegación
 * @returns {Object} Resultado verificable del restablecimiento
 */
export function resetAquariumChildProgress(options = {}) {
  // 1. Cancelar sesión activa y limpiar todos los temporizadores y frames
  stopAquariumGameSession();
  if (aquariumGame && !aquariumGame.isDestroyed) {
    aquariumGame.destroy();
  }
  aquariumGame = null;

  // 2. Resolver SessionState activo
  const targetSessionState = options.sessionState
    || (typeof window !== 'undefined' ? window.sessionState : null)
    || (typeof globalThis !== 'undefined' ? globalThis.sessionState : null);

  if (targetSessionState && targetSessionState.metrics) {
    const prevStars = Number(targetSessionState.metrics.game4_aquarium?.starsWon) || 0;
    if (typeof targetSessionState.totalStars === 'number') {
      targetSessionState.totalStars = Math.max(0, targetSessionState.totalStars - prevStars);
    }

    // Reiniciar únicamente las métricas de Estación 4 (game4_aquarium)
    targetSessionState.metrics.game4_aquarium = {
      completed: false,
      totalScore: 0,
      starsWon: 0,
      welfare: 100,
      updatingErrors: 0,
      repetitions: 0,
      phases: {},
      currentPedagogicalLevel: 1,
      isFirstEntry: true
    };

    // Mantener la Estación 4 desbloqueada en el circuito pero marcar el circuito global como no finalizado
    if (targetSessionState.circuit) {
      if (!Array.isArray(targetSessionState.circuit.unlocked)) {
        targetSessionState.circuit.unlocked = [1, 2, 3, 4];
      } else if (!targetSessionState.circuit.unlocked.includes(4)) {
        targetSessionState.circuit.unlocked.push(4);
      }
      targetSessionState.circuit.completed = false;
    }

    if (typeof targetSessionState.savePersistedState === 'function') {
      targetSessionState.savePersistedState();
    }
  }

  // 3. Restablecer estado interno de Estación 4 al estado inicial (Nivel 1, primera entrada)
  currentStation4Config = normalizeStation4Config({
    ...currentStation4Config,
    pedagogicalLevel: 1,
    legacyPhase: 1
  });
  saveStation4ConfigToStorage(currentStation4Config);

  station4ProgressState = {
    isFirstEntry: true,
    wasFirstEntryOnLastStart: false,
    currentPedagogicalLevel: 1,
    currentLegacyPhase: 1,
    lastScreenNavigated: 'screen-map'
  };

  activeSessionMode = {
    mode: 'mission',
    phase: 1,
    pedagogicalLevel: 1,
    missionId: 'mission_lvl1_clownfish_reef'
  };

  // 4. Cerrar modales abiertos y navegar a screen-map
  queryAll('#modalAquariumSettings, #modalAquariumPause, #modalAquariumPhaseComplete, #modalAquariumVictory').forEach((m) => {
    m.classList.remove('show');
  });
  const confirmBox = getEl('aquariumResetConfirmBox');
  if (confirmBox) confirmBox.hidden = true;

  const navigateFn = options.showScreen || extShowScreen;
  if (typeof navigateFn === 'function') {
    navigateFn('screen-map');
  }

  return {
    ok: true,
    resetStation: 4,
    returnedToScreen: 'screen-map',
    isFirstEntry: station4ProgressState.isFirstEntry,
    pedagogicalLevel: station4ProgressState.currentPedagogicalLevel,
    station4Unlocked: targetSessionState?.circuit?.unlocked
      ? targetSessionState.circuit.unlocked.includes(4)
      : true,
    station4Metrics: targetSessionState?.metrics?.game4_aquarium
      ? { ...targetSessionState.metrics.game4_aquarium }
      : null
  };
}

function renderCareCountdown() {
  if (!selectedHabitat || !aquariumGame) return;
  const timers = aquariumGame.getHabitatCare()[selectedHabitat];
  const label = queryEl('#aquariumCareMenu .care-menu-timers');
  if (!timers || !label) return;
  label.textContent = `🐟 ${Math.ceil(timers.feedingTimer)}s · 🧽 ${Math.ceil(timers.cleaningTimer)}s · 📋 ${Math.ceil(timers.inspectionTimer ?? 60)}s · 🩺 ${Math.ceil(timers.healthTimer)}s`;
}

function closeCareMenu() {
  const menu = getEl('aquariumCareMenu');
  if (menu) menu.hidden = true;
  selectedHabitat = null;
  arrivedHabitat = null;
  pendingCareTool = null;
  lastCareDisplaySecond = -1;
  if (aquariumCanvasEngine) {
    aquariumCanvasEngine.setSelectedHabitat(null);
  }
}

function syncEnclosureStatesToView() {
  if (!aquariumGame) return;
  const enclosures = aquariumGame.getAllEnclosureStates();
  if (aquariumCanvasEngine) {
    aquariumCanvasEngine.setEnclosureStates(enclosures);
    aquariumCanvasEngine.setCareNeeds(aquariumGame.getHabitatCare());
  }
  updateSpeciesTanksStatus(
    aquariumGame.targetOrders || [],
    aquariumGame.currentStepIndex || 0,
    enclosures
  );
}

/**
 * Gestiona la selección de un hábitat en el Canvas o la rejilla accesible.
 * Si no hay herramienta seleccionada durante una tarea cognitiva, registra la interacción
 * como IRRELEVANT (NO_TOOL_SELECTED) y orienta al jugador sin penalizar.
 * @param {string} speciesId
 */
function handleHabitatSelect(speciesId) {
  if (!aquariumGame || !aquariumGame.isRunning || aquariumGame.isPaused) return;
  const species = AQUARIUM_SPECIES[speciesId];
  if (!species) return;

  selectedHabitat = speciesId;
  if (aquariumCanvasEngine) {
    aquariumCanvasEngine.setSelectedHabitat(speciesId);
  }

  const alreadyAtTarget = aquariumCanvasEngine ? aquariumCanvasEngine.isAtHabitat(speciesId) : true;
  if (alreadyAtTarget) {
    arrivedHabitat = speciesId;
  } else {
    arrivedHabitat = null;
  }

  // Si el jugador ya tenía una herramienta seleccionada en la bandeja, programar ejecución al llegar
  if (aquariumGame.selectedTool) {
    const encState = aquariumGame.enclosureStates?.[speciesId];
    if (aquariumGame.state === STATES.EXECUTING_ORDERS && encState?.status === 'QUEUED_CARE') {
      const currentOrder = aquariumGame.targetOrders?.[aquariumGame.currentStepIndex];
      const firstSp = currentOrder ? AQUARIUM_SPECIES[currentOrder.species] : null;
      const instructionEl = getEl('hudAquariumInstruction');
      if (instructionEl) {
        instructionEl.innerHTML = `⏳ <b>En espera:</b> Primero completa el cuidado pendiente en <b>${firstSp ? firstSp.name : 'el hábitat activo'}</b>.`;
      }
      pendingCareTool = null;
      return;
    }
    pendingCareTool = aquariumGame.selectedTool;
    if (aquariumGame.state === STATES.PREVIEW_ORDERS && typeof aquariumGame.skipPreviewToExecution === 'function') {
      aquariumGame.skipPreviewToExecution();
    }
    if (alreadyAtTarget) {
      if (aquariumGame.interactionMode === INTERACTION_MODES.COGNITIVE_TASK && aquariumGame.state !== STATES.EXECUTING_ORDERS) {
        return;
      }
      finishCare(speciesId, pendingCareTool);
      return;
    }
    const instructionEl = getEl('hudAquariumInstruction');
    if (instructionEl) {
      const toolObj = AQUARIUM_TOOLS[pendingCareTool];
      instructionEl.innerHTML = `🚶 <b>En camino a ${species.name}:</b> aplicando ${toolObj ? toolObj.name : pendingCareTool}…`;
    }
    return;
  }

  // Si está en una tarea cognitiva activa y tocó un hábitat sin herramienta seleccionada:
  // delegar al modelo para que registre IRRELEVANT (NO_TOOL_SELECTED) sin penalizar y oriente al niño.
  if (aquariumGame.state === STATES.EXECUTING_ORDERS) {
    aquariumGame.applyToolToSpecies(speciesId);
  }

  const enclosure = aquariumGame.getEnclosureState(speciesId);
  const needBadge = enclosure?.activeNeed?.badgeText || 'su cuidado';
  const instructionEl = getEl('hudAquariumInstruction');
  if (instructionEl) {
    if (species.isDistractor) {
      instructionEl.innerHTML = `🫧 <b>${species.name}:</b> Esta especie está en reposo. Revisa el objetivo activo.`;
    } else if (enclosure?.activeNeed) {
      instructionEl.innerHTML = `📍 <b>${species.name} (${needBadge}):</b> Selecciona la herramienta correspondiente abajo.`;
    } else {
      instructionEl.innerHTML = `📍 <b>${species.name}:</b> Este recinto está en calma. Observa el recinto con insignia activa.`;
    }
  }

  renderCareCountdown();
}

/**
 * Ejecuta el cuidado una vez que el acuarista llegó al recinto y se dispone de herramienta.
 * Durante `COGNITIVE_TASK` o `EXECUTING_ORDERS`, TODA acción pasa obligatoriamente por
 * `AquariumGameModel` sin ningún bypass (`filter` u otros).
 * @param {string} speciesId
 * @param {string} toolId
 */
function finishCare(speciesId, toolId) {
  if (!aquariumGame || !aquariumGame.isRunning || aquariumGame.isPaused) return;

  if (aquariumCanvasEngine) {
    aquariumCanvasEngine.setGameState({ selectedTool: toolId });
  }

  const isCognitiveTaskActive = (
    aquariumGame.interactionMode === INTERACTION_MODES.COGNITIVE_TASK ||
    aquariumGame.state === STATES.EXECUTING_ORDERS
  );

  if (isCognitiveTaskActive) {
    if (aquariumGame.state !== STATES.EXECUTING_ORDERS) {
      return;
    }
    aquariumGame.selectTool(toolId);
    const evalRes = aquariumGame.applyToolToSpecies(speciesId);
    if (!evalRes) {
      return;
    }
  } else {
    const applied = aquariumGame.completeHabitatCare(speciesId, toolId);
    if (applied) {
      if (aquariumCanvasEngine) {
        aquariumCanvasEngine.triggerCareEffect(speciesId, true, 0, toolId);
      }
    } else {
      if (aquariumCanvasEngine) {
        aquariumCanvasEngine.triggerCareEffect(speciesId, false, 0, toolId);
      }
      showFeedbackToast({
        isSuccess: false,
        title: 'Acción no requerida ahora',
        detail: 'Esa herramienta no corresponde con la necesidad actual del recinto.'
      });
    }
  }

  pendingCareTool = null;
  if (aquariumGame && aquariumGame.selectedTool) {
    aquariumGame.selectedTool = null;
  }
  handleSelectedToolChange(null);
  syncEnclosureStatesToView();
}

/**
 * Solicita una pista formativa en modo `training` (bloqueado en `evaluation`).
 */
export function requestAquariumHelp() {
  if (!aquariumGame || !aquariumGame.isRunning || aquariumGame.isPaused) {
    return { allowed: false, reason: 'GAME_NOT_ACTIVE' };
  }
  const helpResult = aquariumGame.requestHelp();
  if (!helpResult.allowed) {
    showFeedbackToast({
      isSuccess: false,
      title: 'Modo Evaluación Activo',
      detail: 'En modo de evaluación las pistas están desactivadas. Observa las instrucciones en pantalla.'
    });
    return helpResult;
  }

  if (helpResult.targetTool) {
    queryAll('.aquarium-tool-btn').forEach((btn) => {
      const isTarget = btn.getAttribute('data-tool') === helpResult.targetTool;
      btn.classList.toggle('hint-highlight', isTarget);
      if (isTarget) {
        scheduleUITimeout(() => btn.classList.remove('hint-highlight'), 2200);
      }
    });
  }

  showFeedbackToast({
    isSuccess: true,
    title: '💡 Pista del Biólogo Marino',
    detail: helpResult.hint || 'Selecciona la herramienta indicada y toca el hábitat objetivo.'
  });
  return helpResult;
}

function syncHelpButtonState() {
  const btnHelp = getEl('btnAquariumHelp');
  if (!btnHelp) return;
  const isAllowed = Boolean(
    currentStation4Config.trainingEvaluationMode === TRAINING_EVALUATION_MODES.TRAINING &&
    currentStation4Config.helpEnabled
  );
  btnHelp.disabled = !isAllowed;
  if (btnHelp.classList && typeof btnHelp.classList.toggle === 'function') {
    btnHelp.classList.toggle('help-disabled', !isAllowed);
  }
  btnHelp.title = isAllowed
    ? 'Solicitar pista formativa (Modo Entrenamiento)'
    : 'Pistas desactivadas en Modo Evaluación';
}

export function getAquariumGame() {
  return aquariumGame;
}

export function getAquariumGameQA() {
  return aquariumGame ? aquariumGame.qa : null;
}

export function getAquariumCanvasEngine() {
  return aquariumCanvasEngine;
}

/**
 * Inicia específicamente una misión jerárquica (por defecto la misión del nivel pedagógico configurado).
 * @param {string|Object} [missionIdOrConfig='mission_lvl1_clownfish_reef']
 */
export function startAquariumMissionSession(missionIdOrConfig = 'mission_lvl1_clownfish_reef') {
  const missionId = typeof missionIdOrConfig === 'string'
    ? missionIdOrConfig
    : (missionIdOrConfig?.id || 'mission_lvl1_clownfish_reef');
  return startAquariumGameSession({
    mode: 'mission',
    phase: 1,
    missionId,
    missionConfig: typeof missionIdOrConfig === 'object' ? missionIdOrConfig : null
  });
}

/**
 * Reinicia la sesión activa (misión o fase heredada) de forma limpia sin fugas de temporizadores.
 */
export function restartAquariumGameSession() {
  if (activeSessionMode.mode === 'mission') {
    return startAquariumMissionSession(activeSessionMode.missionConfig || activeSessionMode.missionId);
  }
  return startAquariumGameSession(activeSessionMode.phase || 1);
}

/**
 * Inicializa y arranca la sesión del juego de Acuario Marino.
 * Soporta número de fase (1..4) u objeto de opciones `{ mode: 'mission'|'phase', phase, missionId, config }`.
 * Si la estación fue restablecida (`isFirstEntry === true`) y se reentra desde el mapa sin forzar otra fase,
 * comienza en el Nivel 1 desde el estado inicial.
 * @param {number|Object} [phaseOrOptions=1]
 */
export function startAquariumGameSession(phaseOrOptions = null) {
  clearAllUITimeouts();
  closeCareMenu();
  loadSavedStation4Config();

  queryAll('#modalAquariumPause, #modalAquariumPhaseComplete, #modalAquariumVictory, #modalAquariumSettings').forEach((m) => {
    m.classList.remove('show');
  });

  if (aquariumGame && !aquariumGame.isDestroyed) {
    aquariumGame.destroy();
  }

  let isMissionMode = false;
  let phase = 1;
  let missionTarget = 'mission_lvl1_clownfish_reef';

  if (phaseOrOptions === null || phaseOrOptions === undefined) {
    const resumeLvl = (typeof window !== 'undefined' && window.sessionState?.getStationLastLevel)
      ? window.sessionState.getStationLastLevel(4)
      : 1;
    phase = Math.max(1, Math.min(3, Number(resumeLvl) || 1));
    const savedMap = loadSavedLevelConfigsMap();
    if (savedMap && savedMap[phase]) {
      currentStation4Config = normalizeStation4Config({ ...currentStation4Config, ...savedMap[phase], pedagogicalLevel: phase });
    } else {
      currentStation4Config = normalizeStation4Config({ ...currentStation4Config, pedagogicalLevel: phase });
    }
    isMissionMode = false;
  } else if (typeof phaseOrOptions === 'object') {
    if (phaseOrOptions.config && typeof phaseOrOptions.config === 'object') {
      currentStation4Config = normalizeStation4Config({
        ...currentStation4Config,
        ...phaseOrOptions.config
      });
    }
    phase = Math.max(1, Math.min(4, Number(phaseOrOptions.phase) || 1));
    isMissionMode = phaseOrOptions.mode === 'mission';
    missionTarget = phaseOrOptions.missionConfig || phaseOrOptions.missionId || 'mission_lvl1_clownfish_reef';
  } else {
    phase = Math.max(1, Math.min(4, Number(phaseOrOptions) || 1));
    const targetLvl = Math.max(1, Math.min(3, phase));
    const savedMap = loadSavedLevelConfigsMap();
    if (savedMap && savedMap[targetLvl]) {
      currentStation4Config = normalizeStation4Config({ ...currentStation4Config, ...savedMap[targetLvl], pedagogicalLevel: targetLvl });
    } else {
      currentStation4Config = normalizeStation4Config({ ...currentStation4Config, pedagogicalLevel: targetLvl });
    }
    isMissionMode = false;
  }

  if (typeof window !== 'undefined' && window.sessionState?.setStationLastLevel) {
    window.sessionState.setStationLastLevel(4, Math.max(1, Math.min(3, currentStation4Config.pedagogicalLevel || phase)));
  }

  // Registrar si este arranque corresponde a la primera entrada tras inicio o tras restablecimiento
  station4ProgressState.wasFirstEntryOnLastStart = Boolean(station4ProgressState.isFirstEntry);
  station4ProgressState.isFirstEntry = false;
  station4ProgressState.currentLegacyPhase = phase;

  const targetSessionState = (typeof window !== 'undefined' && window.sessionState) ? window.sessionState : null;
  if (targetSessionState?.metrics?.game4_aquarium) {
    targetSessionState.metrics.game4_aquarium.isFirstEntry = false;
  }

  activeSessionMode = {
    mode: isMissionMode ? 'mission' : 'phase',
    phase,
    pedagogicalLevel: currentStation4Config.pedagogicalLevel,
    missionId: typeof missionTarget === 'string' ? missionTarget : missionTarget.id,
    missionConfig: typeof missionTarget === 'object' ? missionTarget : null
  };

  const viewport = queryEl('#screen-game-aquarium .aquarium-game-viewport');
  if (viewport) {
    viewport.classList.remove('alarm-active', 'world-care-success', 'orders-visible', 'care-active');
    if (viewport.dataset) {
      delete viewport.dataset.selectedTool;
      delete viewport.dataset.aquariumState;
    }
  }
  const alarmBanner = getEl('aquariumAlarmBanner');
  if (alarmBanner) alarmBanner.classList.remove('show', 'ringing');
  if (aquariumGame && aquariumGame.selectedTool) {
    aquariumGame.selectedTool = null;
  }
  handleSelectedToolChange(null);

  const toast = getEl('aquariumFeedbackToast');
  if (toast) toast.classList.remove('show');

  aquariumGame = new AquariumGameModel({
    onStateChange: handleStateChange,
    onOrdersChange: handleOrdersChange,
    onMissionChange: handleMissionChange,
    onEnclosureStateChange: (enclosures) => {
      if (aquariumCanvasEngine) {
        aquariumCanvasEngine.setEnclosureStates(enclosures);
      }
    },
    onAlarm: handleAlarm,
    onSelectedToolChange: handleSelectedToolChange,
    onStepFeedback: handleStepFeedback,
    onIrrelevantInteraction: (irrelevantRecord) => {
      if (irrelevantRecord.errorSubtype === ERROR_SUBTYPES.NO_TOOL_SELECTED) {
        return; // Ya gestionado por onSelectedToolChange(promptSelect)
      }
    },
    onPhaseComplete: handlePhaseComplete,
    onVictory: handleVictory,
    onScoreChange: handleScoreChange,
    onWelfareChange: handleWelfareChange
  }, {
    config: currentStation4Config
  });

  // Inicializar o reanudar el motor gráfico Canvas 2D
  if (hasDOM()) {
    const canvasEl = getEl('aquarium-game-canvas');
    if (canvasEl && typeof canvasEl.getContext === 'function') {
      try {
        const rect = canvasEl.parentElement ? canvasEl.parentElement.getBoundingClientRect() : null;
        const w = (rect && rect.width > 0) ? Math.floor(rect.width) : (window.innerWidth || 960);
        const h = (rect && rect.height > 0) ? Math.floor(rect.height) : (window.innerHeight || 540);
        canvasEl.width = w;
        canvasEl.height = h;

        if (!aquariumCanvasEngine || aquariumCanvasEngine.isDestroyed) {
          aquariumCanvasEngine = new AquariumCanvasEngine(canvasEl, {
            onHabitatSelect: handleHabitatSelect,
            onGroundTouch: (info = {}) => {
              closeCareMenu();
              if (aquariumGame && aquariumGame.state === STATES.EXECUTING_ORDERS) {
                aquariumGame.recordIrrelevantInteraction(
                  info.reason === 'KEEPER_MOVEMENT' ? ERROR_SUBTYPES.KEEPER_MOVEMENT : ERROR_SUBTYPES.GROUND_OR_DECORATION,
                  info
                );
              }
            },
            onHabitatArrive: (speciesId) => {
              arrivedHabitat = speciesId;
              if (pendingCareTool && selectedHabitat === speciesId) {
                finishCare(speciesId, pendingCareTool);
              }
            },
            onTick: (dt) => {
              if (!aquariumGame) return;
              aquariumGame.tickHabitatCare(dt);
              aquariumCanvasEngine.setCareNeeds(aquariumGame.getHabitatCare());
              const second = Math.floor(aquariumCanvasEngine.now() / 1000);
              if (selectedHabitat && second !== lastCareDisplaySecond) {
                lastCareDisplaySecond = second;
                renderCareCountdown();
              }
            }
          });
        }
        if (typeof window !== 'undefined') {
          window.aquariumCanvasEngine = aquariumCanvasEngine;
        }
        aquariumCanvasEngine.resize(w, h);
        aquariumCanvasEngine.setGameState({
          instructionVisibility: currentStation4Config.instructionVisibility
        });
        aquariumCanvasEngine.start();
      } catch (err) {
        console.warn('[AquariumCanvasEngine] Error iniciando canvas:', err);
      }
    }
  }

  syncKidProfileHUD();
  syncHelpButtonState();

  if (isMissionMode) {
    aquariumGame.startMission(missionTarget);
  } else {
    aquariumGame.setPhase(phase);
    aquariumGame.start();
  }

  if (aquariumCanvasEngine && aquariumGame.phaseConfig) {
    aquariumCanvasEngine.setSpeciesData(aquariumGame.phaseConfig.activeSpecies);
    aquariumCanvasEngine.setEnclosureStates(aquariumGame.getAllEnclosureStates());
    aquariumCanvasEngine.setCareNeeds(aquariumGame.getHabitatCare());
  }

  renderToolsTray();
  renderSpeciesGrid();
  syncEnclosureStatesToView();
  updateHUD();

  if (typeof window !== 'undefined') {
    if (window.__aquariumWelfareTickerId) {
      clearInterval(window.__aquariumWelfareTickerId);
      window.__aquariumWelfareTickerId = null;
    }
    const tickerId = setInterval(() => {
      if (!aquariumGame || aquariumGame.isDestroyed || !aquariumGame.isRunning) {
        clearInterval(tickerId);
        if (window.__aquariumWelfareTickerId === tickerId) {
          window.__aquariumWelfareTickerId = null;
        }
        return;
      }
      if (aquariumGame.isPaused) return;
      if (typeof aquariumGame.tickHabitatWelfare === 'function') {
        aquariumGame.tickHabitatWelfare(1);
        syncEnclosureStatesToView();
      }
    }, 1000);
    if (typeof tickerId?.unref === 'function') {
      tickerId.unref();
    }
    window.__aquariumWelfareTickerId = tickerId;
  }
  return aquariumGame;
}

export function stopAquariumGameSession() {
  if (typeof window !== 'undefined' && window.__aquariumWelfareTickerId) {
    clearInterval(window.__aquariumWelfareTickerId);
    window.__aquariumWelfareTickerId = null;
  }
  clearAllUITimeouts();
  closeCareMenu();
  if (aquariumGame && !aquariumGame.isDestroyed) {
    aquariumGame.stop();
  }
  if (aquariumCanvasEngine) {
    aquariumCanvasEngine.stop();
  }
}

export function pauseAquariumGame() {
  if (aquariumGame && aquariumGame.isRunning && !aquariumGame.isPaused) {
    aquariumGame.pause({ supervisor: false });
    const pauseModal = getEl('modalAquariumPause');
    if (pauseModal) pauseModal.classList.add('show');
    if (aquariumCanvasEngine) aquariumCanvasEngine.pause();
  }
}

export function resumeAquariumGame() {
  const pauseModal = getEl('modalAquariumPause');
  if (pauseModal) pauseModal.classList.remove('show');
  if (aquariumGame && aquariumGame.isPaused) {
    if (aquariumCanvasEngine) aquariumCanvasEngine.resume();
    aquariumGame.resume();
    updateHUD();
  }
}

function syncKidProfileHUD() {
  const student = (typeof window !== 'undefined' && window.sessionState && window.sessionState.currentStudent)
    ? window.sessionState.currentStudent
    : { name: 'Acuarista', avatar: '🐬' };

  const avatarEl = getEl('hudKidAvatarAquarium');
  if (avatarEl) avatarEl.textContent = student.avatar || '🐬';

  const nameEl = getEl('hudKidNameAquarium');
  if (nameEl) nameEl.textContent = (student.name || 'ACUARISTA').toUpperCase();
}

function updateHUD() {
  if (!aquariumGame) return;
  const cfg = aquariumGame.phaseConfig;
  const mission = aquariumGame.getMissionState();

  const phaseBadge = getEl('hudAquariumPhaseBadge');
  if (phaseBadge) {
    phaseBadge.textContent = mission
      ? `${mission.badge}: ${mission.title}`
      : `${cfg.badge}: ${cfg.name}`;
  }

  const goalProgress = getEl('hudAquariumGoalProgress');
  if (goalProgress) {
    if (mission) {
      const completedTasks = mission.tasks.filter((t) => t.status === 'COMPLETED').length;
      goalProgress.textContent = `🎯 Tareas ${completedTasks} / ${mission.tasks.length}`;
    } else {
      goalProgress.textContent = `📋 Ronda ${Math.min(aquariumGame.roundsWon + 1, aquariumGame.roundsGoal)} / ${aquariumGame.roundsGoal}`;
    }
  }

  const totalSteps = aquariumGame.targetOrders.length || cfg.stepsCount;
  const currentStepHuman = Math.min(aquariumGame.currentStepIndex + 1, totalSteps);
  const stepProgress = getEl('hudAquariumStepProgress');
  if (stepProgress) {
    stepProgress.textContent = mission
      ? `Micropaso ${currentStepHuman} / ${totalSteps}`
      : `Paso ${currentStepHuman} / ${totalSteps}`;
  }

  const scoreEl = getEl('hudAquariumScore');
  if (scoreEl) {
    scoreEl.textContent = `⭐ ${aquariumGame.score} Pts`;
  }

  const welfareLabel = getEl('hudAquariumWelfare');
  if (welfareLabel) {
    welfareLabel.textContent = `💚 Acuario: ${aquariumGame.welfare}%`;
  }

  const welfareBar = getEl('hudAquariumWelfareBarFill');
  if (welfareBar) {
    welfareBar.style.width = `${aquariumGame.welfare}%`;
  }
}

function handleScoreChange(newScore) {
  const scoreEl = getEl('hudAquariumScore');
  if (scoreEl) {
    scoreEl.textContent = `⭐ ${newScore} Pts`;
  }
}

function handleWelfareChange(newWelfare) {
  const welfareLabel = getEl('hudAquariumWelfare');
  if (welfareLabel) {
    welfareLabel.textContent = `💚 Acuario: ${newWelfare}%`;
  }
  const welfareBar = getEl('hudAquariumWelfareBarFill');
  if (welfareBar) {
    welfareBar.style.width = `${newWelfare}%`;
  }
}

function showFeedbackToast({ isSuccess, title, detail }) {
  const toast = getEl('aquariumFeedbackToast');
  if (!toast) return;
  toast.className = `aquarium-feedback-toast show ${isSuccess ? 'success' : 'gentle-error'}`;
  toast.innerHTML = `
    <span style="font-size: 24px;">${isSuccess ? '🎉' : '💡'}</span>
    <div>
      <b>${title}</b>
      <div style="font-size: 13px;">${detail}</div>
    </div>
  `;
  scheduleUITimeout(() => {
    if (toast) toast.classList.remove('show');
  }, 1800);
}

function handleSelectedToolChange(toolId, meta = {}) {
  if (aquariumCanvasEngine) {
    aquariumCanvasEngine.setGameState({ selectedTool: toolId });
  }
  const viewport = queryEl('#screen-game-aquarium .aquarium-game-viewport');
  if (viewport && viewport.dataset) viewport.dataset.selectedTool = toolId || '';
  const toggleBtn = getEl('btnAquariumToolboxToggle');
  if (toggleBtn && toggleBtn.classList) {
    toggleBtn.classList.toggle('has-tool', Boolean(toolId));
  }
  const toolButtons = queryAll('.aquarium-tool-btn');
  toolButtons.forEach((btn) => {
    const isMatch = btn.getAttribute('data-tool') === toolId;
    btn.classList.toggle('selected', isMatch);
    btn.classList.toggle('active', isMatch);
    btn.setAttribute('aria-pressed', isMatch ? 'true' : 'false');
  });

  if (toolId && AQUARIUM_TOOLS[toolId]) {
    const toolObj = AQUARIUM_TOOLS[toolId];
    const instructionEl = getEl('hudAquariumInstruction');
    if (instructionEl && aquariumGame?.state === STATES.EXECUTING_ORDERS) {
      const currentTarget = aquariumGame.targetOrders[aquariumGame.currentStepIndex];
      const spName = currentTarget ? AQUARIUM_SPECIES[currentTarget.species]?.name : 'el recinto';
      instructionEl.innerHTML = `🛠️ <b>${toolObj.name} lista:</b> Ahora toca <b>${spName}</b> en el acuario para ${toolObj.actionName.toLowerCase()}.`;
    }
  }

  if (meta.promptSelect) {
    const detail = meta.guidance || 'Toca primero una herramienta en la barra inferior y luego el recinto.';
    showFeedbackToast({
      isSuccess: false,
      title: 'Elige tu herramienta primero',
      detail
    });
  }
}

function handleMissionChange(missionState) {
  if (!missionState) return;
  renderOrdersOrMissionBoard({
    orders: aquariumGame ? aquariumGame.targetOrders : [],
    activeStepIndex: missionState.currentMicroStepIndex,
    mission: missionState
  });
  updateHUD();
}

function handleOrdersChange({ orders, isAlarm, activeStepIndex, instructionVisibility, mission }) {
  if (aquariumCanvasEngine) {
    aquariumCanvasEngine.setGameState({
      orders: orders || [],
      currentStepIndex: activeStepIndex || 0,
      alarmActive: Boolean(isAlarm),
      instructionVisibility: instructionVisibility || currentStation4Config.instructionVisibility,
      pedagogicalLevel: currentStation4Config.pedagogicalLevel
    });
  }
  renderOrdersOrMissionBoard({
    orders: orders || [],
    activeStepIndex: activeStepIndex || 0,
    instructionVisibility: instructionVisibility || currentStation4Config.instructionVisibility,
    mission: mission || (aquariumGame ? aquariumGame.getMissionState() : null)
  });
  syncEnclosureStatesToView();
  updateHUD();
}

function renderOrdersOrMissionBoard({ orders, activeStepIndex, instructionVisibility, mission }) {
  const container = getEl('aquariumOrdersContainer');
  if (!container) return;

  const visMode = instructionVisibility || currentStation4Config.instructionVisibility || INSTRUCTION_VISIBILITY_MODES.FULL;
  const boardLabel = queryEl('.aquarium-orders-board .orders-board-label');
  if (boardLabel) {
    if (mission) {
      boardLabel.innerHTML = `<span>🎯</span><span>${mission.badge || 'Misión Activa'}:</span>`;
    } else {
      boardLabel.innerHTML = `<span>📋</span><span>Secuencia de Cuidados:</span>`;
    }
  }

  container.innerHTML = '';

  if (mission && Array.isArray(mission.tasks)) {
    const hierarchyWrap = document.createElement('div');
    hierarchyWrap.className = 'aquarium-mission-hierarchy';

    mission.tasks.forEach((task) => {
      const taskGroup = document.createElement('div');
      taskGroup.className = `mission-task-group status-${task.status.toLowerCase()}`;
      taskGroup.setAttribute('data-task-id', task.id);

      const taskHeader = document.createElement('div');
      taskHeader.className = 'mission-task-header';
      const taskStatusIcon = task.status === 'COMPLETED' ? '✔' : (task.status === 'IN_PROGRESS' ? '▶' : '•');
      taskHeader.textContent = `${taskStatusIcon} ${task.title}`;
      taskGroup.appendChild(taskHeader);

      const stepsRow = document.createElement('div');
      stepsRow.className = 'mission-microsteps-row';

      task.microSteps.forEach((ms) => {
        const isCompleted = ms.status === 'COMPLETED';
        const isCurrent = ms.status === 'ACTIVE';
        const isLocked = ms.status === 'LOCKED';

        const pill = document.createElement('div');
        pill.className = `order-pill mission-step-pill ${isCompleted ? 'completed' : ''} ${isCurrent ? 'current' : ''} ${isLocked ? 'locked' : ''}`;
        pill.setAttribute('data-microstep-id', ms.id);
        pill.setAttribute('data-need-id', ms.needId);
        pill.setAttribute('data-tool', ms.tool);
        pill.setAttribute('data-species', ms.species);

        const stepBadge = isCompleted ? '✔' : (isLocked ? '🔒' : ms.order);
        const textHtml = visMode === INSTRUCTION_VISIBILITY_MODES.MINIMAL
          ? ''
          : `<span class="order-text">${visMode === INSTRUCTION_VISIBILITY_MODES.PARTIAL ? AQUARIUM_TOOLS[ms.tool]?.actionName : ms.title}</span>`;

        pill.innerHTML = `
          <span class="order-step-num">${stepBadge}</span>
          <span class="order-tool-emoji">${ms.toolEmoji}</span>
          ${textHtml}
          <span class="order-species-emoji">${ms.speciesEmoji}</span>
        `;
        stepsRow.appendChild(pill);
      });

      taskGroup.appendChild(stepsRow);
      hierarchyWrap.appendChild(taskGroup);
    });

    container.appendChild(hierarchyWrap);
    return;
  }

  orders.forEach((ord, idx) => {
    const isCompleted = idx < activeStepIndex;
    const isCurrent = idx === activeStepIndex;

    const pill = document.createElement('div');
    pill.className = `order-pill ${isCompleted ? 'completed' : ''} ${isCurrent ? 'current' : ''}`;
    pill.setAttribute('data-tool', ord.tool);
    pill.setAttribute('data-species', ord.species);

    const textHtml = visMode === INSTRUCTION_VISIBILITY_MODES.MINIMAL
      ? ''
      : `<span class="order-text">${visMode === INSTRUCTION_VISIBILITY_MODES.PARTIAL ? ord.actionName : (ord.actionName ? `${ord.actionName} · ${ord.speciesName}` : ord.speciesName)}</span>`;

    pill.innerHTML = `
      <span class="order-step-num">${isCompleted ? '✔' : ord.step}</span>
      <span class="order-tool-emoji">${ord.toolEmoji}</span>
      <span class="order-arrow">➔</span>
      <span class="order-species-emoji">${ord.speciesEmoji}</span>
      ${textHtml}
    `;
    container.appendChild(pill);
  });
}

function updateSpeciesTanksStatus(orders, activeStepIndex, enclosures = {}) {
  const currentTarget = orders[activeStepIndex];
  const speciesCards = queryAll('.aquarium-species-card');

  speciesCards.forEach((card) => {
    const spId = card.getAttribute('data-species');
    const isDistractor = AQUARIUM_SPECIES[spId] ? AQUARIUM_SPECIES[spId].isDistractor : false;
    const statusEl = card.querySelector('.species-status-pill');
    const enclosure = enclosures[spId] || (aquariumGame ? aquariumGame.getEnclosureState(spId) : null);

    if (isDistractor) {
      if (statusEl) statusEl.textContent = 'Observando 🫧';
      card.classList.remove('target-active', 'completed');
      card.removeAttribute('data-active-need');
      return;
    }

    const wasCared = orders.some((ord, idx) => idx < activeStepIndex && ord.species === spId);
    const isCurrent = currentTarget && currentTarget.species === spId;
    const activeNeed = enclosure?.activeNeed || null;

    if (activeNeed) {
      card.classList.add('target-active');
      card.classList.remove('completed');
      card.setAttribute('data-active-need', activeNeed.needId);
      card.setAttribute('data-required-tool', activeNeed.toolId);
      if (statusEl) statusEl.textContent = activeNeed.badgeText;
    } else if (isCurrent) {
      const needBadge = AQUARIUM_NEED_TYPES[currentTarget.tool]?.badgeText || '¡Tu turno! ⭐';
      card.classList.add('target-active');
      card.classList.remove('completed');
      if (statusEl) statusEl.textContent = needBadge;
    } else if (wasCared || enclosure?.visualCondition?.careCompletedCount > 0) {
      card.classList.remove('target-active');
      card.classList.add('completed');
      card.removeAttribute('data-active-need');
      if (statusEl) statusEl.textContent = 'Atendido ✔';
    } else {
      card.classList.remove('target-active', 'completed');
      card.removeAttribute('data-active-need');
      if (statusEl) statusEl.textContent = 'En calma';
    }
  });
}

function handleAlarm({ newOrders, message }) {
  if (aquariumCanvasEngine) {
    aquariumCanvasEngine.setGameState({
      alarmActive: true,
      orders: newOrders || []
    });
  }
  const viewport = queryEl('#screen-game-aquarium .aquarium-game-viewport');
  if (viewport) {
    viewport.classList.add('alarm-active');
    scheduleUITimeout(() => viewport.classList.remove('alarm-active'), 2300);
  }
  const alarmBanner = getEl('aquariumAlarmBanner');
  if (alarmBanner) {
    const topHud = queryEl('#screen-game-aquarium .game-top-hud');
    const safeTop = Math.max(88, (topHud?.offsetHeight || 72) + 10);
    alarmBanner.style.top = `${safeTop}px`;
    alarmBanner.classList.add('show', 'ringing');
    const msgEl = getEl('aquariumAlarmText');
    if (msgEl) msgEl.textContent = message;
    scheduleUITimeout(() => {
      alarmBanner.classList.remove('show', 'ringing');
    }, 2200);
  }

  if (typeof window !== 'undefined' && window.audioEngine && typeof window.audioEngine.playAlarmReorder === 'function') {
    window.audioEngine.playAlarmReorder();
  }
}

function handleStateChange(state) {
  if (state === STATES.PREVIEW_ORDERS || state === STATES.ALARM_UPDATE || state === STATES.FEEDBACK) {
    closeCareMenu();
  }
  if (aquariumCanvasEngine) {
    aquariumCanvasEngine.setGameState({ state });
  }
  const viewport = queryEl('#screen-game-aquarium .aquarium-game-viewport');
  if (viewport) {
    if (viewport.dataset) viewport.dataset.aquariumState = state;
    if (viewport.classList && typeof viewport.classList.toggle === 'function') {
      viewport.classList.toggle(
        'orders-visible',
        state === STATES.PREVIEW_ORDERS || state === STATES.ALARM_UPDATE || state === STATES.EXECUTING_ORDERS
      );
      viewport.classList.toggle('care-active', state === STATES.EXECUTING_ORDERS);
    }
  }

  syncEnclosureStatesToView();
  updateHUD();

  if (state === STATES.EXECUTING_ORDERS && selectedHabitat && pendingCareTool && aquariumGame && aquariumGame.selectedTool) {
    const alreadyThere = (arrivedHabitat === selectedHabitat)
      || (aquariumCanvasEngine && aquariumCanvasEngine.isAtHabitat(selectedHabitat));
    if (alreadyThere) {
      finishCare(selectedHabitat, pendingCareTool);
    }
  }

  const instructionEl = getEl('hudAquariumInstruction');
  if (!instructionEl || !aquariumGame) return;

  const mission = aquariumGame.getMissionState();
  const currentTarget = aquariumGame.targetOrders[aquariumGame.currentStepIndex];

  if (state === STATES.PREPARING) {
    instructionEl.innerHTML = mission
      ? `🐬 <b>${mission.title}:</b> Preparando el hábitat marino…`
      : '🐬 Prepárate para cuidar el oceanario';
  } else if (state === STATES.PREVIEW_ORDERS) {
    instructionEl.innerHTML = mission
      ? `🎯 <b>Objetivo:</b> ${mission.objective}`
      : '🧠 <b>Observa y memoriza</b> la secuencia de cuidados del acuario';
  } else if (state === STATES.ALARM_UPDATE) {
    instructionEl.innerHTML = '📢 <b>¡Megafonía!</b> Cambió la prioridad. Revisa el nuevo orden de cuidados';
  } else if (state === STATES.EXECUTING_ORDERS) {
    if (mission && mission.activeMicroStep) {
      instructionEl.innerHTML = `🧭 <b>${mission.activeMicroStep.taskTitle}:</b> ${mission.activeMicroStep.instruction}`;
    } else if (currentTarget) {
      const toolObj = AQUARIUM_TOOLS[currentTarget.tool];
      instructionEl.innerHTML = `🐬 <b>Paso ${currentTarget.step}:</b> Usa <b>${toolObj ? toolObj.name : currentTarget.tool}</b> en <b>${currentTarget.speciesName}</b>`;
    } else {
      instructionEl.innerHTML = '🐬 Selecciona una herramienta y toca el hábitat marino correspondiente';
    }
  }
}

function handleStepFeedback(trialResult) {
  const { outcome, isSuccess, speciesName, usedTool, formativeGuidance, penaltyPoints } = trialResult;

  if (aquariumCanvasEngine && trialResult.speciesId) {
    aquariumCanvasEngine.triggerCareEffect(
      trialResult.speciesId,
      isSuccess,
      trialResult.points || 15,
      usedTool
    );
  }
  syncEnclosureStatesToView();

  const targetCard = trialResult.speciesId
    ? queryEl(`.aquarium-species-card[data-species="${trialResult.speciesId}"]`)
    : null;
  if (targetCard) {
    targetCard.classList.add(isSuccess ? 'care-success' : 'care-mistake');
    scheduleUITimeout(() => targetCard.classList.remove('care-success', 'care-mistake'), 1400);
  }

  const viewport = queryEl('#screen-game-aquarium .aquarium-game-viewport');
  if (viewport && isSuccess) {
    viewport.classList.add('world-care-success');
    scheduleUITimeout(() => viewport.classList.remove('world-care-success'), 1400);
  }

  if (aquariumGame && aquariumGame.selectedTool) {
    aquariumGame.selectedTool = null;
  }
  handleSelectedToolChange(null);

  const toast = getEl('aquariumFeedbackToast');
  if (toast) {
    toast.className = 'aquarium-feedback-toast';

    if (isSuccess) {
      if (typeof window !== 'undefined' && window.audioEngine && typeof window.audioEngine.playAquariumSuccess === 'function') {
        window.audioEngine.playAquariumSuccess();
      }
    } else {
      toast.classList.add('gentle-error', 'show');
      let msg = formativeGuidance || 'Respira con calma. Revisa la necesidad del recinto e intenta de nuevo.';

      if (!formativeGuidance) {
        if (outcome === OUTCOMES.UPDATING_ERROR) {
          msg = '📢 ¡Recuerda el aviso por megafonía! Debes seguir el nuevo orden actualizado.';
        } else if (outcome === OUTCOMES.REPETITION) {
          msg = '¡Ese hábitat ya fue atendido en este turno! Continúa con el siguiente.';
        } else if (outcome === OUTCOMES.OMISSION) {
          msg = '¡El tiempo de este paso terminó! Selecciona la herramienta y el hábitat indicado.';
        }
      }

      const penaltyNote = penaltyPoints > 0 ? ` (-${penaltyPoints} Pts)` : '';

      toast.innerHTML = `
        <span style="font-size: 22px;">💚</span>
        <div>
          <b>Orientación${penaltyNote}:</b>
          <div style="font-size: 12.5px;">${msg}</div>
        </div>
      `;
      if (typeof window !== 'undefined' && window.audioEngine && typeof window.audioEngine.playAquariumGentleMistake === 'function') {
        window.audioEngine.playAquariumGentleMistake();
      }
    }

    scheduleUITimeout(() => {
      if (toast) toast.classList.remove('show');
    }, 1600);
  }

  // Registrar en TelemetryEngine y persistir en StorageRepository con todos los campos clínicos requeridos
  if (typeof window !== 'undefined' && window.TelemetryEngine && window.StorageRepository && window.sessionState) {
    if (typeof window.TelemetryEngine.createAquariumTrialEvent === 'function') {
      const trialEvent = window.TelemetryEngine.createAquariumTrialEvent({
        sessionId: window.sessionState.sessionId,
        anonChildId: window.sessionState.currentStudent?.id || 'NINO_01',
        trialIndex: trialResult.trialIndex,
        phase: trialResult.phase,
        stepIndex: trialResult.stepIndex,
        targetTool: trialResult.targetTool,
        targetSpecies: trialResult.targetSpecies,
        usedTool: trialResult.usedTool,
        speciesId: trialResult.speciesId,
        outcome: trialResult.outcome,
        isSuccess: trialResult.isSuccess,
        onsetTimestamp: trialResult.onsetTimestamp,
        actionTimestamp: trialResult.actionTimestamp,
        alarmFired: trialResult.alarmFired,
        extraContext: {
          pedagogicalLevel: trialResult.pedagogicalLevel,
          legacyPhase: trialResult.legacyPhase,
          missionId: trialResult.missionId || null,
          objectiveId: trialResult.objectiveId || null,
          taskId: trialResult.taskId || null,
          microstepId: trialResult.microstepId || trialResult.microStepId || null,
          microStepId: trialResult.microStepId || null,
          actionClassification: trialResult.actionClassification,
          errorSubtype: trialResult.errorSubtype || null,
          pointsBefore: trialResult.pointsBefore,
          penaltyPoints: trialResult.penaltyPoints,
          pointsAfter: trialResult.pointsAfter,
          helpUsed: Boolean(trialResult.helpUsed),
          trainingEvaluationMode: trialResult.trainingEvaluationMode,
          priorityChangeId: trialResult.priorityChangeId || null,
          reorganizationLatencyMs: trialResult.reorganizationLatencyMs ?? null,
          score: trialResult.score,
          welfare: trialResult.welfare,
          roundsWon: trialResult.roundsWon,
          rejectionReason: trialResult.rejectionReason || null
        }
      });
      window.StorageRepository.saveEvent(trialEvent);
    }
  }
}

function handlePhaseComplete({ phase, pedagogicalLevel, score, starsWon, welfare, missionId, missionTitle }) {
  if (typeof window !== 'undefined' && window.audioEngine && typeof window.audioEngine.playVictoryFanfare === 'function') {
    window.audioEngine.playVictoryFanfare();
  }

  if (typeof window !== 'undefined' && window.sessionState && typeof window.sessionState.recordAquariumPhaseProgress === 'function') {
    window.sessionState.recordAquariumPhaseProgress(phase, score, {
      welfare,
      starsWon,
      pedagogicalLevel,
      missionId: missionId || null
    });
  }

  const modal = getEl('modalAquariumPhaseComplete');
  const title = getEl('aquariumPhaseCompleteTitle');
  const subtitle = getEl('aquariumPhaseCompleteSubtitle');
  const scoreBadge = getEl('aquariumPhaseCompleteScore');
  const welfareBadge = getEl('aquariumPhaseCompleteWelfare');

  if (title) {
    title.textContent = missionId
      ? `🎉 ¡Misión del Nivel ${pedagogicalLevel || phase} Completada!`
      : `¡Fase ${phase} Superada!`;
  }
  if (subtitle) {
    subtitle.textContent = missionTitle
      ? `Completaste "${missionTitle}" con todos los recintos atendidos y verificados.`
      : '¡Has demostrado una memoria de trabajo y flexibilidad marina excelentes!';
  }
  if (scoreBadge) scoreBadge.textContent = `${score} Pts`;
  if (welfareBadge) welfareBadge.textContent = `${welfare}% Eco-Salud`;

  if (modal) modal.classList.add('show');
}

function handleVictory({ totalScore, starsWon, welfare }) {
  if (typeof window !== 'undefined' && window.audioEngine && typeof window.audioEngine.playVictoryFanfare === 'function') {
    window.audioEngine.playVictoryFanfare();
  }

  if (typeof window !== 'undefined' && window.sessionState && typeof window.sessionState.recordGame4Completion === 'function') {
    window.sessionState.recordGame4Completion({
      score: totalScore,
      starsWon,
      welfare
    });
  }

  const modal = getEl('modalAquariumVictory');
  const scoreEl = getEl('aquariumVictoryScore');
  const welfareEl = getEl('aquariumVictoryWelfare');
  if (scoreEl) scoreEl.textContent = `${totalScore} Pts`;
  if (welfareEl) welfareEl.textContent = `${welfare}% Eco-Salud`;

  if (modal) modal.classList.add('show');
}

function renderSpeciesGrid() {
  const grid = getEl('aquariumSpeciesGrid');
  if (!grid || !aquariumGame) return;

  grid.innerHTML = '';
  const { activeSpecies } = aquariumGame.phaseConfig;

  activeSpecies.forEach((spKey) => {
    const sp = AQUARIUM_SPECIES[spKey];
    if (!sp) return;

    const card = document.createElement('button');
    card.type = 'button';
    card.className = `aquarium-species-card species-${spKey} ${sp.isDistractor ? 'distractor' : ''}`;
    card.setAttribute('data-species', spKey);
    card.setAttribute('aria-label', `Recinto ${sp.name}`);

    card.innerHTML = `
      <div class="species-bubble-anim"></div>
      <div class="species-art species-art-${spKey}" aria-hidden="true"></div>
      <div class="species-name">${sp.name}</div>
      <div class="species-status-pill">En calma</div>
    `;

    card.addEventListener('click', (e) => {
      e.preventDefault();
      if (typeof window !== 'undefined' && window.audioEngine && typeof window.audioEngine.playBubblePop === 'function') {
        window.audioEngine.playBubblePop();
      }
      if (aquariumCanvasEngine) {
        aquariumCanvasEngine.moveToHabitat(spKey);
      }
      handleHabitatSelect(spKey);
    });

    grid.appendChild(card);
  });
}

function renderToolsTray() {
  const tray = getEl('aquariumToolsTray');
  if (!tray || !aquariumGame) return;

  tray.innerHTML = '';
  const { activeTools } = aquariumGame.phaseConfig;
  tray.dataset.toolCount = String(activeTools.length);

  activeTools.forEach((toolKey) => {
    const tool = AQUARIUM_TOOLS[toolKey];
    if (!tool) return;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'aquarium-tool-btn';
    btn.setAttribute('data-tool', toolKey);
    btn.setAttribute('title', `${tool.name} (${tool.actionName})`);
    btn.setAttribute('aria-label', `Herramienta ${tool.name} (${tool.actionName})`);
    btn.setAttribute('aria-pressed', 'false');

    btn.innerHTML = `<span class="tool-icon">${tool.emoji}</span>`;

    btn.addEventListener('click', (e) => {
      e.preventDefault();
      if (!aquariumGame || !aquariumGame.isRunning || aquariumGame.isPaused) return;
      if (typeof window !== 'undefined' && window.audioEngine && typeof window.audioEngine.playToolAction === 'function') {
        window.audioEngine.playToolAction();
      }

      aquariumGame.selectTool(toolKey);
      tray.classList.remove('is-open');
      const toggleBtn = getEl('btnAquariumToolboxToggle');
      if (toggleBtn) toggleBtn.setAttribute('aria-expanded', 'false');
    });

    tray.appendChild(btn);
  });
}

/**
 * Abre el Panel de Ajustes de supervisor sincronizando los controles del formulario con la configuración activa.
 */
function syncStation4LevelJumpUI(activeLevel) {
  if (typeof document === 'undefined' || typeof document.querySelectorAll !== 'function') return;
  const lvl = Math.max(1, Math.min(3, Number(activeLevel) || 1));
  document.querySelectorAll('[data-station4-play-level]').forEach((btn) => {
    btn.classList.toggle('active', parseInt(btn.getAttribute('data-station4-play-level'), 10) === lvl);
  });
}

export function openAquariumSettingsModal() {
  if (!hasDOM()) return;
  if (aquariumGame && aquariumGame.isRunning && !aquariumGame.isPaused) {
    aquariumGame.pause({ supervisor: true });
    if (aquariumCanvasEngine) aquariumCanvasEngine.pause();
  }

  const diffHost4 = getEl('difficultyHostStation4');
  if (diffHost4 && typeof diffHost4.__syncDifficultyModeUI === 'function') {
    diffHost4.__syncDifficultyModeUI(window.sessionState?.getStationDifficultyMode?.(4) || 'normal');
  }

  const activeLvl = Number(currentStation4Config.pedagogicalLevel || window.sessionState?.getStationLastLevel?.(4) || 1);
  syncStation4LevelJumpUI(activeLvl);
  populateSettingsFormFromConfig(currentStation4Config);
  const confirmBox = getEl('aquariumResetConfirmBox');
  if (confirmBox) confirmBox.hidden = true;
  const confirmDefaultsBox = getEl('aquariumResetDefaultsConfirmBox');
  if (confirmDefaultsBox) confirmDefaultsBox.hidden = true;

  const modal = getEl('modalAquariumSettings');
  if (modal) modal.classList.add('show');
}

export function closeAquariumSettingsModal() {
  const modal = getEl('modalAquariumSettings');
  if (modal) modal.classList.remove('show');
  const confirmBox = getEl('aquariumResetConfirmBox');
  if (confirmBox) confirmBox.hidden = true;
  const confirmDefaultsBox = getEl('aquariumResetDefaultsConfirmBox');
  if (confirmDefaultsBox) confirmDefaultsBox.hidden = true;

  const pauseModal = getEl('modalAquariumPause');
  const isPauseModalOpen = pauseModal && pauseModal.classList.contains('show');
  if (!isPauseModalOpen && aquariumGame && aquariumGame.isPaused) {
    if (aquariumCanvasEngine) aquariumCanvasEngine.resume();
    aquariumGame.resume();
  }
}

function populateSettingsFormFromConfig(cfg) {
  const setVal = (id, val) => {
    const el = getEl(id);
    if (el) el.value = String(val);
  };
  const setChecked = (id, val) => {
    const el = getEl(id);
    if (el) el.checked = Boolean(val);
  };

  setVal('settingPedagogicalLevel', cfg.pedagogicalLevel);
  setVal('settingTrainingEvalMode', cfg.trainingEvaluationMode);
  setVal('settingInstructionVisibility', cfg.instructionVisibility);
  setVal('settingObjectivesCount', cfg.objectivesCount);
  setVal('settingStepsPerTask', cfg.stepsPerTask);
  setVal('settingMicrostepsPerStep', cfg.microstepsPerStep);
  setVal('settingSimultaneousNeeds', cfg.simultaneousNeeds);
  setVal('settingStepDurationSec', Math.round((cfg.stepDurationMs || 12000) / 1000));
  setVal('settingBaseCareTimeSec', cfg.baseCareTimeSec ?? 12);
  setVal('settingWelfareDecayPerSec', cfg.welfareDecayPerSec ?? 3);
  setVal('settingPriorityChangeAfterStep', cfg.priorityChangeAfterStep);
  setVal('settingPriorityChangeStrategy', cfg.priorityChangeStrategy);

  setChecked('settingHasDistractors', cfg.hasDistractors);
  setChecked('settingPriorityChangeEnabled', cfg.priorityChangeEnabled);
  setChecked('settingHelpEnabled', cfg.helpEnabled);

  setVal('settingPenaltyIncorrect', cfg.penalties?.incorrect ?? 5);
  setVal('settingPenaltyRepetition', cfg.penalties?.repetition ?? 4);
  setVal('settingPenaltyUpdating', cfg.penalties?.updatingError ?? 5);
  setVal('settingPenaltyOmission', cfg.penalties?.omission ?? 4);

  queryAll('.setting-active-species').forEach((cb) => {
    cb.checked = cfg.activeSpecies.includes(cb.value);
  });

  queryAll('#modalAquariumSettings .paired-range-slider').forEach((slider) => {
    const targetId = slider.getAttribute('data-pair-target');
    const targetEl = targetId ? getEl(targetId) : null;
    if (targetEl) slider.value = targetEl.value;
  });
}

function readSettingsFormAndApply(restartSession = false, { keepOpen = false } = {}) {
  const getVal = (id, fallback) => {
    const el = getEl(id);
    return el ? el.value : fallback;
  };
  const getChecked = (id, fallback) => {
    const el = getEl(id);
    return el ? Boolean(el.checked) : fallback;
  };

  const selectedSpecies = queryAll('.setting-active-species')
    .filter((cb) => cb.checked)
    .map((cb) => cb.value);

  const rawDecay = Number(getVal('settingWelfareDecayPerSec', 3));
  const stepDurationSec = Math.max(3, Math.min(60, Number(getVal('settingStepDurationSec', 12)) || 12));
  const baseCareTimeSec = Math.max(2, Math.min(60, Number(getVal('settingBaseCareTimeSec', 12)) || 12));
  const welfareDecayPerSec = Math.max(0, Math.min(25, Number.isFinite(rawDecay) ? rawDecay : 3));
  const priorityChangeEnabled = getChecked('settingPriorityChangeEnabled', false);

  const partial = {
    pedagogicalLevel: Number(getVal('settingPedagogicalLevel', 1)),
    trainingEvaluationMode: getVal('settingTrainingEvalMode', TRAINING_EVALUATION_MODES.TRAINING),
    instructionVisibility: getVal('settingInstructionVisibility', INSTRUCTION_VISIBILITY_MODES.FULL),
    activeSpecies: selectedSpecies.length > 0 ? selectedSpecies : ['turtle', 'clownfish'],
    objectivesCount: Number(getVal('settingObjectivesCount', 1)),
    stepsPerTask: Number(getVal('settingStepsPerTask', 3)),
    microstepsPerStep: Number(getVal('settingMicrostepsPerStep', 1)),
    hasDistractors: getChecked('settingHasDistractors', false),
    simultaneousNeeds: Number(getVal('settingSimultaneousNeeds', 1)),
    priorityChangeEnabled,
    priorityChangeTiming: priorityChangeEnabled ? 'MID_EXECUTION' : 'PRE_EXECUTION',
    priorityChangeAfterStep: Number(getVal('settingPriorityChangeAfterStep', 1)),
    priorityChangeStrategy: getVal('settingPriorityChangeStrategy', PRIORITY_CHANGE_STRATEGIES.MOVE_TO_FRONT),
    helpEnabled: getChecked('settingHelpEnabled', true),
    stepDurationMs: stepDurationSec * 1000,
    baseCareTimeSec,
    welfareDecayPerSec,
    penalties: {
      incorrect: Number(getVal('settingPenaltyIncorrect', 5)),
      repetition: Number(getVal('settingPenaltyRepetition', 4)),
      updatingError: Number(getVal('settingPenaltyUpdating', 5)),
      omission: Number(getVal('settingPenaltyOmission', 4))
    }
  };

  saveLevelConfigToMap(currentStation4Config);
  updateAquariumStation4Config(partial, { restartSession });
  saveLevelConfigToMap(currentStation4Config);
  if (!keepOpen) {
    closeAquariumSettingsModal();
  }
}

/**
 * Inicializa controladores interactivos y modales de la Estación 4 de forma idempotente.
 */
export function initAquariumGameControls(options = {}) {
  extShowScreen = options.showScreen || extShowScreen || null;
  if (controlsInitialized) return;
  controlsInitialized = true;

  const careMenu = getEl('aquariumCareMenu');
  if (careMenu) {
    careMenu.addEventListener('click', (event) => {
      const button = event.target.closest('[data-care-tool]');
      if (!button || !selectedHabitat) return;
      pendingCareTool = button.dataset.careTool;
      const alreadyThere = (arrivedHabitat === selectedHabitat)
        || (aquariumCanvasEngine && aquariumCanvasEngine.isAtHabitat(selectedHabitat));
      if (alreadyThere) {
        finishCare(selectedHabitat, pendingCareTool);
      } else {
        const title = careMenu.querySelector('.care-menu-title');
        if (title) title.textContent = 'El acuarista va en camino…';
        if (aquariumCanvasEngine) aquariumCanvasEngine.moveToHabitat(selectedHabitat);
      }
    });
  }

  // Botón de Ayuda Formativa en HUD
  const btnHelp = getEl('btnAquariumHelp');
  if (btnHelp) {
    btnHelp.addEventListener('click', () => {
      requestAquariumHelp();
    });
  }

  // Caja de herramientas desplegable en esquina inferior derecha
  const btnToolboxToggle = getEl('btnAquariumToolboxToggle');
  if (btnToolboxToggle) {
    btnToolboxToggle.addEventListener('click', () => {
      const tray = getEl('aquariumToolsTray');
      if (!tray) return;
      const isOpen = tray.classList.toggle('is-open');
      btnToolboxToggle.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
    });
  }

  // Botón Pausa en HUD
  const btnPause = getEl('btnPauseAquariumGame');
  if (btnPause) {
    btnPause.addEventListener('click', () => {
      pauseAquariumGame();
    });
  }

  // Botones para abrir el Panel de ajuste (barra superior y modal pausa, protegidos con contraseña admin1234)
  ['btnOpenAquariumSettings', 'btnOpenAquariumSettingsFromPause'].forEach((id) => {
    const btn = getEl(id);
    if (btn) {
      btn.addEventListener('click', () => {
        requestPanelAjusteAccess('Estación 4: Parque Acuario Marino', () => {
          openAquariumSettingsModal();
        });
      });
    }
  });

  const btnCloseSettings = getEl('btnCloseAquariumSettings');
  if (btnCloseSettings) {
    btnCloseSettings.addEventListener('click', () => {
      closeAquariumSettingsModal();
    });
  }

  const selectPedLevel = getEl('settingPedagogicalLevel');
  if (selectPedLevel) {
    selectPedLevel.addEventListener('change', () => {
      const lvl = Math.max(1, Math.min(3, Number(selectPedLevel.value) || 1));
      const savedMap = loadSavedLevelConfigsMap();
      const cfg = savedMap[lvl]
        ? normalizeStation4Config(savedMap[lvl])
        : normalizeStation4Config({ pedagogicalLevel: lvl });
      populateSettingsFormFromConfig(cfg);
    });
  }

  const AQUARIUM_PARAM_INFO = {
    pedagogicalLevel: {
      title: '1. Nivel pedagógico',
      desc: 'Define la complejidad base: Nivel 1 (guiado, 2 recintos), Nivel 2 (autónomo, 3 recintos, simultaneidad) y Nivel 3 (flexible, distractores y cambio de prioridad).'
    },
    trainingEvalMode: {
      title: '2. Modo de sesión',
      desc: 'Entrenamiento habilita pistas del biólogo marino; Evaluación desactiva ayudas para medir desempeño autónomo.'
    },
    instructionVisibility: {
      title: '3. Visibilidad de instrucciones',
      desc: 'FULL muestra icono, acción y especie; PARTIAL oculta la especie; MINIMAL solo muestra la insignia numérica/icono para exigir mayor memoria de trabajo.'
    },
    activeSpecies: {
      title: '4. Recintos activos',
      desc: 'Cantidad y especies marinas disponibles en el acuario. Más recintos aumentan la carga de búsqueda visual.'
    },
    objectivesCount: {
      title: '5. Número de objetivos (1–3)',
      desc: 'Cantidad de tareas principales en la misión. Subirlo aumenta la extensión de la rutina.'
    },
    stepsPerTask: {
      title: '6. Pasos por tarea (1–4)',
      desc: 'Número de cuidados secuenciales por cada tarea. Más pasos exigen mayor memoria de trabajo secuencial.'
    },
    microstepsPerStep: {
      title: '7. Micropasos por paso (1–4)',
      desc: 'Subacciones encadenadas dentro de cada paso. Aumentarlo incrementa la profundidad jerárquica de la tarea.'
    },
    simultaneousNeeds: {
      title: '8. Simultaneidad de necesidades (1–3)',
      desc: 'Cantidad de necesidades activas al mismo tiempo en los tanques. Más necesidades simultáneas demandan priorización e inhibición.'
    },
    stepDurationSec: {
      title: '9. Tiempo límite por paso (s)',
      desc: 'Segundos disponibles antes de registrar omisión. Bajarlo aumenta la presión temporal; subirlo da más calma.'
    },
    baseCareTimeSec: {
      title: '9b. Tiempo base antes de bajar bienestar (s)',
      desc: 'Segundos disponibles para cumplir cada instrucción antes de que la barra verde de bienestar del hábitat empiece a bajar.'
    },
    welfareDecayPerSec: {
      title: '9c. Reducción de bienestar por segundo (%/s)',
      desc: 'Porcentaje de bienestar que pierde cada hábitat por cada segundo de retraso una vez agotado su tiempo base.'
    },
    priorityChangeAfterStep: {
      title: '10. Posición del cambio (afterStep)',
      desc: 'Paso tras el cual ocurre la alerta por megafonía cuando el cambio de prioridad está activo.'
    },
    priorityChangeStrategy: {
      title: '11. Tipo de cambio de prioridad',
      desc: 'Cómo se reorganiza la cola de tareas tras la megafonía (mover urgencia al frente, nueva tarea, reordenar o invertir).'
    },
    cognitiveOptions: {
      title: '12. Opciones cognitivas y apoyos',
      desc: 'Cambio de prioridad activa eventos de updating; Distractores añade cangrejos/medusas que deben ignorarse; Ayudas activa el botón de pistas.'
    },
    penalties: {
      title: '13. Penalización por error',
      desc: 'Puntos descontados ante errores de ejecución, repetición, updating u omisión (nunca reduce el bienestar ecológico).'
    }
  };

  let activeInfoParam = null;
  queryAll('.aquarium-info-btn').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      const param = btn.getAttribute('data-param');
      const popover = getEl('aquariumInfoPopover');
      if (!popover || !param || !AQUARIUM_PARAM_INFO[param]) return;
      if (activeInfoParam === param && popover.style.display === 'block') {
        popover.style.display = 'none';
        activeInfoParam = null;
        return;
      }
      activeInfoParam = param;
      const info = AQUARIUM_PARAM_INFO[param];
      popover.innerHTML = `<div style="font-weight:800; color:#0369a1; margin-bottom:4px;">${info.title}</div><div style="font-size:12px; color:#334155; line-height:1.35;">${info.desc}</div>`;
      popover.style.display = 'block';
    });
  });

  const btnResetDefaults = getEl('btnResetAquariumDefaults');
  if (btnResetDefaults) {
    btnResetDefaults.addEventListener('click', () => {
      const box = getEl('aquariumResetDefaultsConfirmBox');
      if (box) box.hidden = false;
    });
  }

  const btnCancelResetDefaults = getEl('btnCancelResetAquariumDefaults');
  if (btnCancelResetDefaults) {
    btnCancelResetDefaults.addEventListener('click', () => {
      const box = getEl('aquariumResetDefaultsConfirmBox');
      if (box) box.hidden = true;
    });
  }

  const btnConfirmResetDefaults = getEl('btnConfirmResetAquariumDefaults');
  if (btnConfirmResetDefaults) {
    btnConfirmResetDefaults.addEventListener('click', () => {
      const activeMode = window.sessionState?.getStationDifficultyMode?.(4) || 'normal';
      const presetMap = buildStation4PresetForMode(activeMode);
      writeLevelConfigMap(presetMap);
      const activeLvl = Math.max(1, Math.min(3, Number(currentStation4Config.pedagogicalLevel || 1)));
      const targetCfg = presetMap[activeLvl] || presetMap[1];
      updateAquariumStation4Config(targetCfg, { restartSession: false });
      populateSettingsFormFromConfig(currentStation4Config);
      recordDifficultyAuditEvent({
        station: 4,
        stationName: 'Parque Acuario Marino',
        level: activeLvl,
        previousMode: activeMode,
        newMode: activeMode,
        changeType: 'RESET_DEFAULTS',
        changedParams: { resetToPreset: activeMode },
        configSnapshot: currentStation4Config
      });
      const box = getEl('aquariumResetDefaultsConfirmBox');
      if (box) box.hidden = true;
      const badge = getEl('aquariumLiveSavedBadge');
      if (badge) badge.textContent = '🔄 Valores predeterminados restaurados y aplicados en vivo';
      if (window.audioEngine) window.audioEngine.playPositiveReward();
    });
  }

  // Selector de Nivel directo dentro del Panel de Ajuste de Estación 4
  queryAll('[data-station4-play-level]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const lvl = Math.max(1, Math.min(3, parseInt(btn.getAttribute('data-station4-play-level'), 10) || 1));
      window.sessionState?.setStationLastLevel?.(4, lvl);
      syncStation4LevelJumpUI(lvl);
      const savedMap = loadSavedLevelConfigsMap();
      const targetCfg = savedMap[lvl]
        ? normalizeStation4Config({ ...savedMap[lvl], pedagogicalLevel: lvl })
        : normalizeStation4Config({ ...currentStation4Config, pedagogicalLevel: lvl });
      updateAquariumStation4Config(targetCfg, { restartSession: false });
      populateSettingsFormFromConfig(currentStation4Config);

      const isInAquariumScreen = getEl('screen-game-aquarium')?.classList.contains('active');
      if (isInAquariumScreen) {
        closeAquariumSettingsModal();
        const pauseModal = getEl('modalAquariumPause');
        if (pauseModal) pauseModal.classList.remove('show');
        startAquariumGameSession(lvl);
      } else {
        const badge = getEl('aquariumLiveSavedBadge');
        if (badge) badge.textContent = `🎯 Nivel ${lvl} seleccionado (se abrirá al iniciar la Estación 4)`;
        if (window.audioEngine) window.audioEngine.playButtonTap();
      }
    });
  });

  const diffHost4 = getEl('difficultyHostStation4');
  if (diffHost4) {
    mountDifficultyModeControl(diffHost4, {
      station: 4,
      stationName: 'Parque Acuario Marino',
      onApplyMode: (mode) => {
        const presetMap = buildStation4PresetForMode(mode);
        const existingMap = readLevelConfigMap();
        Object.entries(presetMap).forEach(([lvlKey, lvlCfg]) => {
          existingMap[lvlKey] = { ...(existingMap[lvlKey] || {}), ...lvlCfg };
        });
        writeLevelConfigMap(existingMap);
        const activeLvl = Number(currentStation4Config.pedagogicalLevel || 1);
        const targetCfg = presetMap[activeLvl] || presetMap[1];
        updateAquariumStation4Config(targetCfg, { restartSession: false });
        populateSettingsFormFromConfig(currentStation4Config);
        return currentStation4Config;
      }
    });
  }

  // Sincronización en tiempo real de barras deslizables + inputs numéricos + controles (sin reiniciar nivel)
  queryAll('#modalAquariumSettings .paired-range-slider').forEach((slider) => {
    const targetId = slider.getAttribute('data-pair-target');
    const targetEl = targetId ? getEl(targetId) : null;
    if (!targetEl) return;
    slider.addEventListener('input', () => {
      targetEl.value = slider.value;
      readSettingsFormAndApply(false, { keepOpen: true });
    });
    slider.addEventListener('change', () => {
      recordDifficultyAuditEvent({
        station: 4,
        stationName: 'Parque Acuario Marino',
        level: Number(currentStation4Config.pedagogicalLevel || 1),
        previousMode: window.sessionState?.getStationDifficultyMode?.(4) || 'normal',
        newMode: window.sessionState?.getStationDifficultyMode?.(4) || 'normal',
        changeType: 'CUSTOM_PARAM',
        changedParams: { [targetId]: Number(targetEl.value) },
        configSnapshot: currentStation4Config
      });
    });
    targetEl.addEventListener('input', () => {
      slider.value = targetEl.value;
      readSettingsFormAndApply(false, { keepOpen: true });
    });
  });

  queryAll('#modalAquariumSettings select, #modalAquariumSettings input[type="checkbox"], #settingPenaltyIncorrect, #settingPenaltyRepetition, #settingPenaltyUpdating, #settingPenaltyOmission').forEach((el) => {
    if (el.id === 'settingPedagogicalLevel') return;
    el.addEventListener('change', () => {
      readSettingsFormAndApply(false, { keepOpen: true });
      recordDifficultyAuditEvent({
        station: 4,
        stationName: 'Parque Acuario Marino',
        level: Number(currentStation4Config.pedagogicalLevel || 1),
        previousMode: window.sessionState?.getStationDifficultyMode?.(4) || 'normal',
        newMode: window.sessionState?.getStationDifficultyMode?.(4) || 'normal',
        changeType: 'CUSTOM_PARAM',
        changedParams: { [el.id || el.className]: el.type === 'checkbox' ? el.checked : el.value },
        configSnapshot: currentStation4Config
      });
    });
  });

  // Gestión del Progreso: Restablecer progreso del niño en Estación 4
  const btnResetProgress = getEl('btnResetChildProgress');
  if (btnResetProgress) {
    btnResetProgress.addEventListener('click', () => {
      const confirmBox = getEl('aquariumResetConfirmBox');
      if (confirmBox) confirmBox.hidden = false;
    });
  }

  const btnCancelReset = getEl('btnCancelResetAquarium');
  if (btnCancelReset) {
    btnCancelReset.addEventListener('click', () => {
      const confirmBox = getEl('aquariumResetConfirmBox');
      if (confirmBox) confirmBox.hidden = true;
    });
  }

  const btnConfirmReset = getEl('btnConfirmResetAquarium');
  if (btnConfirmReset) {
    btnConfirmReset.addEventListener('click', () => {
      resetAquariumChildProgress();
    });
  }

  // Modal Pausa: Reanudar
  const btnResume = getEl('btnResumeAquariumPause');
  if (btnResume) {
    btnResume.addEventListener('click', () => {
      resumeAquariumGame();
    });
  }

  // Modal Pausa: Reiniciar Fase / Misión
  const btnRestart = getEl('btnRestartAquariumPause');
  if (btnRestart) {
    btnRestart.addEventListener('click', () => {
      const modal = getEl('modalAquariumPause');
      if (modal) modal.classList.remove('show');
      restartAquariumGameSession();
    });
  }

  // Modal Pausa: Salir al Mapa
  const btnExitPause = getEl('btnExitAquariumPauseToMap');
  if (btnExitPause) {
    btnExitPause.addEventListener('click', () => {
      const modal = getEl('modalAquariumPause');
      if (modal) modal.classList.remove('show');
      stopAquariumGameSession();
      if (extShowScreen) extShowScreen('screen-map');
    });
  }

  // Modal Fase / Misión Completa: Avanzar
  const btnNextPhase = getEl('btnNextAquariumPhase');
  if (btnNextPhase) {
    btnNextPhase.addEventListener('click', () => {
      const modal = getEl('modalAquariumPhaseComplete');
      if (modal) modal.classList.remove('show');
      if (aquariumGame) {
        if (activeSessionMode.mode === 'mission') {
          const nextPedLevel = Math.min(3, (aquariumGame.pedagogicalLevel || 1) + 1);
          const nextMission = getDefaultMissionForPedagogicalLevel(nextPedLevel);
          startAquariumMissionSession(nextMission.id);
        } else {
          const nextPhase = Math.min(4, aquariumGame.currentPhase + 1);
          startAquariumGameSession(nextPhase);
        }
      }
    });
  }

  // Modal Fase / Misión Completa: Repetir Misión
  const btnReplayMission = getEl('btnReplayAquariumMission');
  if (btnReplayMission) {
    btnReplayMission.addEventListener('click', () => {
      const modal = getEl('modalAquariumPhaseComplete');
      if (modal) modal.classList.remove('show');
      restartAquariumGameSession();
    });
  }

  // Modal Fase Completa: Salir al Mapa
  const btnPhaseExit = getEl('btnAquariumPhaseExitToMap');
  if (btnPhaseExit) {
    btnPhaseExit.addEventListener('click', () => {
      const modal = getEl('modalAquariumPhaseComplete');
      if (modal) modal.classList.remove('show');
      stopAquariumGameSession();
      if (extShowScreen) extShowScreen('screen-map');
    });
  }

  // Modal Victoria: Regresar al Mapa
  ['btnAquariumVictoryNext', 'btnAquariumVictoryReturn'].forEach((btnId) => {
    const btnVictory = getEl(btnId);
    if (btnVictory) {
      btnVictory.addEventListener('click', () => {
        const modal = getEl('modalAquariumVictory');
        if (modal) modal.classList.remove('show');
        stopAquariumGameSession();
        if (extShowScreen) extShowScreen('screen-map');
      });
    }
  });
}

if (typeof window !== 'undefined') {
  window.getAquariumGame = getAquariumGame;
  window.getAquariumGameQA = getAquariumGameQA;
  window.getAquariumCanvasEngine = getAquariumCanvasEngine;
  window.getAquariumStation4Config = getAquariumStation4Config;
  window.updateAquariumStation4Config = updateAquariumStation4Config;
  window.getAquariumStation4ProgressState = getAquariumStation4ProgressState;
  window.resetAquariumChildProgress = resetAquariumChildProgress;
  window.openAquariumSettingsModal = openAquariumSettingsModal;
  window.closeAquariumSettingsModal = closeAquariumSettingsModal;
  window.requestAquariumHelp = requestAquariumHelp;
  window.startAquariumGameSession = startAquariumGameSession;
  window.startAquariumMissionSession = startAquariumMissionSession;
  window.restartAquariumGameSession = restartAquariumGameSession;
  window.pauseAquariumGame = pauseAquariumGame;
  window.resumeAquariumGame = resumeAquariumGame;
  window.stopAquariumGameSession = stopAquariumGameSession;
}

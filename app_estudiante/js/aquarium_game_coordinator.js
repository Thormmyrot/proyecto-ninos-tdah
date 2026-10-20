/**
 * Neuroaventura: AquariumGameCoordinator (Estación 4 - Acuario Marino)
 * Orquestador UI/DOM y puente entre AquariumGameModel, AquariumCanvasEngine,
 * AudioEngine, SessionState, StorageRepository y TelemetryEngine.
 *
 * Responsabilidades:
 * - Coordinar tanto la Misión Piloto Jerárquica del Nivel 1 como las 4 fases heredadas.
 * - Sincronizar la fuente de verdad única de recintos (`enclosureStates`) con el motor Canvas 2D.
 * - Unificar la interacción entre selección de hábitat en Canvas y bandeja de herramientas DOM.
 * - Garantizar que los cuidados ambientales nunca contaminen las métricas cognitivas (`AQUARIUM_UPDATING`).
 * - Gestionar modales, pausa, reanudación, reinicio y salida sin fugas de temporizadores ni listeners.
 */

import {
  AquariumGameModel,
  STATES,
  OUTCOMES,
  AQUARIUM_TOOLS,
  AQUARIUM_NEED_TYPES,
  AQUARIUM_SPECIES,
  AQUARIUM_MISSIONS_CATALOG
} from './aquarium_game_model.js';
import { AquariumCanvasEngine } from './aquarium_canvas_engine.js';

let aquariumGame = null;
let aquariumCanvasEngine = null;
let extShowScreen = null;
let controlsInitialized = false;
let selectedHabitat = null;
let arrivedHabitat = null;
let pendingCareTool = null;
let lastCareDisplaySecond = -1;
let activeSessionMode = { mode: 'mission', phase: 1, missionId: 'mission_lvl1_clownfish_reef' };
const uiTimers = new Set();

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

function renderCareCountdown() {
  if (!selectedHabitat || !aquariumGame) return;
  const timers = aquariumGame.getHabitatCare()[selectedHabitat];
  const label = document.querySelector('#aquariumCareMenu .care-menu-timers');
  if (!timers || !label) return;
  label.textContent = `🐟 ${Math.ceil(timers.feedingTimer)}s · 🧽 ${Math.ceil(timers.cleaningTimer)}s · 📋 ${Math.ceil(timers.inspectionTimer ?? 60)}s · 🩺 ${Math.ceil(timers.healthTimer)}s`;
}

function closeCareMenu() {
  const menu = document.getElementById('aquariumCareMenu');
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
 * Soporta tanto el flujo "Herramienta -> Hábitat" como "Hábitat -> Herramienta".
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
    pendingCareTool = aquariumGame.selectedTool;
    if (alreadyAtTarget) {
      finishCare(speciesId, pendingCareTool);
      return;
    }
    const instructionEl = document.getElementById('hudAquariumInstruction');
    if (instructionEl) {
      const toolObj = AQUARIUM_TOOLS[pendingCareTool];
      instructionEl.innerHTML = `🚶 <b>En camino a ${species.name}:</b> aplicando ${toolObj ? toolObj.name : pendingCareTool}…`;
    }
    return;
  }

  // Si aún no había herramienta seleccionada, guiar formativamente en HUD y resaltar bandeja
  const enclosure = aquariumGame.getEnclosureState(speciesId);
  const needBadge = enclosure?.activeNeed?.badgeText || 'su cuidado';
  const instructionEl = document.getElementById('hudAquariumInstruction');
  if (instructionEl) {
    if (species.isDistractor) {
      instructionEl.innerHTML = `🫧 <b>${species.name}:</b> Esta especie está en reposo. Revisa el objetivo activo.`;
    } else if (enclosure?.activeNeed) {
      instructionEl.innerHTML = `📍 <b>${species.name} seleccionado (${needBadge}):</b> Toca la herramienta correspondiente abajo.`;
    } else {
      instructionEl.innerHTML = `📍 <b>${species.name}:</b> Este recinto ya está en calma. Revisa el recinto con notificación activa.`;
    }
  }

  renderCareCountdown();
}

/**
 * Ejecuta el cuidado una vez que el acuarista llegó al recinto y se dispone de herramienta.
 * Separa estrictamente las acciones cognitivas de las ambientales.
 * @param {string} speciesId
 * @param {string} toolId
 */
function finishCare(speciesId, toolId) {
  if (!aquariumGame || !aquariumGame.isRunning || aquariumGame.isPaused) return;

  const isEnvironmentalOnly = (aquariumGame.state !== STATES.EXECUTING_ORDERS) || toolId === 'filter';
  if (aquariumCanvasEngine) {
    aquariumCanvasEngine.setGameState({ selectedTool: toolId });
  }

  if (!isEnvironmentalOnly) {
    aquariumGame.selectTool(toolId);
    aquariumGame.applyToolToSpecies(speciesId);
  } else {
    const applied = aquariumGame.completeHabitatCare(speciesId, toolId);
    if (applied) {
      if (aquariumCanvasEngine) {
        aquariumCanvasEngine.triggerCareEffect(speciesId, true, 0, toolId);
      }
      showFeedbackToast({
        isSuccess: true,
        title: '¡Cuidado Ambiental Completado!',
        detail: `${AQUARIUM_SPECIES[speciesId]?.name || 'El recinto'} recibió mantenimiento ambiental sin afectar la prueba cognitiva.`
      });
    } else {
      if (aquariumCanvasEngine) {
        aquariumCanvasEngine.triggerCareEffect(speciesId, false, 0, toolId);
      }
      showFeedbackToast({
        isSuccess: false,
        title: 'Herramienta no requerida',
        detail: 'Esa acción no corresponde con la necesidad actual del recinto.'
      });
    }
  }

  pendingCareTool = null;
  syncEnclosureStatesToView();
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
 * Inicia específicamente una misión jerárquica (por defecto la misión piloto del Nivel 1).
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
 * Soporta número de fase (1..4) u objeto de opciones `{ mode: 'mission'|'phase', phase, missionId }`.
 * @param {number|Object} [phaseOrOptions=1]
 */
export function startAquariumGameSession(phaseOrOptions = 1) {
  clearAllUITimeouts();
  closeCareMenu();

  // Ocultar cualquier modal abierto previamente
  document.querySelectorAll('#modalAquariumPause, #modalAquariumPhaseComplete, #modalAquariumVictory').forEach((m) => {
    m.classList.remove('show');
  });

  if (aquariumGame && !aquariumGame.isDestroyed) {
    aquariumGame.destroy();
  }

  let isMissionMode = false;
  let phase = 1;
  let missionTarget = 'mission_lvl1_clownfish_reef';

  if (typeof phaseOrOptions === 'object' && phaseOrOptions !== null) {
    phase = Math.max(1, Math.min(4, Number(phaseOrOptions.phase) || 1));
    isMissionMode = phaseOrOptions.mode === 'mission';
    missionTarget = phaseOrOptions.missionConfig || phaseOrOptions.missionId || 'mission_lvl1_clownfish_reef';
  } else {
    phase = Math.max(1, Math.min(4, Number(phaseOrOptions) || 1));
    isMissionMode = false;
  }

  activeSessionMode = {
    mode: isMissionMode ? 'mission' : 'phase',
    phase,
    missionId: typeof missionTarget === 'string' ? missionTarget : missionTarget.id,
    missionConfig: typeof missionTarget === 'object' ? missionTarget : null
  };

  const viewport = document.querySelector('#screen-game-aquarium .aquarium-game-viewport');
  if (viewport) {
    viewport.classList.remove('alarm-active', 'world-care-success', 'orders-visible', 'care-active');
    delete viewport.dataset.selectedTool;
    delete viewport.dataset.aquariumState;
  }
  const alarmBanner = document.getElementById('aquariumAlarmBanner');
  if (alarmBanner) alarmBanner.classList.remove('show', 'ringing');
  const toast = document.getElementById('aquariumFeedbackToast');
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
    onPhaseComplete: handlePhaseComplete,
    onVictory: handleVictory,
    onScoreChange: handleScoreChange,
    onWelfareChange: handleWelfareChange
  });

  // Inicializar o reanudar el motor gráfico Canvas 2D
  if (typeof document !== 'undefined' && typeof document.getElementById === 'function') {
    const canvasEl = document.getElementById('aquarium-game-canvas');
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
            onGroundTouch: closeCareMenu,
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
        aquariumCanvasEngine.start();
      } catch (err) {
        console.warn('[AquariumCanvasEngine] Error iniciando canvas:', err);
      }
    }
  }

  syncKidProfileHUD();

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
}

export function stopAquariumGameSession() {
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
    const pauseModal = document.getElementById('modalAquariumPause');
    if (pauseModal) pauseModal.classList.add('show');
    if (aquariumCanvasEngine) aquariumCanvasEngine.pause();
  }
}

export function resumeAquariumGame() {
  const pauseModal = document.getElementById('modalAquariumPause');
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

  const avatarEl = document.getElementById('hudKidAvatarAquarium');
  if (avatarEl) avatarEl.textContent = student.avatar || '🐬';

  const nameEl = document.getElementById('hudKidNameAquarium');
  if (nameEl) nameEl.textContent = (student.name || 'ACUARISTA').toUpperCase();
}

function updateHUD() {
  if (!aquariumGame) return;
  const cfg = aquariumGame.phaseConfig;
  const mission = aquariumGame.getMissionState();

  const phaseBadge = document.getElementById('hudAquariumPhaseBadge');
  if (phaseBadge) {
    phaseBadge.textContent = mission
      ? `${mission.badge}: ${mission.title}`
      : `${cfg.badge}: ${cfg.name}`;
  }

  const goalProgress = document.getElementById('hudAquariumGoalProgress');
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
  const stepProgress = document.getElementById('hudAquariumStepProgress');
  if (stepProgress) {
    stepProgress.textContent = mission
      ? `Micropaso ${currentStepHuman} / ${totalSteps}`
      : `Paso ${currentStepHuman} / ${totalSteps}`;
  }

  const scoreEl = document.getElementById('hudAquariumScore');
  if (scoreEl) {
    scoreEl.textContent = `⭐ ${aquariumGame.score} Pts`;
  }

  const welfareLabel = document.getElementById('hudAquariumWelfare');
  if (welfareLabel) {
    welfareLabel.textContent = `💚 Acuario: ${aquariumGame.welfare}%`;
  }

  const welfareBar = document.getElementById('hudAquariumWelfareBarFill');
  if (welfareBar) {
    welfareBar.style.width = `${aquariumGame.welfare}%`;
  }
}

function handleScoreChange(newScore) {
  const scoreEl = document.getElementById('hudAquariumScore');
  if (scoreEl) {
    scoreEl.textContent = `⭐ ${newScore} Pts`;
  }
}

function handleWelfareChange(newWelfare) {
  const welfareLabel = document.getElementById('hudAquariumWelfare');
  if (welfareLabel) {
    welfareLabel.textContent = `💚 Acuario: ${newWelfare}%`;
  }
  const welfareBar = document.getElementById('hudAquariumWelfareBarFill');
  if (welfareBar) {
    welfareBar.style.width = `${newWelfare}%`;
  }
}

function showFeedbackToast({ isSuccess, title, detail }) {
  const toast = document.getElementById('aquariumFeedbackToast');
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
  const viewport = document.querySelector('#screen-game-aquarium .aquarium-game-viewport');
  if (viewport) viewport.dataset.selectedTool = toolId || '';
  const toolButtons = document.querySelectorAll('.aquarium-tool-btn');
  toolButtons.forEach((btn) => {
    const isMatch = btn.getAttribute('data-tool') === toolId;
    btn.classList.toggle('selected', isMatch);
    btn.classList.toggle('active', isMatch);
    btn.setAttribute('aria-pressed', isMatch ? 'true' : 'false');
  });

  if (toolId && AQUARIUM_TOOLS[toolId]) {
    const toolObj = AQUARIUM_TOOLS[toolId];
    const instructionEl = document.getElementById('hudAquariumInstruction');
    if (instructionEl && aquariumGame?.state === STATES.EXECUTING_ORDERS) {
      const currentTarget = aquariumGame.targetOrders[aquariumGame.currentStepIndex];
      const spName = currentTarget ? AQUARIUM_SPECIES[currentTarget.species]?.name : 'el recinto';
      instructionEl.innerHTML = `🛠️ <b>${toolObj.name} lista:</b> Ahora toca <b>${spName}</b> en el acuario para ${toolObj.actionName.toLowerCase()}.`;
    }
  }

  if (meta.promptSelect) {
    const expectedToolObj = meta.expectedTool ? AQUARIUM_TOOLS[meta.expectedTool] : null;
    const detail = expectedToolObj
      ? `Selecciona primero ${expectedToolObj.name} en la bandeja inferior y luego toca el recinto.`
      : 'Toca la herramienta correspondiente en la bandeja inferior antes de atender el hábitat marino.';
    showFeedbackToast({
      isSuccess: false,
      title: 'Elige tu herramienta de biólogo marino primero',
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

function handleOrdersChange({ orders, isAlarm, activeStepIndex, mission }) {
  if (aquariumCanvasEngine) {
    aquariumCanvasEngine.setGameState({
      orders: orders || [],
      currentStepIndex: activeStepIndex || 0,
      alarmActive: Boolean(isAlarm)
    });
  }
  renderOrdersOrMissionBoard({
    orders: orders || [],
    activeStepIndex: activeStepIndex || 0,
    mission: mission || (aquariumGame ? aquariumGame.getMissionState() : null)
  });
  syncEnclosureStatesToView();
  updateHUD();
}

function renderOrdersOrMissionBoard({ orders, activeStepIndex, mission }) {
  const container = document.getElementById('aquariumOrdersContainer');
  if (!container) return;

  const boardLabel = document.querySelector('.aquarium-orders-board .orders-board-label');
  if (boardLabel) {
    if (mission) {
      boardLabel.innerHTML = `<span>🎯</span><span>Misión 1:</span>`;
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
        pill.innerHTML = `
          <span class="order-step-num">${stepBadge}</span>
          <span class="order-tool-emoji">${ms.toolEmoji}</span>
          <span class="order-text">${ms.title}</span>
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
    pill.innerHTML = `
      <span class="order-step-num">${isCompleted ? '✔' : ord.step}</span>
      <span class="order-tool-emoji">${ord.toolEmoji}</span>
      <span class="order-arrow">➔</span>
      <span class="order-species-emoji">${ord.speciesEmoji}</span>
      <span class="order-text">${ord.actionName ? `${ord.actionName} · ${ord.speciesName}` : ord.speciesName}</span>
    `;
    container.appendChild(pill);
  });
}

function updateSpeciesTanksStatus(orders, activeStepIndex, enclosures = {}) {
  const currentTarget = orders[activeStepIndex];
  const speciesCards = document.querySelectorAll('.aquarium-species-card');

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
  const viewport = document.querySelector('#screen-game-aquarium .aquarium-game-viewport');
  if (viewport) {
    viewport.classList.add('alarm-active');
    scheduleUITimeout(() => viewport.classList.remove('alarm-active'), 2300);
  }
  const alarmBanner = document.getElementById('aquariumAlarmBanner');
  if (alarmBanner) {
    alarmBanner.classList.add('show', 'ringing');
    const msgEl = document.getElementById('aquariumAlarmText');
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
  const viewport = document.querySelector('#screen-game-aquarium .aquarium-game-viewport');
  if (viewport) {
    viewport.dataset.aquariumState = state;
    // Mantener visible el tablero de misión/órdenes tanto en previsualización como en ejecución
    viewport.classList.toggle(
      'orders-visible',
      state === STATES.PREVIEW_ORDERS || state === STATES.ALARM_UPDATE || state === STATES.EXECUTING_ORDERS
    );
    viewport.classList.toggle('care-active', state === STATES.EXECUTING_ORDERS);
  }

  syncEnclosureStatesToView();
  updateHUD();

  const instructionEl = document.getElementById('hudAquariumInstruction');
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
  const { outcome, isSuccess, speciesName, usedTool, formativeGuidance } = trialResult;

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
    ? document.querySelector(`.aquarium-species-card[data-species="${trialResult.speciesId}"]`)
    : null;
  if (targetCard) {
    targetCard.classList.add(isSuccess ? 'care-success' : 'care-mistake');
    scheduleUITimeout(() => targetCard.classList.remove('care-success', 'care-mistake'), 1400);
  }

  const viewport = document.querySelector('#screen-game-aquarium .aquarium-game-viewport');
  if (viewport && isSuccess) {
    viewport.classList.add('world-care-success');
    scheduleUITimeout(() => viewport.classList.remove('world-care-success'), 1400);
  }

  const toast = document.getElementById('aquariumFeedbackToast');
  if (toast) {
    toast.className = 'aquarium-feedback-toast show';

    if (isSuccess) {
      toast.classList.add('success');
      const toolObj = AQUARIUM_TOOLS[usedTool] || {};
      const detailText = formativeGuidance
        || (speciesName
          ? `${speciesName} recibió ${toolObj.name || 'su atención'}. (+15 Pts)`
          : '¡Tarea completada con éxito! (+15 Pts)');

      toast.innerHTML = `
        <span style="font-size: 26px;">🎉</span>
        <div>
          <b>¡Excelente Cuidado del Acuario!</b>
          <div style="font-size: 13px;">${detailText}</div>
        </div>
      `;
      if (typeof window !== 'undefined' && window.audioEngine && typeof window.audioEngine.playAquariumSuccess === 'function') {
        window.audioEngine.playAquariumSuccess();
      }
    } else {
      toast.classList.add('gentle-error');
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

      toast.innerHTML = `
        <span style="font-size: 26px;">💚</span>
        <div>
          <b>Orientación de Biólogo Marino:</b>
          <div style="font-size: 13px;">${msg}</div>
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

  // Registrar en TelemetryEngine y persistir en StorageRepository (solo ensayos cognitivos reales)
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
          score: trialResult.score,
          welfare: trialResult.welfare,
          roundsWon: trialResult.roundsWon,
          missionId: trialResult.missionId || null,
          microStepId: trialResult.microStepId || null,
          rejectionReason: trialResult.rejectionReason || null
        }
      });
      window.StorageRepository.saveEvent(trialEvent);
    }
  }
}

function handlePhaseComplete({ phase, score, starsWon, welfare, missionId, missionTitle }) {
  if (typeof window !== 'undefined' && window.audioEngine && typeof window.audioEngine.playVictoryFanfare === 'function') {
    window.audioEngine.playVictoryFanfare();
  }

  if (typeof window !== 'undefined' && window.sessionState && typeof window.sessionState.recordAquariumPhaseProgress === 'function') {
    window.sessionState.recordAquariumPhaseProgress(phase, score, {
      welfare,
      starsWon,
      missionId: missionId || null
    });
  }

  const modal = document.getElementById('modalAquariumPhaseComplete');
  const title = document.getElementById('aquariumPhaseCompleteTitle');
  const subtitle = document.getElementById('aquariumPhaseCompleteSubtitle');
  const scoreBadge = document.getElementById('aquariumPhaseCompleteScore');
  const welfareBadge = document.getElementById('aquariumPhaseCompleteWelfare');

  if (title) {
    title.textContent = missionId
      ? `🎉 ¡Misión del Nivel ${phase} Completada!`
      : `¡Fase ${phase} Superada!`;
  }
  if (subtitle) {
    subtitle.textContent = missionTitle
      ? `Completaste "${missionTitle}": el Arrecife de Peces Payaso quedó limpio, alimentado y verificado.`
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

  const modal = document.getElementById('modalAquariumVictory');
  const scoreEl = document.getElementById('aquariumVictoryScore');
  const welfareEl = document.getElementById('aquariumVictoryWelfare');
  if (scoreEl) scoreEl.textContent = `${totalScore} Pts`;
  if (welfareEl) welfareEl.textContent = `${welfare}% Eco-Salud`;

  if (modal) modal.classList.add('show');
}

/**
 * Renderiza las tarjetas accesibles de especies activas y las sincroniza con las coordenadas del Canvas.
 */
function renderSpeciesGrid() {
  const grid = document.getElementById('aquariumSpeciesGrid');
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

/**
 * Renderiza la bandeja ergonómica de herramientas disponibles.
 * Permite tanto elegir herramienta antes de tocar el hábitat como aplicarla a un hábitat ya seleccionado.
 */
function renderToolsTray() {
  const tray = document.getElementById('aquariumToolsTray');
  if (!tray || !aquariumGame) return;

  tray.innerHTML = '';
  const { activeTools } = aquariumGame.phaseConfig;

  activeTools.forEach((toolKey) => {
    const tool = AQUARIUM_TOOLS[toolKey];
    if (!tool) return;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'aquarium-tool-btn';
    btn.setAttribute('data-tool', toolKey);
    btn.setAttribute('aria-label', `Herramienta ${tool.name} (${tool.actionName})`);
    btn.setAttribute('aria-pressed', 'false');

    btn.innerHTML = `
      <span class="tool-icon">${tool.emoji}</span>
      <span class="tool-label">${tool.actionName}</span>
    `;

    btn.addEventListener('click', (e) => {
      e.preventDefault();
      if (!aquariumGame || !aquariumGame.isRunning || aquariumGame.isPaused) return;
      if (typeof window !== 'undefined' && window.audioEngine && typeof window.audioEngine.playToolAction === 'function') {
        window.audioEngine.playToolAction();
      }

      aquariumGame.selectTool(toolKey);

      // Si el jugador ya seleccionó un hábitat en el Canvas, desplazar/ejecutar de inmediato sobre él
      if (selectedHabitat) {
        pendingCareTool = toolKey;
        const alreadyThere = (arrivedHabitat === selectedHabitat)
          || (aquariumCanvasEngine && aquariumCanvasEngine.isAtHabitat(selectedHabitat));
        if (alreadyThere) {
          finishCare(selectedHabitat, toolKey);
        } else if (aquariumCanvasEngine) {
          aquariumCanvasEngine.moveToHabitat(selectedHabitat);
        }
      }
    });

    tray.appendChild(btn);
  });
}

/**
 * Inicializa controladores interactivos y modales de la Estación 4 de forma idempotente.
 */
export function initAquariumGameControls(options = {}) {
  extShowScreen = options.showScreen || extShowScreen || null;
  if (controlsInitialized) return;
  controlsInitialized = true;

  const careMenu = document.getElementById('aquariumCareMenu');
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

  // Botón Pausa en HUD
  const btnPause = document.getElementById('btnPauseAquariumGame');
  if (btnPause) {
    btnPause.addEventListener('click', () => {
      pauseAquariumGame();
    });
  }

  // Modal Pausa: Reanudar
  const btnResume = document.getElementById('btnResumeAquariumPause');
  if (btnResume) {
    btnResume.addEventListener('click', () => {
      resumeAquariumGame();
    });
  }

  // Modal Pausa: Reiniciar Fase / Misión
  const btnRestart = document.getElementById('btnRestartAquariumPause');
  if (btnRestart) {
    btnRestart.addEventListener('click', () => {
      const modal = document.getElementById('modalAquariumPause');
      if (modal) modal.classList.remove('show');
      restartAquariumGameSession();
    });
  }

  // Modal Pausa: Salir al Mapa
  const btnExitPause = document.getElementById('btnExitAquariumPauseToMap');
  if (btnExitPause) {
    btnExitPause.addEventListener('click', () => {
      const modal = document.getElementById('modalAquariumPause');
      if (modal) modal.classList.remove('show');
      stopAquariumGameSession();
      if (extShowScreen) extShowScreen('screen-map');
    });
  }

  // Modal Fase / Misión Completa: Avanzar Fase
  const btnNextPhase = document.getElementById('btnNextAquariumPhase');
  if (btnNextPhase) {
    btnNextPhase.addEventListener('click', () => {
      const modal = document.getElementById('modalAquariumPhaseComplete');
      if (modal) modal.classList.remove('show');
      if (aquariumGame) {
        const nextPhase = activeSessionMode.mode === 'mission'
          ? 1
          : Math.min(4, aquariumGame.currentPhase + 1);
        startAquariumGameSession(nextPhase);
      }
    });
  }

  // Modal Fase / Misión Completa: Repetir Misión
  const btnReplayMission = document.getElementById('btnReplayAquariumMission');
  if (btnReplayMission) {
    btnReplayMission.addEventListener('click', () => {
      const modal = document.getElementById('modalAquariumPhaseComplete');
      if (modal) modal.classList.remove('show');
      restartAquariumGameSession();
    });
  }

  // Modal Fase Completa: Salir al Mapa
  const btnPhaseExit = document.getElementById('btnAquariumPhaseExitToMap');
  if (btnPhaseExit) {
    btnPhaseExit.addEventListener('click', () => {
      const modal = document.getElementById('modalAquariumPhaseComplete');
      if (modal) modal.classList.remove('show');
      stopAquariumGameSession();
      if (extShowScreen) extShowScreen('screen-map');
    });
  }

  // Modal Victoria: Regresar al Mapa (soporta ambos IDs: btnAquariumVictoryNext y btnAquariumVictoryReturn)
  ['btnAquariumVictoryNext', 'btnAquariumVictoryReturn'].forEach((btnId) => {
    const btnVictory = document.getElementById(btnId);
    if (btnVictory) {
      btnVictory.addEventListener('click', () => {
        const modal = document.getElementById('modalAquariumVictory');
        if (modal) modal.classList.remove('show');
        stopAquariumGameSession();
        if (extShowScreen) extShowScreen('screen-map');
      });
    }
  });
}

if (typeof window !== "undefined") {
  window.getAquariumGame = getAquariumGame;
  window.getAquariumGameQA = getAquariumGameQA;
  window.getAquariumCanvasEngine = getAquariumCanvasEngine;
  window.startAquariumGameSession = startAquariumGameSession;
  window.startAquariumMissionSession = startAquariumMissionSession;
  window.restartAquariumGameSession = restartAquariumGameSession;
  window.pauseAquariumGame = pauseAquariumGame;
  window.resumeAquariumGame = resumeAquariumGame;
  window.stopAquariumGameSession = stopAquariumGameSession;
}

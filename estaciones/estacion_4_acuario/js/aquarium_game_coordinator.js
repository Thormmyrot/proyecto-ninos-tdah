/**
 * Neuroaventura: AquariumGameCoordinator (Estación 4 - Acuario Marino)
 * Orquestador UI/DOM y puente entre AquariumGameModel, AudioEngine,
 * Navigation, SessionState, StorageRepository y TelemetryEngine.
 *
 * Administra la experiencia táctil infantil del cuidador del acuario:
 * - Tablero interactivo de órdenes y actualización por alarma.
 * - Tanques de especies marinas con touch targets >= 48px.
 * - Bandeja ergonómica de herramientas de cuidado.
 * - Retroalimentación inmediata, cálida y sin ansiedad.
 * - Telemetría AQUARIUM_UPDATING y persistencia por perfil anónimo.
 */

import {
  AquariumGameModel,
  STATES,
  OUTCOMES,
  AQUARIUM_TOOLS,
  AQUARIUM_SPECIES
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

function renderCareCountdown() {
  if (!selectedHabitat || !aquariumGame) return;
  const timers = aquariumGame.getHabitatCare()[selectedHabitat];
  const label = document.querySelector('#aquariumCareMenu .care-menu-timers');
  if (!timers || !label) return;
  label.textContent = `🐟 ${Math.ceil(timers.feedingTimer)}s · 🧽 ${Math.ceil(timers.cleaningTimer)}s · 🩺 ${Math.ceil(timers.healthTimer)}s · 🔧 ${Math.ceil(timers.maintenanceTimer)}s`;
}

function closeCareMenu() {
  const menu = document.getElementById('aquariumCareMenu');
  if (menu) menu.hidden = true;
  selectedHabitat = null;
  arrivedHabitat = null;
  pendingCareTool = null;
  lastCareDisplaySecond = -1;
}

function openCareMenu(speciesId) {
  const menu = document.getElementById('aquariumCareMenu');
  if (!menu || !aquariumGame) return;
  selectedHabitat = speciesId;
  arrivedHabitat = null;
  pendingCareTool = null;
  renderCareCountdown();
  const species = AQUARIUM_SPECIES[speciesId];
  const title = menu.querySelector('.care-menu-title');
  if (title) title.textContent = species ? species.name : 'Hábitat';
  menu.hidden = false;
  const care = aquariumGame.getHabitatCare()[speciesId];
  menu.querySelectorAll('[data-care-tool]').forEach((button) => {
    button.hidden = aquariumGame.state === STATES.EXECUTING_ORDERS
      && !aquariumGame.phaseConfig.activeTools.includes(button.dataset.careTool)
      && !(button.dataset.careTool === 'filter' && care?.maintenanceTimer <= 0);
  });
}

function finishCare(speciesId, toolId) {
  if (!aquariumGame || !aquariumCanvasEngine || !aquariumGame.isRunning || aquariumGame.isPaused) return;
  const clinical = aquariumGame.state === STATES.EXECUTING_ORDERS && toolId !== 'filter';
  aquariumCanvasEngine.setGameState({ selectedTool: toolId });
  if (clinical) {
    aquariumGame.selectTool(toolId);
    aquariumGame.applyToolToSpecies(speciesId);
  } else if (aquariumGame.completeHabitatCare(speciesId, toolId)) {
    aquariumCanvasEngine.triggerCareEffect(speciesId, true, 0);
  }
  aquariumCanvasEngine.setCareNeeds(aquariumGame.getHabitatCare());
  closeCareMenu();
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
 * Inicializa y arranca la sesión del juego de Acuario Marino.
 * @param {number} phase
 */
export function startAquariumGameSession(phase = 1) {
  closeCareMenu();
  if (aquariumGame && !aquariumGame.isDestroyed) {
    aquariumGame.destroy();
  }

  const viewport = document.querySelector('#screen-game-aquarium .aquarium-game-viewport');
  if (viewport) {
    viewport.classList.remove('alarm-active', 'world-care-success', 'orders-visible', 'care-active');
    delete viewport.dataset.selectedTool;
    delete viewport.dataset.aquariumState;
  }
  const alarmBanner = document.getElementById('aquariumAlarmBanner');
  if (alarmBanner) alarmBanner.classList.remove('show', 'ringing');

  aquariumGame = new AquariumGameModel({
    onStateChange: handleStateChange,
    onOrdersChange: handleOrdersChange,
    onAlarm: handleAlarm,
    onSelectedToolChange: handleSelectedToolChange,
    onStepFeedback: handleStepFeedback,
    onPhaseComplete: handlePhaseComplete,
    onVictory: handleVictory,
    onScoreChange: handleScoreChange,
    onWelfareChange: handleWelfareChange
  });

  // Inicializar o reanudar el motor gráfico Canvas 2.5D
  if (typeof document !== 'undefined' && typeof document.getElementById === 'function') {
    const canvasEl = document.getElementById('aquarium-game-canvas');
    if (canvasEl && typeof canvasEl.getContext === 'function') {
      try {
        const rect = canvasEl.parentElement ? canvasEl.parentElement.getBoundingClientRect() : null;
        const w = (rect && rect.width > 0) ? Math.floor(rect.width) : (window.innerWidth || 960);
        const h = (rect && rect.height > 0) ? Math.floor(rect.height) : (window.innerHeight || 540);
        canvasEl.width = w;
        canvasEl.height = h;

        if (!aquariumCanvasEngine) {
          aquariumCanvasEngine = new AquariumCanvasEngine(canvasEl, {
            onHabitatSelect: openCareMenu,
            onGroundTouch: closeCareMenu,
            onHabitatArrive: (speciesId) => {
              arrivedHabitat = speciesId;
              if (pendingCareTool && selectedHabitat === speciesId) finishCare(speciesId, pendingCareTool);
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
            },
            onInstructionChange: ({ title, detail, alarm }) => {
              const instructionEl = document.getElementById('hudAquariumInstruction');
              if (instructionEl) {
                instructionEl.innerHTML = alarm
                  ? `🚨 <b style="color:#fca5a5;">${title}:</b> ${detail}`
                  : `🧭 <b>${title}:</b> ${detail}`;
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
  aquariumGame.setPhase(phase);
  if (aquariumCanvasEngine && aquariumGame.phaseConfig) {
    aquariumCanvasEngine.setSpeciesData(aquariumGame.phaseConfig.species);
    aquariumCanvasEngine.setCareNeeds(aquariumGame.getHabitatCare());
  }
  renderToolsTray();
  renderSpeciesGrid();
  aquariumGame.start();
  updateHUD();
}

export function stopAquariumGameSession() {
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
    aquariumGame.resume();
    updateHUD();
    if (aquariumCanvasEngine) aquariumCanvasEngine.resume();
  }
}

function syncKidProfileHUD() {
  const student = (window.sessionState && window.sessionState.currentStudent)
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

  const phaseBadge = document.getElementById('hudAquariumPhaseBadge');
  if (phaseBadge) {
    phaseBadge.textContent = `${cfg.badge}: ${cfg.name}`;
  }

  const goalProgress = document.getElementById('hudAquariumGoalProgress');
  if (goalProgress) {
    goalProgress.textContent = `📋 Cuidado ${aquariumGame.roundsWon + 1} / ${aquariumGame.roundsGoal}`;
  }

  const stepProgress = document.getElementById('hudAquariumStepProgress');
  if (stepProgress) {
    stepProgress.textContent = `Paso ${aquariumGame.currentStepIndex + 1} / ${aquariumGame.targetOrders.length || cfg.stepsCount}`;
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

function handleSelectedToolChange(toolId, meta = {}) {
  if (aquariumCanvasEngine) {
    aquariumCanvasEngine.setGameState({ selectedTool: toolId });
  }
  const viewport = document.querySelector('#screen-game-aquarium .aquarium-game-viewport');
  if (viewport) viewport.dataset.selectedTool = toolId || '';
  const toolButtons = document.querySelectorAll('.aquarium-tool-btn');
  toolButtons.forEach((btn) => {
    if (btn.getAttribute('data-tool') === toolId) {
      btn.classList.add('selected');
    } else {
      btn.classList.remove('selected');
    }
  });

  if (meta.promptSelect) {
    const toast = document.getElementById('aquariumFeedbackToast');
    if (toast) {
      toast.className = 'aquarium-feedback-toast show gentle-error';
      toast.innerHTML = `
        <span style="font-size: 24px;">💡</span>
        <div>
          <b>Elige tu herramienta primero</b>
          <div style="font-size: 13px;">Toca Pescado, Cepillo, Vitaminas, Aro o Libreta antes de atender el hábitat marino.</div>
        </div>
      `;
      setTimeout(() => toast.classList.remove('show'), 1500);
    }
  }
}

function handleOrdersChange({ orders, isAlarm, activeStepIndex }) {
  if (aquariumCanvasEngine) {
    aquariumCanvasEngine.setGameState({
      orders: orders || [],
      currentStepIndex: activeStepIndex || 0,
      alarmActive: Boolean(isAlarm)
    });
  }
  const container = document.getElementById('aquariumOrdersContainer');
  if (!container) return;

  container.innerHTML = '';
  orders.forEach((ord, idx) => {
    const isCompleted = idx < activeStepIndex;
    const isCurrent = idx === activeStepIndex;

    const pill = document.createElement('div');
    pill.className = `order-pill ${isCompleted ? 'completed' : ''} ${isCurrent ? 'current' : ''}`;
    pill.innerHTML = `
      <span class="order-step-num">${isCompleted ? '✔' : ord.step}</span>
      <span class="order-tool-emoji">${ord.toolEmoji}</span>
      <span class="order-arrow">➔</span>
      <span class="order-species-emoji">${ord.speciesEmoji}</span>
      <span class="order-text">${ord.speciesName}</span>
    `;
    container.appendChild(pill);
  });

  const stepProgress = document.getElementById('hudAquariumStepProgress');
  if (stepProgress) {
    stepProgress.textContent = `Paso ${activeStepIndex + 1} / ${orders.length}`;
  }

  // Actualizar estados visuales en los tanques de especies
  updateSpeciesTanksStatus(orders, activeStepIndex);
}

function updateSpeciesTanksStatus(orders, activeStepIndex) {
  const currentTarget = orders[activeStepIndex];
  const speciesCards = document.querySelectorAll('.aquarium-species-card');

  speciesCards.forEach((card) => {
    const spId = card.getAttribute('data-species');
    const isDistractor = AQUARIUM_SPECIES[spId] ? AQUARIUM_SPECIES[spId].isDistractor : false;
    const statusEl = card.querySelector('.species-status-pill');

    if (isDistractor) {
      if (statusEl) statusEl.textContent = 'Observando 🫧';
      card.classList.remove('target-active', 'completed');
      return;
    }

    const wasCared = orders.some((ord, idx) => idx < activeStepIndex && ord.species === spId);
    const isCurrent = currentTarget && currentTarget.species === spId;

    if (isCurrent) {
      card.classList.add('target-active');
      card.classList.remove('completed');
      if (statusEl) statusEl.textContent = '¡Tu turno! ⭐';
    } else if (wasCared) {
      card.classList.remove('target-active');
      card.classList.add('completed');
      if (statusEl) statusEl.textContent = 'Atendido ✔';
    } else {
      card.classList.remove('target-active', 'completed');
      if (statusEl) statusEl.textContent = 'Esperando';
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
    setTimeout(() => viewport.classList.remove('alarm-active'), 2300);
  }
  const alarmBanner = document.getElementById('aquariumAlarmBanner');
  if (alarmBanner) {
    alarmBanner.classList.add('show', 'ringing');
    const msgEl = document.getElementById('aquariumAlarmText');
    if (msgEl) msgEl.textContent = message;
    setTimeout(() => {
      alarmBanner.classList.remove('show', 'ringing');
    }, 2200);
  }

  if (window.audioEngine && typeof window.audioEngine.playAlarmReorder === 'function') {
    window.audioEngine.playAlarmReorder();
  }
}

function handleStateChange(state, info) {
  if (state === STATES.PREVIEW_ORDERS || state === STATES.ALARM_UPDATE || state === STATES.FEEDBACK) closeCareMenu();
  if (aquariumCanvasEngine) {
    aquariumCanvasEngine.setGameState({ state });
  }
  const viewport = document.querySelector('#screen-game-aquarium .aquarium-game-viewport');
  if (viewport) {
    viewport.dataset.aquariumState = state;
    viewport.classList.toggle('orders-visible', state === STATES.PREVIEW_ORDERS || state === STATES.ALARM_UPDATE);
    viewport.classList.toggle('care-active', state === STATES.EXECUTING_ORDERS);
  }
  const worldMessage = document.getElementById('aquariumWorldMessage');
  if (worldMessage) {
    worldMessage.textContent = state === STATES.PREVIEW_ORDERS
      ? 'Observa los cuidados del acuario en el tablero'
      : state === STATES.EXECUTING_ORDERS
        ? 'Elige una herramienta de acuarista y cuida el hábitat'
        : 'El parque acuario está listo para recibir a los visitantes';
  }
  updateHUD();

  const instructionEl = document.getElementById('hudAquariumInstruction');
  if (!instructionEl) return;

  if (state === STATES.PREPARING) {
    instructionEl.textContent = '🐬 Prepárate para cuidar el oceanario';
  } else if (state === STATES.PREVIEW_ORDERS) {
    instructionEl.textContent = '🧠 Memoriza la secuencia de cuidados';
  } else if (state === STATES.ALARM_UPDATE) {
    instructionEl.textContent = '📢 Megafonía: actualiza la secuencia';
  } else if (state === STATES.EXECUTING_ORDERS) {
    instructionEl.textContent = '🐬 Toca un tanque y elige un cuidado';
  }
}

function handleStepFeedback(trialResult) {
  const toast = document.getElementById('aquariumFeedbackToast');
  const { outcome, isSuccess, speciesName, usedTool, alarmFired } = trialResult;
  if (aquariumCanvasEngine && trialResult.speciesId) {
    aquariumCanvasEngine.triggerCareEffect(trialResult.speciesId, isSuccess);
    if (isSuccess) aquariumGame.completeHabitatCare(trialResult.speciesId, trialResult.usedTool);
  }
  const targetCard = trialResult.speciesId
    ? document.querySelector(`.aquarium-species-card[data-species="${trialResult.speciesId}"]`)
    : null;
  if (targetCard) {
    targetCard.classList.add(isSuccess ? 'care-success' : 'care-mistake');
    setTimeout(() => targetCard.classList.remove('care-success', 'care-mistake'), 1500);
  }
  const viewport = document.querySelector('#screen-game-aquarium .aquarium-game-viewport');
  if (viewport && isSuccess) {
    viewport.classList.add('world-care-success');
    setTimeout(() => viewport.classList.remove('world-care-success'), 1500);
  }

  if (toast) {
    toast.className = 'aquarium-feedback-toast show';

    if (isSuccess) {
      toast.classList.add('success');
      const toolObj = AQUARIUM_TOOLS[usedTool] || {};
      toast.innerHTML = `
        <span style="font-size: 26px;">🎉</span>
        <div>
          <b>¡Excelente Cuidado del Acuario!</b>
          <div style="font-size: 13px;">${speciesName ? `${speciesName} recibió ${toolObj.name || 'su atención'}. (+15 Pts)` : '¡Tarea completada con éxito! (+15 Pts)'}</div>
        </div>
      `;
      if (window.audioEngine && typeof window.audioEngine.playAquariumSuccess === 'function') {
        window.audioEngine.playAquariumSuccess();
      }
    } else {
      toast.classList.add('gentle-error');
      let msg = 'Respira con calma. Intenta de nuevo el pedido.';

      if (outcome === OUTCOMES.UPDATING_ERROR) {
        msg = '📢 ¡Recuerda el aviso por megafonía! Debes seguir el nuevo orden actualizado.';
      } else if (outcome === OUTCOMES.REPETITION) {
        msg = '¡Ese hábitat ya fue atendido en este turno! Continúa con el siguiente.';
      } else if (outcome === OUTCOMES.OMISSION) {
        msg = '¡El tiempo de cuidado expiró! Selecciona la herramienta y el hábitat marino.';
      } else if (outcome === OUTCOMES.INCORRECT) {
        msg = 'Revisa la herramienta y el hábitat solicitado en el tablero de órdenes.';
      }

      toast.innerHTML = `
        <span style="font-size: 26px;">💚</span>
        <div>
          <b>Acuario en Calma:</b>
          <div style="font-size: 13px;">${msg}</div>
        </div>
      `;
      if (window.audioEngine && typeof window.audioEngine.playAquariumGentleMistake === 'function') {
        window.audioEngine.playAquariumGentleMistake();
      }
    }

    setTimeout(() => {
      if (toast) toast.classList.remove('show');
    }, 1400);
  }

  // Registrar en TelemetryEngine y persistir en StorageRepository
  if (window.TelemetryEngine && window.StorageRepository && window.sessionState) {
    if (typeof window.TelemetryEngine.createAquariumTrialEvent === 'function') {
      const trialEvent = window.TelemetryEngine.createAquariumTrialEvent({
        sessionId: window.sessionState.sessionId,
        anonChildId: window.sessionState.currentStudent.id,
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
          roundsWon: trialResult.roundsWon
        }
      });
      window.StorageRepository.saveEvent(trialEvent);
    }
  }
}

function handlePhaseComplete({ phase, score, starsWon, welfare }) {
  if (window.audioEngine && typeof window.audioEngine.playVictoryFanfare === 'function') {
    window.audioEngine.playVictoryFanfare();
  }

  // Persistir progreso de fase en sessionState
  if (window.sessionState && typeof window.sessionState.recordAquariumPhaseProgress === 'function') {
    window.sessionState.recordAquariumPhaseProgress(phase, score, { welfare, starsWon });
  }

  const modal = document.getElementById('modalAquariumPhaseComplete');
  const title = document.getElementById('aquariumPhaseCompleteTitle');
  const subtitle = document.getElementById('aquariumPhaseCompleteSubtitle');
  const scoreBadge = document.getElementById('aquariumPhaseCompleteScore');
  const welfareBadge = document.getElementById('aquariumPhaseCompleteWelfare');

  if (title) title.textContent = `¡Fase ${phase} Superada!`;
  if (subtitle) subtitle.textContent = '¡Has demostrado una memoria de trabajo y flexibilidad marina excelentes!';
  if (scoreBadge) scoreBadge.textContent = `${score} Pts`;
  if (welfareBadge) welfareBadge.textContent = `${welfare}% Eco-Salud`;

  if (modal) modal.classList.add('show');
}

function handleVictory({ totalScore, starsWon, welfare }) {
  if (window.audioEngine && typeof window.audioEngine.playVictoryFanfare === 'function') {
    window.audioEngine.playVictoryFanfare();
  }

  // Registrar victoria de la Estación 4 y completar circuito obligatorio
  if (window.sessionState && typeof window.sessionState.recordGame4Completion === 'function') {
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
  if (welfareEl) welfareEl.textContent = `${welfare}%`;

  if (modal) modal.classList.add('show');
}

/**
 * Renderiza los tanques de especies activas en el acuario.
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
    card.setAttribute('aria-label', `Especie ${sp.name}`);

    card.innerHTML = `
      <div class="species-bubble-anim"></div>
      <div class="species-art species-art-${spKey}" aria-hidden="true"></div>
      <div class="species-name">${sp.name}</div>
      <div class="species-status-pill">Esperando</div>
    `;

    card.addEventListener('click', (e) => {
      e.preventDefault();
      if (window.audioEngine && typeof window.audioEngine.playBubblePop === 'function') {
        window.audioEngine.playBubblePop();
      }
      if (aquariumCanvasEngine) aquariumCanvasEngine.moveToHabitat(spKey);
      openCareMenu(spKey);
    });

    grid.appendChild(card);
  });
}

/**
 * Renderiza la bandeja de herramientas disponibles.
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
    btn.setAttribute('aria-label', `Herramienta ${tool.name}`);

    btn.innerHTML = `
      <span class="tool-icon">${tool.emoji}</span>
      <span class="tool-label">${tool.name}</span>
    `;

    btn.addEventListener('click', (e) => {
      e.preventDefault();
      if (window.audioEngine && typeof window.audioEngine.playToolAction === 'function') {
        window.audioEngine.playToolAction();
      }
      if (aquariumGame) {
        aquariumGame.selectTool(toolKey);
      }
    });

    tray.appendChild(btn);
  });
}

/**
 * Inicializa controladores interactivos y modales de la Estación 4.
 */
export function initAquariumGameControls(options = {}) {
  if (controlsInitialized) return;
  controlsInitialized = true;
  extShowScreen = options.showScreen || null;

  const careMenu = document.getElementById('aquariumCareMenu');
  if (careMenu) {
    careMenu.addEventListener('click', (event) => {
      const button = event.target.closest('[data-care-tool]');
      if (!button || !selectedHabitat) return;
      pendingCareTool = button.dataset.careTool;
      if (arrivedHabitat === selectedHabitat) finishCare(selectedHabitat, pendingCareTool);
      else {
        const title = careMenu.querySelector('.care-menu-title');
        if (title) title.textContent = 'El acuarista va en camino…';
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

  // Modal Pausa: Reiniciar Fase
  const btnRestart = document.getElementById('btnRestartAquariumPause');
  if (btnRestart) {
    btnRestart.addEventListener('click', () => {
      const modal = document.getElementById('modalAquariumPause');
      if (modal) modal.classList.remove('show');
      if (aquariumGame) {
        aquariumGame.setPhase(aquariumGame.currentPhase);
        renderToolsTray();
        renderSpeciesGrid();
        aquariumGame.start();
      }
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

  // Modal Fase Completa: Avanzar Fase
  const btnNextPhase = document.getElementById('btnNextAquariumPhase');
  if (btnNextPhase) {
    btnNextPhase.addEventListener('click', () => {
      const modal = document.getElementById('modalAquariumPhaseComplete');
      if (modal) modal.classList.remove('show');
      if (aquariumGame) {
        const nextPhase = aquariumGame.currentPhase + 1;
        aquariumGame.setPhase(nextPhase);
        renderToolsTray();
        renderSpeciesGrid();
        aquariumGame.start();
      }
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

  // Modal Victoria: Regresar al Mapa (Circuito Completo)
  const btnVictoryNext = document.getElementById('btnAquariumVictoryNext');
  if (btnVictoryNext) {
    btnVictoryNext.addEventListener('click', () => {
      const modal = document.getElementById('modalAquariumVictory');
      if (modal) modal.classList.remove('show');
      stopAquariumGameSession();
      if (extShowScreen) extShowScreen('screen-map');
    });
  }
}

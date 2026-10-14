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
            onSpeciesTouch: (speciesId) => {
              if (aquariumGame) aquariumGame.applyToolToSpecies(speciesId);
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
  }
  renderToolsTray();
  renderSpeciesGrid();
  aquariumGame.start();
  updateHUD();
}

export function stopAquariumGameSession() {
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
    : { name: 'Explorador', avatar: '🐠' };

  const avatarEl = document.getElementById('hudKidAvatarAquarium');
  if (avatarEl) avatarEl.textContent = student.avatar || '🐠';

  const nameEl = document.getElementById('hudKidNameAquarium');
  if (nameEl) nameEl.textContent = (student.name || 'EXPLORADOR').toUpperCase();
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
    goalProgress.textContent = `🐠 Ronda ${aquariumGame.roundsWon + 1} / ${aquariumGame.roundsGoal}`;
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
    welfareLabel.textContent = `💚 Bienestar: ${aquariumGame.welfare}%`;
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
    welfareLabel.textContent = `💚 Bienestar: ${newWelfare}%`;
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
          <b>Elige una herramienta primero</b>
          <div style="font-size: 13px;">Toca Alimento, Cepillo, Gotero o Escáner antes de cuidar a la especie.</div>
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
  if (aquariumCanvasEngine) {
    aquariumCanvasEngine.setGameState({ state });
  }
  const viewport = document.querySelector('#screen-game-aquarium .aquarium-game-viewport');
  if (viewport) {
    viewport.dataset.aquariumState = state;
    viewport.classList.toggle('orders-visible', state === STATES.PREVIEW_ORDERS);
    viewport.classList.toggle('care-active', state === STATES.EXECUTING_ORDERS);
  }
  const worldMessage = document.getElementById('aquariumWorldMessage');
  if (worldMessage) {
    worldMessage.textContent = state === STATES.PREVIEW_ORDERS
      ? 'Observa las rutas de cuidado del arrecife'
      : state === STATES.EXECUTING_ORDERS
        ? 'Elige una herramienta y ayuda a quien la necesita'
        : 'El santuario está listo para recibirte';
  }
  updateHUD();

  const instructionEl = document.getElementById('hudAquariumInstruction');
  if (!instructionEl) return;

  if (state === STATES.PREPARING) {
    instructionEl.innerHTML = '🌊 <b>Preparado:</b> El acuario está listo. Observa tus tareas de cuidado.';
  } else if (state === STATES.PREVIEW_ORDERS) {
    instructionEl.innerHTML = '🧠 <b>Memoriza:</b> Revisa las órdenes en el tablero y recuerda el orden.';
  } else if (state === STATES.ALARM_UPDATE) {
    instructionEl.innerHTML = '🚨 <b>¡ALERTA!</b> El orden de prioridad cambió. ¡Actualiza tu plan!';
  } else if (state === STATES.EXECUTING_ORDERS) {
    instructionEl.innerHTML = '🐠 <b>Misión:</b> Toca la <b>herramienta</b> y luego la <b>especie</b> para cuidarla.';
  }
}

function handleStepFeedback(trialResult) {
  const toast = document.getElementById('aquariumFeedbackToast');
  const { outcome, isSuccess, speciesName, usedTool, alarmFired } = trialResult;
  if (aquariumCanvasEngine && trialResult.speciesId) {
    aquariumCanvasEngine.triggerCareEffect(trialResult.speciesId, isSuccess);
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
          <b>¡Excelente Cuidado!</b>
          <div style="font-size: 13px;">${speciesName ? `${speciesName} recibió ${toolObj.name || 'su cuidado'}. (+15 Pts)` : '¡Cuidado completado con éxito! (+15 Pts)'}</div>
        </div>
      `;
      if (window.audioEngine && typeof window.audioEngine.playAquariumSuccess === 'function') {
        window.audioEngine.playAquariumSuccess();
      }
    } else {
      toast.classList.add('gentle-error');
      let msg = 'Respira con calma. Intenta de nuevo la orden.';

      if (outcome === OUTCOMES.UPDATING_ERROR) {
        msg = '🚨 ¡Recuerda la alarma! Debes seguir el orden NUEVO actualizado.';
      } else if (outcome === OUTCOMES.REPETITION) {
        msg = '¡Esa especie ya fue atendida en este turno! Continúa con la siguiente.';
      } else if (outcome === OUTCOMES.OMISSION) {
        msg = '¡El tiempo de cuidado expiró! Recuerda seleccionar herramienta y especie.';
      } else if (outcome === OUTCOMES.INCORRECT) {
        msg = 'Revisa la herramienta y la especie solicitada en el tablero.';
      }

      toast.innerHTML = `
        <span style="font-size: 26px;">💚</span>
        <div>
          <b>Santuario en Calma:</b>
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
      if (aquariumGame) {
        aquariumGame.applyToolToSpecies(spKey);
      }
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

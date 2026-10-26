/**
 * Neuroaventura: RescueGameCoordinator (Estación 3 - Ruta de Rescate)
 * Orquestador UI/DOM y puente entre RescueGameModel, RescueCanvasEngine, AudioEngine,
 * SessionState, StorageRepository y TelemetryEngine.
 *
 * Intervención 02:
 * - Notificaciones rediseñadas en carril lateral izquierdo (rescue-notification-rail)
 *   con pointer-events: none y animación breve (.attention / .attention-stop) que
 *   respeta prefers-reduced-motion: reduce.
 * - Control táctil continuo único en #btnRescueGas (pointerdown + pointerId +
 *   setPointerCapture + pointerup/pointercancel). Eliminado el botón Freno y cualquier
 *   segunda vía de respuesta Stop.
 * - Botones de navegación #btnRescueTurnLeft y #btnRescueTurnRight con estados
 *   disabled / available / pressed activos exclusivamente durante STATES.NAVIGATION.
 * - Panel de ajustes (duración mínima configurable 1 / 3 / 5 min persistida en
 *   neuroaventura_rescue_settings_v1) y Restablecer progreso del niño con confirmación
 *   explícita, preservando Estaciones 1, 2 y 4.
 */

import {
  RescueGameModel,
  STATES,
  OUTCOMES,
  DISCARD_REASONS,
  RESCUE_MISSION_DURATION_CONFIG,
  validateRescueMissionSettings,
  loadRescueMissionSettings,
  saveRescueMissionSettings
} from './rescue_game_model.js';
import { RescueCanvasEngine } from './rescue_canvas_engine.js';

let rescueGame = null;
let rescueCanvasEngine = null;
let extShowScreen = null;
let controlsInitialized = false;

// Estado de captura de puntero y teclado sobre ECO-GAS (único canal experimental evaluado)
let activeGasPointerId = null;
let pointerEventInFlight = false;
let activeGasKeyCode = null;

// Registro de limpieza de listeners y temporizadores UI
let controlCleanups = [];
const activeUiTimers = new Set();
let notificationHideTimer = null;
let notificationAttentionTimer = null;
let hudMissionTicker = null;
const persistedTrialUids = new Set();

function scheduleUiTimeout(fn, ms) {
  const timerId = setTimeout(() => {
    activeUiTimers.delete(timerId);
    fn();
  }, ms);
  activeUiTimers.add(timerId);
  return timerId;
}

function clearAllUiTimers() {
  for (const timerId of activeUiTimers) {
    clearTimeout(timerId);
  }
  activeUiTimers.clear();
  if (notificationHideTimer) {
    clearTimeout(notificationHideTimer);
    notificationHideTimer = null;
  }
  if (notificationAttentionTimer) {
    clearTimeout(notificationAttentionTimer);
    notificationAttentionTimer = null;
  }
  if (hudMissionTicker) {
    clearInterval(hudMissionTicker);
    hudMissionTicker = null;
  }
}

function resetPedalVisualAndPointerState() {
  activeGasPointerId = null;
  pointerEventInFlight = false;
  activeGasKeyCode = null;
  if (typeof document !== 'undefined' && typeof document.getElementById === 'function') {
    const btnGas = document.getElementById('btnRescueGas');
    if (btnGas) btnGas.classList.remove('active', 'is-pressed');
  }
}

function syncNavigationButtonsState(isActive = false) {
  if (typeof document === 'undefined' || typeof document.getElementById !== 'function') return;
  const btnLeft = document.getElementById('btnRescueTurnLeft');
  const btnRight = document.getElementById('btnRescueTurnRight');

  for (const btn of [btnLeft, btnRight]) {
    if (!btn) continue;
    btn.disabled = !isActive;
    btn.setAttribute('aria-disabled', isActive ? 'false' : 'true');
    btn.classList.toggle('is-available', Boolean(isActive));
    btn.classList.toggle('is-disabled', !isActive);
    if (!isActive) {
      btn.classList.remove('is-pressed', 'active');
    }
  }
}

/**
 * Muestra una notificación breve en el carril lateral izquierdo (rescue-notification-rail)
 * sin acumular múltiples mensajes, con pointer-events: none y animación breve .attention.
 */
export function showRescueNotification({
  icon = '🚑',
  title = '',
  message = '',
  tone = 'info',
  isImportant = false,
  isStopAlert = false,
  autoHideMs = 1500
} = {}) {
  if (typeof document === 'undefined' || typeof document.getElementById !== 'function') return;

  const rail = document.getElementById('rescueNotificationRail');
  const toast = document.getElementById('rescueFeedbackToast');
  const targetEl = toast || rail;
  if (!targetEl) return;

  if (notificationHideTimer) {
    clearTimeout(notificationHideTimer);
    notificationHideTimer = null;
  }
  if (notificationAttentionTimer) {
    clearTimeout(notificationAttentionTimer);
    notificationAttentionTimer = null;
  }

  targetEl.classList.remove('success', 'gentle-error', 'stop-alert', 'nav-alert', 'attention', 'attention-stop', 'show');
  if (rail && rail !== targetEl) {
    rail.classList.remove('attention', 'attention-stop', 'is-visible');
  }

  if (tone === 'success') targetEl.classList.add('success');
  else if (tone === 'gentle-error') targetEl.classList.add('gentle-error');
  else if (tone === 'stop-alert') targetEl.classList.add('stop-alert');
  else if (tone === 'nav-alert') targetEl.classList.add('nav-alert');

  targetEl.innerHTML = `
    <span class="rescue-notif-icon" aria-hidden="true">${icon}</span>
    <div class="rescue-notif-body">
      ${title ? `<b class="rescue-notif-title">${title}</b>` : ''}
      <div class="rescue-notif-text">${message}</div>
    </div>
  `;

  targetEl.classList.add('show');
  if (rail && rail !== targetEl) {
    rail.classList.add('is-visible');
  }

  if (isImportant) {
    const attentionTarget = rail || targetEl;
    attentionTarget.classList.add('attention');
    if (isStopAlert) {
      attentionTarget.classList.add('attention-stop');
    }
    notificationAttentionTimer = setTimeout(() => {
      notificationAttentionTimer = null;
      attentionTarget.classList.remove('attention', 'attention-stop');
    }, 420);
  }

  if (autoHideMs > 0) {
    notificationHideTimer = setTimeout(() => {
      notificationHideTimer = null;
      targetEl.classList.remove('show', 'attention', 'attention-stop');
      if (rail && rail !== targetEl) {
        rail.classList.remove('is-visible', 'attention', 'attention-stop');
      }
    }, autoHideMs);
  }
}

export function hideRescueNotification() {
  if (typeof document === 'undefined' || typeof document.getElementById !== 'function') return;
  if (notificationHideTimer) {
    clearTimeout(notificationHideTimer);
    notificationHideTimer = null;
  }
  if (notificationAttentionTimer) {
    clearTimeout(notificationAttentionTimer);
    notificationAttentionTimer = null;
  }
  const rail = document.getElementById('rescueNotificationRail');
  const toast = document.getElementById('rescueFeedbackToast');
  if (toast) toast.classList.remove('show', 'attention', 'attention-stop');
  if (rail) rail.classList.remove('is-visible', 'attention', 'attention-stop');
}

export function getRescueGame() {
  return rescueGame;
}

export function getRescueGameQA() {
  return rescueGame ? rescueGame.qa : null;
}

export function getRescueCanvasEngine() {
  return rescueCanvasEngine;
}

/**
 * Inicializa y arranca la sesión del juego de Ruta de Rescate.
 * @param {number} [level=1]
 * @param {Object} [modelOptions={}] Seams opcionales (clock, rng, scheduler, routeSeed, missionSettings)
 */
export function startRescueGameSession(level = 1, modelOptions = {}) {
  clearAllUiTimers();
  resetPedalVisualAndPointerState();
  syncNavigationButtonsState(false);

  if (rescueGame && !rescueGame.isDestroyed) {
    rescueGame.destroy();
  }

  const persistedSettings = loadRescueMissionSettings();

  rescueGame = new RescueGameModel({
    onStateChange: handleStateChange,
    onSignalChange: handleSignalChange,
    onDrivingStateChange: handleDrivingStateChange,
    onTrialFeedback: handleTrialFeedback,
    onNavigationChange: handleNavigationChange,
    onNavigationResult: handleNavigationResult,
    onRouteSegmentChange: handleRouteSegmentChange,
    onLevelComplete: handleLevelComplete,
    onVictory: handleVictory,
    onScoreChange: handleScoreChange
  }, {
    missionSettings: persistedSettings,
    ...modelOptions
  });

  if (typeof document !== 'undefined' && typeof document.getElementById === 'function') {
    const canvasEl = document.getElementById('rescue-game-canvas');
    if (canvasEl && typeof canvasEl.getContext === 'function') {
      try {
        const rect = canvasEl.parentElement && typeof canvasEl.parentElement.getBoundingClientRect === 'function'
          ? canvasEl.parentElement.getBoundingClientRect()
          : null;
        const w = (rect && rect.width > 0) ? Math.floor(rect.width) : ((typeof window !== 'undefined' && window.innerWidth) || 960);
        const h = (rect && rect.height > 0) ? Math.floor(rect.height) : ((typeof window !== 'undefined' && window.innerHeight) || 540);
        canvasEl.width = w;
        canvasEl.height = h;

        if (!rescueCanvasEngine || rescueCanvasEngine.isDestroyed || rescueCanvasEngine.canvas !== canvasEl) {
          if (rescueCanvasEngine && !rescueCanvasEngine.isDestroyed) {
            rescueCanvasEngine.destroy();
          }
          rescueCanvasEngine = new RescueCanvasEngine(canvasEl, {}, modelOptions);
        }
        rescueCanvasEngine.resize(w, h);
        rescueCanvasEngine.start();
      } catch (err) {
        console.warn('[RescueCanvasEngine] Error iniciando canvas:', err);
      }
    }
  }

  syncKidProfileHUD();

  rescueGame.setLevel(level);
  rescueGame.start();
  updateHUD();

  // Actualizar HUD periódicamente mientras corre en navegador
  if (typeof window !== 'undefined' && typeof setInterval === 'function' && !modelOptions.scheduler) {
    hudMissionTicker = setInterval(() => {
      if (rescueGame && rescueGame.isRunning && !rescueGame.isPaused) {
        updateHUD();
      }
    }, 250);
  }
}

export function stopRescueGameSession(options = {}) {
  clearAllUiTimers();
  resetPedalVisualAndPointerState();
  syncNavigationButtonsState(false);
  hideRescueNotification();

  if (rescueGame && !rescueGame.isDestroyed) {
    rescueGame.stop();
  }
  if (rescueCanvasEngine && !rescueCanvasEngine.isDestroyed) {
    rescueCanvasEngine.stop();
  }
  if (options && options.destroyControls) {
    destroyRescueGameControls();
  }
}

export function destroyRescueGameSession() {
  clearAllUiTimers();
  resetPedalVisualAndPointerState();
  syncNavigationButtonsState(false);
  hideRescueNotification();

  if (rescueGame && !rescueGame.isDestroyed) {
    rescueGame.destroy();
  }
  rescueGame = null;

  if (rescueCanvasEngine && !rescueCanvasEngine.isDestroyed) {
    rescueCanvasEngine.destroy();
  }
  rescueCanvasEngine = null;

  destroyRescueGameControls();
}

export function pauseRescueGame(options = {}) {
  resetPedalVisualAndPointerState();
  if (rescueGame && rescueGame.isRunning && !rescueGame.isPaused) {
    rescueGame.pause({ supervisor: false, ...options });
    if (!options.silentModal && typeof document !== 'undefined' && typeof document.getElementById === 'function') {
      const pauseModal = document.getElementById('modalRescuePause');
      if (pauseModal) pauseModal.classList.add('show');
    }
    if (rescueCanvasEngine) rescueCanvasEngine.pause();
    updateHUD();
  }
}

export function resumeRescueGame() {
  resetPedalVisualAndPointerState();
  if (typeof document !== 'undefined' && typeof document.getElementById === 'function') {
    const pauseModal = document.getElementById('modalRescuePause');
    if (pauseModal) pauseModal.classList.remove('show');
  }
  if (rescueGame && rescueGame.isPaused) {
    rescueGame.setOverlayOpen(false);
    rescueGame.resume();
    updateHUD();
    if (rescueCanvasEngine) rescueCanvasEngine.resume();
  }
}

/**
 * Abre el Panel de ajustes de Estación 3 pausando limpiamente la misión activa.
 */
export function openRescueSettingsPanel() {
  if (rescueGame && rescueGame.isRunning && !rescueGame.isPaused) {
    pauseRescueGame({ reason: 'SETTINGS_PANEL', silentModal: true });
  }
  if (rescueGame) {
    rescueGame.setOverlayOpen(true);
  }

  const currentSettings = loadRescueMissionSettings();
  if (typeof document !== 'undefined' && typeof document.getElementById === 'function') {
    const pauseModal = document.getElementById('modalRescuePause');
    if (pauseModal) pauseModal.classList.remove('show');

    const in1 = document.getElementById('inputRescueDurationLvl1');
    const in2 = document.getElementById('inputRescueDurationLvl2');
    const in3 = document.getElementById('inputRescueDurationLvl3');
    if (in1) in1.value = String(Math.round(currentSettings.level1DurationMs / 60000));
    if (in2) in2.value = String(Math.round(currentSettings.level2DurationMs / 60000));
    if (in3) in3.value = String(Math.round(currentSettings.level3DurationMs / 60000));

    const confirmBox = document.getElementById('rescueResetConfirmBox');
    if (confirmBox) confirmBox.classList.remove('show');

    const settingsModal = document.getElementById('modalRescueSettings');
    if (settingsModal) settingsModal.classList.add('show');
  }
}

/**
 * Cierra el Panel de ajustes sin alterar retroactivamente la misión en curso.
 */
export function closeRescueSettingsPanel() {
  if (typeof document !== 'undefined' && typeof document.getElementById === 'function') {
    const settingsModal = document.getElementById('modalRescueSettings');
    if (settingsModal) settingsModal.classList.remove('show');
    const confirmBox = document.getElementById('rescueResetConfirmBox');
    if (confirmBox) confirmBox.classList.remove('show');
  }
  if (rescueGame) {
    rescueGame.setOverlayOpen(false);
    if (rescueGame.isPaused) {
      resumeRescueGame();
    }
  }
}

/**
 * Guarda los valores de duración mínima del Panel de ajustes para la siguiente ejecución.
 */
export function saveRescueSettingsFromUI(customSettings = null) {
  let raw = customSettings;
  if (!raw && typeof document !== 'undefined' && typeof document.getElementById === 'function') {
    const in1 = document.getElementById('inputRescueDurationLvl1');
    const in2 = document.getElementById('inputRescueDurationLvl2');
    const in3 = document.getElementById('inputRescueDurationLvl3');
    raw = {
      level1Minutes: in1 ? Number(in1.value) : RESCUE_MISSION_DURATION_CONFIG[1].defaultMinutes,
      level2Minutes: in2 ? Number(in2.value) : RESCUE_MISSION_DURATION_CONFIG[2].defaultMinutes,
      level3Minutes: in3 ? Number(in3.value) : RESCUE_MISSION_DURATION_CONFIG[3].defaultMinutes
    };
  }

  const saved = saveRescueMissionSettings(raw || {});
  if (rescueGame) {
    rescueGame.updateMissionSettingsForNextRun(saved);
  }

  if (typeof document !== 'undefined' && typeof document.getElementById === 'function') {
    const in1 = document.getElementById('inputRescueDurationLvl1');
    const in2 = document.getElementById('inputRescueDurationLvl2');
    const in3 = document.getElementById('inputRescueDurationLvl3');
    if (in1) in1.value = String(Math.round(saved.level1DurationMs / 60000));
    if (in2) in2.value = String(Math.round(saved.level2DurationMs / 60000));
    if (in3) in3.value = String(Math.round(saved.level3DurationMs / 60000));
  }

  showRescueNotification({
    icon: '⚙️',
    title: 'Ajustes guardados',
    message: 'Se aplicarán en la próxima misión.',
    tone: 'info',
    isImportant: false,
    autoHideMs: 1400
  });

  return saved;
}

/**
 * Solicita confirmación explícita antes de restablecer el progreso del niño en Estación 3.
 */
export function requestResetRescueProgress() {
  if (rescueGame) {
    rescueGame.setOverlayOpen(true);
  }
  if (typeof document !== 'undefined' && typeof document.getElementById === 'function') {
    const confirmBox = document.getElementById('rescueResetConfirmBox');
    if (confirmBox) confirmBox.classList.add('show');
  }
}

export function cancelResetRescueProgress() {
  if (typeof document !== 'undefined' && typeof document.getElementById === 'function') {
    const confirmBox = document.getElementById('rescueResetConfirmBox');
    if (confirmBox) confirmBox.classList.remove('show');
  }
}

/**
 * Ejecuta el restablecimiento exclusivo de Estación 3 tras confirmación explícita:
 * 1. Detiene la sesión actual de Estación 3.
 * 2. Borra únicamente el progreso de Estación 3 (preservando Estaciones 1, 2 y 4, telemetría y ajustes).
 * 3. Restablece Estación 3 al Nivel 1.
 * 4. Regresa al mapa.
 */
export function confirmResetRescueProgress() {
  stopRescueGameSession();

  if (typeof window !== 'undefined' && window.sessionState) {
    if (typeof window.sessionState.resetGame3Progress === 'function') {
      window.sessionState.resetGame3Progress();
    } else if (window.sessionState.metrics) {
      const prevStars = Number(window.sessionState.metrics.game3_rescue?.starsWon) || 0;
      window.sessionState.totalStars = Math.max(0, (Number(window.sessionState.totalStars) || 0) - prevStars);
      window.sessionState.metrics.game3_rescue = {
        completed: false,
        rescueAllLevelsCompleted: false,
        currentLevel: 1,
        totalScore: 0,
        starsWon: 0,
        successfulStops: 0,
        commissions: 0,
        anticipations: 0,
        meanSSD: 0,
        levels: {}
      };
      if (typeof window.sessionState.savePersistedState === 'function') {
        window.sessionState.savePersistedState();
      }
    }
  }

  if (rescueGame && !rescueGame.isDestroyed) {
    rescueGame.setOverlayOpen(false);
    rescueGame.setLevel(1);
    rescueGame.resetScore();
  }

  if (typeof document !== 'undefined' && typeof document.getElementById === 'function') {
    ['modalRescueSettings', 'modalRescuePause', 'modalRescueLevelComplete', 'modalRescueVictory', 'rescueResetConfirmBox'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.classList.remove('show');
    });
  }

  updateHUD();

  if (typeof extShowScreen === 'function') {
    extShowScreen('screen-map');
  }

  return true;
}

function syncKidProfileHUD() {
  if (typeof document === 'undefined' || typeof document.getElementById !== 'function') return;
  const student = (typeof window !== 'undefined' && window.sessionState && window.sessionState.currentStudent)
    ? window.sessionState.currentStudent
    : { name: 'Explorador', avatar: '🚑' };

  const avatarEl = document.getElementById('hudKidAvatarRescue');
  if (avatarEl) avatarEl.textContent = student.avatar || '🚑';

  const nameEl = document.getElementById('hudKidNameRescue');
  if (nameEl) nameEl.textContent = (student.name || 'EXPLORADOR').toUpperCase();
}

function formatDurationClock(ms) {
  const totalSec = Math.max(0, Math.ceil(Number(ms || 0) / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
}

function updateHUD() {
  if (!rescueGame || typeof document === 'undefined' || typeof document.getElementById !== 'function') return;
  const cfg = rescueGame.levelConfig;

  const levelBadge = document.getElementById('hudRescueLevelBadge');
  if (levelBadge) {
    levelBadge.textContent = `${cfg.badge}: ${cfg.name}`;
  }

  const goalProgress = document.getElementById('hudRescueGoalProgress');
  if (goalProgress) {
    const elapsed = rescueGame.getActiveMissionElapsedMs();
    const remaining = Math.max(0, rescueGame.missionDurationMs - elapsed);
    goalProgress.textContent = `⏱️ Misión ${formatDurationClock(remaining)} · Tramo ${rescueGame.roundsWon + 1}`;
  }

  const scoreEl = document.getElementById('hudRescueScore');
  if (scoreEl) {
    scoreEl.textContent = `⭐ ${rescueGame.score} Pts`;
  }

  const energyEl = document.getElementById('hudRescueEnergy');
  if (energyEl) {
    energyEl.textContent = `🔋 Eco-Energía: ${rescueGame.energy}%`;
  }
}

function handleScoreChange(newScore) {
  if (typeof document === 'undefined' || typeof document.getElementById !== 'function') return;
  const scoreEl = document.getElementById('hudRescueScore');
  if (scoreEl) {
    scoreEl.textContent = `⭐ ${newScore} Pts`;
  }
}

function handleDrivingStateChange({ isDriving, speed }) {
  if (rescueCanvasEngine) {
    rescueCanvasEngine.setDrivingState({ isDriving, speed });
  }

  if (typeof document === 'undefined' || typeof document.getElementById !== 'function') return;

  const road = document.getElementById('rescueRoadContainer');
  const vehicle = document.getElementById('rescueVehicle');
  const viewport = typeof document.querySelector === 'function'
    ? document.querySelector('#screen-game-rescue .rescue-game-viewport')
    : null;
  if (road) {
    road.classList.toggle('driving', Boolean(isDriving));
  }
  if (vehicle) vehicle.classList.toggle('driving', Boolean(isDriving));
  if (viewport) viewport.classList.toggle('is-driving', Boolean(isDriving));

  const speedBadge = document.getElementById('hudRescueSpeed');
  if (speedBadge) {
    speedBadge.textContent = isDriving ? `⚡ ${speed} km/h` : '⚡ 0 km/h';
  }

  if (!isDriving) {
    const btnGas = document.getElementById('btnRescueGas');
    if (btnGas && activeGasPointerId === null && activeGasKeyCode === null) {
      btnGas.classList.remove('active', 'is-pressed');
    }
  }

  if (isDriving && typeof window !== 'undefined' && window.audioEngine && typeof window.audioEngine.playEngineHum === 'function') {
    window.audioEngine.playEngineHum();
  }
}

function handleSignalChange({ signalType, obstacle, text }) {
  if (rescueCanvasEngine) {
    rescueCanvasEngine.setSignalState({ signalType, obstacle, text });
  }

  if (typeof document === 'undefined' || typeof document.getElementById !== 'function') return;

  const light = document.getElementById('rescueSignalLight');
  const signalLabel = document.getElementById('rescueSignalText');
  const obstacleSprite = document.getElementById('rescueObstacleSprite');
  const viewport = typeof document.querySelector === 'function'
    ? document.querySelector('#screen-game-rescue .rescue-game-viewport')
    : null;

  if (viewport) viewport.classList.toggle('is-stop-signal', signalType === 'STOP');

  if (light) {
    if (signalType === 'STOP') {
      light.classList.add('red');
      light.classList.remove('green');
    } else if (signalType === 'GO') {
      light.classList.add('green');
      light.classList.remove('red');
    } else {
      light.classList.remove('red', 'green');
    }
  }

  if (signalLabel) {
    signalLabel.textContent = text || '';
    signalLabel.style.color = signalType === 'STOP' ? '#f43f5e' : (signalType === 'GO' ? '#34d399' : '#f8fafc');
  }

  if (obstacleSprite) {
    if (obstacle) {
      obstacleSprite.textContent = obstacle.emoji || '🐢';
      obstacleSprite.setAttribute('title', obstacle.name);
      obstacleSprite.classList.add('visible', 'crossing');
    } else {
      obstacleSprite.textContent = '';
      obstacleSprite.classList.remove('visible', 'crossing');
    }
  }

  if (signalType === 'STOP') {
    showRescueNotification({
      icon: obstacle ? (obstacle.emoji || '🛑') : '🛑',
      title: '¡ALTO EN LA RUTA!',
      message: obstacle ? `¡${obstacle.name}! Suelta ECO-GAS.` : '¡Luz roja! Suelta ECO-GAS.',
      tone: 'stop-alert',
      isImportant: true,
      isStopAlert: true,
      autoHideMs: 1100
    });
    if (typeof window !== 'undefined' && window.audioEngine && typeof window.audioEngine.playStopSignalAlert === 'function') {
      window.audioEngine.playStopSignalAlert();
    }
  }
}

function handleRouteSegmentChange(segment) {
  if (rescueCanvasEngine) {
    rescueCanvasEngine.setRouteSegment(segment);
  }
}

function handleNavigationChange(navPayload = {}) {
  const isActive = Boolean(navPayload.isActive);
  syncNavigationButtonsState(isActive);

  if (rescueCanvasEngine) {
    rescueCanvasEngine.setNavigationState(navPayload);
  }

  if (isActive && navPayload.segment) {
    const isRight = navPayload.correctDirection === 'RIGHT';
    showRescueNotification({
      icon: isRight ? '➡️' : '⬅️',
      title: 'Decisión de ruta',
      message: isRight ? 'Toca GIRAR DERECHA' : 'Toca GIRAR IZQUIERDA',
      tone: 'nav-alert',
      isImportant: true,
      isStopAlert: false,
      autoHideMs: 2400
    });
  }
}

function handleNavigationResult(navResult) {
  if (!navResult) return;
  syncNavigationButtonsState(false);

  if (rescueCanvasEngine) {
    rescueCanvasEngine.triggerTurnAnimation(navResult.chosenDirection, navResult.isCorrect);
  }

  if (typeof window !== 'undefined' && window.audioEngine) {
    if (navResult.isCorrect && typeof window.audioEngine.playSequenceStep === 'function') {
      window.audioEngine.playSequenceStep();
    } else if (!navResult.isCorrect && typeof window.audioEngine.playMildAlert === 'function') {
      window.audioEngine.playMildAlert();
    }
  }

  showRescueNotification({
    icon: navResult.isCorrect ? '🧭' : '🔄',
    title: navResult.isCorrect ? '¡Buen giro!' : 'Ruta corregida',
    message: navResult.message,
    tone: navResult.isCorrect ? 'success' : 'gentle-error',
    isImportant: true,
    isStopAlert: false,
    autoHideMs: 1200
  });
}

function handleStateChange(state, info) {
  updateHUD();

  if (state === STATES.PREPARING) {
    resetPedalVisualAndPointerState();
    syncNavigationButtonsState(false);
    if (rescueCanvasEngine) {
      rescueCanvasEngine.setSignalState({ signalType: 'PREPARING', obstacle: null, text: 'PREPARADO' });
      rescueCanvasEngine.setDrivingState({ isDriving: false, speed: 0 });
    }
  } else if (state !== STATES.NAVIGATION) {
    syncNavigationButtonsState(false);
  }

  if (typeof document === 'undefined' || typeof document.getElementById !== 'function') return;

  const instructionEl = document.getElementById('hudRescueInstruction');
  const worldStatus = document.getElementById('rescueWorldStatus');
  const light = document.getElementById('rescueSignalLight');
  const signalLabel = document.getElementById('rescueSignalText');
  const obstacleSprite = document.getElementById('rescueObstacleSprite');
  const viewport = typeof document.querySelector === 'function'
    ? document.querySelector('#screen-game-rescue .rescue-game-viewport')
    : null;

  if (state === STATES.PREPARING) {
    if (viewport) viewport.classList.remove('is-stop-signal', 'is-driving');
    if (light) light.classList.remove('red', 'green');
    if (signalLabel) {
      signalLabel.textContent = 'PREPARADO';
      signalLabel.style.color = '#f8fafc';
    }
    if (obstacleSprite) {
      obstacleSprite.textContent = '';
      obstacleSprite.classList.remove('visible', 'crossing');
    }
    if (worldStatus) worldStatus.textContent = 'Espera la luz verde.';
    if (instructionEl) {
      instructionEl.innerHTML = '🚦 <b>Preparado:</b> Espera la luz verde para mantener <b>ECO-GAS</b>.';
    }
  } else if (state === STATES.DRIVING_GO) {
    if (worldStatus) worldStatus.textContent = 'Mantén ECO-GAS para avanzar.';
    if (instructionEl) {
      instructionEl.innerHTML = '⚡ <b>Vía libre:</b> Mantén presionado <b>ECO-GAS</b>.';
    }
  } else if (state === STATES.STOP_SIGNAL) {
    if (worldStatus) worldStatus.textContent = '¡Suelta ECO-GAS ahora!';
    if (instructionEl) {
      instructionEl.innerHTML = '🛑 <b>¡ALTO!</b> Suelta <b>ECO-GAS</b> de inmediato.';
    }
  } else if (state === STATES.NAVIGATION) {
    const dirLabel = info && info.correctDirection === 'RIGHT' ? 'DERECHA ➡️' : '⬅️ IZQUIERDA';
    if (worldStatus) worldStatus.textContent = `Gira a la ${dirLabel}`;
    if (instructionEl) {
      instructionEl.innerHTML = `🧭 <b>Intersección:</b> Elige girar a la <b>${dirLabel}</b>.`;
    }
  } else if (state === STATES.FEEDBACK) {
    resetPedalVisualAndPointerState();
  }
}

function handleTrialFeedback(trialResult) {
  if (!trialResult) return;

  handleDrivingStateChange({ isDriving: false, speed: 0 });
  resetPedalVisualAndPointerState();

  const { outcome, isSuccess, obstacleName, discardReason } = trialResult;

  if (rescueCanvasEngine) {
    if (outcome === OUTCOMES.SUCCESSFUL_STOP) {
      rescueCanvasEngine.triggerBrakeEffect();
      rescueCanvasEngine.triggerSuccessEffect();
    } else if (outcome === OUTCOMES.SUCCESSFUL_GO) {
      rescueCanvasEngine.triggerSuccessEffect();
    } else if (outcome === OUTCOMES.COMMISSION || outcome === OUTCOMES.ANTICIPATION) {
      rescueCanvasEngine.triggerBrakeEffect();
    }
  }

  if (isSuccess) {
    const msg = outcome === OUTCOMES.SUCCESSFUL_STOP
      ? (obstacleName ? `¡Frenaste a tiempo! ${obstacleName} a salvo. (+15)` : '¡Frenado a tiempo! (+15)')
      : '¡Tramo completado con buen ritmo! (+10)';
    showRescueNotification({
      icon: '🎉',
      title: '¡Gran reflejo!',
      message: msg,
      tone: 'success',
      isImportant: true,
      isStopAlert: false,
      autoHideMs: 1350
    });
    if (typeof window !== 'undefined' && window.audioEngine && typeof window.audioEngine.playEmergencyRescueChime === 'function') {
      window.audioEngine.playEmergencyRescueChime();
    }
  } else {
    let title = 'Intento formativo';
    let msg = 'Respira con calma y sigue adelante.';

    if (outcome === OUTCOMES.COMMISSION) {
      title = 'Señal roja superada';
      msg = 'Suelta ECO-GAS apenas veas STOP o fauna.';
    } else if (outcome === OUTCOMES.ANTICIPATION) {
      title = 'Soltaste antes';
      msg = discardReason === DISCARD_REASONS.RELEASED_DURING_GO
        ? 'Mantén ECO-GAS mientras siga en verde.'
        : 'Espera a ver la luz roja antes de soltar.';
    } else if (outcome === OUTCOMES.GO_OMISSION) {
      title = 'Luz verde sin avance';
      msg = 'Mantén presionado ECO-GAS en luz verde.';
    }

    showRescueNotification({
      icon: '🚦',
      title,
      message: msg,
      tone: 'gentle-error',
      isImportant: true,
      isStopAlert: false,
      autoHideMs: 1400
    });
    if (typeof window !== 'undefined' && window.audioEngine && typeof window.audioEngine.playMildAlert === 'function') {
      window.audioEngine.playMildAlert();
    }
  }

  if (typeof document !== 'undefined' && typeof document.getElementById === 'function') {
    const obstacleSprite = document.getElementById('rescueObstacleSprite');
    if (obstacleSprite) {
      obstacleSprite.classList.remove('visible', 'crossing');
    }
  }

  // Registrar ensayo en TelemetryEngine y persistir una única vez en StorageRepository
  if (typeof window !== 'undefined' && window.TelemetryEngine && window.StorageRepository && window.sessionState) {
    const uid = trialResult.trialUid || `${trialResult.level}_${trialResult.trialIndex}_${trialResult.actionTimestamp}`;
    if (!persistedTrialUids.has(uid)) {
      persistedTrialUids.add(uid);

      const trialEvent = window.TelemetryEngine.createRescueTrialEvent({
        sessionId: window.sessionState.sessionId,
        anonChildId: window.sessionState.currentStudent ? window.sessionState.currentStudent.id : 'NINO_01',
        trialIndex: trialResult.trialIndex,
        level: trialResult.level,
        signalType: trialResult.signalType,
        obstacle: trialResult.obstacle,
        ssdMs: trialResult.ssdMs,
        goOnsetTimestamp: trialResult.goOnsetTimestamp,
        stopOnsetTimestamp: trialResult.stopOnsetTimestamp,
        actionTimestamp: trialResult.actionTimestamp,
        action: trialResult.action || (
          outcome === OUTCOMES.SUCCESSFUL_STOP
            ? 'BRAKE'
            : (outcome === OUTCOMES.COMMISSION ? 'GAS_CONTINUE' : 'BRAKE_EARLY')
        ),
        outcome: trialResult.outcome,
        extraContext: {
          responseMode: 'RELEASE_GAS',
          physicalAction: trialResult.physicalAction || 'RELEASE_GAS',
          score: trialResult.score,
          roundsWon: trialResult.roundsWon,
          energy: trialResult.energy,
          levelTrialIndex: trialResult.levelTrialIndex,
          appliedSsdMs: trialResult.ssdMs,
          nextSsdMs: trialResult.nextSsdMs,
          meanSSD: trialResult.meanSSD,
          missionDurationMs: trialResult.missionDurationMs,
          activeMissionElapsedMs: trialResult.activeMissionElapsedMs,
          gasPressTimestamp: trialResult.gasPressTimestamp,
          gasReleaseTimestamp: trialResult.gasReleaseTimestamp,
          goReactionTimeMs: trialResult.goReactionTimeMs,
          holdDurationMs: trialResult.holdDurationMs,
          stopReleaseLatencyMs: trialResult.stopReleaseLatencyMs,
          hadValidGoHold: trialResult.hadValidGoHold,
          discardReason: trialResult.discardReason,
          timingSemantics: 'SOFTWARE_OBSERVED_CLOCK_NOT_FULL_PANEL_LATENCY',
          ssrtNotice: 'MEAN_SSD_IS_NOT_SSRT'
        }
      });

      window.StorageRepository.saveEvent(trialEvent);
    }
  }
}

function handleLevelComplete({ level, score, starsWon, meanSSD, missionDurationMs, activeMissionElapsedMs, levelStats }) {
  if (typeof window !== 'undefined' && window.audioEngine && typeof window.audioEngine.playVictoryFanfare === 'function') {
    window.audioEngine.playVictoryFanfare();
  }

  if (typeof window !== 'undefined' && window.sessionState && typeof window.sessionState.recordRescueLevelProgress === 'function') {
    window.sessionState.recordRescueLevelProgress(level, score, {
      starsWon,
      meanSSD,
      missionDurationMs,
      activeMissionElapsedMs,
      ssdHistory: levelStats ? levelStats.ssdHistory : [],
      successfulStops: levelStats ? levelStats.successfulStops : 0,
      commissions: levelStats ? levelStats.commissions : 0,
      anticipations: levelStats ? levelStats.anticipations : 0
    });
  }

  if (typeof document === 'undefined' || typeof document.getElementById !== 'function') return;

  const modal = document.getElementById('modalRescueLevelComplete');
  const title = document.getElementById('rescueLevelCompleteTitle');
  const subtitle = document.getElementById('rescueLevelCompleteSubtitle');
  const scoreBadge = document.getElementById('rescueLevelCompleteScore');

  if (title) title.textContent = `¡Nivel ${level} Superado!`;
  if (subtitle) subtitle.textContent = '¡Has completado el tiempo de patrulla y protegido la ruta!';
  if (scoreBadge) scoreBadge.textContent = `${score} Pts`;

  if (modal) modal.classList.add('show');
}

function handleVictory({ totalScore, starsWon, successfulStops, commissions, anticipations, meanSSD, levels }) {
  if (typeof window !== 'undefined' && window.audioEngine && typeof window.audioEngine.playVictoryFanfare === 'function') {
    window.audioEngine.playVictoryFanfare();
  }

  if (typeof window !== 'undefined' && window.sessionState && typeof window.sessionState.recordGame3Completion === 'function') {
    window.sessionState.recordGame3Completion({
      score: totalScore,
      starsWon,
      successfulStops,
      commissions,
      anticipations,
      meanSSD,
      level: 3,
      levels
    });
  }

  if (typeof document === 'undefined' || typeof document.getElementById !== 'function') return;

  const modal = document.getElementById('modalRescueVictory');
  const scoreEl = document.getElementById('rescueVictoryScore');
  const stopsEl = document.getElementById('rescueVictoryStops');
  if (scoreEl) scoreEl.textContent = `${totalScore} Pts`;
  if (stopsEl) stopsEl.textContent = `${successfulStops}`;

  if (modal) modal.classList.add('show');
}

function addManagedListener(target, eventName, handler, options) {
  if (!target || typeof target.addEventListener !== 'function') return;
  target.addEventListener(eventName, handler, options);
  controlCleanups.push(() => {
    try {
      target.removeEventListener(eventName, handler, options);
    } catch (_) {}
  });
}

function isRescueScreenActive() {
  if (typeof document === 'undefined' || typeof document.getElementById !== 'function') return true;
  const rescueScreen = document.getElementById('screen-game-rescue');
  return Boolean(rescueScreen && rescueScreen.classList && rescueScreen.classList.contains('active'));
}

/**
 * Desregistra todos los listeners de controles de Estación 3 de forma idempotente.
 */
export function destroyRescueGameControls() {
  clearAllUiTimers();
  resetPedalVisualAndPointerState();
  syncNavigationButtonsState(false);
  for (const cleanup of controlCleanups) {
    cleanup();
  }
  controlCleanups = [];
  controlsInitialized = false;
}

/**
 * Inicializa los controladores de interfaz, el pedal ECO-GAS, los botones de giro
 * y el Panel de ajustes de la Estación 3.
 */
export function initRescueGameControls(options = {}) {
  if (controlsInitialized) {
    destroyRescueGameControls();
  }
  controlsInitialized = true;
  extShowScreen = options.showScreen || null;

  if (typeof document === 'undefined' || typeof document.getElementById !== 'function') return;

  const btnGas = document.getElementById('btnRescueGas');
  const btnTurnLeft = document.getElementById('btnRescueTurnLeft');
  const btnTurnRight = document.getElementById('btnRescueTurnRight');
  const btnPause = document.getElementById('btnPauseRescueGame');
  const btnSettings = document.getElementById('btnOpenRescueSettings');

  // 1. Control táctil continuo único: ECO-GAS (pointerdown + pointerId + setPointerCapture + pointerup/pointercancel)
  if (btnGas) {
    const handleGasPointerDown = (e) => {
      if (e.pointerType === 'mouse' && typeof e.button === 'number' && e.button !== 0) return;
      if (typeof e.preventDefault === 'function') e.preventDefault();
      if (typeof e.stopPropagation === 'function') e.stopPropagation();

      const pid = e.pointerId ?? 1;

      // Impedir que un segundo dedo controle o robe el primer toque
      if (activeGasPointerId !== null || activeGasKeyCode !== null) {
        return;
      }
      if (!rescueGame || !rescueGame.isRunning || rescueGame.isPaused) {
        return;
      }

      //Registrar siempre el pointerId primario para mantener captura incluso si el toque inició antes de verde
      const accepted = rescueGame.pressGas();
      if (!accepted) {
        return;
      }

      activeGasPointerId = pid;
      pointerEventInFlight = false;
      btnGas.classList.add('active', 'is-pressed');

      if (typeof btnGas.setPointerCapture === 'function' && e.pointerId != null) {
        try {
          btnGas.setPointerCapture(e.pointerId);
        } catch (_) {}
      }
    };

    const handleGasPointerUp = (e) => {
      const pid = e.pointerId ?? 1;
      if (activeGasPointerId === null || pid !== activeGasPointerId) return;
      if (pointerEventInFlight) return;
      pointerEventInFlight = true;

      if (typeof e.preventDefault === 'function') e.preventDefault();
      if (typeof e.stopPropagation === 'function') e.stopPropagation();

      const releasedId = activeGasPointerId;
      activeGasPointerId = null;
      btnGas.classList.remove('active', 'is-pressed');

      if (typeof btnGas.releasePointerCapture === 'function' && e.pointerId != null) {
        try {
          if (typeof btnGas.hasPointerCapture !== 'function' || btnGas.hasPointerCapture(releasedId)) {
            btnGas.releasePointerCapture(releasedId);
          }
        } catch (_) {}
      }

      try {
        if (rescueGame) {
          const wasStopSignal = rescueGame.state === STATES.STOP_SIGNAL;
          const resolved = rescueGame.releaseGas();
          if (resolved && wasStopSignal && typeof window !== 'undefined' && window.audioEngine && typeof window.audioEngine.playBrakeGentle === 'function') {
            window.audioEngine.playBrakeGentle();
          }
        }
      } finally {
        pointerEventInFlight = false;
      }
    };

    const handleGasPointerCancel = (e) => {
      const pid = e.pointerId ?? 1;
      if (activeGasPointerId === null || pid !== activeGasPointerId) return;
      if (pointerEventInFlight) return;
      pointerEventInFlight = true;

      if (typeof e.preventDefault === 'function') e.preventDefault();
      if (typeof e.stopPropagation === 'function') e.stopPropagation();

      const cancelledId = activeGasPointerId;
      activeGasPointerId = null;
      btnGas.classList.remove('active', 'is-pressed');

      if (typeof btnGas.releasePointerCapture === 'function' && e.pointerId != null) {
        try {
          if (typeof btnGas.hasPointerCapture !== 'function' || btnGas.hasPointerCapture(cancelledId)) {
            btnGas.releasePointerCapture(cancelledId);
          }
        } catch (_) {}
      }

      try {
        if (rescueGame) {
          rescueGame.interruptHold('POINTER_CANCEL');
        }
      } finally {
        pointerEventInFlight = false;
      }
    };

    const handleGasLostPointerCapture = (e) => {
      const pid = e.pointerId ?? 1;
      if (activeGasPointerId === null || pid !== activeGasPointerId || pointerEventInFlight) return;
      pointerEventInFlight = true;

      activeGasPointerId = null;
      btnGas.classList.remove('active', 'is-pressed');

      try {
        if (rescueGame) {
          rescueGame.interruptHold('LOST_POINTER_CAPTURE');
        }
      } finally {
        pointerEventInFlight = false;
      }
    };

    const handleContextMenu = (e) => {
      if (typeof e.preventDefault === 'function') e.preventDefault();
    };

    addManagedListener(btnGas, 'pointerdown', handleGasPointerDown);
    addManagedListener(btnGas, 'pointerup', handleGasPointerUp);
    addManagedListener(btnGas, 'pointercancel', handleGasPointerCancel);
    addManagedListener(btnGas, 'lostpointercapture', handleGasLostPointerCapture);
    addManagedListener(btnGas, 'contextmenu', handleContextMenu);
  }

  // 2. Botones de giro (GIRAR IZQUIERDA / GIRAR DERECHA): habilitados únicamente en STATES.NAVIGATION
  const bindTurnButton = (btnEl, direction) => {
    if (!btnEl) return;
    const handleTurnDown = (e) => {
      if (e.pointerType === 'mouse' && typeof e.button === 'number' && e.button !== 0) return;
      if (typeof e.preventDefault === 'function') e.preventDefault();
      if (typeof e.stopPropagation === 'function') e.stopPropagation();
      if (!rescueGame || rescueGame.state !== STATES.NAVIGATION || btnEl.disabled) return;

      btnEl.classList.add('is-pressed', 'active');
      scheduleUiTimeout(() => btnEl.classList.remove('is-pressed', 'active'), 180);
      rescueGame.chooseTurnDirection(direction);
    };
    addManagedListener(btnEl, 'pointerdown', handleTurnDown);
  };

  bindTurnButton(btnTurnLeft, 'LEFT');
  bindTurnButton(btnTurnRight, 'RIGHT');
  syncNavigationButtonsState(false);

  // 3. Soporte de teclado (Space / KeyG para Eco-Gas; Flechas Izquierda/Derecha solo durante NAVIGATION)
  if (typeof window !== 'undefined') {
    const handleKeyDown = (e) => {
      if (!isRescueScreenActive()) return;

      if (e.code === 'Space' || e.code === 'KeyG') {
        if (typeof e.preventDefault === 'function') e.preventDefault();
        if (e.repeat || activeGasPointerId !== null || activeGasKeyCode !== null) return;
        if (rescueGame && rescueGame.pressGas()) {
          activeGasKeyCode = e.code;
          if (btnGas) btnGas.classList.add('active', 'is-pressed');
        }
      } else if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        if (!e.repeat && rescueGame && rescueGame.state === STATES.NAVIGATION) {
          if (typeof e.preventDefault === 'function') e.preventDefault();
          rescueGame.chooseTurnDirection('LEFT');
        }
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        if (!e.repeat && rescueGame && rescueGame.state === STATES.NAVIGATION) {
          if (typeof e.preventDefault === 'function') e.preventDefault();
          rescueGame.chooseTurnDirection('RIGHT');
        }
      } else if (e.code === 'KeyP') {
        if (!e.repeat) {
          pauseRescueGame({ reason: 'KEYBOARD_PAUSE' });
        }
      }
    };

    const handleKeyUp = (e) => {
      if (!isRescueScreenActive()) return;

      if (e.code === 'Space' || e.code === 'KeyG') {
        if (activeGasKeyCode === null || e.code !== activeGasKeyCode) return;
        if (typeof e.preventDefault === 'function') e.preventDefault();
        activeGasKeyCode = null;
        if (btnGas) btnGas.classList.remove('active', 'is-pressed');
        if (rescueGame) {
          const wasStopSignal = rescueGame.state === STATES.STOP_SIGNAL;
          const resolved = rescueGame.releaseGas();
          if (resolved && wasStopSignal && typeof window !== 'undefined' && window.audioEngine && typeof window.audioEngine.playBrakeGentle === 'function') {
            window.audioEngine.playBrakeGentle();
          }
        }
      }
    };

    const handleWindowBlur = () => {
      if (!isRescueScreenActive()) return;
      if (rescueGame && rescueGame.isRunning && !rescueGame.isPaused) {
        pauseRescueGame({ reason: 'WINDOW_BLUR' });
      } else {
        resetPedalVisualAndPointerState();
      }
    };

    const handleVisibilityChange = () => {
      if (typeof document !== 'undefined' && document.hidden) {
        if (rescueGame && rescueGame.isRunning && !rescueGame.isPaused) {
          pauseRescueGame({ reason: 'VISIBILITY_HIDDEN' });
        } else {
          resetPedalVisualAndPointerState();
        }
      }
    };

    const handleViewportOrOrientationChange = () => {
      if (!isRescueScreenActive()) return;
      const w = window.innerWidth || 960;
      const h = window.innerHeight || 540;
      if (rescueCanvasEngine && !rescueCanvasEngine.isDestroyed) {
        rescueCanvasEngine.resize(w, h);
      }
      if (h > w && rescueGame && rescueGame.isRunning && !rescueGame.isPaused) {
        pauseRescueGame({ reason: 'ORIENTATION_PORTRAIT' });
      } else if (activeGasPointerId !== null && rescueGame && rescueGame.isRunning && !rescueGame.isPaused) {
        resetPedalVisualAndPointerState();
        rescueGame.interruptHold('ORIENTATION_CHANGE');
      }
    };

    addManagedListener(window, 'keydown', handleKeyDown);
    addManagedListener(window, 'keyup', handleKeyUp);
    addManagedListener(window, 'blur', handleWindowBlur);
    addManagedListener(window, 'orientationchange', handleViewportOrOrientationChange);
    addManagedListener(window, 'resize', handleViewportOrOrientationChange);
    if (typeof document !== 'undefined') {
      addManagedListener(document, 'visibilitychange', handleVisibilityChange);
    }
  }

  // Botón Pausa en HUD
  if (btnPause) {
    addManagedListener(btnPause, 'click', () => {
      pauseRescueGame({ reason: 'HUD_PAUSE_BUTTON' });
    });
  }

  // Botón Panel de ajustes en HUD y en Modal de Pausa
  if (btnSettings) {
    addManagedListener(btnSettings, 'click', () => {
      openRescueSettingsPanel();
    });
  }
  const btnOpenSettingsFromPause = document.getElementById('btnOpenRescueSettingsFromPause');
  if (btnOpenSettingsFromPause) {
    addManagedListener(btnOpenSettingsFromPause, 'click', () => {
      openRescueSettingsPanel();
    });
  }

  // Controles del Panel de ajustes
  const btnSaveSettings = document.getElementById('btnSaveRescueSettings');
  if (btnSaveSettings) {
    addManagedListener(btnSaveSettings, 'click', () => {
      saveRescueSettingsFromUI();
    });
  }

  const btnCloseSettings = document.getElementById('btnCloseRescueSettings');
  if (btnCloseSettings) {
    addManagedListener(btnCloseSettings, 'click', () => {
      closeRescueSettingsPanel();
    });
  }

  // Restablecer progreso del niño (con confirmación explícita)
  const btnRequestReset = document.getElementById('btnRequestResetRescueProgress');
  if (btnRequestReset) {
    addManagedListener(btnRequestReset, 'click', () => {
      requestResetRescueProgress();
    });
  }

  const btnConfirmReset = document.getElementById('btnConfirmResetRescueProgress');
  if (btnConfirmReset) {
    addManagedListener(btnConfirmReset, 'click', () => {
      confirmResetRescueProgress();
    });
  }

  const btnCancelReset = document.getElementById('btnCancelResetRescueProgress');
  if (btnCancelReset) {
    addManagedListener(btnCancelReset, 'click', () => {
      cancelResetRescueProgress();
    });
  }

  // Modal Pausa: Reanudar
  const btnResume = document.getElementById('btnResumeRescuePause');
  if (btnResume) {
    addManagedListener(btnResume, 'click', () => {
      resumeRescueGame();
    });
  }

  // Modal Pausa: Reiniciar Nivel
  const btnRestart = document.getElementById('btnRestartRescuePause');
  if (btnRestart) {
    addManagedListener(btnRestart, 'click', () => {
      const modal = document.getElementById('modalRescuePause');
      if (modal) modal.classList.remove('show');
      resetPedalVisualAndPointerState();
      if (rescueGame) {
        rescueGame.setLevel(rescueGame.currentLevel);
        rescueGame.start();
        updateHUD();
        if (rescueCanvasEngine) rescueCanvasEngine.resume();
      }
    });
  }

  // Modal Pausa: Salir al Mapa
  const btnExitPause = document.getElementById('btnExitRescuePauseToMap');
  if (btnExitPause) {
    addManagedListener(btnExitPause, 'click', () => {
      const modal = document.getElementById('modalRescuePause');
      if (modal) modal.classList.remove('show');
      stopRescueGameSession();
      if (extShowScreen) extShowScreen('screen-map');
    });
  }

  // Modal Nivel Completo: Avanzar de Nivel
  const btnNextLevel = document.getElementById('btnNextRescueLevel');
  if (btnNextLevel) {
    addManagedListener(btnNextLevel, 'click', () => {
      const modal = document.getElementById('modalRescueLevelComplete');
      if (modal) modal.classList.remove('show');
      resetPedalVisualAndPointerState();
      if (rescueGame) {
        const nextLvl = rescueGame.currentLevel + 1;
        rescueGame.setLevel(nextLvl);
        rescueGame.start();
        updateHUD();
      }
    });
  }

  // Modal Nivel Completo: Salir al Mapa
  const btnLevelExit = document.getElementById('btnRescueLevelExitToMap');
  if (btnLevelExit) {
    addManagedListener(btnLevelExit, 'click', () => {
      const modal = document.getElementById('modalRescueLevelComplete');
      if (modal) modal.classList.remove('show');
      stopRescueGameSession();
      if (extShowScreen) extShowScreen('screen-map');
    });
  }

  // Modal Victoria: Regresar al Mapa
  const btnVictoryNext = document.getElementById('btnRescueVictoryNext');
  if (btnVictoryNext) {
    addManagedListener(btnVictoryNext, 'click', () => {
      const modal = document.getElementById('modalRescueVictory');
      if (modal) modal.classList.remove('show');
      stopRescueGameSession();
      if (extShowScreen) extShowScreen('screen-map');
    });
  }
}

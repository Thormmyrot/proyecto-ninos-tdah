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
import { requestPanelAjusteAccess } from './panel_ajuste_gate.js';
import {
  mountDifficultyModeControl,
  buildStation3PresetForMode,
  recordDifficultyAuditEvent
} from './difficulty_profiles.js';

let rescueGame = null;
let rescueCanvasEngine = null;
let extShowScreen = null;
let controlsInitialized = false;
let hasAcceleratedInMission = false;
let ambulanceStretchDeadlineMs = 40000;
const AMBULANCE_STRETCH_TIME_LIMIT_MS = 40000;

// Estado de captura multitáctil simultánea (AVANZAR + IZQUIERDA/DERECHA + FRENAR estilo Mario Kart)
let activeGasPointerId = null;
let pointerEventInFlight = false;
let activeGasKeyCode = null;
let activeBrakePointerId = null;
let activeBrakeKeyCode = null;
let activeSteerPointerId = null;
let activeSteerDirection = null;
let activeSteerKeyCode = null;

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
  activeBrakePointerId = null;
  activeBrakeKeyCode = null;
  activeSteerPointerId = null;
  activeSteerDirection = null;
  activeSteerKeyCode = null;
  if (typeof document !== 'undefined' && typeof document.getElementById === 'function') {
    const btnGas = document.getElementById('btnRescueGas');
    if (btnGas) btnGas.classList.remove('active', 'is-pressed');
    const btnBrake = document.getElementById('btnRescueBrake');
    if (btnBrake) btnBrake.classList.remove('active', 'is-pressed', 'is-stop-alert');
    const btnLeft = document.getElementById('btnRescueTurnLeft');
    if (btnLeft) btnLeft.classList.remove('active', 'is-pressed', 'is-recommended-turn');
    const btnRight = document.getElementById('btnRescueTurnRight');
    if (btnRight) btnRight.classList.remove('active', 'is-pressed', 'is-recommended-turn');
    const steerKnob = document.getElementById('rescueSteerKnob');
    if (steerKnob) steerKnob.style.transform = 'translate(-50%, -50%)';
  }
  if (rescueCanvasEngine) {
    rescueCanvasEngine.setSteerInput(null, false);
  }
}

function syncNavigationButtonsState(isActive = false) {
  if (typeof document === 'undefined' || typeof document.getElementById !== 'function') return;
  const btnLeft = document.getElementById('btnRescueTurnLeft');
  const btnRight = document.getElementById('btnRescueTurnRight');
  const isContinuous = Boolean(
    rescueGame &&
    rescueGame.continuousCircuitMode &&
    rescueGame.isRunning &&
    !rescueGame.isPaused
  );
  const enableButtons = Boolean(isActive || isContinuous);
  const segDir = rescueGame && rescueGame.currentRouteSegment
    ? rescueGame.currentRouteSegment.correctDirection
    : null;
  const turnPending = Boolean(rescueGame && !rescueGame.segmentTurnCompleted && segDir);

  for (const [btn, dir] of [[btnLeft, 'LEFT'], [btnRight, 'RIGHT']]) {
    if (!btn) continue;
    btn.disabled = !enableButtons;
    btn.setAttribute('aria-disabled', enableButtons ? 'false' : 'true');
    btn.classList.toggle('is-available', enableButtons);
    btn.classList.toggle('is-disabled', !enableButtons);
    btn.classList.toggle('is-recommended-turn', Boolean(enableButtons && turnPending && segDir === dir));
    if (!enableButtons) {
      btn.classList.remove('is-pressed', 'active', 'is-recommended-turn');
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
export function startRescueGameSession(level = null, modelOptions = {}) {
  clearAllUiTimers();
  resetPedalVisualAndPointerState();
  syncNavigationButtonsState(false);

  const resolvedLevel = (level === null || level === undefined)
    ? ((typeof window !== 'undefined' && window.sessionState?.getStationLastLevel)
      ? window.sessionState.getStationLastLevel(3)
      : 1)
    : Math.max(1, Math.min(3, Number(level) || 1));
  level = resolvedLevel;
  if (typeof window !== 'undefined' && window.sessionState?.setStationLastLevel) {
    window.sessionState.setStationLastLevel(3, level);
  }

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
    onTurnRequiredWarning: handleTurnRequiredWarning,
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
  hasAcceleratedInMission = false;
  ambulanceStretchDeadlineMs = AMBULANCE_STRETCH_TIME_LIMIT_MS;
  if (rescueCanvasEngine) {
    rescueCanvasEngine.setRouteContext({
      routeSequence: rescueGame.routeSequence,
      routeSegmentIndex: rescueGame.routeSegmentIndex,
      missionRemainingSec: Math.ceil(ambulanceStretchDeadlineMs / 1000),
      hasStartedAccelerating: false
    });
  }
  updateHUD();

  // Actualizar HUD y temporizador de emergencia de ambulancia mientras corre en navegador
  if (typeof window !== 'undefined' && typeof setInterval === 'function' && !modelOptions.scheduler) {
    hudMissionTicker = setInterval(() => {
      if (rescueGame && rescueGame.isRunning && !rescueGame.isPaused && !rescueGame.isOverlayOpen) {
        if (hasAcceleratedInMission && (rescueGame.state === STATES.DRIVING_GO || rescueGame.state === STATES.STOP_SIGNAL)) {
          ambulanceStretchDeadlineMs = Math.max(0, ambulanceStretchDeadlineMs - 250);
          if (ambulanceStretchDeadlineMs <= 0) {
            handleRescueMissionTimeout();
            return;
          }
        }
        updateHUD();
      }
    }, 250);
  }
}

function handleRescueMissionTimeout() {
  resetPedalVisualAndPointerState();
  if (rescueGame && rescueGame.isRunning && !rescueGame.isPaused) {
    rescueGame.pause({ reason: 'MISSION_TIMEOUT', supervisor: false });
  }
  if (rescueCanvasEngine) {
    rescueCanvasEngine.pause();
  }
  if (typeof window !== 'undefined' && window.audioEngine && typeof window.audioEngine.playMildAlert === 'function') {
    window.audioEngine.playMildAlert();
  }
  if (typeof document !== 'undefined' && typeof document.getElementById === 'function') {
    const timeoutModal = document.getElementById('modalRescueTimeout');
    if (timeoutModal) {
      timeoutModal.classList.add('show');
    } else {
      showRescueNotification({
        icon: '⏳',
        title: '¡Tiempo agotado!',
        message: 'No llegaste al objetivo a tiempo. Reiniciando tramo...',
        tone: 'gentle-error',
        isImportant: true,
        autoHideMs: 2200
      });
      hasAcceleratedInMission = false;
      ambulanceStretchDeadlineMs = AMBULANCE_STRETCH_TIME_LIMIT_MS;
      if (rescueGame) {
        rescueGame.setLevel(rescueGame.currentLevel);
        rescueGame.start();
        if (rescueCanvasEngine) rescueCanvasEngine.resume();
      }
    }
  }
  updateHUD();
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
    const inSpeed = document.getElementById('inputRescueSpeedMult');
    const inStopProb = document.getElementById('inputRescueStopProb');
    const inStopWin = document.getElementById('inputRescueStopWindow');
    if (in1) in1.value = String(Number((currentSettings.level1DurationMs / 60000).toFixed(1)));
    if (in2) in2.value = String(Number((currentSettings.level2DurationMs / 60000).toFixed(1)));
    if (in3) in3.value = String(Number((currentSettings.level3DurationMs / 60000).toFixed(1)));
    if (inSpeed) inSpeed.value = String(currentSettings.speedMultiplier ?? 1.0);
    if (inStopProb) inStopProb.value = String(Math.round((currentSettings.stopProbability ?? 0.50) * 100));
    if (inStopWin) inStopWin.value = String(currentSettings.stopWindowMs ?? 900);
    if (typeof document.querySelectorAll === 'function') {
      document.querySelectorAll('#modalRescueSettings .paired-range-slider').forEach((slider) => {
        const targetId = slider.getAttribute('data-pair-target');
        const targetEl = targetId ? document.getElementById(targetId) : null;
        if (targetEl) slider.value = targetEl.value;
      });
    }

    const confirmBox = document.getElementById('rescueResetConfirmBox');
    if (confirmBox) confirmBox.classList.remove('show');

    const settingsModal = document.getElementById('modalRescueSettings');
    if (settingsModal) settingsModal.classList.add('show');
    if (typeof document.querySelectorAll === 'function') {
      const activeLvl = Math.max(1, Math.min(3, Number(rescueGame?.currentLevel || window.sessionState?.getStationLastLevel?.(3) || 1)));
      document.querySelectorAll('[data-station3-play-level]').forEach((btn) => {
        btn.classList.toggle('active', parseInt(btn.getAttribute('data-station3-play-level'), 10) === activeLvl);
      });
    }
    const diffHost = document.getElementById('difficultyHostStation3');
    if (diffHost && typeof diffHost.__syncDifficultyModeUI === 'function') {
      diffHost.__syncDifficultyModeUI(window.sessionState?.getStationDifficultyMode?.(3) || 'normal');
    }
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
    const inSpeed = document.getElementById('inputRescueSpeedMult');
    const inStopProb = document.getElementById('inputRescueStopProb');
    const inStopWin = document.getElementById('inputRescueStopWindow');
    raw = {
      level1Minutes: in1 ? Number(in1.value) : RESCUE_MISSION_DURATION_CONFIG[1].defaultMinutes,
      level2Minutes: in2 ? Number(in2.value) : RESCUE_MISSION_DURATION_CONFIG[2].defaultMinutes,
      level3Minutes: in3 ? Number(in3.value) : RESCUE_MISSION_DURATION_CONFIG[3].defaultMinutes,
      speedMultiplier: inSpeed ? Number(inSpeed.value) : 1.0,
      stopProbability: inStopProb ? (Number(inStopProb.value) / 100) : null,
      stopWindowMs: inStopWin ? Number(inStopWin.value) : null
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
    const inSpeed = document.getElementById('inputRescueSpeedMult');
    const inStopProb = document.getElementById('inputRescueStopProb');
    const inStopWin = document.getElementById('inputRescueStopWindow');
    if (in1) in1.value = String(Number((saved.level1DurationMs / 60000).toFixed(1)));
    if (in2) in2.value = String(Number((saved.level2DurationMs / 60000).toFixed(1)));
    if (in3) in3.value = String(Number((saved.level3DurationMs / 60000).toFixed(1)));
    if (inSpeed) inSpeed.value = String(saved.speedMultiplier ?? 1.0);
    if (inStopProb) inStopProb.value = String(Math.round((saved.stopProbability ?? 0.50) * 100));
    if (inStopWin) inStopWin.value = String(saved.stopWindowMs ?? 900);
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
    const stretchClock = formatDurationClock(ambulanceStretchDeadlineMs);
    goalProgress.textContent = hasAcceleratedInMission
      ? `⏱️ Misión ${formatDurationClock(remaining)} · ⏳ Límite ${stretchClock} · Tramo ${rescueGame.roundsWon + 1}`
      : `⏸️ Acelera para iniciar · ⏱️ Misión ${formatDurationClock(remaining)} · Tramo ${rescueGame.roundsWon + 1}`;
  }

  const timerBadge = document.getElementById('hudRescueMissionTimer');
  if (timerBadge) {
    timerBadge.textContent = hasAcceleratedInMission
      ? `⏳ Objetivo: ${formatDurationClock(ambulanceStretchDeadlineMs)}`
      : '⏸️ En espera de ECO-GAS';
  }

  if (rescueCanvasEngine) {
    rescueCanvasEngine.setRouteContext({
      routeSequence: rescueGame.routeSequence,
      routeSegmentIndex: rescueGame.routeSegmentIndex,
      missionRemainingSec: Math.ceil(ambulanceStretchDeadlineMs / 1000),
      hasStartedAccelerating: hasAcceleratedInMission
    });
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
  if (isDriving) {
    hasAcceleratedInMission = true;
  }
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
  const btnBrake = document.getElementById('btnRescueBrake');
  const viewport = typeof document.querySelector === 'function'
    ? document.querySelector('#screen-game-rescue .rescue-game-viewport')
    : null;

  if (viewport) viewport.classList.toggle('is-stop-signal', signalType === 'STOP');
  if (btnBrake) btnBrake.classList.toggle('is-stop-alert', signalType === 'STOP');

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
      title: '¡ALTO!',
      message: obstacle ? `${obstacle.name} en la vía.` : 'Frena y espera luz verde.',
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
    const needsTurn = Boolean(
      segment &&
      segment.correctDirection &&
      rescueGame &&
      !rescueGame.segmentTurnCompleted
    );
    rescueCanvasEngine.setSteerInput(activeSteerDirection, needsTurn);
  }
  syncNavigationButtonsState(Boolean(rescueGame && rescueGame.state === STATES.NAVIGATION));

  // Si el jugador ya mantiene presionado AVANZAR + el botón de giro del nuevo segmento, evaluar giro continuo
  if (
    rescueGame &&
    rescueGame.continuousCircuitMode &&
    rescueGame.qa &&
    rescueGame.qa.isGasPressed() &&
    activeSteerDirection
  ) {
    const steerRes = rescueGame.setSteerDirection(activeSteerDirection);
    if (steerRes && steerRes.turnCompleted && rescueCanvasEngine) {
      rescueCanvasEngine.triggerCurveSteer(activeSteerDirection);
      syncNavigationButtonsState(false);
    }
  }
}

function handleTurnRequiredWarning(payload = {}) {
  if (rescueCanvasEngine) {
    rescueCanvasEngine.setSteerInput(activeSteerDirection, true);
  }
  syncNavigationButtonsState(false);
}

function handleNavigationChange(navPayload = {}) {
  const isActive = Boolean(navPayload.isActive);
  syncNavigationButtonsState(isActive);

  if (rescueCanvasEngine) {
    rescueCanvasEngine.setNavigationState(navPayload);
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

  if (!navResult.isCorrect) {
    showRescueNotification({
      icon: '🔄',
      title: 'Ruta corregida',
      message: navResult.message,
      tone: 'gentle-error',
      isImportant: true,
      isStopAlert: false,
      autoHideMs: 1200
    });
  }
}

function handleStateChange(state, info) {
  updateHUD();

  const isContinuous = Boolean(rescueGame && rescueGame.continuousCircuitMode);

  if (state === STATES.PREPARING) {
    if (!isContinuous) {
      resetPedalVisualAndPointerState();
    }
    syncNavigationButtonsState(false);
    if (rescueCanvasEngine) {
      rescueCanvasEngine.setSignalState({ signalType: 'PREPARING', obstacle: null, text: 'PREPARADO' });
      rescueCanvasEngine.setDrivingState({ isDriving: false, speed: 0 });
    }
  } else if (state !== STATES.NAVIGATION) {
    syncNavigationButtonsState(false);
  }

  // En modo circuito continuo estilo Mario Kart, si el semáforo cambia a VERDE (DRIVING_GO)
  // y el jugador ya tiene presionado el botón AVANZAR (sin pisar FRENAR), reanuda marcha de inmediato
  if (
    isContinuous &&
    state === STATES.DRIVING_GO &&
    (activeGasPointerId !== null || activeGasKeyCode !== null) &&
    activeBrakePointerId === null &&
    activeBrakeKeyCode === null &&
    rescueGame &&
    !rescueGame.qa.isGasPressed()
  ) {
    rescueGame.pressGas();
    if (activeSteerDirection) {
      rescueGame.setSteerDirection(activeSteerDirection);
    }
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
      instructionEl.innerHTML = '🚦 <b>Preparado:</b> Espera la luz verde para mantener <b>⚡ AVANZAR</b>.';
    }
  } else if (state === STATES.DRIVING_GO) {
    if (worldStatus) worldStatus.textContent = 'Mantén AVANZAR y gira con ◀/▶.';
    if (instructionEl) {
      instructionEl.innerHTML = '🏎️ <b>Vía libre:</b> Mantén <b>⚡ AVANZAR</b> y presiona <b>◀ / ▶ al mismo tiempo</b> en curvas.';
    }
  } else if (state === STATES.STOP_SIGNAL) {
    if (worldStatus) worldStatus.textContent = '¡FRENA y espera luz verde!';
    if (instructionEl) {
      instructionEl.innerHTML = '🛑 <b>¡ALTO!</b> Presiona <b>FRENAR</b> (o suelta AVANZAR) y espera el verde.';
    }
  } else if (state === STATES.NAVIGATION) {
    const dirLabel = info && info.correctDirection === 'RIGHT' ? 'DERECHA ➡️' : '⬅️ IZQUIERDA';
    if (worldStatus) worldStatus.textContent = `Gira a la ${dirLabel}`;
    if (instructionEl) {
      instructionEl.innerHTML = `🧭 <b>Intersección:</b> Elige girar a la <b>${dirLabel}</b>.`;
    }
  } else if (state === STATES.FEEDBACK) {
    if (!isContinuous) {
      resetPedalVisualAndPointerState();
    }
  }
}

function handleTrialFeedback(trialResult) {
  if (!trialResult) return;

  const isSeamless = Boolean(trialResult.continuousSeamless);
  const isContinuous = Boolean(rescueGame && rescueGame.continuousCircuitMode);

  if (!isSeamless && !isContinuous) {
    handleDrivingStateChange({ isDriving: false, speed: 0 });
    resetPedalVisualAndPointerState();
  }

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
    ambulanceStretchDeadlineMs = AMBULANCE_STRETCH_TIME_LIMIT_MS;
    if (!isSeamless && typeof window !== 'undefined' && window.audioEngine && typeof window.audioEngine.playEmergencyRescueChime === 'function') {
      window.audioEngine.playEmergencyRescueChime();
    }
  } else {
    let title = 'Error de manejo (-10 pts)';
    let msg = 'Sigue conduciendo con atención.';

    if (outcome === OUTCOMES.COMMISSION) {
      title = 'Señal roja (-10 pts)';
      msg = 'Frena ante luz roja o fauna.';
    } else if (outcome === OUTCOMES.ANTICIPATION) {
      title = 'Antes de tiempo (-10 pts)';
      msg = 'Espera la señal antes de cambiar.';
    } else if (outcome === OUTCOMES.GO_OMISSION) {
      title = 'Sin avance (-10 pts)';
      msg = 'Mantén AVANZAR en luz verde.';
    }

    showRescueNotification({
      icon: '⚠️',
      title,
      message: msg,
      tone: 'gentle-error',
      isImportant: true,
      isStopAlert: false,
      autoHideMs: 2200
    });
    if (typeof window !== 'undefined' && window.audioEngine && typeof window.audioEngine.playMildAlert === 'function') {
      window.audioEngine.playMildAlert();
    }
  }

  if (!isSeamless && typeof document !== 'undefined' && typeof document.getElementById === 'function') {
    const obstacleSprite = document.getElementById('rescueObstacleSprite');
    if (obstacleSprite && !isContinuous) {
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
  const btnBrake = document.getElementById('btnRescueBrake');
  const btnTurnLeft = document.getElementById('btnRescueTurnLeft');
  const btnTurnRight = document.getElementById('btnRescueTurnRight');
  const btnPause = document.getElementById('btnPauseRescueGame');
  const btnSettings = document.getElementById('btnOpenRescueSettings');
  const btnCam3D = document.getElementById('btnRescueCamera3D');
  if (btnCam3D && !btnCam3D.__boundCam3D) {
    btnCam3D.__boundCam3D = true;
    const modes = [
      { id: 'chase', label: '🎥 Persecución' },
      { id: 'cockpit', label: '🎥 Cabina' },
      { id: 'panorama', label: '🎥 Panorámica' },
      { id: 'drone', label: '🎥 Drone' }
    ];
    let camIdx = 0;
    const onCamClick = () => {
      camIdx = (camIdx + 1) % modes.length;
      const m = modes[camIdx];
      btnCam3D.textContent = m.label;
      if (rescueCanvasEngine && typeof rescueCanvasEngine.setCameraMode === 'function') {
        rescueCanvasEngine.setCameraMode(m.id);
      }
      if (typeof window !== 'undefined' && window.audioEngine?.playButtonTap) {
        window.audioEngine.playButtonTap();
      }
    };
    btnCam3D.addEventListener('click', onCamClick);
    controlCleanups.push(() => btnCam3D.removeEventListener('click', onCamClick));
  }

  // Helper para evaluar dirección simultánea (AVANZAR + IZQUIERDA/DERECHA estilo Mario Kart)
  const applySimultaneousSteer = (direction) => {
    if (!rescueGame || !rescueGame.isRunning || rescueGame.isPaused) return;
    if (rescueGame.state === STATES.NAVIGATION) {
      rescueGame.chooseTurnDirection(direction);
      return;
    }
    const res = rescueGame.setSteerDirection(direction);
    if (!res) return;

    if (res.requiresGas) {
      if (rescueCanvasEngine) {
        rescueCanvasEngine.setSteerInput(null, Boolean(rescueGame.currentRouteSegment?.correctDirection && !rescueGame.segmentTurnCompleted));
      }
      return;
    }

    if (rescueCanvasEngine) {
      rescueCanvasEngine.setSteerInput(direction, false);
      rescueCanvasEngine.triggerCurveSteer(direction);
    }
    syncNavigationButtonsState(false);

    if (res.turnCompleted) {
      if (typeof window !== 'undefined' && window.audioEngine && typeof window.audioEngine.playSequenceStep === 'function') {
        window.audioEngine.playSequenceStep();
      }
    } else if (res.isCorrect === false && res.pointsDelta < 0) {
      if (typeof window !== 'undefined' && window.audioEngine && typeof window.audioEngine.playMildAlert === 'function') {
        window.audioEngine.playMildAlert();
      }
      showRescueNotification({
        icon: '⚠️',
        title: 'Error de giro (-10 pts)',
        message: 'Gira hacia la flecha.',
        tone: 'gentle-error',
        isImportant: true,
        autoHideMs: 1400
      });
    }
  };

  // 1. Pedal ⚡ AVANZAR (ECO-GAS): soporta toque simultáneo con IZQUIERDA/DERECHA
  if (btnGas) {
    const handleGasPointerDown = (e) => {
      if (e.pointerType === 'mouse' && typeof e.button === 'number' && e.button !== 0) return;
      if (typeof e.preventDefault === 'function') e.preventDefault();
      if (typeof e.stopPropagation === 'function') e.stopPropagation();

      const pid = e.pointerId ?? 1;

      // Impedir que un segundo dedo sobre el mismo botón robe la captura de AVANZAR
      if (activeGasPointerId !== null || activeGasKeyCode !== null) {
        return;
      }
      if (!rescueGame || !rescueGame.isRunning || rescueGame.isPaused) {
        return;
      }

      const accepted = rescueGame.pressGas();
      const isContinuous = Boolean(rescueGame.continuousCircuitMode);
      if (!accepted && !isContinuous) {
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

      if (accepted && activeSteerDirection) {
        applySimultaneousSteer(activeSteerDirection);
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

      if (rescueCanvasEngine) {
        rescueCanvasEngine.setSteerInput(null, Boolean(rescueGame?.currentRouteSegment?.correctDirection && !rescueGame?.segmentTurnCompleted));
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

      if (rescueCanvasEngine) {
        rescueCanvasEngine.setSteerInput(null, false);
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

      if (rescueCanvasEngine) {
        rescueCanvasEngine.setSteerInput(null, false);
      }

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

  // 2. Pedal 🛑 FRENAR: frena el vehículo inmediatamente y detiene ante semáforo en rojo o cruce de fauna
  if (btnBrake) {
    const handleBrakePointerDown = (e) => {
      if (e.pointerType === 'mouse' && typeof e.button === 'number' && e.button !== 0) return;
      if (typeof e.preventDefault === 'function') e.preventDefault();
      if (typeof e.stopPropagation === 'function') e.stopPropagation();

      if (!rescueGame || !rescueGame.isRunning || rescueGame.isPaused) return;
      const pid = e.pointerId ?? 2;
      activeBrakePointerId = pid;
      btnBrake.classList.add('active', 'is-pressed');

      if (typeof btnBrake.setPointerCapture === 'function' && e.pointerId != null) {
        try {
          btnBrake.setPointerCapture(e.pointerId);
        } catch (_) {}
      }

      if (rescueCanvasEngine) {
        rescueCanvasEngine.triggerBrakeEffect();
      }
      const wasStopSignal = rescueGame.state === STATES.STOP_SIGNAL;
      rescueGame.pressBrake();
      if (wasStopSignal && typeof window !== 'undefined' && window.audioEngine && typeof window.audioEngine.playBrakeGentle === 'function') {
        window.audioEngine.playBrakeGentle();
      }
    };

    const handleBrakePointerUp = (e) => {
      const pid = e.pointerId ?? 2;
      if (activeBrakePointerId !== null && pid !== activeBrakePointerId) return;
      if (typeof e.preventDefault === 'function') e.preventDefault();
      if (typeof e.stopPropagation === 'function') e.stopPropagation();

      const releasedId = activeBrakePointerId;
      activeBrakePointerId = null;
      btnBrake.classList.remove('active', 'is-pressed');

      if (typeof btnBrake.releasePointerCapture === 'function' && e.pointerId != null && releasedId != null) {
        try {
          if (typeof btnBrake.hasPointerCapture !== 'function' || btnBrake.hasPointerCapture(releasedId)) {
            btnBrake.releasePointerCapture(releasedId);
          }
        } catch (_) {}
      }

      if (rescueGame) {
        rescueGame.releaseBrake();
        if (
          rescueGame.continuousCircuitMode &&
          rescueGame.state === STATES.DRIVING_GO &&
          (activeGasPointerId !== null || activeGasKeyCode !== null)
        ) {
          rescueGame.pressGas();
        }
      }
    };

    const handleBrakeContextMenu = (e) => {
      if (typeof e.preventDefault === 'function') e.preventDefault();
    };

    addManagedListener(btnBrake, 'pointerdown', handleBrakePointerDown);
    addManagedListener(btnBrake, 'pointerup', handleBrakePointerUp);
    addManagedListener(btnBrake, 'pointercancel', handleBrakePointerUp);
    addManagedListener(btnBrake, 'contextmenu', handleBrakeContextMenu);
  }

  // 3. Botones de dirección (◀ IZQUIERDA / DERECHA ▶): soporte multitáctil simultáneo con ⚡ AVANZAR
  const bindTurnButton = (btnEl, direction) => {
    if (!btnEl) return;
    const handleTurnDown = (e) => {
      if (e.pointerType === 'mouse' && typeof e.button === 'number' && e.button !== 0) return;
      if (typeof e.preventDefault === 'function') e.preventDefault();
      if (typeof e.stopPropagation === 'function') e.stopPropagation();
      if (!rescueGame || !rescueGame.isRunning || rescueGame.isPaused || btnEl.disabled) return;

      const isContinuous = Boolean(rescueGame.continuousCircuitMode);
      if (!isContinuous && rescueGame.state !== STATES.NAVIGATION) return;

      activeSteerPointerId = e.pointerId ?? 3;
      activeSteerDirection = direction;
      btnEl.classList.add('is-pressed', 'active');

      if (typeof btnEl.setPointerCapture === 'function' && e.pointerId != null) {
        try {
          btnEl.setPointerCapture(e.pointerId);
        } catch (_) {}
      }

      if (rescueGame.state === STATES.NAVIGATION) {
        scheduleUiTimeout(() => btnEl.classList.remove('is-pressed', 'active'), 180);
        rescueGame.chooseTurnDirection(direction);
      } else {
        applySimultaneousSteer(direction);
      }
    };

    const handleTurnUp = (e) => {
      if (typeof e.preventDefault === 'function') e.preventDefault();
      if (typeof e.stopPropagation === 'function') e.stopPropagation();
      btnEl.classList.remove('is-pressed', 'active');

      if (activeSteerDirection === direction) {
        activeSteerPointerId = null;
        activeSteerDirection = null;
        if (rescueGame && typeof rescueGame.setSteerDirection === 'function') {
          rescueGame.setSteerDirection(null);
        }
        if (rescueCanvasEngine) {
          const needsTurn = Boolean(rescueGame?.currentRouteSegment?.correctDirection && !rescueGame?.segmentTurnCompleted);
          rescueCanvasEngine.setSteerInput(null, needsTurn);
        }
      }
    };

    const handleTurnContextMenu = (e) => {
      if (typeof e.preventDefault === 'function') e.preventDefault();
    };

    addManagedListener(btnEl, 'pointerdown', handleTurnDown);
    addManagedListener(btnEl, 'pointerup', handleTurnUp);
    addManagedListener(btnEl, 'pointercancel', handleTurnUp);
    addManagedListener(btnEl, 'lostpointercapture', handleTurnUp);
    addManagedListener(btnEl, 'contextmenu', handleTurnContextMenu);
  };

  bindTurnButton(btnTurnLeft, 'LEFT');
  bindTurnButton(btnTurnRight, 'RIGHT');
  syncNavigationButtonsState(false);

  // 3B. Joystick Horizontal (Solo Izquierda - Derecha)
  const steerJoy = document.getElementById('rescueSteerJoystick');
  const steerTrack = document.getElementById('rescueSteerTrack');
  const steerKnob = document.getElementById('rescueSteerKnob');
  if (steerJoy && steerTrack && steerKnob) {
    let joyPointerId = null;
    const maxOffset = 52;
    const deadzone = 12;

    const updateSteerJoystick = (clientX) => {
      if (!rescueGame || !rescueGame.isRunning || rescueGame.isPaused) return;
      const rect = steerTrack.getBoundingClientRect ? steerTrack.getBoundingClientRect() : { left: 0, width: 170 };
      const centerX = rect.left + rect.width * 0.5;
      const dx = Math.max(-maxOffset, Math.min(maxOffset, clientX - centerX));
      steerKnob.style.transform = `translate(calc(-50% + ${dx}px), -50%)`;

      const dir = dx < -deadzone ? 'LEFT' : (dx > deadzone ? 'RIGHT' : null);
      if (dir !== activeSteerDirection) {
        activeSteerDirection = dir;
        if (dir) {
          if (rescueGame.state === STATES.NAVIGATION) {
            rescueGame.chooseTurnDirection(dir);
          } else {
            applySimultaneousSteer(dir);
          }
        } else {
          if (typeof rescueGame.setSteerDirection === 'function') {
            rescueGame.setSteerDirection(null);
          }
          if (rescueCanvasEngine) {
            const needsTurn = Boolean(rescueGame?.currentRouteSegment?.correctDirection && !rescueGame?.segmentTurnCompleted);
            rescueCanvasEngine.setSteerInput(null, needsTurn);
          }
        }
      }
    };

    const releaseSteerJoystick = () => {
      joyPointerId = null;
      steerKnob.style.transform = 'translate(-50%, -50%)';
      if (activeSteerDirection !== null) {
        activeSteerDirection = null;
        if (rescueGame && typeof rescueGame.setSteerDirection === 'function') {
          rescueGame.setSteerDirection(null);
        }
        if (rescueCanvasEngine) {
          const needsTurn = Boolean(rescueGame?.currentRouteSegment?.correctDirection && !rescueGame?.segmentTurnCompleted);
          rescueCanvasEngine.setSteerInput(null, needsTurn);
        }
      }
    };

    addManagedListener(steerJoy, 'pointerdown', (e) => {
      if (typeof e.preventDefault === 'function') e.preventDefault();
      joyPointerId = e.pointerId != null ? e.pointerId : 'joy';
      if (typeof steerJoy.setPointerCapture === 'function' && e.pointerId != null) {
        try { steerJoy.setPointerCapture(e.pointerId); } catch (_) {}
      }
      updateSteerJoystick(e.clientX);
    });
    addManagedListener(steerJoy, 'pointermove', (e) => {
      if (joyPointerId !== null) updateSteerJoystick(e.clientX);
    });
    addManagedListener(steerJoy, 'pointerup', releaseSteerJoystick);
    addManagedListener(steerJoy, 'pointercancel', releaseSteerJoystick);
    addManagedListener(steerJoy, 'lostpointercapture', releaseSteerJoystick);
  }

  // 4. Soporte de teclado (Space / KeyG / ArrowUp / KeyW para AVANZAR; ArrowDown / KeyS para FRENAR; ArrowLeft/KeyA y ArrowRight/KeyD para GIRAR)
  if (typeof window !== 'undefined') {
    const handleKeyDown = (e) => {
      if (!isRescueScreenActive()) return;

      if (e.code === 'Space' || e.code === 'KeyG' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        if (typeof e.preventDefault === 'function') e.preventDefault();
        if (e.repeat || activeGasPointerId !== null || activeGasKeyCode !== null) return;
        if (rescueGame && (rescueGame.pressGas() || rescueGame.continuousCircuitMode)) {
          activeGasKeyCode = e.code;
          if (btnGas) btnGas.classList.add('active', 'is-pressed');
          if (activeSteerDirection && rescueGame.qa.isGasPressed()) {
            applySimultaneousSteer(activeSteerDirection);
          }
        }
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        if (typeof e.preventDefault === 'function') e.preventDefault();
        if (e.repeat || !rescueGame) return;
        activeBrakeKeyCode = e.code;
        if (btnBrake) btnBrake.classList.add('active', 'is-pressed');
        if (rescueCanvasEngine) rescueCanvasEngine.triggerBrakeEffect();
        rescueGame.pressBrake();
      } else if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        if (typeof e.preventDefault === 'function') e.preventDefault();
        if (!e.repeat && rescueGame) {
          activeSteerKeyCode = e.code;
          activeSteerDirection = 'LEFT';
          if (btnTurnLeft) btnTurnLeft.classList.add('is-pressed', 'active');
          if (rescueGame.state === STATES.NAVIGATION) {
            rescueGame.chooseTurnDirection('LEFT');
          } else {
            applySimultaneousSteer('LEFT');
          }
        }
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        if (typeof e.preventDefault === 'function') e.preventDefault();
        if (!e.repeat && rescueGame) {
          activeSteerKeyCode = e.code;
          activeSteerDirection = 'RIGHT';
          if (btnTurnRight) btnTurnRight.classList.add('is-pressed', 'active');
          if (rescueGame.state === STATES.NAVIGATION) {
            rescueGame.chooseTurnDirection('RIGHT');
          } else {
            applySimultaneousSteer('RIGHT');
          }
        }
      } else if (e.code === 'KeyP') {
        if (!e.repeat) {
          pauseRescueGame({ reason: 'KEYBOARD_PAUSE' });
        }
      }
    };

    const handleKeyUp = (e) => {
      if (!isRescueScreenActive()) return;

      if (e.code === 'Space' || e.code === 'KeyG' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        if (activeGasKeyCode === null || e.code !== activeGasKeyCode) return;
        if (typeof e.preventDefault === 'function') e.preventDefault();
        activeGasKeyCode = null;
        if (btnGas) btnGas.classList.remove('active', 'is-pressed');
        if (rescueCanvasEngine) rescueCanvasEngine.setSteerInput(null, false);
        if (rescueGame) {
          const wasStopSignal = rescueGame.state === STATES.STOP_SIGNAL;
          const resolved = rescueGame.releaseGas();
          if (resolved && wasStopSignal && typeof window !== 'undefined' && window.audioEngine && typeof window.audioEngine.playBrakeGentle === 'function') {
            window.audioEngine.playBrakeGentle();
          }
        }
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        if (activeBrakeKeyCode === null || e.code !== activeBrakeKeyCode) return;
        if (typeof e.preventDefault === 'function') e.preventDefault();
        activeBrakeKeyCode = null;
        if (btnBrake) btnBrake.classList.remove('active', 'is-pressed');
        if (rescueGame) {
          rescueGame.releaseBrake();
        }
      } else if (e.code === 'ArrowLeft' || e.code === 'KeyA' || e.code === 'ArrowRight' || e.code === 'KeyD') {
        if (activeSteerKeyCode && e.code === activeSteerKeyCode) {
          activeSteerKeyCode = null;
          activeSteerDirection = null;
          if (btnTurnLeft) btnTurnLeft.classList.remove('is-pressed', 'active');
          if (btnTurnRight) btnTurnRight.classList.remove('is-pressed', 'active');
          if (rescueGame && typeof rescueGame.setSteerDirection === 'function') {
            rescueGame.setSteerDirection(null);
          }
          if (rescueCanvasEngine) {
            rescueCanvasEngine.setSteerInput(null, false);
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

  // Botón Panel de ajuste en HUD y en Modal de Pausa (protegido con contraseña admin1234)
  if (btnSettings) {
    addManagedListener(btnSettings, 'click', () => {
      requestPanelAjusteAccess('Estación 3: Ruta de Rescate', () => {
        openRescueSettingsPanel();
      });
    });
  }
  const btnOpenSettingsFromPause = document.getElementById('btnOpenRescueSettingsFromPause');
  if (btnOpenSettingsFromPause) {
    addManagedListener(btnOpenSettingsFromPause, 'click', () => {
      requestPanelAjusteAccess('Estación 3: Ruta de Rescate', () => {
        openRescueSettingsPanel();
      });
    });
  }

  // Controles del Panel de ajustes
  const hasQSA = typeof document !== 'undefined' && typeof document.querySelectorAll === 'function';
  const diffHost3 = (typeof document !== 'undefined' && typeof document.getElementById === 'function')
    ? document.getElementById('difficultyHostStation3')
    : null;
  if (diffHost3) {
    mountDifficultyModeControl(diffHost3, {
      station: 3,
      stationName: 'Ruta de Rescate',
      onApplyMode: (mode) => {
        const preset = buildStation3PresetForMode(mode);
        const saved = saveRescueSettingsFromUI(preset);
        if (hasQSA) {
          document.querySelectorAll('#modalRescueSettings .paired-range-slider').forEach((slider) => {
            const targetId = slider.getAttribute('data-pair-target');
            const targetEl = targetId ? document.getElementById(targetId) : null;
            if (targetEl) slider.value = targetEl.value;
          });
        }
        return saved;
      }
    });
  }

  if (hasQSA) {
    document.querySelectorAll('[data-station3-play-level]').forEach((btn) => {
      addManagedListener(btn, 'click', () => {
        const lvl = Math.max(1, Math.min(3, parseInt(btn.getAttribute('data-station3-play-level'), 10) || 1));
        window.sessionState?.setStationLastLevel?.(3, lvl);
        document.querySelectorAll('[data-station3-play-level]').forEach((b) => {
          b.classList.toggle('active', parseInt(b.getAttribute('data-station3-play-level'), 10) === lvl);
        });
        const inRescueScreen = document.getElementById('screen-game-rescue')?.classList.contains('active');
        if (inRescueScreen) {
          document.getElementById('modalRescueSettings')?.classList.remove('show');
          document.getElementById('modalRescuePause')?.classList.remove('show');
          startRescueGameSession(lvl);
        } else {
          showRescueNotification({
            icon: '🎯',
            title: `Nivel ${lvl} seleccionado`,
            subtitle: 'Se abrirá en este nivel al iniciar la Estación 3.',
            durationMs: 2200
          });
        }
      });
    });

    document.querySelectorAll('#modalRescueSettings .paired-range-slider').forEach((slider) => {
      const targetId = slider.getAttribute('data-pair-target');
      const targetEl = targetId ? document.getElementById(targetId) : null;
      if (!targetEl) return;
      slider.value = targetEl.value;
      addManagedListener(slider, 'input', () => {
        targetEl.value = slider.value;
        saveRescueSettingsFromUI();
      });
      addManagedListener(targetEl, 'input', () => {
        slider.value = targetEl.value;
        saveRescueSettingsFromUI();
      });
      addManagedListener(slider, 'change', () => {
        recordDifficultyAuditEvent({
          station: 3,
          stationName: 'Ruta de Rescate',
          previousMode: window.sessionState?.getStationDifficultyMode?.(3) || 'normal',
          newMode: window.sessionState?.getStationDifficultyMode?.(3) || 'normal',
          changeType: 'CUSTOM_PARAM',
          changedParams: { [targetId]: Number(targetEl.value) },
          configSnapshot: { [targetId]: Number(targetEl.value) }
        });
      });
    });
  }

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
      hasAcceleratedInMission = false;
      ambulanceStretchDeadlineMs = AMBULANCE_STRETCH_TIME_LIMIT_MS;
      if (rescueGame) {
        rescueGame.setLevel(rescueGame.currentLevel);
        rescueGame.start();
        updateHUD();
        if (rescueCanvasEngine) rescueCanvasEngine.resume();
      }
    });
  }

  // Modal Tiempo Agotado: Reintentar Misión o Salir al Mapa
  const btnTimeoutRetry = document.getElementById('btnRescueTimeoutRetry');
  if (btnTimeoutRetry) {
    addManagedListener(btnTimeoutRetry, 'click', () => {
      const modal = document.getElementById('modalRescueTimeout');
      if (modal) modal.classList.remove('show');
      resetPedalVisualAndPointerState();
      hasAcceleratedInMission = false;
      ambulanceStretchDeadlineMs = AMBULANCE_STRETCH_TIME_LIMIT_MS;
      if (rescueGame) {
        rescueGame.setLevel(rescueGame.currentLevel);
        rescueGame.start();
        updateHUD();
        if (rescueCanvasEngine) rescueCanvasEngine.resume();
      }
    });
  }

  const btnTimeoutExit = document.getElementById('btnRescueTimeoutExit');
  if (btnTimeoutExit) {
    addManagedListener(btnTimeoutExit, 'click', () => {
      const modal = document.getElementById('modalRescueTimeout');
      if (modal) modal.classList.remove('show');
      stopRescueGameSession();
      if (extShowScreen) extShowScreen('screen-map');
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
      hasAcceleratedInMission = false;
      ambulanceStretchDeadlineMs = AMBULANCE_STRETCH_TIME_LIMIT_MS;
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

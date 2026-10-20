/**
 * Neuroaventura: RescueGameCoordinator (Estación 3 - Ruta de Rescate)
 * Orquestador UI/DOM y puente entre RescueGameModel, AudioEngine,
 * Navigation, SessionState, StorageRepository y TelemetryEngine.
 *
 * Intervención 01:
 * - Única fuente de verdad para la respuesta evaluada en #btnRescueGas
 *   (Touch-and-Hold con setPointerCapture, seguimiento estricto de pointerId,
 *   pointerup para frenar en STOP y distinción de pointercancel/lostpointercapture).
 * - #btnRescueBrake se conserva por compatibilidad estructural de DOM/integración,
 *   etiquetado explícitamente como apoyo visual/legado sin puntuar acciones paralelas.
 * - Desaceleración visual sincronizada tras cualquier resolución de ensayo y
 *   limpieza de obstáculo/señal al entrar en PREPARING.
 * - Ciclo de vida idempotente sin fugas de listeners ni temporizadores de UI.
 */

import {
  RescueGameModel,
  STATES,
  OUTCOMES,
  OBSTACLES,
  DISCARD_REASONS
} from './rescue_game_model.js';
import { RescueCanvasEngine } from './rescue_canvas_engine.js';

let rescueGame = null;
let rescueCanvasEngine = null;
let extShowScreen = null;
let controlsInitialized = false;

// Estado de captura de puntero y teclado sobre ECO-GAS (único canal evaluado)
let activeGasPointerId = null;
let pointerEventInFlight = false;
let activeGasKeyCode = null;

// Registro de limpieza de listeners y temporizadores UI
let controlCleanups = [];
const activeUiTimers = new Set();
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
}

function resetPedalVisualAndPointerState() {
  activeGasPointerId = null;
  pointerEventInFlight = false;
  activeGasKeyCode = null;
  if (typeof document !== 'undefined' && typeof document.getElementById === 'function') {
    const btnGas = document.getElementById('btnRescueGas');
    if (btnGas) btnGas.classList.remove('active');
    const btnBrake = document.getElementById('btnRescueBrake');
    if (btnBrake) btnBrake.classList.remove('active');
  }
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
 * @param {Object} [modelOptions={}] Seams opcionales (clock, rng, scheduler) para pruebas
 */
export function startRescueGameSession(level = 1, modelOptions = {}) {
  clearAllUiTimers();
  resetPedalVisualAndPointerState();

  if (rescueGame && !rescueGame.isDestroyed) {
    rescueGame.destroy();
  }

  rescueGame = new RescueGameModel({
    onStateChange: handleStateChange,
    onSignalChange: handleSignalChange,
    onDrivingStateChange: handleDrivingStateChange,
    onTrialFeedback: handleTrialFeedback,
    onLevelComplete: handleLevelComplete,
    onVictory: handleVictory,
    onScoreChange: handleScoreChange
  }, modelOptions);

  // Inicializar o reanudar el motor gráfico Canvas 2.5D (sin duplicar entrada táctil del pedal HTML)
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
          rescueCanvasEngine = new RescueCanvasEngine(canvasEl, {
            enableDirectCanvasTouch: false
          }, modelOptions);
        }
        rescueCanvasEngine.resize(w, h);
        rescueCanvasEngine.start();
      } catch (err) {
        console.warn('[RescueCanvasEngine] Error iniciando canvas:', err);
      }
    }
  }

  // Sincronizar carné y perfil actual
  syncKidProfileHUD();

  rescueGame.setLevel(level);
  rescueGame.start();
  updateHUD();
}

export function stopRescueGameSession(options = {}) {
  clearAllUiTimers();
  resetPedalVisualAndPointerState();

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
    if (typeof document !== 'undefined' && typeof document.getElementById === 'function') {
      const pauseModal = document.getElementById('modalRescuePause');
      if (pauseModal) pauseModal.classList.add('show');
      const road = document.getElementById('rescueRoadContainer');
      if (road) road.classList.remove('driving');
    }
    if (rescueCanvasEngine) rescueCanvasEngine.pause();
  }
}

export function resumeRescueGame() {
  resetPedalVisualAndPointerState();
  if (typeof document !== 'undefined' && typeof document.getElementById === 'function') {
    const pauseModal = document.getElementById('modalRescuePause');
    if (pauseModal) pauseModal.classList.remove('show');
  }
  if (rescueGame && rescueGame.isPaused) {
    rescueGame.resume();
    updateHUD();
    if (rescueCanvasEngine) rescueCanvasEngine.resume();
  }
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

function updateHUD() {
  if (!rescueGame || typeof document === 'undefined' || typeof document.getElementById !== 'function') return;
  const cfg = rescueGame.levelConfig;

  const levelBadge = document.getElementById('hudRescueLevelBadge');
  if (levelBadge) {
    levelBadge.textContent = `${cfg.badge}: ${cfg.name}`;
  }

  const goalProgress = document.getElementById('hudRescueGoalProgress');
  if (goalProgress) {
    const currentStep = Math.min(rescueGame.roundsGoal, rescueGame.roundsWon + 1);
    goalProgress.textContent = `🛣️ Tramo ${currentStep} / ${rescueGame.roundsGoal}`;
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
    if (isDriving) {
      road.classList.add('driving');
    } else {
      road.classList.remove('driving');
    }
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
      btnGas.classList.remove('active');
    }
  }

  if (isDriving && typeof window !== 'undefined' && window.audioEngine) {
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

  if (signalType === 'STOP' && typeof window !== 'undefined' && window.audioEngine) {
    window.audioEngine.playStopSignalAlert();
  }
}

function handleStateChange(state, info) {
  updateHUD();

  if (state === STATES.PREPARING) {
    // Limpiar cualquier presión residual o estado visual de STOP/obstáculo del ensayo anterior
    resetPedalVisualAndPointerState();
    if (rescueCanvasEngine) {
      rescueCanvasEngine.setSignalState({ signalType: 'PREPARING', obstacle: null, text: 'PREPARADO' });
      rescueCanvasEngine.setDrivingState({ isDriving: false, speed: 0 });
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
    if (light) {
      light.classList.remove('red', 'green');
    }
    if (signalLabel) {
      signalLabel.textContent = 'PREPARADO: ESPERA LUZ VERDE';
      signalLabel.style.color = '#f8fafc';
    }
    if (obstacleSprite) {
      obstacleSprite.textContent = '';
      obstacleSprite.classList.remove('visible', 'crossing');
    }
    if (worldStatus) {
      worldStatus.textContent = 'Ambulancia ecológica lista: espera la luz verde para acelerar.';
    }
    if (instructionEl) {
      instructionEl.innerHTML = '🚦 <b>Preparado:</b> Espera la luz verde para mantener presionado <b>ECO-GAS</b>.';
    }
  } else if (state === STATES.DRIVING_GO) {
    if (worldStatus) {
      worldStatus.textContent = 'Camino libre: mantén ECO-GAS presionado para avanzar hacia el mirador.';
    }
    if (instructionEl) {
      instructionEl.innerHTML = '⚡ <b>Misión:</b> ¡Mantén presionado <b>ECO-GAS</b> para avanzar!';
    }
  } else if (state === STATES.STOP_SIGNAL) {
    if (worldStatus) {
      worldStatus.textContent = '¡Alto en la ruta! Suelta ECO-GAS de inmediato para proteger a la fauna.';
    }
    if (instructionEl) {
      instructionEl.innerHTML = '🛑 <b>¡ALTO!</b> ¡<b>SUELTA ECO-GAS</b> de inmediato para frenar!';
    }
  } else if (state === STATES.FEEDBACK) {
    // Al entrar en FEEDBACK el ensayo ya se resolvió: liberar visualmente el pedal
    resetPedalVisualAndPointerState();
  }
}

function handleTrialFeedback(trialResult) {
  if (!trialResult) return;

  // Garantizar desaceleración visual inmediata de la ambulancia al resolverse cualquier ensayo
  handleDrivingStateChange({ isDriving: false, speed: 0 });
  resetPedalVisualAndPointerState();

  const { outcome, isSuccess, obstacleName, discardReason } = trialResult;

  if (rescueCanvasEngine) {
    if (outcome === OUTCOMES.SUCCESSFUL_STOP) {
      rescueCanvasEngine.triggerBrakeEffect();
      rescueCanvasEngine.triggerSuccessEffect();
    } else if (outcome === OUTCOMES.SUCCESSFUL_GO) {
      rescueCanvasEngine.triggerSuccessEffect();
    } else if (outcome === OUTCOMES.COMMISSION) {
      rescueCanvasEngine.triggerShieldEffect();
    } else if (outcome === OUTCOMES.ANTICIPATION) {
      rescueCanvasEngine.triggerBrakeEffect();
    }
  }

  if (typeof document !== 'undefined' && typeof document.getElementById === 'function') {
    const toast = document.getElementById('rescueFeedbackToast');
    const dome = document.getElementById('rescueMagneticDome');

    if (toast) {
      toast.classList.remove('success', 'gentle-error', 'show');

      if (isSuccess) {
        toast.classList.add('success');
        const msg = outcome === OUTCOMES.SUCCESSFUL_STOP
          ? (obstacleName ? `🛑 ¡Soltaste a tiempo! ${obstacleName} protegida. (+15 Pts)` : '🛑 ¡Frenado por liberación exitoso a tiempo! (+15 Pts)')
          : '⚡ ¡Tramo completado manteniendo velocidad ecológica! (+10 Pts)';

        toast.innerHTML = `
          <span style="font-size: 26px;">🎉</span>
          <div>
            <b>¡Excelente Reflejo!</b>
            <div style="font-size: 13px;">${msg}</div>
          </div>
        `;
        if (typeof window !== 'undefined' && window.audioEngine) {
          window.audioEngine.playEmergencyRescueChime();
        }
      } else {
        toast.classList.add('gentle-error');
        let msg = 'Respira con calma. ¡Probemos el siguiente tramo!';

        if (outcome === OUTCOMES.COMMISSION) {
          msg = '⚡ ¡El escudo magnético protegió a la fauna! Recuerda soltar ECO-GAS al ver STOP.';
          if (dome) {
            dome.classList.add('active');
            scheduleUiTimeout(() => dome.classList.remove('active'), 1800);
          }
          if (typeof window !== 'undefined' && window.audioEngine) {
            window.audioEngine.playMagneticDome();
          }
        } else if (outcome === OUTCOMES.ANTICIPATION) {
          msg = discardReason === DISCARD_REASONS.RELEASED_DURING_GO
            ? '¡Soltaste ECO-GAS mientras seguía en verde! Mantén presionado hasta ver la señal roja o fauna.'
            : '¡Soltaste antes de percibir la señal! Espera a ver la luz roja o al animalito para soltar ECO-GAS.';
          if (typeof window !== 'undefined' && window.audioEngine) {
            window.audioEngine.playMildAlert();
          }
        } else if (outcome === OUTCOMES.GO_OMISSION) {
          msg = '¡Recuerda mantener presionado ECO-GAS cuando la luz esté en verde!';
          if (typeof window !== 'undefined' && window.audioEngine) {
            window.audioEngine.playMildAlert();
          }
        }

        toast.innerHTML = `
          <span style="font-size: 26px;">🛡️</span>
          <div>
            <b>Ruta Protegida:</b>
            <div style="font-size: 13px;">${msg}</div>
          </div>
        `;
      }

      toast.classList.add('show');
      scheduleUiTimeout(() => {
        if (toast) toast.classList.remove('show');
      }, 1400);
    }

    // Ocultar sprite del obstáculo al terminar el ensayo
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
            ? 'GAS_RELEASE'
            : (outcome === OUTCOMES.COMMISSION ? 'GAS_CONTINUE' : 'GAS_RELEASE_EARLY')
        ),
        outcome: trialResult.outcome,
        extraContext: {
          score: trialResult.score,
          roundsWon: trialResult.roundsWon,
          energy: trialResult.energy,
          levelTrialIndex: trialResult.levelTrialIndex,
          appliedSsdMs: trialResult.ssdMs,
          nextSsdMs: trialResult.nextSsdMs,
          meanSSD: trialResult.meanSSD,
          gasPressTimestamp: trialResult.gasPressTimestamp,
          gasReleaseTimestamp: trialResult.gasReleaseTimestamp,
          goReactionTimeMs: trialResult.goReactionTimeMs,
          holdDurationMs: trialResult.holdDurationMs,
          stopReleaseLatencyMs: trialResult.stopReleaseLatencyMs,
          hadValidGoHold: trialResult.hadValidGoHold,
          discardReason: trialResult.discardReason,
          inputParadigm: 'TOUCH_HOLD_RELEASE',
          timingSemantics: 'LOGICAL_CLOCK_UNINITIALIZED_HARDWARE_LATENCY',
          ssrtNotice: 'MEAN_SSD_AND_RELEASE_LATENCY_ARE_NOT_CLINICAL_SSRT'
        }
      });

      window.StorageRepository.saveEvent(trialEvent);
    }
  }
}

function handleLevelComplete({ level, score, starsWon, meanSSD, levelStats }) {
  if (typeof window !== 'undefined' && window.audioEngine) {
    window.audioEngine.playVictoryFanfare();
  }

  // Persistir progreso de nivel en sessionState con su resumen separado por nivel
  if (typeof window !== 'undefined' && window.sessionState && typeof window.sessionState.recordRescueLevelProgress === 'function') {
    window.sessionState.recordRescueLevelProgress(level, score, {
      starsWon,
      meanSSD,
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
  if (subtitle) subtitle.textContent = '¡Has demostrado un control inhibitorio y reflejos excelentes en la Ruta de Rescate!';
  if (scoreBadge) scoreBadge.textContent = `${score} Pts`;

  if (modal) modal.classList.add('show');
}

function handleVictory({ totalScore, starsWon, successfulStops, commissions, anticipations, meanSSD, levels }) {
  if (typeof window !== 'undefined' && window.audioEngine) {
    window.audioEngine.playVictoryFanfare();
  }

  // Registrar victoria de la Estación 3 y desbloquear Estación 4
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
  for (const cleanup of controlCleanups) {
    cleanup();
  }
  controlCleanups = [];
  controlsInitialized = false;
}

/**
 * Inicializa los controladores de interfaz y el pedal táctil de la Estación 3.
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
  const btnPause = document.getElementById('btnPauseRescueGame');

  // 1. Control táctil evaluado: ECO-GAS (Touch-and-Hold con captura de puntero y verificación de pointerId)
  if (btnGas) {
    const handleGasPointerDown = (e) => {
      if (e.pointerType === 'mouse' && typeof e.button === 'number' && e.button !== 0) return;
      if (typeof e.preventDefault === 'function') e.preventDefault();
      if (typeof e.stopPropagation === 'function') e.stopPropagation();

      const pid = e.pointerId ?? 1;

      // Rechazar multitouch secundario o repetición del mismo puntero ya activo
      if (activeGasPointerId !== null) {
        return;
      }
      if (activeGasKeyCode !== null) {
        return;
      }
      if (!rescueGame || !rescueGame.isRunning || rescueGame.isPaused) {
        return;
      }

      const accepted = rescueGame.pressGas();
      if (!accepted) {
        return;
      }

      activeGasPointerId = pid;
      pointerEventInFlight = false;
      btnGas.classList.add('active');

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
      btnGas.classList.remove('active');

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
          if (resolved && wasStopSignal && typeof window !== 'undefined' && window.audioEngine) {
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
      btnGas.classList.remove('active');

      if (typeof btnGas.releasePointerCapture === 'function' && e.pointerId != null) {
        try {
          if (typeof btnGas.hasPointerCapture !== 'function' || btnGas.hasPointerCapture(cancelledId)) {
            btnGas.releasePointerCapture(cancelledId);
          }
        } catch (_) {}
      }

      try {
        // Cancelación involuntaria del sistema/navegador: interrupción no evaluable, NUNCA éxito
        if (rescueGame) {
          rescueGame.interruptHold('POINTER_CANCEL');
        }
      } finally {
        pointerEventInFlight = false;
      }
    };

    const handleGasLostPointerCapture = (e) => {
      const pid = e.pointerId ?? 1;
      // Si la captura se perdió sin haber pasado por pointerup ni pointercancel, tratar como interrupción involuntaria
      if (activeGasPointerId === null || pid !== activeGasPointerId || pointerEventInFlight) return;
      pointerEventInFlight = true;

      activeGasPointerId = null;
      btnGas.classList.remove('active');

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

  // 2. Botón STOP-FRENO (#btnRescueBrake): conservado en DOM por compatibilidad estructural / modo legado.
  // NO puntúa una acción alternativa en los ensayos evaluables de liberación.
  if (btnBrake) {
    btnBrake.setAttribute('data-pedal-mode', 'legacy-non-scoring');
    const handleBrakeDown = (e) => {
      if (typeof e.preventDefault === 'function') e.preventDefault();
      if (typeof e.stopPropagation === 'function') e.stopPropagation();
      btnBrake.classList.add('active');
      if (typeof window !== 'undefined' && window.audioEngine) {
        window.audioEngine.playBrakeGentle();
      }
      if (rescueGame) {
        rescueGame.pressBrake();
      }
      const instructionEl = document.getElementById('hudRescueInstruction');
      if (instructionEl && rescueGame && (rescueGame.state === STATES.DRIVING_GO || rescueGame.state === STATES.STOP_SIGNAL)) {
        instructionEl.innerHTML = '💡 <b>Recuerda:</b> Mantén <b>ECO-GAS</b> en verde y <b>SUELTA ECO-GAS</b> para frenar.';
      }
      scheduleUiTimeout(() => btnBrake.classList.remove('active'), 250);
    };

    addManagedListener(btnBrake, 'pointerdown', handleBrakeDown);
  }

  // 3. Soporte de accesibilidad por teclado con semántica idéntica Touch-and-Hold + Release
  if (typeof window !== 'undefined') {
    const handleKeyDown = (e) => {
      if (!isRescueScreenActive()) return;

      if (e.code === 'Space' || e.code === 'ArrowRight' || e.code === 'KeyG') {
        if (typeof e.preventDefault === 'function') e.preventDefault();
        if (e.repeat || activeGasPointerId !== null || activeGasKeyCode !== null) return;
        if (rescueGame && rescueGame.pressGas()) {
          activeGasKeyCode = e.code;
          if (btnGas) btnGas.classList.add('active');
        }
      } else if (e.code === 'ArrowDown' || e.code === 'KeyB') {
        if (!e.repeat && rescueGame) {
          if (btnBrake) btnBrake.classList.add('active');
          if (window.audioEngine) window.audioEngine.playBrakeGentle();
          rescueGame.pressBrake();
          scheduleUiTimeout(() => btnBrake && btnBrake.classList.remove('active'), 200);
        }
      } else if (e.code === 'KeyP') {
        if (!e.repeat) {
          pauseRescueGame({ reason: 'KEYBOARD_PAUSE' });
        }
      }
    };

    const handleKeyUp = (e) => {
      if (!isRescueScreenActive()) return;

      if (e.code === 'Space' || e.code === 'ArrowRight' || e.code === 'KeyG') {
        if (activeGasKeyCode === null || e.code !== activeGasKeyCode) return;
        if (typeof e.preventDefault === 'function') e.preventDefault();
        activeGasKeyCode = null;
        if (btnGas) btnGas.classList.remove('active');
        if (rescueGame) {
          const wasStopSignal = rescueGame.state === STATES.STOP_SIGNAL;
          const resolved = rescueGame.releaseGas();
          if (resolved && wasStopSignal && window.audioEngine) {
            window.audioEngine.playBrakeGentle();
          }
        }
      }
    };

    // 4. Interrupciones del sistema: pérdida de foco, visibilidad oculta o rotación a vertical (portrait)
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
      // Si rota a vertical (portrait) durante un ensayo activo, invalidar y pausar sin otorgar éxito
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

  // Modal Victoria: Regresar al Mapa (con Estación 4 desbloqueada)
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
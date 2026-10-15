/**
 * Neuroaventura: RescueGameCoordinator (Estación 3 - Ruta de Rescate)
 * Orquestador UI/DOM y puente entre RescueGameModel, AudioEngine,
 * Navigation, SessionState, StorageRepository y TelemetryEngine.
 */

import {
  RescueGameModel,
  STATES,
  OUTCOMES,
  OBSTACLES
} from './rescue_game_model.js';
import { RescueCanvasEngine } from './rescue_canvas_engine.js';

let rescueGame = null;
let rescueCanvasEngine = null;
let extShowScreen = null;
let controlsInitialized = false;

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
 */
export function startRescueGameSession(level = 1) {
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
  });

  // Inicializar o reanudar el motor gráfico Canvas 2.5D
  if (typeof document !== 'undefined' && typeof document.getElementById === 'function') {
    const canvasEl = document.getElementById('rescue-game-canvas');
    if (canvasEl && typeof canvasEl.getContext === 'function') {
      try {
        const rect = canvasEl.parentElement ? canvasEl.parentElement.getBoundingClientRect() : null;
        const w = (rect && rect.width > 0) ? Math.floor(rect.width) : (window.innerWidth || 960);
        const h = (rect && rect.height > 0) ? Math.floor(rect.height) : (window.innerHeight || 540);
        canvasEl.width = w;
        canvasEl.height = h;

        if (!rescueCanvasEngine) {
          rescueCanvasEngine = new RescueCanvasEngine(canvasEl, {
            onGasPress: () => { if (rescueGame) rescueGame.pressGas(); },
            onGasRelease: () => { if (rescueGame) rescueGame.releaseGas(); },
            onBrakePress: () => { if (rescueGame) rescueGame.pressBrake(); }
          });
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

export function stopRescueGameSession() {
  if (rescueGame && !rescueGame.isDestroyed) {
    rescueGame.stop();
  }
  if (rescueCanvasEngine) {
    rescueCanvasEngine.stop();
  }
}

export function pauseRescueGame() {
  if (rescueGame && rescueGame.isRunning && !rescueGame.isPaused) {
    rescueGame.pause({ supervisor: false });
    const pauseModal = document.getElementById('modalRescuePause');
    if (pauseModal) pauseModal.classList.add('show');
    const road = document.getElementById('rescueRoadContainer');
    if (road) road.classList.remove('driving');
    if (rescueCanvasEngine) rescueCanvasEngine.pause();
  }
}

export function resumeRescueGame() {
  const pauseModal = document.getElementById('modalRescuePause');
  if (pauseModal) pauseModal.classList.remove('show');
  if (rescueGame && rescueGame.isPaused) {
    rescueGame.resume();
    updateHUD();
    if (rescueCanvasEngine) rescueCanvasEngine.resume();
  }
}

function syncKidProfileHUD() {
  const student = (window.sessionState && window.sessionState.currentStudent)
    ? window.sessionState.currentStudent
    : { name: 'Explorador', avatar: '🚑' };

  const avatarEl = document.getElementById('hudKidAvatarRescue');
  if (avatarEl) avatarEl.textContent = student.avatar || '🚑';

  const nameEl = document.getElementById('hudKidNameRescue');
  if (nameEl) nameEl.textContent = (student.name || 'EXPLORADOR').toUpperCase();
}

function updateHUD() {
  if (!rescueGame) return;
  const cfg = rescueGame.levelConfig;

  const levelBadge = document.getElementById('hudRescueLevelBadge');
  if (levelBadge) {
    levelBadge.textContent = `${cfg.badge}: ${cfg.name}`;
  }

  const goalProgress = document.getElementById('hudRescueGoalProgress');
  if (goalProgress) {
    goalProgress.textContent = `🛣️ Tramo ${rescueGame.roundsWon + 1} / ${rescueGame.roundsGoal}`;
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
  const scoreEl = document.getElementById('hudRescueScore');
  if (scoreEl) {
    scoreEl.textContent = `⭐ ${newScore} Pts`;
  }
}

function handleDrivingStateChange({ isDriving, speed }) {
  if (rescueCanvasEngine) {
    rescueCanvasEngine.setDrivingState({ isDriving, speed });
  }

  const road = document.getElementById('rescueRoadContainer');
  const vehicle = document.getElementById('rescueVehicle');
  const viewport = document.querySelector('#screen-game-rescue .rescue-game-viewport');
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

  if (isDriving && window.audioEngine) {
    window.audioEngine.playEngineHum();
  }
}

function handleSignalChange({ signalType, obstacle, text }) {
  if (rescueCanvasEngine) {
    rescueCanvasEngine.setSignalState({ signalType, obstacle, text });
  }

  const light = document.getElementById('rescueSignalLight');
  const signalLabel = document.getElementById('rescueSignalText');
  const obstacleSprite = document.getElementById('rescueObstacleSprite');
  const viewport = document.querySelector('#screen-game-rescue .rescue-game-viewport');

  if (viewport) viewport.classList.toggle('is-stop-signal', signalType === 'STOP');

  if (light) {
    if (signalType === 'STOP') {
      light.classList.add('red');
      light.classList.remove('green');
    } else {
      light.classList.add('green');
      light.classList.remove('red');
    }
  }

  if (signalLabel) {
    signalLabel.textContent = text;
    signalLabel.style.color = signalType === 'STOP' ? '#f43f5e' : '#34d399';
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

  if (signalType === 'STOP' && window.audioEngine) {
    window.audioEngine.playStopSignalAlert();
  }
}

function handleStateChange(state, info) {
  updateHUD();

  const instructionEl = document.getElementById('hudRescueInstruction');
  const worldStatus = document.getElementById('rescueWorldStatus');
  if (!instructionEl) return;

  if (state === STATES.PREPARING) {
    if (worldStatus) worldStatus.textContent = 'Ambulancia ecológica lista: lleva el botiquín al mirador.';
    instructionEl.innerHTML = '🚦 <b>Preparado:</b> Revisa la carretera y mantén listos tus pedales.';
    const light = document.getElementById('rescueSignalLight');
    if (light) {
      light.classList.remove('red');
      light.classList.remove('green');
    }
  } else if (state === STATES.DRIVING_GO) {
    if (worldStatus) worldStatus.textContent = 'Camino libre: avanza con calma hacia el mirador.';
    instructionEl.innerHTML = '⚡ <b>Misión:</b> ¡Mantén presionado <b>ECO-GAS</b> para avanzar!';
  } else if (state === STATES.STOP_SIGNAL) {
    if (worldStatus) worldStatus.textContent = '¡Alto en la ruta! Protege a la fauna y frena a tiempo.';
    instructionEl.innerHTML = '🛑 <b>¡ALTO!</b> Suelta el gas y toca <b>FRENO</b> de inmediato.';
  } else if (state === STATES.FEEDBACK) {
    // Mantener la instrucción visible
  }
}

function handleTrialFeedback(trialResult) {
  const toast = document.getElementById('rescueFeedbackToast');
  const dome = document.getElementById('rescueMagneticDome');
  const { outcome, isSuccess, obstacleName } = trialResult;

  if (toast) {
    toast.classList.remove('success', 'gentle-error', 'show');

    if (isSuccess) {
      if (rescueCanvasEngine) {
        if (outcome === OUTCOMES.SUCCESSFUL_STOP) rescueCanvasEngine.triggerBrakeEffect();
        rescueCanvasEngine.triggerSuccessEffect();
      }
      toast.classList.add('success');
      const msg = outcome === OUTCOMES.SUCCESSFUL_STOP
        ? (obstacleName ? `🛑 ¡Frenado a tiempo! ${obstacleName} protegida. (+15 Pts)` : '🛑 ¡Frenado de emergencia exitoso a tiempo! (+15 Pts)')
        : '⚡ ¡Tramo completado con velocidad ecológica! (+10 Pts)';

      toast.innerHTML = `
        <span style="font-size: 26px;">🎉</span>
        <div>
          <b>¡Excelente Reflejo!</b>
          <div style="font-size: 13px;">${msg}</div>
        </div>
      `;
      if (window.audioEngine) window.audioEngine.playEmergencyRescueChime();
    } else {
      toast.classList.add('gentle-error');
      let msg = 'Respira con calma. ¡Probemos el siguiente tramo!';

      if (outcome === OUTCOMES.COMMISSION) {
        if (rescueCanvasEngine) rescueCanvasEngine.triggerShieldEffect();
        msg = '⚡ ¡El escudo magnético protegió a la fauna! No te preocupes, la ruta sigue segura.';
        if (dome) {
          dome.classList.add('active');
          setTimeout(() => dome.classList.remove('active'), 1800);
        }
        if (window.audioEngine) window.audioEngine.playMagneticDome();
      } else if (outcome === OUTCOMES.ANTICIPATION) {
        msg = '¡Frenaste antes de tiempo! Espera a ver la luz roja o al animalito para frenar.';
        if (window.audioEngine) window.audioEngine.playMildAlert();
      } else if (outcome === OUTCOMES.GO_OMISSION) {
        msg = '¡Recuerda acelerar con ECO-GAS cuando la luz esté en verde!';
        if (window.audioEngine) window.audioEngine.playMildAlert();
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
    setTimeout(() => {
      if (toast) toast.classList.remove('show');
    }, 1400);
  }

  // Ocultar sprite del obstáculo al terminar el ensayo
  const obstacleSprite = document.getElementById('rescueObstacleSprite');
  if (obstacleSprite) {
    obstacleSprite.classList.remove('visible', 'crossing');
  }

  // Registrar ensayo en TelemetryEngine y persistir en StorageRepository
  if (window.TelemetryEngine && window.StorageRepository && window.sessionState) {
    const trialEvent = window.TelemetryEngine.createRescueTrialEvent({
      sessionId: window.sessionState.sessionId,
      anonChildId: window.sessionState.currentStudent.id,
      trialIndex: trialResult.trialIndex,
      level: trialResult.level,
      signalType: trialResult.signalType,
      obstacle: trialResult.obstacle,
      ssdMs: trialResult.ssdMs,
      goOnsetTimestamp: trialResult.goOnsetTimestamp,
      stopOnsetTimestamp: trialResult.stopOnsetTimestamp,
      actionTimestamp: trialResult.actionTimestamp,
      action: outcome === OUTCOMES.SUCCESSFUL_STOP ? 'BRAKE' : (outcome === OUTCOMES.COMMISSION ? 'GAS_CONTINUE' : 'BRAKE_EARLY'),
      outcome: trialResult.outcome,
      extraContext: {
        score: trialResult.score,
        roundsWon: trialResult.roundsWon,
        energy: trialResult.energy
      }
    });

    window.StorageRepository.saveEvent(trialEvent);
  }
}

function handleLevelComplete({ level, score, starsWon }) {
  if (window.audioEngine) {
    window.audioEngine.playVictoryFanfare();
  }

  // Persistir progreso de nivel en sessionState
  if (window.sessionState) {
    window.sessionState.recordRescueLevelProgress(level, score);
  }

  const modal = document.getElementById('modalRescueLevelComplete');
  const title = document.getElementById('rescueLevelCompleteTitle');
  const subtitle = document.getElementById('rescueLevelCompleteSubtitle');
  const scoreBadge = document.getElementById('rescueLevelCompleteScore');

  if (title) title.textContent = `¡Nivel ${level} Superado!`;
  if (subtitle) subtitle.textContent = `¡Has demostrado un control inhibitorio y reflejos excelentes en la Ruta de Rescate!`;
  if (scoreBadge) scoreBadge.textContent = `${score} Pts`;

  if (modal) modal.classList.add('show');
}

function handleVictory({ totalScore, starsWon, successfulStops }) {
  if (window.audioEngine) {
    window.audioEngine.playVictoryFanfare();
  }

  // Registrar victoria de la Estación 3 y desbloquear Estación 4
  if (window.sessionState) {
    window.sessionState.recordGame3Completion({
      score: totalScore,
      starsWon,
      successfulStops,
      level: 3
    });
  }

  const modal = document.getElementById('modalRescueVictory');
  const scoreEl = document.getElementById('rescueVictoryScore');
  const stopsEl = document.getElementById('rescueVictoryStops');
  if (scoreEl) scoreEl.textContent = `${totalScore} Pts`;
  if (stopsEl) stopsEl.textContent = `${successfulStops}`;

  if (modal) modal.classList.add('show');
}

/**
 * Inicializa los controladores de interfaz y pedales táctiles de la Estación 3.
 */
export function initRescueGameControls(options = {}) {
  if (controlsInitialized) return;
  controlsInitialized = true;
  extShowScreen = options.showScreen || null;

  const btnGas = document.getElementById('btnRescueGas');
  const btnBrake = document.getElementById('btnRescueBrake');
  const btnPause = document.getElementById('btnPauseRescueGame');

  // Control táctil Eco-Gas (Touch target >= 48px con PointerEvents)
  if (btnGas) {
    const handleGasDown = (e) => {
      e.preventDefault();
      btnGas.classList.add('active');
      if (rescueGame) rescueGame.pressGas();
    };

    const handleGasUp = (e) => {
      e.preventDefault();
      btnGas.classList.remove('active');
      if (rescueGame) rescueGame.releaseGas();
    };

    btnGas.addEventListener('pointerdown', handleGasDown);
    btnGas.addEventListener('pointerup', handleGasUp);
    btnGas.addEventListener('pointercancel', handleGasUp);
    btnGas.addEventListener('pointerleave', handleGasUp);
  }

  // Control táctil Stop-Brake (Touch target >= 48px con PointerEvents)
  if (btnBrake) {
    const handleBrakeDown = (e) => {
      e.preventDefault();
      btnBrake.classList.add('active');
      if (window.audioEngine) window.audioEngine.playBrakeGentle();
      if (rescueGame) rescueGame.pressBrake();
      setTimeout(() => btnBrake.classList.remove('active'), 250);
    };

    btnBrake.addEventListener('pointerdown', handleBrakeDown);
  }

  // Soporte de accesibilidad por teclado (Space / Flechas)
  if (typeof window !== 'undefined') {
    window.addEventListener('keydown', (e) => {
      const rescueScreen = document.getElementById('screen-game-rescue');
      if (!rescueScreen || !rescueScreen.classList.contains('active')) return;

      if (e.code === 'Space' || e.code === 'ArrowRight' || e.code === 'KeyG') {
        if (!e.repeat && rescueGame) {
          if (btnGas) btnGas.classList.add('active');
          rescueGame.pressGas();
        }
      } else if (e.code === 'ArrowDown' || e.code === 'KeyB' || e.code === 'Enter') {
        if (!e.repeat && rescueGame) {
          if (btnBrake) btnBrake.classList.add('active');
          if (window.audioEngine) window.audioEngine.playBrakeGentle();
          rescueGame.pressBrake();
          setTimeout(() => btnBrake && btnBrake.classList.remove('active'), 200);
        }
      }
    });

    window.addEventListener('keyup', (e) => {
      const rescueScreen = document.getElementById('screen-game-rescue');
      if (!rescueScreen || !rescueScreen.classList.contains('active')) return;

      if (e.code === 'Space' || e.code === 'ArrowRight' || e.code === 'KeyG') {
        if (btnGas) btnGas.classList.remove('active');
        if (rescueGame) rescueGame.releaseGas();
      }
    });
  }

  // Botón Pausa en HUD
  if (btnPause) {
    btnPause.addEventListener('click', () => {
      pauseRescueGame();
    });
  }

  // Modal Pausa: Reanudar
  const btnResume = document.getElementById('btnResumeRescuePause');
  if (btnResume) {
    btnResume.addEventListener('click', () => {
      resumeRescueGame();
    });
  }

  // Modal Pausa: Reiniciar Nivel
  const btnRestart = document.getElementById('btnRestartRescuePause');
  if (btnRestart) {
    btnRestart.addEventListener('click', () => {
      const modal = document.getElementById('modalRescuePause');
      if (modal) modal.classList.remove('show');
      if (rescueGame) {
        rescueGame.setLevel(rescueGame.currentLevel);
        rescueGame.start();
      }
    });
  }

  // Modal Pausa: Salir al Mapa
  const btnExitPause = document.getElementById('btnExitRescuePauseToMap');
  if (btnExitPause) {
    btnExitPause.addEventListener('click', () => {
      const modal = document.getElementById('modalRescuePause');
      if (modal) modal.classList.remove('show');
      stopRescueGameSession();
      if (extShowScreen) extShowScreen('screen-map');
    });
  }

  // Modal Nivel Completo: Avanzar de Nivel
  const btnNextLevel = document.getElementById('btnNextRescueLevel');
  if (btnNextLevel) {
    btnNextLevel.addEventListener('click', () => {
      const modal = document.getElementById('modalRescueLevelComplete');
      if (modal) modal.classList.remove('show');
      if (rescueGame) {
        const nextLvl = rescueGame.currentLevel + 1;
        rescueGame.setLevel(nextLvl);
        rescueGame.start();
      }
    });
  }

  // Modal Nivel Completo: Salir al Mapa
  const btnLevelExit = document.getElementById('btnRescueLevelExitToMap');
  if (btnLevelExit) {
    btnLevelExit.addEventListener('click', () => {
      const modal = document.getElementById('modalRescueLevelComplete');
      if (modal) modal.classList.remove('show');
      stopRescueGameSession();
      if (extShowScreen) extShowScreen('screen-map');
    });
  }

  // Modal Victoria: Regresar al Mapa (con Estación 4 desbloqueada)
  const btnVictoryNext = document.getElementById('btnRescueVictoryNext');
  if (btnVictoryNext) {
    btnVictoryNext.addEventListener('click', () => {
      const modal = document.getElementById('modalRescueVictory');
      if (modal) modal.classList.remove('show');
      stopRescueGameSession();
      if (extShowScreen) extShowScreen('screen-map');
    });
  }
}

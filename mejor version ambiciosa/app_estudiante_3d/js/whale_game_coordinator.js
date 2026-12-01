import {
  GameModule,
  SystemClock,
  SystemRNG,
  SystemScheduler
} from './game_module.js';
import { getEffectiveCanvasDpr, isCapacitorNativePlatform } from './platform_adapter.js';
import './whale_3d_renderer.js';

export {
  GameModule,
  SystemClock,
  SystemRNG,
  SystemScheduler
};

let whaleGame = null;
const savedLevelPolaroidsByStudent = {};
let levelModalAction = 'advance'; // 'advance' | 'retry'
let extShowScreen = null;

export function getWhaleGame() {
  return whaleGame;
}

/**
 * Acceso al seam explícito de QA del motor de ballenas (Tarea A-115).
 * @returns {Object|null}
 */
export function getWhaleGameQA() {
  return whaleGame ? whaleGame.qa : null;
}

export function getSavedLevelPolaroids() {
  const studentId = (typeof window !== 'undefined' && window.sessionState && window.sessionState.currentStudent && window.sessionState.currentStudent.id) || 'default';
  return savedLevelPolaroidsByStudent[studentId] || {};
}

export function clearStudentWhaleSession() {
  const studentId = (typeof window !== 'undefined' && window.sessionState && window.sessionState.currentStudent && window.sessionState.currentStudent.id) || 'default';
  savedLevelPolaroidsByStudent[studentId] = {};
  if (whaleGame) {
    whaleGame.polaroids = [];
    whaleGame.levelPhotos = 0;
    whaleGame.isLevelWon = false;
    whaleGame.score = 0;
    whaleGame.totalHits = 0;
    whaleGame.commissions = 0;
    whaleGame.omissions = 0;
    whaleGame.calmStreak = 0;
    whaleGame.whales = [];
    whaleGame.distractors = [];
  }
}

let resizeOrientationListenerBound = false;
let boundKeydownAction = null;
let boundKeydownPause = null;

/**
 * Libera listeners globales registrados por el coordinador (limpieza y desmontaje).
 */
export function cleanupWhaleGameControls() {
  if (typeof window !== 'undefined' && typeof window.removeEventListener === 'function') {
    if (resizeOrientationListenerBound) {
      window.removeEventListener('resize', handleViewportResize);
      window.removeEventListener('orientationchange', handleViewportResize);
      resizeOrientationListenerBound = false;
    }
    if (boundKeydownAction) {
      window.removeEventListener('keydown', boundKeydownAction);
      boundKeydownAction = null;
    }
    if (boundKeydownPause) {
      window.removeEventListener('keydown', boundKeydownPause);
      boundKeydownPause = null;
    }
  }
}

/**
 * Gestiona el reajuste del viewport y congelamiento seguro si entra en orientación portrait rechazada.
 */
export function handleViewportResize() {
  if (typeof window === 'undefined') return;
  const isPortrait = (window.innerHeight > window.innerWidth) ||
    (window.matchMedia && window.matchMedia('(orientation: portrait)').matches);
  if (whaleGame && !whaleGame.isDestroyed) {
    if (isPortrait) {
      if (whaleGame.isRunning && !whaleGame.isPaused) {
        whaleGame.pause({ supervisor: true });
        const pauseModal = document.getElementById('modalGamePause');
        if (pauseModal) pauseModal.classList.add('show');
      }
    } else {
      // Releer DPR en cada cambio de viewport: Android/WebView puede cambiar
      // densidad efectiva al pasar entre ventanas o emulación sin reconstruir el motor.
      const dpr = getEffectiveCanvasDpr(
        window.devicePixelRatio,
        isCapacitorNativePlatform()
      );
      whaleGame.resize(undefined, undefined, dpr);
    }
  }
}

/**
 * Inicializa los controladores de interfaz, teclado y modales para el Minijuego de Ballenas.
 * @param {Object} options
 * @param {Function} options.showScreen Funcion de transicion de pantallas
 */
export function initWhaleGameControls(options = {}) {
  extShowScreen = options.showScreen || window.showScreen;

  // Escuchar redimensionamiento de ventana y cambio de orientación para ajustar canvas y congelar gameplay si es portrait (VS-03)
  if (!resizeOrientationListenerBound && typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    window.addEventListener('resize', handleViewportResize);
    window.addEventListener('orientationchange', handleViewportResize);
    resizeOrientationListenerBound = true;
  }

  // Soporte de accesibilidad para teclado (Barra espaciadora o Enter) - registrar solo una vez
  if (!boundKeydownAction && typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    boundKeydownAction = (e) => {
      if (e.code === 'Space' || e.code === 'Enter') {
        const gameScreen = document.getElementById('screen-game-whale');
        if (gameScreen && gameScreen.classList.contains('active')) {
          e.preventDefault();
          if (whaleGame) {
            whaleGame.takePhoto();
          }
        }
      }
    };
    window.addEventListener('keydown', boundKeydownAction);
  }

  const btnExit = document.getElementById('btnExitGameToMap');
  if (btnExit) {
    btnExit.addEventListener('click', () => {
      if (extShowScreen) extShowScreen('screen-map');
    });
  }

  const btnVictoryNext = document.getElementById('btnWhaleVictoryNext');
  if (btnVictoryNext) {
    btnVictoryNext.addEventListener('click', () => {
      const modalVic = document.getElementById('modalWhaleVictory');
      if (modalVic) modalVic.classList.remove('show');

      // Desbloquear Minijuego 2 y volver al mapa con la nueva estacion abierta
      if (window.sessionState) {
        window.sessionState.recordLevelProgress(1, 5, whaleGame ? whaleGame.score : 200);
        window.sessionState.recordGame1Completion({
          hits: whaleGame ? whaleGame.totalHits : 15,
          commissions: whaleGame ? whaleGame.commissions : 1,
          omissions: whaleGame ? whaleGame.omissions : 0,
          score: whaleGame ? whaleGame.score : 160,
          starsWon: 3
        });
      }
      if (extShowScreen) extShowScreen('screen-map');
    });
  }

  // Boton de Pausa en HUD
  const btnPause = document.getElementById('btnPauseGame');
  if (btnPause) {
    btnPause.addEventListener('click', () => {
      pauseWhaleGame();
    });
  }

  // Boton de Cámara 3D en Estación 1
  const btnCam3D = document.getElementById('btnWhaleCamera3D');
  if (btnCam3D && !btnCam3D.__boundCam3D) {
    btnCam3D.__boundCam3D = true;
    const presets = [
      { id: 'proa', label: '🎥 Proa' },
      { id: 'mirador', label: '🎥 Mirador' },
      { id: 'cine', label: '🎥 Cine' }
    ];
    let camIdx = 0;
    btnCam3D.addEventListener('click', () => {
      camIdx = (camIdx + 1) % presets.length;
      const p = presets[camIdx];
      btnCam3D.textContent = p.label;
      if (whaleGame && typeof whaleGame.setCameraPreset === 'function') {
        whaleGame.setCameraPreset(p.id);
      }
      if (window.audioEngine) window.audioEngine.playButtonTap();
    });
  }

  // Botones del Modal de Pausa
  const btnResume = document.getElementById('btnResumePause');
  if (btnResume) {
    btnResume.addEventListener('click', () => {
      resumeWhaleGame();
    });
  }

  const btnRestart = document.getElementById('btnRestartLevelPause');
  if (btnRestart) {
    btnRestart.addEventListener('click', () => {
      const modal = document.getElementById('modalGamePause');
      if (modal) modal.classList.remove('show');
      if (whaleGame) {
        whaleGame.setLevel(whaleGame.currentLevel);
        whaleGame.resume({ supervisor: true });
      }
      if (window.audioEngine) window.audioEngine.playButtonTap();
    });
  }

  const btnExitPause = document.getElementById('btnExitPauseToMap');
  if (btnExitPause) {
    btnExitPause.addEventListener('click', () => {
      const modal = document.getElementById('modalGamePause');
      if (modal) modal.classList.remove('show');
      if (whaleGame) whaleGame.stop();
      if (extShowScreen) extShowScreen('screen-map');
    });
  }

  // Teclado para Pausa (P o Escape) - registrar solo una vez
  if (!boundKeydownPause && typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    boundKeydownPause = (e) => {
      if (e.code === 'KeyP' || e.code === 'Escape') {
        const gameScreen = document.getElementById('screen-game-whale');
        if (gameScreen && gameScreen.classList.contains('active')) {
          const pauseModal = document.getElementById('modalGamePause');
          const levelModal = document.getElementById('modalSelectLevel');
          if (levelModal && levelModal.classList.contains('show')) {
            closeLevelSelectorModal();
            return;
          }
          if (pauseModal && pauseModal.classList.contains('show')) {
            resumeWhaleGame();
          } else {
            pauseWhaleGame();
          }
        }
      }
    };
    window.addEventListener('keydown', boundKeydownPause);
  }

  // Selector de Niveles para Docente / Supervisor (A-111: portal protegido fuera del HUD del niño)
  const btnOpenLevelSelect = document.getElementById('btnOpenLevelSelect');
  if (btnOpenLevelSelect) {
    btnOpenLevelSelect.addEventListener('click', () => {
      openLevelSelectorModal();
    });
  }

  const btnCloseLevelSelect = document.getElementById('btnCloseLevelSelect');
  if (btnCloseLevelSelect) {
    btnCloseLevelSelect.addEventListener('click', () => {
      closeLevelSelectorModal();
    });
  }

  // Tarjetas y botones de seleccion de nivel
  const levelSelectCards = (typeof document !== 'undefined' && typeof document.querySelectorAll === 'function')
    ? document.querySelectorAll('.level-select-card')
    : [];
  levelSelectCards.forEach(card => {
    card.addEventListener('click', () => {
      const lvl = parseInt(card.getAttribute('data-level'), 10);
      if (lvl && !isNaN(lvl)) {
        selectWhaleLevel(lvl);
      }
    });
  });

  const levelSelectBtns = (typeof document !== 'undefined' && typeof document.querySelectorAll === 'function')
    ? document.querySelectorAll('.btn-select-lvl')
    : [];
  levelSelectBtns.forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const lvl = parseInt(btn.getAttribute('data-level'), 10);
      if (lvl && !isNaN(lvl)) {
        selectWhaleLevel(lvl);
      }
    });
  });

  // Boton Siguiente Nivel / Reintentar en Modal de Nivel Completado
  const btnNextLevel = document.getElementById('btnNextWhaleLevel');
  if (btnNextLevel) {
    btnNextLevel.addEventListener('click', () => {
      const modalLC = document.getElementById('modalLevelComplete');
      if (modalLC) modalLC.classList.remove('show');
      if (!whaleGame) return;

      if (levelModalAction === 'retry') {
        whaleGame.setLevel(whaleGame.currentLevel || 1);
        whaleGame.resume({ supervisor: true });
      } else {
        if (whaleGame.currentLevel < 5) {
          const nextLvl = whaleGame.currentLevel + 1;
          window.sessionState?.setStationLastLevel?.(1, nextLvl);
          whaleGame.setLevel(nextLvl);
          whaleGame.resume({ supervisor: true });
        } else {
          openWhaleVictoryModal();
        }
      }
    });
  }

  // Boton Salir al Mapa desde Nivel Completado
  const btnLevelExit = document.getElementById('btnLevelExitToMap');
  if (btnLevelExit) {
    btnLevelExit.addEventListener('click', () => {
      const modalLC = document.getElementById('modalLevelComplete');
      if (modalLC) modalLC.classList.remove('show');
      if (extShowScreen) extShowScreen('screen-map');
    });
  }

  // Boton de Alternar Audio
  const audioBtn = document.getElementById('btnToggleAudio');
  if (audioBtn) {
    audioBtn.addEventListener('click', () => {
      if (window.audioEngine) {
        const enabled = window.audioEngine.toggleSound();
        audioBtn.innerText = enabled ? '🔊' : '🔇';
      }
    });
  }
}

/**
 * Pausa la expedicion en curso y abre el modal de pausa.
 */
export function pauseWhaleGame() {
  if (whaleGame) whaleGame.pause({ supervisor: true });
  if (typeof window !== 'undefined' && typeof window.resetSupervisorGate === 'function') {
    window.resetSupervisorGate();
  }
  const modal = document.getElementById('modalGamePause');
  if (modal) modal.classList.add('show');
  if (window.audioEngine) window.audioEngine.playButtonTap();
}

/**
 * Reanuda la expedicion y oculta el modal de pausa.
 */
export function resumeWhaleGame() {
  const modal = document.getElementById('modalGamePause');
  if (modal) modal.classList.remove('show');
  if (typeof window !== 'undefined' && typeof window.resetSupervisorGate === 'function') {
    window.resetSupervisorGate();
  }
  if (whaleGame) whaleGame.resume({ supervisor: true });
  if (window.audioEngine) window.audioEngine.playButtonTap();
}

/**
 * Abre el selector libre de niveles (1 a 5).
 */
export function openLevelSelectorModal() {
  if (whaleGame) whaleGame.pause({ supervisor: true });
  const modal = document.getElementById('modalSelectLevel');
  if (modal) {
    modal.classList.add('show');
    const currentLvl = whaleGame ? whaleGame.currentLevel : 1;
    document.querySelectorAll('.level-select-card').forEach(card => {
      const cardLvl = parseInt(card.getAttribute('data-level'), 10);
      if (cardLvl === currentLvl) {
        card.style.borderColor = '#0284c7';
        card.style.boxShadow = '0 0 0 3px rgba(2, 132, 199, 0.3)';
      } else {
        card.style.borderColor = cardLvl === 5 ? '#fde047' : '#bae6fd';
        card.style.boxShadow = 'none';
      }
    });
  }
  if (window.audioEngine) window.audioEngine.playButtonTap();
}

/**
 * Cierra el selector libre de niveles.
 */
export function closeLevelSelectorModal() {
  const modal = document.getElementById('modalSelectLevel');
  if (modal) modal.classList.remove('show');
  const pauseModal = document.getElementById('modalGamePause');
  const isPauseOpen = pauseModal && pauseModal.classList.contains('show');
  if (whaleGame && !isPauseOpen) whaleGame.resume({ supervisor: true });
  if (window.audioEngine) window.audioEngine.playButtonTap();
}

/**
 * Establece un nivel determinado y reanuda el juego.
 */
export function selectWhaleLevel(levelNum) {
  const modal = document.getElementById('modalSelectLevel');
  if (modal) modal.classList.remove('show');
  const pauseModal = document.getElementById('modalGamePause');
  if (pauseModal) pauseModal.classList.remove('show');
  if (typeof window !== 'undefined' && typeof window.resetSupervisorGate === 'function') {
    window.resetSupervisorGate();
  }
  const normalizedLevel = Math.max(1, Math.min(5, Number(levelNum) || 1));
  if (typeof window !== 'undefined') {
    window.sessionState?.setStationLastLevel?.(1, normalizedLevel);
  }
  if (whaleGame) {
    whaleGame.setLevel(normalizedLevel);
    whaleGame.resume({ supervisor: true });
    const cfg = whaleGame.getEffectiveLevelConfig(normalizedLevel);
    syncGameTimerWithConfig(cfg);
  }
  if (window.audioEngine) window.audioEngine.playPositiveReward();
}

/**
 * Detiene la sesion de juego activa si existe.
 * @param {Object} [options]
 * @param {boolean} [options.destroy] Si es true, destruye completamente la instancia del motor y libera recursos.
 */
export function stopWhaleGameSession(options = {}) {
  if (typeof window !== 'undefined' && window.whaleGameTimerInterval) {
    clearInterval(window.whaleGameTimerInterval);
    window.whaleGameTimerInterval = null;
  }
  if (whaleGame) {
    if (options && options.destroy && typeof whaleGame.destroy === 'function') {
      whaleGame.destroy();
      whaleGame = null;
      if (typeof window !== 'undefined') {
        window.whaleGame = null;
      }
    } else {
      whaleGame.stop();
    }
  }
  if (typeof window !== 'undefined' && typeof window.resetSupervisorGate === 'function') {
    window.resetSupervisorGate();
  }
}

/**
 * Destruye de forma completa y segura la instancia del motor de ballenas.
 */
export function destroyWhaleGameSession() {
  stopWhaleGameSession({ destroy: true });
  cleanupWhaleGameControls();
}

/**
 * Resuelve la clase WhaleCanvasEngine desde globalThis o window con compatibilidad garantizada.
 */
export function getWhaleCanvasEngineClass() {
  if (typeof globalThis !== 'undefined' && globalThis.WhaleCanvasEngine) {
    return globalThis.WhaleCanvasEngine;
  }
  if (typeof window !== 'undefined' && window.WhaleCanvasEngine) {
    return window.WhaleCanvasEngine;
  }
  return null;
}

/**
 * Inicia o reanuda la sesion de juego en el canvas con soporte para inyeccion de opciones.
 * @param {Object} [options] Opciones inyectables (clock, rng, scheduler, engineClass)
 */
export function startWhaleGameSession(options = {}) {
  if (!whaleGame) {
    const EngineClass = (options && options.engineClass) || getWhaleCanvasEngineClass();
    if (!EngineClass) {
      console.error('[WhaleGameCoordinator] WhaleCanvasEngine no disponible.');
      return;
    }

    const engineOptions = Object.assign({}, options);

    whaleGame = new EngineClass('whale-game-canvas', {
      onHit: (score, totalHits, levelPhotos, targetGoal, calmStreak) => {
        const scoreEl = document.getElementById('hudWhaleScore');
        if (scoreEl) scoreEl.innerText = `⭐ ${score} Pts`;

        const goalEl = document.getElementById('hudWhaleGoalProgress');
        if (goalEl) goalEl.innerText = `📸 ${levelPhotos} / ${targetGoal} Fotos`;

        const streakEl = document.getElementById('hudCalmStreak');
        if (streakEl) {
          if (calmStreak >= 2) {
            streakEl.style.display = 'flex';
            streakEl.innerText = calmStreak >= 3 ? `⭐ Racha x${calmStreak} (x2 🔥)` : `⭐ Racha x${calmStreak}`;
          } else {
            streakEl.style.display = 'none';
          }
        }
      },
      onCommission: (_target, score) => {
        const scoreEl = document.getElementById('hudWhaleScore');
        if (scoreEl) scoreEl.innerText = `⭐ ${score} Pts`;
        const streakEl = document.getElementById('hudCalmStreak');
        if (streakEl) streakEl.style.display = 'none';
      },
      onMiss: (score) => {
        const scoreEl = document.getElementById('hudWhaleScore');
        if (scoreEl) scoreEl.innerText = `⭐ ${score} Pts`;
        const streakEl = document.getElementById('hudCalmStreak');
        if (streakEl) streakEl.style.display = 'none';
      },
      onLevelChange: (_levelNum, config) => {
        const badge = document.getElementById('hudWhaleLevelBadge');
        if (badge) badge.innerText = `${config.badge}: ${config.name}`;
        const goalEl = document.getElementById('hudWhaleGoalProgress');
        if (goalEl) goalEl.innerText = `📸 0 / ${config.targetGoal} Fotos`;
        const instr = document.getElementById('hudWhaleInstruction');
        if (instr) {
          const concisePrompts = {
            1: '¡Toca la ballena al saltar! Evita otros animales.',
            2: '¡Cuidado con piqueros patas azules! Solo ballenas.',
            3: '¡Cuidado con tortugas y cangrejos! Solo ballenas.',
            4: '¡Cuidado con las iguanas marinas! Solo ballenas.',
            5: '¡Gran desafío! Solo fotos a ballenas.'
          };
          const promptText = concisePrompts[config.level] || config.description;
          instr.innerHTML = `💡 <b>${config.name}:</b> ${promptText}`;
        }
        syncGameTimerWithConfig(config);
      },
      onLevelComplete: (levelNum, totalScore, stats) => {
        if (window.whaleGameTimerInterval) {
          clearInterval(window.whaleGameTimerInterval);
          window.whaleGameTimerInterval = null;
        }
        const modal = document.getElementById('modalLevelComplete');
        const titleEl = document.getElementById('levelCompleteTitle');
        if (titleEl) titleEl.innerText = `¡Nivel ${levelNum} Superado!`;
        const subEl = document.getElementById('levelCompleteSubtitle');
        if (subEl) subEl.innerText = `¡Completaste tus ${stats.photos} fotos en ${stats.levelName}!`;
        const scoreEl = document.getElementById('levelCompleteScore');
        if (scoreEl) scoreEl.innerText = `+${totalScore} Pts`;
        const photosEl = document.getElementById('levelCompletePhotos');
        if (photosEl) photosEl.innerText = `${stats.photos} / ${stats.photos}`;

        levelModalAction = 'advance';
        const nextBtn = document.getElementById('btnNextWhaleLevel');
        if (nextBtn) {
          if (levelNum < 5) {
            nextBtn.innerText = `¡Avanzar al Nivel ${levelNum + 1}! ➔`;
          } else {
            nextBtn.innerText = `¡Completar Estación y Ganar Llave! 🏆`;
          }
        }

        if (window.sessionState) {
          window.sessionState.recordLevelProgress(1, levelNum, totalScore);
        }

        if (modal) modal.classList.add('show');
      },
      onPolaroid: (polaroids) => {
        if (polaroids && polaroids.length > 0) {
          const studentId = (typeof window !== 'undefined' && window.sessionState && window.sessionState.currentStudent && window.sessionState.currentStudent.id) || 'default';
          if (!savedLevelPolaroidsByStudent[studentId]) {
            savedLevelPolaroidsByStudent[studentId] = {};
          }
          polaroids.forEach(p => {
            if (p && p.level) {
              savedLevelPolaroidsByStudent[studentId][p.level] = p;
            }
          });
        }
        const tray = document.getElementById('polaroidTrayThumbnails');
        if (!tray) return;
        tray.innerHTML = '';
        polaroids.slice(0, 4).forEach(p => {
          const item = document.createElement('button');
          item.type = 'button';
          item.className = 'polaroid-thumbnail';
          item.title = `Toca para ver tu foto de ${p.poseTitle}`;
          item.setAttribute('aria-label', `Ver foto de expedición: ${p.poseTitle}`);
          if (p.dataUrl) {
            item.innerHTML = `<img src="${p.dataUrl}" style="width: 100%; height: 100%; object-fit: cover; border-radius: 2px;">`;
          } else {
            item.innerText = '🐋';
          }
          item.addEventListener('click', () => openPolaroidModal(p));
          tray.appendChild(item);
        });
      }
    }, engineOptions);

    // Adaptador transitorio global para compatibilidad con suites E2E y scripts QA
    window.whaleGame = whaleGame;
    window.getWhaleGameQA = getWhaleGameQA;
    window.selectWhaleLevel = selectWhaleLevel;
  }

  const desiredResumeLevel = (options && Number(options.level) >= 1)
    ? Math.max(1, Math.min(5, Number(options.level)))
    : (window.sessionState?.getStationLastLevel?.(1) || whaleGame.currentLevel || 1);

  // Si el nivel ya fue ganado anteriormente, o si el usuario tenia avance en otro nivel (ej. Nivel 4), abrir ahi directamente
  if (whaleGame.isLevelWon || whaleGame.currentLevel !== desiredResumeLevel) {
    whaleGame.setLevel(desiredResumeLevel);
  }
  window.sessionState?.setStationLastLevel?.(1, whaleGame.currentLevel || desiredResumeLevel);
  const modalLC = document.getElementById('modalLevelComplete');
  if (modalLC) modalLC.classList.remove('show');

  whaleGame.resize();
  whaleGame.start();

  // Sincronizar temporizador de cuenta regresiva segun el nivel actual
  const currentLvlCfg = whaleGame.getEffectiveLevelConfig(whaleGame.currentLevel || 1);
  syncGameTimerWithConfig(currentLvlCfg);
}

/**
 * Sincroniza el temporizador visual y la cadencia de cuenta regresiva segun la configuracion.
 */
export function syncGameTimerWithConfig(config) {
  if (window.whaleGameTimerInterval) {
    clearInterval(window.whaleGameTimerInterval);
    window.whaleGameTimerInterval = null;
  }

  const timerLabel = document.getElementById('hudGameTimer');
  const timerBadge = timerLabel ? timerLabel.closest('.hud-badge') || timerLabel.parentElement : null;

  const isEnabled = config && config.countdownEnabled !== false;
  const totalSeconds = (config && config.countdownTime !== undefined) ? parseInt(config.countdownTime, 10) : 120;

  window.whaleGameCountdownEnabled = isEnabled;
  window.whaleGameCurrentTotalTime = totalSeconds;

  if (!isEnabled) {
    if (timerLabel) timerLabel.innerText = '∞ Libre';
    if (timerBadge) {
      timerBadge.title = 'Modo Libre: Sin límite de tiempo (exploración relajada)';
      timerBadge.style.background = '#ecfdf5';
      timerBadge.style.borderColor = '#86efac';
      timerBadge.style.color = '#065f46';
    }
    return;
  }

  // Cuenta regresiva activa
  window.whaleGameTimeLeft = totalSeconds;
  if (timerBadge) {
    timerBadge.title = `Tiempo límite de la misión: ${totalSeconds}s`;
    timerBadge.style.background = '';
    timerBadge.style.borderColor = '';
    timerBadge.style.color = '';
  }

  const updateDisplay = () => {
    if (!timerLabel) return;
    const m = Math.floor(window.whaleGameTimeLeft / 60);
    const s = String(window.whaleGameTimeLeft % 60).padStart(2, '0');
    timerLabel.innerText = `${m}:${s}`;
  };

  updateDisplay();

  window.whaleGameTimerInterval = setInterval(() => {
    if (!whaleGame || whaleGame.isDestroyed) {
      clearInterval(window.whaleGameTimerInterval);
      window.whaleGameTimerInterval = null;
      return;
    }
    if (!whaleGame.isRunning || whaleGame.isPaused) return;

    window.whaleGameTimeLeft--;
    updateDisplay();

    if (window.whaleGameTimeLeft <= 0) {
      clearInterval(window.whaleGameTimerInterval);
      window.whaleGameTimerInterval = null;
      handleWhaleGameTimeout();
    }
  }, 1000);
}

/**
 * Gestiona el agotamiento del tiempo de la mision.
 */
export function handleWhaleGameTimeout() {
  if (!whaleGame) return;
  whaleGame.pause();
  if (window.audioEngine) window.audioEngine.playPositiveReward();

  const modal = document.getElementById('modalLevelComplete');
  const levelNum = whaleGame.currentLevel || 1;
  const cfg = whaleGame.getEffectiveLevelConfig(levelNum);
  const photos = whaleGame.levelPhotos || 0;
  const totalScore = whaleGame.score || 0;

  const titleEl = document.getElementById('levelCompleteTitle');
  const subEl = document.getElementById('levelCompleteSubtitle');
  const scoreEl = document.getElementById('levelCompleteScore');
  const photosEl = document.getElementById('levelCompletePhotos');

  if (titleEl) titleEl.innerText = `⏱️ ¡Tiempo de Expedición Concluido!`;
  if (subEl) subEl.innerText = `¡Gran esfuerzo! Lograste capturar ${photos} de ${cfg.targetGoal} fotos en ${cfg.name}.`;
  if (scoreEl) scoreEl.innerText = `+${totalScore} Pts`;
  if (photosEl) photosEl.innerText = `${photos} / ${cfg.targetGoal}`;

  const nextBtn = document.getElementById('btnNextWhaleLevel');
  if (nextBtn) {
    if (photos >= cfg.targetGoal) {
      levelModalAction = 'advance';
      nextBtn.innerText = levelNum < 5 ? `¡Avanzar al Nivel ${levelNum + 1}! ➔` : `¡Completar Estación! 🏆`;
    } else {
      levelModalAction = 'retry';
      nextBtn.innerText = `🔄 Reintentar Nivel ${levelNum}`;
    }
  }

  if (modal) modal.classList.add('show');
}

/**
 * Muestra el modal de inspeccion detallada de una polaroid capturada.
 */
export function openPolaroidModal(photo) {
  if (!photo) return;
  const modal = document.getElementById('modalPolaroidView');
  const img = document.getElementById('polaroidInspectImg');
  const reflex = document.getElementById('polaroidInspectReflex');
  const time = document.getElementById('polaroidInspectTime');
  const quality = document.getElementById('polaroidInspectQuality');

  if (img) {
    if (photo.dataUrl) {
      img.src = photo.dataUrl;
      img.style.display = 'block';
    } else {
      img.style.display = 'none';
    }
  }
  if (reflex) reflex.innerText = photo.reflexBadge || '¡Ojo de Lince! ⚡';
  if (time) time.innerText = photo.timestamp || 'Ahora';
  if (quality) quality.innerText = photo.quality || '⭐⭐⭐ ¡Excelente Encuadre!';

  if (modal) modal.classList.add('show');
  if (window.audioEngine) window.audioEngine.playPositiveReward();
}

/**
 * Cierra el modal de inspeccion de polaroid.
 */
export function closePolaroidModal() {
  const modal = document.getElementById('modalPolaroidView');
  if (modal) modal.classList.remove('show');
  if (window.audioEngine) window.audioEngine.playButtonTap();
}

/**
 * Despliega el modal de celebracion final al superar el Nivel 5.
 */
export function openWhaleVictoryModal() {
  if (whaleGame) whaleGame.stop();
  if (window.audioEngine) window.audioEngine.playVictoryFanfare();

  const hitsEl = document.getElementById('victoryHits');
  const scoreEl = document.getElementById('victoryScore');

  if (hitsEl) hitsEl.innerText = whaleGame ? whaleGame.totalHits : 15;
  if (scoreEl) scoreEl.innerText = whaleGame ? `${whaleGame.score} Pts` : '160 Pts';

  const modal = document.getElementById('modalWhaleVictory');
  if (modal) modal.classList.add('show');
}

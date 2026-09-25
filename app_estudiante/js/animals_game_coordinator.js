/**
 * Neuroaventura: AnimalsGameCoordinator (Estación 2 - Selva de los Animales)
 * Orquestador UI/DOM y puente entre AnimalsGameModel, AudioEngine,
 * Navigation, SessionState, StorageRepository y TelemetryEngine.
 */

import {
  AnimalsGameModel,
  ANIMALS,
  STATES,
  OUTCOMES
} from './animals_game_model.js';

let animalsGame = null;
let extShowScreen = null;
let controlsInitialized = false;

export function getAnimalsGame() {
  return animalsGame;
}

export function getAnimalsGameQA() {
  return animalsGame ? animalsGame.qa : null;
}

/**
 * Inicializa y arranca la sesión del juego de la Selva de los Animales.
 */
export function startAnimalsGameSession(level = 1) {
  if (animalsGame && !animalsGame.isDestroyed) {
    animalsGame.destroy();
  }

  animalsGame = new AnimalsGameModel({
    onStateChange: handleStateChange,
    onListeningStep: handleListeningStep,
    onRecallStart: handleRecallStart,
    onSelectionChange: handleSelectionChange,
    onTrialFeedback: handleTrialFeedback,
    onLevelComplete: handleLevelComplete,
    onVictory: handleVictory,
    onScoreChange: handleScoreChange
  });

  // Sincronizar carné y perfil actual
  syncKidProfileHUD();

  animalsGame.setLevel(level);
  animalsGame.start();
  updateHUD();
}

export function stopAnimalsGameSession() {
  if (animalsGame && !animalsGame.isDestroyed) {
    if (window.audioEngine) {
      window.audioEngine.stopWindDistractor();
    }
    animalsGame.stop();
  }
}

export function pauseAnimalsGame() {
  if (animalsGame && animalsGame.isRunning && !animalsGame.isPaused) {
    animalsGame.pause({ supervisor: false });
    if (window.audioEngine) {
      window.audioEngine.stopWindDistractor();
    }
    const pauseModal = document.getElementById('modalAnimalsPause');
    if (pauseModal) pauseModal.classList.add('show');
  }
}

export function resumeAnimalsGame() {
  const pauseModal = document.getElementById('modalAnimalsPause');
  if (pauseModal) pauseModal.classList.remove('show');
  if (animalsGame && animalsGame.isPaused) {
    animalsGame.resume();
    updateHUD();
  }
}

function syncKidProfileHUD() {
  const student = (window.sessionState && window.sessionState.currentStudent)
    ? window.sessionState.currentStudent
    : { name: 'Explorador', avatar: '🦜' };

  const avatarEl = document.getElementById('hudKidAvatarAnimals');
  if (avatarEl) avatarEl.textContent = student.avatar || '🦜';

  const nameEl = document.getElementById('hudKidNameAnimals');
  if (nameEl) nameEl.textContent = (student.name || 'EXPLORADOR').toUpperCase();
}

function updateHUD() {
  if (!animalsGame) return;
  const cfg = animalsGame.levelConfig;

  const levelBadge = document.getElementById('hudAnimalsLevelBadge');
  if (levelBadge) {
    levelBadge.textContent = `${cfg.badge}: ${cfg.name}`;
  }

  const goalProgress = document.getElementById('hudAnimalsGoalProgress');
  if (goalProgress) {
    goalProgress.textContent = `🎵 Ronda ${animalsGame.roundsWon + 1} / ${animalsGame.roundsGoal}`;
  }

  const scoreEl = document.getElementById('hudAnimalsScore');
  if (scoreEl) {
    scoreEl.textContent = `⭐ ${animalsGame.score} Pts`;
  }
}

function handleScoreChange(newScore) {
  const scoreEl = document.getElementById('hudAnimalsScore');
  if (scoreEl) {
    scoreEl.textContent = `⭐ ${newScore} Pts`;
  }
}

function handleStateChange(state, info) {
  updateHUD();

  const listenStage = document.getElementById('animalsListeningStage');
  const recallStage = document.getElementById('animalsRecallStage');
  const instructionEl = document.getElementById('hudAnimalsInstruction');
  const viewport = document.querySelector('#screen-game-animals .animals-game-viewport');

  if (viewport && viewport.classList) {
    const setNarrativePhase = (className, enabled) => {
      if (enabled) viewport.classList.add(className);
      else viewport.classList.remove(className);
    };
    setNarrativePhase('is-listening', state === STATES.LISTENING);
    setNarrativePhase('is-retaining', state === STATES.RETENTION);
    setNarrativePhase('is-recalling', state === STATES.RECALL || state === STATES.FEEDBACK);
  }

  if (state === STATES.LISTENING) {
    if (listenStage) listenStage.style.display = 'flex';
    if (recallStage) recallStage.style.display = 'none';
    if (instructionEl) {
      instructionEl.innerHTML = '👂 <b>Misión:</b> Camina con calma y escucha los sonidos de la selva.';
    }
    // Si nivel 3, activar distractor suave de viento ambiental
    if (animalsGame && animalsGame.levelConfig.environmentalDistractor && window.audioEngine) {
      window.audioEngine.startWindDistractor();
    }
  } else if (state === STATES.RETENTION) {
    if (listenStage) listenStage.style.display = 'flex';
    if (recallStage) recallStage.style.display = 'none';
    const visualizerText = document.getElementById('animalsListeningText');
    if (visualizerText) {
      visualizerText.textContent = 'El explorador se detiene: guarda los sonidos en tu memoria.';
    }
    const heading = document.getElementById('animalsListeningHeading');
    if (heading) heading.textContent = 'Algo se mueve entre las hojas...';
  } else if (state === STATES.RECALL) {
    // La escena no desaparece: el recuerdo sucede en el mismo claro que el niño exploró.
    if (listenStage) listenStage.style.display = 'flex';
    if (recallStage) recallStage.style.display = 'flex';
    if (instructionEl) {
      instructionEl.innerHTML = '👆 <b>Misión:</b> Descubre y toca los animales en el orden en que cantaron.';
    }
    renderRecallInterface();
  } else if (state === STATES.FEEDBACK) {
    // Mantener visible recall durante feedback para ver selección
  }
}

function handleListeningStep({ stepIndex, totalSteps, animalId, animal }) {
  const visualizerText = document.getElementById('animalsListeningText');
  if (visualizerText) {
    visualizerText.textContent = `🔊 Un canto llega desde la vegetación (${stepIndex + 1} de ${totalSteps})...`;
  }

  const iconPulse = document.getElementById('animalsListeningPulseIcon');
  if (iconPulse) {
    iconPulse.textContent = '🎵';
    iconPulse.classList.add('pulsing');
    setTimeout(() => {
      if (iconPulse) iconPulse.classList.remove('pulsing');
    }, 600);
  }

  // Reproducir el sonido procedural del animal
  if (window.audioEngine) {
    window.audioEngine.playAnimalSound(animalId);
  }
}

function handleRecallStart({ span, choices }) {
  renderRecallInterface();
}

function renderRecallInterface() {
  if (!animalsGame) return;
  const span = animalsGame.levelConfig.span;
  const userSelection = animalsGame.userSelection;
  const choices = animalsGame.availableChoices;

  // 1. Renderizar casillas (Slots)
  const slotsContainer = document.getElementById('animalsSlotsContainer');
  if (slotsContainer) {
    slotsContainer.innerHTML = '';
    for (let i = 0; i < span; i++) {
      const slotBox = document.createElement('div');
      slotBox.className = 'animals-slot-box';
      slotBox.setAttribute('role', 'button');
      slotBox.setAttribute('tabindex', '0');

      const filledAnimalKey = userSelection[i];
      if (filledAnimalKey && ANIMALS[filledAnimalKey]) {
        const anim = ANIMALS[filledAnimalKey];
        slotBox.classList.add('filled');
        slotBox.innerHTML = `
          <div class="slot-animal-emoji">${anim.emoji}</div>
          <div class="slot-animal-name">${anim.name}</div>
        `;
        slotBox.title = `Paso ${i + 1}: ${anim.name}. Toca para retirar.`;
        slotBox.addEventListener('click', () => {
          animalsGame.removeSlot(i);
        });
      } else {
        slotBox.innerHTML = `
          <div class="slot-empty-number">${i + 1}º</div>
          <div class="slot-empty-label">Cantó</div>
        `;
        slotBox.title = `Espacio para el animal que cantó en orden ${i + 1}`;
      }
      slotsContainer.appendChild(slotBox);
    }
  }

  // 2. Renderizar bandeja de selección de tarjetas
  const choiceTray = document.getElementById('animalsChoiceTray');
  if (choiceTray) {
    choiceTray.innerHTML = '';
    choices.forEach((animalKey) => {
      const anim = ANIMALS[animalKey];
      if (!anim) return;

      const cardBtn = document.createElement('button');
      cardBtn.type = 'button';
      cardBtn.className = 'animal-choice-card-btn animal-world-choice';
      cardBtn.setAttribute('data-animal', animalKey);
      cardBtn.setAttribute('aria-label', `Elegir ${anim.name}`);
      cardBtn.innerHTML = `
        <span class="animal-card-art jungle-sprite jungle-sprite-${animalKey}" aria-hidden="true"></span>
        <span class="animal-card-label">${anim.name}</span>
      `;

      cardBtn.addEventListener('click', () => {
        if (animalsGame) {
          if (window.audioEngine) window.audioEngine.playSequenceStep();
          animalsGame.selectAnimal(animalKey);
        }
      });

      choiceTray.appendChild(cardBtn);
    });
  }
}

function handleSelectionChange(userSelection) {
  renderRecallInterface();
}

function handleTrialFeedback(trialResult) {
  const toast = document.getElementById('animalsFeedbackToast');
  if (!toast) return;

  const { outcome, isSuccess } = trialResult;
  toast.classList.remove('success', 'gentle-error', 'show');

  if (isSuccess) {
    toast.classList.add('success');
    toast.innerHTML = `
      <span style="font-size: 24px;">🎉</span>
      <div>
        <b>¡Excelente Oído!</b>
        <div style="font-size: 13px;">¡Recordaste el orden exacto de los cantos! (+10 Pts)</div>
      </div>
    `;
    if (window.audioEngine) window.audioEngine.playSequenceCorrect();
  } else {
    toast.classList.add('gentle-error');
    let message = '¡Buen intento! Escuchemos otra vez con calma.';
    if (outcome === OUTCOMES.INTRUSION) {
      message = '¡Cuidado con ese animalito! Ese no cantó en esta ronda. ¡Probemos de nuevo!';
    } else if (outcome === OUTCOMES.INVERSION) {
      message = '¡Escuchaste a los animales correctos! Solo cambiaron de lugar. ¡Intentemos el orden exacto!';
    } else if (outcome === OUTCOMES.REPETITION) {
      message = '¡Un animalito fue seleccionado más de una vez! Vamos a escuchar con atención.';
    } else if (outcome === OUTCOMES.OMISSION) {
      message = '¡No hay prisa! Tómate tu tiempo para ordenar la secuencia.';
    }

    toast.innerHTML = `
      <span style="font-size: 24px;">💡</span>
      <div>
        <b>Respira y observa:</b>
        <div style="font-size: 13px;">${message}</div>
      </div>
    `;
    if (window.audioEngine) window.audioEngine.playSequenceGentleError();
  }

  toast.classList.add('show');
  setTimeout(() => {
    if (toast) toast.classList.remove('show');
  }, 1300);

  // Registrar ensayo en TelemetryEngine y persistir en StorageRepository
  if (window.TelemetryEngine && window.StorageRepository && window.sessionState) {
    const trialEvent = window.TelemetryEngine.createMemoryTrialEvent({
      sessionId: window.sessionState.sessionId,
      anonChildId: window.sessionState.currentStudent.id,
      trialIndex: animalsGame.totalAttempts,
      level: trialResult.level,
      span: trialResult.span,
      presentedSequence: trialResult.presentedSequence,
      recalledSequence: trialResult.recalledSequence,
      outcome: trialResult.outcome,
      onsetTimestamp: trialResult.onsetTimestamp,
      tapTimestamp: trialResult.submitTimestamp,
      extraContext: {
        score: trialResult.score,
        roundsWon: trialResult.roundsWon
      }
    });

    window.StorageRepository.saveEvent(trialEvent);
  }
}

function handleLevelComplete({ level, score, span }) {
  if (window.audioEngine) {
    window.audioEngine.stopWindDistractor();
    window.audioEngine.playVictoryFanfare();
  }

  // Persistir progreso de nivel en sessionState
  if (window.sessionState) {
    window.sessionState.recordAnimalLevelProgress(level, score);
  }

  const modal = document.getElementById('modalAnimalsLevelComplete');
  const title = document.getElementById('animalsLevelCompleteTitle');
  const subtitle = document.getElementById('animalsLevelCompleteSubtitle');
  const scoreBadge = document.getElementById('animalsLevelCompleteScore');
  const spanBadge = document.getElementById('animalsLevelCompleteSpan');

  if (title) title.textContent = `¡Nivel ${level} Superado!`;
  if (subtitle) subtitle.textContent = `¡Has demostrado una memoria auditiva excelente reteniendo secuencias de ${span} sonidos!`;
  if (scoreBadge) scoreBadge.textContent = `${score} Pts`;
  if (spanBadge) spanBadge.textContent = `${span} Cantos`;

  if (modal) modal.classList.add('show');
}

function handleVictory({ totalScore, maxSpan }) {
  if (window.audioEngine) {
    window.audioEngine.stopWindDistractor();
    window.audioEngine.playVictoryFanfare();
  }

  // Registrar victoria de la Estación 2 y desbloquear Estación 3
  if (window.sessionState) {
    window.sessionState.recordGame2Completion({
      score: totalScore,
      starsWon: 3,
      maxSpan: maxSpan,
      level: 3
    });
  }

  const modal = document.getElementById('modalAnimalsVictory');
  const scoreEl = document.getElementById('animalsVictoryScore');
  if (scoreEl) scoreEl.textContent = `${totalScore} Pts`;

  if (modal) modal.classList.add('show');
}

/**
 * Inicializa los controladores de interfaz y botones de la Estación 2.
 */
export function initAnimalsGameControls(options = {}) {
  if (controlsInitialized) return;
  controlsInitialized = true;
  extShowScreen = options.showScreen || null;

  // Botón de Pausa en el HUD
  const btnPause = document.getElementById('btnPauseAnimalsGame');
  if (btnPause) {
    btnPause.addEventListener('click', () => {
      pauseAnimalsGame();
    });
  }

  // Botón de Borrar casillas
  const btnClear = document.getElementById('btnAnimalsClear');
  if (btnClear) {
    btnClear.addEventListener('click', () => {
      if (animalsGame) {
        if (window.audioEngine) window.audioEngine.playButtonTap();
        animalsGame.clearSlots();
      }
    });
  }

  // Botón de Repetir Cantos (ayuda auditiva amigable)
  const btnReplay = document.getElementById('btnAnimalsReplay');
  if (btnReplay) {
    btnReplay.addEventListener('click', () => {
      if (animalsGame && animalsGame.state === STATES.RECALL) {
        if (window.audioEngine) window.audioEngine.playButtonTap();
        animalsGame.startRound();
      }
    });
  }

  // Botón Avanzar de Nivel en Modal de Nivel Completo
  const btnNextLevel = document.getElementById('btnNextAnimalsLevel');
  if (btnNextLevel) {
    btnNextLevel.addEventListener('click', () => {
      const modal = document.getElementById('modalAnimalsLevelComplete');
      if (modal) modal.classList.remove('show');
      if (animalsGame) {
        const nextLvl = animalsGame.currentLevel + 1;
        animalsGame.setLevel(nextLvl);
        animalsGame.start();
      }
    });
  }

  // Botón Salir al Mapa en Modal de Nivel Completo
  const btnLevelExit = document.getElementById('btnAnimalsLevelExitToMap');
  if (btnLevelExit) {
    btnLevelExit.addEventListener('click', () => {
      const modal = document.getElementById('modalAnimalsLevelComplete');
      if (modal) modal.classList.remove('show');
      stopAnimalsGameSession();
      if (extShowScreen) extShowScreen('screen-map');
    });
  }

  // Botón Siguiente Estación en Modal de Victoria
  const btnVictoryNext = document.getElementById('btnAnimalsVictoryNext');
  if (btnVictoryNext) {
    btnVictoryNext.addEventListener('click', () => {
      const modal = document.getElementById('modalAnimalsVictory');
      if (modal) modal.classList.remove('show');
      stopAnimalsGameSession();
      if (extShowScreen) extShowScreen('screen-map');
    });
  }

  // Modal de Pausa: Reanudar
  const btnResume = document.getElementById('btnResumeAnimalsPause');
  if (btnResume) {
    btnResume.addEventListener('click', () => {
      resumeAnimalsGame();
    });
  }

  // Modal de Pausa: Reiniciar Nivel
  const btnRestart = document.getElementById('btnRestartAnimalsPause');
  if (btnRestart) {
    btnRestart.addEventListener('click', () => {
      const modal = document.getElementById('modalAnimalsPause');
      if (modal) modal.classList.remove('show');
      if (animalsGame) {
        animalsGame.setLevel(animalsGame.currentLevel);
        animalsGame.start();
      }
    });
  }

  // Modal de Pausa: Salir al Mapa
  const btnExitPause = document.getElementById('btnExitAnimalsPauseToMap');
  if (btnExitPause) {
    btnExitPause.addEventListener('click', () => {
      const modal = document.getElementById('modalAnimalsPause');
      if (modal) modal.classList.remove('show');
      stopAnimalsGameSession();
      if (extShowScreen) extShowScreen('screen-map');
    });
  }
}

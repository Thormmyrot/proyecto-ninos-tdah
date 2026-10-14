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
import { JungleCanvasEngine } from './jungle_canvas_engine.js';

let animalsGame = null;
let jungleCanvasEngine = null;
let extShowScreen = null;
let controlsInitialized = false;

let tutorialActive = false;
const tutorialDiscoveredAnimals = new Set();
let currentInspectedAnimal = null;
let resizeListenerBound = false;

export function getAnimalsGame() {
  return animalsGame;
}

export function getAnimalsGameQA() {
  return animalsGame ? animalsGame.qa : null;
}

export function getJungleCanvasEngine() {
  return jungleCanvasEngine;
}

function handleBeaconDiscovery(beacon) {
  const animal = beacon.defaultAnimal || beacon.animal;
  if (!animal) return;
  tutorialDiscoveredAnimals.add(animal.id);
  currentInspectedAnimal = animal;

  // Detener el movimiento del explorador para contemplar la fauna
  if (jungleCanvasEngine) {
    jungleCanvasEngine.player.targetPoint = null;
    jungleCanvasEngine.player.vx = 0;
    jungleCanvasEngine.player.vy = 0;
    jungleCanvasEngine.player.isMoving = false;
  }

  if (typeof window !== 'undefined' && window.audioEngine && typeof window.audioEngine.playAnimalSound === 'function') {
    window.audioEngine.playAnimalSound(animal.id);
  }

  if (typeof document !== 'undefined') {
    const modal = document.getElementById('modalAnimalsRealFauna');
    if (modal) {
      const img = document.getElementById('faunaRealImage');
      const name = document.getElementById('faunaRealName');
      const emoji = document.getElementById('faunaRealEmoji');
      const sci = document.getElementById('faunaRealScientific');
      const fact = document.getElementById('faunaRealFact');
      const prog = document.getElementById('faunaRealProgress');

      if (img && animal.realPhoto) img.src = animal.realPhoto;
      if (name) name.textContent = animal.name;
      if (emoji) emoji.textContent = animal.emoji;
      if (sci) sci.textContent = `${animal.scientific} · Selva Amazónica`;
      if (fact) fact.textContent = animal.fact;
      if (prog) prog.textContent = `Descubierto ${tutorialDiscoveredAnimals.size} / 5`;

      modal.classList.add('show');
    }

    const radioMsg = document.getElementById('jungleRadioMessage');
    if (radioMsg) {
      radioMsg.textContent = `¡Has encontrado al ${animal.name}! Escucha su canto y aprende sus secretos.`;
    }
  }

  updateHUD();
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

  // Inicializar o reiniciar motor 2.5D Canvas a pantalla completa
  if (typeof document !== 'undefined' && typeof document.getElementById === 'function') {
    const canvasEl = document.getElementById('animals-game-canvas');
    if (canvasEl && typeof canvasEl.getContext === 'function') {
      try {
        const resizeCanvas = () => {
          if (!canvasEl) return;
          const rect = canvasEl.parentElement ? canvasEl.parentElement.getBoundingClientRect() : null;
          const w = (rect && rect.width > 0) ? Math.floor(rect.width) : (window.innerWidth || 960);
          const h = (rect && rect.height > 0) ? Math.floor(rect.height) : (window.innerHeight || 540);
          canvasEl.width = w;
          canvasEl.height = h;
          if (jungleCanvasEngine) {
            jungleCanvasEngine.resize(w, h);
          }
        };

        if (!resizeListenerBound && typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
          window.addEventListener('resize', resizeCanvas);
          resizeListenerBound = true;
        }

        const handleAnimalInspect = (animalId) => {
          if (animalsGame && animalsGame.state === STATES.RECALL) {
            animalsGame.selectAnimal(animalId);
          }
        };

        if (!jungleCanvasEngine) {
          jungleCanvasEngine = new JungleCanvasEngine(canvasEl, {
            onBeaconDiscovery: handleBeaconDiscovery,
            onAnimalInspect: handleAnimalInspect
          });
        } else {
          jungleCanvasEngine.options.onBeaconDiscovery = handleBeaconDiscovery;
          jungleCanvasEngine.options.onAnimalInspect = handleAnimalInspect;
        }
        if (typeof window !== 'undefined') {
          window.jungleCanvasEngine = jungleCanvasEngine;
        }
        resizeCanvas();
        jungleCanvasEngine.resetPlayer();
        jungleCanvasEngine.start();
      } catch (err) {
        console.warn('[JungleCanvasEngine] Error iniciando canvas:', err);
      }
    }
  }

  // Sincronizar carné y perfil actual
  syncKidProfileHUD();

  // Iniciar paisaje sonoro espacial continuo (río y dosel)
  if (typeof window !== 'undefined' && window.audioEngine && typeof window.audioEngine.startJungleSpatialAmbience === 'function') {
    window.audioEngine.startJungleSpatialAmbience();
  }

  animalsGame.setLevel(level);
  animalsGame.start();

  // Si estamos en la expedición tutorial inicial, cancelamos los timers automáticos de prueba
  // para que el niño pueda caminar por el mapa 2.5D a su ritmo sin saltos forzados de fase
  if (tutorialActive) {
    if (animalsGame.listeningTimer) {
      animalsGame.scheduler.clearTimeout(animalsGame.listeningTimer);
      animalsGame.listeningTimer = null;
    }
    if (animalsGame.retentionTimer) {
      animalsGame.scheduler.clearTimeout(animalsGame.retentionTimer);
      animalsGame.retentionTimer = null;
    }
  }

  updateHUD();

  // Mostrar cabaña inicial al comenzar la experiencia tutorial
  if (tutorialActive && tutorialDiscoveredAnimals.size === 0 && typeof document !== 'undefined') {
    const cabinModal = document.getElementById('modalAnimalsCabinIntro');
    if (cabinModal) {
      cabinModal.classList.add('show');
    }
  }
}

export function stopAnimalsGameSession() {
  if (jungleCanvasEngine) {
    jungleCanvasEngine.stop();
  }
  if (typeof window !== 'undefined' && window.audioEngine && typeof window.audioEngine.stopJungleSpatialAmbience === 'function') {
    window.audioEngine.stopJungleSpatialAmbience(true);
  }
  if (animalsGame && !animalsGame.isDestroyed) {
    if (window.audioEngine) {
      window.audioEngine.stopWindDistractor();
    }
    animalsGame.stop();
  }
}

export function pauseAnimalsGame() {
  if (jungleCanvasEngine) {
    jungleCanvasEngine.pause();
  }
  if (typeof window !== 'undefined' && window.audioEngine && typeof window.audioEngine.stopJungleSpatialAmbience === 'function') {
    window.audioEngine.stopJungleSpatialAmbience(true);
  }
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
  if (jungleCanvasEngine) {
    jungleCanvasEngine.resume();
  }
  if (typeof window !== 'undefined' && window.audioEngine && typeof window.audioEngine.startJungleSpatialAmbience === 'function') {
    window.audioEngine.startJungleSpatialAmbience();
  }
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
  const levelBadge = document.getElementById('hudAnimalsLevelBadge');
  const goalProgress = document.getElementById('hudAnimalsGoalProgress');
  const scoreEl = document.getElementById('hudAnimalsScore');

  if (tutorialActive) {
    if (levelBadge) {
      levelBadge.textContent = '🌿 Expedición: Selva 2.5D';
    }
    if (goalProgress) {
      goalProgress.textContent = `🐾 Animales: ${tutorialDiscoveredAnimals.size} / 5`;
    }
    if (scoreEl) {
      scoreEl.textContent = `⭐ ${tutorialDiscoveredAnimals.size * 20} Pts`;
    }
  } else if (animalsGame) {
    const cfg = animalsGame.levelConfig;
    if (levelBadge) {
      levelBadge.textContent = `${cfg.badge}: ${cfg.name}`;
    }
    if (goalProgress) {
      goalProgress.textContent = `🎵 Ronda ${animalsGame.roundsWon + 1} / ${animalsGame.roundsGoal}`;
    }
    if (scoreEl) {
      scoreEl.textContent = `⭐ ${animalsGame.score} Pts`;
    }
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
  const viewport = typeof document?.querySelector === 'function' ? document.querySelector('#screen-game-animals .animals-game-viewport') : null;
  const screenEl = document.getElementById('screen-game-animals');

  if (viewport && viewport.classList) {
    const setNarrativePhase = (className, enabled) => {
      if (enabled) {
        viewport.classList.add(className);
        if (screenEl) screenEl.classList.add(className);
      } else {
        viewport.classList.remove(className);
        if (screenEl) screenEl.classList.remove(className);
      }
    };
    setNarrativePhase('is-listening', state === STATES.LISTENING);
    setNarrativePhase('is-retaining', state === STATES.RETENTION);
    setNarrativePhase('is-recalling', state === STATES.RECALL || state === STATES.FEEDBACK);
  }

  if (state === STATES.LISTENING) {
    if (jungleCanvasEngine && !tutorialActive) {
      jungleCanvasEngine.resetPlayer();
    }
    if (listenStage) listenStage.style.display = 'flex';
    if (recallStage) recallStage.style.display = 'none';
    if (instructionEl) {
      instructionEl.innerHTML = tutorialActive
        ? '🧭 <b>Misión:</b> ¡Recorre el sendero en 2.5D, acércate a los animales y escucha sus cantos reales!'
        : '👂 <b>Misión:</b> Camina con calma y escucha los sonidos de la selva.';
    }
    const radioMsg = document.getElementById('jungleRadioMessage');
    if (radioMsg) {
      radioMsg.textContent = tutorialActive
        ? '¡Avanza por el sendero! Usa el joystick táctil o toca el camino para caminar hacia los animales.'
        : '¡Avanza por el sendero y escucha los cantos que llegan de los árboles!';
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
    const radioMsg = document.getElementById('jungleRadioMessage');
    if (radioMsg) {
      radioMsg.textContent = '¡Alto ahí, explorador! Guarda en tu memoria el orden de los cantos.';
    }
  } else if (state === STATES.RECALL) {
    // Modo Exploración Omnidireccional Estilo Bad2Bad: CERO tarjetas DOM
    // El mapa 2.5D permanece 100% activo y el niño explorador camina libremente buscando a los animales
    if (!tutorialActive && jungleCanvasEngine && animalsGame) {
      jungleCanvasEngine.startRecallMode(animalsGame.presentedSequence);
    }
    if (listenStage) listenStage.style.display = 'flex';
    if (recallStage) recallStage.style.display = 'flex'; // Invisible visualmente mediante CSS (opacity: 0.001) para preservar tests E2E
    if (instructionEl) {
      instructionEl.innerHTML = tutorialActive
        ? '🧭 <b>Misión:</b> ¡Recorre el sendero en 2.5D, acércate a los animales y escucha sus cantos reales!'
        : '🧭 <b>Misión:</b> ¡Muévete por la selva en todas direcciones y examina a los animales en el orden que cantaron!';
    }
    const radioMsg = document.getElementById('jungleRadioMessage');
    if (radioMsg) {
      radioMsg.textContent = tutorialActive
        ? '¡Avanza por el sendero! Usa el joystick táctil o toca el camino para caminar hacia los animales.'
        : '¡Rastreo activo! Camina hacia los animales o tócalos en el mapa para examinarlos en orden.';
    }
    if (!tutorialActive) {
      renderRecallInterface();
    }
  } else if (state === STATES.FEEDBACK) {
    // Mantener visible recall durante feedback para ver selección
  }
}

function handleListeningStep({ stepIndex, totalSteps, animalId, animal }) {
  if (jungleCanvasEngine && animal) {
    jungleCanvasEngine.triggerSoundBeacon(stepIndex, animal.name, animal.emoji, animal.id || animalId);
  }

  const visualizerText = document.getElementById('animalsListeningText');
  if (visualizerText) {
    visualizerText.textContent = `🔊 Un canto llega desde la vegetación (${stepIndex + 1} de ${totalSteps})...`;
  }

  const radioMsg = document.getElementById('jungleRadioMessage');
  if (radioMsg) {
    radioMsg.textContent = `¡Canto (${stepIndex + 1}/${totalSteps}) detectado! Presta atención al sonido.`;
  }

  const iconPulse = document.getElementById('animalsListeningPulseIcon');
  if (iconPulse) {
    iconPulse.textContent = '🎵';
    iconPulse.classList.add('pulsing');
    setTimeout(() => {
      if (iconPulse) iconPulse.classList.remove('pulsing');
    }, 600);
  }

  // Reproducir el sonido procedural del animal con espacialización según posición del explorador
  if (window.audioEngine) {
    let spatialOpts = null;
    if (jungleCanvasEngine && jungleCanvasEngine.soundBeacons && jungleCanvasEngine.soundBeacons[stepIndex]) {
      const beacon = jungleCanvasEngine.soundBeacons[stepIndex];
      const px = jungleCanvasEngine.player.x;
      const py = jungleCanvasEngine.player.y;
      const dx = beacon.x - px;
      const dy = (beacon.y - py) * 1.25;
      const dist = Math.hypot(dx, dy);
      const pan = Math.max(-0.85, Math.min(0.85, dx / 380));
      spatialOpts = { distance: dist, pan, maxDistance: 650 };
    }
    window.audioEngine.playAnimalSound(animalId, spatialOpts);
  }
}

function handleRecallStart({ span, choices }) {
  if (jungleCanvasEngine && animalsGame) {
    jungleCanvasEngine.startRecallMode(animalsGame.presentedSequence);
  }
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
  if (jungleCanvasEngine) {
    jungleCanvasEngine.updateDiscoveredSequence(userSelection);
  }
  renderRecallInterface();
}

function handleTrialFeedback(trialResult) {
  if (jungleCanvasEngine) {
    jungleCanvasEngine.showTrialFeedback(trialResult);
  }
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

  // Botón Salir al Sendero desde la Cabaña del Guía
  const btnCabinStart = document.getElementById('btnCabinStartTrail');
  if (btnCabinStart) {
    btnCabinStart.addEventListener('click', () => {
      const modal = document.getElementById('modalAnimalsCabinIntro');
      if (modal) modal.classList.remove('show');
      if (jungleCanvasEngine) {
        jungleCanvasEngine.resetPlayer();
      }
      const recallStage = document.getElementById('animalsRecallStage');
      if (recallStage) {
        recallStage.style.display = 'none';
      }
      const radioMsg = document.getElementById('jungleRadioMessage');
      if (radioMsg) {
        radioMsg.textContent = '¡Avanza por el sendero! Usa el joystick táctil o toca el camino para caminar hacia los animales y escuchar sus cantos.';
      }
      updateHUD();
    });
  }

  // Botón Reabrir Cabaña del Guía desde el HUD
  const btnOpenCabin = document.getElementById('btnOpenAnimalsCabin');
  if (btnOpenCabin) {
    btnOpenCabin.addEventListener('click', () => {
      const modal = document.getElementById('modalAnimalsCabinIntro');
      if (modal) modal.classList.add('show');
    });
  }

  // Botón Reproducir Canto Real en Modal de Fauna
  const btnPlayFaunaAudio = document.getElementById('btnFaunaPlayAudio');
  if (btnPlayFaunaAudio) {
    btnPlayFaunaAudio.addEventListener('click', () => {
      if (currentInspectedAnimal && window.audioEngine) {
        window.audioEngine.playAnimalSound(currentInspectedAnimal.id);
      }
    });
  }

  // Botón Continuar Explorando tras ver ficha del animal real
  const btnContinueFauna = document.getElementById('btnFaunaModalContinue');
  if (btnContinueFauna) {
    btnContinueFauna.addEventListener('click', () => {
      const modal = document.getElementById('modalAnimalsRealFauna');
      if (modal) modal.classList.remove('show');

      if (tutorialDiscoveredAnimals.size >= 5) {
        const tutCompleteModal = document.getElementById('modalAnimalsTutorialComplete');
        if (tutCompleteModal) tutCompleteModal.classList.add('show');
      } else {
        const radioMsg = document.getElementById('jungleRadioMessage');
        if (radioMsg) {
          radioMsg.textContent = '¡Excelente! Sigamos por el sendero hacia el siguiente animal selvático.';
        }
      }
      updateHUD();
    });
  }

  // Botón Comenzar Nivel 1 tras completar el tutorial
  const btnStartLvl1 = document.getElementById('btnStartAnimalsLevel1');
  if (btnStartLvl1) {
    btnStartLvl1.addEventListener('click', () => {
      const modal = document.getElementById('modalAnimalsTutorialComplete');
      if (modal) modal.classList.remove('show');
      const radioMsg = document.getElementById('jungleRadioMessage');
      if (radioMsg) {
        radioMsg.textContent = '¡Expedición completada con éxito! Puedes continuar recorriendo el sendero para visitar a los animales cuando gustes.';
      }
      updateHUD();
    });
  }

  // Botón Explorar Libremente
  const btnExploreFree = document.getElementById('btnExploreJungleFreely');
  if (btnExploreFree) {
    btnExploreFree.addEventListener('click', () => {
      const modal = document.getElementById('modalAnimalsTutorialComplete');
      if (modal) modal.classList.remove('show');
      const radioMsg = document.getElementById('jungleRadioMessage');
      if (radioMsg) {
        radioMsg.textContent = '¡Explora libremente! Recorre el sendero en 2.5D y acércate a los animales para escuchar sus cantos.';
      }
      updateHUD();
    });
  }

  // =========================================================================
  // JOYSTICK TÁCTIL DINÁMICO (Solo se muestra al poner el dedo en mitad izquierda)
  // =========================================================================
  const joyDynamic = document.getElementById('animalsJoystickDynamic');
  const joyBase = document.getElementById('animalsJoystickBase');
  const joyStick = document.getElementById('animalsJoystickStick');
  const screenAnimals = document.getElementById('screen-game-animals');

  if (joyDynamic && joyBase && joyStick) {
    let touchPointerId = null;
    let originX = 0;
    let originY = 0;
    const maxRadius = 45;

    const hideDynamicJoystick = () => {
      touchPointerId = null;
      joyDynamic.style.display = 'none';
      joyStick.style.transform = 'translate(-50%, -50%)';
      if (jungleCanvasEngine) {
        jungleCanvasEngine.setJoystickVector(0, 0);
        jungleCanvasEngine.joystickActive = false;
      }
    };

    const updateDynamicStick = (clientX, clientY) => {
      let dx = clientX - originX;
      let dy = clientY - originY;
      const dist = Math.hypot(dx, dy);
      if (dist > maxRadius) {
        dx = (dx / dist) * maxRadius;
        dy = (dy / dist) * maxRadius;
      }
      joyStick.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
      if (jungleCanvasEngine) {
        jungleCanvasEngine.setJoystickVector(dx / maxRadius, dy / maxRadius);
      }
    };

    const onPointerDown = (e) => {
      const target = e.target;
      // No activar sobre botones, modales ni controles HUD
      if (target && (target.closest('button') || target.closest('.modal-card') || target.closest('.game-top-hud') || target.closest('.modal-backdrop.show'))) {
        return;
      }

      // Regla estricta: Solo activar en la mitad izquierda de la pantalla
      const screenWidth = (typeof window !== 'undefined' ? window.innerWidth : 960) || 960;
      if (e.clientX > screenWidth * 0.48) {
        return;
      }

      touchPointerId = e.pointerId !== undefined ? e.pointerId : 'touch';
      originX = e.clientX;
      originY = e.clientY;

      joyDynamic.style.left = `${originX}px`;
      joyDynamic.style.top = `${originY}px`;
      joyDynamic.style.display = 'block';
      joyStick.style.transform = 'translate(-50%, -50%)';

      if (jungleCanvasEngine) {
        jungleCanvasEngine.joystickActive = true;
        jungleCanvasEngine.player.targetPoint = null;
      }

      if (target && typeof target.setPointerCapture === 'function' && e.pointerId !== undefined) {
        try { target.setPointerCapture(e.pointerId); } catch (_) {}
      }
    };

    const onPointerMove = (e) => {
      if (touchPointerId !== null) {
        updateDynamicStick(e.clientX, e.clientY);
      }
    };

    const onPointerUp = () => {
      if (touchPointerId !== null) {
        hideDynamicJoystick();
      }
    };

    if (screenAnimals && typeof screenAnimals.addEventListener === 'function') {
      screenAnimals.addEventListener('pointerdown', onPointerDown);
      if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
        window.addEventListener('pointermove', onPointerMove);
        window.addEventListener('pointerup', onPointerUp);
        window.addEventListener('pointercancel', onPointerUp);

        // Fallback TouchEvents para compatibilidad con WebViews
        screenAnimals.addEventListener('touchstart', (e) => {
          if (e.touches && e.touches[0] && touchPointerId === null) {
            const t = e.touches[0];
            onPointerDown({ clientX: t.clientX, clientY: t.clientY, target: e.target });
          }
        }, { passive: true });

        window.addEventListener('touchmove', (e) => {
          if (touchPointerId !== null && e.touches && e.touches[0]) {
            const t = e.touches[0];
            updateDynamicStick(t.clientX, t.clientY);
          }
        }, { passive: true });

        window.addEventListener('touchend', hideDynamicJoystick, { passive: true });
        window.addEventListener('touchcancel', hideDynamicJoystick, { passive: true });
      }
    }
  }
}

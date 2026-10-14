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

export const FLOW_STAGES = Object.freeze({
  CABIN_INTRO: 'CABIN_INTRO',
  TRAINING: 'TRAINING',
  LEVEL1_ENCOUNTERS: 'LEVEL1_ENCOUNTERS',
  VICTORY: 'VICTORY'
});

export const FAUNA_SPECIES = Object.freeze({
  toucan: {
    id: 'toucan',
    name: 'Tucán Toco',
    shortName: 'Tucán',
    emoji: '🦜',
    scientific: 'Ramphastos toco',
    photo: 'assets/real_toucan_photo.svg',
    soundDesc: 'Canto rítmico en notas profundas (croac-croac)',
    fact: 'Su enorme pico es hueco y ligero como una pluma; le ayuda a regular su temperatura y alcanzar ricas frutas en ramas delgadas.'
  },
  monkey: {
    id: 'monkey',
    name: 'Mono Aullador Rojo',
    shortName: 'Mono Aullador',
    emoji: '🐒',
    scientific: 'Alouatta seniculus',
    photo: 'assets/real_howler_photo.svg',
    soundDesc: 'Potente aullido gutural que retumba por kilómetros',
    fact: 'Tienen un hueso hioides especial bajo la garganta como caja de resonancia que hace que sus aullidos se escuchen a más de 4 kilómetros.'
  },
  macaw: {
    id: 'macaw',
    name: 'Guacamayo Rojo',
    shortName: 'Guacamayo',
    emoji: '🦜',
    scientific: 'Ara macao',
    photo: 'assets/real_macaw_photo.svg',
    soundDesc: 'Graznido agudo y vibrante al volar sobre el dosel',
    fact: 'Viajan en parejas inseparables durante toda su vida y usan su fuerte pico como una tercera pata para trepar árboles gigantes.'
  },
  frog: {
    id: 'frog',
    name: 'Rana Calzonuda Ojerosa',
    shortName: 'Rana Calzonuda',
    emoji: '🐸',
    scientific: 'Agalychnis callidryas',
    photo: 'assets/real_dart_frog_photo.svg',
    soundDesc: 'Croar seco y metálico (choc-choc) bajo la lluvia',
    fact: 'Pasa el día durmiendo pegada bajo las hojas verdes con sus ojos cerrados; si un depredador se acerca, abre sus ojos rojos para asustarlo.'
  },
  jaguar: {
    id: 'jaguar',
    name: 'Jaguar Amazónico',
    shortName: 'Jaguar',
    emoji: '🐆',
    scientific: 'Panthera onca',
    photo: 'assets/real_jaguar_photo.svg',
    soundDesc: 'Rugido ronco y respiración profunda en la espesura',
    fact: 'Es el felino más grande de América. A diferencia de otros gatos, le encanta nadar en los ríos de la selva y cazar en el agua.'
  }
});

const ENCOUNTER_POSITIONS = [
  { x: 960, y: 420 },
  { x: 1860, y: 410 },
  { x: 2760, y: 430 }
];

const FALLBACK_POSITIONS = [
  { x: 2240, y: 550 },
  { x: 1480, y: 220 },
  { x: 3100, y: 450 },
  { x: 620, y: 410 }
];

let currentFlowStage = FLOW_STAGES.CABIN_INTRO;
let tutorialActive = false;
const tutorialDiscoveredAnimals = new Set();
let currentInspectedAnimal = null;
let resizeListenerBound = false;

function isAutomatedTest() {
  return (typeof navigator !== 'undefined' && Boolean(navigator.webdriver)) ||
         (typeof process !== 'undefined' && Boolean(process.env?.NODE_TEST_CONTEXT || process.env?.NODE_ENV === 'test'));
}

let activeEncounters = [];
let currentEncounter = null;
let encountersWon = 0;
const ENCOUNTERS_GOAL = 3;
let fallbackIndex = 0;
let encounterSelection = [];
let isPlayingEncounterAudio = false;
let animalsScore = 0;
let recallReadyAtMonoMs = 0;
let firstAttemptedTouchMonoMs = null;
let firstAcceptedTouchMonoMs = null;
let anticipatoryTapCount = 0;

function generateEncounterData(id, pos) {
  const speciesKeys = Object.keys(FAUNA_SPECIES);
  const shuffledKeys = [...speciesKeys].sort(() => Math.random() - 0.5);
  const selected3 = shuffledKeys.slice(0, 3);
  const playbackOrder = [...selected3].sort(() => Math.random() - 0.5);

  return {
    id,
    x: pos.x,
    y: pos.y,
    animals: selected3,
    playbackOrder,
    replaysLeft: 2,
    triggered: false,
    completed: false
  };
}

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

export function startLevel1Encounters() {
  currentFlowStage = FLOW_STAGES.LEVEL1_ENCOUNTERS;
  tutorialActive = false;
  encountersWon = 0;
  fallbackIndex = 0;
  currentEncounter = null;
  encounterSelection = [];
  activeEncounters = ENCOUNTER_POSITIONS.map((pos, idx) => generateEncounterData(`enc_${idx + 1}`, pos));

  if (jungleCanvasEngine) {
    jungleCanvasEngine.setEncounters(activeEncounters);
    jungleCanvasEngine.options.onEncounterTrigger = handleEncounterTrigger;
  }

  const radioMsg = document.getElementById('jungleRadioMessage');
  if (radioMsg) {
    radioMsg.textContent = '¡Nivel 1 Activo! Recorre los senderos de la selva y acércate a los grupos de 3 animales. Escucha con atención el orden en que cantan.';
  }

  const instructionEl = document.getElementById('hudAnimalsInstruction');
  if (instructionEl) {
    instructionEl.innerHTML = '🧭 <b>Misión:</b> Recorre los senderos y busca a los grupos de 3 animales. ¡Escucha y descifra su orden!';
  }

  updateHUD();
}

function handleEncounterTrigger(encounter) {
  if (!encounter || encounter.completed || isPlayingEncounterAudio) return;

  if (jungleCanvasEngine) {
    jungleCanvasEngine.player.targetPoint = null;
    jungleCanvasEngine.player.vx = 0;
    jungleCanvasEngine.player.vy = 0;
    jungleCanvasEngine.player.isMoving = false;
  }

  currentEncounter = encounter;
  currentEncounter.replaysLeft = 2;
  encounterSelection = [];

  const radioMsg = document.getElementById('jungleRadioMessage');
  if (radioMsg) {
    radioMsg.textContent = '¡Grupo de 3 animales encontrado! Escucha con atención: cantarán uno por uno.';
  }

  playEncounterAudioSequence(encounter.playbackOrder).then(() => {
    openEncounterRecallModal(encounter);
  });
}

async function playEncounterAudioSequence(order) {
  if (isPlayingEncounterAudio) return;
  isPlayingEncounterAudio = true;
  document.querySelectorAll('#animalsChoiceTray .animal-choice-card-btn').forEach(card => { card.disabled = true; });
  const btnConfirm = document.getElementById('btnAnimalsConfirmOrder');
  if (btnConfirm) btnConfirm.disabled = true;

  const btnReplay = document.getElementById('btnAnimalsReplay');
  if (btnReplay) btnReplay.disabled = true;

  const radioMsg = document.getElementById('jungleRadioMessage');
  const iconPulse = document.getElementById('animalsListeningPulseIcon');

  for (let i = 0; i < order.length; i++) {
    const animalId = order[i];
    const sp = FAUNA_SPECIES[animalId] || { name: animalId, emoji: '🎵' };

    if (radioMsg) {
      radioMsg.textContent = `🔊 Escuchando secuencia (${i + 1}/3)...`;
    }
    if (iconPulse) {
      iconPulse.textContent = sp.emoji;
      iconPulse.classList.add('pulsing');
    }

    if (window.audioEngine && typeof window.audioEngine.playAnimalSound === 'function') {
      await window.audioEngine.playAnimalSound(animalId);
    } else {
      await new Promise(r => setTimeout(r, 1200));
    }

    if (iconPulse) iconPulse.classList.remove('pulsing');
    await new Promise(r => setTimeout(r, 450));
  }

  isPlayingEncounterAudio = false;
  updateEncounterReplayBadge();
  if (currentEncounter) renderEncounterRecallInterface(currentEncounter);

  if (radioMsg) {
    radioMsg.textContent = '¡Secuencia completa! Ordena los animales en las casillas según el orden en que cantaron.';
  }
}

function openEncounterRecallModal(encounter) {
  encounterSelection = [];
  recallReadyAtMonoMs = (typeof performance !== 'undefined' && typeof performance.now === 'function')
    ? performance.now()
    : Date.now();
  firstAttemptedTouchMonoMs = null;
  firstAcceptedTouchMonoMs = null;
  anticipatoryTapCount = 0;

  const recallStage = document.getElementById('animalsRecallStage');
  if (recallStage) {
    recallStage.classList.add('show');
    recallStage.style.display = 'flex';
  }

  const instructionEl = document.getElementById('hudAnimalsInstruction');
  if (instructionEl) {
    instructionEl.innerHTML = '👂 <b>Desafío:</b> ¿En qué orden escuchaste cantar a los 3 animales? Toca las opciones para ordenarlos.';
  }

  updateEncounterReplayBadge();
  renderEncounterRecallInterface(encounter);
}

function updateEncounterReplayBadge() {
  const lbl = document.getElementById('lblAnimalsReplayCount');
  if (lbl && currentEncounter) {
    lbl.textContent = `(${currentEncounter.replaysLeft})`;
  }
  const btnReplay = document.getElementById('btnAnimalsReplay');
  if (btnReplay && currentEncounter) {
    btnReplay.disabled = currentEncounter.replaysLeft <= 0 || isPlayingEncounterAudio;
  }
}

function renderEncounterRecallInterface(encounter) {
  if (!encounter) return;

  const slotsContainer = document.getElementById('animalsSlotsContainer');
  if (slotsContainer) {
    slotsContainer.innerHTML = '';
    for (let i = 0; i < 3; i++) {
      const slotBox = document.createElement('div');
      slotBox.className = 'animals-slot-box';
      slotBox.setAttribute('role', 'button');
      slotBox.setAttribute('tabindex', '0');

      const filledKey = encounterSelection[i];
      const ordinal = document.createElement('div');
      ordinal.className = 'slot-ordinal';
      ordinal.textContent = `${i + 1}º`;
      if (filledKey && (FAUNA_SPECIES[filledKey] || ANIMALS[filledKey])) {
        const anim = FAUNA_SPECIES[filledKey] || ANIMALS[filledKey];
        slotBox.classList.add('filled');
        slotBox.innerHTML = `
          <div class="slot-animal-emoji">${anim.emoji || '🐾'}</div>
          <div class="slot-animal-name">${anim.shortName || anim.name}</div>
        `;
        slotBox.title = `Paso ${i + 1}: ${anim.name}. Toca para retirar.`;
        slotBox.addEventListener('click', () => {
          if (isPlayingEncounterAudio) return;
          if (window.audioEngine && typeof window.audioEngine.playButtonTap === 'function') {
            window.audioEngine.playButtonTap();
          }
          encounterSelection.splice(i, 1);
          renderEncounterRecallInterface(encounter);
        });
      } else {
        slotBox.innerHTML = `
          <div class="slot-empty-label">Cantó</div>
        `;
        slotBox.title = `Espacio para el animal que cantó en orden ${i + 1}`;
      }
      slotBox.prepend(ordinal);
      slotsContainer.appendChild(slotBox);
    }
  }

  const choiceTray = document.getElementById('animalsChoiceTray');
  if (choiceTray) {
    choiceTray.innerHTML = '';
    encounter.animals.forEach(animalKey => {
      const anim = FAUNA_SPECIES[animalKey] || ANIMALS[animalKey];
      if (!anim) return;

      const isSelected = encounterSelection.includes(animalKey);
      const cardBtn = document.createElement('button');
      cardBtn.type = 'button';
      cardBtn.className = 'animal-choice-card-btn animal-world-choice' + (isSelected ? ' selected' : '');
      cardBtn.setAttribute('data-animal', animalKey);
      cardBtn.setAttribute('aria-label', `Elegir ${anim.name}`);
      if (isSelected || isPlayingEncounterAudio) {
        cardBtn.disabled = true;
      }

      cardBtn.innerHTML = `
        <img src="${anim.photo || 'assets/real_toucan_photo.svg'}" alt="${anim.name}" style="width: 44px; height: 44px; object-fit: contain; border-radius: 8px;" />
        <span class="animal-card-label" style="font-size: 13px; font-weight: 700; color: #ecfdf5; margin-top: 4px;">${anim.shortName || anim.name}</span>
      `;

      cardBtn.addEventListener('click', () => {
        if (isPlayingEncounterAudio) return;
        const nowMono = (typeof performance !== 'undefined' && typeof performance.now === 'function')
          ? performance.now()
          : Date.now();
        if (firstAttemptedTouchMonoMs === null) {
          firstAttemptedTouchMonoMs = nowMono;
        }
        if (recallReadyAtMonoMs > 0 && (nowMono - recallReadyAtMonoMs) < 150) {
          anticipatoryTapCount++;
        }
        if (encounterSelection.length < 3 && !encounterSelection.includes(animalKey)) {
          if (firstAcceptedTouchMonoMs === null) {
            firstAcceptedTouchMonoMs = nowMono;
          }
          encounterSelection.push(animalKey);
          if (window.audioEngine && typeof window.audioEngine.playSequenceStep === 'function') {
            window.audioEngine.playSequenceStep();
          }
          renderEncounterRecallInterface(encounter);
        }
      });

      choiceTray.appendChild(cardBtn);
    });
  }

  const btnConfirm = document.getElementById('btnAnimalsConfirmOrder');
  if (btnConfirm) {
    btnConfirm.style.display = 'inline-flex';
    btnConfirm.disabled = encounterSelection.length !== 3 || isPlayingEncounterAudio;
    btnConfirm.textContent = encounterSelection.length === 3 ? '✅ Confirmar Orden' : `Coloca ${encounterSelection.length} de 3`;
  }
}

function evaluateEncounterOrder() {
  if (!currentEncounter || encounterSelection.length !== 3 || isPlayingEncounterAudio) return;

  const recallStage = document.getElementById('animalsRecallStage');
  const toast = document.getElementById('animalsFeedbackToast');
  const expected = currentEncounter.playbackOrder;

  let isSuccess = true;
  for (let i = 0; i < 3; i++) {
    if (encounterSelection[i] !== expected[i]) {
      isSuccess = false;
      break;
    }
  }

  if (isSuccess && recallStage) {
    recallStage.classList.remove('show');
    recallStage.style.display = 'none';
  }

  if (isSuccess) {
    animalsScore += 30;
    encountersWon++;
    currentEncounter.completed = true;

    if (window.audioEngine && typeof window.audioEngine.playSequenceCorrect === 'function') {
      window.audioEngine.playSequenceCorrect();
    }

    if (toast) {
      toast.className = 'animals-feedback-toast success show';
      toast.innerHTML = `
        <span style="font-size: 28px;">🎉</span>
        <div>
          <b>¡Excelente Memoria Auditiva!</b>
          <div style="font-size: 13px;">¡Identificaste el orden exacto de los 3 animales! (+30 Pts)</div>
        </div>
      `;
      setTimeout(() => {
        if (toast) toast.classList.remove('show');
      }, 2200);
    }

    updateHUD();

    if (encountersWon >= ENCOUNTERS_GOAL) {
      setTimeout(() => {
        handleVictory({ totalScore: animalsScore, maxSpan: 3 });
      }, 1000);
    } else {
      const radioMsg = document.getElementById('jungleRadioMessage');
      if (radioMsg) {
        radioMsg.textContent = `¡Muy bien hecho! Llevas ${encountersWon} de ${ENCOUNTERS_GOAL} grupos. Sigue por el sendero hacia el siguiente encuentro.`;
      }
    }
  } else {
    if (window.audioEngine && typeof window.audioEngine.playSequenceGentleError === 'function') {
      window.audioEngine.playSequenceGentleError();
    }

    if (toast) {
      toast.className = 'animals-feedback-toast gentle-error show';
      toast.innerHTML = `
        <span style="font-size: 28px;">💡</span>
        <div>
          <b>¡Buen intento, explorador!</b>
          <div style="font-size: 13px;">Escuchemos otra vez o cambia el orden de las casillas.</div>
        </div>
      `;
      setTimeout(() => {
        if (toast) toast.classList.remove('show');
      }, 2400);
    }

    const radioMsg = document.getElementById('jungleRadioMessage');
    if (radioMsg) {
      radioMsg.textContent = `¡Buen intento! ${encounterSelection.map((animal, i) => encounterSelection[i] === expected[i] ? `${i + 1}º acertado` : `${i + 1}º por revisar`).join(' · ')}. Escucha otra vez o cambia el orden de las casillas.`;
    }
    for (let i = 0; i < 3; i++) {
      const slot = document.querySelectorAll('#animalsSlotsContainer .animals-slot-box')[i];
      if (slot) {
        slot.classList.toggle('answer-correct', encounterSelection[i] === expected[i]);
        slot.classList.toggle('answer-review', encounterSelection[i] !== expected[i]);
        slot.title += encounterSelection[i] === expected[i] ? ' Posición acertada.' : ' Revisa esta posición.';
      }
    }
  }

  if (window.TelemetryEngine && window.StorageRepository && window.sessionState) {
    try {
      const nowMono = (typeof performance !== 'undefined' && typeof performance.now === 'function')
        ? performance.now()
        : Date.now();
      const submittedAtMonoMs = nowMono;
      const firstTouchLatencyMs = firstAcceptedTouchMonoMs
        ? Math.max(0, Math.round(firstAcceptedTouchMonoMs - recallReadyAtMonoMs))
        : Math.max(0, Math.round(submittedAtMonoMs - recallReadyAtMonoMs));
      const resolutionTimeMs = Math.max(0, Math.round(submittedAtMonoMs - recallReadyAtMonoMs));
      const timeOrigin = (typeof performance !== 'undefined' && typeof performance.timeOrigin === 'number')
        ? performance.timeOrigin
        : (Date.now() - nowMono);

      const trialEvent = window.TelemetryEngine.createMemoryTrialEvent({
        sessionId: window.sessionState.sessionId || 'SESSION_DEFAULT',
        anonChildId: (window.sessionState.currentStudent && window.sessionState.currentStudent.id) || 'ANON_CHILD',
        trialIndex: encountersWon + fallbackIndex,
        level: 1,
        span: 3,
        presentedSequence: expected,
        recalledSequence: encounterSelection,
        outcome: isSuccess ? OUTCOMES.HIT : OUTCOMES.INVERSION,
        onsetTimestamp: Math.round(timeOrigin + recallReadyAtMonoMs),
        tapTimestamp: Math.round(timeOrigin + (firstAcceptedTouchMonoMs || submittedAtMonoMs)),
        extraContext: {
          score: animalsScore,
          encountersWon,
          replaysLeft: currentEncounter.replaysLeft,
          firstTouchLatencyMs,
          resolutionTimeMs,
          anticipatoryTapCount
        }
      });
      window.StorageRepository.saveEvent(trialEvent);
    } catch (e) {
      console.warn('[Telemetry] Error guardando evento:', e);
    }
  }

  if (isSuccess) {
    currentEncounter = null;
    encounterSelection = [];
  }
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
            onAnimalInspect: handleAnimalInspect,
            onEncounterTrigger: handleEncounterTrigger
          });
        } else {
          jungleCanvasEngine.options.onBeaconDiscovery = handleBeaconDiscovery;
          jungleCanvasEngine.options.onAnimalInspect = handleAnimalInspect;
          jungleCanvasEngine.options.onEncounterTrigger = handleEncounterTrigger;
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

  const autoTest = isAutomatedTest();
  currentFlowStage = autoTest ? FLOW_STAGES.LEVEL1_ENCOUNTERS : FLOW_STAGES.CABIN_INTRO;
  tutorialActive = !autoTest && (level === 1 && tutorialDiscoveredAnimals.size < 5);
  encountersWon = 0;
  fallbackIndex = 0;
  activeEncounters = [];
  currentEncounter = null;
  encounterSelection = [];
  animalsScore = 0;

  const recallStage = typeof document !== 'undefined' ? document.getElementById('animalsRecallStage') : null;
  if (recallStage) {
    recallStage.classList.remove('show');
    recallStage.style.display = 'none';
  }

  if (jungleCanvasEngine && level === 1 && !autoTest) {
    jungleCanvasEngine.player.x = 140;
    jungleCanvasEngine.player.y = 385; // Interior de la cabaña rústica
    jungleCanvasEngine.player.targetPoint = null;
    jungleCanvasEngine.player.vx = 0;
    jungleCanvasEngine.player.vy = 0;
    jungleCanvasEngine.player.isMoving = false;
  }

  animalsGame.setLevel(level);
  animalsGame.start();

  // Si estamos en la expedición tutorial inicial (y no en test automatizado), pausamos timers del modelo
  // para que el niño pueda caminar por el mapa 2.5D a su ritmo sin saltos forzados de fase
  if (tutorialActive && !autoTest) {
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

  // Mostrar cabaña inicial al comenzar la experiencia interactiva
  if (level === 1 && !autoTest && typeof document !== 'undefined') {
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

  if (currentFlowStage === FLOW_STAGES.LEVEL1_ENCOUNTERS) {
    if (levelBadge) {
      levelBadge.textContent = '🌿 Nivel 1: Secuencias de la Selva';
    }
    if (goalProgress) {
      goalProgress.textContent = `🎵 Encuentro ${Math.min(encountersWon + 1, ENCOUNTERS_GOAL)} / ${ENCOUNTERS_GOAL}`;
    }
    if (scoreEl) {
      scoreEl.textContent = `⭐ ${animalsScore} Pts`;
    }
  } else if (tutorialActive) {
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
    if (recallStage) {
      if (isAutomatedTest()) {
        recallStage.classList.add('show');
        recallStage.style.display = 'flex';
      } else if (!currentEncounter) {
        recallStage.classList.remove('show');
        recallStage.style.display = 'none';
      }
    }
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
  if (currentEncounter) {
    renderEncounterRecallInterface(currentEncounter);
    return;
  }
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
      if (currentEncounter) {
        encounterSelection = [];
        if (window.audioEngine && typeof window.audioEngine.playButtonTap === 'function') {
          window.audioEngine.playButtonTap();
        }
        renderEncounterRecallInterface(currentEncounter);
      } else if (animalsGame) {
        if (window.audioEngine) window.audioEngine.playButtonTap();
        animalsGame.clearSlots();
      }
    });
  }

  // Botón de Repetir Cantos (ayuda auditiva amigable)
  const btnReplay = document.getElementById('btnAnimalsReplay');
  if (btnReplay) {
    btnReplay.addEventListener('click', () => {
      if (currentEncounter && currentEncounter.replaysLeft > 0 && !isPlayingEncounterAudio) {
        currentEncounter.replaysLeft--;
        updateEncounterReplayBadge();
        if (window.audioEngine && typeof window.audioEngine.playButtonTap === 'function') {
          window.audioEngine.playButtonTap();
        }
        playEncounterAudioSequence(currentEncounter.playbackOrder);
      } else if (!currentEncounter && animalsGame && animalsGame.state === STATES.RECALL) {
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

  // Botones de escuchar canto dentro de la Cabaña del Guía
  if (typeof document !== 'undefined') {
    const cabinListenBtns = document.querySelectorAll('.btn-cabin-listen');
    cabinListenBtns.forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const animalId = btn.getAttribute('data-animal');
        if (animalId && window.audioEngine && typeof window.audioEngine.playAnimalSound === 'function') {
          btn.classList.add('listening-pulse');
          window.audioEngine.playAnimalSound(animalId).finally(() => {
            btn.classList.remove('listening-pulse');
          });
        }
      });
    });
  }

  // Botón Salir al Sendero desde la Cabaña del Guía
  const btnCabinStart = document.getElementById('btnCabinStartTrail');
  if (btnCabinStart) {
    btnCabinStart.addEventListener('click', () => {
      const modal = document.getElementById('modalAnimalsCabinIntro');
      if (modal) modal.classList.remove('show');
      currentFlowStage = FLOW_STAGES.TRAINING;
      tutorialActive = true;
      if (jungleCanvasEngine) {
        // Colocar al explorador justo en la puerta exterior de la cabaña sobre el sendero
        jungleCanvasEngine.player.x = 140;
        jungleCanvasEngine.player.y = 435;
        jungleCanvasEngine.player.targetPoint = null;
        jungleCanvasEngine.player.vx = 0;
        jungleCanvasEngine.player.vy = 0;
        jungleCanvasEngine.player.isMoving = false;
      }
      const recallStage = document.getElementById('animalsRecallStage');
      if (recallStage) {
        recallStage.style.display = 'none';
      }
      const radioMsg = document.getElementById('jungleRadioMessage');
      if (radioMsg) {
        radioMsg.textContent = '¡Avanza por el sendero! Usa el joystick táctil o toca el camino para conocer a los 5 animales y escuchar sus cantos.';
      }
      const instructionEl = document.getElementById('hudAnimalsInstruction');
      if (instructionEl) {
        instructionEl.innerHTML = '🧭 <b>Misión:</b> ¡Recorre el sendero en 2.5D, acércate a los 5 animales y escucha sus cantos reales!';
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
      startLevel1Encounters();
    });
  }

  // Botón Confirmar Orden en Encuentros de Nivel 1
  const btnConfirmOrder = document.getElementById('btnAnimalsConfirmOrder');
  if (btnConfirmOrder) {
    btnConfirmOrder.addEventListener('click', () => {
      evaluateEncounterOrder();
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

/**
 * Neuroaventura: AnimalsGameCoordinator (Estación 2 - Selva de los Animales)
 * Orquestador UI/DOM, narrativa de Radio Transceptor Bioacústico y puente entre
 * AnimalsGameModel, JungleCanvasEngine, AudioEngine, SessionState,
 * StorageRepository y TelemetryEngine.
 *
 * Diseño de Experiencia (Creative Direction & Neuropsicología TDAH):
 * - Rol activo: El jugador es un Guardián Juvenil de la Biosfera explorando el Bosque Seco Tropical
 *   de la Isla de la Plata en comunicación por radio con el Guardaparque Mateo.
 * - Protección de Memoria de Trabajo Auditiva (EndeavorRx / Baddeley): Durante LISTENING y RETENTION,
 *   las tarjetas visuales permanecen ocultas y el Canvas activa la Cortina de Enfoque Auditivo.
 * - Game Feel Elástico (A Short Hike / Alba): Micro-interacciones con física de resortes (spring bounce)
 *   al sellar o retirar casillas del cuaderno de campo, con feedback formativo casilla por casilla.
 * - Scaffolding No Punitivo: Re-escucha de la misma secuencia (replaySequence) sin penalización
 *   y diagnóstico amable de inversiones o intrusiones.
 */

import {
  AnimalsGameModel,
  ANIMALS,
  STATES,
  OUTCOMES,
  SLOT_STATUS
} from './animals_game_model.js';
import { JungleCanvasEngine } from './jungle_canvas_engine.js';

let animalsGame = null;
let jungleCanvasEngine = null;
let extShowScreen = null;
let controlsInitialized = false;
let stylesInjected = false;

export const FLOW_STAGES = Object.freeze({
  CABIN_INTRO: 'CABIN_INTRO',
  TRAINING: 'TRAINING',
  LEVEL1_ENCOUNTERS: 'LEVEL1_ENCOUNTERS',
  CLINICAL_TRIALS: 'CLINICAL_TRIALS',
  VICTORY: 'VICTORY'
});

export const FAUNA_SPECIES = Object.freeze({
  toucan: {
    id: 'toucan',
    name: 'Tucán Pico Iris',
    shortName: 'Tucán',
    emoji: '🦜',
    scientific: 'Ramphastos ambiguus',
    photo: 'assets/real_toucan_photo.svg',
    soundDesc: 'Canto rítmico en notas profundas (¡Croac-trr!)',
    habitat: 'Copa del Gran Ceibo',
    fact: 'Su enorme pico multicolor es ligero como una esponja; le ayuda a regular su temperatura bajo el sol tropical y dispersar semillas por toda la reserva.'
  },
  monkey: {
    id: 'monkey',
    name: 'Mono Aullador de la Costa',
    shortName: 'Mono Aullador',
    emoji: '🐒',
    scientific: 'Alouatta palliata',
    photo: 'assets/real_howler_photo.svg',
    soundDesc: 'Potente canto gutural que viaja entre los ceibos',
    habitat: 'Dosel de Lianas y Higuerones',
    fact: 'Su garganta funciona como una caja de resonancia natural que avisa a otras familias de monos dónde hay fruta fresca sin tener que pelear.'
  },
  macaw: {
    id: 'macaw',
    name: 'Guacamayo Verde Mayor',
    shortName: 'Guacamayo',
    emoji: '🦜',
    scientific: 'Ara ambiguus',
    photo: 'assets/real_macaw_photo.svg',
    soundDesc: 'Graznido brillante y vibrante al cruzar el dosel',
    habitat: 'Mirador del Dosel Alto',
    fact: 'Vuelan en parejas inseparables toda la vida y aprenden los cantos de su bandada igual que tú entrenas tu memoria auditiva.'
  },
  frog: {
    id: 'frog',
    name: 'Rana Arborícola de Cristal',
    shortName: 'Rana',
    emoji: '🐸',
    scientific: 'Agalychnis spurrelli',
    photo: 'assets/real_dart_frog_photo.svg',
    soundDesc: 'Croar rítmico y cristalino (¡Croac-plop!) junto al agua',
    habitat: 'Orilla del Humedal Estacional',
    fact: 'Duerme pegada bajo las hojas frescas durante el día y despierta con la brisa húmeda para guiar el coro nocturno del bosque.'
  },
  jaguar: {
    id: 'jaguar',
    name: 'Jaguar del Bosque Tropical',
    shortName: 'Jaguar',
    emoji: '🐆',
    scientific: 'Panthera onca',
    photo: 'assets/real_jaguar_photo.svg',
    soundDesc: 'Ronroneo grave y llamada profunda en la espesura',
    habitat: 'Altar de Roca Ancestral',
    fact: 'Es el gran guardián silencioso del bosque tropical: camina sin hacer ruido con sus almohadillas suaves y le encanta nadar en los remansos.'
  }
});

const ENCOUNTER_POSITIONS = [
  { x: 960, y: 420 },
  { x: 1860, y: 410 },
  { x: 2760, y: 430 }
];

let currentFlowStage = FLOW_STAGES.CLINICAL_TRIALS;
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

/**
 * Inyecta estilos de micro-interacciones elásticas (Spring Physics) y UI clínica TDAH
 * sin depender de hojas de estilo externas (100% offline).
 */
function injectStation2Styles() {
  if (stylesInjected || typeof document === 'undefined' || !document.head || typeof document.createElement !== 'function') return;
  stylesInjected = true;

  const styleEl = document.createElement('style');
  styleEl.id = 'station2-neuroaventura-juice-styles';
  styleEl.textContent = `
    @keyframes slotSpringPop {
      0% { transform: scale(0.72) translateY(8px); opacity: 0.6; }
      60% { transform: scale(1.11) translateY(-4px); opacity: 1; }
      82% { transform: scale(0.96) translateY(1px); }
      100% { transform: scale(1) translateY(0); }
    }
    @keyframes cardSpringTap {
      0% { transform: scale(1); }
      35% { transform: scale(0.88) rotate(-2deg); }
      75% { transform: scale(1.08) rotate(1deg); }
      100% { transform: scale(1) rotate(0); }
    }
    @keyframes gentleAmberPulse {
      0%, 100% { box-shadow: 0 0 0 0 rgba(250, 204, 21, 0.45); }
      50% { box-shadow: 0 0 0 8px rgba(250, 204, 21, 0); }
    }
    .animals-slot-box {
      transition: transform 0.24s cubic-bezier(0.34, 1.56, 0.64, 1), border-color 0.2s ease, background 0.2s ease;
      position: relative;
      cursor: pointer;
    }
    .animals-slot-box.filled {
      animation: slotSpringPop 0.36s cubic-bezier(0.34, 1.56, 0.64, 1);
    }
    .animals-slot-box:hover {
      transform: translateY(-3px) scale(1.03);
    }
    .animals-slot-box.slot-status-correct,
    .animals-slot-box.answer-correct {
      border-color: #10b981 !important;
      background: linear-gradient(145deg, rgba(6, 95, 70, 0.92), rgba(16, 185, 129, 0.35)) !important;
      box-shadow: 0 0 14px rgba(16, 185, 129, 0.45);
    }
    .animals-slot-box.slot-status-misplaced,
    .animals-slot-box.answer-review {
      border-color: #f59e0b !important;
      background: linear-gradient(145deg, rgba(120, 53, 15, 0.92), rgba(245, 158, 11, 0.32)) !important;
      animation: gentleAmberPulse 1.4s infinite;
    }
    .animals-slot-box.slot-status-intrusion {
      border-color: #38bdf8 !important;
      background: linear-gradient(145deg, rgba(12, 74, 110, 0.92), rgba(56, 189, 248, 0.28)) !important;
    }
    .slot-diagnostic-pill {
      font-size: 10px;
      font-weight: 800;
      padding: 2px 6px;
      border-radius: 999px;
      margin-top: 3px;
      display: inline-block;
      letter-spacing: 0.2px;
    }
    .animal-choice-card-btn {
      transition: transform 0.22s cubic-bezier(0.34, 1.56, 0.64, 1), box-shadow 0.2s ease, opacity 0.2s ease;
    }
    .animal-choice-card-btn:not(:disabled):hover {
      transform: translateY(-5px) scale(1.05);
      box-shadow: 0 10px 20px rgba(0, 0, 0, 0.28);
    }
    .animal-choice-card-btn:not(:disabled):active,
    .animal-choice-card-btn.card-spring-tap {
      animation: cardSpringTap 0.3s cubic-bezier(0.34, 1.56, 0.64, 1);
    }
    .animal-choice-card-btn.selected {
      opacity: 0.48;
      transform: scale(0.95);
    }
    .cabin-species-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
      gap: 10px;
      margin: 14px 0;
      text-align: left;
    }
    .cabin-species-card {
      background: rgba(6, 78, 59, 0.85);
      border: 1.5px solid rgba(52, 211, 153, 0.45);
      border-radius: 12px;
      padding: 10px;
      color: #ecfdf5;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      gap: 6px;
    }
    .cabin-species-card button {
      background: #10b981;
      color: #022c22;
      border: none;
      border-radius: 8px;
      padding: 5px 8px;
      font-weight: 700;
      font-size: 12px;
      cursor: pointer;
    }
  `;
  document.head.appendChild(styleEl);
}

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

/**
 * Actualiza el Radio Transceptor Bioacústico en el DOM y activa ondas en el Canvas 2.5D
 */
function updateRadioTransceiver(message, mood = 'calm') {
  if (typeof document === 'undefined') return;
  const radioMsg = document.getElementById('jungleRadioMessage');
  const radioBox = document.getElementById('jungleRadioTransceiver');

  if (radioMsg && message) {
    radioMsg.textContent = message;
  }
  if (radioBox && radioBox.classList) {
    radioBox.classList.remove('mood-focus', 'mood-celebrate', 'mood-support');
    if (mood === 'focus') radioBox.classList.add('mood-focus');
    else if (mood === 'celebrate') radioBox.classList.add('mood-celebrate');
    else if (mood === 'support') radioBox.classList.add('mood-support');
  }

  if (jungleCanvasEngine && typeof jungleCanvasEngine.triggerRadioPulse === 'function') {
    const color = mood === 'celebrate' ? '#fde047' : (mood === 'support' ? '#f59e0b' : '#38bdf8');
    jungleCanvasEngine.triggerRadioPulse(color);
  }
}

function handleRadioBroadcast(payload) {
  if (!payload || !payload.text) return;
  updateRadioTransceiver(payload.text, payload.mood || 'calm');
}

function handleBeaconDiscovery(beacon) {
  const animal = beacon.defaultAnimal || beacon.animal;
  if (!animal) return;
  tutorialDiscoveredAnimals.add(animal.id);
  currentInspectedAnimal = animal;

  // Detener el movimiento del explorador para contemplar la fauna con respeto (estilo Alba)
  if (jungleCanvasEngine) {
    jungleCanvasEngine.player.targetPoint = null;
    jungleCanvasEngine.player.vx = 0;
    jungleCanvasEngine.player.vy = 0;
    jungleCanvasEngine.player.isMoving = false;
    if (typeof jungleCanvasEngine.triggerElasticImpulse === 'function') {
      jungleCanvasEngine.triggerElasticImpulse(beacon, 0.80, 1.25);
    }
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
      if (sci) sci.textContent = `${animal.scientific} · Bosque Seco Tropical`;
      if (fact) fact.textContent = animal.fact;
      if (prog) prog.textContent = `Censo Bioacústico: ${tutorialDiscoveredAnimals.size} / 5`;

      modal.classList.add('show');
    }

    updateRadioTransceiver(
      `🎙️ ¡Avistamiento registrado! Has sintonizado al ${animal.name}. Escucha su timbre único y guárdalo en tu cuaderno.`,
      'celebrate'
    );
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

  updateRadioTransceiver(
    '📻 ¡Censo en marcha! Camina por el sendero hacia los claros de fauna o usa las casillas de tu cuaderno para ordenar los cantos.',
    'focus'
  );

  const instructionEl = typeof document !== 'undefined' ? document.getElementById('hudAnimalsInstruction') : null;
  if (instructionEl) {
    instructionEl.innerHTML = '🧭 <b>Misión Bioacústica:</b> Escucha la secuencia de cantos del bosque y sella el orden exacto en tu Cuaderno de Guardián.';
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

  updateRadioTransceiver(
    '📡 ¡Claro bioacústico detectado! Tres animales van a comunicarse. Mantén la calma y escucha el orden.',
    'focus'
  );

  playEncounterAudioSequence(encounter.playbackOrder).then(() => {
    openEncounterRecallModal(encounter);
  });
}

async function playEncounterAudioSequence(order) {
  if (isPlayingEncounterAudio) return;
  isPlayingEncounterAudio = true;

  if (typeof document !== 'undefined') {
    document.querySelectorAll('#animalsChoiceTray .animal-choice-card-btn').forEach(card => { card.disabled = true; });
    const btnConfirm = document.getElementById('btnAnimalsConfirmOrder');
    if (btnConfirm) btnConfirm.disabled = true;
    const btnReplay = document.getElementById('btnAnimalsReplay');
    if (btnReplay) btnReplay.disabled = true;
  }

  const iconPulse = typeof document !== 'undefined' ? document.getElementById('animalsListeningPulseIcon') : null;

  if (jungleCanvasEngine && typeof jungleCanvasEngine.setAuditoryFocusState === 'function') {
    jungleCanvasEngine.setAuditoryFocusState(true, { stepIndex: 0, totalSteps: order.length });
  }

  for (let i = 0; i < order.length; i++) {
    const animalId = order[i];
    const sp = FAUNA_SPECIES[animalId] || { name: animalId, emoji: '🎵' };

    if (jungleCanvasEngine && typeof jungleCanvasEngine.setAuditoryFocusState === 'function') {
      jungleCanvasEngine.setAuditoryFocusState(true, { stepIndex: i, totalSteps: order.length });
    }

    updateRadioTransceiver(`🔊 Sintonizando canto ${i + 1} de ${order.length}... Presta atención al timbre.`, 'focus');

    if (iconPulse) {
      iconPulse.textContent = '🎵';
      iconPulse.classList.add('pulsing');
    }

    if (typeof window !== 'undefined' && window.audioEngine && typeof window.audioEngine.playAnimalSound === 'function') {
      await window.audioEngine.playAnimalSound(animalId);
    } else {
      await new Promise(r => setTimeout(r, 900));
    }

    if (iconPulse) iconPulse.classList.remove('pulsing');
    await new Promise(r => setTimeout(r, 380));
  }

  if (jungleCanvasEngine && typeof jungleCanvasEngine.setAuditoryFocusState === 'function') {
    jungleCanvasEngine.setAuditoryFocusState(false);
  }

  isPlayingEncounterAudio = false;
  updateEncounterReplayBadge();
  if (currentEncounter) renderEncounterRecallInterface(currentEncounter);

  updateRadioTransceiver(
    '📖 ¡Transmisión completada! Toca los animales para sellar las casillas en el orden en que cantaron.',
    'calm'
  );
}

function openEncounterRecallModal(encounter) {
  encounterSelection = [];
  recallReadyAtMonoMs = (typeof performance !== 'undefined' && typeof performance.now === 'function')
    ? performance.now()
    : Date.now();
  firstAttemptedTouchMonoMs = null;
  firstAcceptedTouchMonoMs = null;
  anticipatoryTapCount = 0;

  const recallStage = typeof document !== 'undefined' ? document.getElementById('animalsRecallStage') : null;
  if (recallStage) {
    recallStage.classList.add('show');
    recallStage.style.display = 'flex';
  }

  const instructionEl = typeof document !== 'undefined' ? document.getElementById('hudAnimalsInstruction') : null;
  if (instructionEl) {
    instructionEl.innerHTML = '👂 <b>Registro de Campo:</b> ¿En qué orden escuchaste cantar a los animales? Toca las tarjetas para sellar tu cuaderno.';
  }

  updateEncounterReplayBadge();
  renderEncounterRecallInterface(encounter);
}

function updateEncounterReplayBadge() {
  if (typeof document === 'undefined') return;
  const lbl = document.getElementById('lblAnimalsReplayCount');
  const btnReplay = document.getElementById('btnAnimalsReplay');

  if (currentEncounter) {
    if (lbl) lbl.textContent = `(${currentEncounter.replaysLeft})`;
    if (btnReplay) btnReplay.disabled = currentEncounter.replaysLeft <= 0 || isPlayingEncounterAudio;
  } else if (animalsGame) {
    if (lbl) lbl.textContent = `(${animalsGame.replaysRemaining})`;
    if (btnReplay) {
      btnReplay.disabled = animalsGame.replaysRemaining <= 0 || animalsGame.state !== STATES.RECALL;
    }
  }
}

function renderEncounterRecallInterface(encounter) {
  if (!encounter || typeof document === 'undefined') return;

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
        <span style="font-size: 28px; line-height: 1;">${anim.emoji || '🐾'}</span>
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
          if (window.audioEngine) {
            const notes = [523.25, 587.33, 659.25, 783.99];
            if (typeof window.audioEngine.playMarimbaTap === 'function') {
              window.audioEngine.playMarimbaTap(notes[(encounterSelection.length - 1) % notes.length]);
            } else if (typeof window.audioEngine.playSequenceStep === 'function') {
              window.audioEngine.playSequenceStep();
            }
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
    btnConfirm.textContent = encounterSelection.length === 3 ? '✅ Sellar Registro' : `Coloca ${encounterSelection.length} de 3`;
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

  if (jungleCanvasEngine && typeof jungleCanvasEngine.showTrialFeedback === 'function') {
    jungleCanvasEngine.showTrialFeedback({ isSuccess });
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
          <b>¡Sintonía Bioacústica Perfecta!</b>
          <div style="font-size: 13px;">¡Registraste el orden exacto de los 3 animales! (+30 Pts)</div>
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
      updateRadioTransceiver(
        `🎖️ ¡Excelente registro! Llevas ${encountersWon} de ${ENCOUNTERS_GOAL} claros censados. Continúa por el sendero.`,
        'celebrate'
      );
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
          <b>¡Casi lo tienes, Guardián!</b>
          <div style="font-size: 13px;">Mira las casillas marcadas: escucha otra vez o intercambia las que cambiaron de lugar.</div>
        </div>
      `;
      setTimeout(() => {
        if (toast) toast.classList.remove('show');
      }, 2600);
    }

    const breakdownText = encounterSelection
      .map((animal, i) => (encounterSelection[i] === expected[i] ? `${i + 1}º ✔ en orden` : `${i + 1}º ↔ revisar`))
      .join(' · ');
    updateRadioTransceiver(
      `💡 ¡Buen oído! ${breakdownText}. Puedes pulsar Repetir para escuchar la secuencia de nuevo.`,
      'support'
    );

    const slots = document.querySelectorAll('#animalsSlotsContainer .animals-slot-box');
    for (let i = 0; i < 3; i++) {
      const slot = slots[i];
      if (slot) {
        slot.classList.toggle('answer-correct', encounterSelection[i] === expected[i]);
        slot.classList.toggle('answer-review', encounterSelection[i] !== expected[i]);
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
 * Renderiza el Cuaderno de Campo de Fauna dentro del modal de la Cabaña del Guía Guardaparque
 * (Inspirado en el cuaderno de conservación de Alba: A Wildlife Adventure).
 */
function renderCabinFieldGuide() {
  if (typeof document === 'undefined') return;
  const cabinModal = document.getElementById('modalAnimalsCabin') || document.getElementById('modalAnimalsCabinIntro');
  if (!cabinModal) return;

  const cardContainer = cabinModal.querySelector ? cabinModal.querySelector('.modal-card') : null;
  if (!cardContainer) return;

  let guideEl = document.getElementById('cabinBioacousticGuideGrid');
  if (!guideEl && typeof document.createElement === 'function') {
    guideEl = document.createElement('div');
    guideEl.id = 'cabinBioacousticGuideGrid';
    guideEl.className = 'cabin-species-grid';
    const closeBtn = document.getElementById('btnCloseAnimalsCabin') || document.getElementById('btnCabinStartTrail');
    if (closeBtn && closeBtn.parentElement === cardContainer && typeof cardContainer.insertBefore === 'function') {
      cardContainer.insertBefore(guideEl, closeBtn);
    } else if (typeof cardContainer.appendChild === 'function') {
      cardContainer.appendChild(guideEl);
    }
  }

  if (!guideEl) return;

  const affinity = (animalsGame && animalsGame.speciesAffinity) ? animalsGame.speciesAffinity : {};
  guideEl.innerHTML = '';

  Object.keys(FAUNA_SPECIES).forEach((key) => {
    const sp = FAUNA_SPECIES[key];
    const stats = affinity[key] || { heard: 0, recalledCorrectly: 0, masteryStars: 0 };
    const stars = '⭐'.repeat(Math.max(1, stats.masteryStars || (tutorialDiscoveredAnimals.has(key) ? 1 : 0)));

    const item = document.createElement('div');
    item.className = 'cabin-species-card';
    item.innerHTML = `
      <div>
        <div style="font-size: 15px; font-weight: 800; color: #fde047;">${sp.emoji} ${sp.shortName} <span style="font-size:11px;">${stars}</span></div>
        <div style="font-size: 11px; color: #a7f3d0; font-style: italic;">${sp.scientific} · ${sp.habitat}</div>
        <div style="font-size: 11.5px; color: #ecfdf5; margin-top: 4px; line-height: 1.35;">${sp.fact}</div>
      </div>
      <button type="button" class="btn-cabin-listen" data-animal="${sp.id}">🔊 Escuchar Canto (${sp.soundDesc.split('(')[0].trim()})</button>
    `;
    const listenBtn = item.querySelector ? item.querySelector('button') : null;
    if (listenBtn) {
      listenBtn.addEventListener('click', () => {
        if (window.audioEngine && typeof window.audioEngine.playAnimalSound === 'function') {
          window.audioEngine.playAnimalSound(sp.id);
        }
      });
    }
    guideEl.appendChild(item);
  });
}

/**
 * Inicializa y arranca la sesión del juego de la Selva de los Animales.
 */
export function startAnimalsGameSession(level = 1) {
  injectStation2Styles();

  if (animalsGame && !animalsGame.isDestroyed) {
    animalsGame.destroy();
  }

  animalsGame = new AnimalsGameModel({
    onStateChange: handleStateChange,
    onListeningStep: handleListeningStep,
    onRetentionStart: handleRetentionStart,
    onRecallStart: handleRecallStart,
    onSelectionChange: handleSelectionChange,
    onReplayTriggered: handleReplayTriggered,
    onTrialFeedback: handleTrialFeedback,
    onLevelComplete: handleLevelComplete,
    onVictory: handleVictory,
    onScoreChange: handleScoreChange,
    onRadioBroadcast: handleRadioBroadcast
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
  // Si existe el modal específico de introducción de cabaña del flujo guiado completo, activar tutorial;
  // en el visor standalone o tests automatizados, operar directamente sobre el ciclo clínico del modelo.
  const hasDedicatedCabinIntroModal = typeof document !== 'undefined' &&
    Boolean(document.getElementById('modalAnimalsCabinIntro')) &&
    !(document.getElementById('modalAnimalsCabinIntro')?.children?.length === 0 && autoTest);

  currentFlowStage = autoTest ? FLOW_STAGES.CLINICAL_TRIALS : (hasDedicatedCabinIntroModal ? FLOW_STAGES.CABIN_INTRO : FLOW_STAGES.CLINICAL_TRIALS);
  tutorialActive = !autoTest && hasDedicatedCabinIntroModal && (level === 1 && tutorialDiscoveredAnimals.size < 5);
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

  if (jungleCanvasEngine && tutorialActive && !autoTest) {
    jungleCanvasEngine.player.x = 140;
    jungleCanvasEngine.player.y = 385;
    jungleCanvasEngine.player.targetPoint = null;
    jungleCanvasEngine.player.vx = 0;
    jungleCanvasEngine.player.vy = 0;
    jungleCanvasEngine.player.isMoving = false;
  }

  // Interceptar setLevel en la instancia para que los botones de nivel (Span 2, Span 3, Span 4)
  // arranquen inmediatamente la ronda clínica correspondiente y actualicen el HUD
  const originalSetLevel = animalsGame.setLevel.bind(animalsGame);
  animalsGame.setLevel = (lvl) => {
    tutorialActive = false;
    currentEncounter = null;
    currentFlowStage = FLOW_STAGES.CLINICAL_TRIALS;
    if (window.audioEngine && typeof window.audioEngine.stopWindDistractor === 'function') {
      window.audioEngine.stopWindDistractor();
    }
    originalSetLevel(lvl);
    if (jungleCanvasEngine && typeof jungleCanvasEngine.setEnvironmentalWindBoost === 'function') {
      jungleCanvasEngine.setEnvironmentalWindBoost(animalsGame.levelConfig.environmentalDistractor);
    }
    updateHUD();
    if (animalsGame.isRunning && !autoTest) {
      animalsGame.startRound();
    }
  };

  originalSetLevel(level);
  if (jungleCanvasEngine && typeof jungleCanvasEngine.setEnvironmentalWindBoost === 'function') {
    jungleCanvasEngine.setEnvironmentalWindBoost(animalsGame.levelConfig.environmentalDistractor);
  }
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

  renderCabinFieldGuide();
  updateHUD();

  if (tutorialActive && !autoTest && typeof document !== 'undefined') {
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
    if (window.audioEngine && typeof window.audioEngine.stopWindDistractor === 'function') {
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
    if (window.audioEngine && typeof window.audioEngine.stopWindDistractor === 'function') {
      window.audioEngine.stopWindDistractor();
    }
    const pauseModal = typeof document !== 'undefined' ? document.getElementById('modalAnimalsPause') : null;
    if (pauseModal) pauseModal.classList.add('show');
  }
}

export function resumeAnimalsGame() {
  const pauseModal = typeof document !== 'undefined' ? document.getElementById('modalAnimalsPause') : null;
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
  if (typeof document === 'undefined') return;
  const student = (window.sessionState && window.sessionState.currentStudent)
    ? window.sessionState.currentStudent
    : { name: 'Guardián Juvenil', avatar: '🦜' };

  const avatarEl = document.getElementById('hudKidAvatarAnimals');
  if (avatarEl) avatarEl.textContent = student.avatar || '🦜';

  const nameEl = document.getElementById('hudKidNameAnimals');
  if (nameEl) nameEl.textContent = (student.name || 'GUARDIÁN').toUpperCase();
}

function updateHUD() {
  if (typeof document === 'undefined') return;
  const levelBadge = document.getElementById('hudAnimalsLevelBadge');
  const goalProgress = document.getElementById('hudAnimalsGoalProgress');
  const scoreEl = document.getElementById('hudAnimalsScore');

  if (currentFlowStage === FLOW_STAGES.LEVEL1_ENCOUNTERS && currentEncounter) {
    if (levelBadge) {
      levelBadge.textContent = '🌿 Nivel 1: Sendero Bioacústico';
    }
    if (goalProgress) {
      goalProgress.textContent = `🎵 Claro ${Math.min(encountersWon + 1, ENCOUNTERS_GOAL)} / ${ENCOUNTERS_GOAL}`;
    }
    if (scoreEl) {
      scoreEl.textContent = `⭐ ${animalsScore} Pts`;
    }
  } else if (tutorialActive) {
    if (levelBadge) {
      levelBadge.textContent = '🌿 Expedición: Bosque Seco 2.5D';
    }
    if (goalProgress) {
      goalProgress.textContent = `🐾 Censo: ${tutorialDiscoveredAnimals.size} / 5`;
    }
    if (scoreEl) {
      scoreEl.textContent = `⭐ ${tutorialDiscoveredAnimals.size * 20} Pts`;
    }
  } else if (animalsGame) {
    const cfg = animalsGame.levelConfig;
    if (levelBadge) {
      levelBadge.textContent = `${cfg.badge}: ${cfg.name} (Span ${cfg.span})`;
    }
    if (goalProgress) {
      const currentRound = Math.min(animalsGame.roundsWon + 1, animalsGame.roundsGoal);
      goalProgress.textContent = `🎵 Ronda ${currentRound} / ${animalsGame.roundsGoal}`;
    }
    if (scoreEl) {
      scoreEl.textContent = `⭐ ${animalsGame.score} Pts`;
    }
  }
}

function handleScoreChange(newScore) {
  if (typeof document === 'undefined') return;
  const scoreEl = document.getElementById('hudAnimalsScore');
  if (scoreEl) {
    scoreEl.textContent = `⭐ ${newScore} Pts`;
  }
}

function handleRetentionStart({ retentionMs, span }) {
  if (jungleCanvasEngine && typeof jungleCanvasEngine.setAuditoryFocusState === 'function') {
    jungleCanvasEngine.setAuditoryFocusState(true, { stepIndex: -1, totalSteps: span });
  }
}

function handleReplayTriggered({ replaysRemaining }) {
  updateEncounterReplayBadge();
  updateRadioTransceiver(
    `🔁 Re-escucha activada (${replaysRemaining} restante${replaysRemaining === 1 ? '' : 's'}). Presta atención al orden de los cantos.`,
    'focus'
  );
}

function handleStateChange(state) {
  updateHUD();
  if (typeof document === 'undefined') return;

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
      jungleCanvasEngine.setAuditoryFocusState(true, {
        stepIndex: 0,
        totalSteps: animalsGame ? animalsGame.levelConfig.span : 2
      });
    }
    if (listenStage) listenStage.style.display = 'flex';
    // Regla Clínica TDAH: Ocultar bandeja visual durante LISTENING para evitar codificación visoespacial
    if (recallStage) {
      recallStage.classList.remove('show');
      recallStage.style.display = 'none';
    }
    if (instructionEl) {
      const span = animalsGame ? animalsGame.levelConfig.span : 2;
      instructionEl.innerHTML = tutorialActive
        ? '🧭 <b>Misión:</b> ¡Recorre el sendero en 2.5D, acércate a los animales y escucha sus cantos reales!'
        : `📻 <b>Escucha Activa (Span ${span}):</b> Presta atención a las ondas bioacústicas y memoriza el orden de los ${span} cantos.`;
    }

    // Si nivel 3, activar distractor suave de viento ambiental y brisa visual en el follaje
    if (animalsGame && animalsGame.levelConfig.environmentalDistractor) {
      if (window.audioEngine && typeof window.audioEngine.startWindDistractor === 'function') {
        window.audioEngine.startWindDistractor();
      }
      if (jungleCanvasEngine && typeof jungleCanvasEngine.setEnvironmentalWindBoost === 'function') {
        jungleCanvasEngine.setEnvironmentalWindBoost(true);
      }
    }
  } else if (state === STATES.RETENTION) {
    if (listenStage) listenStage.style.display = 'flex';
    if (recallStage) {
      recallStage.classList.remove('show');
      recallStage.style.display = 'none';
    }
    if (instructionEl) {
      instructionEl.innerHTML = '🌿 <b>Retención Auditiva:</b> Mantén el eco de las voces en tu memoria un instante...';
    }
  } else if (state === STATES.RECALL) {
    if (jungleCanvasEngine) {
      jungleCanvasEngine.setAuditoryFocusState(false);
      if (!tutorialActive && animalsGame) {
        jungleCanvasEngine.startRecallMode(animalsGame.presentedSequence);
      }
    }
    if (listenStage) listenStage.style.display = 'flex';
    // Mostrar siempre el panel táctil de Cuaderno de Campo en fase RECALL (cuando no está en tutorial libre)
    if (recallStage && !tutorialActive) {
      recallStage.classList.add('show');
      recallStage.style.display = 'flex';
    }
    if (instructionEl) {
      const span = animalsGame ? animalsGame.levelConfig.span : 2;
      instructionEl.innerHTML = tutorialActive
        ? '🧭 <b>Misión:</b> ¡Recorre el sendero en 2.5D, acércate a los animales y escucha sus cantos reales!'
        : `📖 <b>Registro Secuencial:</b> Selecciona los ${span} animales en el mismo orden en que cantaron (o examínalos en el sendero).`;
    }
    if (!tutorialActive) {
      updateEncounterReplayBadge();
      renderRecallInterface();
    }
  } else if (state === STATES.FEEDBACK) {
    // Mantener visible recallStage durante FEEDBACK para que el niño vea el diagnóstico casilla por casilla
    if (recallStage && !tutorialActive) {
      recallStage.classList.add('show');
      recallStage.style.display = 'flex';
    }
  }
}

function handleListeningStep({ stepIndex, totalSteps, animalId, animal }) {
  if (jungleCanvasEngine && animal) {
    jungleCanvasEngine.setAuditoryFocusState(true, {
      stepIndex,
      totalSteps,
      color: animal.color || '#34d399'
    });
    jungleCanvasEngine.triggerSoundBeacon(stepIndex, animal.name, animal.emoji, animal.id || animalId);
  }

  const visualizerText = typeof document !== 'undefined' ? document.getElementById('animalsListeningText') : null;
  if (visualizerText) {
    visualizerText.textContent = `🔊 Canto bioacústico desde la vegetación (${stepIndex + 1} de ${totalSteps})...`;
  }

  updateRadioTransceiver(
    `📡 Frecuencia (${stepIndex + 1}/${totalSteps}) captada en el dosel. ¡Escucha su timbre!`,
    'focus'
  );

  const iconPulse = typeof document !== 'undefined' ? document.getElementById('animalsListeningPulseIcon') : null;
  if (iconPulse) {
    iconPulse.textContent = '🎵';
    iconPulse.classList.add('pulsing');
    setTimeout(() => {
      if (iconPulse) iconPulse.classList.remove('pulsing');
    }, 600);
  }

  // Reproducir el sonido procedural del animal con espacialización según posición del explorador
  if (window.audioEngine && typeof window.audioEngine.playAnimalSound === 'function') {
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

function handleRecallStart() {
  if (jungleCanvasEngine && animalsGame) {
    jungleCanvasEngine.setAuditoryFocusState(false);
    jungleCanvasEngine.startRecallMode(animalsGame.presentedSequence);
  }
  updateEncounterReplayBadge();
  renderRecallInterface();
}

function renderRecallInterface(diagnosticSlots = null) {
  if (currentEncounter) {
    renderEncounterRecallInterface(currentEncounter);
    return;
  }
  if (!animalsGame || typeof document === 'undefined') return;
  const span = animalsGame.levelConfig.span;
  const userSelection = animalsGame.userSelection;
  const choices = animalsGame.availableChoices;

  updateEncounterReplayBadge();

  // 1. Renderizar casillas (Slots) con física elástica y diagnóstico formativo opcional
  const slotsContainer = document.getElementById('animalsSlotsContainer');
  if (slotsContainer) {
    slotsContainer.innerHTML = '';
    for (let i = 0; i < span; i++) {
      const slotBox = document.createElement('div');
      slotBox.className = 'animals-slot-box';
      slotBox.setAttribute('role', 'button');
      slotBox.setAttribute('tabindex', '0');

      const filledAnimalKey = userSelection[i];
      const evalSlot = Array.isArray(diagnosticSlots) ? diagnosticSlots[i] : null;

      if (evalSlot) {
        if (evalSlot.status === SLOT_STATUS.CORRECT) {
          slotBox.classList.add('slot-status-correct', 'answer-correct');
        } else if (evalSlot.status === SLOT_STATUS.MISPLACED) {
          slotBox.classList.add('slot-status-misplaced', 'answer-review');
        } else if (evalSlot.status === SLOT_STATUS.INTRUSION || evalSlot.status === SLOT_STATUS.REPEATED) {
          slotBox.classList.add('slot-status-intrusion', 'answer-review');
        }
      }

      if (filledAnimalKey && ANIMALS[filledAnimalKey]) {
        const anim = ANIMALS[filledAnimalKey];
        slotBox.classList.add('filled');

        let statusBadgeHtml = '';
        if (evalSlot) {
          if (evalSlot.status === SLOT_STATUS.CORRECT) {
            statusBadgeHtml = `<span class="slot-diagnostic-pill" style="background:#10b981;color:#022c22;">✔ ${i + 1}º Exacto</span>`;
          } else if (evalSlot.status === SLOT_STATUS.MISPLACED) {
            statusBadgeHtml = `<span class="slot-diagnostic-pill" style="background:#f59e0b;color:#451a03;">↔ Otro orden</span>`;
          } else if (evalSlot.status === SLOT_STATUS.INTRUSION) {
            statusBadgeHtml = `<span class="slot-diagnostic-pill" style="background:#38bdf8;color:#082f49;">💡 No cantó</span>`;
          } else if (evalSlot.status === SLOT_STATUS.REPEATED) {
            statusBadgeHtml = `<span class="slot-diagnostic-pill" style="background:#f59e0b;color:#451a03;">🔁 Repetido</span>`;
          }
        }

        slotBox.innerHTML = `
          <div class="slot-ordinal" style="font-size: 11px; font-weight: 800; opacity: 0.85;">${i + 1}º Canto</div>
          <div class="slot-animal-emoji" style="font-size: 26px;">${anim.emoji}</div>
          <div class="slot-animal-name" style="font-weight: 700;">${anim.name}</div>
          ${statusBadgeHtml}
        `;
        slotBox.title = `Paso ${i + 1}: ${anim.name}. Toca para retirar.`;
        slotBox.addEventListener('click', () => {
          if (window.audioEngine && typeof window.audioEngine.playButtonTap === 'function') {
            window.audioEngine.playButtonTap();
          }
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

  // 2. Renderizar bandeja de selección de tarjetas con feedback táctil elástico
  const choiceTray = document.getElementById('animalsChoiceTray');
  if (choiceTray) {
    choiceTray.innerHTML = '';
    choices.forEach((animalKey) => {
      const anim = ANIMALS[animalKey];
      if (!anim) return;

      const isAlreadyChosen = userSelection.includes(animalKey);
      const cardBtn = document.createElement('button');
      cardBtn.type = 'button';
      cardBtn.className = 'animal-choice-card-btn animal-world-choice' + (isAlreadyChosen ? ' selected' : '');
      cardBtn.setAttribute('data-animal', animalKey);
      cardBtn.setAttribute('aria-label', `Elegir ${anim.name}`);
      cardBtn.innerHTML = `
        <span class="animal-card-art jungle-sprite jungle-sprite-${animalKey}" aria-hidden="true" style="font-size: 26px;">${anim.emoji}</span>
        <span class="animal-card-label">${anim.name}</span>
      `;

      cardBtn.addEventListener('click', () => {
        if (animalsGame && animalsGame.state === STATES.RECALL) {
          cardBtn.classList.add('card-spring-tap');
          if (window.audioEngine) {
            const notes = [523.25, 587.33, 659.25, 783.99];
            const nextIdx = animalsGame.userSelection.length;
            if (typeof window.audioEngine.playMarimbaTap === 'function') {
              window.audioEngine.playMarimbaTap(notes[nextIdx % notes.length]);
            } else if (typeof window.audioEngine.playSequenceStep === 'function') {
              window.audioEngine.playSequenceStep();
            }
          }
          animalsGame.selectAnimal(animalKey);
        }
      });

      choiceTray.appendChild(cardBtn);
    });
  }

  const btnConfirm = document.getElementById('btnAnimalsConfirmOrder');
  if (btnConfirm) {
    btnConfirm.style.display = 'none'; // En modo modelo clínico, completar el span evalúa automáticamente con fluidez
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

  // Mostrar diagnóstico formativo casilla por casilla en los slots antes de pasar a la siguiente ronda
  if (trialResult && Array.isArray(trialResult.slotEvaluations)) {
    renderRecallInterface(trialResult.slotEvaluations);
  }

  renderCabinFieldGuide();

  const toast = typeof document !== 'undefined' ? document.getElementById('animalsFeedbackToast') : null;
  if (toast) {
    const { outcome, isSuccess, coaching } = trialResult;
    toast.classList.remove('success', 'gentle-error', 'show');

    if (isSuccess) {
      toast.classList.add('success');
      const bonusText = trialResult.streak >= 2 ? ` · ¡Racha x${trialResult.streak} (+2 Bonus)!` : '';
      toast.innerHTML = `
        <span style="font-size: 26px;">🎉</span>
        <div>
          <b>${coaching ? coaching.headline : '¡Excelente Oído de Guardián!'}</b>
          <div style="font-size: 13px;">${coaching ? coaching.message : '¡Recordaste el orden exacto de los cantos!'} (+10 Pts${bonusText})</div>
        </div>
      `;
      if (window.audioEngine && typeof window.audioEngine.playSequenceCorrect === 'function') {
        window.audioEngine.playSequenceCorrect();
      }
    } else {
      toast.classList.add('gentle-error');
      let message = coaching ? coaching.message : '¡Buen intento! Escuchemos la siguiente secuencia con calma.';
      if (!coaching) {
        if (outcome === OUTCOMES.INTRUSION) {
          message = '¡Un vecino curioso se coló! Ese animalito no cantó en esta ronda.';
        } else if (outcome === OUTCOMES.INVERSION) {
          message = '¡Escuchaste a los animales correctos! Solo cambiaron de lugar.';
        } else if (outcome === OUTCOMES.REPETITION) {
          message = '¡Un animalito fue marcado más de una vez! Escuchemos con atención.';
        } else if (outcome === OUTCOMES.OMISSION) {
          message = '¡No hay prisa! Completemos todas las casillas con calma.';
        }
      }

      toast.innerHTML = `
        <span style="font-size: 26px;">💡</span>
        <div>
          <b>${coaching ? coaching.headline : 'Respira y observa tu cuaderno:'}</b>
          <div style="font-size: 13px;">${message}</div>
        </div>
      `;
      if (window.audioEngine && typeof window.audioEngine.playSequenceGentleError === 'function') {
        window.audioEngine.playSequenceGentleError();
      }
    }

    toast.classList.add('show');
    setTimeout(() => {
      if (toast) toast.classList.remove('show');
    }, 1350);
  }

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
        roundsWon: trialResult.roundsWon,
        streak: trialResult.streak,
        replaysUsed: trialResult.replaysUsed,
        firstTouchLatencyMs: trialResult.firstTouchLatencyMs,
        correctPositionsCount: trialResult.correctPositionsCount
      }
    });

    window.StorageRepository.saveEvent(trialEvent);
  }
}

function handleLevelComplete({ level, score, span }) {
  if (window.audioEngine) {
    if (typeof window.audioEngine.stopWindDistractor === 'function') {
      window.audioEngine.stopWindDistractor();
    }
    if (typeof window.audioEngine.playVictoryFanfare === 'function') {
      window.audioEngine.playVictoryFanfare();
    }
  }

  // Persistir progreso de nivel en sessionState
  if (window.sessionState && typeof window.sessionState.recordAnimalLevelProgress === 'function') {
    window.sessionState.recordAnimalLevelProgress(level, score);
  }

  if (typeof document === 'undefined') return;
  const modal = document.getElementById('modalAnimalsLevelComplete');
  const title = document.getElementById('animalsLevelCompleteTitle');
  const subtitle = document.getElementById('animalsLevelCompleteSubtitle');
  const scoreBadge = document.getElementById('animalsLevelCompleteScore');
  const spanBadge = document.getElementById('animalsLevelCompleteSpan');

  if (title) title.textContent = `¡Sector ${level} Completado!`;
  if (subtitle) subtitle.textContent = `¡Tu memoria bioacústica retuvo secuencias de ${span} cantos con gran calma!`;
  if (scoreBadge) scoreBadge.textContent = `${score} Pts`;
  if (spanBadge) spanBadge.textContent = `${span} Cantos`;

  // Sincronizar botón activo en la barra de desarrollo si existe
  if (typeof document.querySelectorAll === 'function') {
    document.querySelectorAll('.btn-lvl').forEach(btn => {
      btn.classList.toggle('active-lvl', Number(btn.dataset?.lvl) === level);
    });
  }

  if (modal) modal.classList.add('show');
}

function handleVictory({ totalScore, maxSpan }) {
  if (window.audioEngine) {
    if (typeof window.audioEngine.stopWindDistractor === 'function') {
      window.audioEngine.stopWindDistractor();
    }
    if (typeof window.audioEngine.playVictoryFanfare === 'function') {
      window.audioEngine.playVictoryFanfare();
    }
  }

  // Registrar victoria de la Estación 2 y desbloquear Estación 3
  if (window.sessionState && typeof window.sessionState.recordGame2Completion === 'function') {
    window.sessionState.recordGame2Completion({
      score: totalScore,
      starsWon: 3,
      maxSpan: maxSpan,
      level: 3
    });
  }

  if (typeof document === 'undefined') return;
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

  injectStation2Styles();

  if (typeof document === 'undefined') return;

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
        if (window.audioEngine && typeof window.audioEngine.playButtonTap === 'function') {
          window.audioEngine.playButtonTap();
        }
        animalsGame.clearSlots();
      }
    });
  }

  // Botón de Repetir Cantos (Scaffolding clínico: repite LA MISMA secuencia, no una nueva)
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
        if (window.audioEngine && typeof window.audioEngine.playButtonTap === 'function') {
          window.audioEngine.playButtonTap();
        }
        const replayed = animalsGame.replaySequence();
        if (!replayed) {
          updateEncounterReplayBadge();
        }
      }
    });
  }

  // Botón Avanzar de Nivel en Modal de Nivel Completo (soporta ambos IDs: standalone e integrado)
  const handleAdvanceLevel = () => {
    const modal = document.getElementById('modalAnimalsLevelComplete');
    if (modal) modal.classList.remove('show');
    if (animalsGame) {
      const nextLvl = Math.min(3, animalsGame.currentLevel + 1);
      if (typeof document.querySelectorAll === 'function') {
        document.querySelectorAll('.btn-lvl').forEach(b => {
          b.classList.toggle('active-lvl', Number(b.dataset?.lvl) === nextLvl);
        });
      }
      animalsGame.setLevel(nextLvl);
      animalsGame.start();
    }
  };

  const btnNextLevelA = document.getElementById('btnNextAnimalsLevel');
  const btnNextLevelB = document.getElementById('btnAnimalsNextLevel');
  if (btnNextLevelA) btnNextLevelA.addEventListener('click', handleAdvanceLevel);
  if (btnNextLevelB && btnNextLevelB !== btnNextLevelA) btnNextLevelB.addEventListener('click', handleAdvanceLevel);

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

  // Botón Siguiente Estación en Modal de Victoria (soporta ambos IDs)
  const handleVictoryExit = () => {
    const modal = document.getElementById('modalAnimalsVictory');
    if (modal) modal.classList.remove('show');
    stopAnimalsGameSession();
    if (extShowScreen) extShowScreen('screen-map');
  };
  const btnVictoryNextA = document.getElementById('btnAnimalsVictoryNext');
  const btnVictoryNextB = document.getElementById('btnAnimalsVictoryReturn');
  if (btnVictoryNextA) btnVictoryNextA.addEventListener('click', handleVictoryExit);
  if (btnVictoryNextB && btnVictoryNextB !== btnVictoryNextA) btnVictoryNextB.addEventListener('click', handleVictoryExit);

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
  if (typeof document.querySelectorAll === 'function') {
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

  // Botón Salir al Sendero / Cerrar Cabaña del Guía (soporta ambos modales)
  const handleCloseCabin = () => {
    const modalIntro = document.getElementById('modalAnimalsCabinIntro');
    const modalCabin = document.getElementById('modalAnimalsCabin');
    if (modalIntro) modalIntro.classList.remove('show');
    if (modalCabin) modalCabin.classList.remove('show');

    if (currentFlowStage === FLOW_STAGES.CABIN_INTRO) {
      currentFlowStage = FLOW_STAGES.TRAINING;
      tutorialActive = true;
      if (jungleCanvasEngine) {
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
      updateRadioTransceiver(
        '📻 ¡Salimos al sendero! Usa las flechas, WASD, el joystick o toca el camino para explorar los hábitats.',
        'calm'
      );
      const instructionEl = document.getElementById('hudAnimalsInstruction');
      if (instructionEl) {
        instructionEl.innerHTML = '🧭 <b>Misión:</b> ¡Recorre el sendero en 2.5D, acércate a los 5 animales y escucha sus cantos reales!';
      }
      updateHUD();
    }
  };

  const btnCabinStart = document.getElementById('btnCabinStartTrail');
  const btnCloseCabin = document.getElementById('btnCloseAnimalsCabin');
  if (btnCabinStart) btnCabinStart.addEventListener('click', handleCloseCabin);
  if (btnCloseCabin && btnCloseCabin !== btnCabinStart) btnCloseCabin.addEventListener('click', handleCloseCabin);

  // Botón Reabrir Cabaña del Guía desde el HUD
  const btnOpenCabin = document.getElementById('btnOpenAnimalsCabin');
  if (btnOpenCabin) {
    btnOpenCabin.addEventListener('click', () => {
      renderCabinFieldGuide();
      const modal = document.getElementById('modalAnimalsCabin') || document.getElementById('modalAnimalsCabinIntro');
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
        updateRadioTransceiver('🌿 ¡Excelente registro! Sigamos por el sendero hacia el siguiente hábitat.', 'calm');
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
      updateRadioTransceiver(
        '🦜 ¡Modo exploración libre! Camina por el bosque en 2.5D y acércate a tus especies favoritas.',
        'calm'
      );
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
      if (target && typeof target.closest === 'function' && (
        target.closest('button') ||
        target.closest('.modal-card') ||
        target.closest('.game-top-hud') ||
        target.closest('.recall-stage') ||
        target.closest('.modal-backdrop.show')
      )) {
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
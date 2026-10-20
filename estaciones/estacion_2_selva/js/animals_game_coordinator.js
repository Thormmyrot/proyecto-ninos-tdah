/**
 * Neuroaventura: AnimalsGameCoordinator (Estación 2 - Selva de los Animales)
 * Orquestador UI/DOM, narrativa de Radio Transceptor Bioacústico y puente entre
 * AnimalsGameModel, JungleCanvasEngine, AudioEngine, SessionState,
 * StorageRepository y TelemetryEngine.
 *
 * Refactorización UX/UI y Adaptación Clínica TDAH:
 * 1. Dinámica Unificada: Cabaña del Guía (1 a 1) -> Sendero 2.5D libre ->
 *    Desafíos por activación voluntaria -> Cuaderno de Campo -> Retorno suave al sendero.
 * 2. Cabaña Progresiva (Pasos 1 a 7): Saludo personalizado de Mateo + 5 fichas fotográficas
 *    1 por 1 con regla clínica estricta attachCabinHoldToPlay + Resumen compacto.
 * 3. Navegación Estándar: Botones claros de "Continuar / Avanzar" y "Regresar / Salir" en toda ventana.
 * 4. Descongestión Visual: Cero símbolos de oreja, textos cortos y claros, fichas ilustradas vectoriales.
 * 5. Audio Clínico: Estímulos < 2s en sendero/desafíos y corte inmediato con stopAllAnimalSounds().
 */

import { initAnimalsCalibration } from './animals_calibration_controller.js';
import {
  AnimalsGameModel,
  ANIMALS,
  STATES,
  OUTCOMES,
  SLOT_STATUS
} from './animals_game_model.js';
import {
  JungleCanvasEngine,
  REALISTIC_FAUNA_SVG_DATA_URIS,
  FAUNA_ILLUSTRATION_ASSET_PATHS,
  resolveStation2AssetUrl
} from './jungle_canvas_engine.js';

let animalsGame = null;
let jungleCanvasEngine = null;
let extShowScreen = null;
let controlsInitialized = false;
let stylesInjected = false;

export const FLOW_STAGES = Object.freeze({
  CABIN_INTRO: 'CABIN_INTRO',
  TRAIL_EXPLORATION: 'TRAIL_EXPLORATION',
  CHALLENGE_PROMPT: 'CHALLENGE_PROMPT',
  CHALLENGE_ACTIVE: 'CHALLENGE_ACTIVE',
  TRAINING: 'TRAINING',
  LEVEL1_ENCOUNTERS: 'LEVEL1_ENCOUNTERS',
  CLINICAL_TRIALS: 'CLINICAL_TRIALS',
  VICTORY: 'VICTORY'
});

const CABIN_INTERIOR_SVG_URI = `data:image/svg+xml;utf8,` + encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600" width="800" height="600"><defs><linearGradient id="w" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#452714"/><stop offset="50%" stop-color="#5c381e"/><stop offset="100%" stop-color="#2a1608"/></linearGradient><linearGradient id="j" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#38bdf8"/><stop offset="45%" stop-color="#4ade80"/><stop offset="100%" stop-color="#14532d"/></linearGradient><radialGradient id="g" cx="50%" cy="40%" r="55%"><stop offset="0%" stop-color="#fef08a" stop-opacity="0.75"/><stop offset="60%" stop-color="#f59e0b" stop-opacity="0.25"/><stop offset="100%" stop-color="#451a03" stop-opacity="0"/></radialGradient></defs><rect width="800" height="600" fill="url(#w)"/><rect x="60" y="70" width="240" height="200" rx="8" fill="#1c0e06"/><rect x="70" y="80" width="220" height="180" rx="4" fill="url(#j)"/><rect x="470" y="50" width="260" height="460" rx="8" fill="#1c0e06"/><rect x="482" y="62" width="236" height="436" rx="4" fill="url(#j)"/><path d="M 520 498 Q 570 360 610 240 L 660 240 Q 640 370 670 498 Z" fill="#a16207"/><circle cx="390" cy="140" r="210" fill="url(#g)"/><rect x="0" y="450" width="800" height="150" fill="#3b1f0d"/><polygon points="40,430 370,430 355,465 30,465" fill="#854d27" stroke="#261408" stroke-width="3"/><rect x="80" y="435" width="160" height="22" fill="#fef3c7" stroke="#b45309" stroke-width="2"/></svg>`
);

export const FAUNA_SPECIES = Object.freeze({
  toucan: {
    id: 'toucan',
    name: 'Tucán Pico Iris',
    shortName: 'Tucán',
    emoji: '🦜',
    scientific: 'Ramphastos ambiguus',
    photo: FAUNA_ILLUSTRATION_ASSET_PATHS.toucan,
    photoDataUri: REALISTIC_FAUNA_SVG_DATA_URIS.toucan,
    soundDesc: 'Canto rítmico en notas profundas (¡Croac-trr!)',
    habitat: 'Copa del Gran Ceibo',
    shortFact: 'Su gran pico multicolor es ligero como una esponja y regula su calor en la selva.',
    fact: 'Su gran pico multicolor es ligero como una esponja y regula su calor en la selva.'
  },
  monkey: {
    id: 'monkey',
    name: 'Mono Aullador Rojo',
    shortName: 'Mono Aullador',
    emoji: '🐒',
    scientific: 'Alouatta seniculus',
    photo: FAUNA_ILLUSTRATION_ASSET_PATHS.monkey,
    photoDataUri: REALISTIC_FAUNA_SVG_DATA_URIS.monkey,
    soundDesc: 'Canto gutural potente que viaja por las copas',
    habitat: 'Dosel de Lianas y Ceibos',
    shortFact: 'Su garganta funciona como una caja de resonancia que se escucha a kilómetros.',
    fact: 'Su garganta funciona como una caja de resonancia que se escucha a kilómetros.'
  },
  macaw: {
    id: 'macaw',
    name: 'Guacamayo Rojo',
    shortName: 'Guacamayo',
    emoji: '🦜',
    scientific: 'Ara macao',
    photo: FAUNA_ILLUSTRATION_ASSET_PATHS.macaw,
    photoDataUri: REALISTIC_FAUNA_SVG_DATA_URIS.macaw,
    soundDesc: 'Graznido brillante y vibrante al cruzar el cielo',
    habitat: 'Mirador del Dosel Alto',
    shortFact: 'Vuela en parejas fieles toda la vida y recuerda los cantos de su bandada.',
    fact: 'Vuela en parejas fieles toda la vida y recuerda los cantos de su bandada.'
  },
  frog: {
    id: 'frog',
    name: 'Rana de Ojos Rojos',
    shortName: 'Rana',
    emoji: '🐸',
    scientific: 'Agalychnis callidryas',
    photo: FAUNA_ILLUSTRATION_ASSET_PATHS.frog,
    photoDataUri: REALISTIC_FAUNA_SVG_DATA_URIS.frog,
    soundDesc: 'Croar rítmico y cristalino (¡Croac-plop!) junto al agua',
    habitat: 'Orilla del Humedal Tropical',
    shortFact: 'Duerme bajo hojas frescas de día y despierta con la brisa para guiar el coro.',
    fact: 'Duerme bajo hojas frescas de día y despierta con la brisa para guiar el coro.'
  },
  jaguar: {
    id: 'jaguar',
    name: 'Jaguar Amazónico',
    shortName: 'Jaguar',
    emoji: '🐆',
    scientific: 'Panthera onca',
    photo: FAUNA_ILLUSTRATION_ASSET_PATHS.jaguar,
    photoDataUri: REALISTIC_FAUNA_SVG_DATA_URIS.jaguar,
    soundDesc: 'Ronroneo grave y llamada profunda en la espesura',
    habitat: 'Altar de Roca Ancestral',
    shortFact: 'Es el gran guardián silencioso del bosque tropical y un excelente nadador.',
    fact: 'Es el gran guardián silencioso del bosque tropical y un excelente nadador.'
  }
});

const SPECIES_ORDER = Object.freeze(['toucan', 'monkey', 'macaw', 'frog', 'jaguar']);

const ENCOUNTER_POSITIONS = [
  { x: 960, y: 420 },
  { x: 1860, y: 410 },
  { x: 2760, y: 430 }
];

const MAX_STIMULUS_DURATION_MS = 1650; // Estrictamente < 2 segundos por estímulo

let currentFlowStage = FLOW_STAGES.TRAIL_EXPLORATION;
let cabinIntroCompleted = false;
let currentCabinStep = 1; // 1: Saludo, 2..6: Animales 1 a 1, 7: Resumen compacto
let cabinHoldLoopTimer = null;
let cabinHoldActiveBtn = null;
let activeStimulusStopTimer = null;

let tutorialActive = false;
const tutorialDiscoveredAnimals = new Set();
let currentInspectedAnimal = null;
let pendingChallengeTarget = null;
let activeChallengeEncounter = null;
let lastDiagnosticEvaluations = null;
let isChallengeActive = false;
let resizeListenerBound = false;
const coordinatorTimers = new Set();

function scheduleCoordinatorTimer(callback, delayMs) {
  const timerId = setTimeout(() => {
    coordinatorTimers.delete(timerId);
    callback();
  }, delayMs);
  coordinatorTimers.add(timerId);
  return timerId;
}

export function clearCoordinatorTimers() {
  for (const timerId of coordinatorTimers) {
    clearTimeout(timerId);
  }
  coordinatorTimers.clear();
}

export function getPendingChallengeTarget() {
  return pendingChallengeTarget
    ? {
        ...pendingChallengeTarget,
        animals: Array.isArray(pendingChallengeTarget.animals) ? [...pendingChallengeTarget.animals] : []
      }
    : null;
}

function isAutomatedTest() {
  return typeof process !== 'undefined' && Boolean(process.env?.NODE_TEST_CONTEXT || process.env?.NODE_ENV === 'test');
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
 * Obtiene la ruta de la ilustración vectorial de una especie (compatible con assets_referencia/ y assets/).
 */
function getRealisticSpeciesPhoto(animalKey) {
  const canonical = animalKey === 'howler' ? 'monkey' : (animalKey === 'booby' || animalKey === 'dart_frog' ? 'frog' : animalKey);
  const sp = FAUNA_SPECIES[canonical] || FAUNA_SPECIES.toucan;
  return resolveStation2AssetUrl(sp.photo || sp.photoDataUri || 'real_toucan_photo.svg');
}

function getCabinInteriorIllustrationUrl() {
  return resolveStation2AssetUrl(FAUNA_ILLUSTRATION_ASSET_PATHS.cabinInterior || 'cabin_interior_explorer.svg');
}

function bindStation2ImageFallbacks(containerEl) {
  if (!containerEl || typeof containerEl.querySelectorAll !== 'function') return;
  const imgs = containerEl.querySelectorAll('img');
  imgs.forEach((img) => {
    if (!img || img._station2FallbackBound) return;
    img._station2FallbackBound = true;
    img.addEventListener('error', () => {
      const currentSrc = img.getAttribute('src') || '';
      if (!img._triedAltFolder) {
        img._triedAltFolder = true;
        if (currentSrc.includes('assets_referencia/')) {
          img.setAttribute('src', currentSrc.replace('assets_referencia/', 'assets/'));
          return;
        }
        if (currentSrc.includes('assets/')) {
          img.setAttribute('src', currentSrc.replace('assets/', 'assets_referencia/'));
          return;
        }
      }
      if (!img._triedDataUriFallback && currentSrc.includes('cabin_interior_explorer')) {
        img._triedDataUriFallback = true;
        img.setAttribute('src', CABIN_INTERIOR_SVG_URI);
      }
    });
  });
}

/**
 * Detiene de inmediato cualquier sonido de animal activo, temporizadores de estímulo
 * y bucles de escucha en la cabaña o el sendero.
 */
export function stopAllAnimalSounds() {
  if (cabinHoldLoopTimer) {
    clearTimeout(cabinHoldLoopTimer);
    cabinHoldLoopTimer = null;
  }
  if (activeStimulusStopTimer) {
    clearTimeout(activeStimulusStopTimer);
    activeStimulusStopTimer = null;
  }
  if (cabinHoldActiveBtn && cabinHoldActiveBtn.classList) {
    cabinHoldActiveBtn.classList.remove('playing', 'listening-pulse');
    const labelSpan = cabinHoldActiveBtn.querySelector
      ? cabinHoldActiveBtn.querySelector('.hold-btn-label')
      : null;
    if (labelSpan) {
      labelSpan.textContent = 'Mantén presionado para escuchar';
    }
    cabinHoldActiveBtn = null;
  }

  const ae = (typeof window !== 'undefined' && window.audioEngine) ||
             (typeof globalThis !== 'undefined' && globalThis.audioEngine);
  if (ae) {
    if (ae.activeFaunaSources && typeof ae.activeFaunaSources.forEach === 'function') {
      ae.activeFaunaSources.forEach((src) => {
        try { src.stop(0); } catch (_) {}
        try { src.disconnect(); } catch (_) {}
      });
      if (typeof ae.activeFaunaSources.clear === 'function') {
        ae.activeFaunaSources.clear();
      }
    }
    if (typeof ae.stopWindDistractor === 'function') {
      ae.stopWindDistractor();
    }
  }
}

/**
 * Reproduce un estímulo auditivo en el sendero o desafío con duración estricta < 2 segundos.
 */
export function playBoundedAnimalSound(animalId, spatialOpts = null, maxDurationMs = MAX_STIMULUS_DURATION_MS) {
  stopAllAnimalSounds();
  const cappedMs = Math.min(1850, Math.max(300, maxDurationMs));
  const ae = (typeof window !== 'undefined' && window.audioEngine) ||
             (typeof globalThis !== 'undefined' && globalThis.audioEngine);

  if (!ae || typeof ae.playAnimalSound !== 'function') {
    return new Promise((resolve) => {
      activeStimulusStopTimer = setTimeout(() => {
        activeStimulusStopTimer = null;
        resolve();
      }, Math.min(750, cappedMs));
    });
  }

  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      if (activeStimulusStopTimer) {
        clearTimeout(activeStimulusStopTimer);
        activeStimulusStopTimer = null;
      }
      resolve();
    };

    activeStimulusStopTimer = setTimeout(() => {
      stopAllAnimalSounds();
      finish();
    }, cappedMs);

    try {
      const res = ae.playAnimalSound(animalId, spatialOpts || undefined);
      if (res && typeof res.then === 'function') {
        res.then(finish).catch(finish);
      } else {
        setTimeout(finish, Math.min(650, cappedMs));
      }
    } catch (_) {
      finish();
    }
  });
}

/**
 * Regla Clínica Estricta de la Cabaña ("Mantener presionado" - attachCabinHoldToPlay):
 * El sonido del animal suena EXCLUSIVAMENTE mientras el niño mantiene presionado el botón;
 * al soltar o mover el dedo fuera, se silencia de inmediato con stopAllAnimalSounds().
 */
export function attachCabinHoldToPlay(btn, animalId) {
  if (!btn || !animalId) return;

  let isHolding = false;
  let currentPlayback = null;

  const startHoldSound = (e) => {
    if (e && typeof e.preventDefault === 'function' && e.type !== 'touchstart') {
      e.preventDefault();
    }
    if (e && typeof e.stopPropagation === 'function') {
      e.stopPropagation();
    }
    if (isHolding) return;
    isHolding = true;

    stopAllAnimalSounds();
    cabinHoldActiveBtn = btn;
    if (btn.classList) {
      btn.classList.add('is-holding', 'playing', 'listening-pulse');
    }
    const labelSpan = btn.querySelector ? btn.querySelector('.hold-btn-label') : null;
    if (labelSpan) {
      labelSpan.textContent = 'Escuchando canto... (Suelta para detener)';
    }

    const ae = (typeof window !== 'undefined' && window.audioEngine) ||
               (typeof globalThis !== 'undefined' && globalThis.audioEngine);
    if (ae && typeof ae.playAnimalSound === 'function') {
      try {
        currentPlayback = ae.playAnimalSound(animalId, { isCabin: true, loop: true });
      } catch (_) {}
    }
  };

  const stopHoldSound = (e) => {
    if (e && typeof e.stopPropagation === 'function') {
      e.stopPropagation();
    }
    if (!isHolding && cabinHoldActiveBtn !== btn) return;
    isHolding = false;
    if (currentPlayback && typeof currentPlayback.stop === 'function') {
      try { currentPlayback.stop(); } catch (_) {}
      currentPlayback = null;
    }
    stopAllAnimalSounds();
    if (btn.classList) {
      btn.classList.remove('is-holding', 'playing', 'listening-pulse');
    }
    const labelSpan = btn.querySelector ? btn.querySelector('.hold-btn-label') : null;
    if (labelSpan) {
      labelSpan.textContent = 'Mantén presionado para escuchar';
    }
  };

  btn.addEventListener('pointerdown', startHoldSound);
  btn.addEventListener('pointerup', stopHoldSound);
  btn.addEventListener('pointerleave', stopHoldSound);
  btn.addEventListener('pointercancel', stopHoldSound);
  btn.addEventListener('mousedown', startHoldSound);
  btn.addEventListener('mouseup', stopHoldSound);
  btn.addEventListener('mouseleave', stopHoldSound);
  btn.addEventListener('touchstart', startHoldSound, { passive: true });
  btn.addEventListener('touchend', stopHoldSound, { passive: true });
  btn.addEventListener('touchcancel', stopHoldSound, { passive: true });
  btn.addEventListener('contextmenu', (e) => {
    if (e && typeof e.preventDefault === 'function') e.preventDefault();
    stopHoldSound(e);
  });
  btn.addEventListener('blur', stopHoldSound);
}

/**
 * Inyecta estilos de micro-interacciones elásticas, Cabaña paso a paso (1 a 1),
 * tarjetas fotográficas realistas y contenedor landscape responsivo min(336px, calc(100vh - 12px)).
 */
function injectStation2Styles() {
  if (stylesInjected || typeof document === 'undefined' || !document.head || typeof document.createElement !== 'function') return;
  stylesInjected = true;

  const styleEl = document.createElement('style');
  styleEl.id = 'station2-neuroaventura-juice-styles';
  styleEl.textContent = `
    @keyframes slotSpringPop {
      0% { transform: scale(0.76) translateY(4px); opacity: 0.7; }
      60% { transform: scale(1.06) translateY(-2px); opacity: 1; }
      100% { transform: scale(1) translateY(0); }
    }
    @keyframes cardSpringTap {
      0% { transform: scale(1); }
      40% { transform: scale(0.92); }
      80% { transform: scale(1.04); }
      100% { transform: scale(1); }
    }
    @keyframes gentleAmberPulse {
      0%, 100% { box-shadow: 0 0 0 0 rgba(250, 204, 21, 0.48), inset 0 0 8px rgba(251, 191, 36, 0.22); }
      50% { box-shadow: 0 0 0 6px rgba(250, 204, 21, 0), inset 0 0 12px rgba(251, 191, 36, 0.36); }
    }
    @keyframes stellarSparkleFloat {
      0% { transform: translate(0, 0) scale(0.4) rotate(0deg); opacity: 1; }
      60% { opacity: 0.95; }
      100% { transform: translate(var(--tx, 0px), var(--ty, -30px)) scale(1.1) rotate(24deg); opacity: 0; }
    }
    @keyframes gentleBreezeWave {
      0% { transform: translateX(-25%) skewX(-8deg); opacity: 0; }
      35% { opacity: 0.7; }
      100% { transform: translateX(115%) skewX(-8deg); opacity: 0; }
    }
    @keyframes breezeLeafDrift {
      0% { transform: translate(-20px, 4px) rotate(-12deg) scale(0.8); opacity: 0; }
      25% { opacity: 0.9; }
      100% { transform: translate(200px, -14px) rotate(30deg) scale(1.02); opacity: 0; }
    }

    /* Regla estricta de altura máxima landscape min(336px, calc(100vh - 12px)) */
    #screen-game-animals .modal-card,
    #modalAnimalsCabin .modal-card,
    #modalAnimalsCabinIntro .modal-card,
    #modalAnimalsChallengePrompt .modal-card,
    #modalAnimalsRealFauna .modal-card,
    #modalAnimalsLevelComplete .modal-card,
    #modalAnimalsVictory .modal-card,
    #modalAnimalsPause .modal-card,
    #animalsRecallStage {
      max-height: min(336px, calc(100vh - 12px)) !important;
      max-height: min(336px, calc(100dvh - 12px)) !important;
      box-sizing: border-box !important;
    }

    /* Diseño de la Cabaña Guiada Paso a Paso (1 a 1) */
    .cabin-wizard-modal-card {
      width: min(760px, 94vw) !important;
      max-width: 760px !important;
      max-height: min(336px, calc(100vh - 12px)) !important;
      background: linear-gradient(160deg, #271306 0%, #1c0d04 55%, #06392c 100%) !important;
      border: 3px solid #d97706 !important;
      border-radius: 20px !important;
      padding: 0 !important;
      overflow: hidden !important;
      display: grid !important;
      grid-template-columns: 235px 1fr !important;
      color: #f8fafc !important;
      box-shadow: 0 16px 40px rgba(0, 0, 0, 0.72), 0 0 0 1.5px rgba(253, 224, 71, 0.45) !important;
      text-align: left !important;
    }

    .cabin-wizard-media {
      position: relative;
      width: 100%;
      height: 100%;
      min-height: 220px;
      max-height: min(336px, calc(100vh - 12px));
      background: #042f24;
      overflow: hidden;
      display: flex;
      align-items: center;
      justify-content: center;
      border-right: 2px solid rgba(217, 119, 6, 0.45);
    }

    .cabin-wizard-media img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }

    .cabin-step-pill {
      position: absolute;
      top: 8px;
      left: 8px;
      background: rgba(15, 23, 42, 0.88);
      border: 1.5px solid #fbbf24;
      color: #fef08a;
      font-size: 10.5px;
      font-weight: 800;
      padding: 3px 10px;
      border-radius: 999px;
      z-index: 3;
    }

    .cabin-wizard-body {
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      padding: 12px 16px;
      height: 100%;
      max-height: min(336px, calc(100vh - 12px));
      box-sizing: border-box;
      overflow: hidden;
      gap: 6px;
    }

    .cabin-wizard-top-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      flex-shrink: 0;
    }

    .cabin-ranger-badge {
      display: inline-flex;
      align-items: center;
      gap: 8px;
    }

    .cabin-ranger-avatar {
      width: 34px;
      height: 34px;
      border-radius: 50%;
      background: #f59e0b;
      border: 2px solid #fef3c7;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 18px;
      flex-shrink: 0;
    }

    .cabin-ranger-title {
      font-size: 14.5px;
      font-weight: 800;
      color: #fef08a;
      margin: 0;
      line-height: 1.15;
    }

    .cabin-ranger-sub {
      font-size: 10.5px;
      color: #6ee7b7;
      font-weight: 700;
      display: block;
    }

    .cabin-animal-single-card {
      background: rgba(4, 47, 36, 0.84);
      border: 1.5px solid rgba(52, 211, 153, 0.55);
      border-radius: 14px;
      padding: 10px 12px;
      display: flex;
      flex-direction: column;
      gap: 6px;
      flex: 1;
      justify-content: center;
      min-height: 0;
    }

    .cabin-animal-title-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }

    .cabin-animal-name {
      font-size: 17px;
      font-weight: 800;
      color: #fef08a;
      margin: 0;
    }

    .cabin-animal-sci {
      font-size: 11px;
      color: #a7f3d0;
      font-style: italic;
    }

    .cabin-animal-fact {
      font-size: 12.5px;
      color: #ecfdf5;
      line-height: 1.32;
      margin: 0;
    }

    .btn-cabin-hold-listen {
      min-height: 42px;
      padding: 7px 14px;
      border-radius: 12px;
      background: linear-gradient(135deg, #059669 0%, #047857 100%);
      border: 2px solid #6ee7b7;
      color: #ffffff;
      font-size: 13px;
      font-weight: 800;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      box-shadow: 0 3px 0 #022c22;
      user-select: none;
      -webkit-user-select: none;
      touch-action: none;
      transition: transform 0.12s ease, background 0.15s ease, border-color 0.15s ease;
    }

    .btn-cabin-hold-listen.playing,
    .btn-cabin-hold-listen.listening-pulse {
      background: linear-gradient(135deg, #f59e0b 0%, #d97706 100%) !important;
      border-color: #fef08a !important;
      color: #1c0d04 !important;
      transform: scale(0.98);
      animation: gentleAmberPulse 1s infinite;
    }

    /* Paso 7: Resumen compacto de las 5 especies */
    .cabin-summary-compact-grid {
      display: grid;
      grid-template-columns: repeat(5, minmax(0, 1fr));
      gap: 6px;
      align-items: stretch;
      margin: 2px 0;
      flex: 1;
      min-height: 0;
    }

    .cabin-summary-mini-card {
      background: rgba(4, 47, 36, 0.88);
      border: 1.5px solid rgba(52, 211, 153, 0.5);
      border-radius: 11px;
      padding: 5px 4px;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: space-between;
      text-align: center;
      gap: 3px;
    }

    .cabin-summary-mini-photo {
      width: 42px;
      height: 42px;
      border-radius: 50%;
      object-fit: cover;
      border: 2px solid #fbbf24;
      background: #064e3b;
      flex-shrink: 0;
    }

    .cabin-summary-mini-name {
      font-size: 10.5px;
      font-weight: 800;
      color: #fef08a;
      line-height: 1.1;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      max-width: 100%;
    }

    .btn-cabin-mini-hold {
      width: 100%;
      min-height: 30px;
      padding: 3px 4px;
      border-radius: 8px;
      background: #059669;
      border: 1.5px solid #6ee7b7;
      color: #ffffff;
      font-size: 10px;
      font-weight: 800;
      cursor: pointer;
      user-select: none;
      touch-action: none;
    }

    .btn-cabin-mini-hold.playing {
      background: #f59e0b !important;
      color: #1c0d04 !important;
      border-color: #fef08a !important;
    }

    /* Barra de navegación estándar inferior en modales */
    .station2-modal-nav-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding-top: 6px;
      border-top: 1px solid rgba(255, 255, 255, 0.14);
      flex-shrink: 0;
      width: 100%;
    }

    .btn-nav-secondary {
      min-height: 38px;
      padding: 6px 14px;
      border-radius: 11px;
      background: rgba(30, 41, 59, 0.9);
      border: 1.5px solid #94a3b8;
      color: #f1f5f9;
      font-size: 12.5px;
      font-weight: 800;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }

    .btn-nav-primary {
      min-height: 40px;
      padding: 7px 18px;
      border-radius: 12px;
      background: linear-gradient(135deg, #10b981 0%, #059669 100%);
      border: 2px solid #fde047;
      color: #ffffff;
      font-size: 13.5px;
      font-weight: 800;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      box-shadow: 0 3px 0 #064e3b;
    }

    /* Modal de Aviso Voluntario de Desafío en el Sendero */
    .challenge-prompt-modal-card {
      width: min(540px, 92vw) !important;
      max-height: min(336px, calc(100vh - 12px)) !important;
      background: linear-gradient(165deg, #064e3b 0%, #042f24 100%) !important;
      border: 3px solid #fbbf24 !important;
      border-radius: 20px !important;
      padding: 14px 20px !important;
      color: #f8fafc !important;
      box-shadow: 0 16px 38px rgba(0, 0, 0, 0.72) !important;
      display: flex !important;
      flex-direction: column !important;
      justify-content: space-between !important;
      align-items: center !important;
      text-align: center !important;
      gap: 8px !important;
    }

    .challenge-prompt-photos {
      display: flex;
      gap: 10px;
      justify-content: center;
      align-items: center;
      margin: 2px 0;
    }

    .challenge-prompt-photo-item {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 2px;
    }

    .challenge-prompt-photo-item img {
      width: 52px;
      height: 52px;
      border-radius: 50%;
      object-fit: cover;
      border: 2.5px solid #34d399;
      box-shadow: 0 4px 10px rgba(0, 0, 0, 0.35);
      background: #022c22;
    }

    .challenge-prompt-photo-item span {
      font-size: 10.5px;
      font-weight: 800;
      color: #fef08a;
    }

    /* HUD y Radio de Estación 2: alto contraste y adaptación a landscape compacto */
    #screen-game-animals .game-top-hud .hud-level-pill {
      background: linear-gradient(135deg, #047857 0%, #065f46 100%) !important;
      color: #fef08a !important;
      border: 2px solid #34d399 !important;
      box-shadow: 0 3px 0 #022c22 !important;
    }

    #screen-game-animals .hud-cluster-center {
      width: auto !important;
      max-width: min(680px, 86vw) !important;
    }

    #screen-game-animals .hud-instruction {
      display: block !important;
      width: auto !important;
      max-width: min(680px, 86vw) !important;
      height: auto !important;
      min-height: 28px !important;
      padding: 4px 14px !important;
      font-size: clamp(11px, 1.25vw, 13px) !important;
      line-height: 1.25 !important;
      white-space: nowrap !important;
      overflow: hidden !important;
      text-overflow: ellipsis !important;
      text-align: center !important;
      background: rgba(255, 253, 247, 0.96) !important;
      color: #064e3b !important;
      border: 2px solid #10b981 !important;
      box-shadow: 0 3px 10px rgba(0, 0, 0, 0.25) !important;
    }

    /* Indicador visual suave de Escucha Secuencial -> Retención -> Recuerdo */
    .listening-sequence-banner {
      position: absolute;
      top: 56px;
      left: 50%;
      transform: translateX(-50%);
      z-index: 16;
      background: rgba(4, 47, 36, 0.92);
      border: 2px solid #34d399;
      border-radius: 16px;
      padding: 6px 14px;
      display: none;
      align-items: center;
      gap: 10px;
      color: #ecfdf5;
      box-shadow: 0 8px 22px rgba(0, 0, 0, 0.48);
      backdrop-filter: blur(6px);
      pointer-events: none;
      max-width: min(560px, 92vw);
    }

    .listening-sequence-banner.active {
      display: inline-flex;
    }

    .listening-sequence-banner.retaining {
      border-color: #fbbf24;
      background: rgba(6, 78, 59, 0.95);
    }

    .listening-step-pills {
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }

    .listening-step-dot {
      padding: 2px 8px;
      border-radius: 999px;
      font-size: 11px;
      font-weight: 800;
      background: rgba(15, 23, 42, 0.65);
      border: 1.5px solid rgba(110, 231, 183, 0.45);
      color: #a7f3d0;
      transition: all 0.2s ease;
    }

    .listening-step-dot.singing {
      background: #fbbf24;
      border-color: #fef08a;
      color: #451a03;
      transform: scale(1.08);
    }

    .listening-step-dot.done {
      background: #10b981;
      border-color: #a7f3d0;
      color: #022c22;
    }

    .listening-banner-label {
      font-size: 12px;
      font-weight: 700;
      color: #fef08a;
      white-space: nowrap;
    }

    /* Perfeccionamiento visual del Cuaderno de Campo (#animalsRecallStage) */
    #animalsRecallStage {
      width: min(95vw, 750px) !important;
      max-height: min(336px, calc(100vh - 12px)) !important;
      max-height: min(336px, calc(100dvh - 12px)) !important;
      padding: clamp(6px, 1.4vh, 10px) clamp(12px, 2.2vw, 18px) !important;
      gap: clamp(4px, 1vh, 7px) !important;
      justify-content: space-between !important;
      overflow: hidden !important;
    }

    #animalsRecallStage.is-correcting {
      border-color: #f59e0b !important;
      box-shadow: 0 16px 40px rgba(0, 0, 0, 0.72), 0 0 0 2px #fbbf24 !important;
    }

    #animalsRecallStage .jungle-discovery-banner {
      font-size: 10px !important;
      padding: 1px 10px !important;
      opacity: 0.92 !important;
    }

    #animalsRecallStage .recall-header-bar {
      max-width: 710px !important;
      background: rgba(2, 44, 34, 0.65) !important;
      border: 1px solid rgba(52, 211, 153, 0.35) !important;
      border-radius: 11px !important;
      padding: 4px 10px !important;
    }

    #animalsRecallStage .recall-prompt {
      font-size: clamp(12.5px, 2.1vh, 15px) !important;
      font-weight: 800 !important;
      color: #fef08a !important;
      text-align: left !important;
    }

    /* Casillas numeradas con jerarquía clara */
    #animalsRecallStage .animals-slots-container {
      gap: clamp(8px, 1.8vw, 14px) !important;
      max-width: 710px !important;
      flex-wrap: nowrap !important;
    }

    #animalsRecallStage .animals-slot-box {
      width: clamp(74px, 13.5vw, 108px) !important;
      height: clamp(64px, 17.5vh, 78px) !important;
      min-width: 68px !important;
      min-height: 58px !important;
      border-radius: 14px !important;
      background: rgba(4, 47, 36, 0.78) !important;
      border: 2px dashed rgba(110, 231, 183, 0.65) !important;
      padding: 3px 6px !important;
      display: flex !important;
      flex-direction: column !important;
      align-items: center !important;
      justify-content: center !important;
      position: relative !important;
    }

    #animalsRecallStage .animals-slot-box.next-target-slot {
      border: 2.5px dashed #fbbf24 !important;
      background: rgba(6, 95, 70, 0.82) !important;
      box-shadow: 0 0 0 3px rgba(251, 191, 36, 0.2) !important;
    }

    #animalsRecallStage .animals-slot-box.filled {
      background: linear-gradient(180deg, #ffffff 0%, #f0fdf4 100%) !important;
      border: 2.5px solid #10b981 !important;
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3) !important;
      animation: slotSpringPop 0.22s cubic-bezier(0.34, 1.56, 0.64, 1) !important;
    }

    #animalsRecallStage .animals-slot-box.slot-status-correct {
      background: linear-gradient(180deg, #ecfdf5 0%, #d1fae5 100%) !important;
      border-color: #059669 !important;
      box-shadow: 0 0 0 3px rgba(16, 185, 129, 0.35) !important;
    }

    #animalsRecallStage .animals-slot-box.slot-status-misplaced,
    #animalsRecallStage .animals-slot-box.slot-status-intrusion {
      background: linear-gradient(180deg, #fffbeb 0%, #fef3c7 100%) !important;
      border-color: #d97706 !important;
      box-shadow: 0 0 0 3px rgba(245, 158, 11, 0.32) !important;
    }

    .slot-badge-top {
      position: absolute;
      top: 3px;
      left: 5px;
      font-size: 9.5px;
      font-weight: 800;
      color: #065f46;
      background: #a7f3d0;
      padding: 0 5px;
      border-radius: 999px;
      line-height: 1.3;
    }

    .slot-remove-hint {
      position: absolute;
      top: 3px;
      right: 5px;
      font-size: 9.5px;
      font-weight: 800;
      color: #64748b;
      line-height: 1.2;
    }

    .slot-diagnostic-pill {
      font-size: 9px;
      font-weight: 800;
      padding: 1px 6px;
      border-radius: 999px;
      line-height: 1.2;
      margin-top: 1px;
      white-space: nowrap;
    }

    /* Tarjetas de elección grandes, táctiles y con estado inequívoco */
    #animalsRecallStage .animals-choice-tray {
      gap: clamp(8px, 1.6vw, 12px) !important;
      max-width: 710px !important;
      flex-wrap: nowrap !important;
    }

    #animalsRecallStage .animal-choice-card-btn {
      width: clamp(92px, 15.5vw, 124px) !important;
      height: clamp(68px, 18.5vh, 84px) !important;
      min-width: 80px !important;
      min-height: 60px !important;
      border-radius: 14px !important;
      background: linear-gradient(165deg, rgba(6, 95, 70, 0.92) 0%, rgba(4, 47, 36, 0.96) 100%) !important;
      border: 2px solid #6ee7b7 !important;
      padding: 4px 6px !important;
      position: relative !important;
      display: flex !important;
      flex-direction: column !important;
      align-items: center !important;
      justify-content: center !important;
      pointer-events: auto !important;
      opacity: 1 !important;
      filter: none !important;
    }

    #animalsRecallStage .animal-choice-card-btn.selected {
      background: linear-gradient(165deg, rgba(20, 83, 45, 0.95) 0%, rgba(6, 78, 59, 0.98) 100%) !important;
      border: 2.5px solid #fbbf24 !important;
      box-shadow: 0 0 0 2px rgba(251, 191, 36, 0.35), inset 0 0 10px rgba(251, 191, 36, 0.15) !important;
      transform: translateY(-2px) !important;
      pointer-events: auto !important;
      opacity: 1 !important;
      filter: none !important;
    }

    #animalsRecallStage .animal-choice-card-btn .card-order-badge,
    .card-order-badge {
      position: absolute !important;
      top: 4px !important;
      right: 5px !important;
      background: rgba(15, 23, 42, 0.82) !important;
      color: #a7f3d0 !important;
      border: 1px solid rgba(110, 231, 183, 0.55) !important;
      border-radius: 999px !important;
      padding: 1px 6px !important;
      font-size: 9.5px !important;
      font-weight: 800 !important;
      line-height: 1.2 !important;
      display: inline-block !important;
      margin: 0 !important;
      width: auto !important;
      height: auto !important;
      pointer-events: none !important;
    }

    #animalsRecallStage .animal-choice-card-btn.selected .card-order-badge {
      background: #fbbf24;
      color: #451a03;
      border-color: #fef08a;
    }

    .animal-real-photo-thumb {
      width: clamp(34px, 6.4vh, 44px) !important;
      height: clamp(34px, 6.4vh, 44px) !important;
      border-radius: 50% !important;
      object-fit: cover !important;
      border: 2px solid #fbbf24 !important;
      background: #064e3b !important;
      box-shadow: 0 2px 6px rgba(0, 0, 0, 0.4) !important;
      display: block !important;
      margin: 0 auto 2px auto !important;
      pointer-events: none !important;
    }

    .slot-real-photo-thumb {
      width: clamp(28px, 5.2vh, 36px) !important;
      height: clamp(28px, 5.2vh, 36px) !important;
      border-radius: 50% !important;
      object-fit: cover !important;
      border: 2px solid #059669 !important;
      background: #064e3b !important;
      display: block !important;
      margin: 8px auto 1px auto !important;
      pointer-events: none !important;
    }

    #animalsRecallStage .recall-confirm-bar {
      display: flex !important;
      justify-content: space-between !important;
      align-items: center !important;
      max-width: 710px !important;
      gap: 10px !important;
      padding-top: 2px !important;
    }

    /* Adaptación específica para teléfonos ultrapanorámicos en horizontal (ej. 800x360) */
    @media (max-height: 420px) {
      #screen-game-animals .game-top-hud {
        top: 4px !important;
      }
      #screen-game-animals .game-top-hud .hud-pill {
        height: 30px !important;
        min-height: 30px !important;
        font-size: 10.5px !important;
        padding: 0 8px !important;
      }
      #screen-game-animals .jungle-radio-transceiver {
        bottom: 4px !important;
        padding: 3px 12px 3px 8px !important;
        max-height: 46px !important;
      }
      #screen-game-animals .jungle-radio-transceiver .radio-message {
        font-size: 11px !important;
        line-height: 1.15 !important;
      }
      #animalsRecallStage {
        max-height: min(312px, calc(100vh - 34px)) !important;
        max-height: min(312px, calc(100dvh - 34px)) !important;
        padding: 4px 10px !important;
        gap: 3px !important;
      }
      #animalsRecallStage .jungle-discovery-banner {
        display: none !important;
      }
      #animalsRecallStage .recall-header-bar {
        padding: 2px 8px !important;
      }
      #animalsRecallStage .recall-tool-btn {
        height: 26px !important;
        min-height: 26px !important;
        font-size: 10.5px !important;
        padding: 1px 8px !important;
      }
      #animalsRecallStage .animals-slot-box {
        height: 54px !important;
        min-height: 52px !important;
      }
      .slot-real-photo-thumb {
        width: 24px !important;
        height: 24px !important;
        margin: 6px auto 0 auto !important;
      }
      #animalsRecallStage .animal-choice-card-btn {
        height: 58px !important;
        min-height: 56px !important;
      }
      .animal-real-photo-thumb {
        width: 28px !important;
        height: 28px !important;
      }
      #animalsRecallStage #btnAnimalsConfirmOrder,
      #animalsRecallStage #btnAnimalsReturnTrail {
        height: 30px !important;
        min-height: 30px !important;
        font-size: 11.5px !important;
        padding: 2px 12px !important;
      }
      .cabin-wizard-modal-card,
      .challenge-prompt-modal-card {
        max-height: min(312px, calc(100vh - 34px)) !important;
        max-height: min(312px, calc(100dvh - 34px)) !important;
      }
    }

    @media (max-width: 660px) {
      .cabin-wizard-modal-card {
        grid-template-columns: 165px 1fr !important;
      }
    }
  `;
  document.head.appendChild(styleEl);
}

/**
 * Emite destellos estelares amables (Game Juice formativo)
 */
function spawnStellarSparkles(targetEl, count = 6) {
  if (typeof document === 'undefined' || !targetEl || typeof document.createElement !== 'function' || typeof targetEl.appendChild !== 'function') return;
  const symbols = ['✨', '⭐', '🌟', '🌿'];
  for (let i = 0; i < count; i++) {
    const sp = document.createElement('span');
    sp.className = 'stellar-sparkle-particle';
    sp.textContent = symbols[i % symbols.length];
    const angle = (i / count) * Math.PI * 2;
    const dist = 22 + (i % 3) * 12;
    const tx = Math.round(Math.cos(angle) * dist);
    const ty = Math.round(Math.sin(angle) * dist - 14);
    if (sp.style && typeof sp.style.setProperty === 'function') {
      sp.style.setProperty('--tx', `${tx}px`);
      sp.style.setProperty('--ty', `${ty}px`);
      sp.style.left = `${45 + (i % 3) * 6}%`;
      sp.style.top = `${40 + (i % 2) * 12}%`;
    }
    targetEl.appendChild(sp);
    setTimeout(() => {
      if (sp && typeof sp.remove === 'function') sp.remove();
    }, 820);
  }
}

/**
 * Efecto de brisa suave tropical (no punitivo)
 */
function triggerGentleBreezeEffect(stageEl) {
  if (typeof document === 'undefined' || !stageEl || typeof document.createElement !== 'function' || typeof stageEl.appendChild !== 'function') return;
  const overlay = document.createElement('div');
  overlay.className = 'gentle-breeze-overlay';

  const ribbon = document.createElement('div');
  ribbon.className = 'gentle-breeze-ribbon';
  overlay.appendChild(ribbon);

  const leaves = ['🍃', '🌿', '✨'];
  for (let i = 0; i < 3; i++) {
    const leaf = document.createElement('span');
    leaf.className = 'gentle-breeze-leaf';
    leaf.textContent = leaves[i % leaves.length];
    if (leaf.style) {
      leaf.style.left = `${12 + i * 22}%`;
      leaf.style.top = `${28 + (i % 2) * 28}%`;
      leaf.style.animationDelay = `${i * 0.12}s`;
    }
    overlay.appendChild(leaf);
  }

  stageEl.appendChild(overlay);
  setTimeout(() => {
    if (overlay && typeof overlay.remove === 'function') overlay.remove();
  }, 1250);
}

function generateEncounterData(id, pos, minAnimals = 3) {
  const count = Math.max(3, Math.min(SPECIES_ORDER.length, Number(minAnimals) || 3));
  const shuffledKeys = [...SPECIES_ORDER].sort(() => Math.random() - 0.5);
  const selected = shuffledKeys.slice(0, count);
  const playbackOrder = [...selected].sort(() => Math.random() - 0.5);

  return {
    id,
    x: pos.x,
    y: pos.y,
    animals: selected,
    playbackOrder,
    replaysLeft: 2,
    triggered: false,
    promptDeclinedHere: false,
    completed: false
  };
}

function buildCoherentChallengeAnimals(seedAnimals = [], primaryAnimalId = null, spanCount = 2) {
  const targetLen = Math.max(3, Math.min(SPECIES_ORDER.length, Number(spanCount) || 2));
  const result = [];
  if (primaryAnimalId && SPECIES_ORDER.includes(primaryAnimalId)) {
    result.push(primaryAnimalId);
  }
  if (Array.isArray(seedAnimals)) {
    for (const k of seedAnimals) {
      if (SPECIES_ORDER.includes(k) && !result.includes(k)) {
        result.push(k);
      }
    }
  }
  for (const k of SPECIES_ORDER) {
    if (result.length >= targetLen) break;
    if (!result.includes(k)) {
      result.push(k);
    }
  }
  return result.slice(0, Math.max(targetLen, result.length));
}

function ensureListeningSequenceBanner() {
  if (typeof document === 'undefined' || typeof document.getElementById !== 'function') return null;
  let banner = document.getElementById('animalsListeningProgressBanner');
  if (banner) return banner;
  const listenStage = document.getElementById('animalsListeningStage');
  if (!listenStage || typeof document.createElement !== 'function' || typeof listenStage.appendChild !== 'function') return null;

  banner = document.createElement('div');
  banner.id = 'animalsListeningProgressBanner';
  banner.className = 'listening-sequence-banner';
  banner.setAttribute('aria-live', 'polite');
  listenStage.appendChild(banner);
  return banner;
}

function updateListeningSequenceBanner(mode, stepIndex = -1, totalSteps = 2, animalName = '') {
  const banner = ensureListeningSequenceBanner();
  if (!banner) return;
  if (mode === 'hidden') {
    banner.classList.remove('active', 'retaining');
    return;
  }
  banner.classList.add('active');
  if (mode === 'retention') banner.classList.add('retaining'); else banner.classList.remove('retaining');

  const pills = [];
  for (let i = 0; i < totalSteps; i++) {
    let cls = 'listening-step-dot';
    if (mode === 'listening') {
      if (i < stepIndex) cls += ' done';
      else if (i === stepIndex) cls += ' singing';
    } else if (mode === 'retention') {
      cls += ' done';
    }
    pills.push(`<span class="${cls}">${i + 1}º</span>`);
  }

  const labelText = mode === 'retention'
    ? '🌿 Reteniendo orden... Abriendo Cuaderno de Campo'
    : `🔊 Escuchando ${stepIndex + 1}º de ${totalSteps}${animalName ? `: ${animalName}` : ''}`;

  banner.innerHTML = `
    <div class="listening-step-pills">${pills.join('')}</div>
    <span class="listening-banner-label">${labelText}</span>
  `;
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
 * Actualiza el Radio Transceptor Bioacústico en el DOM con textos cortos y legibles (TDAH)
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
  if (!isChallengeActive && (payload.state === STATES.LISTENING || payload.state === STATES.RETENTION)) {
    return;
  }
  updateRadioTransceiver(payload.text, payload.mood || 'calm');
}

/**
 * Obtiene el nombre activo del estudiante en la sesión
 */
function getActiveStudentName() {
  if (typeof window !== 'undefined' && window.sessionState && window.sessionState.currentStudent && window.sessionState.currentStudent.name) {
    return window.sessionState.currentStudent.name;
  }
  return 'Explorador';
}

/**
 * Asegura que el modal de Aviso Voluntario de Desafío exista en el DOM
 */
function ensureVoluntaryChallengeModal() {
  if (typeof document === 'undefined' || typeof document.getElementById !== 'function') return null;
  let modal = document.getElementById('modalAnimalsChallengePrompt');
  if (modal) return modal;

  if (typeof document.createElement !== 'function') return null;
  const viewport = document.getElementById('app-viewport') || document.body;
  if (!viewport || typeof viewport.appendChild !== 'function') return null;

  modal = document.createElement('div');
  modal.className = 'modal-backdrop';
  modal.id = 'modalAnimalsChallengePrompt';
  modal.innerHTML = `
    <div class="modal-card challenge-prompt-modal-card" role="dialog" aria-modal="true" aria-labelledby="challengePromptTitle">
      <div class="cabin-ranger-badge">
        <div class="cabin-ranger-avatar">🧭</div>
        <div style="text-align:left;">
          <div class="cabin-ranger-title" id="challengePromptTitle">¿Listo para el desafío de cantos selváticos?</div>
          <span class="cabin-ranger-sub" id="challengePromptSubtitle">Zona de escucha bioacústica en el sendero</span>
        </div>
      </div>
      <div class="challenge-prompt-photos" id="challengePromptPhotos"></div>
      <p style="font-size: 12.5px; color: #d1fae5; margin: 0; line-height: 1.3;">
        Escucharás los cantos de la selva en orden para sellarlos en tu Cuaderno de Campo.
      </p>
      <div class="station2-modal-nav-bar">
        <button type="button" class="btn-nav-secondary" id="btnDeclineJungleChallenge">🌿 Seguir explorando</button>
        <button type="button" class="btn-nav-primary" id="btnAcceptJungleChallenge">🎯 Aceptar Desafío</button>
      </div>
    </div>
  `;
  viewport.appendChild(modal);

  const btnAccept = document.getElementById('btnAcceptJungleChallenge');
  const btnDecline = document.getElementById('btnDeclineJungleChallenge');
  if (btnAccept) {
    btnAccept.addEventListener('click', () => {
      acceptVoluntaryChallenge();
    });
  }
  if (btnDecline) {
    btnDecline.addEventListener('click', () => {
      declineVoluntaryChallenge();
    });
  }

  return modal;
}

/**
 * Muestra el aviso emergente amigable de activación voluntaria al acercarse a un hábitat o claro
 */
export function openVoluntaryChallengePrompt(targetInfo = {}) {
  if (isChallengeActive || isPlayingEncounterAudio) return;

  clearCoordinatorTimers();
  const spanCount = animalsGame ? animalsGame.levelConfig.span : 2;
  const primaryAnimalId = targetInfo?.primaryAnimalId || targetInfo?.animals?.[0] || 'toucan';
  const coherentAnimals = buildCoherentChallengeAnimals(targetInfo?.animals, primaryAnimalId, spanCount);

  if (targetInfo?.encounter) {
    targetInfo.encounter.animals = coherentAnimals;
  }

  pendingChallengeTarget = {
    ...targetInfo,
    primaryAnimalId,
    animals: coherentAnimals
  };
  currentFlowStage = FLOW_STAGES.CHALLENGE_PROMPT;

  if (jungleCanvasEngine) {
    jungleCanvasEngine.player.targetPoint = null;
    jungleCanvasEngine.player.vx = 0;
    jungleCanvasEngine.player.vy = 0;
    jungleCanvasEngine.player.isMoving = false;
  }

  // Emitir canto ambiental suave (< 2s) al acercarse
  playBoundedAnimalSound(primaryAnimalId, null, 1300);

  const modal = ensureVoluntaryChallengeModal();
  if (!modal) return;

  const subEl = document.getElementById('challengePromptSubtitle');
  const photosEl = document.getElementById('challengePromptPhotos');

  if (subEl) {
    subEl.textContent = `${targetInfo?.label || 'Claro de la Selva'} · Secuencia de ${spanCount} cantos entre estas especies`;
  }

  if (photosEl) {
    photosEl.innerHTML = '';
    coherentAnimals.forEach((spKey) => {
      const sp = FAUNA_SPECIES[spKey] || FAUNA_SPECIES.toucan;
      const item = document.createElement('div');
      item.className = 'challenge-prompt-photo-item';
      item.innerHTML = `
        <img src="${getRealisticSpeciesPhoto(sp.id)}" data-photo-asset="${sp.photo}" alt="Ilustración de ${sp.name}" />
        <span>${sp.shortName}</span>
      `;
      photosEl.appendChild(item);
    });
    bindStation2ImageFallbacks(photosEl);
  }

  modal.classList.add('show');
  updateRadioTransceiver(
    '📡 Hábitat cercano: pulsa "Aceptar Desafío" si deseas escuchar la secuencia o "Seguir explorando".',
    'calm'
  );
}

export function acceptVoluntaryChallenge() {
  stopAllAnimalSounds();
  clearCoordinatorTimers();
  const modal = typeof document !== 'undefined' ? document.getElementById('modalAnimalsChallengePrompt') : null;
  if (modal) modal.classList.remove('show');

  const spanCount = animalsGame ? animalsGame.levelConfig.span : 2;
  if (!pendingChallengeTarget) {
    const fallbackEnc = activeEncounters.find((e) => !e.completed) || activeEncounters[0] || null;
    const seedAnimals = fallbackEnc ? fallbackEnc.animals : SPECIES_ORDER.slice(0, Math.max(3, spanCount));
    const primaryId = seedAnimals[0] || 'toucan';
    pendingChallengeTarget = {
      type: fallbackEnc ? 'encounter' : 'beacon',
      encounter: fallbackEnc,
      primaryAnimalId: primaryId,
      animals: buildCoherentChallengeAnimals(seedAnimals, primaryId, spanCount)
    };
  } else {
    pendingChallengeTarget.animals = buildCoherentChallengeAnimals(
      pendingChallengeTarget.animals,
      pendingChallengeTarget.primaryAnimalId,
      spanCount
    );
  }

  isChallengeActive = true;
  lastDiagnosticEvaluations = null;
  currentFlowStage = FLOW_STAGES.CHALLENGE_ACTIVE;
  activeChallengeEncounter = pendingChallengeTarget.encounter || null;

  if (pendingChallengeTarget && pendingChallengeTarget.beacon) {
    const animal = pendingChallengeTarget.beacon.defaultAnimal || pendingChallengeTarget.beacon.animal;
    if (animal) tutorialDiscoveredAnimals.add(animal.id);
    pendingChallengeTarget.beacon.discovered = true;
  }

  // Iniciar la ronda de memoria secuencial enviando el conjunto coherente de especies anunciadas
  if (animalsGame && !animalsGame.isDestroyed) {
    currentEncounter = null;
    animalsGame.startRound({
      preferredAnimals: pendingChallengeTarget.animals,
      primaryAnimalId: pendingChallengeTarget.primaryAnimalId
    });
  } else if (pendingChallengeTarget && pendingChallengeTarget.encounter) {
    currentEncounter = pendingChallengeTarget.encounter;
    currentEncounter.replaysLeft = 2;
    encounterSelection = [];
    playEncounterAudioSequence(currentEncounter.playbackOrder).then(() => {
      openEncounterRecallModal(currentEncounter);
    });
  }

  updateHUD();
}

export function declineVoluntaryChallenge() {
  stopAllAnimalSounds();
  clearCoordinatorTimers();
  const modal = typeof document !== 'undefined' ? document.getElementById('modalAnimalsChallengePrompt') : null;
  if (modal) modal.classList.remove('show');

  if (pendingChallengeTarget) {
    const nowSec = (jungleCanvasEngine && jungleCanvasEngine.elapsedTime) ? jungleCanvasEngine.elapsedTime : 0;
    if (pendingChallengeTarget.beacon) {
      pendingChallengeTarget.beacon.declinedWaitLeave = true;
      pendingChallengeTarget.beacon.promptCooldownUntil = nowSec + 4.5;
    }
    if (pendingChallengeTarget.encounter) {
      pendingChallengeTarget.encounter.declinedWaitLeave = true;
      pendingChallengeTarget.encounter.promptCooldownUntil = nowSec + 4.5;
    }
  }

  isChallengeActive = false;
  currentFlowStage = FLOW_STAGES.TRAIL_EXPLORATION;
  pendingChallengeTarget = null;
  activeChallengeEncounter = null;

  updateRadioTransceiver(
    '🌿 Seguimos explorando a tu ritmo. Camina por el sendero o toca cualquier hábitat cuando quieras.',
    'calm'
  );
  updateHUD();
}

function handleBeaconDiscovery(beacon) {
  if (isChallengeActive || isPlayingEncounterAudio) return;
  const animal = beacon.defaultAnimal || beacon.animal;
  if (!animal) return;
  tutorialDiscoveredAnimals.add(animal.id);
  currentInspectedAnimal = animal;

  if (jungleCanvasEngine && typeof jungleCanvasEngine.triggerElasticImpulse === 'function') {
    jungleCanvasEngine.triggerElasticImpulse(beacon, 0.82, 1.22);
  }

  const spanCount = animalsGame ? animalsGame.levelConfig.span : 2;
  openVoluntaryChallengePrompt({
    type: 'beacon',
    beacon,
    primaryAnimalId: animal.id,
    label: `${beacon.label || 'Hábitat'} · ${animal.name}`,
    animals: buildCoherentChallengeAnimals([animal.id], animal.id, spanCount)
  });
}

export function startLevel1Encounters() {
  currentFlowStage = FLOW_STAGES.TRAIL_EXPLORATION;
  tutorialActive = false;
  isChallengeActive = false;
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
    '🧭 Camina libremente por el sendero y acércate a los animales cuando estés listo para un desafío.',
    'calm'
  );

  const instructionEl = typeof document !== 'undefined' ? document.getElementById('hudAnimalsInstruction') : null;
  if (instructionEl) {
    instructionEl.innerHTML = '🧭 <b>Sendero Amazónico:</b> Camina hacia los animales y acepta el desafío cuando estés listo.';
  }

  updateHUD();
}

function handleEncounterTrigger(encounter) {
  if (!encounter || encounter.completed || isPlayingEncounterAudio || isChallengeActive) return;

  openVoluntaryChallengePrompt({
    type: 'encounter',
    encounter,
    primaryAnimalId: encounter.animals[0] || 'toucan',
    label: 'Claro de Cantos Selváticos',
    animals: encounter.animals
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

  if (jungleCanvasEngine && typeof jungleCanvasEngine.setAuditoryFocusState === 'function') {
    jungleCanvasEngine.setAuditoryFocusState(true, { stepIndex: 0, totalSteps: order.length });
  }

  for (let i = 0; i < order.length; i++) {
    if (!isPlayingEncounterAudio) break;
    const animalId = order[i];

    if (jungleCanvasEngine && typeof jungleCanvasEngine.setAuditoryFocusState === 'function') {
      jungleCanvasEngine.setAuditoryFocusState(true, { stepIndex: i, totalSteps: order.length });
    }

    updateRadioTransceiver(`🔊 Canto ${i + 1} de ${order.length}. Escucha su timbre con atención.`, 'focus');

    await playBoundedAnimalSound(animalId, null, MAX_STIMULUS_DURATION_MS);
    await new Promise(r => setTimeout(r, 320));
  }

  if (jungleCanvasEngine && typeof jungleCanvasEngine.setAuditoryFocusState === 'function') {
    jungleCanvasEngine.setAuditoryFocusState(false);
  }

  isPlayingEncounterAudio = false;
  updateEncounterReplayBadge();
  if (currentEncounter) renderEncounterRecallInterface(currentEncounter);

  updateRadioTransceiver(
    '📖 Selecciona las fichas ilustradas de los animales en el mismo orden en que cantaron.',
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
    instructionEl.innerHTML = '📖 <b>Cuaderno de Campo:</b> Toca las fichas ilustradas en el orden en que cantaron.';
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

/**
 * Asegura que la ventana del Cuaderno de Campo (#animalsRecallStage) tenga también botón de "Volver al Sendero"
 */
function ensureRecallStageReturnButton() {
  if (typeof document === 'undefined' || typeof document.getElementById !== 'function') return;
  const confirmBar = document.querySelector ? document.querySelector('#animalsRecallStage .recall-confirm-bar') : null;
  if (!confirmBar || document.getElementById('btnAnimalsReturnTrail')) return;

  if (typeof document.createElement === 'function') {
    const backBtn = document.createElement('button');
    backBtn.type = 'button';
    backBtn.id = 'btnAnimalsReturnTrail';
    backBtn.className = 'btn-nav-secondary';
    backBtn.innerHTML = '◀ Volver al Sendero';
    backBtn.addEventListener('click', () => {
      returnToTrailFromRecall();
    });
    if (typeof confirmBar.prepend === 'function') {
      confirmBar.prepend(backBtn);
    } else if (typeof confirmBar.appendChild === 'function') {
      confirmBar.appendChild(backBtn);
    }
  }
}

export function returnToTrailFromRecall() {
  stopAllAnimalSounds();
  clearCoordinatorTimers();
  isChallengeActive = false;
  currentEncounter = null;
  activeChallengeEncounter = null;
  lastDiagnosticEvaluations = null;
  encounterSelection = [];
  currentFlowStage = FLOW_STAGES.TRAIL_EXPLORATION;

  if (animalsGame && !animalsGame.isDestroyed) {
    animalsGame._cancelAllTimers();
    animalsGame.state = STATES.IDLE;
  }
  if (jungleCanvasEngine) {
    jungleCanvasEngine.setAuditoryFocusState(false);
    jungleCanvasEngine.recallMode = false;
    jungleCanvasEngine.player.state = 'exploring';
    if (typeof jungleCanvasEngine.resetChallengeTriggers === 'function') {
      jungleCanvasEngine.resetChallengeTriggers(false);
    }
  }

  updateListeningSequenceBanner('hidden');

  const recallStage = typeof document !== 'undefined' ? document.getElementById('animalsRecallStage') : null;
  if (recallStage) {
    recallStage.classList.remove('show', 'is-correcting');
    recallStage.style.display = 'none';
  }

  const toast = typeof document !== 'undefined' ? document.getElementById('animalsFeedbackToast') : null;
  if (toast) {
    toast.classList.remove('show');
  }

  const instructionEl = typeof document !== 'undefined' ? document.getElementById('hudAnimalsInstruction') : null;
  if (instructionEl) {
    instructionEl.innerHTML = '🧭 <b>Sendero Amazónico:</b> Camina libremente y acércate a los animales cuando quieras un desafío.';
  }

  updateRadioTransceiver(
    '🌿 De vuelta en el sendero. Explora a tu propio ritmo o visita la Cabaña del Guía.',
    'calm'
  );
  updateHUD();
}

function renderEncounterRecallInterface(encounter) {
  if (!encounter || typeof document === 'undefined') return;
  ensureRecallStageReturnButton();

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
        const photoSrc = getRealisticSpeciesPhoto(filledKey);
        slotBox.classList.add('filled');
        slotBox.innerHTML = `
          <img class="slot-real-photo-thumb" src="${photoSrc}" alt="${anim.shortName || anim.name}" />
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
      const photoSrc = getRealisticSpeciesPhoto(animalKey);
      const cardBtn = document.createElement('button');
      cardBtn.type = 'button';
      cardBtn.className = 'animal-choice-card-btn animal-world-choice' + (isSelected ? ' selected' : '');
      cardBtn.setAttribute('data-animal', animalKey);
      cardBtn.setAttribute('aria-label', `Elegir ${anim.name}`);
      if (isSelected || isPlayingEncounterAudio) {
        cardBtn.disabled = true;
      }

      cardBtn.innerHTML = `
        <img class="animal-real-photo-thumb" src="${photoSrc}" alt="${anim.name}" />
        <span class="animal-card-label">${anim.shortName || anim.name}</span>
        <span class="botanical-stamp-badge" aria-hidden="true">🌿 Sello</span>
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
    btnConfirm.textContent = encounterSelection.length === 3 ? '✅ Confirmar Orden ➔' : `Selecciona (${encounterSelection.length}/3)`;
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

  if (jungleCanvasEngine && typeof jungleCanvasEngine.showTrialFeedback === 'function') {
    jungleCanvasEngine.showTrialFeedback({ isSuccess });
  }

  if (isSuccess) {
    if (recallStage) spawnStellarSparkles(recallStage, 10);
    animalsScore += 30;
    encountersWon++;
    currentEncounter.completed = true;

    if (window.audioEngine && typeof window.audioEngine.playSequenceCorrect === 'function') {
      window.audioEngine.playSequenceCorrect();
    }

    if (toast) {
      toast.className = 'animals-feedback-toast success show';
      toast.innerHTML = `
        <span style="font-size: 26px;">🎉</span>
        <div>
          <b>¡Sintonía Bioacústica Perfecta!</b>
          <div style="font-size: 12.5px;">¡Registraste el orden exacto! (+30 Pts)</div>
        </div>
      `;
      setTimeout(() => {
        if (toast) toast.classList.remove('show');
      }, 2000);
    }

    updateHUD();

    setTimeout(() => {
      if (recallStage) {
        recallStage.classList.remove('show');
        recallStage.style.display = 'none';
      }
      isChallengeActive = false;
      currentFlowStage = FLOW_STAGES.TRAIL_EXPLORATION;
      if (encountersWon >= ENCOUNTERS_GOAL) {
        handleVictory({ totalScore: animalsScore, maxSpan: 3 });
      } else {
        updateRadioTransceiver(
          `🎖️ ¡Excelente registro! Llevas ${encountersWon} de ${ENCOUNTERS_GOAL} claros. Continúa por el sendero.`,
          'celebrate'
        );
      }
    }, 950);
  } else {
    if (recallStage) triggerGentleBreezeEffect(recallStage);
    if (window.audioEngine && typeof window.audioEngine.playSequenceGentleError === 'function') {
      window.audioEngine.playSequenceGentleError();
    }

    if (toast) {
      toast.className = 'animals-feedback-toast gentle-error show';
      toast.innerHTML = `
        <span style="font-size: 26px;">💡</span>
        <div>
          <b>¡Casi lo tienes, Guardián!</b>
          <div style="font-size: 12.5px;">Revisa las casillas marcadas o pulsa Repetir para escuchar otra vez.</div>
        </div>
      `;
      setTimeout(() => {
        if (toast) toast.classList.remove('show');
      }, 2400);
    }

    const breakdownText = encounterSelection
      .map((animal, i) => (encounterSelection[i] === expected[i] ? `${i + 1}º ✔` : `${i + 1}º ↔`))
      .join(' · ');
    updateRadioTransceiver(
      `💡 ${breakdownText}. Puedes pulsar Repetir o ajustar las casillas.`,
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

  if (isSuccess) {
    currentEncounter = null;
    encounterSelection = [];
  }
}

/**
 * Rediseño de la Cabaña del Guía: Introducción Guiada Paso a Paso (1 a 1)
 * - Paso 1: Saludo personalizado de Mateo + explicación en 1 frase corta + botón "Conocer a los animales ➔"
 * - Pasos 2 a 6: Ficha limpia de un único animal (Foto real HD, nombre, curiosidad de 1 línea,
 *   botón attachCabinHoldToPlay y navegación "◀ Anterior" / "Siguiente ➔")
 * - Paso 7: Pantalla de resumen con las 5 fichas compactas + "🎒 Salir al Sendero ➔" y "◀ Revisar animales"
 */
export function renderCabinFieldGuide(step = currentCabinStep) {
  if (typeof document === 'undefined') return;
  currentCabinStep = Math.max(1, Math.min(7, Number(step) || 1));

  // Detener cualquier audio previo al cambiar de paso en la cabaña
  stopAllAnimalSounds();

  const cabinModal = document.getElementById('modalAnimalsCabin') || document.getElementById('modalAnimalsCabinIntro');
  if (!cabinModal) return;

  const cardContainer = cabinModal.querySelector ? cabinModal.querySelector('.modal-card') : null;
  if (!cardContainer) return;

  if (cardContainer.classList) {
    cardContainer.classList.add('cabin-wizard-modal-card');
  }

  const studentName = getActiveStudentName();

  if (currentCabinStep === 1) {
    // PASO 1: Saludo personalizado y misión en 1 frase corta
    cardContainer.innerHTML = `
      <div class="cabin-wizard-media">
        <span class="cabin-step-pill">🏕️ Paso 1 de 7 · Bienvenida</span>
        <img src="${getCabinInteriorIllustrationUrl()}" alt="Ilustración del interior de la Cabaña del Guardaparque" />
      </div>
      <div class="cabin-wizard-body">
        <div class="cabin-wizard-top-row">
          <div class="cabin-ranger-badge">
            <div class="cabin-ranger-avatar">🤠</div>
            <div>
              <h3 class="cabin-ranger-title font-fun">Guardaparque Mateo</h3>
              <span class="cabin-ranger-sub">Estación Bioacústica · Selva Amazónica</span>
            </div>
          </div>
        </div>

        <div class="cabin-animal-single-card">
          <p class="cabin-animal-name" style="font-size: 15.5px; line-height: 1.35; color: #fef08a;">
            «¡Hola, ${studentName}! Soy Mateo, el guardaparque. Bienvenido a la selva amazónica.»
          </p>
          <p class="cabin-animal-fact" style="font-size: 13px; color: #e2e8f0; margin-top: 4px;">
            Tu misión es explorar el sendero a tu ritmo, escuchar los cantos de los animales y sellar su orden en tu cuaderno de campo.
          </p>
        </div>

        <div class="station2-modal-nav-bar">
          <button type="button" class="btn-nav-secondary" id="btnCabinSkipToTrail">🎒 Ir al Sendero</button>
          <button type="button" class="btn-nav-primary" id="btnCabinStepNext">Conocer a los animales ➔</button>
        </div>
      </div>
    `;

    bindStation2ImageFallbacks(cardContainer);
    const btnSkip = document.getElementById('btnCabinSkipToTrail');
    const btnNext = document.getElementById('btnCabinStepNext');
    if (btnSkip) btnSkip.addEventListener('click', closeCabinAndEnterTrail);
    if (btnNext) btnNext.addEventListener('click', () => renderCabinFieldGuide(2));
    return;
  }

  if (currentCabinStep >= 2 && currentCabinStep <= 6) {
    // PASOS 2 A 6: Presentación progresiva 1 por 1 de cada animal
    const speciesIdx = currentCabinStep - 2;
    const spKey = SPECIES_ORDER[speciesIdx];
    const sp = FAUNA_SPECIES[spKey];
    const photoSrc = getRealisticSpeciesPhoto(sp.id);

    cardContainer.innerHTML = `
      <div class="cabin-wizard-media">
        <span class="cabin-step-pill">🐾 Animal ${speciesIdx + 1} de 5 · Paso ${currentCabinStep}/7</span>
        <img src="${photoSrc}" data-photo-asset="${sp.photo}" alt="Ilustración de ${sp.name}" />
      </div>
      <div class="cabin-wizard-body">
        <div class="cabin-wizard-top-row">
          <div class="cabin-ranger-badge">
            <div class="cabin-ranger-avatar">🤠</div>
            <div>
              <h3 class="cabin-ranger-title font-fun">Ficha de Fauna (${speciesIdx + 1}/5)</h3>
              <span class="cabin-ranger-sub">${sp.habitat}</span>
            </div>
          </div>
          <button type="button" class="btn-nav-secondary" id="btnCabinQuickExit" style="min-height:30px;padding:3px 10px;font-size:11px;">
            🎒 Sendero
          </button>
        </div>

        <div class="cabin-animal-single-card">
          <div class="cabin-animal-title-row">
            <h4 class="cabin-animal-name font-fun">${sp.name}</h4>
            <span class="cabin-animal-sci">${sp.scientific}</span>
          </div>
          <p class="cabin-animal-fact">${sp.shortFact}</p>
          <button type="button" class="btn-cabin-hold-listen btn-cabin-listen" id="btnCabinHoldListen" data-animal="${sp.id}">
            <span>🔊</span>
            <span class="hold-btn-label">Mantén presionado para escuchar</span>
          </button>
        </div>

        <div class="station2-modal-nav-bar">
          <button type="button" class="btn-nav-secondary" id="btnCabinStepPrev">◀ Anterior</button>
          <button type="button" class="btn-nav-primary" id="btnCabinStepNext">Siguiente ➔</button>
        </div>
      </div>
    `;

    bindStation2ImageFallbacks(cardContainer);
    const holdBtn = document.getElementById('btnCabinHoldListen');
    if (holdBtn) {
      attachCabinHoldToPlay(holdBtn, sp.id);
    }
    const btnPrev = document.getElementById('btnCabinStepPrev');
    const btnNext = document.getElementById('btnCabinStepNext');
    const btnQuickExit = document.getElementById('btnCabinQuickExit');
    if (btnPrev) btnPrev.addEventListener('click', () => renderCabinFieldGuide(currentCabinStep - 1));
    if (btnNext) btnNext.addEventListener('click', () => renderCabinFieldGuide(currentCabinStep + 1));
    if (btnQuickExit) btnQuickExit.addEventListener('click', closeCabinAndEnterTrail);
    return;
  }

  // PASO 7: Resumen compacto con las 5 fichas por si el niño desea repasar algún canto antes de salir
  const summaryCardsHtml = SPECIES_ORDER.map((key) => {
    const sp = FAUNA_SPECIES[key];
    const photoSrc = getRealisticSpeciesPhoto(sp.id);
    return `
      <div class="cabin-summary-mini-card">
        <img class="cabin-summary-mini-photo" src="${photoSrc}" data-photo-asset="${sp.photo}" alt="${sp.shortName}" />
        <div class="cabin-summary-mini-name">${sp.shortName}</div>
        <button type="button" class="btn-cabin-mini-hold btn-cabin-listen" data-animal="${sp.id}" title="Mantén presionado para escuchar a ${sp.shortName}">
          🔊 Escuchar
        </button>
      </div>
    `;
  }).join('');

  cardContainer.innerHTML = `
    <div class="cabin-wizard-media">
      <span class="cabin-step-pill">🌟 Paso 7 de 7 · Resumen</span>
      <img src="${getCabinInteriorIllustrationUrl()}" alt="Ilustración de la Cabaña del Guía lista para salir al sendero" />
    </div>
    <div class="cabin-wizard-body">
      <div class="cabin-wizard-top-row">
        <div class="cabin-ranger-badge">
          <div class="cabin-ranger-avatar">🤠</div>
          <div>
            <h3 class="cabin-ranger-title font-fun">¡Listo para explorar, ${studentName}!</h3>
            <span class="cabin-ranger-sub">Mantén presionado cualquier animal si deseas repasar su canto</span>
          </div>
        </div>
      </div>

      <div class="cabin-summary-compact-grid" id="cabinBioacousticGuideGrid">
        ${summaryCardsHtml}
      </div>

      <div class="station2-modal-nav-bar">
        <button type="button" class="btn-nav-secondary" id="btnCabinReviewAnimals">◀ Revisar animales</button>
        <button type="button" class="btn-nav-primary" id="btnCloseAnimalsCabin">🎒 Salir al Sendero ➔</button>
      </div>
    </div>
  `;

  if (typeof cardContainer.querySelectorAll === 'function') {
    const miniBtns = cardContainer.querySelectorAll('.btn-cabin-mini-hold');
    miniBtns.forEach((btn) => {
      const animalId = btn.getAttribute('data-animal');
      if (animalId) {
        attachCabinHoldToPlay(btn, animalId);
      }
    });
  }

  bindStation2ImageFallbacks(cardContainer);

  const btnReview = document.getElementById('btnCabinReviewAnimals');
  const btnExitTrail = document.getElementById('btnCloseAnimalsCabin');
  if (btnReview) {
    btnReview.addEventListener('click', () => renderCabinFieldGuide(2));
  }
  if (btnExitTrail) {
    btnExitTrail.addEventListener('click', closeCabinAndEnterTrail);
  }
}

export function openCabinModal(initialStep = 1) {
  stopAllAnimalSounds();
  renderCabinFieldGuide(initialStep);
  if (typeof document === 'undefined') return;
  const modal = document.getElementById('modalAnimalsCabin') || document.getElementById('modalAnimalsCabinIntro');
  if (modal) {
    modal.classList.add('show');
  }
}

export function closeCabinAndEnterTrail() {
  stopAllAnimalSounds();
  cabinIntroCompleted = true;

  if (typeof document !== 'undefined') {
    const modalIntro = document.getElementById('modalAnimalsCabinIntro');
    const modalCabin = document.getElementById('modalAnimalsCabin');
    if (modalIntro) modalIntro.classList.remove('show');
    if (modalCabin) modalCabin.classList.remove('show');
  }

  currentFlowStage = FLOW_STAGES.TRAIL_EXPLORATION;
  tutorialActive = false;
  isChallengeActive = false;

  if (jungleCanvasEngine) {
    jungleCanvasEngine.setAuditoryFocusState(false);
    jungleCanvasEngine.player.targetPoint = null;
    jungleCanvasEngine.player.vx = 0;
    jungleCanvasEngine.player.vy = 0;
    jungleCanvasEngine.player.isMoving = false;
  }

  const recallStage = typeof document !== 'undefined' ? document.getElementById('animalsRecallStage') : null;
  if (recallStage) {
    recallStage.classList.remove('show');
    recallStage.style.display = 'none';
  }

  updateRadioTransceiver(
    '🧭 Camina libremente por el sendero y acércate a los animales para iniciar un desafío.',
    'calm'
  );
  const instructionEl = typeof document !== 'undefined' ? document.getElementById('hudAnimalsInstruction') : null;
  if (instructionEl) {
    instructionEl.innerHTML = '🧭 <b>Sendero 2.5D:</b> Explora a tu ritmo y acércate a la fauna para aceptar un desafío.';
  }
  updateHUD();
}

/**
 * Inicializa y arranca la sesión unificada del juego de la Selva de los Animales.
 */
export function startAnimalsGameSession(level = 1) {
  injectStation2Styles();
  stopAllAnimalSounds();

  if (typeof window !== 'undefined' && window.audioEngine && typeof window.audioEngine.stopAllAnimalSounds !== 'function') {
    window.audioEngine.stopAllAnimalSounds = stopAllAnimalSounds;
  }

  if (animalsGame && !animalsGame.isDestroyed) {
    animalsGame.destroy();
  }

  clearCoordinatorTimers();
  lastDiagnosticEvaluations = null;
  activeChallengeEncounter = null;

  // Evitar peticiones HTTP 404 a grabaciones externas aún no incorporadas; usar síntesis procedural inmediata
  const ae = (typeof window !== 'undefined' && window.audioEngine) ||
             (typeof globalThis !== 'undefined' && globalThis.audioEngine);
  if (ae && ae.faunaLoadPromises && typeof ae.faunaLoadPromises.set === 'function' && !window?.NEUROAVENTURA_BIOACOUSTIC_ASSETS_AVAILABLE) {
    ['toucan', 'monkey', 'howler', 'macaw', 'booby', 'jaguar', 'frog', 'dolphin'].forEach((id) => {
      if (!ae.faunaLoadPromises.has(id)) {
        ae.faunaLoadPromises.set(id, Promise.resolve(null));
      }
    });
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
  }, {
    manualConfirm: true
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

        const handleAnimalInspect = (animalId, beacon) => {
          if (isChallengeActive && animalsGame && animalsGame.state === STATES.RECALL) {
            animalsGame.selectAnimal(animalId);
          } else if (beacon) {
            handleBeaconDiscovery(beacon);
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

  syncKidProfileHUD();
  ensureVoluntaryChallengeModal();
  ensureStandardModalNavigationButtons();

  if (typeof window !== 'undefined' && window.audioEngine && typeof window.audioEngine.startJungleSpatialAmbience === 'function') {
    window.audioEngine.startJungleSpatialAmbience();
  }

  const autoTest = isAutomatedTest();
  isChallengeActive = false;
  tutorialActive = false;
  encountersWon = 0;
  fallbackIndex = 0;
  currentEncounter = null;
  encounterSelection = [];
  animalsScore = 0;

  activeEncounters = ENCOUNTER_POSITIONS.map((pos, idx) => generateEncounterData(`enc_${idx + 1}`, pos));
  if (jungleCanvasEngine) {
    jungleCanvasEngine.setEncounters(activeEncounters);
  }

  const recallStage = typeof document !== 'undefined' ? document.getElementById('animalsRecallStage') : null;
  if (recallStage) {
    recallStage.classList.remove('show');
    recallStage.style.display = 'none';
  }

  // Interceptar setLevel para mantener siempre el flujo unificado y refrescar encuentros/hábitats por nivel
  const originalSetLevel = animalsGame.setLevel.bind(animalsGame);
  animalsGame.setLevel = (lvl) => {
    stopAllAnimalSounds();
    clearCoordinatorTimers();
    isChallengeActive = false;
    currentEncounter = null;
    activeChallengeEncounter = null;
    lastDiagnosticEvaluations = null;
    currentFlowStage = FLOW_STAGES.TRAIL_EXPLORATION;

    originalSetLevel(lvl);
    activeEncounters = ENCOUNTER_POSITIONS.map((pos, idx) =>
      generateEncounterData(`enc_${idx + 1}`, pos, animalsGame.levelConfig.span)
    );
    if (jungleCanvasEngine) {
      jungleCanvasEngine.setEncounters(activeEncounters);
      if (typeof jungleCanvasEngine.resetChallengeTriggers === 'function') {
        jungleCanvasEngine.resetChallengeTriggers(true);
      }
      if (typeof jungleCanvasEngine.setEnvironmentalWindBoost === 'function') {
        jungleCanvasEngine.setEnvironmentalWindBoost(animalsGame.levelConfig.environmentalDistractor);
      }
      if (typeof jungleCanvasEngine.setAuditoryFocusState === 'function') {
        jungleCanvasEngine.setAuditoryFocusState(false);
      }
      jungleCanvasEngine.recallMode = false;
      jungleCanvasEngine.player.state = 'exploring';
    }
    updateListeningSequenceBanner('hidden');
    if (recallStage) {
      recallStage.classList.remove('show', 'is-correcting');
      recallStage.style.display = 'none';
    }
    const lvlModal = typeof document !== 'undefined' ? document.getElementById('modalAnimalsLevelComplete') : null;
    if (lvlModal) lvlModal.classList.remove('show');
    const vicModal = typeof document !== 'undefined' ? document.getElementById('modalAnimalsVictory') : null;
    if (vicModal) vicModal.classList.remove('show');

    updateRadioTransceiver(
      `🧭 Nivel ${animalsGame.currentLevel} (Span ${animalsGame.levelConfig.span}) listo en el sendero. Acércate a un hábitat para aceptar el desafío.`,
      'calm'
    );
    updateHUD();
  };

  originalSetLevel(level);
  animalsGame.start();

  // En modo interactivo unificado, el niño camina a su propio ritmo y activa los desafíos voluntariamente
  if (!autoTest) {
    animalsGame._cancelAllTimers();
    if (jungleCanvasEngine && typeof jungleCanvasEngine.setAuditoryFocusState === 'function') {
      jungleCanvasEngine.setAuditoryFocusState(false);
    }
    if (recallStage) {
      recallStage.classList.remove('show');
      recallStage.style.display = 'none';
    }

    if (!cabinIntroCompleted) {
      currentFlowStage = FLOW_STAGES.CABIN_INTRO;
      openCabinModal(1);
    } else {
      currentFlowStage = FLOW_STAGES.TRAIL_EXPLORATION;
      updateRadioTransceiver(
        `🧭 ¡Hola de nuevo, ${getActiveStudentName()}! Camina por el sendero o visita la Cabaña cuando quieras.`,
        'calm'
      );
    }
  } else {
    renderCabinFieldGuide(1);
  }

  updateHUD();
}

export function stopAnimalsGameSession() {
  stopAllAnimalSounds();
  clearCoordinatorTimers();
  updateListeningSequenceBanner('hidden');
  isChallengeActive = false;
  if (jungleCanvasEngine) {
    jungleCanvasEngine.stop();
  }
  if (typeof window !== 'undefined' && window.audioEngine && typeof window.audioEngine.stopJungleSpatialAmbience === 'function') {
    window.audioEngine.stopJungleSpatialAmbience(true);
  }
  if (animalsGame && !animalsGame.isDestroyed) {
    animalsGame.stop();
  }
}

export function pauseAnimalsGame() {
  stopAllAnimalSounds();
  clearCoordinatorTimers();
  if (jungleCanvasEngine) {
    jungleCanvasEngine.pause();
  }
  if (typeof window !== 'undefined' && window.audioEngine && typeof window.audioEngine.stopJungleSpatialAmbience === 'function') {
    window.audioEngine.stopJungleSpatialAmbience(true);
  }
  if (animalsGame && animalsGame.isRunning && !animalsGame.isPaused) {
    animalsGame.pause({ supervisor: false });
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
    if (isChallengeActive) {
      animalsGame.resume();
    } else {
      animalsGame.isPaused = false;
    }
    updateHUD();
  }
}

function syncKidProfileHUD() {
  if (typeof document === 'undefined') return;
  const student = (window.sessionState && window.sessionState.currentStudent)
    ? window.sessionState.currentStudent
    : { name: 'Explorador', avatar: '🦜' };

  const avatarEl = document.getElementById('hudKidAvatarAnimals');
  if (avatarEl) avatarEl.textContent = student.avatar || '🦜';

  const nameEl = document.getElementById('hudKidNameAnimals');
  if (nameEl) nameEl.textContent = (student.name || 'EXPLORADOR').toUpperCase();
}

function updateHUD() {
  if (typeof document === 'undefined') return;
  const levelBadge = document.getElementById('hudAnimalsLevelBadge');
  const goalProgress = document.getElementById('hudAnimalsGoalProgress');
  const scoreEl = document.getElementById('hudAnimalsScore');

  if (animalsGame) {
    const cfg = animalsGame.levelConfig;
    if (levelBadge) {
      levelBadge.textContent = `${cfg.badge}: ${cfg.name} (Span ${cfg.span})`;
    }
    if (goalProgress) {
      const currentRound = Math.min(animalsGame.roundsWon + 1, animalsGame.roundsGoal);
      goalProgress.textContent = `🎵 Desafío ${currentRound} / ${animalsGame.roundsGoal}`;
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

function handleRetentionStart({ span }) {
  if (!isChallengeActive && !isAutomatedTest()) return;
  updateListeningSequenceBanner('retention', span, span);
  if (jungleCanvasEngine && typeof jungleCanvasEngine.setAuditoryFocusState === 'function') {
    jungleCanvasEngine.setAuditoryFocusState(true, { stepIndex: -1, totalSteps: span });
  }
}

function handleReplayTriggered({ replaysRemaining }) {
  lastDiagnosticEvaluations = null;
  updateEncounterReplayBadge();
  updateRadioTransceiver(
    `🔁 Re-escucha activa (${replaysRemaining} restante${replaysRemaining === 1 ? '' : 's'}). Escucha el orden con calma.`,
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
    setNarrativePhase('is-listening', isChallengeActive && state === STATES.LISTENING);
    setNarrativePhase('is-retaining', isChallengeActive && state === STATES.RETENTION);
    setNarrativePhase('is-recalling', isChallengeActive && (state === STATES.RECALL || state === STATES.FEEDBACK));
  }

  if (!isChallengeActive && !isAutomatedTest()) {
    updateListeningSequenceBanner('hidden');
    if (jungleCanvasEngine) {
      jungleCanvasEngine.setAuditoryFocusState(false);
    }
    if (recallStage) {
      recallStage.classList.remove('show', 'is-correcting');
      recallStage.style.display = 'none';
    }
    if (instructionEl) {
      instructionEl.innerHTML = '🧭 <b>Sendero 2.5D:</b> Camina hacia los animales y acepta el desafío cuando estés listo.';
    }
    return;
  }

  if (state === STATES.LISTENING) {
    lastDiagnosticEvaluations = null;
    const span = animalsGame ? animalsGame.levelConfig.span : 2;
    updateListeningSequenceBanner('listening', 0, span);
    if (jungleCanvasEngine) {
      jungleCanvasEngine.setAuditoryFocusState(true, {
        stepIndex: 0,
        totalSteps: span
      });
    }
    if (listenStage) listenStage.style.display = 'flex';
    if (recallStage) {
      recallStage.classList.remove('show', 'is-correcting');
      recallStage.style.display = 'none';
    }
    if (instructionEl) {
      instructionEl.innerHTML = `📻 <b>Escucha Activa:</b> Memoriza el orden de los ${span} cantos de la selva.`;
    }

    if (animalsGame && animalsGame.levelConfig.environmentalDistractor) {
      if (window.audioEngine && typeof window.audioEngine.startWindDistractor === 'function') {
        window.audioEngine.startWindDistractor();
      }
      if (jungleCanvasEngine && typeof jungleCanvasEngine.setEnvironmentalWindBoost === 'function') {
        jungleCanvasEngine.setEnvironmentalWindBoost(true);
      }
    }
  } else if (state === STATES.RETENTION) {
    const span = animalsGame ? animalsGame.levelConfig.span : 2;
    updateListeningSequenceBanner('retention', span, span);
    if (listenStage) listenStage.style.display = 'flex';
    if (recallStage) {
      recallStage.classList.remove('show', 'is-correcting');
      recallStage.style.display = 'none';
    }
    if (instructionEl) {
      instructionEl.innerHTML = '🌿 <b>Retención:</b> Guarda el orden de los cantos un instante en tu memoria.';
    }
  } else if (state === STATES.RECALL) {
    updateListeningSequenceBanner('hidden');
    if (jungleCanvasEngine) {
      jungleCanvasEngine.setAuditoryFocusState(false);
      if (animalsGame) {
        jungleCanvasEngine.startRecallMode(animalsGame.presentedSequence);
      }
    }
    if (listenStage) listenStage.style.display = 'flex';
    if (recallStage) {
      recallStage.classList.add('show');
      recallStage.style.display = 'flex';
    }
    if (instructionEl) {
      const span = animalsGame ? animalsGame.levelConfig.span : 2;
      instructionEl.innerHTML = `📖 <b>Cuaderno de Campo:</b> Ordena las ${span} fichas ilustradas y pulsa «Confirmar Orden».`;
    }
    updateEncounterReplayBadge();
    renderRecallInterface(lastDiagnosticEvaluations);
  } else if (state === STATES.FEEDBACK) {
    updateListeningSequenceBanner('hidden');
    if (recallStage) {
      recallStage.classList.add('show');
      recallStage.style.display = 'flex';
    }
  }
}

function handleListeningStep({ stepIndex, totalSteps, animalId, animal }) {
  if (!isChallengeActive && !isAutomatedTest()) return;

  updateListeningSequenceBanner('listening', stepIndex, totalSteps, animal ? animal.name : '');

  if (jungleCanvasEngine && animal) {
    jungleCanvasEngine.setAuditoryFocusState(true, {
      stepIndex,
      totalSteps,
      color: animal.color || '#34d399'
    });
    jungleCanvasEngine.triggerSoundBeacon(stepIndex, animal.name, animal.emoji, animal.id || animalId);
  }

  updateRadioTransceiver(
    `🔊 Canto ${stepIndex + 1} de ${totalSteps}: escucha su timbre en la selva.`,
    'focus'
  );

  const visualizerText = typeof document !== 'undefined' ? document.getElementById('animalsListeningText') : null;
  if (visualizerText) {
    visualizerText.textContent = `🔊 Canto bioacústico desde la vegetación (${stepIndex + 1} de ${totalSteps})...`;
  }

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
  playBoundedAnimalSound(animalId, spatialOpts, MAX_STIMULUS_DURATION_MS);
}

function handleRecallStart() {
  isChallengeActive = true;
  lastDiagnosticEvaluations = null;
  updateListeningSequenceBanner('hidden');
  const recallStage = typeof document !== 'undefined' ? document.getElementById('animalsRecallStage') : null;
  if (recallStage) {
    recallStage.classList.remove('is-correcting');
    recallStage.classList.add('show');
    recallStage.style.display = 'flex';
  }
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
  ensureRecallStageReturnButton();

  const span = animalsGame.levelConfig.span;
  const userSelection = animalsGame.userSelection;
  const choices = animalsGame.availableChoices;
  const activeDiagnostics = Array.isArray(diagnosticSlots) ? diagnosticSlots : lastDiagnosticEvaluations;
  const hasCorrectionState = Array.isArray(activeDiagnostics) && activeDiagnostics.some((s) => s && s.status !== SLOT_STATUS.CORRECT);

  const recallStage = document.getElementById('animalsRecallStage');
  if (recallStage && recallStage.classList) {
    if (hasCorrectionState) recallStage.classList.add('is-correcting'); else recallStage.classList.remove('is-correcting');
  }

  const promptEl = document.getElementById('animalsRecallPrompt') ||
    (recallStage && typeof recallStage.querySelector === 'function' ? recallStage.querySelector('.recall-prompt') : null);
  if (promptEl) {
    if (hasCorrectionState) {
      promptEl.textContent = '💡 Revisa las casillas marcadas: toca una casilla para cambiarla o pulsa «Repetir»';
    } else if (userSelection.length >= span) {
      promptEl.textContent = `✅ Secuencia lista (${span}/${span}): revísala o pulsa «Confirmar Orden»`;
    } else {
      promptEl.textContent = `¿En qué orden cantaron? Elige el ${userSelection.length + 1}º animal (${userSelection.length}/${span})`;
    }
  }

  updateEncounterReplayBadge();

  // 1. Renderizar casillas numeradas (Slots) con ilustraciones vectoriales y diagnóstico formativo
  const slotsContainer = document.getElementById('animalsSlotsContainer');
  if (slotsContainer) {
    slotsContainer.innerHTML = '';
    for (let i = 0; i < span; i++) {
      const slotBox = document.createElement('div');
      slotBox.className = 'animals-slot-box';
      slotBox.setAttribute('role', 'button');
      slotBox.setAttribute('tabindex', '0');
      slotBox.setAttribute('data-slot-index', String(i));

      const filledAnimalKey = userSelection[i];
      const evalSlot = Array.isArray(activeDiagnostics) ? activeDiagnostics[i] : null;

      if (!filledAnimalKey && i === userSelection.length) {
        slotBox.classList.add('next-target-slot');
      }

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
        const spInfo = FAUNA_SPECIES[filledAnimalKey] || anim;
        const photoSrc = getRealisticSpeciesPhoto(filledAnimalKey);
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
          <span class="slot-badge-top">${i + 1}º</span>
          <span class="slot-remove-hint" aria-hidden="true">✕</span>
          <img class="slot-real-photo-thumb" src="${photoSrc}" data-photo-asset="${spInfo.photo || ''}" alt="Ilustración de ${anim.name}" />
          <div class="slot-animal-name" style="font-weight: 800;">${anim.name}</div>
          ${statusBadgeHtml}
        `;
        slotBox.title = `Casilla ${i + 1}: ${anim.name}. Toca para retirar o cambiar.`;
        slotBox.addEventListener('click', () => {
          if (window.audioEngine && typeof window.audioEngine.playButtonTap === 'function') {
            window.audioEngine.playButtonTap();
          }
          lastDiagnosticEvaluations = null;
          animalsGame.removeSlot(i);
        });
      } else {
        slotBox.innerHTML = `
          <div class="slot-empty-number">${i + 1}º</div>
          <div class="slot-empty-label">${i === userSelection.length ? 'Siguiente' : 'Canto'}</div>
        `;
        slotBox.title = `Casilla ${i + 1} vacía`;
      }
      slotsContainer.appendChild(slotBox);
    }
    bindStation2ImageFallbacks(slotsContainer);
  }

  // 2. Renderizar bandeja de selección con tarjetas grandes e identificables
  const choiceTray = document.getElementById('animalsChoiceTray');
  if (choiceTray) {
    choiceTray.innerHTML = '';
    choices.forEach((animalKey) => {
      const anim = ANIMALS[animalKey];
      if (!anim) return;
      const spInfo = FAUNA_SPECIES[animalKey] || anim;
      const photoSrc = getRealisticSpeciesPhoto(animalKey);

      const selectedIdx = userSelection.indexOf(animalKey);
      const isAlreadyChosen = selectedIdx !== -1;
      const badgeLabel = isAlreadyChosen ? `✔ ${selectedIdx + 1}º` : '🌿 Elegir';

      const cardBtn = document.createElement('button');
      cardBtn.type = 'button';
      cardBtn.className = 'animal-choice-card-btn animal-world-choice' + (isAlreadyChosen ? ' selected' : '');
      cardBtn.setAttribute('data-animal', animalKey);
      cardBtn.setAttribute('aria-pressed', String(isAlreadyChosen));
      cardBtn.setAttribute(
        'aria-label',
        isAlreadyChosen ? `${anim.name} seleccionado en posición ${selectedIdx + 1}. Toca para retirar.` : `Elegir ${anim.name}`
      );
      cardBtn.innerHTML = `
        <img class="animal-real-photo-thumb" src="${photoSrc}" data-photo-asset="${spInfo.photo || ''}" alt="Ilustración de ${anim.name}" />
        <span class="animal-card-label">${anim.name}</span>
        <div class="card-order-badge">${badgeLabel}</div>
      `;

      cardBtn.addEventListener('click', () => {
        if (!animalsGame || animalsGame.state !== STATES.RECALL) return;

        cardBtn.classList.add('card-spring-tap');
        const existingIdx = animalsGame.userSelection.indexOf(animalKey);
        if (existingIdx !== -1) {
          // Si ya estaba seleccionado, tocar la tarjeta permite retirarlo para elegir otro
          if (window.audioEngine && typeof window.audioEngine.playButtonTap === 'function') {
            window.audioEngine.playButtonTap();
          }
          lastDiagnosticEvaluations = null;
          animalsGame.removeSlot(existingIdx);
          return;
        }

        // Si las casillas están llenas en modo de confirmación manual, sustituir la primera casilla con error (o la última)
        if (animalsGame.userSelection.length >= span) {
          let replaceIndex = span - 1;
          if (Array.isArray(lastDiagnosticEvaluations)) {
            const firstWrong = lastDiagnosticEvaluations.findIndex((s) => s && s.status !== SLOT_STATUS.CORRECT);
            if (firstWrong !== -1) replaceIndex = firstWrong;
          }
          lastDiagnosticEvaluations = null;
          spawnStellarSparkles(cardBtn, 3);
          if (window.audioEngine && typeof window.audioEngine.playSequenceStep === 'function') {
            window.audioEngine.playSequenceStep();
          }
          if (typeof animalsGame.replaceSlot === 'function') {
            animalsGame.replaceSlot(replaceIndex, animalKey);
          } else {
            animalsGame.removeSlot(replaceIndex);
            animalsGame.selectAnimal(animalKey);
          }
          return;
        }

        lastDiagnosticEvaluations = null;
        spawnStellarSparkles(cardBtn, 4);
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
      });

      choiceTray.appendChild(cardBtn);
    });
    bindStation2ImageFallbacks(choiceTray);
  }

  const btnConfirm = document.getElementById('btnAnimalsConfirmOrder');
  if (btnConfirm) {
    btnConfirm.style.display = 'inline-flex';
    btnConfirm.disabled = userSelection.length < span;
    if (userSelection.length >= span) {
      btnConfirm.textContent = hasCorrectionState ? '🔄 Revisar o Confirmar ➔' : '✅ Confirmar Orden ➔';
    } else {
      btnConfirm.textContent = `Selecciona (${userSelection.length}/${span})`;
    }
  }
}

function handleSelectionChange(userSelection) {
  lastDiagnosticEvaluations = null;
  if (jungleCanvasEngine) {
    jungleCanvasEngine.updateDiscoveredSequence(userSelection);
  }
  renderRecallInterface(null);
}

function handleTrialFeedback(trialResult) {
  clearCoordinatorTimers();

  if (jungleCanvasEngine) {
    jungleCanvasEngine.showTrialFeedback(trialResult);
  }

  if (trialResult && !trialResult.isSuccess && Array.isArray(trialResult.slotEvaluations)) {
    lastDiagnosticEvaluations = trialResult.slotEvaluations;
  } else {
    lastDiagnosticEvaluations = null;
  }

  if (trialResult && Array.isArray(trialResult.slotEvaluations)) {
    renderRecallInterface(trialResult.slotEvaluations);
  }

  const toast = typeof document !== 'undefined' ? document.getElementById('animalsFeedbackToast') : null;
  const recallStageEl = typeof document !== 'undefined' ? document.getElementById('animalsRecallStage') : null;

  if (toast) {
    const { outcome, isSuccess, coaching } = trialResult;
    toast.classList.remove('success', 'gentle-error', 'show');

    if (isSuccess) {
      if (recallStageEl) spawnStellarSparkles(recallStageEl, 8);
      toast.classList.add('success');
      const bonusText = trialResult.streak >= 2 ? ` · ¡Racha x${trialResult.streak} (+2 Bonus)!` : '';
      toast.innerHTML = `
        <span style="font-size: 24px;">🎉</span>
        <div>
          <b>${coaching ? coaching.headline : '¡Sintonía Bioacústica Perfecta!'}</b>
          <div style="font-size: 12px;">${coaching ? coaching.message : '¡Recordaste el orden exacto de los cantos!'} (+10 Pts${bonusText})</div>
        </div>
      `;
      if (window.audioEngine && typeof window.audioEngine.playSequenceCorrect === 'function') {
        window.audioEngine.playSequenceCorrect();
      }
    } else {
      if (recallStageEl) triggerGentleBreezeEffect(recallStageEl);
      toast.classList.add('gentle-error');
      let message = coaching ? coaching.message : '¡Buen intento! Revisa tus casillas o pulsa Repetir.';
      if (!coaching) {
        if (outcome === OUTCOMES.INTRUSION) {
          message = 'Ese animal estaba cerca en el sendero, pero no cantó en esta secuencia.';
        } else if (outcome === OUTCOMES.INVERSION) {
          message = '¡Escuchaste a los animales correctos! Solo cambiaron de lugar.';
        }
      }

      toast.innerHTML = `
        <span style="font-size: 24px;">💡</span>
        <div>
          <b>${coaching ? coaching.headline : 'Respira y observa tu cuaderno:'}</b>
          <div style="font-size: 12px;">${message}</div>
        </div>
      `;
      if (window.audioEngine && typeof window.audioEngine.playSequenceGentleError === 'function') {
        window.audioEngine.playSequenceGentleError();
      }
    }

    toast.classList.add('show');
    scheduleCoordinatorTimer(() => {
      if (toast) toast.classList.remove('show');
    }, 1800);
  }

  // Gestión de flujo tras evaluación:
  // - Ante un ERROR: permanecer en fase de corrección (STATES.RECALL) sin vaciar las casillas ni cerrar el cuaderno,
  //   incluso después de 1.5s, para que el niño pueda corregir casillas individuales o pulsar Repetir.
  // - Ante un ACIERTO parcial de nivel: confirmar brevemente y regresar al sendero 2.5D.
  if (animalsGame) {
    if (trialResult.isSuccess) {
      if (activeChallengeEncounter) {
        activeChallengeEncounter.completed = true;
        activeChallengeEncounter = null;
      }
      if (!isAutomatedTest() && animalsGame.roundsWon < animalsGame.roundsGoal) {
        animalsGame._cancelAllTimers();
        scheduleCoordinatorTimer(() => {
          if (!animalsGame || animalsGame.isDestroyed || animalsGame.isPaused) return;
          returnToTrailFromRecall();
          updateRadioTransceiver(
            `🎖️ ¡Desafío superado (${animalsGame.roundsWon}/${animalsGame.roundsGoal})! Camina hacia otro hábitat para el siguiente registro.`,
            'celebrate'
          );
        }, 1250);
      }
    } else {
      animalsGame._cancelAllTimers();
      animalsGame.state = STATES.RECALL;
      const instructionEl = typeof document !== 'undefined' ? document.getElementById('hudAnimalsInstruction') : null;
      if (instructionEl) {
        instructionEl.innerHTML = '💡 <b>Corrección amable:</b> Ajusta las casillas marcadas o pulsa «Repetir» para volver a escuchar.';
      }
    }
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
  stopAllAnimalSounds();
  clearCoordinatorTimers();
  updateListeningSequenceBanner('hidden');
  isChallengeActive = false;

  if (window.audioEngine && typeof window.audioEngine.playVictoryFanfare === 'function') {
    window.audioEngine.playVictoryFanfare();
  }

  if (window.sessionState && typeof window.sessionState.recordAnimalLevelProgress === 'function') {
    window.sessionState.recordAnimalLevelProgress(level, score);
  }

  if (typeof document === 'undefined') return;
  const recallStage = document.getElementById('animalsRecallStage');
  if (recallStage) {
    recallStage.classList.remove('show');
    recallStage.style.display = 'none';
  }

  const modal = document.getElementById('modalAnimalsLevelComplete');
  const title = document.getElementById('animalsLevelCompleteTitle');
  const subtitle = document.getElementById('animalsLevelCompleteSubtitle');
  const scoreBadge = document.getElementById('animalsLevelCompleteScore');
  const spanBadge = document.getElementById('animalsLevelCompleteSpan');

  if (title) title.textContent = `¡Sector ${level} Completado!`;
  if (subtitle) subtitle.textContent = `¡Tu memoria bioacústica retuvo secuencias de ${span} cantos con gran calma!`;
  if (scoreBadge) scoreBadge.textContent = `${score} Pts`;
  if (spanBadge) spanBadge.textContent = `${span} Cantos`;

  if (typeof document.querySelectorAll === 'function') {
    document.querySelectorAll('.btn-lvl').forEach(btn => {
      btn.classList.toggle('active-lvl', Number(btn.dataset?.lvl) === level);
    });
  }

  if (modal) modal.classList.add('show');
}

function handleVictory({ totalScore, maxSpan }) {
  stopAllAnimalSounds();
  clearCoordinatorTimers();
  updateListeningSequenceBanner('hidden');
  isChallengeActive = false;

  if (window.audioEngine && typeof window.audioEngine.playVictoryFanfare === 'function') {
    window.audioEngine.playVictoryFanfare();
  }

  if (window.sessionState && typeof window.sessionState.recordGame2Completion === 'function') {
    window.sessionState.recordGame2Completion({
      score: totalScore,
      starsWon: 3,
      maxSpan: maxSpan,
      level: 3
    });
  }

  if (typeof document === 'undefined') return;
  const recallStage = document.getElementById('animalsRecallStage');
  if (recallStage) {
    recallStage.classList.remove('show');
    recallStage.style.display = 'none';
  }

  const modal = document.getElementById('modalAnimalsVictory');
  const scoreEl = document.getElementById('animalsVictoryScore');
  if (scoreEl) scoreEl.textContent = `${totalScore} Pts`;

  if (modal) modal.classList.add('show');
}

/**
 * Garantiza que todos los modales de Nivel, Victoria y Pausa tengan botones estándar
 * de "Continuar / Avanzar" y "Regresar / Volver / Salir" (Regla 3).
 */
function ensureStandardModalNavigationButtons() {
  if (typeof document === 'undefined' || typeof document.getElementById !== 'function' || typeof document.createElement !== 'function') return;

  // 1. Modal de Nivel Superado
  const lvlModal = document.getElementById('modalAnimalsLevelComplete');
  if (lvlModal && !document.getElementById('btnAnimalsLevelExitToMap')) {
    const card = lvlModal.querySelector ? lvlModal.querySelector('.modal-card') : null;
    const nextBtn = document.getElementById('btnAnimalsNextLevel') || document.getElementById('btnNextAnimalsLevel');
    if (card && nextBtn) {
      const navBar = document.createElement('div');
      navBar.className = 'station2-modal-nav-bar';
      const backBtn = document.createElement('button');
      backBtn.type = 'button';
      backBtn.id = 'btnAnimalsLevelExitToMap';
      backBtn.className = 'btn-nav-secondary';
      backBtn.textContent = '🌿 Volver al Sendero';
      backBtn.addEventListener('click', () => {
        lvlModal.classList.remove('show');
        returnToTrailFromRecall();
      });
      nextBtn.className = 'btn-nav-primary';
      navBar.appendChild(backBtn);
      navBar.appendChild(nextBtn);
      card.appendChild(navBar);
    }
  }

  // 2. Modal de Victoria
  const vicModal = document.getElementById('modalAnimalsVictory');
  if (vicModal && !document.getElementById('btnAnimalsVictoryStay')) {
    const card = vicModal.querySelector ? vicModal.querySelector('.modal-card') : null;
    const retBtn = document.getElementById('btnAnimalsVictoryReturn') || document.getElementById('btnAnimalsVictoryNext');
    if (card && retBtn) {
      const navBar = document.createElement('div');
      navBar.className = 'station2-modal-nav-bar';
      const stayBtn = document.createElement('button');
      stayBtn.type = 'button';
      stayBtn.id = 'btnAnimalsVictoryStay';
      stayBtn.className = 'btn-nav-secondary';
      stayBtn.textContent = '🌿 Seguir en el Sendero';
      stayBtn.addEventListener('click', () => {
        vicModal.classList.remove('show');
        returnToTrailFromRecall();
      });
      retBtn.className = 'btn-nav-primary';
      navBar.appendChild(stayBtn);
      navBar.appendChild(retBtn);
      card.appendChild(navBar);
    }
  }

  // 3. Modal de Pausa
  const pauseModal = document.getElementById('modalAnimalsPause');
  if (pauseModal && !document.getElementById('btnExitAnimalsPauseToMap')) {
    const card = pauseModal.querySelector ? pauseModal.querySelector('.modal-card') : null;
    const resumeBtn = document.getElementById('btnResumeAnimalsPause');
    if (card && resumeBtn) {
      const navBar = document.createElement('div');
      navBar.className = 'station2-modal-nav-bar';
      const exitBtn = document.createElement('button');
      exitBtn.type = 'button';
      exitBtn.id = 'btnExitAnimalsPauseToMap';
      exitBtn.className = 'btn-nav-secondary';
      exitBtn.textContent = '🗺️ Salir al Mapa';
      exitBtn.addEventListener('click', () => {
        pauseModal.classList.remove('show');
        stopAnimalsGameSession();
        if (extShowScreen) extShowScreen('screen-map');
      });
      resumeBtn.className = 'btn-nav-primary';
      navBar.appendChild(exitBtn);
      navBar.appendChild(resumeBtn);
      card.appendChild(navBar);
    }
  }
}

/**
 * Inicializa los controladores de interfaz y botones de la Estación 2.
 */
export function initAnimalsGameControls(options = {}) {
  initAnimalsCalibration(() => animalsGame, () => {
    if (!animalsGame) return;
    if (jungleCanvasEngine && typeof jungleCanvasEngine.setEnvironmentalWindBoost === 'function') {
      jungleCanvasEngine.setEnvironmentalWindBoost(animalsGame.levelConfig.environmentalDistractor);
    }
    updateHUD();
    if (typeof updateEncounterReplayBadge === 'function') updateEncounterReplayBadge();
  }, level => {
    if (!animalsGame) return;
    animalsGame.setLevel(level);
    if (animalsGame.isPaused) {
      resumeAnimalsGame();
      animalsGame.startRound();
    }
  });

  if (controlsInitialized) return;
  controlsInitialized = true;
  extShowScreen = options.showScreen || null;

  injectStation2Styles();

  if (typeof document === 'undefined') return;

  ensureVoluntaryChallengeModal();
  ensureStandardModalNavigationButtons();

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

  // Botón de Repetir Cantos (Scaffolding clínico: repite LA MISMA secuencia)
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
        isChallengeActive = true;
        const replayed = animalsGame.replaySequence();
        if (!replayed) {
          updateEncounterReplayBadge();
        }
      }
    });
  }

  // Botón Avanzar de Nivel en Modal de Nivel Completo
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
      returnToTrailFromRecall();
    });
  }

  // Botón Siguiente Estación en Modal de Victoria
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

  // Botones existentes en Cabaña con regla estricta attachCabinHoldToPlay
  if (typeof document.querySelectorAll === 'function') {
    const cabinListenBtns = document.querySelectorAll('.btn-cabin-listen');
    cabinListenBtns.forEach(btn => {
      const animalId = btn.getAttribute('data-animal');
      if (animalId) {
        attachCabinHoldToPlay(btn, animalId);
      }
    });
  }

  const btnCabinStart = document.getElementById('btnCabinStartTrail');
  const btnCloseCabin = document.getElementById('btnCloseAnimalsCabin');
  if (btnCabinStart) btnCabinStart.addEventListener('click', closeCabinAndEnterTrail);
  if (btnCloseCabin && btnCloseCabin !== btnCabinStart) btnCloseCabin.addEventListener('click', closeCabinAndEnterTrail);

  // Botón Reabrir Cabaña del Guía desde el HUD (abre siempre en Paso 1 o permite navegar 1 a 1)
  const btnOpenCabin = document.getElementById('btnOpenAnimalsCabin');
  if (btnOpenCabin) {
    btnOpenCabin.addEventListener('click', () => {
      openCabinModal(1);
    });
  }

  // Botón Confirmar Orden en el Cuaderno de Campo
  const btnConfirmOrder = document.getElementById('btnAnimalsConfirmOrder');
  if (btnConfirmOrder) {
    btnConfirmOrder.addEventListener('click', () => {
      if (currentEncounter) {
        evaluateEncounterOrder();
      } else if (animalsGame && animalsGame.state === STATES.RECALL && animalsGame.userSelection.length === animalsGame.levelConfig.span) {
        if (typeof animalsGame.confirmSelection === 'function') {
          animalsGame.confirmSelection();
        } else {
          animalsGame.submitSequence(animalsGame.userSelection);
        }
      }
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
      if (target && typeof target.closest === 'function' && (
        target.closest('button') ||
        target.closest('.modal-card') ||
        target.closest('.game-top-hud') ||
        target.closest('.recall-stage') ||
        target.closest('.modal-backdrop.show')
      )) {
        return;
      }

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
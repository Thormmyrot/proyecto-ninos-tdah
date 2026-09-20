/**
 * Neuroaventura: Main Student App Controller & Module Coordinator
 * Modulo ES nativo principal que orquesta navegacion, diario, calibracion y juego de ballenas.
 * Mantiene contratos explicitos y expone adaptadores transitorios documentados para compatibilidad.
 */

import {
  showScreen,
  bindAccessibleActivation,
  initScreenNavigation,
  initLoginScreen,
  initMapStations,
  refreshMapCircuit,
  showLockedStationModal,
  openStationPreview,
  closeLockedModal,
  onScreenChange
} from './navigation.js';

import {
  initWhaleGameControls,
  cleanupWhaleGameControls,
  startWhaleGameSession,
  stopWhaleGameSession,
  destroyWhaleGameSession,
  getWhaleGame,
  getWhaleGameQA,
  getSavedLevelPolaroids,
  clearStudentWhaleSession,
  pauseWhaleGame,
  resumeWhaleGame,
  openLevelSelectorModal,
  closeLevelSelectorModal,
  selectWhaleLevel,
  syncGameTimerWithConfig,
  handleWhaleGameTimeout,
  openPolaroidModal,
  closePolaroidModal,
  openWhaleVictoryModal
} from './whale_game_coordinator.js';

import {
  initAnimalsGameControls,
  startAnimalsGameSession,
  stopAnimalsGameSession,
  pauseAnimalsGame,
  resumeAnimalsGame,
  getAnimalsGame,
  getAnimalsGameQA
} from './animals_game_coordinator.js';

import {
  initRescueGameControls,
  startRescueGameSession,
  stopRescueGameSession,
  pauseRescueGame,
  resumeRescueGame,
  getRescueGame,
  getRescueGameQA
} from './rescue_game_coordinator.js';

import {
  initAquariumGameControls,
  startAquariumGameSession,
  stopAquariumGameSession,
  pauseAquariumGame,
  resumeAquariumGame,
  getAquariumGame,
  getAquariumGameQA
} from './aquarium_game_coordinator.js';

import {
  FIELD_JOURNAL_DATA,
  initFieldJournal,
  openFieldJournal,
  closeFieldJournal,
  renderFieldJournalTab,
  getActiveJournalLevel
} from './field_journal.js';

import {
  CALIB_PARAM_INFO,
  initCalibrationControls,
  openCalibrationModal,
  closeCalibrationModal,
  resetSupervisorGate,
  setCalibrationLevel,
  populateCalibrationForm,
  readCalibrationFormValues,
  getCalibSelectedLevel,
  formatMinutesSeconds
} from './calibration_controller.js';

import {
  initPlatformAdapter,
  getPlatformAdapter,
  isCapacitorNativePlatform as detectCapacitorNative,
  PlatformAdapter
} from './platform_adapter.js';

let isInitialized = false;

/**
 * Configura la cascada jerárquica de manejadores del botón Back.
 * Modales (prioridad 100) -> Juego / Pantallas (prioridad 50).
 */
function setupBackButtonCascade(platform) {
  // 1. Modales prioritarios (prioridad 100)
  platform.registerBackAction(() => {
    const modalCalibration = document.getElementById('modalCalibration');
    if (modalCalibration && modalCalibration.classList.contains('show')) {
      closeCalibrationModal();
      return true;
    }
    const modalSelectLevel = document.getElementById('modalSelectLevel');
    if (modalSelectLevel && modalSelectLevel.classList.contains('show')) {
      closeLevelSelectorModal();
      return true;
    }
    const modalLocked = document.getElementById('modalLocked');
    if (modalLocked && modalLocked.classList.contains('show')) {
      closeLockedModal();
      return true;
    }
    const modalPolaroid = document.getElementById('modalPolaroid');
    if (modalPolaroid && modalPolaroid.classList.contains('show')) {
      closePolaroidModal();
      return true;
    }
    const fieldJournalModal = document.getElementById('fieldJournalModal');
    if (fieldJournalModal && fieldJournalModal.classList.contains('show')) {
      closeFieldJournal();
      return true;
    }
    const modalWhaleVictory = document.getElementById('modalWhaleVictory');
    if (modalWhaleVictory && modalWhaleVictory.classList.contains('show')) {
      modalWhaleVictory.classList.remove('show');
      showScreen('screen-map');
      return true;
    }
    const modalLevelComplete = document.getElementById('modalLevelComplete');
    if (modalLevelComplete && modalLevelComplete.classList.contains('show')) {
      modalLevelComplete.classList.remove('show');
      showScreen('screen-map');
      return true;
    }
    const modalAnimalsVictory = document.getElementById('modalAnimalsVictory');
    if (modalAnimalsVictory && modalAnimalsVictory.classList.contains('show')) {
      modalAnimalsVictory.classList.remove('show');
      showScreen('screen-map');
      return true;
    }
    const modalAnimalsLevelComplete = document.getElementById('modalAnimalsLevelComplete');
    if (modalAnimalsLevelComplete && modalAnimalsLevelComplete.classList.contains('show')) {
      modalAnimalsLevelComplete.classList.remove('show');
      showScreen('screen-map');
      return true;
    }
    const modalAnimalsPause = document.getElementById('modalAnimalsPause');
    if (modalAnimalsPause && modalAnimalsPause.classList.contains('show')) {
      modalAnimalsPause.classList.remove('show');
      resumeAnimalsGame();
      return true;
    }
    const modalRescueVictory = document.getElementById('modalRescueVictory');
    if (modalRescueVictory && modalRescueVictory.classList.contains('show')) {
      modalRescueVictory.classList.remove('show');
      showScreen('screen-map');
      return true;
    }
    const modalRescueLevelComplete = document.getElementById('modalRescueLevelComplete');
    if (modalRescueLevelComplete && modalRescueLevelComplete.classList.contains('show')) {
      modalRescueLevelComplete.classList.remove('show');
      showScreen('screen-map');
      return true;
    }
    const modalRescuePause = document.getElementById('modalRescuePause');
    if (modalRescuePause && modalRescuePause.classList.contains('show')) {
      modalRescuePause.classList.remove('show');
      resumeRescueGame();
      return true;
    }
    const modalAquariumVictory = document.getElementById('modalAquariumVictory');
    if (modalAquariumVictory && modalAquariumVictory.classList.contains('show')) {
      modalAquariumVictory.classList.remove('show');
      showScreen('screen-map');
      return true;
    }
    const modalAquariumPhaseComplete = document.getElementById('modalAquariumPhaseComplete');
    if (modalAquariumPhaseComplete && modalAquariumPhaseComplete.classList.contains('show')) {
      modalAquariumPhaseComplete.classList.remove('show');
      showScreen('screen-map');
      return true;
    }
    const modalAquariumPause = document.getElementById('modalAquariumPause');
    if (modalAquariumPause && modalAquariumPause.classList.contains('show')) {
      modalAquariumPause.classList.remove('show');
      resumeAquariumGame();
      return true;
    }
    return false;
  }, 100);

  // 2. Pantallas de juego y navegación (prioridad 50)
  platform.registerBackAction(() => {
    const activeScreen = document.querySelector('.app-screen.active');
    const screenId = activeScreen ? activeScreen.id : null;

    if (screenId === 'screen-game-whale') {
      const pauseModal = document.getElementById('modalGamePause');
      if (pauseModal && pauseModal.classList.contains('show')) {
        pauseModal.classList.remove('show');
        const whale = getWhaleGame();
        if (whale) whale.stop();
        showScreen('screen-map');
        return true;
      }
      const whale = getWhaleGame();
      if (whale && whale.isRunning && !whale.isPaused) {
        pauseWhaleGame();
        return true;
      }
      showScreen('screen-map');
      return true;
    }

    if (screenId === 'screen-game-animals') {
      const pauseModal = document.getElementById('modalAnimalsPause');
      if (pauseModal && pauseModal.classList.contains('show')) {
        pauseModal.classList.remove('show');
        stopAnimalsGameSession();
        showScreen('screen-map');
        return true;
      }
      const animals = getAnimalsGame();
      if (animals && animals.isRunning && !animals.isPaused) {
        pauseAnimalsGame();
        return true;
      }
      stopAnimalsGameSession();
      showScreen('screen-map');
      return true;
    }

    if (screenId === 'screen-game-rescue') {
      const pauseModal = document.getElementById('modalRescuePause');
      if (pauseModal && pauseModal.classList.contains('show')) {
        pauseModal.classList.remove('show');
        stopRescueGameSession();
        showScreen('screen-map');
        return true;
      }
      const rescue = getRescueGame();
      if (rescue && rescue.isRunning && !rescue.isPaused) {
        pauseRescueGame();
        return true;
      }
      stopRescueGameSession();
      showScreen('screen-map');
      return true;
    }

    if (screenId === 'screen-game-aquarium') {
      const pauseModal = document.getElementById('modalAquariumPause');
      if (pauseModal && pauseModal.classList.contains('show')) {
        pauseModal.classList.remove('show');
        stopAquariumGameSession();
        showScreen('screen-map');
        return true;
      }
      const aquarium = getAquariumGame();
      if (aquarium && aquarium.isRunning && !aquarium.isPaused) {
        pauseAquariumGame();
        return true;
      }
      stopAquariumGameSession();
      showScreen('screen-map');
      return true;
    }

    if (screenId === 'screen-map') {
      showScreen('screen-login');
      return true;
    }

    if (screenId === 'screen-narrative') {
      showScreen('screen-login');
      return true;
    }

    if (screenId === 'screen-login') {
      showScreen('screen-splash');
      return true;
    }

    return false;
  }, 50);
}

/**
 * Gestiona la persistencia y restauración del estado transitorio del proceso
 * ante recreaciones de Activity en Android bajo presión de memoria.
 */
function setupProcessRecreation(platform) {
  const takeSnapshot = () => {
    const activeScreen = document.querySelector('.app-screen.active');
    const screenId = activeScreen ? activeScreen.id : 'screen-splash';
    const currentStudentId = (window.sessionState && window.sessionState.currentStudent)
      ? window.sessionState.currentStudent.id
      : null;
    const whale = getWhaleGame();
    platform.saveProcessState({
      screenId,
      studentId: currentStudentId,
      level: whale ? whale.currentLevel : 1,
      isGameActive: whale ? Boolean(whale.isRunning) : false
    });
  };

  platform.subscribeAppState(({ isActive }) => {
    if (!isActive) {
      takeSnapshot();
    }
  });

  if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    window.addEventListener('beforeunload', takeSnapshot);
  }

  // Restauración opcional en arranque si existe estado previo
  const restored = platform.restoreProcessState();
  if (restored && restored.studentId && window.sessionState) {
    window.sessionState.setStudent(restored.studentId);
    if (restored.screenId === 'screen-map' || restored.screenId === 'screen-narrative') {
      showScreen(restored.screenId);
    }
  }
}

/**
 * Orquestador principal de inicializacion. Protegido contra doble ejecucion.
 */
export function initApp() {
  if (isInitialized) {
    console.warn('[App] initApp ya fue ejecutado previamente; omitiendo doble inicialización.');
    return;
  }
  isInitialized = true;

  // 1. Inicializar adaptador de plataforma desacoplado (A-203)
  const platform = initPlatformAdapter();
  platform.lockLandscape();
  setupBackButtonCascade(platform);
  setupProcessRecreation(platform);

  // 2. Configurar enlace entre navegacion y ciclo de vida de componentes
  onScreenChange((screenId) => {
    if (screenId === 'screen-game-whale') {
      startWhaleGameSession();
    } else {
      stopWhaleGameSession();
      resetSupervisorGate();
    }

    if (screenId === 'screen-game-animals') {
      startAnimalsGameSession();
    } else {
      stopAnimalsGameSession();
    }

    if (screenId === 'screen-game-rescue') {
      startRescueGameSession();
    } else {
      stopRescueGameSession();
    }

    if (screenId === 'screen-game-aquarium') {
      startAquariumGameSession();
    } else {
      stopAquariumGameSession();
    }

    if (screenId === 'screen-map') {
      refreshMapCircuit();
    }
  });

  // 3. Inicializar subsistemas modulares
  initScreenNavigation();
  initLoginScreen({
    onStudentChange: () => {
      clearStudentWhaleSession();
    }
  });
  initMapStations();
  initWhaleGameControls({ showScreen });
  initAnimalsGameControls({ showScreen });
  initRescueGameControls({ showScreen });
  initAquariumGameControls({ showScreen });
  initFieldJournal({
    showScreen,
    getWhaleGame,
    getSavedLevelPolaroids
  });
  initCalibrationControls({
    getWhaleGame,
    syncGameTimerWithConfig
  });

  // 4. Registrar Service Worker en entornos seguros
  registerServiceWorker();

  // 5. Adaptadores transitorios globales documentados
  setupTransientGlobalAdapters();
}

/**
 * Detecta si la aplicación se ejecuta dentro del contenedor nativo de Capacitor.
 * En Capacitor, los assets de dist/ se sirven directamente desde el paquete local
 * de la APK/WebView con latencia cero y persistencia nativa, por lo que el Service Worker
 * no es requerido ni debe interferir con el WebViewAssetLoader.
 * @returns {boolean}
 */
function isCapacitorNativePlatform() {
  return detectCapacitorNative();
}

/**
 * Registro Seguro de Service Worker (PWA Offline).
 * Omite deliberadamente el registro en entornos Capacitor nativos para evitar conflictos de caché.
 */
export function registerServiceWorker() {
  if (isCapacitorNativePlatform()) {
    console.log('[Platform] Entorno nativo Capacitor detectado: assets empaquetados en APK; Service Worker no requerido.');
    return;
  }

  const isSecure = (typeof window !== 'undefined' && window.isSecureContext) ||
    (typeof location !== 'undefined' && (location.hostname === 'localhost' || location.hostname === '127.0.0.1'));
  if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator && isSecure) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js')
        .then((reg) => {
          console.log('[PWA] Service Worker registrado con éxito en scope:', reg.scope);
        })
        .catch((err) => {
          console.warn('[PWA] Registro de Service Worker no disponible:', err && err.message ? err.message : err);
        });
    });
  }
}

/**
 * Expone adaptadores en globalThis/window de forma deliberada y documentada.
 * Requerido para:
 * 1. Atributos inline del HTML preexistente (p.ej. onclick="showScreen('screen-login')").
 * 2. Pruebas E2E de integracion (p.ej. evaluacion de window.whaleGame.levelConfig.targetGoal).
 */
function setupTransientGlobalAdapters() {
  if (typeof window === 'undefined') return;

  window.showScreen = showScreen;
  window.closeLockedModal = closeLockedModal;
  window.closePolaroidModal = closePolaroidModal;
  window.openStationPreview = openStationPreview;
  window.openFieldJournal = openFieldJournal;
  window.closeFieldJournal = closeFieldJournal;
  window.openCalibrationModal = openCalibrationModal;
  window.closeCalibrationModal = closeCalibrationModal;
  window.pauseWhaleGame = pauseWhaleGame;
  window.resumeWhaleGame = resumeWhaleGame;
  window.openLevelSelectorModal = openLevelSelectorModal;
  window.closeLevelSelectorModal = closeLevelSelectorModal;
  window.selectWhaleLevel = selectWhaleLevel;
  window.resetSupervisorGate = resetSupervisorGate;
  window.initApp = initApp;

  // Acceso transitorio al motor para QA y compatibilidad
  window.getWhaleGame = getWhaleGame;
  window.getWhaleGameQA = getWhaleGameQA;
  try {
    Object.defineProperty(window, 'whaleGame', {
      get: () => getWhaleGame(),
      set: (val) => { /* compat */ },
      configurable: true
    });
  } catch (_e) {
    window.whaleGame = getWhaleGame();
  }

  // Estación 2: Selva de los Animales
  window.startAnimalsGameSession = startAnimalsGameSession;
  window.stopAnimalsGameSession = stopAnimalsGameSession;
  window.pauseAnimalsGame = pauseAnimalsGame;
  window.resumeAnimalsGame = resumeAnimalsGame;
  window.getAnimalsGame = getAnimalsGame;
  window.getAnimalsGameQA = getAnimalsGameQA;
  try {
    Object.defineProperty(window, 'animalsGame', {
      get: () => getAnimalsGame(),
      set: (val) => { /* compat */ },
      configurable: true
    });
  } catch (_e) {
    window.animalsGame = getAnimalsGame();
  }

  // Estación 3: Ruta de Rescate (Stop-Signal)
  window.startRescueGameSession = startRescueGameSession;
  window.stopRescueGameSession = stopRescueGameSession;
  window.pauseRescueGame = pauseRescueGame;
  window.resumeRescueGame = resumeRescueGame;
  window.getRescueGame = getRescueGame;
  window.getRescueGameQA = getRescueGameQA;
  try {
    Object.defineProperty(window, 'rescueGame', {
      get: () => getRescueGame(),
      set: (val) => { /* compat */ },
      configurable: true
    });
  } catch (_e) {
    window.rescueGame = getRescueGame();
  }

  // Estación 4: Acuario Marino (Memoria de Trabajo y Updating)
  window.startAquariumGameSession = startAquariumGameSession;
  window.stopAquariumGameSession = stopAquariumGameSession;
  window.pauseAquariumGame = pauseAquariumGame;
  window.resumeAquariumGame = resumeAquariumGame;
  window.getAquariumGame = getAquariumGame;
  window.getAquariumGameQA = getAquariumGameQA;
  try {
    Object.defineProperty(window, 'aquariumGame', {
      get: () => getAquariumGame(),
      set: (val) => { /* compat */ },
      configurable: true
    });
  } catch (_e) {
    window.aquariumGame = getAquariumGame();
  }
}

// Disparador de arranque seguro respetando el ciclo de vida del DOM
if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initApp);
  } else {
    initApp();
  }
}

// Re-exportar contratos modulares para pruebas y consumo externo
export {
  showScreen,
  bindAccessibleActivation,
  refreshMapCircuit,
  showLockedStationModal,
  openStationPreview,
  closeLockedModal,
  initWhaleGameControls,
  cleanupWhaleGameControls,
  startWhaleGameSession,
  stopWhaleGameSession,
  destroyWhaleGameSession,
  getWhaleGame,
  getWhaleGameQA,
  getSavedLevelPolaroids,
  clearStudentWhaleSession,
  pauseWhaleGame,
  resumeWhaleGame,
  openLevelSelectorModal,
  closeLevelSelectorModal,
  selectWhaleLevel,
  syncGameTimerWithConfig,
  handleWhaleGameTimeout,
  openPolaroidModal,
  closePolaroidModal,
  openWhaleVictoryModal,
  initAnimalsGameControls,
  startAnimalsGameSession,
  stopAnimalsGameSession,
  pauseAnimalsGame,
  resumeAnimalsGame,
  getAnimalsGame,
  getAnimalsGameQA,
  initRescueGameControls,
  startRescueGameSession,
  stopRescueGameSession,
  pauseRescueGame,
  resumeRescueGame,
  getRescueGame,
  getRescueGameQA,
  initAquariumGameControls,
  startAquariumGameSession,
  stopAquariumGameSession,
  pauseAquariumGame,
  resumeAquariumGame,
  getAquariumGame,
  getAquariumGameQA,
  FIELD_JOURNAL_DATA,
  initFieldJournal,
  openFieldJournal,
  closeFieldJournal,
  renderFieldJournalTab,
  getActiveJournalLevel,
  CALIB_PARAM_INFO,
  initCalibrationControls,
  openCalibrationModal,
  closeCalibrationModal,
  resetSupervisorGate,
  setCalibrationLevel,
  populateCalibrationForm,
  readCalibrationFormValues,
  getCalibSelectedLevel,
  formatMinutesSeconds,
  PlatformAdapter,
  initPlatformAdapter,
  getPlatformAdapter,
  isCapacitorNativePlatform
};

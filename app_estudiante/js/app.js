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
  startWhaleGameSession,
  stopWhaleGameSession,
  getWhaleGame,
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
  setCalibrationLevel,
  populateCalibrationForm,
  readCalibrationFormValues,
  getCalibSelectedLevel,
  formatMinutesSeconds
} from './calibration_controller.js';

let isInitialized = false;

/**
 * Orquestador principal de inicializacion. Protegido contra doble ejecucion.
 */
export function initApp() {
  if (isInitialized) {
    console.warn('[App] initApp ya fue ejecutado previamente; omitiendo doble inicialización.');
    return;
  }
  isInitialized = true;

  // 1. Configurar enlace entre navegacion y ciclo de vida de componentes
  onScreenChange((screenId) => {
    if (screenId === 'screen-game-whale') {
      startWhaleGameSession();
    } else {
      stopWhaleGameSession();
    }

    if (screenId === 'screen-map') {
      refreshMapCircuit();
    }
  });

  // 2. Inicializar subsistemas modulares
  initScreenNavigation();
  initLoginScreen({
    onStudentChange: () => {
      clearStudentWhaleSession();
    }
  });
  initMapStations();
  initWhaleGameControls({ showScreen });
  initFieldJournal({
    showScreen,
    getWhaleGame,
    getSavedLevelPolaroids
  });
  initCalibrationControls({
    getWhaleGame,
    syncGameTimerWithConfig
  });

  // 3. Registrar Service Worker en entornos seguros
  registerServiceWorker();

  // 4. Adaptadores transitorios globales documentados
  setupTransientGlobalAdapters();
}

/**
 * Registro Seguro de Service Worker (PWA Offline / Capacitor Web Foundation).
 */
export function registerServiceWorker() {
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
  window.initApp = initApp;

  // Acceso transitorio al motor para QA y compatibilidad
  window.getWhaleGame = getWhaleGame;
  try {
    Object.defineProperty(window, 'whaleGame', {
      get: () => getWhaleGame(),
      set: (val) => { /* compat */ },
      configurable: true
    });
  } catch (_e) {
    window.whaleGame = getWhaleGame();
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
  startWhaleGameSession,
  stopWhaleGameSession,
  getWhaleGame,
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
  setCalibrationLevel,
  populateCalibrationForm,
  readCalibrationFormValues,
  getCalibSelectedLevel,
  formatMinutesSeconds
};

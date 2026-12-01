/**
 * Neuroaventura: Main Student App Controller & Module Coordinator
 * Modulo ES nativo principal que orquesta navegacion, diario, Panel de ajuste y las 4 estaciones.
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
  ensurePanelAjustePasswordModal,
  requestPanelAjusteAccess,
  verifyPanelAjustePassword,
  PANEL_AJUSTE_PASSWORD
} from './panel_ajuste_gate.js';

import {
  initMetricsDashboard,
  openMetricsDashboard
} from './metrics_dashboard.js';

import {
  initPlatformAdapter,
  getPlatformAdapter,
  isCapacitorNativePlatform as detectCapacitorNative,
  PlatformAdapter
} from './platform_adapter.js';

import { teacherSyncClient } from './teacher_sync_client.js';
import { initIslandMap3D, islandMap3D } from './island_map_3d_renderer.js';

let isInitialized = false;

/**
 * Configura la cascada jerárquica de manejadores del botón Back.
 * Modales (prioridad 100) -> Juego / Pantallas (prioridad 50).
 */
function setupBackButtonCascade(platform) {
  platform.registerBackAction(() => {
    const modalTeacherSync = document.getElementById('modalTeacherSync');
    if (modalTeacherSync && modalTeacherSync.classList.contains('show')) {
      modalTeacherSync.classList.remove('show');
      return true;
    }
    const modalConfirmExit = document.getElementById('modalConfirmExitApp');
    if (modalConfirmExit && modalConfirmExit.classList.contains('show')) {
      modalConfirmExit.classList.remove('show');
      return true;
    }
    const modalMetricsDash = document.getElementById('modalMetricsDashboard');
    if (modalMetricsDash && modalMetricsDash.classList.contains('show')) {
      modalMetricsDash.classList.remove('show');
      return true;
    }
    const modalAdminGate = document.getElementById('modalAdminPasswordGate');
    if (modalAdminGate && (modalAdminGate.classList.contains('active') || modalAdminGate.classList.contains('show'))) {
      modalAdminGate.classList.remove('active', 'show');
      modalAdminGate.style.display = 'none';
      return true;
    }
    const modalAnimalsCalib = document.getElementById('modalAnimalsCalibrationPanel');
    if (modalAnimalsCalib && modalAnimalsCalib.classList.contains('show')) {
      modalAnimalsCalib.classList.remove('show');
      return true;
    }
    const modalRescueSettings = document.getElementById('modalRescueSettings');
    if (modalRescueSettings && modalRescueSettings.classList.contains('show')) {
      modalRescueSettings.classList.remove('show');
      return true;
    }
    const modalAquariumSettings = document.getElementById('modalAquariumSettings');
    if (modalAquariumSettings && modalAquariumSettings.classList.contains('show')) {
      modalAquariumSettings.classList.remove('show');
      return true;
    }
    const modalCalibration = document.getElementById('modalCalibrationPanel');
    if (modalCalibration && modalCalibration.classList.contains('show')) {
      closeCalibrationModal();
      return true;
    }
    const modalSelectLevel = document.getElementById('modalSelectLevel');
    if (modalSelectLevel && modalSelectLevel.classList.contains('show')) {
      closeLevelSelectorModal();
      return true;
    }
    const modalLocked = document.getElementById('modalLockedStation');
    if (modalLocked && modalLocked.classList.contains('show')) {
      closeLockedModal();
      return true;
    }
    const modalPolaroid = document.getElementById('modalPolaroidReveal');
    if (modalPolaroid && modalPolaroid.classList.contains('show')) {
      closePolaroidModal();
      return true;
    }
    const fieldJournalModal = document.getElementById('modalFieldJournal');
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
    const modalRescueTimeout = document.getElementById('modalRescueTimeout');
    if (modalRescueTimeout && modalRescueTimeout.classList.contains('active')) {
      modalRescueTimeout.classList.remove('active');
      showScreen('screen-map');
      return true;
    }
    const modalRescueVictory = document.getElementById('modalRescueVictory');
    if (modalRescueVictory && (modalRescueVictory.classList.contains('show') || modalRescueVictory.classList.contains('active'))) {
      modalRescueVictory.classList.remove('show', 'active');
      showScreen('screen-map');
      return true;
    }
    const modalRescueLevelComplete = document.getElementById('modalRescueLevelComplete');
    if (modalRescueLevelComplete && (modalRescueLevelComplete.classList.contains('show') || modalRescueLevelComplete.classList.contains('active'))) {
      modalRescueLevelComplete.classList.remove('show', 'active');
      showScreen('screen-map');
      return true;
    }
    const modalRescuePause = document.getElementById('modalRescuePause');
    if (modalRescuePause && (modalRescuePause.classList.contains('show') || modalRescuePause.classList.contains('active'))) {
      modalRescuePause.classList.remove('show', 'active');
      resumeRescueGame();
      return true;
    }
    const modalAquariumVictory = document.getElementById('modalAquariumVictory');
    if (modalAquariumVictory && (modalAquariumVictory.classList.contains('show') || modalAquariumVictory.classList.contains('active'))) {
      modalAquariumVictory.classList.remove('show', 'active');
      showScreen('screen-map');
      return true;
    }
    const modalAquariumPhaseComplete = document.getElementById('modalAquariumPhaseComplete');
    if (modalAquariumPhaseComplete && (modalAquariumPhaseComplete.classList.contains('show') || modalAquariumPhaseComplete.classList.contains('active'))) {
      modalAquariumPhaseComplete.classList.remove('show', 'active');
      showScreen('screen-map');
      return true;
    }
    const modalAquariumPause = document.getElementById('modalAquariumPause');
    if (modalAquariumPause && (modalAquariumPause.classList.contains('show') || modalAquariumPause.classList.contains('active'))) {
      modalAquariumPause.classList.remove('show', 'active');
      resumeAquariumGame();
      return true;
    }
    return false;
  }, 100);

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
      if (pauseModal && (pauseModal.classList.contains('show') || pauseModal.classList.contains('active'))) {
        pauseModal.classList.remove('show', 'active');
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
      if (pauseModal && (pauseModal.classList.contains('show') || pauseModal.classList.contains('active'))) {
        pauseModal.classList.remove('show', 'active');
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
      showScreen('screen-splash');
      return true;
    }

    if (screenId === 'screen-narrative') {
      showScreen('screen-map');
      return true;
    }

    if (screenId === 'screen-login') {
      if (window.sessionState?.hasRegisteredDeviceUser?.()) {
        showScreen('screen-map');
      } else {
        showScreen('screen-splash');
      }
      return true;
    }

    if (screenId === 'screen-splash') {
      const exitModal = document.getElementById('modalConfirmExitApp');
      if (exitModal) {
        teacherSyncClient.discoverTeacher();
        exitModal.classList.add('show');
        return true;
      }
    }

    return false;
  }, 50);

  const btnCancelExit = document.getElementById('btnCancelExitApp');
  if (btnCancelExit && !btnCancelExit.__boundExit) {
    btnCancelExit.__boundExit = true;
    btnCancelExit.addEventListener('click', () => {
      document.getElementById('modalConfirmExitApp')?.classList.remove('show');
    });
  }
  const btnConfirmExit = document.getElementById('btnConfirmExitApp');
  if (btnConfirmExit && !btnConfirmExit.__boundExit) {
    btnConfirmExit.__boundExit = true;
    btnConfirmExit.addEventListener('click', () => {
      document.getElementById('modalConfirmExitApp')?.classList.remove('show');
      if (typeof platform.exitApplication === 'function') {
        platform.exitApplication();
      }
    });
  }
}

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

  const restored = platform.restoreProcessState();
  if (restored && restored.studentId && window.sessionState) {
    const isDeviceUser = window.sessionState.hasRegisteredDeviceUser?.()
      && window.sessionState.getDeviceUsers?.().some((u) => u.id === restored.studentId);
    if (isDeviceUser) {
      window.sessionState.setStudent(restored.studentId);
    }
    if (restored.screenId === 'screen-map' || restored.screenId === 'screen-narrative') {
      showScreen(restored.screenId);
    }
  }
}

export function initApp() {
  if (isInitialized) {
    console.warn('[App] initApp ya fue ejecutado previamente; omitiendo doble inicialización.');
    return;
  }
  isInitialized = true;

  const platform = initPlatformAdapter();
  platform.lockLandscape();
  setupBackButtonCascade(platform);
  setupProcessRecreation(platform);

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
    islandMap3D.syncScreen(screenId);
  });

  initScreenNavigation();
  initIslandMap3D();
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
  initMetricsDashboard();
  initTeacherSyncUI();

  registerServiceWorker();
  setupTransientGlobalAdapters();
}

function initTeacherSyncUI() {
  if (typeof document === 'undefined') return;

  const renderSyncStatus = (st) => {
    document.querySelectorAll('[data-teacher-sync-btn]').forEach((btn) => {
      const dot = btn.querySelector('.teacher-sync-dot');
      const lbl = btn.querySelector('.teacher-sync-label');
      if (dot) {
        dot.textContent = st.sending ? '⏳' : (st.connected ? '🟢' : (st.checking ? '🟡' : '⚪'));
      }
      if (lbl) {
        if (st.sending) lbl.textContent = 'Enviando…';
        else if (st.connected) lbl.textContent = `Enviar al Docente (${st.ip || 'Red'})`;
        else lbl.textContent = '📡 Enviar al Docente';
      }
    });

    const exitBadge = document.getElementById('exitSyncStatusBadge');
    if (exitBadge) {
      if (st.connected) {
        exitBadge.style.background = '#d1fae5';
        exitBadge.style.color = '#065f46';
        exitBadge.textContent = `🟢 Conectado con ${st.teacherName || 'Docente'} (${st.ip})`;
      } else if (st.checking) {
        exitBadge.style.background = '#fef3c7';
        exitBadge.style.color = '#92400e';
        exitBadge.textContent = '🟡 Buscando dispositivo del docente en la red…';
      } else {
        exitBadge.style.background = '#f1f5f9';
        exitBadge.style.color = '#475569';
        exitBadge.textContent = '⚪ Conéctate al Hotspot o Wi-Fi del docente para enviar';
      }
    }

    const modalState = document.getElementById('teacherSyncModalState');
    if (modalState) {
      if (st.connected) {
        modalState.style.background = '#d1fae5';
        modalState.style.color = '#065f46';
        modalState.textContent = `🟢 Listo para enviar a ${st.teacherName || 'Docente'} (${st.ip}:${st.port})`;
      } else if (st.checking) {
        modalState.style.background = '#fef3c7';
        modalState.style.color = '#92400e';
        modalState.textContent = '🟡 Buscando dispositivo del docente…';
      } else {
        modalState.style.background = '#fee2e2';
        modalState.style.color = '#991b1b';
        modalState.textContent = '⚪ No se detectó automáticamente al docente en la red actual.';
      }
    }
  };

  teacherSyncClient.subscribe(renderSyncStatus);
  renderSyncStatus(teacherSyncClient.getStatus());

  const showFeedback = (elId, ok, msg) => {
    const el = document.getElementById(elId);
    if (!el) return;
    el.style.display = 'block';
    el.style.background = ok ? '#d1fae5' : '#fee2e2';
    el.style.color = ok ? '#065f46' : '#991b1b';
    el.textContent = msg;
  };

  const openSyncModal = async () => {
    const modal = document.getElementById('modalTeacherSync');
    if (!modal) return;
    const ipInput = document.getElementById('inputManualTeacherIp');
    if (ipInput && !ipInput.value) {
      ipInput.value = teacherSyncClient.getSavedTeacherIp() || '';
    }
    const fb = document.getElementById('teacherSyncModalFeedback');
    if (fb) fb.style.display = 'none';
    modal.classList.add('show');
    await teacherSyncClient.discoverTeacher();
  };

  document.querySelectorAll('[data-teacher-sync-btn]').forEach((btn) => {
    if (btn.__boundTeacherSync) return;
    btn.__boundTeacherSync = true;
    btn.addEventListener('click', async () => {
      const st = teacherSyncClient.getStatus();
      if (!st.connected) {
        await openSyncModal();
        return;
      }
      const res = await teacherSyncClient.sendProgressToTeacher();
      const modal = document.getElementById('modalTeacherSync');
      if (modal) modal.classList.add('show');
      if (res.ok) {
        if (window.audioEngine?.playButtonTap) window.audioEngine.playButtonTap();
        showFeedback('teacherSyncModalFeedback', true, `✅ Progreso enviado al docente (${res.sessionsCount} sesiones, ${res.eventsCount} registros).`);
      } else {
        showFeedback('teacherSyncModalFeedback', false, `⚠️ ${res.error || 'No se pudo enviar.'}`);
      }
    });
  });

  document.getElementById('btnSplashExitApp')?.addEventListener('click', () => {
    const exitModal = document.getElementById('modalConfirmExitApp');
    if (exitModal) {
      const fb = document.getElementById('exitSyncFeedback');
      if (fb) fb.style.display = 'none';
      teacherSyncClient.discoverTeacher();
      exitModal.classList.add('show');
    }
  });

  document.getElementById('btnSendProgressFromExit')?.addEventListener('click', async () => {
    const res = await teacherSyncClient.sendProgressToTeacher();
    if (res.ok) {
      if (window.audioEngine?.playButtonTap) window.audioEngine.playButtonTap();
      showFeedback('exitSyncFeedback', true, `✅ Progreso enviado a ${res.teacherName} (${res.sessionsCount} sesiones, ${res.eventsCount} registros).`);
    } else {
      showFeedback('exitSyncFeedback', false, `⚠️ ${res.error || 'Verifica la conexión con el docente.'}`);
    }
  });

  document.getElementById('btnCloseTeacherSyncModal')?.addEventListener('click', () => {
    document.getElementById('modalTeacherSync')?.classList.remove('show');
  });

  document.getElementById('btnRetryTeacherDiscover')?.addEventListener('click', async () => {
    const manualIp = document.getElementById('inputManualTeacherIp')?.value?.trim() || null;
    const st = await teacherSyncClient.discoverTeacher({ manualIp });
    if (st.connected) {
      showFeedback('teacherSyncModalFeedback', true, `🟢 Docente encontrado en ${st.ip}:${st.port}`);
    } else {
      showFeedback('teacherSyncModalFeedback', false, 'No se encontró respuesta. Verifica que el Hotspot/Wi-Fi y la App Docente estén activos.');
    }
  });

  document.getElementById('btnSendTeacherSyncNow')?.addEventListener('click', async () => {
    const manualIp = document.getElementById('inputManualTeacherIp')?.value?.trim() || null;
    const res = await teacherSyncClient.sendProgressToTeacher({ manualIp });
    if (res.ok) {
      if (window.audioEngine?.playButtonTap) window.audioEngine.playButtonTap();
      showFeedback('teacherSyncModalFeedback', true, `✅ Progreso enviado al docente (${res.sessionsCount} sesiones, ${res.eventsCount} registros).`);
    } else {
      showFeedback('teacherSyncModalFeedback', false, `⚠️ ${res.error || 'No se pudo enviar.'}`);
    }
  });

  teacherSyncClient.startAutoDiscovery(20000);
}

function isCapacitorNativePlatform() {
  return detectCapacitorNative();
}

export function registerServiceWorker() {
  if (isCapacitorNativePlatform()) {
    console.log('[Platform] Entorno nativo Capacitor detectado: assets empaquetados en APK; Service Worker no requerido.');
    return;
  }

  const isSecure = (typeof window !== 'undefined' && window.isSecureContext) ||
    (typeof location !== 'undefined' && (location.hostname === 'localhost' || location.hostname === '127.0.0.1'));
  if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator && isSecure) {
    window.addEventListener('load', () => {
      setTimeout(() => {
        navigator.serviceWorker.register('./sw.js')
          .then((reg) => {
            console.log('[PWA] Service Worker registrado con éxito en scope:', reg.scope);
          })
          .catch((err) => {
            console.warn('[PWA] Registro de Service Worker no disponible:', err && err.message ? err.message : err);
          });
      }, 1500);
    });
  }
}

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
  window.requestPanelAjusteAccess = requestPanelAjusteAccess;
  window.verifyPanelAjustePassword = verifyPanelAjustePassword;
  window.PANEL_AJUSTE_PASSWORD = PANEL_AJUSTE_PASSWORD;
  window.teacherSyncClient = teacherSyncClient;
  window.initApp = initApp;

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

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initApp);
  } else {
    initApp();
  }
}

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
  requestPanelAjusteAccess,
  verifyPanelAjustePassword,
  PANEL_AJUSTE_PASSWORD,
  PlatformAdapter,
  initPlatformAdapter,
  getPlatformAdapter,
  isCapacitorNativePlatform
};

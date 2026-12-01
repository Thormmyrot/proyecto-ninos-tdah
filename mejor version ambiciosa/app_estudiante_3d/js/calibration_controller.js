/**
 * Neuroaventura: Calibration & Supervisor Controller (Panel de ajuste - Estación 1 y Portal Supervisor)
 * Modulo ES nativo para el Panel de ajuste (protegido por contraseña "admin1234"),
 * ajuste de parametros en vivo, temporizadores y sincronizacion con App Dashboard.
 */

import { requestPanelAjusteAccess } from './panel_ajuste_gate.js';
import { WHALE_LEVELS } from './whale_canvas_engine.js';
import {
  mountDifficultyModeControl,
  buildStation1PresetForMode,
  recordDifficultyAuditEvent
} from './difficulty_profiles.js';

const WHALE_TUNING_KEY = 'neuroaventura_whale_tuning';

function readStoredWhaleTuning() {
  try {
    const raw = localStorage.getItem(WHALE_TUNING_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch (_) {
    return {};
  }
}

function writeStoredWhaleTuning(map) {
  try {
    localStorage.setItem(WHALE_TUNING_KEY, JSON.stringify(map || {}));
    return true;
  } catch (_) {
    return false;
  }
}

export function formatMinutesSeconds(sec) {
  const s = parseInt(sec, 10) || 0;
  const m = Math.floor(s / 60);
  const rem = String(s % 60).padStart(2, '0');
  return `${m}:${rem} (${s}s)`;
}

export const CALIB_PARAM_INFO = {
  whaleIntervalMin: {
    title: 'Frecuencia Mínima de Ballena (s)',
    desc: 'Tiempo mínimo de espera (ISI) entre la inmersión de una ballena y la alerta de la siguiente.',
    up: '▲ Al subir: Esperas más largas entre estímulos; da descansos al niño y un ritmo más pausado.',
    down: '▼ Al bajar: Las ballenas emergen casi sin pausa (hasta cada 0.5s); máxima demanda de alerta fásica continua.'
  },
  whaleIntervalMax: {
    title: 'Frecuencia Máxima de Ballena (s)',
    desc: 'Límite superior del tiempo aleatorio de espera entre apariciones de ballenas.',
    up: '▲ Al subir: Gran variabilidad e incertidumbre temporal, evaluando paciencia y atención sostenida.',
    down: '▼ Al bajar: Cadencia constante y predecible de apariciones.'
  },
  whaleDuration: {
    title: 'Tiempo de Exposición en Pantalla (s)',
    desc: 'Ventana temporal durante la cual la ballena permanece visible fuera del agua antes de sumergirse.',
    up: '▲ Al subir: La ballena se queda hasta 6.0s en superficie; da tiempo suficiente para apuntar con calma.',
    down: '▼ Al bajar: Asomos relámpago (hasta 0.6s); exige reflejos rápidos y tiempo de reacción visual-motor inmediato.'
  },
  whaleScale: {
    title: 'Tamaño Visual de Ballena',
    desc: 'Multiplicador de escala del cuerpo y área táctil del cetáceo en pantalla.',
    up: '▲ Al subir: Ballena enorme (hasta 2.5x); blanco visual muy prominente y fácil de acertar.',
    down: '▼ Al bajar: Ballena diminuta (hasta 0.25x); objetivo pequeño que exige alta agudeza visual y motricidad fina.'
  },
  whaleZMin: {
    title: 'Distancia Mínima Z (Horizonte Lejano)',
    desc: 'Plano de profundidad más alejado en el que puede emerger la ballena.',
    up: '▲ Al subir: No aparece en el horizonte lejano; se acerca a la nave.',
    down: '▼ Al bajar: Aparece en la línea del horizonte entre bruma marina y olas tenues.'
  },
  whaleZMax: {
    title: 'Distancia Máxima Z (Proa Cercana)',
    desc: 'Plano de profundidad más próximo a la cubierta del barco.',
    up: '▲ Al subir: Emerge muy cerca de la proa con salpicaduras masivas en lente y gran tamaño.',
    down: '▼ Al bajar: Se mantiene a distancia media sin acercarse demasiado a la nave.'
  },
  targetGoal: {
    title: 'Fotos Meta para Completar Nivel',
    desc: 'Cantidad de fotografías válidas requeridas para superar el nivel y obtener el sello de oro.',
    up: '▲ Al subir: Misión prolongada (hasta 30 fotos); mide resistencia a la fatiga atencional.',
    down: '▼ Al bajar: Misión rápida y corta (3 a 5 fotos); ideal para sesiones breves o niños con baja tolerancia a la espera.'
  },
  speciesSelector: {
    title: 'Especies Activas en el Nivel',
    desc: 'Selecciona libremente qué tipos de fauna distraen en este nivel.',
    up: '▲ Con más especies: Mayor variedad de estímulos sensoriales (aves aéreas, reptiles, peces y cetáceos).',
    down: '▼ Con menos especies: Entorno más uniforme y predecible con un solo tipo de distractor.'
  },
  distractorInterval: {
    title: 'Intervalo entre Distractores (s)',
    desc: 'Cadencia de tiempo con la que cruzan animales protegidos que NO deben ser fotografiados.',
    up: '▲ Al subir: Pocos distractores cruzando la pantalla; aguas despejadas.',
    down: '▼ Al bajar: Lluvia continua de distractores (hasta cada 0.3s); máxima sobrecarga de control inhibitorio (No-Go).'
  },
  maxDistractors: {
    title: 'Máximo de Distractores Simultáneos',
    desc: 'Límite de animales no objetivo presentes al mismo tiempo en el campo visual.',
    up: '▲ Al subir: Hasta 20 animales concurrentes; genera caos visual para evaluar atención selectiva.',
    down: '▼ Al bajar (0): Ningún animal distractor; el niño solo debe reaccionar a la ballena.'
  },
  actorSpeed: {
    title: 'Velocidad de Nado y Vuelo',
    desc: 'Multiplicador de velocidad de desplazamiento de toda la fauna marina y aérea de Galápagos.',
    up: '▲ Al subir: Animales cruzan como ráfagas (hasta 3.5x); el movimiento rápido induce pulsaciones impulsivas por error.',
    down: '▼ Al bajar: Movimientos lentos y pausados (hasta 0.4x); fácil discriminación y seguimiento ocular.'
  },
  penaltyPoints: {
    title: 'Penalización por Error No-Go',
    desc: 'Puntos que se restan del marcador al disparar por error a un animal protegido.',
    up: '▲ Al subir: Castigo severo (hasta -10 pts); fuerza al niño a frenar la impulsividad motora antes de tocar.',
    down: '▼ Al bajar (0 pts): Sin penalización; exploración libre sin frustración para niños con ansiedad ante el error.'
  },
  scaleTurtle: {
    title: 'Tamaño de Tortuga Carey',
    desc: 'Escala visual de la tortuga nadando en la superficie.',
    up: '▲ Al subir: Tortuga grande; fácil de identificar su caparazón miel.',
    down: '▼ Al bajar: Tortuga pequeña; su silueta lejana puede confundirse con el lomo de la ballena.'
  },
  scaleIguana: {
    title: 'Tamaño de Iguana Marina',
    desc: 'Escala visual de la iguana negra ondulando en el agua o en las rocas.',
    up: '▲ Al subir: Silueta oscura y cresta dorsal claramente visibles.',
    down: '▼ Al bajar: Pequeña ondulación que puede inducir clics erróneos al confundirla con olas oscuras.'
  },
  scaleBooby: {
    title: 'Tamaño de Piquero Patas Azules',
    desc: 'Escala visual de las aves marinas volando en formación.',
    up: '▲ Al subir: Aves muy grandes en el cielo.',
    down: '▼ Al bajar: Aves pequeñas que cruzan a lo lejos.'
  },
  scaleCrab: {
    title: 'Tamaño de Cangrejo Sally Lightfoot',
    desc: 'Escala del cangrejo rojo caminando en las rocas basálticas.',
    up: '▲ Al subir: Mancha roja prominente en el arrecife inferior.',
    down: '▼ Al bajar: Punto rojizo pequeño en las rocas.'
  },
  birdFlockSize: {
    title: 'Aves por Bandada',
    desc: 'Cantidad de piqueros que sobrevuelan sincronizados en formación V.',
    up: '▲ Al subir: Bandadas densas de hasta 8 aves; genera estímulos dinámicos continuos en el cielo.',
    down: '▼ Al bajar: Vuelos individuales o en parejas.'
  },
  birdAltMin: {
    title: 'Altitud Mínima de Vuelo (% cielo)',
    desc: 'Punto más bajo donde pueden volar las aves sobre el horizonte.',
    up: '▲ Al subir: Vuelan más alto cerca de las nubes.',
    down: '▼ Al bajar: Vuelan a ras de agua, cruzándose directamente en la línea de visión de las ballenas.'
  },
  birdAltMax: {
    title: 'Altitud Máxima de Vuelo (% cielo)',
    desc: 'Límite superior del cielo por donde cruzan las aves.',
    up: '▲ Al subir: Ocupan todo el campo visual superior hasta el cenit.',
    down: '▼ Al bajar: Vuelo concentrado cerca de la línea del horizonte.'
  },
  birdZRange: {
    title: 'Profundidad Z de las Aves',
    desc: 'Distancia relativa del vuelo respecto a la embarcación.',
    up: '▲ Al subir: Vuelo muy cercano a la proa con alas nítidas y veloces.',
    down: '▼ Al bajar: Vuelo lejano cerca de las montañas del archipiélago.'
  },
  waveSpeed: {
    title: 'Velocidad y Marejada Marina',
    desc: 'Velocidad de movimiento de las 8 capas de oleaje oceánico.',
    up: '▲ Al subir: Marejada intensa (hasta 3.5x); el oleaje agitado distrae y enmascara a las ballenas sumergidas.',
    down: '▼ Al bajar: Mar en calma como un espejo; facilita la detección inmediata de las siluetas.'
  },
  countdownEnabled: {
    title: 'Habilitar Cuenta Regresiva',
    desc: 'Controla si el nivel impone una cuenta regresiva con límite de tiempo o si se ejecuta en modo libre continuo.',
    up: '▲ Habilitada: Introduce presión temporal y exige control de impulsividad con límite de tiempo para alcanzar la meta de fotos.',
    down: '▼ Deshabilitada (Modo Libre): Elimina la ansiedad por tiempo. El estudiante puede jugar a su propio ritmo sin el estrés del cronómetro.'
  },
  countdownTime: {
    title: 'Duración de la Cuenta Regresiva (s)',
    desc: 'Tiempo total asignado al cronómetro para completar las fotos requeridas del nivel.',
    up: '▲ Al subir: Da más tiempo (hasta 10 minutos); calma la ansiedad y se adapta a niños con ritmo de procesamiento pausado.',
    down: '▼ Al bajar: Cronómetro corto (hasta 15s); exige agilidad psicomotora extrema y máxima concentración sostenida.'
  }
};

let calibSelectedLevel = 1;
let extGetWhaleGame = null;
let extSyncGameTimer = null;

export function getCalibSelectedLevel() {
  return calibSelectedLevel;
}

export function initCalibrationControls(options = {}) {
  extGetWhaleGame = options.getWhaleGame || (() => window.whaleGame);
  extSyncGameTimer = options.syncGameTimerWithConfig || (() => {});

  const btnOpen = document.getElementById('btnOpenCalibration');
  const btnClose = document.getElementById('btnCloseCalibration');
  const modal = document.getElementById('modalCalibrationPanel');

  if (btnOpen) {
    btnOpen.addEventListener('click', () => {
      const supPanel = document.getElementById('supervisorActionsPanel');
      if (supPanel && supPanel.classList.contains('unlocked')) {
        openCalibrationModal();
      } else {
        requestPanelAjusteAccess('Estación 1: Bahía de las Ballenas', () => {
          openCalibrationModal();
        });
      }
    });
  }

  // Acceso desde Portada (#btnSplashPanelAjuste) y Esquina del Mapa (#btnMapPanelAjuste)
  const btnSplashAjuste = document.getElementById('btnSplashPanelAjuste');
  if (btnSplashAjuste) {
    btnSplashAjuste.addEventListener('click', () => {
      requestPanelAjusteAccess('Portada Principal', () => {
        openCalibrationModal();
      });
    });
  }

  const btnMapAjuste = document.getElementById('btnMapPanelAjuste');
  if (btnMapAjuste) {
    btnMapAjuste.addEventListener('click', () => {
      requestPanelAjusteAccess('Mapa de la Isla', () => {
        openCalibrationModal();
      });
    });
  }

  // Botones del Hub en el Panel de ajuste para abrir ajustes de Estación 2, 3, 4 o desbloquear mapa
  document.getElementById('btnHubOpenAnimalsCalib')?.addEventListener('click', () => {
    closeCalibrationModal();
    if (typeof window.openAnimalsCalibrationModal === 'function') {
      window.openAnimalsCalibrationModal();
    } else {
      const m = document.getElementById('modalAnimalsCalibrationPanel');
      if (m) m.classList.add('show');
    }
  });

  document.getElementById('btnHubOpenRescueCalib')?.addEventListener('click', () => {
    closeCalibrationModal();
    if (typeof window.openRescueSettingsPanel === 'function') {
      window.openRescueSettingsPanel();
    } else {
      const m = document.getElementById('modalRescueSettings');
      if (m) m.classList.add('show');
    }
  });

  document.getElementById('btnHubOpenAquariumCalib')?.addEventListener('click', () => {
    closeCalibrationModal();
    if (typeof window.openAquariumSettingsModal === 'function') {
      window.openAquariumSettingsModal();
    } else {
      const m = document.getElementById('modalAquariumSettings');
      if (m) m.classList.add('show');
    }
  });

  document.getElementById('btnHubUnlockAllStations')?.addEventListener('click', () => {
    if (window.sessionState && typeof window.sessionState.unlockAllStations === 'function') {
      window.sessionState.unlockAllStations();
    }
    if (typeof window.refreshMapCircuit === 'function') {
      window.refreshMapCircuit();
    }
    if (window.audioEngine) window.audioEngine.playPositiveReward();
  });

  if (btnClose) {
    btnClose.addEventListener('click', () => {
      closeCalibrationModal();
    });
  }

  // Atajo de teclado: Tecla 'C' protegida por contraseña "admin1234"
  window.addEventListener('keydown', (e) => {
    if (e.code === 'KeyC' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) {
      const gameScreen = document.getElementById('screen-game-whale');
      if (gameScreen && gameScreen.classList.contains('active')) {
        if (modal && modal.classList.contains('show')) {
          closeCalibrationModal();
        } else {
          requestPanelAjusteAccess('Estación 1: Bahía de las Ballenas', () => {
            openCalibrationModal();
          });
        }
      }
    }
  });

  // Portal Panel de Ajuste General y Sincronización con App Dashboard
  const btnGate = document.getElementById('btnSupervisorGate');
  const actionsPanel = document.getElementById('supervisorActionsPanel');
  const gateText = document.getElementById('supervisorGateText');

  const downloadExport = async (format) => {
    const repository = window.StorageRepository;
    if (!repository || typeof repository.exportData !== 'function') {
      window.alert('No se pudo acceder al almacenamiento local.');
      return;
    }
    const result = await repository.exportData(format);
    if (!result.ok) {
      window.alert(result.error);
      return;
    }
    const blob = new Blob([result.content], { type: result.mime });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `neuroaventura-export-${new Date().toISOString().slice(0, 10)}.${format}`;
    document.body.appendChild(link);
    link.click();
    setTimeout(() => {
      URL.revokeObjectURL(link.href);
      link.remove();
    }, 1000);
  };

  document.getElementById('btnSyncDashboardCompanion')?.addEventListener('click', async () => {
    if (window.StorageRepository && typeof window.StorageRepository.shareOrDownloadDashboardSyncPackage === 'function') {
      await window.StorageRepository.shareOrDownloadDashboardSyncPackage();
    } else {
      await downloadExport('json');
    }
  });

  if (btnGate && actionsPanel) {
    const triggerUnlock = () => {
      btnGate.classList.remove('holding');
      actionsPanel.classList.add('unlocked');
      btnGate.style.display = 'none';
      if (window.audioEngine) window.audioEngine.playButtonTap();
    };

    btnGate.addEventListener('click', () => {
      requestPanelAjusteAccess('Panel de ajuste (Zona Docente)', () => {
        triggerUnlock();
      });
    });
  }

  // Selector rapido de nivel jugable para Estacion 1
  document.querySelectorAll('[data-station1-play-level]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const lvl = Math.max(1, Math.min(5, parseInt(btn.getAttribute('data-station1-play-level'), 10) || 1));
      window.sessionState?.setStationLastLevel?.(1, lvl);
      syncStation1LevelJumpUI(lvl);
      setCalibrationLevel(lvl);
      const isInWhaleScreen = document.getElementById('screen-game-whale')?.classList.contains('active');
      if (isInWhaleScreen && typeof window.selectWhaleLevel === 'function') {
        closeCalibrationModal();
        window.selectWhaleLevel(lvl);
      } else {
        const badge = document.getElementById('calibActiveLevelBadge');
        if (badge) badge.innerText = `🎯 Próximo inicio en Nivel ${lvl}`;
        if (window.audioEngine) window.audioEngine.playButtonTap();
      }
    });
  });

  // Pestanas de niveles 1 a 5
  const tabs = document.querySelectorAll('.calib-lvl-tab');
  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      const lvl = parseInt(tab.getAttribute('data-level'), 10);
      if (lvl && !isNaN(lvl)) {
        setCalibrationLevel(lvl);
      }
    });
  });

  // Popover explicativo interactivo
  const popover = document.getElementById('calibInfoPopover');
  const popoverTitle = document.getElementById('popoverTitle');
  const popoverDesc = document.getElementById('popoverDesc');
  const popoverUp = document.getElementById('popoverImpactUp');
  const popoverDown = document.getElementById('popoverImpactDown');
  const btnClosePop = document.getElementById('btnClosePopover');

  if (btnClosePop && popover) {
    btnClosePop.addEventListener('click', () => {
      popover.style.display = 'none';
      document.querySelectorAll('.calib-info-btn.active').forEach(b => b.classList.remove('active'));
    });
  }

  const showParamInfo = (paramKey, btnEl) => {
    if (!popover) return;
    const info = CALIB_PARAM_INFO[paramKey];
    if (!info) return;

    document.querySelectorAll('.calib-info-btn.active').forEach(b => b.classList.remove('active'));
    btnEl.classList.add('active');

    if (popoverTitle) popoverTitle.innerHTML = `ℹ️ ${info.title}`;
    if (popoverDesc) popoverDesc.innerText = info.desc;
    if (popoverUp) popoverUp.innerText = info.up;
    if (popoverDown) popoverDown.innerText = info.down;

    const btnRect = btnEl.getBoundingClientRect();
    const popW = 330;
    let left = btnRect.right + 10;
    if (left + popW > window.innerWidth - 20) {
      left = Math.max(10, btnRect.left - popW - 10);
    }
    let top = Math.min(window.innerHeight - 220, Math.max(20, btnRect.top - 20));

    popover.style.left = `${left}px`;
    popover.style.top = `${top}px`;
    popover.style.display = 'block';
  };

  document.querySelectorAll('.calib-info-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const param = btn.getAttribute('data-param');
      if (popover && popover.style.display === 'block && btn.classList.contains("active")') {
        popover.style.display = 'none';
        btn.classList.remove('active');
      } else {
        showParamInfo(param, btn);
      }
    });
  });

  document.addEventListener('click', (e) => {
    if (popover && popover.style.display === 'block') {
      if (!popover.contains(e.target) && !e.target.classList.contains('calib-info-btn')) {
        popover.style.display = 'none';
        document.querySelectorAll('.calib-info-btn.active').forEach(b => b.classList.remove('active'));
      }
    }
  });

  document.querySelectorAll('#calibSpeciesChipsContainer .calib-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      chip.classList.toggle('active');
      if (window.audioEngine) window.audioEngine.playButtonTap();
    });
  });

  const sliderMappings = [
    { id: 'input_whaleIntervalMin', labelId: 'val_whaleIntervalMin', format: v => `${parseFloat(v).toFixed(1)}s` },
    { id: 'input_whaleIntervalMax', labelId: 'val_whaleIntervalMax', format: v => `${parseFloat(v).toFixed(1)}s` },
    { id: 'input_whaleDuration', labelId: 'val_whaleDuration', format: v => `${parseFloat(v).toFixed(1)}s` },
    { id: 'input_whaleScale', labelId: 'val_whaleScale', format: v => `${parseFloat(v).toFixed(2)}x` },
    { id: 'input_whaleZMin', labelId: 'val_whaleZMin', format: v => parseFloat(v).toFixed(2) },
    { id: 'input_whaleZMax', labelId: 'val_whaleZMax', format: v => parseFloat(v).toFixed(2) },
    { id: 'input_targetGoal', labelId: 'val_targetGoal', format: v => `${parseInt(v, 10)} Fotos` },
    { id: 'input_distractorInterval', labelId: 'val_distractorInterval', format: v => `${parseFloat(v).toFixed(1)}s` },
    { id: 'input_maxDistractors', labelId: 'val_maxDistractors', format: v => `${parseInt(v, 10)}` },
    { id: 'input_actorSpeed', labelId: 'val_actorSpeed', format: v => `${parseFloat(v).toFixed(1)}x` },
    { id: 'input_penaltyPoints', labelId: 'val_penaltyPoints', format: v => parseInt(v, 10) === 0 ? '0 Pts' : `-${parseInt(v, 10)} Pts` },
    { id: 'input_scaleTurtle', labelId: 'val_scaleTurtle', format: v => `${parseFloat(v).toFixed(2)}x` },
    { id: 'input_scaleIguana', labelId: 'val_scaleIguana', format: v => `${parseFloat(v).toFixed(2)}x` },
    { id: 'input_scaleBooby', labelId: 'val_scaleBooby', format: v => `${parseFloat(v).toFixed(2)}x` },
    { id: 'input_scaleCrab', labelId: 'val_scaleCrab', format: v => `${parseFloat(v).toFixed(2)}x` },
    { id: 'input_birdFlockSize', labelId: 'val_birdFlockSize', format: v => `${parseInt(v, 10)} Aves` },
    { id: 'input_birdAltMin', labelId: 'val_birdAltMin', format: v => `${parseInt(v, 10)}%` },
    { id: 'input_birdAltMax', labelId: 'val_birdAltMax', format: v => `${parseInt(v, 10)}%` },
    { id: 'input_birdZRange', labelId: 'val_birdZRange', format: v => `Z: ${parseFloat(v).toFixed(2)}` },
    { id: 'input_waveSpeed', labelId: 'val_waveSpeed', format: v => `${parseFloat(v).toFixed(1)}x` },
    { id: 'input_countdownTime', labelId: 'val_countdownTime', format: v => formatMinutesSeconds(v) }
  ];

  sliderMappings.forEach(mapping => {
    const el = document.getElementById(mapping.id);
    const lbl = document.getElementById(mapping.labelId);
    if (el && lbl) {
      el.addEventListener('input', () => {
        lbl.innerText = mapping.format(el.value);
      });
    }
  });

  const inputCountdownEnabled = document.getElementById('input_countdownEnabled');
  const labelCountdownStatus = document.getElementById('label_countdownStatus');
  const wrapCountdownTime = document.getElementById('wrap_countdownTime');
  const noticeCountdownDisabled = document.getElementById('countdownDisabledNotice');

  function updateCountdownUIState(enabled) {
    if (labelCountdownStatus) {
      labelCountdownStatus.innerText = enabled ? '⏱️ Activa (Con límite de tiempo)' : '♾️ Desactivada (Modo libre sin límite)';
      labelCountdownStatus.style.color = enabled ? '#16a34a' : '#64748b';
    }
    if (wrapCountdownTime) {
      wrapCountdownTime.style.opacity = enabled ? '1' : '0.45';
      wrapCountdownTime.style.pointerEvents = enabled ? 'auto' : 'none';
    }
    if (noticeCountdownDisabled) {
      noticeCountdownDisabled.style.display = enabled ? 'none' : 'block';
    }
  }

  if (inputCountdownEnabled) {
    inputCountdownEnabled.addEventListener('change', () => {
      updateCountdownUIState(inputCountdownEnabled.checked);
      if (window.audioEngine) window.audioEngine.playButtonTap();
    });
  }

  document.querySelectorAll('#calibTimePresetsContainer .calib-time-preset').forEach(btn => {
    btn.addEventListener('click', () => {
      const sec = parseInt(btn.getAttribute('data-seconds'), 10);
      const input = document.getElementById('input_countdownTime');
      const lbl = document.getElementById('val_countdownTime');
      if (input) input.value = sec;
      if (lbl) lbl.innerText = formatMinutesSeconds(sec);
      if (window.audioEngine) window.audioEngine.playButtonTap();
    });
  });

  const btnApply = document.getElementById('btnApplyCalibration');
  if (btnApply) {
    btnApply.addEventListener('click', () => {
      const config = readCalibrationFormValues();
      const game = extGetWhaleGame ? extGetWhaleGame() : null;
      if (game) {
        game.applyLiveTuning(calibSelectedLevel, config);
        if (calibSelectedLevel === game.currentLevel && extSyncGameTimer) {
          extSyncGameTimer(config);
        }
        game.addPopup(`⚡ Panel de ajuste aplicado al Nivel ${calibSelectedLevel}`, game.width * 0.5, game.height * 0.3, '#4f46e5');
      }
      if (window.audioEngine) window.audioEngine.playPositiveReward();
    });
  }

  const btnSave = document.getElementById('btnSaveCalibration');
  if (btnSave) {
    btnSave.addEventListener('click', () => {
      const config = readCalibrationFormValues();
      const game = extGetWhaleGame ? extGetWhaleGame() : null;
      if (game) {
        game.saveTuning(calibSelectedLevel, config);
        if (calibSelectedLevel === game.currentLevel && extSyncGameTimer) {
          extSyncGameTimer(config);
        }
        game.addPopup(`💾 Panel de ajuste guardado para Nivel ${calibSelectedLevel}`, game.width * 0.5, game.height * 0.3, '#059669');
      } else {
        const stored = readStoredWhaleTuning();
        stored[calibSelectedLevel] = Object.assign({}, stored[calibSelectedLevel] || {}, config);
        writeStoredWhaleTuning(stored);
      }
      const badge = document.getElementById('calibActiveLevelBadge');
      if (badge) {
        badge.innerText = `💾 Guardado (Nivel ${calibSelectedLevel})`;
      }
      recordDifficultyAuditEvent({
        station: 1,
        stationName: 'Mirador de Ballenas',
        level: calibSelectedLevel,
        previousMode: window.sessionState?.getStationDifficultyMode?.(1) || 'normal',
        newMode: window.sessionState?.getStationDifficultyMode?.(1) || 'normal',
        changeType: 'CUSTOM_PARAM',
        changedParams: config,
        configSnapshot: config
      });
      if (window.audioEngine) window.audioEngine.playVictoryFanfare();
    });
  }

  const btnNewUser = document.getElementById('btnHubNewUser');
  if (btnNewUser && !btnNewUser.__boundHubUser) {
    btnNewUser.__boundHubUser = true;
    btnNewUser.addEventListener('click', () => {
      closeCalibrationModal();
      if (typeof window.openProfileRegistrationScreen === 'function') {
        window.openProfileRegistrationScreen('create');
      }
    });
  }

  const userSelect = document.getElementById('selectHubRegisteredUser');
  if (userSelect && !userSelect.__boundHubUser) {
    userSelect.__boundHubUser = true;
    userSelect.addEventListener('change', () => {
      const targetUserId = userSelect.value;
      if (!targetUserId || !window.sessionState?.switchDeviceUser) return;
      const switched = window.sessionState.switchDeviceUser(targetUserId);
      if (switched) {
        if (typeof window.syncAllProfileHUDs === 'function') window.syncAllProfileHUDs();
        if (typeof window.refreshMapCircuit === 'function') window.refreshMapCircuit();
        syncRegisteredUsersDropdown();
        const badge = document.getElementById('calibActiveLevelBadge');
        if (badge) badge.innerText = `👤 Activo: ${switched.avatar} ${switched.name}`;
      }
    });
  }

  const diffHost = document.getElementById('difficultyHostStation1');
  if (diffHost) {
    mountDifficultyModeControl(diffHost, {
      station: 1,
      stationName: 'Mirador de Ballenas',
      onApplyMode: (mode) => {
        const presetMap = buildStation1PresetForMode(mode, WHALE_LEVELS);
        writeStoredWhaleTuning(presetMap);
        const game = extGetWhaleGame ? extGetWhaleGame() : null;
        Object.entries(presetMap).forEach(([lvlKey, lvlCfg]) => {
          const lvlNum = Number(lvlKey);
          if (game && typeof game.saveTuning === 'function') {
            game.saveTuning(lvlNum, lvlCfg);
          }
        });
        if (game && extSyncGameTimer && presetMap[game.currentLevel]) {
          extSyncGameTimer(presetMap[game.currentLevel]);
        }
        const activeCfg = presetMap[calibSelectedLevel] || presetMap[1];
        if (activeCfg) populateCalibrationForm(activeCfg);
        return presetMap[calibSelectedLevel] || presetMap;
      }
    });
  }

  const btnReset = document.getElementById('btnResetCalibration');
  if (btnReset) {
    btnReset.addEventListener('click', () => {
      const game = extGetWhaleGame ? extGetWhaleGame() : null;
      if (game) {
        const defaultCfg = game.resetTuning(calibSelectedLevel);
        populateCalibrationForm(defaultCfg);
        if (calibSelectedLevel === game.currentLevel && extSyncGameTimer) {
          extSyncGameTimer(defaultCfg);
        }
        game.addPopup(`🔄 Valores de fábrica restaurados para Nivel ${calibSelectedLevel}`, game.width * 0.5, game.height * 0.3, '#d97706');
      } else {
        const stored = readStoredWhaleTuning();
        if (stored && stored[calibSelectedLevel]) {
          delete stored[calibSelectedLevel];
          writeStoredWhaleTuning(stored);
        }
        const defaultCfg = WHALE_LEVELS.find(l => l.level === calibSelectedLevel) || WHALE_LEVELS[0];
        populateCalibrationForm(defaultCfg);
      }
      const badge = document.getElementById('calibActiveLevelBadge');
      if (badge) {
        badge.innerText = `🔄 Valores restaurados (Nivel ${calibSelectedLevel})`;
      }
      if (window.audioEngine) window.audioEngine.playButtonTap();
    });
  }
}

function syncStation1LevelJumpUI(activeLevel) {
  if (typeof document === 'undefined' || typeof document.querySelectorAll !== 'function') return;
  const targetLvl = Math.max(1, Math.min(5, Number(activeLevel) || 1));
  document.querySelectorAll('[data-station1-play-level]').forEach((btn) => {
    const bLvl = parseInt(btn.getAttribute('data-station1-play-level'), 10);
    btn.classList.toggle('active', bLvl === targetLvl);
  });
}

function syncRegisteredUsersDropdown() {
  const userSelect = document.getElementById('selectHubRegisteredUser');
  if (!userSelect || !window.sessionState) return;
  const users = typeof window.sessionState.getDeviceUsers === 'function'
    ? window.sessionState.getDeviceUsers()
    : [];
  const activeId = window.sessionState.currentStudent?.id || '';
  userSelect.innerHTML = '';
  if (!users.length) {
    const opt = document.createElement('option');
    opt.value = '';
    opt.textContent = 'Sin usuarios registrados';
    userSelect.appendChild(opt);
    userSelect.disabled = true;
    return;
  }
  userSelect.disabled = false;
  users.forEach((u) => {
    const opt = document.createElement('option');
    opt.value = u.id;
    opt.textContent = `${u.avatar || '🐋'} ${u.name || 'Explorador'}`;
    if (u.id === activeId) opt.selected = true;
    userSelect.appendChild(opt);
  });
}

export function openCalibrationModal() {
  syncRegisteredUsersDropdown();
  const btnNewUser = document.getElementById('btnHubNewUser');
  if (btnNewUser && !btnNewUser.__boundHubUser) {
    btnNewUser.__boundHubUser = true;
    btnNewUser.addEventListener('click', () => {
      closeCalibrationModal();
      if (typeof window.openProfileRegistrationScreen === 'function') {
        window.openProfileRegistrationScreen('create');
      }
    });
  }

  const userSelect = document.getElementById('selectHubRegisteredUser');
  if (userSelect && !userSelect.__boundHubUser) {
    userSelect.__boundHubUser = true;
    userSelect.addEventListener('change', () => {
      const targetUserId = userSelect.value;
      if (!targetUserId || !window.sessionState?.switchDeviceUser) return;
      const switched = window.sessionState.switchDeviceUser(targetUserId);
      if (switched) {
        if (typeof window.syncAllProfileHUDs === 'function') window.syncAllProfileHUDs();
        if (typeof window.refreshMapCircuit === 'function') window.refreshMapCircuit();
        syncRegisteredUsersDropdown();
        const badge = document.getElementById('calibActiveLevelBadge');
        if (badge) badge.innerText = `👤 Activo: ${switched.avatar} ${switched.name}`;
      }
    });
  }

  const diffHost = document.getElementById('difficultyHostStation1');
  if (diffHost && typeof diffHost.__syncDifficultyModeUI === 'function') {
    diffHost.__syncDifficultyModeUI(window.sessionState?.getStationDifficultyMode?.(1) || 'normal');
  }
  const game = extGetWhaleGame ? extGetWhaleGame() : null;
  const activeStationLevel = (game && game.currentLevel)
    || window.sessionState?.getStationLastLevel?.(1)
    || 1;
  if (game) {
    game.pause();
    calibSelectedLevel = game.currentLevel || 1;
  } else {
    calibSelectedLevel = activeStationLevel;
  }
  syncStation1LevelJumpUI(activeStationLevel);
  setCalibrationLevel(calibSelectedLevel);
  const modal = document.getElementById('modalCalibrationPanel');
  if (modal) modal.classList.add('show');
  if (window.audioEngine) window.audioEngine.playButtonTap();
}

export function closeCalibrationModal() {
  const modal = document.getElementById('modalCalibrationPanel');
  if (modal) modal.classList.remove('show');
  const popover = document.getElementById('calibInfoPopover');
  if (popover) popover.style.display = 'none';

  const pauseModal = document.getElementById('modalGamePause');
  const isPauseOpen = pauseModal && pauseModal.classList.contains('show');

  const game = extGetWhaleGame ? extGetWhaleGame() : null;
  if (game && game.isPaused && !isPauseOpen) {
    game.resume();
  }
  if (window.audioEngine) window.audioEngine.playButtonTap();
}

export function resetSupervisorGate() {
  const btnGate = document.getElementById('btnSupervisorGate');
  const actionsPanel = document.getElementById('supervisorActionsPanel');
  const gateText = document.getElementById('supervisorGateText');
  if (btnGate) {
    btnGate.classList.remove('holding');
    btnGate.style.display = 'inline-flex';
    if (gateText) gateText.textContent = 'Zona Docente (Clave 1243)';
  }
  if (actionsPanel) {
    actionsPanel.classList.remove('unlocked');
  }
}

export function setCalibrationLevel(levelNum) {
  calibSelectedLevel = Math.max(1, Math.min(5, levelNum));
  document.querySelectorAll('.calib-lvl-tab').forEach(tab => {
    const tLvl = parseInt(tab.getAttribute('data-level'), 10);
    tab.classList.toggle('active', tLvl === calibSelectedLevel);
  });

  const levelNames = {
    1: '🌊 Nivel 1: Aguas Mansas',
    2: '💨 Nivel 2: Brisa de Galápagos',
    3: '🐢 Nivel 3: Arrecife de Lava y Coral',
    4: '🦎 Nivel 4: Santuario Marino',
    5: '⚡ Nivel 5: Tormenta de Fauna Galápagos'
  };

  const badge = document.getElementById('calibActiveLevelBadge');
  if (badge) badge.innerText = levelNames[calibSelectedLevel] || `Nivel ${calibSelectedLevel}`;

  const game = extGetWhaleGame ? extGetWhaleGame() : null;
  if (game) {
    const cfg = game.getEffectiveLevelConfig(calibSelectedLevel);
    populateCalibrationForm(cfg);
  } else {
    const base = WHALE_LEVELS.find(l => l.level === calibSelectedLevel) || WHALE_LEVELS[0];
    const stored = readStoredWhaleTuning();
    const cfg = Object.assign({}, base, (stored && stored[calibSelectedLevel]) ? stored[calibSelectedLevel] : {});
    populateCalibrationForm(cfg);
  }
}

export function populateCalibrationForm(cfg) {
  if (!cfg) return;

  const setVal = (inputId, valId, value, formatFn) => {
    const inp = document.getElementById(inputId);
    const lbl = document.getElementById(valId);
    if (inp) inp.value = value;
    if (lbl && formatFn) lbl.innerText = formatFn(value);
  };

  setVal('input_whaleIntervalMin', 'val_whaleIntervalMin', cfg.whaleIntervalMin ?? 4.5, v => `${parseFloat(v).toFixed(1)}s`);
  setVal('input_whaleIntervalMax', 'val_whaleIntervalMax', cfg.whaleIntervalMax ?? 6.5, v => `${parseFloat(v).toFixed(1)}s`);
  setVal('input_whaleDuration', 'val_whaleDuration', cfg.whaleDuration ?? 3.2, v => `${parseFloat(v).toFixed(1)}s`);
  setVal('input_whaleScale', 'val_whaleScale', cfg.whaleScale ?? 1.0, v => `${parseFloat(v).toFixed(2)}x`);
  setVal('input_whaleZMin', 'val_whaleZMin', cfg.whaleZMin ?? 0.45, v => parseFloat(v).toFixed(2));
  setVal('input_whaleZMax', 'val_whaleZMax', cfg.whaleZMax ?? 1.15, v => parseFloat(v).toFixed(2));
  setVal('input_targetGoal', 'val_targetGoal', cfg.targetGoal ?? 5, v => `${parseInt(v, 10)} Fotos`);

  const avgDistInt = ((cfg.distractorIntervalMin ?? 2.0) + (cfg.distractorIntervalMax ?? 3.5)) / 2;
  setVal('input_distractorInterval', 'val_distractorInterval', avgDistInt.toFixed(1), v => `${parseFloat(v).toFixed(1)}s`);
  setVal('input_maxDistractors', 'val_maxDistractors', cfg.maxDistractors !== undefined ? cfg.maxDistractors : 6, v => `${parseInt(v, 10)}`);
  setVal('input_actorSpeed', 'val_actorSpeed', cfg.actorSpeed ?? 1.0, v => `${parseFloat(v).toFixed(1)}x`);
  setVal('input_penaltyPoints', 'val_penaltyPoints', cfg.penaltyPoints !== undefined ? cfg.penaltyPoints : 2, v => parseInt(v, 10) === 0 ? '0 Pts' : `-${parseInt(v, 10)} Pts`);

  setVal('input_scaleTurtle', 'val_scaleTurtle', cfg.scaleTurtle ?? 1.0, v => `${parseFloat(v).toFixed(2)}x`);
  setVal('input_scaleIguana', 'val_scaleIguana', cfg.scaleIguana ?? 1.0, v => `${parseFloat(v).toFixed(2)}x`);
  setVal('input_scaleBooby', 'val_scaleBooby', cfg.scaleBooby ?? 1.0, v => `${parseFloat(v).toFixed(2)}x`);
  setVal('input_scaleCrab', 'val_scaleCrab', cfg.scaleCrab ?? 1.0, v => `${parseFloat(v).toFixed(2)}x`);

  setVal('input_birdFlockSize', 'val_birdFlockSize', cfg.birdFlockSize !== undefined ? cfg.birdFlockSize : 3, v => `${parseInt(v, 10)} Aves`);
  setVal('input_birdAltMin', 'val_birdAltMin', Math.round((cfg.birdAltMin ?? 0.08) * 100), v => `${parseInt(v, 10)}%`);
  setVal('input_birdAltMax', 'val_birdAltMax', Math.round((cfg.birdAltMax ?? 0.35) * 100), v => `${parseInt(v, 10)}%`);
  setVal('input_birdZRange', 'val_birdZRange', cfg.birdZMin ?? 0.50, v => `Z: ${parseFloat(v).toFixed(2)}`);
  setVal('input_waveSpeed', 'val_waveSpeed', cfg.waveSpeed ?? 1.2, v => `${parseFloat(v).toFixed(1)}x`);

  const inputCountdownEnabled = document.getElementById('input_countdownEnabled');
  const labelCountdownStatus = document.getElementById('label_countdownStatus');
  const wrapCountdownTime = document.getElementById('wrap_countdownTime');
  const noticeCountdownDisabled = document.getElementById('countdownDisabledNotice');

  const isCountdownOn = cfg.countdownEnabled !== false;
  if (inputCountdownEnabled) {
    inputCountdownEnabled.checked = isCountdownOn;
  }
  if (labelCountdownStatus) {
    labelCountdownStatus.innerText = isCountdownOn ? '⏱️ Activa (Con límite de tiempo)' : '♾️ Desactivada (Modo libre sin límite)';
    labelCountdownStatus.style.color = isCountdownOn ? '#16a34a' : '#64748b';
  }
  if (wrapCountdownTime) {
    wrapCountdownTime.style.opacity = isCountdownOn ? '1' : '0.45';
    wrapCountdownTime.style.pointerEvents = isCountdownOn ? 'auto' : 'none';
  }
  if (noticeCountdownDisabled) {
    noticeCountdownDisabled.style.display = isCountdownOn ? 'none' : 'block';
  }
  setVal('input_countdownTime', 'val_countdownTime', cfg.countdownTime !== undefined ? cfg.countdownTime : 120, v => formatMinutesSeconds(v));

  const activeTypes = cfg.distractorTypes || [];
  document.querySelectorAll('#calibSpeciesChipsContainer .calib-chip').forEach(chip => {
    const sp = chip.getAttribute('data-species');
    const isActive = activeTypes.includes(sp);
    chip.classList.toggle('active', isActive);
  });
}

export function readCalibrationFormValues() {
  const getF = id => {
    const el = document.getElementById(id);
    return el ? parseFloat(el.value) : 1.0;
  };
  const getI = id => {
    const el = document.getElementById(id);
    return el ? parseInt(el.value, 10) : 1;
  };

  const distInt = getF('input_distractorInterval');

  const selectedSpecies = Array.from(document.querySelectorAll('#calibSpeciesChipsContainer .calib-chip.active'))
    .map(c => c.getAttribute('data-species'));

  const inputCountdownEnabled = document.getElementById('input_countdownEnabled');
  const isCountdownOn = inputCountdownEnabled ? inputCountdownEnabled.checked : true;
  const countdownSec = getI('input_countdownTime') || 120;

  return {
    whaleIntervalMin: getF('input_whaleIntervalMin'),
    whaleIntervalMax: getF('input_whaleIntervalMax'),
    whaleDuration: getF('input_whaleDuration'),
    whaleScale: getF('input_whaleScale'),
    whaleZMin: getF('input_whaleZMin'),
    whaleZMax: getF('input_whaleZMax'),
    targetGoal: getI('input_targetGoal'),
    countdownEnabled: isCountdownOn,
    countdownTime: countdownSec,
    distractorIntervalMin: Math.max(0.2, distInt * 0.75),
    distractorIntervalMax: Math.max(0.4, distInt * 1.25),
    maxDistractors: getI('input_maxDistractors'),
    distractorTypes: selectedSpecies,
    actorSpeed: getF('input_actorSpeed'),
    penaltyPoints: getI('input_penaltyPoints'),
    scaleTurtle: getF('input_scaleTurtle'),
    scaleIguana: getF('input_scaleIguana'),
    scaleBooby: getF('input_scaleBooby'),
    scaleCrab: getF('input_scaleCrab'),
    scaleDolphin: 1.0,
    birdFlockSize: getI('input_birdFlockSize'),
    birdAltMin: getI('input_birdAltMin') / 100,
    birdAltMax: getI('input_birdAltMax') / 100,
    birdZMin: getF('input_birdZRange'),
    birdZMax: Math.min(1.35, getF('input_birdZRange') + 0.45),
    waveSpeed: getF('input_waveSpeed')
  };
}

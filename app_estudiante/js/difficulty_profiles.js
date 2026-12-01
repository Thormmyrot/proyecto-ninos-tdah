/**
 * Neuroaventura: Sistema Unificado de Modos de Dificultad (Normal / Avanzada / Superior)
 * y Registro de Auditoría Clínica de Cambios de Desafío.
 *
 * Centraliza los 3 niveles globales de exigencia para las 4 estaciones:
 *  - Normal (rank 1): carga base accesible para consolidar aprendizaje sin sobrecarga.
 *  - Avanzada (rank 2): mayor velocidad, densidad de distractores/memoria y exigencia sostenida.
 *  - Superior (rank 3): reto máximo dentro de límites clínicos seguros para evaluación/dominio.
 *
 * Cada cambio de modo o ajuste manual en Configuración Avanzada genera un evento
 * persistente de auditoría (DIFFICULTY_AUDIT) indicando si la dificultad subió o bajó
 * junto con la instantánea de parámetros activa.
 */

export const DIFFICULTY_MODE_ORDER = Object.freeze(['normal', 'avanzada', 'superior']);

export const DIFFICULTY_MODE_RANK = Object.freeze({
  normal: 1,
  avanzada: 2,
  superior: 3
});

export const DIFFICULTY_MODE_META = Object.freeze({
  normal: Object.freeze({
    id: 'normal',
    rank: 1,
    label: 'Normal',
    badge: '🌱 Normal',
    summary: 'Ritmo base guiado, estímulos amplios y carga equilibrada en todos los niveles.'
  }),
  avanzada: Object.freeze({
    id: 'avanzada',
    rank: 2,
    label: 'Avanzada',
    badge: '⚡ Avanzada',
    summary: 'Mayor rapidez, más carga de memoria/distractores y menor margen de pausa.'
  }),
  superior: Object.freeze({
    id: 'superior',
    rank: 3,
    label: 'Superior',
    badge: '🏆 Superior',
    summary: 'Desafío máximo: estímulos veloces, alta exigencia inhibitoria y flexibilidad.'
  })
});

export function normalizeDifficultyMode(modeOrRank) {
  if (typeof modeOrRank === 'number' || /^[123]$/.test(String(modeOrRank ?? ''))) {
    const num = Number(modeOrRank);
    if (num === 2) return 'avanzada';
    if (num === 3) return 'superior';
    return 'normal';
  }
  const s = String(modeOrRank || '').trim().toLowerCase();
  if (s === 'avanzada' || s === 'advanced') return 'avanzada';
  if (s === 'superior') return 'superior';
  return 'normal';
}

export function computeDifficultyDirection(previousMode, newMode) {
  const prevRank = DIFFICULTY_MODE_RANK[normalizeDifficultyMode(previousMode)] || 1;
  const nextRank = DIFFICULTY_MODE_RANK[normalizeDifficultyMode(newMode)] || 1;
  if (nextRank > prevRank) return 'UP';
  if (nextRank < prevRank) return 'DOWN';
  return 'SAME';
}

function clampNum(val, min, max, decimals = 2) {
  const factor = Math.pow(10, decimals);
  const rounded = Math.round(Number(val) * factor) / factor;
  return Math.max(min, Math.min(max, rounded));
}

/**
 * Estación 1 (Mirador de Ballenas - Niveles 1 a 5)
 */
export function buildStation1PresetForMode(mode, baseLevels = []) {
  const norm = normalizeDifficultyMode(mode);
  const factors = norm === 'superior'
    ? { interval: 0.68, duration: 0.72, scale: 0.82, speed: 1.5, distractors: 1.6, penalty: 2.0, goalDelta: 2 }
    : (norm === 'avanzada'
      ? { interval: 0.84, duration: 0.85, scale: 0.92, speed: 1.25, distractors: 1.3, penalty: 1.5, goalDelta: 1 }
      : { interval: 1.0, duration: 1.0, scale: 1.0, speed: 1.0, distractors: 1.0, penalty: 1.0, goalDelta: 0 });

  const out = {};
  (Array.isArray(baseLevels) ? baseLevels : []).forEach((lvl) => {
    const lvlNum = Number(lvl.level) || 1;
    const baseMaxD = Number(lvl.maxDistractors ?? 0);
    const boostedMaxD = norm === 'normal'
      ? baseMaxD
      : (baseMaxD === 0 ? (norm === 'superior' ? 3 : 2) : Math.round(baseMaxD * factors.distractors));

    const minInt = clampNum((lvl.whaleIntervalMin || 3.5) * factors.interval, 0.5, 8.0, 1);
    const maxInt = clampNum(Math.max(minInt + 0.5, (lvl.whaleIntervalMax || 5.5) * factors.interval), 1.0, 10.0, 1);
    const dMinInt = clampNum((lvl.distractorIntervalMin || 3.0) * factors.interval, 0.3, 8.0, 1);
    const dMaxInt = clampNum(Math.max(dMinInt + 0.4, (lvl.distractorIntervalMax || 4.8) * factors.interval), 0.6, 10.0, 1);

    out[lvlNum] = {
      whaleIntervalMin: minInt,
      whaleIntervalMax: maxInt,
      whaleDuration: clampNum((lvl.whaleDuration || 3.0) * factors.duration, 0.6, 6.0, 1),
      whaleScale: clampNum((lvl.whaleScale || 1.0) * factors.scale, 0.25, 2.5, 2),
      whaleZMin: Number(lvl.whaleZMin ?? 0.45),
      whaleZMax: Number(lvl.whaleZMax ?? 1.15),
      targetGoal: Math.max(3, Math.min(30, Math.round((lvl.targetGoal || 5) + factors.goalDelta))),
      distractorIntervalMin: dMinInt,
      distractorIntervalMax: dMaxInt,
      maxDistractors: Math.max(0, Math.min(20, boostedMaxD)),
      actorSpeed: clampNum((lvl.actorSpeed || 1.0) * factors.speed, 0.4, 3.5, 1),
      penaltyPoints: Math.max(0, Math.min(10, Math.round((lvl.penaltyPoints ?? 2) * factors.penalty))),
      distractorTypes: Array.isArray(lvl.distractorTypes) ? [...lvl.distractorTypes] : ['turtle', 'booby'],
      birdFlockSize: Number(lvl.birdFlockSize ?? 1),
      birdAltMin: Number(lvl.birdAltMin ?? 0.08),
      birdAltMax: Number(lvl.birdAltMax ?? 0.32),
      birdZMin: Number(lvl.birdZMin ?? 0.50),
      birdZMax: Number(lvl.birdZMax ?? 1.00),
      countdownEnabled: Boolean(lvl.countdownEnabled),
      countdownTime: Number(lvl.countdownTime ?? 120)
    };
  });
  return out;
}

/**
 * Estación 2 (Selva de los Animales - Niveles 1 a 3)
 */
export function buildStation2PresetForMode(mode) {
  const norm = normalizeDifficultyMode(mode);
  if (norm === 'superior') {
    return {
      1: { span: 3, poolSize: 5, roundsGoal: 3, maxReplaysPerRound: 1, stepDurationMs: 700, stepPauseMs: 250, retentionMs: 2400, environmentalDistractor: true },
      2: { span: 4, poolSize: 5, roundsGoal: 3, maxReplaysPerRound: 1, stepDurationMs: 650, stepPauseMs: 220, retentionMs: 2600, environmentalDistractor: true },
      3: { span: 5, poolSize: 5, roundsGoal: 4, maxReplaysPerRound: 0, stepDurationMs: 600, stepPauseMs: 200, retentionMs: 3000, environmentalDistractor: true }
    };
  }
  if (norm === 'avanzada') {
    return {
      1: { span: 3, poolSize: 4, roundsGoal: 2, maxReplaysPerRound: 2, stepDurationMs: 850, stepPauseMs: 320, retentionMs: 1800, environmentalDistractor: false },
      2: { span: 4, poolSize: 5, roundsGoal: 3, maxReplaysPerRound: 1, stepDurationMs: 800, stepPauseMs: 300, retentionMs: 2000, environmentalDistractor: true },
      3: { span: 5, poolSize: 5, roundsGoal: 3, maxReplaysPerRound: 1, stepDurationMs: 750, stepPauseMs: 280, retentionMs: 2200, environmentalDistractor: true }
    };
  }
  return {
    1: { span: 2, poolSize: 3, roundsGoal: 2, maxReplaysPerRound: 2, stepDurationMs: 900, stepPauseMs: 400, retentionMs: 1500, environmentalDistractor: false },
    2: { span: 3, poolSize: 5, roundsGoal: 2, maxReplaysPerRound: 2, stepDurationMs: 900, stepPauseMs: 400, retentionMs: 1500, environmentalDistractor: false },
    3: { span: 4, poolSize: 5, roundsGoal: 2, maxReplaysPerRound: 2, stepDurationMs: 850, stepPauseMs: 350, retentionMs: 1500, environmentalDistractor: true }
  };
}

/**
 * Estación 3 (Ruta de Rescate - Niveles 1 a 3)
 */
export function buildStation3PresetForMode(mode) {
  const norm = normalizeDifficultyMode(mode);
  if (norm === 'superior') {
    return {
      level1Minutes: 3,
      level2Minutes: 5,
      level3Minutes: 8,
      speedMultiplier: 1.35,
      stopProbability: 0.36
    };
  }
  if (norm === 'avanzada') {
    return {
      level1Minutes: 2,
      level2Minutes: 4,
      level3Minutes: 6,
      speedMultiplier: 1.15,
      stopProbability: 0.30
    };
  }
  return {
    level1Minutes: 1,
    level2Minutes: 3,
    level3Minutes: 5,
    speedMultiplier: 1.0,
    stopProbability: 0.25
  };
}

/**
 * Estación 4 (Acuario Marino - Niveles 1 a 3)
 */
export function buildStation4PresetForMode(mode) {
  const norm = normalizeDifficultyMode(mode);
  if (norm === 'superior') {
    return {
      1: {
        pedagogicalLevel: 1,
        activeSpecies: ['turtle', 'clownfish', 'dolphin'],
        objectivesCount: 2,
        stepsPerTask: 3,
        microstepsPerStep: 1,
        simultaneousNeeds: 2,
        stepDurationMs: 8500,
        baseCareTimeSec: 3,
        welfareDecayPerSec: 8,
        hasDistractors: true,
        priorityChangeEnabled: true,
        priorityChangeAfterStep: 1,
        helpEnabled: false,
        instructionVisibility: 'PARTIAL',
        penalties: { incorrect: 8, repetition: 6, updatingError: 8, omission: 6 }
      },
      2: {
        pedagogicalLevel: 2,
        activeSpecies: ['turtle', 'clownfish', 'dolphin', 'octopus'],
        objectivesCount: 3,
        stepsPerTask: 3,
        microstepsPerStep: 2,
        simultaneousNeeds: 3,
        stepDurationMs: 7500,
        baseCareTimeSec: 3,
        welfareDecayPerSec: 10,
        hasDistractors: true,
        priorityChangeEnabled: true,
        priorityChangeAfterStep: 1,
        helpEnabled: false,
        instructionVisibility: 'MINIMAL',
        penalties: { incorrect: 10, repetition: 8, updatingError: 10, omission: 8 }
      },
      3: {
        pedagogicalLevel: 3,
        activeSpecies: ['turtle', 'clownfish', 'dolphin', 'octopus'],
        objectivesCount: 3,
        stepsPerTask: 4,
        microstepsPerStep: 2,
        simultaneousNeeds: 3,
        stepDurationMs: 6500,
        baseCareTimeSec: 3,
        welfareDecayPerSec: 12,
        hasDistractors: true,
        priorityChangeEnabled: true,
        priorityChangeAfterStep: 1,
        helpEnabled: false,
        instructionVisibility: 'MINIMAL',
        penalties: { incorrect: 12, repetition: 10, updatingError: 12, omission: 10 }
      }
    };
  }
  if (norm === 'avanzada') {
    return {
      1: {
        pedagogicalLevel: 1,
        activeSpecies: ['turtle', 'clownfish', 'dolphin'],
        objectivesCount: 2,
        stepsPerTask: 2,
        microstepsPerStep: 1,
        simultaneousNeeds: 2,
        stepDurationMs: 10500,
        baseCareTimeSec: 4,
        welfareDecayPerSec: 5,
        hasDistractors: false,
        priorityChangeEnabled: false,
        priorityChangeAfterStep: 1,
        helpEnabled: true,
        instructionVisibility: 'FULL',
        penalties: { incorrect: 6, repetition: 5, updatingError: 6, omission: 5 }
      },
      2: {
        pedagogicalLevel: 2,
        activeSpecies: ['turtle', 'clownfish', 'dolphin', 'octopus'],
        objectivesCount: 2,
        stepsPerTask: 3,
        microstepsPerStep: 1,
        simultaneousNeeds: 2,
        stepDurationMs: 9000,
        baseCareTimeSec: 4,
        welfareDecayPerSec: 7,
        hasDistractors: true,
        priorityChangeEnabled: true,
        priorityChangeAfterStep: 1,
        helpEnabled: true,
        instructionVisibility: 'PARTIAL',
        penalties: { incorrect: 7, repetition: 6, updatingError: 7, omission: 6 }
      },
      3: {
        pedagogicalLevel: 3,
        activeSpecies: ['turtle', 'clownfish', 'dolphin', 'octopus'],
        objectivesCount: 3,
        stepsPerTask: 3,
        microstepsPerStep: 1,
        simultaneousNeeds: 2,
        stepDurationMs: 8000,
        baseCareTimeSec: 3,
        welfareDecayPerSec: 9,
        hasDistractors: true,
        priorityChangeEnabled: true,
        priorityChangeAfterStep: 1,
        helpEnabled: false,
        instructionVisibility: 'MINIMAL',
        penalties: { incorrect: 8, repetition: 6, updatingError: 8, omission: 6 }
      }
    };
  }
  return {
    1: {
      pedagogicalLevel: 1,
      activeSpecies: ['turtle', 'clownfish'],
      objectivesCount: 1,
      stepsPerTask: 2,
      microstepsPerStep: 1,
      simultaneousNeeds: 1,
      stepDurationMs: 12000,
      baseCareTimeSec: 5,
      welfareDecayPerSec: 4,
      hasDistractors: false,
      priorityChangeEnabled: false,
      priorityChangeAfterStep: 1,
      helpEnabled: true,
      instructionVisibility: 'FULL',
      penalties: { incorrect: 5, repetition: 4, updatingError: 5, omission: 4 }
    },
    2: {
      pedagogicalLevel: 2,
      activeSpecies: ['turtle', 'clownfish', 'dolphin'],
      objectivesCount: 2,
      stepsPerTask: 3,
      microstepsPerStep: 1,
      simultaneousNeeds: 2,
      stepDurationMs: 9500,
      baseCareTimeSec: 4,
      welfareDecayPerSec: 6,
      hasDistractors: false,
      priorityChangeEnabled: false,
      priorityChangeAfterStep: 1,
      helpEnabled: true,
      instructionVisibility: 'PARTIAL',
      penalties: { incorrect: 5, repetition: 4, updatingError: 5, omission: 4 }
    },
    3: {
      pedagogicalLevel: 3,
      activeSpecies: ['turtle', 'clownfish', 'dolphin', 'octopus'],
      objectivesCount: 2,
      stepsPerTask: 3,
      microstepsPerStep: 1,
      simultaneousNeeds: 2,
      stepDurationMs: 8500,
      baseCareTimeSec: 3,
      welfareDecayPerSec: 8,
      hasDistractors: true,
      priorityChangeEnabled: true,
      priorityChangeAfterStep: 1,
      helpEnabled: false,
      instructionVisibility: 'MINIMAL',
      penalties: { incorrect: 5, repetition: 4, updatingError: 5, omission: 4 }
    }
  };
}

/**
 * Registra de forma persistente cualquier cambio de modo de dificultad o ajuste avanzado
 * en SessionState y StorageRepository para análisis histórico y reportes clínicos.
 */
export function recordDifficultyAuditEvent({
  station,
  stationName,
  level = null,
  previousMode = 'normal',
  newMode = 'normal',
  changeType = 'MODE_CHANGE',
  changedParams = null,
  configSnapshot = null
} = {}) {
  const prevNorm = normalizeDifficultyMode(previousMode);
  const nextNorm = normalizeDifficultyMode(newMode);
  const direction = changeType === 'MODE_CHANGE'
    ? computeDifficultyDirection(prevNorm, nextNorm)
    : 'CUSTOM';

  const ss = typeof window !== 'undefined' ? window.sessionState : null;
  let sessionId = 'SES_UNASSIGNED';
  let anonChildId = 'NINO_01';

  if (ss) {
    sessionId = typeof ss.ensureSessionId === 'function' ? ss.ensureSessionId() : (ss.sessionId || sessionId);
    anonChildId = ss.currentStudent?.id || anonChildId;
    if (typeof ss.setStationDifficultyMode === 'function') {
      ss.setStationDifficultyMode(station, nextNorm, {
        direction,
        changeType,
        level,
        changedParams
      });
    }
  }

  if (typeof window !== 'undefined' && window.TelemetryEngine && typeof window.TelemetryEngine.createConfigChangeEvent === 'function' && window.StorageRepository && typeof window.StorageRepository.saveEvent === 'function') {
    const evt = window.TelemetryEngine.createConfigChangeEvent({
      sessionId,
      anonChildId,
      station,
      stationName,
      level,
      previousMode: prevNorm,
      newMode: nextNorm,
      direction,
      changeType,
      changedParams,
      configSnapshot
    });
    window.StorageRepository.saveEvent(evt);
    return evt;
  }
  return null;
}

/**
 * Monta la barra única de selección de dificultad (Normal / Avanzada / Superior)
 * en el panel de ajustes de cualquier estación con aplicación inmediata y registro de auditoría.
 */
export function mountDifficultyModeControl(hostEl, { station, stationName, onApplyMode } = {}) {
  if (!hostEl || typeof hostEl.innerHTML !== 'string') return null;
  if (hostEl.__mountedDifficultyStation === station) {
    const curMode = (typeof window !== 'undefined' && window.sessionState?.getStationDifficultyMode?.(station)) || 'normal';
    hostEl.__syncDifficultyModeUI?.(curMode);
    return hostEl;
  }
  hostEl.__mountedDifficultyStation = station;

  const getStoredMode = () => (typeof window !== 'undefined' && window.sessionState?.getStationDifficultyMode?.(station)) || 'normal';
  let currentMode = normalizeDifficultyMode(getStoredMode());

  hostEl.innerHTML = `
    <div class="difficulty-mode-card">
      <div class="difficulty-mode-header">
        <h4>🎚️ Nivel de Dificultad (${stationName || `Estación ${station}`})</h4>
        <span class="difficulty-mode-badge" data-diff-badge>${DIFFICULTY_MODE_META[currentMode].badge}</span>
      </div>
      <div class="difficulty-slider-wrap">
        <input type="range" class="difficulty-mode-range" data-diff-slider min="1" max="3" step="1" value="${DIFFICULTY_MODE_RANK[currentMode]}" aria-label="Barra única de dificultad">
        <div class="difficulty-mode-pills">
          <button type="button" class="difficulty-pill-btn ${currentMode === 'normal' ? 'active' : ''}" data-diff-mode="normal">🌱 Normal</button>
          <button type="button" class="difficulty-pill-btn ${currentMode === 'avanzada' ? 'active' : ''}" data-diff-mode="avanzada">⚡ Avanzada</button>
          <button type="button" class="difficulty-pill-btn ${currentMode === 'superior' ? 'active' : ''}" data-diff-mode="superior">🏆 Superior</button>
        </div>
        <p class="difficulty-mode-desc" data-diff-desc>${DIFFICULTY_MODE_META[currentMode].summary}</p>
      </div>
    </div>
  `;

  const badgeEl = hostEl.querySelector('[data-diff-badge]');
  const sliderEl = hostEl.querySelector('[data-diff-slider]');
  const descEl = hostEl.querySelector('[data-diff-desc]');
  const pillBtns = Array.from(hostEl.querySelectorAll('[data-diff-mode]'));

  const syncUI = (mode) => {
    const norm = normalizeDifficultyMode(mode);
    currentMode = norm;
    const meta = DIFFICULTY_MODE_META[norm];
    if (badgeEl) badgeEl.textContent = meta.badge;
    if (sliderEl) sliderEl.value = String(meta.rank);
    if (descEl) descEl.textContent = meta.summary;
    pillBtns.forEach((b) => {
      b.classList.toggle('active', b.getAttribute('data-diff-mode') === norm);
    });
  };

  const handleSelect = (nextModeRaw) => {
    const prevMode = normalizeDifficultyMode(getStoredMode());
    const nextMode = normalizeDifficultyMode(nextModeRaw);
    syncUI(nextMode);
    let snapshot = null;
    if (typeof onApplyMode === 'function') {
      snapshot = onApplyMode(nextMode) || null;
    }
    if (prevMode !== nextMode || !snapshot) {
      recordDifficultyAuditEvent({
        station,
        stationName,
        previousMode: prevMode,
        newMode: nextMode,
        changeType: 'MODE_CHANGE',
        configSnapshot: snapshot
      });
    }
  };

  if (sliderEl) {
    sliderEl.addEventListener('input', () => {
      handleSelect(Number(sliderEl.value));
    });
  }
  pillBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      handleSelect(btn.getAttribute('data-diff-mode'));
    });
  });

  hostEl.__syncDifficultyModeUI = syncUI;
  return hostEl;
}

if (typeof window !== 'undefined') {
  window.DifficultyProfiles = {
    DIFFICULTY_MODE_ORDER,
    DIFFICULTY_MODE_RANK,
    DIFFICULTY_MODE_META,
    normalizeDifficultyMode,
    computeDifficultyDirection,
    buildStation1PresetForMode,
    buildStation2PresetForMode,
    buildStation3PresetForMode,
    buildStation4PresetForMode,
    recordDifficultyAuditEvent,
    mountDifficultyModeControl
  };
}

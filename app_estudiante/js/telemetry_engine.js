/**
 * Neuroaventura: Telemetry & Metrics Engine
 * Módulo puro y testeable para registro de eventos psicométricos CPT Go/No-Go.
 * Esquema versionado 1.0.0 sin PII (Identificadores estrictamente anónimos).
 */

(function(root, factory) {
  const mod = factory();
  if (typeof exports === 'object' && typeof module !== 'undefined') {
    module.exports = mod;
  }
  if (root) {
    root.TelemetryEngine = mod;
  }
})(typeof globalThis !== 'undefined' ? globalThis : (typeof self !== 'undefined' ? self : this), function() {

  const SCHEMA_VERSION = '1.0.0';
  const ANTICIPATION_THRESHOLD_MS = 150; // Umbral centralizado de anticipación/latencia subfisiológica (<150 ms)

  // Identificadores anónimos por defecto (sin nombres ni datos personales)
  const ANONYMOUS_PROFILES = [
    { id: 'NINO_01', alias: 'Guardián Ballena', avatar: '🐋', color: '#0284c7' },
    { id: 'NINO_02', alias: 'Guardiana Tucán', avatar: '🦜', color: '#10b981' },
    { id: 'NINO_03', alias: 'Vigía Tortuga', avatar: '🐢', color: '#f59e0b' },
    { id: 'NINO_04', alias: 'Capitana Delfín', avatar: '🐬', color: '#8b5cf6' },
    { id: 'NINO_05', alias: 'Rastreador Jaguar', avatar: '🐆', color: '#ec4899' },
    { id: 'NINO_06', alias: 'Amigo Perezoso', avatar: '🦥', color: '#14b8a6' }
  ];

  function generateUid(prefix) {
    const ts = Date.now().toString(36);
    const rnd = Math.random().toString(36).substring(2, 8);
    return `${prefix}_${ts}_${rnd}`;
  }

  function createSession(anonChildId, sessionWeek) {
    return {
      sessionId: generateUid('SES'),
      schemaVersion: SCHEMA_VERSION,
      anonChildId: anonChildId || 'NINO_01',
      sessionWeek: Number(sessionWeek) || 1,
      startedAt: new Date().toISOString(),
      completedAt: null,
      hardwareCalibrationStatus: 'PENDING_PHYSICAL_TABLET_CALIBRATION',
      clockSource: typeof performance !== 'undefined' ? 'performance.now' : 'Date.now',
      levelsCompleted: []
    };
  }

  /**
   * Crea un ensayo psicométrico con cálculo sin clamp artificial de TR.
   *
   * SEMÁNTICA DE ONSET (Tarea A-116 / Gate VS-04):
   * onsetTimestamp representa la marca de tiempo del reloj del motor cuando el estímulo
   * alcanza su condición visible e interactiva dentro del pipeline de la aplicación
   * (alpha >= 0.05 para Go en superficie, o cruce al viewport para No-Go).
   * Es la marca temporal observada por el software (onsetObservedAt); no afirma
   * visibilidad física de fotones en el panel de la pantalla ni latencia del
   * digitalizador táctil (calibración física externa pendiente en D-LATENCY).
   *
   * tapTimestamp es la marca del reloj del motor al procesarse el evento de entrada.
   * rawReactionTimeMs registra la diferencia directa (tapTimestamp - onsetTimestamp)
   * observada por la aplicación sin clamping ni filtros artificiales.
   */
  function createTrialEvent(params) {
    const {
      sessionId,
      trialIndex,
      game,
      level,
      stimulusType,
      isTarget,
      onsetTimestamp,
      tapTimestamp,
      action,
      hitX,
      hitY,
      extraContext
    } = params;

    let rawTR = null;
    let outcome = 'UNKNOWN';

    if (tapTimestamp != null && onsetTimestamp != null) {
      // Cálculo directo sin clamping artificial: latencia observada por la aplicación entre onset motor e input tap
      rawTR = Math.round(tapTimestamp - onsetTimestamp);
    }

    if (isTarget) {
      if (action === 'TAP') {
        if (rawTR != null && rawTR < ANTICIPATION_THRESHOLD_MS) {
          outcome = 'ANTICIPATION'; // Respuesta prematura / subfisiológica (< 150 ms)
        } else {
          outcome = 'HIT'; // Acierto Go
        }
      } else {
        outcome = 'OMISSION'; // Falla atencional: no respondió al target
      }
    } else {
      if (stimulusType === 'WATER_EMPTY') {
        outcome = 'EMPTY_TAP'; // Toque en agua sin actor
      } else if (action === 'TAP') {
        outcome = 'COMMISSION'; // Error de impulsividad No-Go
      } else {
        outcome = 'CORRECT_REJECTION'; // Inhibición motora exitosa
      }
    }

    const eventId = generateUid('EVT');

    return {
      eventId,
      sessionId: sessionId || 'SES_UNASSIGNED',
      trialIndex: Number(trialIndex) || 0,
      schemaVersion: SCHEMA_VERSION,
      timestampIso: new Date().toISOString(),
      game: game || 'BALLENAS_CPT',
      level: Number(level) || 1,
      stimulusType: stimulusType || 'whale',
      isTarget: Boolean(isTarget),
      onsetTimestamp: onsetTimestamp != null ? Math.round(onsetTimestamp) : null,
      tapTimestamp: tapTimestamp != null ? Math.round(tapTimestamp) : null,
      action: action || 'NO_ACTION',
      rawReactionTimeMs: rawTR,
      outcome,
      hitCoordinates: hitX != null && hitY != null ? { x: Math.round(hitX), y: Math.round(hitY) } : null,
      context: extraContext || {}
    };
  }

  /**
   * Calcula el Tiempo de Reacción Medio de aciertos válidos (sin distorsión).
   */
  function calculateMeanRT(trials) {
    const validHits = trials.filter(t => t.outcome === 'HIT' && t.rawReactionTimeMs != null && t.rawReactionTimeMs > 0);
    if (validHits.length === 0) return 0;
    const sum = validHits.reduce((acc, t) => acc + t.rawReactionTimeMs, 0);
    return Math.round(sum / validHits.length);
  }

  /**
   * Calcula la Desviación Estándar del TR (IIV: Intra-Individual Variability),
   * métrica clave para detección de lapses atencionales en TDAH.
   */
  function calculateSDRT(trials) {
    const validHits = trials.filter(t => t.outcome === 'HIT' && t.rawReactionTimeMs != null && t.rawReactionTimeMs > 0);
    if (validHits.length < 2) return 0;
    const mean = validHits.reduce((acc, t) => acc + t.rawReactionTimeMs, 0) / validHits.length;
    const variance = validHits.reduce((acc, t) => acc + Math.pow(t.rawReactionTimeMs - mean, 2), 0) / (validHits.length - 1);
    return Math.round(Math.sqrt(variance));
  }

  /**
   * Resumen psicométrico de nivel para almacenamiento y sincronización docente.
   */
  function aggregateLevelMetrics(trials, level, durationSeconds, score) {
    const hits = trials.filter(t => t.outcome === 'HIT').length;
    const omissions = trials.filter(t => t.outcome === 'OMISSION').length;
    const commissions = trials.filter(t => t.outcome === 'COMMISSION').length;
    const anticipations = trials.filter(t => t.outcome === 'ANTICIPATION').length;
    const emptyTaps = trials.filter(t => t.outcome === 'EMPTY_TAP').length;

    const meanRT = calculateMeanRT(trials);
    const sdRT = calculateSDRT(trials);

    return {
      level: Number(level) || 1,
      durationSeconds: Number(durationSeconds) || 0,
      score: Number(score) || 0,
      hits,
      omissions,
      commissions,
      anticipations,
      emptyTaps,
      meanReactionTimeMs: meanRT,
      sdReactionTimeMs: sdRT,
      totalTrials: trials.length,
      calibrationNotice: 'Latencia táctil bruta sin calibración de hardware en tablet'
    };
  }

  /**
   * Registra un ensayo de Memoria de Trabajo Secuencial (Estación 2: Selva de los Animales).
   * Compatible con el esquema de exportación JSON/CSV (StorageRepository).
   */
  function createMemoryTrialEvent(params) {
    const {
      sessionId,
      anonChildId,
      trialIndex,
      level,
      span,
      presentedSequence,
      recalledSequence,
      outcome,
      onsetTimestamp,
      tapTimestamp,
      extraContext
    } = params;

    let rawTR = null;
    if (tapTimestamp != null && onsetTimestamp != null) {
      rawTR = Math.max(0, Math.round(tapTimestamp - onsetTimestamp));
    }

    const eventId = generateUid('EVT_WM');
    const stimulus = Array.isArray(presentedSequence) ? presentedSequence.join('-') : String(presentedSequence || '');

    return {
      eventId,
      sessionId: sessionId || 'SES_UNASSIGNED',
      anonChildId: anonChildId || 'NINO_01',
      trialIndex: Number(trialIndex) || 0,
      schemaVersion: SCHEMA_VERSION,
      timestampIso: new Date().toISOString(),
      game: 'ANIMALS_WM',
      level: Number(level) || 1,
      span: Number(span) || 2,
      stimulus,
      stimulusType: 'animal_sequence',
      isTarget: true,
      onsetTimestamp: onsetTimestamp != null ? Math.round(onsetTimestamp) : null,
      tapTimestamp: tapTimestamp != null ? Math.round(tapTimestamp) : null,
      onsetObservedAt: onsetTimestamp != null ? Math.round(onsetTimestamp) : null,
      recordedAt: new Date().toISOString(),
      action: 'SEQUENCE_SUBMIT',
      rawReactionTimeMs: rawTR,
      outcome: outcome || 'UNKNOWN',
      presentedSequence: Array.isArray(presentedSequence) ? [...presentedSequence] : [],
      recalledSequence: Array.isArray(recalledSequence) ? [...recalledSequence] : [],
      context: extraContext || {}
    };
  }

  /**
   * Registra un ensayo de Control Inhibitorio Motor / Stop-Signal Task
   * (Estación 3: Ruta de Rescate).
   * Compatible con el esquema de exportación JSON/CSV (StorageRepository).
   */
  function createRescueTrialEvent(params) {
    const {
      sessionId,
      anonChildId,
      trialIndex,
      level,
      signalType,
      obstacle,
      ssdMs,
      goOnsetTimestamp,
      stopOnsetTimestamp,
      actionTimestamp,
      action,
      outcome,
      extraContext
    } = params;

    let rawTR = null;
    if (actionTimestamp != null && stopOnsetTimestamp != null) {
      rawTR = Math.round(actionTimestamp - stopOnsetTimestamp);
    } else if (actionTimestamp != null && goOnsetTimestamp != null) {
      rawTR = Math.round(actionTimestamp - goOnsetTimestamp);
    }

    const eventId = generateUid('EVT_SST');
    const stimulus = obstacle ? `fauna_${obstacle}` : (signalType === 'STOP' ? 'traffic_light_red' : 'traffic_light_green');

    return {
      eventId,
      sessionId: sessionId || 'SES_UNASSIGNED',
      anonChildId: anonChildId || 'NINO_01',
      trialIndex: Number(trialIndex) || 0,
      schemaVersion: SCHEMA_VERSION,
      timestampIso: new Date().toISOString(),
      game: 'RESCUE_SST',
      level: Number(level) || 1,
      signalType: signalType || 'STOP',
      stimulus,
      stimulusType: obstacle ? 'animal_obstacle' : 'traffic_signal',
      isTarget: signalType === 'STOP',
      ssdMs: ssdMs != null ? Math.round(ssdMs) : null,
      goOnsetTimestamp: goOnsetTimestamp != null ? Math.round(goOnsetTimestamp) : null,
      stopOnsetTimestamp: stopOnsetTimestamp != null ? Math.round(stopOnsetTimestamp) : null,
      onsetObservedAt: (stopOnsetTimestamp != null ? stopOnsetTimestamp : goOnsetTimestamp) != null
        ? Math.round(stopOnsetTimestamp != null ? stopOnsetTimestamp : goOnsetTimestamp)
        : null,
      tapTimestamp: actionTimestamp != null ? Math.round(actionTimestamp) : null,
      recordedAt: new Date().toISOString(),
      action: action || 'NO_ACTION',
      rawReactionTimeMs: rawTR,
      outcome: outcome || 'UNKNOWN',
      context: extraContext || {}
    };
  }

  /**
   * Registra un ensayo de Memoria de Trabajo y Actualización (Updating)
   * (Estación 4: Acuario Marino).
   * Compatible con el esquema de exportación JSON/CSV (StorageRepository).
   */
  function createAquariumTrialEvent(params) {
    const {
      sessionId,
      anonChildId,
      trialIndex,
      phase,
      stepIndex,
      targetTool,
      targetSpecies,
      usedTool,
      speciesId,
      outcome,
      isSuccess,
      onsetTimestamp,
      actionTimestamp,
      alarmFired,
      extraContext
    } = params;

    let rawTR = null;
    if (actionTimestamp != null && onsetTimestamp != null) {
      rawTR = Math.max(0, Math.round(actionTimestamp - onsetTimestamp));
    }

    const eventId = generateUid('EVT_AQ');
    const stimulus = `${targetTool || 'unknown'}_to_${targetSpecies || 'unknown'}`;

    return {
      eventId,
      sessionId: sessionId || 'SES_UNASSIGNED',
      anonChildId: anonChildId || 'NINO_01',
      trialIndex: Number(trialIndex) || 0,
      schemaVersion: SCHEMA_VERSION,
      timestampIso: new Date().toISOString(),
      game: 'AQUARIUM_UPDATING',
      level: Number(phase) || 1,
      phase: Number(phase) || 1,
      stepIndex: Number(stepIndex) || 0,
      stimulus,
      stimulusType: 'aquarium_care_order',
      isTarget: true,
      targetTool: targetTool || null,
      targetSpecies: targetSpecies || null,
      usedTool: usedTool || null,
      speciesId: speciesId || null,
      alarmFired: Boolean(alarmFired),
      onsetTimestamp: onsetTimestamp != null ? Math.round(onsetTimestamp) : null,
      onsetObservedAt: onsetTimestamp != null ? Math.round(onsetTimestamp) : null,
      tapTimestamp: actionTimestamp != null ? Math.round(actionTimestamp) : null,
      recordedAt: new Date().toISOString(),
      action: usedTool ? `APPLY_${usedTool.toUpperCase()}` : 'NO_ACTION',
      rawReactionTimeMs: rawTR,
      outcome: outcome || 'UNKNOWN',
      isSuccess: Boolean(isSuccess),
      context: extraContext || {}
    };
  }

  return {
    SCHEMA_VERSION,
    ANTICIPATION_THRESHOLD_MS,
    ANONYMOUS_PROFILES,
    createSession,
    createTrialEvent,
    createMemoryTrialEvent,
    createRescueTrialEvent,
    createAquariumTrialEvent,
    calculateMeanRT,
    calculateSDRT,
    aggregateLevelMetrics
  };
});

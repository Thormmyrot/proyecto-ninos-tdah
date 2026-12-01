/**
 * Neuroaventura: Telemetry & Metrics Engine
 * Módulo puro y testeable para registro de eventos psicométricos (CPT Go/No-Go,
 * Working Memory Span, Stop-Signal Task SSRT y Cognitive Updating) y agregación
 * longitudinal individual y grupal para sincronización con la App Dashboard.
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
  const ANTICIPATION_THRESHOLD_MS = 150;

  // Identificadores anónimos por defecto (sin nombres ni datos personales)
  const ANONYMOUS_PROFILES = [
    { id: 'NINO_01', alias: 'Guardián Ballena', avatar: '🐋', color: '#0284c7' },
    { id: 'NINO_02', alias: 'Guardiana Tucán', avatar: '🦜', color: '#10b981' },
    { id: 'NINO_03', alias: 'Vigía Tortuga', avatar: '🐢', color: '#f59e0b' },
    { id: 'NINO_04', alias: 'Capitana Delfín', avatar: '🐬', color: '#8b5cf6' },
    { id: 'NINO_05', alias: 'Rastreador Jaguar', avatar: '🐆', color: '#ec4899' },
    { id: 'NINO_06', alias: 'Amigo Perezoso', avatar: '🦥', color: '#14b8a6' }
  ];

  function withDifficultyContext(stationNum, extraContext) {
    const base = extraContext && typeof extraContext === 'object' ? { ...extraContext } : {};
    if (!base.difficultyMode && typeof window !== 'undefined' && window.sessionState && typeof window.sessionState.getStationDifficultyMode === 'function') {
      base.difficultyMode = window.sessionState.getStationDifficultyMode(stationNum);
    }
    return base;
  }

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

  function createTrialEvent(params) {
    const {
      sessionId,
      anonChildId,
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
      rawTR = Math.round(tapTimestamp - onsetTimestamp);
    }

    if (isTarget) {
      if (action === 'TAP') {
        if (rawTR != null && rawTR < ANTICIPATION_THRESHOLD_MS) {
          outcome = 'ANTICIPATION';
        } else {
          outcome = 'HIT';
        }
      } else {
        outcome = 'OMISSION';
      }
    } else {
      if (stimulusType === 'WATER_EMPTY') {
        outcome = 'EMPTY_TAP';
      } else if (action === 'TAP') {
        outcome = 'COMMISSION';
      } else {
        outcome = 'CORRECT_REJECTION';
      }
    }

    const eventId = generateUid('EVT');
    const nowIso = new Date().toISOString();
    const resolvedChildId = anonChildId ||
      (typeof window !== 'undefined' && window.sessionState && window.sessionState.currentProfile
        ? window.sessionState.currentProfile.id
        : 'NINO_01');

    return {
      eventId,
      sessionId: sessionId || 'SES_UNASSIGNED',
      anonChildId: resolvedChildId,
      trialIndex: Number(trialIndex) || 0,
      schemaVersion: SCHEMA_VERSION,
      timestampIso: nowIso,
      recordedAt: nowIso,
      game: game || 'BALLENAS_CPT',
      level: Number(level) || 1,
      stimulus: stimulusType || 'whale',
      stimulusType: stimulusType || 'whale',
      isTarget: Boolean(isTarget),
      onsetTimestamp: onsetTimestamp != null ? Math.round(onsetTimestamp) : null,
      onsetObservedAt: onsetTimestamp != null ? Math.round(onsetTimestamp) : null,
      tapTimestamp: tapTimestamp != null ? Math.round(tapTimestamp) : null,
      action: action || 'NO_ACTION',
      rawReactionTimeMs: rawTR,
      outcome,
      hitCoordinates: hitX != null && hitY != null ? { x: Math.round(hitX), y: Math.round(hitY) } : null,
      context: withDifficultyContext(1, extraContext)
    };
  }

  function calculateMeanRT(trials) {
    const validHits = trials.filter(t => t.outcome === 'HIT' && t.rawReactionTimeMs != null && t.rawReactionTimeMs > 0);
    if (validHits.length === 0) return 0;
    const sum = validHits.reduce((acc, t) => acc + t.rawReactionTimeMs, 0);
    return Math.round(sum / validHits.length);
  }

  function calculateSDRT(trials) {
    const validHits = trials.filter(t => t.outcome === 'HIT' && t.rawReactionTimeMs != null && t.rawReactionTimeMs > 0);
    if (validHits.length < 2) return 0;
    const mean = validHits.reduce((acc, t) => acc + t.rawReactionTimeMs, 0) / validHits.length;
    const variance = validHits.reduce((acc, t) => acc + Math.pow(t.rawReactionTimeMs - mean, 2), 0) / (validHits.length - 1);
    return Math.round(Math.sqrt(variance));
  }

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
      context: withDifficultyContext(2, extraContext)
    };
  }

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
      context: withDifficultyContext(3, extraContext)
    };
  }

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
      context: withDifficultyContext(4, extraContext)
    };
  }

  /**
   * Calcula SSRT (Stop-Signal Reaction Time) e indicadores de inhibición motora (Estación 3).
   */
  function calculateSSRT(rescueEvents = []) {
    const sst = Array.isArray(rescueEvents) ? rescueEvents.filter(e => e && e.game === 'RESCUE_SST') : [];
    if (sst.length === 0) {
      return { ssrtMs: null, meanGoRtMs: null, meanSsdMs: null, stopSuccessRate: 0, totalStopTrials: 0 };
    }
    const stopTrials = sst.filter(e => e.signalType === 'STOP' || e.isTarget);
    const goTrials = sst.filter(e => e.signalType === 'GO' && e.rawReactionTimeMs != null && e.rawReactionTimeMs > 0);
    const stopSuccesses = stopTrials.filter(e =>
      e.outcome === 'SUCCESSFUL_STOP' || e.outcome === 'SUCCESSFUL_INHIBITION' || e.outcome === 'STOP_SUCCESS' || e.outcome === 'HIT'
    );
    const ssdValues = stopTrials.map(e => Number(e.ssdMs)).filter(v => Number.isFinite(v) && v > 0);
    const meanSsdMs = ssdValues.length > 0
      ? Math.round(ssdValues.reduce((a, b) => a + b, 0) / ssdValues.length)
      : 350;
    const meanGoRtMs = goTrials.length > 0
      ? Math.round(goTrials.reduce((a, b) => a + b.rawReactionTimeMs, 0) / goTrials.length)
      : 620;
    const ssrtMs = Math.max(120, Math.round(meanGoRtMs - meanSsdMs));
    const stopSuccessRate = stopTrials.length > 0
      ? Math.round((stopSuccesses.length / stopTrials.length) * 100)
      : 0;
    return {
      ssrtMs,
      meanGoRtMs,
      meanSsdMs,
      stopSuccessRate,
      totalStopTrials: stopTrials.length
    };
  }

  /**
   * Construye el resumen analítico individual y grupal (tendencias por niño y del grupo)
   * listo para la segunda aplicación (Dashboard de Progreso e Informes).
   */
  function buildDashboardAnalytics(sessions = [], events = []) {
    const safeSessions = Array.isArray(sessions) ? sessions : [];
    const safeEvents = Array.isArray(events) ? events : [];

    const sessionToChildMap = new Map();
    const sessionToWeekMap = new Map();
    for (const s of safeSessions) {
      if (s && s.sessionId) {
        sessionToChildMap.set(s.sessionId, s.anonChildId || 'NINO_01');
        sessionToWeekMap.set(s.sessionId, Number(s.sessionWeek) || 1);
      }
    }

    const computeSlopeDirection = (values) => {
      if (!Array.isArray(values) || values.length < 2) return 'baseline';
      const first = Number(values[0]) || 0;
      const last = Number(values[values.length - 1]) || 0;
      const delta = last - first;
      if (Math.abs(delta) < 3) return 'stable';
      return delta > 0 ? 'improving' : 'needs_support';
    };

    const childrenReports = ANONYMOUS_PROFILES.map((profile) => {
      const childSessions = safeSessions.filter(s => (s.anonChildId || 'NINO_01') === profile.id);
      const childEvents = safeEvents.filter(e => {
        const cid = e.anonChildId || sessionToChildMap.get(e.sessionId) || 'NINO_01';
        return cid === profile.id;
      });

      const cptEvents = childEvents.filter(e => e.game === 'BALLENAS_CPT');
      const wmEvents = childEvents.filter(e => e.game === 'ANIMALS_WM');
      const sstEvents = childEvents.filter(e => e.game === 'RESCUE_SST');
      const aqEvents = childEvents.filter(e => e.game === 'AQUARIUM_UPDATING');

      const cptHits = cptEvents.filter(e => e.outcome === 'HIT').length;
      const cptTargets = cptEvents.filter(e => e.isTarget).length;
      const cptAccuracy = cptTargets > 0 ? Math.round((cptHits / cptTargets) * 100) : null;
      const cptMeanRT = calculateMeanRT(cptEvents);
      const cptSDRT = calculateSDRT(cptEvents);

      const wmCorrect = wmEvents.filter(e => e.outcome === 'SPAN_SUCCESS' || e.outcome === 'HIT' || e.outcome === 'CORRECT').length;
      const wmAccuracy = wmEvents.length > 0 ? Math.round((wmCorrect / wmEvents.length) * 100) : null;
      const maxSpanReached = wmEvents.reduce((max, e) => Math.max(max, Number(e.span) || 0), 0);

      const sstSummary = calculateSSRT(sstEvents);

      const aqSuccesses = aqEvents.filter(e => e.isSuccess || e.outcome === 'CARE_SUCCESS' || e.outcome === 'HIT').length;
      const aqAccuracy = aqEvents.length > 0 ? Math.round((aqSuccesses / aqEvents.length) * 100) : null;
      const aqAlarmEvents = aqEvents.filter(e => e.alarmFired && e.rawReactionTimeMs != null);
      const aqReorganizationLatencyMs = aqAlarmEvents.length > 0
        ? Math.round(aqAlarmEvents.reduce((a, b) => a + b.rawReactionTimeMs, 0) / aqAlarmEvents.length)
        : null;

      // Serie temporal por semana (Semanas 1..4+)
      const weeksSet = new Set([
        ...childSessions.map(s => Number(s.sessionWeek) || 1),
        ...childEvents.map(e => sessionToWeekMap.get(e.sessionId) || 1)
      ]);
      const sortedWeeks = Array.from(weeksSet).sort((a, b) => a - b);
      const weeklyTimeline = sortedWeeks.map((week) => {
        const weekEvents = childEvents.filter(e => (sessionToWeekMap.get(e.sessionId) || 1) === week);
        const wHits = weekEvents.filter(e =>
          e.outcome === 'HIT' || e.outcome === 'SPAN_SUCCESS' || e.outcome === 'SUCCESSFUL_INHIBITION' || e.isSuccess
        ).length;
        const wRate = weekEvents.length > 0 ? Math.round((wHits / weekEvents.length) * 100) : 0;
        return {
          sessionWeek: week,
          totalEvents: weekEvents.length,
          globalSuccessRate: wRate,
          meanRtMs: calculateMeanRT(weekEvents)
        };
      });

      const trendDirection = computeSlopeDirection(weeklyTimeline.map(w => w.globalSuccessRate));

      return {
        anonChildId: profile.id,
        alias: profile.alias,
        avatar: profile.avatar,
        color: profile.color,
        totalSessions: childSessions.length,
        totalEvents: childEvents.length,
        lastActiveAt: childEvents.length > 0
          ? childEvents[childEvents.length - 1].timestampIso || childEvents[childEvents.length - 1].recordedAt
          : null,
        domains: {
          station1_sustainedAttention: {
            totalTrials: cptEvents.length,
            accuracyPct: cptAccuracy,
            meanReactionTimeMs: cptMeanRT,
            sdReactionTimeMs: cptSDRT,
            commissions: cptEvents.filter(e => e.outcome === 'COMMISSION').length,
            omissions: cptEvents.filter(e => e.outcome === 'OMISSION').length,
            anticipations: cptEvents.filter(e => e.outcome === 'ANTICIPATION').length
          },
          station2_workingMemory: {
            totalTrials: wmEvents.length,
            accuracyPct: wmAccuracy,
            maxSpanReached
          },
          station3_motorInhibition: {
            totalTrials: sstEvents.length,
            stopSuccessRatePct: sstSummary.stopSuccessRate,
            ssrtMs: sstSummary.ssrtMs,
            meanSsdMs: sstSummary.meanSsdMs
          },
          station4_cognitiveUpdating: {
            totalTrials: aqEvents.length,
            accuracyPct: aqAccuracy,
            reorganizationLatencyMs: aqReorganizationLatencyMs
          }
        },
        weeklyTimeline,
        individualTrend: trendDirection
      };
    });

    const activeChildren = childrenReports.filter(c => c.totalEvents > 0);
    const avgOf = (arr) => arr.length > 0 ? Math.round(arr.reduce((a, b) => a + b, 0) / arr.length) : null;

    const groupSummary = {
      totalRegisteredProfiles: ANONYMOUS_PROFILES.length,
      activeProfilesCount: activeChildren.length,
      totalCohortSessions: safeSessions.length,
      totalCohortEvents: safeEvents.length,
      cohortDomainAverages: {
        station1AccuracyPct: avgOf(activeChildren.map(c => c.domains.station1_sustainedAttention.accuracyPct).filter(v => v != null)),
        station1MeanRtMs: avgOf(activeChildren.map(c => c.domains.station1_sustainedAttention.meanReactionTimeMs).filter(v => v > 0)),
        station1SdRtMs: avgOf(activeChildren.map(c => c.domains.station1_sustainedAttention.sdReactionTimeMs).filter(v => v > 0)),
        station2AccuracyPct: avgOf(activeChildren.map(c => c.domains.station2_workingMemory.accuracyPct).filter(v => v != null)),
        station2MaxSpanAvg: avgOf(activeChildren.map(c => c.domains.station2_workingMemory.maxSpanReached).filter(v => v > 0)),
        station3StopSuccessPct: avgOf(activeChildren.map(c => c.domains.station3_motorInhibition.stopSuccessRatePct).filter(v => v > 0)),
        station3MeanSsrtMs: avgOf(activeChildren.map(c => c.domains.station3_motorInhibition.ssrtMs).filter(v => v != null)),
        station4AccuracyPct: avgOf(activeChildren.map(c => c.domains.station4_cognitiveUpdating.accuracyPct).filter(v => v != null))
      }
    };

    return {
      generatedAtIso: new Date().toISOString(),
      children: childrenReports,
      groupSummary
    };
  }

  function createConfigChangeEvent(params = {}) {
    const {
      sessionId,
      anonChildId,
      station,
      stationName,
      level,
      previousMode,
      newMode,
      direction,
      changeType,
      changedParams,
      configSnapshot
    } = params;

    const nowIso = new Date().toISOString();
    const resolvedChildId = anonChildId ||
      (typeof window !== 'undefined' && window.sessionState && window.sessionState.currentProfile
        ? window.sessionState.currentProfile.id
        : 'NINO_01');

    return {
      eventId: generateUid('EVT_CFG'),
      sessionId: sessionId || 'SES_UNASSIGNED',
      anonChildId: resolvedChildId,
      schemaVersion: SCHEMA_VERSION,
      timestampIso: nowIso,
      recordedAt: nowIso,
      game: 'DIFFICULTY_AUDIT',
      station: Number(station) || 1,
      stationName: stationName || `Estación ${Number(station) || 1}`,
      level: level != null ? Number(level) : null,
      previousMode: previousMode || 'normal',
      newMode: newMode || 'normal',
      direction: direction || 'SAME',
      changeType: changeType || 'MODE_CHANGE',
      outcome: 'DIFFICULTY_CHANGE',
      action: `SET_DIFFICULTY_${String(newMode || 'normal').toUpperCase()}`,
      stimulus: `station_${Number(station) || 1}_${String(newMode || 'normal')}`,
      changedParams: changedParams || null,
      configSnapshot: configSnapshot || null,
      context: {
        station: Number(station) || 1,
        previousMode: previousMode || 'normal',
        newMode: newMode || 'normal',
        direction: direction || 'SAME',
        changeType: changeType || 'MODE_CHANGE',
        changedParams: changedParams || null,
        configSnapshot: configSnapshot || null
      }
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
    createConfigChangeEvent,
    calculateMeanRT,
    calculateSDRT,
    calculateSSRT,
    aggregateLevelMetrics,
    buildDashboardAnalytics
  };
});

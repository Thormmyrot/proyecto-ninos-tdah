/**
 * Neuroaventura Docente: Motor de Analítica Clínica y Pedagógica
 * Módulo puro (sin dependencias DOM ni externas) para procesar telemetría multi-tablet,
 * calcular indicadores por las 4 estaciones neurocognitivas, agrupar por semanas ISO,
 * detectar alertas tempranas y construir el modelo de reporte semanal.
 */

export const STATION_CATALOG = Object.freeze({
  1: Object.freeze({
    id: 1,
    gameCode: 'BALLENAS_CPT',
    name: 'Mirador de Ballenas',
    shortName: 'Est. 1 · Ballenas',
    domain: 'Atención Sostenida y Selectiva (CPT Go/No-Go)',
    icon: '🐋',
    color: '#0284c7'
  }),
  2: Object.freeze({
    id: 2,
    gameCode: 'ANIMALS_WM',
    name: 'Selva de los Animales',
    shortName: 'Est. 2 · Selva',
    domain: 'Memoria de Trabajo Auditivo-Secuencial',
    icon: '🦜',
    color: '#059669'
  }),
  3: Object.freeze({
    id: 3,
    gameCode: 'RESCUE_SST',
    name: 'Ruta de Rescate',
    shortName: 'Est. 3 · Rescate',
    domain: 'Control Inhibitorio Motor (Stop-Signal)',
    icon: '🚑',
    color: '#e11d48'
  }),
  4: Object.freeze({
    id: 4,
    gameCode: 'AQUARIUM_UPDATING',
    name: 'Acuario Marino',
    shortName: 'Est. 4 · Acuario',
    domain: 'Flexibilidad Cognitiva y Updating',
    icon: '🐬',
    color: '#0891b2'
  })
});

export function extractEventTimestamp(ev) {
  return ev?.timestampIso || ev?.recordedAt || ev?.timestamp || '';
}

export function extractDateKey(isoOrDate) {
  if (!isoOrDate) return '';
  const m = String(isoOrDate).match(/^(\d{4}-\d{2}-\d{2})/);
  return m ? m[1] : '';
}

export function formatShortDate(dateKey) {
  const m = String(dateKey || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return dateKey || 'Sin fecha';
  return `${m[3]}/${m[2]}/${m[1]}`;
}

/**
 * Calcula clave semanal ISO-8601 (YYYY-Www) en UTC a partir de fecha YYYY-MM-DD o ISO.
 */
export function getIsoWeekKey(isoOrDate) {
  const dateKey = extractDateKey(isoOrDate);
  if (!dateKey) return '';
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (Number.isNaN(dt.getTime())) return '';
  const dayNum = dt.getUTCDay() || 7;
  dt.setUTCDate(dt.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(dt.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil((((dt - yearStart) / 86400000) + 1) / 7);
  return `${dt.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

/**
 * Devuelve el rango Lunes..Domingo { startDate, endDate, label } para una clave YYYY-Www.
 */
export function getWeekRange(weekKey) {
  const m = String(weekKey || '').match(/^(\d{4})-W(\d{2})$/);
  if (!m) {
    return { weekKey: String(weekKey || ''), startDate: '', endDate: '', label: 'Semana sin definir' };
  }
  const year = Number(m[1]);
  const week = Number(m[2]);
  const jan4 = new Date(Date.UTC(year, 0, 4));
  const jan4Day = jan4.getUTCDay() || 7;
  const mondayW1 = new Date(jan4);
  mondayW1.setUTCDate(jan4.getUTCDate() - (jan4Day - 1));
  const monday = new Date(mondayW1);
  monday.setUTCDate(mondayW1.getUTCDate() + (week - 1) * 7);
  const sunday = new Date(monday);
  sunday.setUTCDate(monday.getUTCDate() + 6);

  const fmtIso = (d) => d.toISOString().slice(0, 10);
  const startDate = fmtIso(monday);
  const endDate = fmtIso(sunday);
  return {
    weekKey: `${year}-W${String(week).padStart(2, '0')}`,
    startDate,
    endDate,
    label: `Semana ${week} (${formatShortDate(startDate)} al ${formatShortDate(endDate)})`
  };
}

export function getPreviousWeekKey(weekKey) {
  const range = getWeekRange(weekKey);
  if (!range.startDate) return '';
  const [y, m, d] = range.startDate.split('-').map(Number);
  const prev = new Date(Date.UTC(y, m - 1, d - 7));
  return getIsoWeekKey(prev.toISOString().slice(0, 10));
}

export function extractRtMs(ev) {
  const val = Number(
    ev?.rawReactionTimeMs ??
    ev?.rtMs ??
    ev?.reactionTimeMs ??
    ev?.context?.reactionTimeMs ??
    ev?.extraContext?.reactionTimeMs
  );
  return Number.isFinite(val) && val > 0 ? val : NaN;
}

export function extractContextVal(ev, key) {
  const raw = ev?.context?.[key] ?? ev?.extraContext?.[key] ?? ev?.[key];
  const num = Number(raw);
  return Number.isFinite(num) ? num : NaN;
}

export function mean(nums) {
  const valid = (nums || []).filter((n) => Number.isFinite(n));
  if (!valid.length) return 0;
  return Math.round(valid.reduce((a, b) => a + b, 0) / valid.length);
}

export function stdDev(nums) {
  const valid = (nums || []).filter((n) => Number.isFinite(n));
  if (valid.length < 2) return 0;
  const avg = valid.reduce((a, b) => a + b, 0) / valid.length;
  const variance = valid.reduce((acc, v) => acc + (v - avg) * (v - avg), 0) / (valid.length - 1);
  return Math.round(Math.sqrt(variance));
}

export function isDifficultyAuditEvent(ev) {
  if (!ev) return false;
  const game = String(ev.game || '').toUpperCase();
  const out = String(ev.outcome || '').toUpperCase();
  return game === 'DIFFICULTY_AUDIT' || out === 'DIFFICULTY_CHANGE';
}

export function resolveStationNumber(ev) {
  if (!ev || isDifficultyAuditEvent(ev)) return 0;
  const game = String(ev.game || '').toUpperCase();
  if (game === 'BALLENAS_CPT') return 1;
  if (game === 'ANIMALS_WM') return 2;
  if (game === 'RESCUE_SST') return 3;
  if (game === 'AQUARIUM_UPDATING') return 4;
  const mod = String(ev.module || ev.station || '').toLowerCase();
  if (mod.includes('animal') || mod.includes('memory') || mod.includes('2')) return 2;
  if (mod.includes('rescue') || mod.includes('sst') || mod.includes('3')) return 3;
  if (mod.includes('aquarium') || mod.includes('updating') || mod.includes('4')) return 4;
  return 1;
}

export function isSuccessEvent(ev) {
  if (!ev || isDifficultyAuditEvent(ev)) return false;
  if (typeof ev.isSuccess === 'boolean') return ev.isSuccess;
  const out = String(ev.outcome || '').toUpperCase();
  if (!out || out === 'INCORRECT' || out === 'EMPTY_TAP') return false;
  return (
    out === 'HIT' ||
    out === 'CORRECT' ||
    out === 'CORRECT_REJECTION' ||
    out === 'SPAN_SUCCESS' ||
    out === 'CARE_SUCCESS' ||
    out === 'GO_SUCCESS' ||
    out === 'SUCCESSFUL_STOP' ||
    out === 'SUCCESSFUL_INHIBITION' ||
    out === 'STOP_SUCCESS'
  );
}

export function classifyEvents(events = []) {
  const byStation = { 1: [], 2: [], 3: [], 4: [] };
  const auditEvents = [];
  for (const ev of events) {
    if (!ev) continue;
    if (isDifficultyAuditEvent(ev)) {
      auditEvents.push(ev);
      continue;
    }
    const st = resolveStationNumber(ev);
    if (byStation[st]) byStation[st].push(ev);
  }
  return { byStation, auditEvents };
}

export function calculateStationMetrics(stationNum, stationEvents = []) {
  const trials = stationEvents.filter((e) => String(e.outcome || '').toUpperCase() !== 'EMPTY_TAP');
  const successes = trials.filter(isSuccessEvent).length;
  const accuracyPct = trials.length > 0 ? Math.round((successes / trials.length) * 100) : null;
  const rts = stationEvents.map(extractRtMs).filter((n) => Number.isFinite(n) && n > 0);
  const meanRtMs = mean(rts);
  const sdRtMs = stdDev(rts);

  const base = {
    station: stationNum,
    meta: STATION_CATALOG[stationNum],
    totalEvents: stationEvents.length,
    totalTrials: trials.length,
    successes,
    accuracyPct,
    meanRtMs,
    sdRtMs
  };

  if (stationNum === 1) {
    const hits = stationEvents.filter((e) => e.outcome === 'HIT').length;
    const commissions = stationEvents.filter((e) => e.outcome === 'COMMISSION').length;
    const omissions = stationEvents.filter((e) => e.outcome === 'OMISSION').length;
    const anticipations = stationEvents.filter((e) => e.outcome === 'ANTICIPATION').length;
    const targets = stationEvents.filter((e) => e.isTarget).length;
    return {
      ...base,
      hits,
      commissions,
      omissions,
      anticipations,
      targetHitRatePct: targets > 0 ? Math.round((hits / targets) * 100) : accuracyPct
    };
  }

  if (stationNum === 2) {
    const maxSpan = stationEvents.reduce((m, e) => Math.max(m, Number(e.span) || 0), 0);
    const intrusions = stationEvents.filter((e) => e.outcome === 'INTRUSION').length;
    const inversions = stationEvents.filter((e) => e.outcome === 'INVERSION').length;
    const repetitions = stationEvents.filter((e) => e.outcome === 'REPETITION').length;
    return {
      ...base,
      maxSpan,
      intrusions,
      inversions,
      repetitions
    };
  }

  if (stationNum === 3) {
    const stopTrials = stationEvents.filter((e) => e.signalType === 'STOP' || e.isTarget);
    const goTrials = stationEvents.filter((e) => e.signalType === 'GO' && extractRtMs(e) > 0);
    const stopSuccesses = stopTrials.filter(isSuccessEvent).length;
    const commissions = stationEvents.filter((e) => e.outcome === 'COMMISSION').length;
    const ssdVals = stopTrials.map((e) => extractContextVal(e, 'ssdMs')).filter((n) => Number.isFinite(n) && n > 0);
    const meanSsdMs = ssdVals.length ? mean(ssdVals) : null;
    const meanGoRtMs = goTrials.length ? mean(goTrials.map(extractRtMs)) : null;
    const ssrtMs = meanGoRtMs != null && meanSsdMs != null ? Math.max(120, Math.round(meanGoRtMs - meanSsdMs)) : null;
    const stopSuccessRatePct = stopTrials.length ? Math.round((stopSuccesses / stopTrials.length) * 100) : null;
    return {
      ...base,
      stopTrials: stopTrials.length,
      stopSuccesses,
      stopSuccessRatePct,
      commissions,
      meanSsdMs,
      ssrtMs
    };
  }

  // Estación 4
  const alarmEvents = stationEvents.filter((e) => e.alarmFired && extractRtMs(e) > 0);
  const reorgLatencyMs = alarmEvents.length ? mean(alarmEvents.map(extractRtMs)) : null;
  const updatingErrors = stationEvents.filter((e) => e.outcome === 'UPDATING_ERROR' || e.outcome === 'INCORRECT').length;
  const welfares = stationEvents.map((e) => extractContextVal(e, 'welfare')).filter((n) => Number.isFinite(n));
  return {
    ...base,
    reorgLatencyMs,
    updatingErrors,
    avgWelfarePct: welfares.length ? mean(welfares) : null
  };
}

export function resolveSessionDateKey(session, sessionEvents = []) {
  const fromSession = extractDateKey(session?.sessionDate || session?.updatedAt || session?.startedAt);
  if (fromSession) return fromSession;
  for (const ev of sessionEvents) {
    const dk = extractDateKey(extractEventTimestamp(ev));
    if (dk) return dk;
  }
  return '';
}

export function buildSessionSummaries(sessions = [], events = [], annotations = []) {
  const eventsBySession = new Map();
  for (const ev of events) {
    if (!ev) continue;
    const sid = ev.sessionId || 'SES_SIN_ID';
    if (!eventsBySession.has(sid)) eventsBySession.set(sid, []);
    eventsBySession.get(sid).push(ev);
  }

  const sessionIdsSeen = new Set();
  const mergedSessions = [];

  for (const s of sessions) {
    if (!s || !s.sessionId) continue;
    sessionIdsSeen.add(s.sessionId);
    mergedSessions.push(s);
  }

  // Sintetizar sesiones huérfanas si existen eventos sin objeto session
  for (const [sid, evs] of eventsBySession.entries()) {
    if (!sessionIdsSeen.has(sid) && evs.length > 0) {
      mergedSessions.push({
        sessionId: sid,
        anonChildId: evs[0].anonChildId || 'NINO_01',
        startedAt: extractEventTimestamp(evs[0]),
        updatedAt: extractEventTimestamp(evs[evs.length - 1]),
        totalStars: 0,
        synthetic: true
      });
    }
  }

  const notesBySession = new Map();
  for (const note of annotations) {
    if (!note || !note.sessionId) continue;
    if (!notesBySession.has(note.sessionId)) notesBySession.set(note.sessionId, []);
    notesBySession.get(note.sessionId).push(note);
  }

  return mergedSessions.map((s) => {
    const sEvents = eventsBySession.get(s.sessionId) || [];
    const { byStation, auditEvents } = classifyEvents(sEvents);
    const trialEvents = [...byStation[1], ...byStation[2], ...byStation[3], ...byStation[4]];
    const validTrials = trialEvents.filter((e) => e.outcome !== 'EMPTY_TAP');
    const successes = validTrials.filter(isSuccessEvent).length;
    const accuracyPct = validTrials.length ? Math.round((successes / validTrials.length) * 100) : null;
    const rts = trialEvents.map(extractRtMs).filter((n) => Number.isFinite(n) && n > 0);
    const dateKey = resolveSessionDateKey(s, sEvents);
    const weekKey = getIsoWeekKey(dateKey) || (s.sessionWeek ? `W${s.sessionWeek}` : '');
    const stationsPlayed = [1, 2, 3, 4].filter((num) => byStation[num].length > 0);
    const sessionNotes = (notesBySession.get(s.sessionId) || []).slice()
      .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));

    return {
      sessionId: s.sessionId,
      childId: s.anonChildId || 'NINO_01',
      dateKey,
      shortDate: formatShortDate(dateKey),
      weekKey,
      startedAt: s.startedAt || s.updatedAt || '',
      updatedAt: s.updatedAt || s.startedAt || '',
      totalStars: Number(s.totalStars) || 0,
      difficultyModes: s.difficultyModes || null,
      stationsPlayed,
      totalTrials: validTrials.length,
      accuracyPct,
      meanRtMs: mean(rts),
      sdRtMs: stdDev(rts),
      auditChangesCount: auditEvents.length,
      annotations: sessionNotes,
      sourceDeviceId: s.sourceDeviceId || null
    };
  }).sort((a, b) => String(b.dateKey || b.updatedAt).localeCompare(String(a.dateKey || a.updatedAt)));
}

export function buildChildReport(student, allSessions = [], allEvents = [], allAnnotations = []) {
  const childId = student.id;
  const childSessions = allSessions.filter((s) => (s.anonChildId || 'NINO_01') === childId);
  const childEvents = allEvents.filter((e) => (e.anonChildId || 'NINO_01') === childId);
  const childAnnotations = allAnnotations.filter((n) => n.childId === childId);

  const { byStation, auditEvents } = classifyEvents(childEvents);
  const stations = {
    1: calculateStationMetrics(1, byStation[1]),
    2: calculateStationMetrics(2, byStation[2]),
    3: calculateStationMetrics(3, byStation[3]),
    4: calculateStationMetrics(4, byStation[4])
  };

  const allTrialEvents = [...byStation[1], ...byStation[2], ...byStation[3], ...byStation[4]];
  const validTrials = allTrialEvents.filter((e) => e.outcome !== 'EMPTY_TAP');
  const totalSuccesses = validTrials.filter(isSuccessEvent).length;
  const globalAccuracyPct = validTrials.length ? Math.round((totalSuccesses / validTrials.length) * 100) : null;
  const allRts = allTrialEvents.map(extractRtMs).filter((n) => Number.isFinite(n) && n > 0);
  const globalMeanRtMs = mean(allRts);
  const globalSdRtMs = stdDev(allRts);

  const sessionSummaries = buildSessionSummaries(childSessions, childEvents, childAnnotations);

  // Serie semanal ISO
  const weekMap = new Map();
  const ensureWeek = (wk) => {
    if (!wk) return null;
    if (!weekMap.has(wk)) {
      weekMap.set(wk, {
        weekKey: wk,
        range: getWeekRange(wk),
        sessions: [],
        events: [],
        annotations: []
      });
    }
    return weekMap.get(wk);
  };

  sessionSummaries.forEach((ss) => {
    const b = ensureWeek(ss.weekKey);
    if (b) b.sessions.push(ss);
  });
  allTrialEvents.forEach((ev) => {
    const wk = getIsoWeekKey(extractEventTimestamp(ev));
    const b = ensureWeek(wk);
    if (b) b.events.push(ev);
  });
  childAnnotations.forEach((n) => {
    const wk = n.weekKey || getIsoWeekKey(n.sessionDate || n.createdAt);
    const b = ensureWeek(wk);
    if (b) b.annotations.push(n);
  });

  const weeklyTimeline = Array.from(weekMap.values())
    .sort((a, b) => a.weekKey.localeCompare(b.weekKey))
    .map((w) => {
      const wTrials = w.events.filter((e) => e.outcome !== 'EMPTY_TAP');
      const wSucc = wTrials.filter(isSuccessEvent).length;
      const wRts = w.events.map(extractRtMs).filter((n) => Number.isFinite(n) && n > 0);
      return {
        weekKey: w.weekKey,
        label: w.range.label,
        sessionCount: w.sessions.length,
        totalTrials: wTrials.length,
        accuracyPct: wTrials.length ? Math.round((wSucc / wTrials.length) * 100) : null,
        meanRtMs: mean(wRts),
        sdRtMs: stdDev(wRts),
        annotationsCount: w.annotations.length
      };
    });

  // Tendencia comparando últimas 2 semanas con datos
  const weeksWithData = weeklyTimeline.filter((w) => w.accuracyPct != null);
  let trend = 'baseline';
  let weeklyDeltaAcc = null;
  if (weeksWithData.length >= 2) {
    const prev = weeksWithData[weeksWithData.length - 2];
    const curr = weeksWithData[weeksWithData.length - 1];
    weeklyDeltaAcc = curr.accuracyPct - prev.accuracyPct;
    if (Math.abs(weeklyDeltaAcc) < 3) trend = 'stable';
    else trend = weeklyDeltaAcc > 0 ? 'improving' : 'needs_support';
  }

  // Alertas pedagógicas/clínicas
  const alerts = [];
  if (globalAccuracyPct !== null && globalAccuracyPct < 65) {
    alerts.push({ level: 'warning', code: 'LOW_ACCURACY', message: `Precisión global baja (${globalAccuracyPct}%)` });
  }
  if (stations[1].commissions >= 4 || stations[3].commissions >= 4) {
    alerts.push({ level: 'info', code: 'HIGH_IMPULSIVITY', message: 'Comisiones elevadas (impulsividad en Go/No-Go o Stop)' });
  }
  if (globalSdRtMs > 260) {
    alerts.push({ level: 'info', code: 'HIGH_IIV', message: `Variabilidad TR elevada (IIV: ${globalSdRtMs} ms)` });
  }
  if (trend === 'needs_support') {
    alerts.push({ level: 'warning', code: 'WEEKLY_DROP', message: `Descenso semanal de precisión (${weeklyDeltaAcc} pts)` });
  }

  const totalStars = childSessions.reduce((acc, s) => Math.max(acc, Number(s.totalStars) || 0), 0);
  const lastActive = sessionSummaries[0]?.dateKey || extractDateKey(student.lastSyncedAt) || null;

  return {
    student,
    totalSessions: sessionSummaries.length,
    totalTrials: validTrials.length,
    totalStars,
    globalAccuracyPct,
    globalMeanRtMs,
    globalSdRtMs,
    stations,
    auditEvents: auditEvents.slice().sort((a, b) =>
      String(extractEventTimestamp(b)).localeCompare(String(extractEventTimestamp(a)))
    ),
    sessionSummaries,
    weeklyTimeline,
    annotationsCount: childAnnotations.length,
    trend,
    weeklyDeltaAcc,
    alerts,
    lastActive
  };
}

export function buildCohortOverview(students = [], sessions = [], events = [], annotations = []) {
  const childReports = students.map((st) => buildChildReport(st, sessions, events, annotations));
  const activeReports = childReports.filter((r) => r.totalTrials > 0 || r.totalSessions > 0);
  const avgNullable = (arr) => {
    const valid = arr.filter((v) => v != null && Number.isFinite(v));
    if (!valid.length) return null;
    return Math.round(valid.reduce((a, b) => a + b, 0) / valid.length);
  };

  // Recoger todas las semanas presentes en sesiones, eventos o anotaciones
  const weeksSet = new Set();
  childReports.forEach((r) => r.weeklyTimeline.forEach((w) => weeksSet.add(w.weekKey)));
  annotations.forEach((n) => {
    const wk = n.weekKey || getIsoWeekKey(n.sessionDate || n.createdAt);
    if (wk) weeksSet.add(wk);
  });
  const availableWeeks = Array.from(weeksSet).filter(Boolean).sort((a, b) => b.localeCompare(a));

  const stationCohortAverages = [1, 2, 3, 4].map((stNum) => ({
    station: stNum,
    meta: STATION_CATALOG[stNum],
    avgAccuracyPct: avgNullable(activeReports.map((r) => r.stations[stNum].accuracyPct)),
    avgMeanRtMs: avgNullable(activeReports.map((r) => r.stations[stNum].meanRtMs || null))
  }));

  const weeklyCohortTrend = availableWeeks
    .slice()
    .sort((a, b) => a.localeCompare(b))
    .map((wk) => {
      const weekSlices = childReports
        .map((r) => r.weeklyTimeline.find((w) => w.weekKey === wk))
        .filter(Boolean);
      return {
        weekKey: wk,
        range: getWeekRange(wk),
        activeStudents: weekSlices.filter((w) => w.totalTrials > 0).length,
        totalSessions: weekSlices.reduce((acc, w) => acc + w.sessionCount, 0),
        totalTrials: weekSlices.reduce((acc, w) => acc + w.totalTrials, 0),
        avgAccuracyPct: avgNullable(weekSlices.map((w) => w.accuracyPct)),
        avgMeanRtMs: avgNullable(weekSlices.map((w) => w.meanRtMs || null))
      };
    });

  return {
    totalStudents: students.length,
    activeStudents: activeReports.length,
    totalSessions: childReports.reduce((acc, r) => acc + r.totalSessions, 0),
    totalTrials: childReports.reduce((acc, r) => acc + r.totalTrials, 0),
    totalAnnotations: annotations.length,
    cohortAccuracyPct: avgNullable(activeReports.map((r) => r.globalAccuracyPct)),
    cohortMeanRtMs: avgNullable(activeReports.map((r) => r.globalMeanRtMs || null)),
    stationCohortAverages,
    weeklyCohortTrend,
    availableWeeks,
    children: childReports
  };
}

/**
 * Construye el modelo estructurado para el Reporte Semanal (Individual o Grupal)
 * consumido tanto por la vista previa HTML como por el generador PDF binario.
 */
export function buildWeeklyReportModel({
  weekKey,
  childId = 'ALL',
  students = [],
  sessions = [],
  events = [],
  annotations = [],
  settings = {}
}) {
  const targetWeek = weekKey || getIsoWeekKey(new Date().toISOString()) || '2026-W47';
  const prevWeek = getPreviousWeekKey(targetWeek);
  const weekRange = getWeekRange(targetWeek);

  const scopeStudents = childId === 'ALL'
    ? students
    : students.filter((s) => s.id === childId);

  const studentIds = new Set(scopeStudents.map((s) => s.id));
  const studentNameMap = new Map(scopeStudents.map((s) => [s.id, s]));

  const filterByWeek = (targetWk) => {
    const wSessions = sessions.filter((s) => {
      if (!studentIds.has(s.anonChildId || 'NINO_01')) return false;
      const dk = resolveSessionDateKey(s, events.filter((e) => e.sessionId === s.sessionId));
      return getIsoWeekKey(dk) === targetWk;
    });
    const sessionIdSet = new Set(wSessions.map((s) => s.sessionId));
    const wEvents = events.filter((e) => {
      if (!studentIds.has(e.anonChildId || 'NINO_01')) return false;
      const evWk = getIsoWeekKey(extractEventTimestamp(e));
      if (evWk) return evWk === targetWk;
      return sessionIdSet.has(e.sessionId);
    });
    const wNotes = annotations.filter((n) => {
      if (!studentIds.has(n.childId)) return false;
      const noteWk = n.weekKey || getIsoWeekKey(n.sessionDate || n.createdAt);
      return noteWk === targetWk;
    });
    return { wSessions, wEvents, wNotes };
  };

  const curr = filterByWeek(targetWeek);
  const prev = filterByWeek(prevWeek);

  const { byStation: currStations, auditEvents: currAudit } = classifyEvents(curr.wEvents);
  const { byStation: prevStations } = classifyEvents(prev.wEvents);

  const stationBreakdown = [1, 2, 3, 4].map((stNum) => {
    const current = calculateStationMetrics(stNum, currStations[stNum]);
    const previous = calculateStationMetrics(stNum, prevStations[stNum]);
    const accDelta = current.accuracyPct != null && previous.accuracyPct != null
      ? current.accuracyPct - previous.accuracyPct
      : null;
    const rtDelta = current.meanRtMs > 0 && previous.meanRtMs > 0
      ? current.meanRtMs - previous.meanRtMs
      : null;
    return {
      station: stNum,
      meta: STATION_CATALOG[stNum],
      current,
      previous,
      accDelta,
      rtDelta
    };
  });

  const allCurrTrials = [...currStations[1], ...currStations[2], ...currStations[3], ...currStations[4]]
    .filter((e) => e.outcome !== 'EMPTY_TAP');
  const allPrevTrials = [...prevStations[1], ...prevStations[2], ...prevStations[3], ...prevStations[4]]
    .filter((e) => e.outcome !== 'EMPTY_TAP');

  const currAcc = allCurrTrials.length
    ? Math.round((allCurrTrials.filter(isSuccessEvent).length / allCurrTrials.length) * 100)
    : null;
  const prevAcc = allPrevTrials.length
    ? Math.round((allPrevTrials.filter(isSuccessEvent).length / allPrevTrials.length) * 100)
    : null;

  const currRts = allCurrTrials.map(extractRtMs).filter((n) => Number.isFinite(n) && n > 0);
  const prevRts = allPrevTrials.map(extractRtMs).filter((n) => Number.isFinite(n) && n > 0);

  const currMeanRt = mean(currRts);
  const prevMeanRt = mean(prevRts);
  const currSdRt = stdDev(currRts);

  const sessionSummaries = buildSessionSummaries(curr.wSessions, curr.wEvents, curr.wNotes).map((ss) => ({
    ...ss,
    childName: studentNameMap.get(ss.childId)?.name || ss.childId
  }));

  const sortedAnnotations = curr.wNotes.slice().sort((a, b) =>
    String(a.sessionDate || a.createdAt || '').localeCompare(String(b.sessionDate || b.createdAt || ''))
  ).map((n) => ({
    ...n,
    childName: studentNameMap.get(n.childId)?.name || n.childId
  }));

  const perStudentRows = scopeStudents.map((st) => {
    const rep = buildChildReport(st, curr.wSessions, curr.wEvents, curr.wNotes);
    return {
      childId: st.id,
      name: st.name,
      avatar: st.avatar || '🐋',
      tabletLabel: st.tabletLabel || '',
      sessionsCount: rep.totalSessions,
      trialsCount: rep.totalTrials,
      accuracyPct: rep.globalAccuracyPct,
      meanRtMs: rep.globalMeanRtMs,
      sdRtMs: rep.globalSdRtMs,
      annotationsCount: rep.annotationsCount
    };
  });

  const isIndividual = childId !== 'ALL' && scopeStudents.length === 1;
  const targetStudent = isIndividual ? scopeStudents[0] : null;

  return {
    generatedAtIso: new Date().toISOString(),
    scope: isIndividual ? 'INDIVIDUAL' : 'GROUP',
    weekKey: targetWeek,
    prevWeekKey: prevWeek,
    weekRange,
    institutionName: settings.institutionName || 'Escuela Particular Jacobo Rousseau',
    teacherName: settings.teacherName || 'Docente Supervisor',
    targetStudent,
    summary: {
      studentsCount: scopeStudents.length,
      sessionsCount: sessionSummaries.length,
      trialsCount: allCurrTrials.length,
      annotationsCount: sortedAnnotations.length,
      accuracyPct: currAcc,
      accuracyDelta: currAcc != null && prevAcc != null ? currAcc - prevAcc : null,
      meanRtMs: currMeanRt,
      meanRtDelta: currMeanRt > 0 && prevMeanRt > 0 ? currMeanRt - prevMeanRt : null,
      sdRtMs: currSdRt
    },
    stationBreakdown,
    perStudentRows,
    sessions: sessionSummaries,
    annotations: sortedAnnotations,
    auditEvents: currAudit.slice().sort((a, b) =>
      String(extractEventTimestamp(b)).localeCompare(String(extractEventTimestamp(a)))
    )
  };
}

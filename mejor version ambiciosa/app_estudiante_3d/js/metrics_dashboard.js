/**
 * Neuroaventura: Dashboard Local de Monitoreo y Métricas Clínicas
 * Accesible desde el botón "📊 Métricas" en todos los Paneles de Ajuste.
 * 100% offline (SVG nativo sin dependencias externas).
 */

let activeTab = 'overview';
let selectedIndividualMetric = 'rtMs';
let dashboardModalEl = null;

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function mean(arr) {
  const nums = arr.filter((n) => Number.isFinite(n));
  if (!nums.length) return 0;
  return Math.round(nums.reduce((a, b) => a + b, 0) / nums.length);
}

function stdDev(arr) {
  const nums = arr.filter((n) => Number.isFinite(n));
  if (nums.length < 2) return 0;
  const avg = nums.reduce((a, b) => a + b, 0) / nums.length;
  const variance = nums.reduce((acc, v) => acc + (v - avg) * (v - avg), 0) / nums.length;
  return Math.round(Math.sqrt(variance));
}

function renderBarChartSvg(items, { maxVal = 100, unit = '', height = 140 } = {}) {
  const w = 360;
  const padL = 36;
  const padB = 26;
  const padT = 16;
  const chartH = height - padB - padT;
  const barSlot = (w - padL - 12) / Math.max(1, items.length);
  const barW = Math.min(44, Math.max(18, barSlot * 0.58));
  const safeMax = Math.max(1, maxVal);

  const bars = items.map((it, idx) => {
    const val = Math.max(0, Number(it.value) || 0);
    const ratio = Math.min(1, val / safeMax);
    const bh = Math.round(ratio * chartH);
    const x = padL + idx * barSlot + (barSlot - barW) * 0.5;
    const y = padT + chartH - bh;
    const color = it.color || '#0284c7';
    return `
      <rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${bh}" rx="6" fill="${color}" />
      <text x="${(x + barW * 0.5).toFixed(1)}" y="${Math.max(11, y - 4).toFixed(1)}" text-anchor="middle" font-size="10" font-weight="800" fill="#0f172a">${val}${esc(unit)}</text>
      <text x="${(x + barW * 0.5).toFixed(1)}" y="${(height - 7).toFixed(1)}" text-anchor="middle" font-size="10" font-weight="700" fill="#475569">${esc(it.label)}</text>
    `;
  }).join('');

  return `
    <svg viewBox="0 0 ${w} ${height}" width="100%" height="${height}" role="img" aria-label="Gráfica de barras">
      <line x1="${padL}" y1="${padT + chartH}" x2="${w - 8}" y2="${padT + chartH}" stroke="#cbd5e1" stroke-width="1.5"/>
      <line x1="${padL}" y1="${padT}" x2="${padL}" y2="${padT + chartH}" stroke="#cbd5e1" stroke-width="1.5"/>
      ${bars}
    </svg>
  `;
}

function renderLineChartSvg(values, { unit = '', color = '#0284c7', height = 152, xLabels = [] } = {}) {
  const w = 420;
  const padL = 42;
  const padR = 16;
  const padT = 16;
  const padB = xLabels.length ? 30 : 24;
  const chartW = w - padL - padR;
  const chartH = height - padT - padB;

  if (!values.length) {
    return `<div style="padding: 28px 12px; text-align: center; color: #64748b; font-size: 12px;">Sin datos suficientes todavía. Juega algunas sesiones para ver la evolución histórica.</div>`;
  }

  const maxV = Math.max(1, ...values);
  const minV = Math.min(0, ...values);
  const span = Math.max(1, maxV - minV);

  const pts = values.map((v, i) => {
    const x = padL + (values.length === 1 ? chartW * 0.5 : (i / (values.length - 1)) * chartW);
    const y = padT + chartH - ((v - minV) / span) * chartH;
    const lbl = xLabels[i] ? String(xLabels[i]) : `#${i + 1}`;
    return { x, y, v, lbl };
  });

  const polyline = pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const dots = pts.map((p) => `
    <circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="3.8" fill="${color}" stroke="#ffffff" stroke-width="1.4">
      <title>${esc(p.lbl)}: ${p.v}${esc(unit)}</title>
    </circle>
  `).join('');

  const step = pts.length > 7 ? Math.ceil(pts.length / 7) : 1;
  const axisLabels = xLabels.length
    ? pts.filter((_, i) => i === 0 || i === pts.length - 1 || i % step === 0).map((p) => `
        <text x="${p.x.toFixed(1)}" y="${(height - 7).toFixed(1)}" text-anchor="middle" font-size="9.5" font-weight="700" fill="#475569">${esc(p.lbl)}</text>
      `).join('')
    : '';

  return `
    <svg viewBox="0 0 ${w} ${height}" width="100%" height="${height}" role="img" aria-label="Gráfica histórica de tendencia">
      <line x1="${padL}" y1="${padT + chartH}" x2="${w - padR}" y2="${padT + chartH}" stroke="#cbd5e1" stroke-width="1.5"/>
      <line x1="${padL}" y1="${padT}" x2="${padL}" y2="${padT + chartH}" stroke="#cbd5e1" stroke-width="1.5"/>
      <text x="${padL - 5}" y="${padT + 8}" text-anchor="end" font-size="9.5" fill="#64748b">${Math.round(maxV)}${esc(unit)}</text>
      <text x="${padL - 5}" y="${padT + chartH}" text-anchor="end" font-size="9.5" fill="#64748b">${Math.round(minV)}${esc(unit)}</text>
      <polyline fill="none" stroke="${color}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" points="${polyline}" />
      ${dots}
      ${axisLabels}
    </svg>
  `;
}

function extractDateKey(isoStr) {
  if (!isoStr) return 'Sin fecha';
  const match = String(isoStr).match(/^(\d{4}-\d{2}-\d{2})/);
  return match ? match[1] : 'Sin fecha';
}

function formatShortDate(dateKey) {
  const m = String(dateKey).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return dateKey;
  return `${m[3]}/${m[2]}`;
}

function extractEventTimestamp(ev) {
  return ev?.timestampIso || ev?.recordedAt || ev?.timestamp || '';
}

function extractRtMs(ev) {
  const val = Number(
    ev?.rawReactionTimeMs ??
    ev?.rtMs ??
    ev?.reactionTimeMs ??
    ev?.context?.reactionTimeMs ??
    ev?.extraContext?.reactionTimeMs
  );
  return Number.isFinite(val) && val > 0 ? val : NaN;
}

function extractContextVal(ev, key) {
  const raw = ev?.context?.[key] ?? ev?.extraContext?.[key] ?? ev?.[key];
  const num = Number(raw);
  return Number.isFinite(num) ? num : NaN;
}

function formatDifficultyBadge(mode) {
  const m = String(mode || 'normal').toLowerCase();
  if (m === 'superior') return '🏆 Superior';
  if (m === 'avanzada') return '⚡ Avanzada';
  return '🌱 Normal';
}

function formatDirectionLabel(dir) {
  if (dir === 'UP') return '⬆️ Subió dificultad';
  if (dir === 'DOWN') return '⬇️ Bajó dificultad';
  if (dir === 'CUSTOM') return '🔧 Ajuste avanzado';
  return '➡️ Mismo nivel';
}

function isSuccessEvent(ev) {
  if (!ev) return false;
  if (typeof ev.isSuccess === 'boolean') return ev.isSuccess;
  const out = String(ev.outcome || '').toUpperCase();
  if (!out || out === 'INCORRECT') return false;
  return (
    out === 'HIT' ||
    out === 'CORRECT' ||
    out === 'CORRECT_REJECTION' ||
    out === 'SUCCESSFUL_STOP' ||
    out === 'SUCCESSFUL_INHIBITION' ||
    out === 'STOP_SUCCESS'
  );
}

function groupEventsByDate(events, sessions = []) {
  const map = new Map();
  const ensureBucket = (dateKey) => {
    if (!map.has(dateKey)) {
      map.set(dateKey, {
        dateKey,
        shortDate: formatShortDate(dateKey),
        sessionIds: new Set(),
        events: []
      });
    }
    return map.get(dateKey);
  };

  sessions.forEach((s) => {
    const dk = extractDateKey(s.updatedAt || s.startedAt);
    if (dk !== 'Sin fecha') {
      const b = ensureBucket(dk);
      if (s.sessionId) b.sessionIds.add(s.sessionId);
    }
  });

  events.forEach((ev) => {
    const dk = extractDateKey(extractEventTimestamp(ev));
    const b = ensureBucket(dk);
    if (ev.sessionId) b.sessionIds.add(ev.sessionId);
    b.events.push(ev);
  });

  return Array.from(map.values())
    .sort((a, b) => a.dateKey.localeCompare(b.dateKey))
    .map((b) => {
      const trials = b.events.length;
      const successes = b.events.filter(isSuccessEvent).length;
      const rts = b.events.map(extractRtMs).filter((n) => Number.isFinite(n) && n > 0);
      return {
        dateKey: b.dateKey,
        shortDate: b.shortDate,
        sessionCount: Math.max(b.sessionIds.size, trials > 0 ? 1 : 0),
        trials,
        accuracyPct: trials ? Math.round((successes / trials) * 100) : 0,
        avgRtMs: mean(rts),
        hasRt: rts.length > 0
      };
    });
}

async function loadMetricsDataset() {
  const sessionState = typeof window !== 'undefined' ? window.sessionState : null;
  let exported = { sessions: [], events: [] };
  const repo = typeof window !== 'undefined' ? window.StorageRepository : null;
  if (repo && typeof repo.exportAllData === 'function') {
    try {
      const res = await repo.exportAllData();
      if (res && res.data) {
        exported = res.data;
      }
    } catch (_) {}
  } else if (repo && typeof repo.getAllEvents === 'function') {
    try {
      const [sessions, events] = await Promise.all([
        typeof repo.getAllSessions === 'function' ? repo.getAllSessions() : [],
        repo.getAllEvents()
      ]);
      exported = {
        sessions: Array.isArray(sessions) ? sessions : [],
        events: Array.isArray(events) ? events : []
      };
    } catch (_) {}
  }

  const events = Array.isArray(exported.events) ? exported.events : [];
  const sessions = Array.isArray(exported.sessions) ? exported.sessions : [];
  const metrics = sessionState?.metrics || {};
  return { sessionState, events, sessions, metrics };
}

function classifyEventsByStation(events) {
  const byStation = { 1: [], 2: [], 3: [], 4: [], audit: [] };
  events.forEach((ev) => {
    const game = String(ev.game || '').toUpperCase();
    const out = String(ev.outcome || '').toUpperCase();
    if (game === 'DIFFICULTY_AUDIT' || out === 'DIFFICULTY_CHANGE') {
      byStation.audit.push(ev);
      return;
    }
    if (game === 'ANIMALS_WM') {
      byStation[2].push(ev);
      return;
    }
    if (game === 'RESCUE_SST') {
      byStation[3].push(ev);
      return;
    }
    if (game === 'AQUARIUM_UPDATING') {
      byStation[4].push(ev);
      return;
    }
    if (game === 'BALLENAS_CPT') {
      byStation[1].push(ev);
      return;
    }

    const mod = String(ev.module || ev.station || '').toLowerCase();
    if (mod.includes('memory') || mod.includes('animal') || mod.includes('station_2') || mod.includes('game2')) {
      byStation[2].push(ev);
    } else if (mod.includes('rescue') || mod.includes('sst') || mod.includes('station_3') || mod.includes('game3')) {
      byStation[3].push(ev);
    } else if (mod.includes('aquarium') || mod.includes('updating') || mod.includes('station_4') || mod.includes('game4')) {
      byStation[4].push(ev);
    } else {
      byStation[1].push(ev);
    }
  });
  return byStation;
}

function buildAuditHistoryList(auditEvents = [], sessionState = null, stationFilter = null) {
  const merged = [];
  const seenKeys = new Set();

  auditEvents.forEach((ev) => {
    const st = Number(ev.station ?? ev.context?.station) || 1;
    if (stationFilter && st !== stationFilter) return;
    const ts = extractEventTimestamp(ev);
    const prevM = ev.previousMode ?? ev.context?.previousMode ?? 'normal';
    const nextM = ev.newMode ?? ev.context?.newMode ?? 'normal';
    const dir = ev.direction ?? ev.context?.direction ?? 'SAME';
    const key = `${ts.slice(0, 19)}_${st}_${prevM}_${nextM}_${dir}`;
    if (!seenKeys.has(key)) {
      seenKeys.add(key);
      merged.push({
        timestampIso: ts,
        station: st,
        previousMode: prevM,
        newMode: nextM,
        direction: dir,
        changeType: ev.changeType ?? ev.context?.changeType ?? 'MODE_CHANGE'
      });
    }
  });

  const ssHist = Array.isArray(sessionState?.difficultyHistory) ? sessionState.difficultyHistory : [];
  ssHist.forEach((h) => {
    const st = Number(h.station) || 1;
    if (stationFilter && st !== stationFilter) return;
    const ts = h.timestampIso || '';
    const key = `${ts.slice(0, 19)}_${st}_${h.previousMode}_${h.newMode}_${h.direction}`;
    if (!seenKeys.has(key)) {
      seenKeys.add(key);
      merged.push(h);
    }
  });

  return merged.sort((a, b) => String(b.timestampIso || '').localeCompare(String(a.timestampIso || '')));
}

function computeStationProgressPct(stationNum, metrics, stationEvents) {
  if (stationNum === 1) {
    const lvls = Object.keys(metrics.game1_cpt?.levels || {}).length;
    if (metrics.game1_cpt?.completed) return 100;
    return Math.min(100, lvls * 20 || (stationEvents.length > 0 ? 15 : 0));
  }
  if (stationNum === 2) {
    const lvls = Object.keys(metrics.game2_animals?.levels || {}).length;
    if (metrics.game2_animals?.completed) return 100;
    return Math.min(100, Math.round((lvls / 3) * 100) || (stationEvents.length > 0 ? 20 : 0));
  }
  if (stationNum === 3) {
    const lvls = Object.keys(metrics.game3_rescue?.levels || {}).length;
    if (metrics.game3_rescue?.completed) return 100;
    return Math.min(100, Math.round((lvls / 3) * 100) || (stationEvents.length > 0 ? 20 : 0));
  }
  const phases = Object.keys(metrics.game4_aquarium?.phases || {}).length;
  if (metrics.game4_aquarium?.completed) return 100;
  return Math.min(100, Math.round((phases / 3) * 100) || (stationEvents.length > 0 ? 20 : 0));
}

function renderOverviewTab({ sessionState, events, sessions, metrics }, byStation) {
  const trialEvents = [...byStation[1], ...byStation[2], ...byStation[3], ...byStation[4]];
  const totalStars = Number(sessionState?.totalStars || 0);
  const successEvents = trialEvents.filter(isSuccessEvent).length;
  const accuracy = trialEvents.length ? Math.round((successEvents / trialEvents.length) * 100) : 0;

  const progressItems = [
    { label: '🐋 Est. 1', value: computeStationProgressPct(1, metrics, byStation[1]), color: '#0284c7' },
    { label: '🦜 Est. 2', value: computeStationProgressPct(2, metrics, byStation[2]), color: '#059669' },
    { label: '🚑 Est. 3', value: computeStationProgressPct(3, metrics, byStation[3]), color: '#e11d48' },
    { label: '🐬 Est. 4', value: computeStationProgressPct(4, metrics, byStation[4]), color: '#0891b2' }
  ];

  const scoreItems = [
    { label: '🐋 Est. 1', value: Number(metrics.game1_cpt?.score || 0), color: '#38bdf8' },
    { label: '🦜 Est. 2', value: Number(metrics.game2_animals?.totalScore || metrics.game2_animals?.score || 0), color: '#34d399' },
    { label: '🚑 Est. 3', value: Number(metrics.game3_rescue?.totalScore || metrics.game3_rescue?.score || 0), color: '#fb7185' },
    { label: '🐬 Est. 4', value: Number(metrics.game4_aquarium?.totalScore || metrics.game4_aquarium?.score || 0), color: '#22d3ee' }
  ];

  const dailyBuckets = groupEventsByDate(trialEvents, sessions);
  const trialDays = dailyBuckets.filter((d) => d.trials > 0);
  const accValues = trialDays.map((d) => d.accuracyPct);
  const accLabels = trialDays.map((d) => d.shortDate);

  const dailyRowsHtml = dailyBuckets.slice(-10).reverse().map((d) => `
    <tr>
      <td><b>${esc(d.shortDate)}</b> <span style="color:#64748b;font-size:11px;">(${esc(d.dateKey)})</span></td>
      <td>${d.sessionCount}</td>
      <td>${d.trials}</td>
      <td>${d.accuracyPct}%</td>
      <td>${d.hasRt ? `${d.avgRtMs} ms` : '-'}</td>
    </tr>
  `).join('');

  const modeOf = (st) => formatDifficultyBadge(sessionState?.getStationDifficultyMode?.(st) || sessionState?.difficultyModes?.[`station${st}`] || 'normal');
  const auditList = buildAuditHistoryList(byStation.audit, sessionState);
  const auditRowsHtml = auditList.slice(0, 8).map((a) => `
    <tr>
      <td>${esc(formatShortDate(extractDateKey(a.timestampIso)))} <span style="color:#64748b;font-size:11px;">${esc(String(a.timestampIso || '').slice(11, 16))}</span></td>
      <td>Estación ${a.station}</td>
      <td>${esc(formatDirectionLabel(a.direction))}</td>
      <td>${esc(formatDifficultyBadge(a.previousMode))} → <b>${esc(formatDifficultyBadge(a.newMode))}</b></td>
    </tr>
  `).join('');

  return `
    <div class="metrics-kpi-grid">
      <div class="metrics-kpi-card">
        <div class="metrics-kpi-label">Perfil Activo</div>
        <div class="metrics-kpi-val" style="font-size: 16px;">${esc(sessionState?.currentStudent?.avatar || '🐋')} ${esc(sessionState?.currentStudent?.name || 'Explorador')}</div>
      </div>
      <div class="metrics-kpi-card">
        <div class="metrics-kpi-label">Días / Sesiones</div>
        <div class="metrics-kpi-val">${dailyBuckets.length} / ${Math.max(sessions.length, dailyBuckets.length ? 1 : 0)}</div>
      </div>
      <div class="metrics-kpi-card">
        <div class="metrics-kpi-label">Ensayos Totales</div>
        <div class="metrics-kpi-val">${trialEvents.length}</div>
      </div>
      <div class="metrics-kpi-card">
        <div class="metrics-kpi-label">Precisión Global</div>
        <div class="metrics-kpi-val">${accuracy}% <span style="font-size:12px;color:#d97706;">⭐${totalStars}</span></div>
      </div>
    </div>

    <div class="metrics-charts-grid">
      <div class="metrics-chart-panel">
        <h4>📅 Evolución Histórica de Precisión por Fecha (%)</h4>
        ${renderLineChartSvg(accValues, { unit: '%', color: '#059669', xLabels: accLabels })}
      </div>
      <div class="metrics-chart-panel">
        <h4>📊 Progreso Acumulado por Estación (%)</h4>
        ${renderBarChartSvg(progressItems, { maxVal: 100, unit: '%' })}
      </div>
    </div>

    <div class="metrics-chart-panel" style="margin-bottom: 12px;">
      <h4>🗓️ Histórico por Fecha y Sesiones</h4>
      <table class="metrics-table">
        <thead>
          <tr><th>Fecha</th><th>Sesiones</th><th>Ensayos</th><th>Precisión</th><th>TR Medio</th></tr>
        </thead>
        <tbody>
          ${dailyRowsHtml || '<tr><td colspan="5" style="text-align:center;color:#64748b;">Aún no hay sesiones registradas por fecha.</td></tr>'}
        </tbody>
      </table>
    </div>

    <div class="metrics-chart-panel" style="margin-bottom: 12px;">
      <h4>📋 Resumen y Nivel de Desafío por Estación</h4>
      <table class="metrics-table">
        <thead>
          <tr><th>Estación</th><th>Dificultad Activa</th><th>Estado</th><th>Niveles/Fases</th><th>Ensayos</th><th>Puntuación</th></tr>
        </thead>
        <tbody>
          <tr><td>🐋 1. Mirador de Ballenas</td><td>${modeOf(1)}</td><td>${metrics.game1_cpt?.completed ? '✔ Completada' : 'En curso'}</td><td>${Object.keys(metrics.game1_cpt?.levels || {}).length} / 5</td><td>${byStation[1].length}</td><td>${scoreItems[0].value}</td></tr>
          <tr><td>🦜 2. Selva de los Animales</td><td>${modeOf(2)}</td><td>${metrics.game2_animals?.completed ? '✔ Completada' : 'En curso'}</td><td>${Object.keys(metrics.game2_animals?.levels || {}).length} / 3</td><td>${byStation[2].length}</td><td>${scoreItems[1].value}</td></tr>
          <tr><td>🚑 3. Ruta de Rescate</td><td>${modeOf(3)}</td><td>${metrics.game3_rescue?.completed ? '✔ Completada' : 'En curso'}</td><td>${Object.keys(metrics.game3_rescue?.levels || {}).length} / 3</td><td>${byStation[3].length}</td><td>${scoreItems[2].value}</td></tr>
          <tr><td>🐬 4. Acuario Marino</td><td>${modeOf(4)}</td><td>${metrics.game4_aquarium?.completed ? '✔ Completada' : 'En curso'}</td><td>${Object.keys(metrics.game4_aquarium?.phases || {}).length} / 3</td><td>${byStation[4].length}</td><td>${scoreItems[3].value}</td></tr>
        </tbody>
      </table>
    </div>

    <div class="metrics-chart-panel">
      <h4>🎚️ Registro de Ajustes de Dificultad (Subidas / Bajadas)</h4>
      <table class="metrics-table">
        <thead><tr><th>Fecha / Hora</th><th>Estación</th><th>Movimiento</th><th>Cambio de Modo</th></tr></thead>
        <tbody>${auditRowsHtml || '<tr><td colspan="4" style="text-align:center;color:#64748b;">Sin cambios de dificultad registrados aún (todo en modo Normal inicial).</td></tr>'}</tbody>
      </table>
    </div>
  `;
}

function renderGameTab(stationNum, { metrics, sessionState }, stationEvents, auditEvents = []) {
  const outcomes = {};
  stationEvents.forEach((ev) => {
    const key = String(ev.outcome || 'EVENT');
    outcomes[key] = (outcomes[key] || 0) + 1;
  });

  const rts = stationEvents.map(extractRtMs).filter((n) => Number.isFinite(n) && n > 0);
  const avgRt = mean(rts);
  const iiv = stdDev(rts);

  const dailyBuckets = groupEventsByDate(stationEvents);
  const rtDays = dailyBuckets.filter((d) => d.hasRt);
  const rtTrendValues = rtDays.map((d) => d.avgRtMs);
  const rtTrendLabels = rtDays.map((d) => d.shortDate);

  const accBarItems = dailyBuckets.slice(-7).map((d) => ({
    label: d.shortDate,
    value: d.accuracyPct,
    color: '#059669'
  }));

  const activeMode = sessionState?.getStationDifficultyMode?.(stationNum) || sessionState?.difficultyModes?.[`station${stationNum}`] || 'normal';
  const stationAudit = buildAuditHistoryList(auditEvents, sessionState, stationNum);

  let kpis = '';
  if (stationNum === 1) {
    const g = metrics.game1_cpt || {};
    kpis = `
      <div class="metrics-kpi-card"><div class="metrics-kpi-label">Aciertos (Hits)</div><div class="metrics-kpi-val">${g.hits ?? outcomes.HIT ?? 0}</div></div>
      <div class="metrics-kpi-card"><div class="metrics-kpi-label">Comisiones</div><div class="metrics-kpi-val">${g.commissions ?? outcomes.COMMISSION ?? 0}</div></div>
      <div class="metrics-kpi-card"><div class="metrics-kpi-label">TR Medio</div><div class="metrics-kpi-val">${avgRt || g.meanTR || 0} ms</div></div>
      <div class="metrics-kpi-card"><div class="metrics-kpi-label">Dificultad Activa</div><div class="metrics-kpi-val" style="font-size:15px;">${formatDifficultyBadge(activeMode)}</div></div>
    `;
  } else if (stationNum === 2) {
    const g = metrics.game2_animals || {};
    kpis = `
      <div class="metrics-kpi-card"><div class="metrics-kpi-label">Puntuación</div><div class="metrics-kpi-val">${g.totalScore || 0}</div></div>
      <div class="metrics-kpi-card"><div class="metrics-kpi-label">Span Máximo</div><div class="metrics-kpi-val">${g.maxSpan || 2}</div></div>
      <div class="metrics-kpi-card"><div class="metrics-kpi-label">Aciertos</div><div class="metrics-kpi-val">${outcomes.HIT || 0}</div></div>
      <div class="metrics-kpi-card"><div class="metrics-kpi-label">Dificultad Activa</div><div class="metrics-kpi-val" style="font-size:15px;">${formatDifficultyBadge(activeMode)}</div></div>
    `;
  } else if (stationNum === 3) {
    const g = metrics.game3_rescue || {};
    const ssds = stationEvents.map((e) => extractContextVal(e, 'ssdMs')).filter((n) => Number.isFinite(n) && n > 0);
    kpis = `
      <div class="metrics-kpi-card"><div class="metrics-kpi-label">Paradas Exitosas</div><div class="metrics-kpi-val">${g.successfulStops ?? outcomes.SUCCESSFUL_STOP ?? 0}</div></div>
      <div class="metrics-kpi-card"><div class="metrics-kpi-label">Comisiones</div><div class="metrics-kpi-val">${g.commissions ?? outcomes.COMMISSION ?? 0}</div></div>
      <div class="metrics-kpi-card"><div class="metrics-kpi-label">SSD Medio</div><div class="metrics-kpi-val">${mean(ssds) || g.meanSSD || 0} ms</div></div>
      <div class="metrics-kpi-card"><div class="metrics-kpi-label">Dificultad Activa</div><div class="metrics-kpi-val" style="font-size:15px;">${formatDifficultyBadge(activeMode)}</div></div>
    `;
  } else {
    const g = metrics.game4_aquarium || {};
    kpis = `
      <div class="metrics-kpi-card"><div class="metrics-kpi-label">Bienestar Acuario</div><div class="metrics-kpi-val">${g.welfare ?? 100}%</div></div>
      <div class="metrics-kpi-card"><div class="metrics-kpi-label">Pasos Correctos</div><div class="metrics-kpi-val">${outcomes.CORRECT || 0}</div></div>
      <div class="metrics-kpi-card"><div class="metrics-kpi-label">TR Medio</div><div class="metrics-kpi-val">${avgRt} ms</div></div>
      <div class="metrics-kpi-card"><div class="metrics-kpi-label">Dificultad Activa</div><div class="metrics-kpi-val" style="font-size:15px;">${formatDifficultyBadge(activeMode)}</div></div>
    `;
  }

  const dailyRowsHtml = dailyBuckets.slice(-10).reverse().map((d) => `
    <tr>
      <td><b>${esc(d.shortDate)}</b> <span style="color:#64748b;font-size:11px;">(${esc(d.dateKey)})</span></td>
      <td>${d.sessionCount}</td>
      <td>${d.trials}</td>
      <td>${d.accuracyPct}%</td>
      <td>${d.hasRt ? `${d.avgRtMs} ms` : '-'}</td>
    </tr>
  `).join('');

  const auditRowsHtml = stationAudit.slice(0, 6).map((a) => `
    <tr>
      <td>${esc(formatShortDate(extractDateKey(a.timestampIso)))} ${esc(String(a.timestampIso || '').slice(11, 16))}</td>
      <td>${esc(formatDirectionLabel(a.direction))}</td>
      <td>${esc(formatDifficultyBadge(a.previousMode))} → <b>${esc(formatDifficultyBadge(a.newMode))}</b></td>
    </tr>
  `).join('');

  return `
    <div class="metrics-kpi-grid">${kpis}</div>
    <div style="font-size:11.5px; color:#475569; margin:-4px 0 8px;">Variabilidad TR (IIV): <b>${iiv} ms</b> • Ensayos en estación: <b>${stationEvents.length}</b></div>
    <div class="metrics-charts-grid">
      <div class="metrics-chart-panel">
        <h4>📅 Precisión Histórica por Fecha (%)</h4>
        ${accBarItems.length ? renderBarChartSvg(accBarItems, { maxVal: 100, unit: '%' }) : '<div style="padding:20px;color:#64748b;font-size:12px;">Sin sesiones registradas aún.</div>'}
      </div>
      <div class="metrics-chart-panel">
        <h4>⏱️ Evolución de TR Medio por Fecha (ms)</h4>
        ${renderLineChartSvg(rtTrendValues, { unit: ' ms', color: '#0284c7', xLabels: rtTrendLabels })}
      </div>
    </div>
    <div class="metrics-chart-panel" style="margin-bottom: 12px;">
      <h4>🗓️ Histórico de Sesiones en esta Estación</h4>
      <table class="metrics-table">
        <thead><tr><th>Fecha</th><th>Sesiones</th><th>Ensayos</th><th>Precisión</th><th>TR Medio</th></tr></thead>
        <tbody>${dailyRowsHtml || '<tr><td colspan="5" style="text-align:center;color:#64748b;">Sin ensayos registrados aún.</td></tr>'}</tbody>
      </table>
    </div>
    <div class="metrics-chart-panel">
      <h4>🎚️ Cambios de Dificultad en esta Estación</h4>
      <table class="metrics-table">
        <thead><tr><th>Fecha / Hora</th><th>Movimiento</th><th>Modo</th></tr></thead>
        <tbody>${auditRowsHtml || '<tr><td colspan="3" style="text-align:center;color:#64748b;">Sin ajustes registrados aún.</td></tr>'}</tbody>
      </table>
    </div>
  `;
}

function renderIndividualMetricTab({ events }, byStation) {
  const trialEvents = [...byStation[1], ...byStation[2], ...byStation[3], ...byStation[4]];
  const metricConfigs = {
    rtMs: { label: 'Tiempo de Reacción (ms)', unit: ' ms', color: '#0284c7', extract: extractRtMs },
    ssdMs: { label: 'Stop Signal Delay - SSD (ms)', unit: ' ms', color: '#e11d48', extract: (e) => extractContextVal(e, 'ssdMs') },
    firstTouchLatencyMs: { label: 'Latencia 1.er Toque (ms)', unit: ' ms', color: '#059669', extract: (e) => extractContextVal(e, 'firstTouchLatencyMs') },
    score: { label: 'Puntuación Acumulada', unit: ' pts', color: '#d97706', extract: (e) => extractContextVal(e, 'score') },
    welfare: { label: 'Bienestar del Acuario (%)', unit: '%', color: '#0891b2', extract: (e) => extractContextVal(e, 'welfare') }
  };

  const cfg = metricConfigs[selectedIndividualMetric] || metricConfigs.rtMs;
  const dateMap = new Map();
  const allVals = [];

  trialEvents.forEach((ev) => {
    const val = cfg.extract(ev);
    if (Number.isFinite(val) && val >= 0) {
      allVals.push(val);
      const dk = extractDateKey(extractEventTimestamp(ev));
      if (!dateMap.has(dk)) {
        dateMap.set(dk, {
          dateKey: dk,
          shortDate: formatShortDate(dk),
          sessionIds: new Set(),
          values: []
        });
      }
      const bucket = dateMap.get(dk);
      if (ev.sessionId) bucket.sessionIds.add(ev.sessionId);
      bucket.values.push(val);
    }
  });

  const dailySeries = Array.from(dateMap.values())
    .sort((a, b) => a.dateKey.localeCompare(b.dateKey))
    .map((b) => ({
      dateKey: b.dateKey,
      shortDate: b.shortDate,
      sessionCount: Math.max(b.sessionIds.size, 1),
      count: b.values.length,
      avg: mean(b.values),
      min: Math.min(...b.values),
      max: Math.max(...b.values)
    }));

  const minVal = allVals.length ? Math.min(...allVals) : 0;
  const maxVal = allVals.length ? Math.max(...allVals) : 0;
  const avgVal = mean(allVals);

  const optionsHtml = Object.entries(metricConfigs).map(([k, c]) => (
    `<option value="${k}" ${k === selectedIndividualMetric ? 'selected' : ''}>${esc(c.label)}</option>`
  )).join('');

  const dailyRowsHtml = dailySeries.slice(-10).reverse().map((d) => `
    <tr>
      <td><b>${esc(d.shortDate)}</b> <span style="color:#64748b;font-size:11px;">(${esc(d.dateKey)})</span></td>
      <td>${d.sessionCount}</td>
      <td>${d.count}</td>
      <td><b>${d.avg}${esc(cfg.unit)}</b></td>
      <td>${d.min}${esc(cfg.unit)}</td>
      <td>${d.max}${esc(cfg.unit)}</td>
    </tr>
  `).join('');

  return `
    <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap; margin-bottom:10px;">
      <label for="selectIndividualMetric" style="font-size:12.5px; font-weight:800; color:#334155;">Métrica a inspeccionar:</label>
      <select id="selectIndividualMetric" style="padding:6px 10px; border-radius:8px; border:1.5px solid #94a3b8; font-weight:700;">
        ${optionsHtml}
      </select>
    </div>

    <div class="metrics-kpi-grid">
      <div class="metrics-kpi-card"><div class="metrics-kpi-label">Días con Datos</div><div class="metrics-kpi-val">${dailySeries.length}</div></div>
      <div class="metrics-kpi-card"><div class="metrics-kpi-label">Promedio Global</div><div class="metrics-kpi-val">${avgVal}${esc(cfg.unit)}</div></div>
      <div class="metrics-kpi-card"><div class="metrics-kpi-label">Mínimo</div><div class="metrics-kpi-val">${minVal}${esc(cfg.unit)}</div></div>
      <div class="metrics-kpi-card"><div class="metrics-kpi-label">Máximo</div><div class="metrics-kpi-val">${maxVal}${esc(cfg.unit)}</div></div>
    </div>

    <div class="metrics-chart-panel" style="margin-bottom: 12px;">
      <h4>📈 Evolución Histórica por Fecha: ${esc(cfg.label)}</h4>
      ${renderLineChartSvg(dailySeries.map((d) => d.avg), { unit: cfg.unit, color: cfg.color, xLabels: dailySeries.map((d) => d.shortDate) })}
    </div>

    <div class="metrics-chart-panel">
      <h4>🗓️ Histórico por Fecha y Sesión</h4>
      <table class="metrics-table">
        <thead><tr><th>Fecha</th><th>Sesiones</th><th>Muestras</th><th>Promedio</th><th>Mín</th><th>Máx</th></tr></thead>
        <tbody>${dailyRowsHtml || '<tr><td colspan="6" style="text-align:center;color:#64748b;">Sin registros para esta métrica todavía.</td></tr>'}</tbody>
      </table>
    </div>
  `;
}

function ensureDashboardModal() {
  if (typeof document === 'undefined' || !document.body) return null;
  if (dashboardModalEl) return dashboardModalEl;

  let modal = document.getElementById('modalMetricsDashboard');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'modalMetricsDashboard';
    modal.className = 'modal-backdrop';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-labelledby', 'metricsDashboardTitle');
    modal.innerHTML = `
      <div class="modal-card metrics-dashboard-card">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; border-bottom:1.5px solid #e2e8f0; padding-bottom:8px;">
          <div>
            <h3 class="font-fun" id="metricsDashboardTitle" style="margin:0; font-size:20px; color:#0f172a;">📊 Dashboard Local de Métricas y Progreso</h3>
            <div style="font-size:12px; color:#64748b;">Monitoreo clínico y progreso por juego en este dispositivo</div>
          </div>
          <button type="button" class="btn-secondary" id="btnCloseMetricsDashboard" style="min-height:36px; padding:6px 12px;">✖ Cerrar</button>
        </div>

        <div class="metrics-tabs-bar" id="metricsTabsBar" role="tablist">
          <button type="button" class="metrics-tab-btn active" data-metrics-tab="overview">📊 Resumen General</button>
          <button type="button" class="metrics-tab-btn" data-metrics-tab="game1">🐋 Ballenas</button>
          <button type="button" class="metrics-tab-btn" data-metrics-tab="game2">🦜 Selva</button>
          <button type="button" class="metrics-tab-btn" data-metrics-tab="game3">🚑 Rescate</button>
          <button type="button" class="metrics-tab-btn" data-metrics-tab="game4">🐬 Acuario</button>
          <button type="button" class="metrics-tab-btn" data-metrics-tab="individual">📈 Métrica Individual</button>
        </div>

        <div id="metricsDashboardBody">Cargando métricas…</div>
      </div>
    `;
    const viewport = document.getElementById('app-viewport') || document.body;
    viewport.appendChild(modal);
  }

  dashboardModalEl = modal;

  modal.querySelector('#btnCloseMetricsDashboard')?.addEventListener('click', () => {
    modal.classList.remove('show');
  });

  modal.querySelectorAll('[data-metrics-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeTab = btn.getAttribute('data-metrics-tab') || 'overview';
      renderDashboardContent();
    });
  });

  return modal;
}

async function renderDashboardContent() {
  const modal = ensureDashboardModal();
  if (!modal) return;
  const body = modal.querySelector('#metricsDashboardBody');
  if (!body) return;

  modal.querySelectorAll('[data-metrics-tab]').forEach((btn) => {
    btn.classList.toggle('active', btn.getAttribute('data-metrics-tab') === activeTab);
  });

  const dataset = await loadMetricsDataset();
  const byStation = classifyEventsByStation(dataset.events);

  if (activeTab === 'overview') {
    body.innerHTML = renderOverviewTab(dataset, byStation);
  } else if (activeTab === 'game1') {
    body.innerHTML = renderGameTab(1, dataset, byStation[1], byStation.audit);
  } else if (activeTab === 'game2') {
    body.innerHTML = renderGameTab(2, dataset, byStation[2], byStation.audit);
  } else if (activeTab === 'game3') {
    body.innerHTML = renderGameTab(3, dataset, byStation[3], byStation.audit);
  } else if (activeTab === 'game4') {
    body.innerHTML = renderGameTab(4, dataset, byStation[4], byStation.audit);
  } else {
    body.innerHTML = renderIndividualMetricTab(dataset, byStation);
    const selectEl = body.querySelector('#selectIndividualMetric');
    if (selectEl) {
      selectEl.addEventListener('change', () => {
        selectedIndividualMetric = selectEl.value;
        renderDashboardContent();
      });
    }
  }
}

export function openMetricsDashboard(initialTab = 'overview') {
  activeTab = initialTab || 'overview';
  const modal = ensureDashboardModal();
  if (!modal) return;
  modal.classList.add('show');
  renderDashboardContent();
}

export function initMetricsDashboard() {
  if (typeof document === 'undefined') return;
  document.querySelectorAll('[data-open-metrics-dashboard]').forEach((btn) => {
    if (btn.__boundMetricsDash) return;
    btn.__boundMetricsDash = true;
    btn.addEventListener('click', () => {
      openMetricsDashboard('overview');
    });
  });
}

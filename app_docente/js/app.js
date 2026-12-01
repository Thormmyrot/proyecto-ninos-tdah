/**
 * Neuroaventura Docente: Controlador Principal SPA
 */

import {
  teacherRepository,
  ANNOTATION_CATEGORIES
} from './teacher_repository.js';
import {
  buildCohortOverview,
  buildChildReport,
  buildSessionSummaries,
  buildWeeklyReportModel,
  getIsoWeekKey,
  formatShortDate,
  STATION_CATALOG
} from './clinical_analytics.js';
import { renderBarChartSvg, renderLineChartSvg } from './charts_svg.js';
import {
  renderWeeklyReportHtml,
  downloadWeeklyPdf
} from './pdf_report_generator.js';
import { SyncBridge } from './sync_bridge.js';

const syncBridge = new SyncBridge(teacherRepository);

const state = {
  activeView: 'overview',
  selectedStudentId: null,
  sessionFilterChild: 'ALL',
  sessionFilterWeek: 'ALL',
  reportChildId: 'ALL',
  reportWeekKey: '',
  students: [],
  sessions: [],
  events: [],
  annotations: [],
  syncLogs: [],
  settings: {}
};

function esc(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

let toastTimer = null;
function showToast(msg, type = 'info') {
  const el = document.getElementById('toastBanner');
  if (!el) return;
  el.textContent = msg;
  el.className = `toast-banner show ${type}`;
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 4200);
}

function openModal(id) {
  document.getElementById(id)?.classList.add('show');
}
function closeModal(id) {
  document.getElementById(id)?.classList.remove('show');
}

async function refreshDataset() {
  await teacherRepository.init();
  const [students, sessions, events, annotations, syncLogs, settings] = await Promise.all([
    teacherRepository.getAllStudents(),
    teacherRepository.getAllSessions(),
    teacherRepository.getAllEvents(),
    teacherRepository.getAllAnnotations(),
    teacherRepository.getSyncLogs(),
    teacherRepository.getSettings()
  ]);

  state.students = students;
  state.sessions = sessions;
  state.events = events;
  state.annotations = annotations;
  state.syncLogs = syncLogs;
  state.settings = settings;
  state.demoActive = await teacherRepository.hasDemoData();

  const demoBtn = document.getElementById('btnTopDemo');
  if (demoBtn) {
    demoBtn.textContent = state.demoActive ? '🧪 Demo: ON (Quitar)' : '🧪 Demo: OFF';
    demoBtn.setAttribute('aria-pressed', state.demoActive ? 'true' : 'false');
    demoBtn.className = state.demoActive ? 'btn-primary' : 'btn-secondary';
    demoBtn.style.background = state.demoActive ? '#d97706' : '';
  }

  if (!state.selectedStudentId || !students.some((s) => s.id === state.selectedStudentId)) {
    state.selectedStudentId = students[0]?.id || null;
  }

  const cohort = buildCohortOverview(students, sessions, events, annotations);
  if (!state.reportWeekKey || !cohort.availableWeeks.includes(state.reportWeekKey)) {
    state.reportWeekKey = cohort.availableWeeks[0] || getIsoWeekKey(new Date().toISOString());
  }

  const statusEl = document.getElementById('sidebarSyncStatus');
  if (statusEl) {
    statusEl.innerHTML = `<span class="dot-online"></span><span>${students.length} est. · ${sessions.length} ses. · ${annotations.length} notas</span>`;
  }
}

function renderTrendBadge(trend, delta) {
  if (trend === 'improving') return `<span class="badge badge-ok">📈 Mejora (+${delta ?? 0}%)</span>`;
  if (trend === 'needs_support') return `<span class="badge badge-warn">⚠️ Atención (${delta ?? 0}%)</span>`;
  if (trend === 'stable') return `<span class="badge badge-info">➡️ Estable</span>`;
  return `<span class="badge badge-muted">🌱 Línea base</span>`;
}

// ============================================================================
// VISTAS
// ============================================================================

function renderDemoBanner() {
  if (!state.demoActive) return '';
  return `
    <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap; background:#fef3c7; border:1.5px solid #f59e0b; color:#92400e; padding:10px 14px; border-radius:12px; margin-bottom:14px; font-size:13px;">
      <div><b>🧪 Modo Demo activo:</b> Los registros ficticios están aislados de tus datos reales y puedes quitarlos sin afectar a ningún estudiante sincronizado.</div>
      <button type="button" class="btn-sm" data-action="load-demo" style="background:#ffffff; color:#92400e; border:1px solid #f59e0b;">Quitar Datos Demo</button>
    </div>
  `;
}

function renderEmptyWelcome() {
  const comm = syncBridge.getCommunicationStatus();
  const nearbyCount = Array.isArray(comm.nearbyDevices) ? comm.nearbyDevices.length : 0;
  return `
    <div class="empty-state">
      <div style="font-size: 46px;">🐋📡</div>
      <h3>Esperando registros desde las tablets de los estudiantes</h3>
      <p>
        Los niños se registran directamente en la app del juego (nombre, apellidos y animal insignia).
        Cuando estén conectados a tu <b>Hotspot</b> o <b>Wi-Fi</b> y pulsen <b>Enviar al Docente</b>,
        sus fichas y sesiones aparecerán automáticamente aquí.
      </p>
      <div style="font-size:12.5px; color:#0369a1; font-weight:700; margin-bottom:14px;">
        ${nearbyCount > 0 ? `🟢 ${nearbyCount} tablet(s) detectada(s) en la red (esperando envío)` : '⚪ Ninguna tablet detectada aún en la red'}
      </div>
      <div style="display:flex; gap:10px; justify-content:center; flex-wrap:wrap;">
        <button type="button" class="btn-primary" data-action="go-sync">📡 Ver Red y Tablets</button>
        <button type="button" class="btn-secondary" data-action="load-demo">🧪 Activar Datos Demo</button>
      </div>
    </div>
  `;
}

function renderOverviewView(cohort) {
  if (state.students.length === 0 && state.sessions.length === 0) {
    return renderEmptyWelcome();
  }

  const stationBars = cohort.stationCohortAverages.map((s) => ({
    label: `Est. ${s.station}`,
    value: s.avgAccuracyPct,
    color: s.meta.color
  }));

  const weeklyLine = cohort.weeklyCohortTrend.map((w) => ({
    label: w.weekKey.replace(/^\d{4}-/, ''),
    value: w.avgAccuracyPct
  }));

  const alertsList = [];
  cohort.children.forEach((c) => {
    c.alerts.forEach((al) => {
      alertsList.push({
        childId: c.student.id,
        name: c.student.name,
        avatar: c.student.avatar,
        ...al
      });
    });
  });

  const alertsHtml = alertsList.length
    ? alertsList.slice(0, 6).map((al) => `
      <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; padding:8px 10px; border-radius:8px; background:${al.level === 'warning' ? '#fef3c7' : '#f0f9ff'}; margin-bottom:6px;">
        <div><b>${esc(al.avatar)} ${esc(al.name)}:</b> ${esc(al.message)}</div>
        <button type="button" class="btn-sm" data-action="inspect-student" data-id="${esc(al.childId)}">Ver Ficha</button>
      </div>
    `).join('')
    : '<div style="color:#059669; font-weight:600;">✅ Sin alertas críticas en la cohorte actual.</div>';

  const tableRows = cohort.children.map((r) => `
    <tr>
      <td>
        <div style="display:flex; align-items:center; gap:8px;">
          <span style="font-size:20px;">${esc(r.student.avatar || '🐋')}</span>
          <div>
            <b>${esc(r.student.name)}</b>
            <div style="font-size:11px; color:#64748b;">${esc(r.student.id)}${r.student.tabletLabel ? ` · ${esc(r.student.tabletLabel)}` : ''}</div>
          </div>
        </div>
      </td>
      <td>${r.totalSessions}</td>
      <td>${r.totalTrials}</td>
      <td><b>${r.globalAccuracyPct != null ? `${r.globalAccuracyPct}%` : 'S/D'}</b></td>
      <td>${r.globalMeanRtMs > 0 ? `${r.globalMeanRtMs} ms` : '—'}</td>
      <td>⭐ ${r.totalStars}</td>
      <td>${renderTrendBadge(r.trend, r.weeklyDeltaAcc)}</td>
      <td>${r.annotationsCount}</td>
      <td>
        <button type="button" class="btn-sm" data-action="inspect-student" data-id="${esc(r.student.id)}">Abrir</button>
      </td>
    </tr>
  `).join('');

  return `
    ${renderDemoBanner()}
    <div class="kpi-grid">
      <div class="kpi-card">
        <div class="kpi-label">Estudiantes Activos</div>
        <div class="kpi-value">${cohort.activeStudents} / ${cohort.totalStudents}</div>
        <div class="kpi-sub">Perfiles sincronizados</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Sesiones Totales</div>
        <div class="kpi-value">${cohort.totalSessions}</div>
        <div class="kpi-sub">${cohort.totalTrials} ensayos clínicos</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Precisión Media Grupal</div>
        <div class="kpi-value">${cohort.cohortAccuracyPct != null ? `${cohort.cohortAccuracyPct}%` : 'S/D'}</div>
        <div class="kpi-sub">TR medio: ${cohort.cohortMeanRtMs ? `${cohort.cohortMeanRtMs} ms` : '—'}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Anotaciones Docentes</div>
        <div class="kpi-value">${cohort.totalAnnotations}</div>
        <div class="kpi-sub">Incluidas en reportes PDF</div>
      </div>
    </div>

    <div class="grid-2">
      <div class="panel-card">
        <div class="panel-head"><h3>📊 Precisión Promedio por Estación</h3></div>
        ${renderBarChartSvg(stationBars, { maxVal: 100, unit: '%' })}
      </div>
      <div class="panel-card">
        <div class="panel-head"><h3>📈 Evolución Semanal del Grupo (%)</h3></div>
        ${renderLineChartSvg(weeklyLine, { unit: '%', color: '#059669' })}
      </div>
    </div>

    <div class="panel-card">
      <div class="panel-head">
        <h3>🔔 Alertas y Observaciones Prioritarias</h3>
        <button type="button" class="btn-sm" data-action="go-reports">📄 Ir a Reportes Semanales</button>
      </div>
      ${alertsHtml}
    </div>

    <div class="panel-card">
      <div class="panel-head">
        <h3>🧒 Registro Consolidado de Estudiantes</h3>
        <span class="badge badge-muted">Se crean automáticamente al recibir envío desde el juego</span>
      </div>
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Estudiante / Tablet</th><th>Sesiones</th><th>Ensayos</th><th>Precisión</th>
              <th>TR Medio</th><th>Estrellas</th><th>Tendencia</th><th>Notas</th><th>Acción</th>
            </tr>
          </thead>
          <tbody>${tableRows}</tbody>
        </table>
      </div>
    </div>
  `;
}

function renderStudentsView() {
  if (!state.students.length) {
    return renderEmptyWelcome();
  }

  const headerBar = `
    ${renderDemoBanner()}
    <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap; margin-bottom:14px;">
      <div style="color:#475569; font-size:13px;">Estudiantes registrados desde sus tablets. Selecciona uno para revisar su progreso detallado.</div>
    </div>
  `;

  const cardsHtml = state.students.map((st) => {
    const active = st.id === state.selectedStudentId ? 'active' : '';
    return `
      <button type="button" class="student-card ${active}" data-action="select-student" data-id="${esc(st.id)}">
        <div class="student-card-top">
          <div class="student-avatar">${esc(st.avatar || '🐋')}</div>
          <div>
            <div style="font-weight:800; font-size:14.5px;">${esc(st.name)}</div>
            <div style="font-size:11.5px; color:#64748b;">${esc(st.id)}${st.tabletLabel ? ` · ${esc(st.tabletLabel)}` : ''}</div>
          </div>
        </div>
      </button>
    `;
  }).join('');

  const selected = state.students.find((s) => s.id === state.selectedStudentId) || state.students[0];
  const report = buildChildReport(selected, state.sessions, state.events, state.annotations);

  const weeklyTrendPts = report.weeklyTimeline.map((w) => ({
    label: w.weekKey.replace(/^\d{4}-/, ''),
    value: w.accuracyPct
  }));

  const stationCards = [1, 2, 3, 4].map((num) => {
    const m = report.stations[num];
    const meta = STATION_CATALOG[num];
    let specific = '';
    if (num === 1) specific = `Hits: ${m.hits ?? 0} · Comisiones: ${m.commissions ?? 0} · Omisiones: ${m.omissions ?? 0} · Anticip.: ${m.anticipations ?? 0}`;
    if (num === 2) specific = `Span máximo: ${m.maxSpan ?? 0} · Intrusiones: ${m.intrusions ?? 0} · Inversiones: ${m.inversions ?? 0}`;
    if (num === 3) specific = `Parada exitosa: ${m.stopSuccessRatePct != null ? `${m.stopSuccessRatePct}%` : 'S/D'} · SSRT: ${m.ssrtMs != null ? `${m.ssrtMs} ms` : '—'} · Com.: ${m.commissions ?? 0}`;
    if (num === 4) specific = `Latencia reorganización: ${m.reorgLatencyMs != null ? `${m.reorgLatencyMs} ms` : '—'} · Bienestar prom.: ${m.avgWelfarePct != null ? `${m.avgWelfarePct}%` : '—'}`;
    return `
      <div class="kpi-card" style="border-top: 4px solid ${meta.color};">
        <div style="font-weight:800; font-size:14px;">${meta.icon} ${esc(meta.name)}</div>
        <div style="font-size:11.5px; color:#64748b; margin-bottom:8px;">${esc(meta.domain)}</div>
        <div style="display:flex; gap:14px; align-items:baseline; margin-bottom:6px;">
          <span style="font-size:22px; font-weight:800;">${m.accuracyPct != null ? `${m.accuracyPct}%` : 'S/D'}</span>
          <span style="font-size:12px; color:#475569;">TR: ${m.meanRtMs > 0 ? `${m.meanRtMs} ms` : '—'} (${m.totalTrials} ens.)</span>
        </div>
        <div style="font-size:12px; color:#334155;">${esc(specific)}</div>
      </div>
    `;
  }).join('');

  const auditRows = report.auditEvents.slice(0, 8).map((a) => `
    <tr>
      <td>${esc(formatShortDate(String(a.timestampIso || a.recordedAt || '').slice(0, 10)))}</td>
      <td>Estación ${esc(a.station ?? a.context?.station ?? 1)}</td>
      <td>${esc(a.previousMode || 'normal')} → <b>${esc(a.newMode || 'normal')}</b></td>
      <td>${esc(a.direction || 'SAME')}</td>
    </tr>
  `).join('');

  return `
    ${headerBar}
    <div class="student-cards-grid">${cardsHtml}</div>

    <div class="panel-card">
      <div class="panel-head">
        <div style="display:flex; align-items:center; gap:12px;">
          <span style="font-size:34px;">${esc(selected.avatar || '🐋')}</span>
          <div>
            <h3 style="margin:0;">${esc(selected.name)}</h3>
            <div style="font-size:12px; color:#64748b;">
              ID: ${esc(selected.id)} · Tablet: ${esc(selected.tabletLabel || 'Sin asignar')} · Última actividad: ${esc(selected.lastSyncedAt ? formatShortDate(selected.lastSyncedAt.slice(0, 10)) : '—')}
            </div>
          </div>
        </div>
        <div style="display:flex; gap:8px; flex-wrap:wrap;">
          <button type="button" class="btn-secondary" data-action="edit-student" data-id="${esc(selected.id)}">✏️ Editar Ficha</button>
          <button type="button" class="btn-secondary" data-action="add-note-for-student" data-id="${esc(selected.id)}">📝 Añadir Nota</button>
          <button type="button" class="btn-primary" data-action="report-for-student" data-id="${esc(selected.id)}">📄 Reporte Semanal</button>
        </div>
      </div>

      <div class="kpi-grid">
        <div class="kpi-card"><div class="kpi-label">Sesiones</div><div class="kpi-value">${report.totalSessions}</div></div>
        <div class="kpi-card"><div class="kpi-label">Precisión Global</div><div class="kpi-value">${report.globalAccuracyPct != null ? `${report.globalAccuracyPct}%` : 'S/D'}</div></div>
        <div class="kpi-card"><div class="kpi-label">TR Medio / IIV</div><div class="kpi-value">${report.globalMeanRtMs > 0 ? `${report.globalMeanRtMs} ms` : '—'}</div><div class="kpi-sub">Variabilidad DE: ${report.globalSdRtMs} ms</div></div>
        <div class="kpi-card"><div class="kpi-label">Tendencia</div><div class="kpi-value" style="font-size:16px; margin-top:8px;">${renderTrendBadge(report.trend, report.weeklyDeltaAcc)}</div></div>
      </div>

      <div class="kpi-grid">${stationCards}</div>

      <div class="grid-2">
        <div class="panel-card" style="margin-bottom:0;">
          <div class="panel-head"><h3>📈 Evolución Semanal de Precisión (%)</h3></div>
          ${renderLineChartSvg(weeklyTrendPts, { unit: '%', color: '#0284c7' })}
        </div>
        <div class="panel-card" style="margin-bottom:0;">
          <div class="panel-head"><h3>🎚️ Cambios de Dificultad</h3></div>
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>Fecha</th><th>Estación</th><th>Cambio</th><th>Dir.</th></tr></thead>
              <tbody>${auditRows || '<tr><td colspan="4" style="text-align:center;color:#64748b;">Sin cambios registrados.</td></tr>'}</tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  `;
}

function renderSessionsView() {
  const cohort = buildCohortOverview(state.students, state.sessions, state.events, state.annotations);
  const allSummaries = buildSessionSummaries(state.sessions, state.events, state.annotations);
  const studentMap = new Map(state.students.map((s) => [s.id, s]));

  const filtered = allSummaries.filter((ss) => {
    if (state.sessionFilterChild !== 'ALL' && ss.childId !== state.sessionFilterChild) return false;
    if (state.sessionFilterWeek !== 'ALL' && ss.weekKey !== state.sessionFilterWeek) return false;
    return true;
  });

  // También mostrar notas sin sesión específica si existen
  const orphanNotes = state.annotations.filter((n) => {
    if (n.sessionId && allSummaries.some((s) => s.sessionId === n.sessionId)) return false;
    if (state.sessionFilterChild !== 'ALL' && n.childId !== state.sessionFilterChild) return false;
    if (state.sessionFilterWeek !== 'ALL' && n.weekKey !== state.sessionFilterWeek) return false;
    return true;
  });

  const childOpts = ['<option value="ALL">Todos los estudiantes</option>',
    ...state.students.map((s) => `<option value="${esc(s.id)}" ${s.id === state.sessionFilterChild ? 'selected' : ''}>${esc(s.avatar || '🐋')} ${esc(s.name)}</option>`)
  ].join('');

  const weekOpts = ['<option value="ALL">Todas las semanas</option>',
    ...cohort.availableWeeks.map((wk) => `<option value="${esc(wk)}" ${wk === state.sessionFilterWeek ? 'selected' : ''}>${esc(wk)}</option>`)
  ].join('');

  const renderNoteBlock = (n) => {
    const cat = ANNOTATION_CATEGORIES.find((c) => c.id === n.category) || ANNOTATION_CATEGORIES[0];
    return `
      <div class="note-item" style="border-left-color:${cat.color};">
        <div class="note-item-head">
          <span><b>${cat.icon} ${esc(cat.label)}</b> · ${esc(formatShortDate(n.sessionDate))} · Por: ${esc(n.author)}</span>
          <span style="display:flex; gap:6px;">
            <button type="button" class="btn-sm" data-action="edit-note" data-id="${esc(n.annotationId)}">✏️</button>
            <button type="button" class="btn-danger-sm" data-action="delete-note" data-id="${esc(n.annotationId)}">🗑️</button>
          </span>
        </div>
        <div class="note-item-text">${esc(n.text)}</div>
        ${n.tags?.length ? `<div style="margin-top:6px; display:flex; gap:4px; flex-wrap:wrap;">${n.tags.map((t) => `<span class="badge badge-muted">#${esc(t)}</span>`).join('')}</div>` : ''}
      </div>
    `;
  };

  const sessionCards = filtered.map((ss) => {
    const st = studentMap.get(ss.childId) || { name: ss.childId, avatar: '🐋' };
    const stationsBadges = ss.stationsPlayed.map((num) => {
      const m = STATION_CATALOG[num];
      return `<span class="badge badge-info">${m.icon} Est. ${num}</span>`;
    }).join(' ');

    return `
      <div class="session-card">
        <div class="session-card-head">
          <div>
            <div style="font-size:15px; font-weight:800;">
              ${esc(st.avatar || '🐋')} ${esc(st.name)}
              <span class="badge badge-muted" style="margin-left:6px;">${esc(ss.shortDate)}</span>
              ${ss.weekKey ? `<span class="badge badge-muted">${esc(ss.weekKey)}</span>` : ''}
            </div>
            <div style="font-size:12px; color:#64748b; margin-top:4px;">
              ID Sesión: <code>${esc(ss.sessionId)}</code> · Ensayos: <b>${ss.totalTrials}</b> · Precisión: <b>${ss.accuracyPct != null ? `${ss.accuracyPct}%` : 'S/D'}</b> · TR medio: <b>${ss.meanRtMs > 0 ? `${ss.meanRtMs} ms` : '—'}</b>
            </div>
            <div style="margin-top:6px; display:flex; gap:6px; flex-wrap:wrap;">${stationsBadges}</div>
          </div>
          <button type="button" class="btn-primary" data-action="add-note-for-session" data-child="${esc(ss.childId)}" data-session="${esc(ss.sessionId)}" data-date="${esc(ss.dateKey)}">
            📝 Agregar Comentario
          </button>
        </div>
        <div style="margin-top:10px;">
          ${ss.annotations.length
            ? ss.annotations.map(renderNoteBlock).join('')
            : '<div style="font-size:12.5px; color:#64748b; font-style:italic;">Sin anotaciones docentes en esta sesión todavía.</div>'}
        </div>
      </div>
    `;
  }).join('');

  return `
    <div class="filter-bar">
      <div class="filter-field">
        <label for="filterSessionChild">Estudiante</label>
        <select id="filterSessionChild">${childOpts}</select>
      </div>
      <div class="filter-field">
        <label for="filterSessionWeek">Semana</label>
        <select id="filterSessionWeek">${weekOpts}</select>
      </div>
      <button type="button" class="btn-primary" data-action="add-note-free" ${!state.students.length ? 'disabled' : ''}>➕ Nueva Anotación General</button>
    </div>

    ${orphanNotes.length ? `
      <div class="panel-card">
        <div class="panel-head"><h3>🗒️ Anotaciones Generales (sin sesión específica)</h3></div>
        ${orphanNotes.map((n) => {
          const st = studentMap.get(n.childId) || { name: n.childId, avatar: '🐋' };
          return `<div style="margin-bottom:10px;"><div style="font-weight:700; font-size:13px;">${esc(st.avatar)} ${esc(st.name)}</div>${renderNoteBlock(n)}</div>`;
        }).join('')}
      </div>
    ` : ''}

    ${sessionCards || '<div class="empty-state"><h3>No hay sesiones para este filtro</h3><p>Importa datos desde una tablet o cambia los filtros seleccionados.</p></div>'}
  `;
}

function renderReportsView() {
  if (!state.students.length) {
    return renderEmptyWelcome();
  }

  const cohort = buildCohortOverview(state.students, state.sessions, state.events, state.annotations);
  const weeks = cohort.availableWeeks.length ? cohort.availableWeeks : [getIsoWeekKey(new Date().toISOString())];
  if (!weeks.includes(state.reportWeekKey)) state.reportWeekKey = weeks[0];

  const weekOptions = weeks.map((wk) => `<option value="${esc(wk)}" ${wk === state.reportWeekKey ? 'selected' : ''}>${esc(wk)}</option>`).join('');
  const childOptions = [
    `<option value="ALL" ${state.reportChildId === 'ALL' ? 'selected' : ''}>👥 Cohorte Grupal Completa (${state.students.length} niños)</option>`,
    ...state.students.map((s) => `<option value="${esc(s.id)}" ${s.id === state.reportChildId ? 'selected' : ''}>${esc(s.avatar || '🐋')} ${esc(s.name)}</option>`)
  ].join('');

  const model = buildWeeklyReportModel({
    weekKey: state.reportWeekKey,
    childId: state.reportChildId,
    students: state.students,
    sessions: state.sessions,
    events: state.events,
    annotations: state.annotations,
    settings: state.settings
  });

  return `
    ${renderDemoBanner()}
    <div class="report-toolbar">
      <div style="display:flex; gap:10px; flex-wrap:wrap; flex:1;">
        <div class="filter-field">
          <label for="selectReportWeek">Semana del Reporte</label>
          <select id="selectReportWeek">${weekOptions}</select>
        </div>
        <div class="filter-field">
          <label for="selectReportScope">Alcance del Documento</label>
          <select id="selectReportScope">${childOptions}</select>
        </div>
      </div>
      <div style="display:flex; gap:8px; flex-wrap:wrap;">
        <button type="button" class="btn-secondary" data-action="print-report">🖨️ Imprimir / Vista A4</button>
        <button type="button" class="btn-primary" data-action="download-pdf">⬇️ Descargar PDF Semanal</button>
      </div>
    </div>

    ${renderWeeklyReportHtml(model)}
  `;
}

function renderSyncView() {
  const comm = syncBridge.getCommunicationStatus();
  const ipsText = comm.ips && comm.ips.length ? comm.ips.map((ip) => `<code>${esc(ip)}:${comm.port}</code>`).join(' · ') : '<code>192.168.43.1:8765</code> (Hotspot típico)';
  const nearbyList = Array.isArray(comm.nearbyDevices) ? comm.nearbyDevices : [];
  const nearbyRows = nearbyList.map((d) => `
    <tr>
      <td><b>${esc(d.deviceId || 'Tablet en red')}</b></td>
      <td><code>${esc(d.ip)}</code></td>
      <td><span class="badge badge-ok">🟢 En red (${esc(d.via || 'LAN')})</span></td>
      <td>${esc(String(d.lastSeenIso || '').slice(11, 19))}</td>
    </tr>
  `).join('');

  const logsHtml = state.syncLogs.slice(0, 12).map((l) => `
    <tr>
      <td>${esc(formatShortDate(String(l.receivedAt || '').slice(0, 10)))} ${esc(String(l.receivedAt || '').slice(11, 16))}</td>
      <td><b>${esc(l.sourceDeviceId || 'Tablet')}</b></td>
      <td><span class="badge badge-info">${esc(l.transport)}</span></td>
      <td>+${l.sessionsAdded} ses. (${l.sessionsUpdated} act.)</td>
      <td>+${l.eventsAdded} ev. (${l.eventsSkipped} dup.)</td>
    </tr>
  `).join('');

  return `
    <div class="grid-2">
      <div class="panel-card">
        <div class="panel-head">
          <h3>📡 Receptor Wi-Fi / Hotspot del Docente</h3>
          <span class="badge ${comm.listening ? 'badge-ok' : 'badge-warn'}">${comm.listening ? '🟢 Escuchando en vivo' : '⚪ Modo local'}</span>
        </div>
        <p style="font-size:13px; color:#334155; margin-top:0;">
          Activa el <b>Hotspot (Zona Wi-Fi)</b> de este teléfono/tablet o conéctate a la misma Wi-Fi escolar que las tablets de los niños. Las tablets reconocen automáticamente este dispositivo, pero <b>solo crean registro cuando envían su progreso</b> desde el juego.
        </p>
        <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:10px; padding:10px 12px; font-size:12.5px; margin-bottom:12px; display:flex; flex-direction:column; gap:4px;">
          <div><b>Estado del servidor:</b> ${comm.listening ? `Activo (${esc(comm.wifiMode)})` : 'Sin servidor local activo (usa la APK Docente o <code>npm run dev:docente</code>)'}</div>
          <div><b>Dirección IP / Puerto HTTP:</b> ${ipsText}</div>
          <div><b>Descubrimiento automático UDP:</b> Puerto <code>4215</code></div>
        </div>
        <div style="display:flex; gap:8px; flex-wrap:wrap;">
          <button type="button" class="btn-primary" data-action="check-live-sync">🔄 Actualizar Estado y Recepción</button>
        </div>
      </div>

      <div class="panel-card">
        <div class="panel-head">
          <h3>📱 Tablets Detectadas en Red</h3>
          <span class="badge badge-info">${nearbyList.length} en espera</span>
        </div>
        <p style="font-size:12.5px; color:#475569; margin-top:0;">
          Dispositivos con la app del juego abiertos en tu red. No se registra ningún niño hasta que el estudiante pulse <b>Enviar al Docente</b>.
        </p>
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>ID Tablet</th><th>IP</th><th>Estado</th><th>Último contacto</th></tr></thead>
            <tbody>${nearbyRows || '<tr><td colspan="4" style="text-align:center;color:#64748b;">No hay tablets detectadas en los últimos 90 s.</td></tr>'}</tbody>
          </table>
        </div>
      </div>
    </div>

    <div class="panel-card">
      <div class="panel-head"><h3>📋 Bitácora de Sincronizaciones Recibidas</h3></div>
      <div class="table-wrap">
        <table class="data-table">
          <thead><tr><th>Fecha / Hora</th><th>Origen</th><th>Canal</th><th>Sesiones</th><th>Eventos</th></tr></thead>
          <tbody>${logsHtml || '<tr><td colspan="5" style="text-align:center;color:#64748b;">Aún no se han recibido envíos desde tablets.</td></tr>'}</tbody>
        </table>
      </div>
    </div>

    <details class="panel-card" style="cursor:pointer;">
      <summary style="font-weight:800; font-size:14px; color:#334155;">⚙️ Opciones avanzadas: Respaldo docente y carga manual de archivo (.json)</summary>
      <div style="margin-top:14px; cursor:default;">
        <div style="display:flex; gap:8px; flex-wrap:wrap; margin-bottom:14px;">
          <button type="button" class="btn-secondary" data-action="export-backup">⬇️ Exportar Respaldo Docente (.json)</button>
          <button type="button" class="btn-secondary" data-action="trigger-restore-backup">♻️ Restaurar Respaldo</button>
          <button type="button" class="btn-danger-sm" data-action="clear-all">🗑️ Vaciar Toda la Base Local</button>
        </div>
        <div class="dropzone" id="bundleDropzone">
          <div style="font-weight:700; margin-bottom:4px;">Carga manual de respaldo desde archivo (.json)</div>
          <div style="font-size:12px; color:#475569; margin-bottom:10px;">
            Útil únicamente si necesitas importar un paquete exportado manualmente sin Wi-Fi.
          </div>
          <button type="button" class="btn-secondary" data-action="trigger-import">Seleccionar Archivo .json</button>
        </div>
      </div>
    </details>
  `;
}

// ============================================================================
// RENDER PRINCIPAL & EVENTOS
// ============================================================================

const VIEW_HEADERS = {
  overview: ['Resumen Grupal', 'Supervisión longitudinal de progreso en las 4 estaciones'],
  students: ['Estudiantes', 'Fichas individuales, rendimiento por estación y evolución semanal'],
  sessions: ['Sesiones y Anotaciones', 'Registro de sesiones con observaciones pedagógicas y clínicas'],
  reports: ['Reportes Semanales (PDF)', 'Generación de informes semanales individuales y grupales con notas'],
  sync: ['Sincronización y Respaldo', 'Recepción de datos desde tablets de juego y copia de seguridad']
};

function renderCurrentView() {
  document.querySelectorAll('#mainNav .nav-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.view === state.activeView);
  });

  const [title, subtitle] = VIEW_HEADERS[state.activeView] || VIEW_HEADERS.overview;
  document.getElementById('viewTitle').textContent = title;
  document.getElementById('viewSubtitle').textContent = subtitle;

  const container = document.getElementById('viewContent');
  if (!container) return;

  if (state.activeView === 'overview') {
    const cohort = buildCohortOverview(state.students, state.sessions, state.events, state.annotations);
    container.innerHTML = renderOverviewView(cohort);
  } else if (state.activeView === 'students') {
    container.innerHTML = renderStudentsView();
  } else if (state.activeView === 'sessions') {
    container.innerHTML = renderSessionsView();
    bindSessionsFilters();
  } else if (state.activeView === 'reports') {
    container.innerHTML = renderReportsView();
    bindReportFilters();
  } else if (state.activeView === 'sync') {
    container.innerHTML = renderSyncView();
    bindDropzone();
  }
}

function bindSessionsFilters() {
  document.getElementById('filterSessionChild')?.addEventListener('change', (e) => {
    state.sessionFilterChild = e.target.value;
    renderCurrentView();
  });
  document.getElementById('filterSessionWeek')?.addEventListener('change', (e) => {
    state.sessionFilterWeek = e.target.value;
    renderCurrentView();
  });
}

function bindReportFilters() {
  document.getElementById('selectReportWeek')?.addEventListener('change', (e) => {
    state.reportWeekKey = e.target.value;
    renderCurrentView();
  });
  document.getElementById('selectReportScope')?.addEventListener('change', (e) => {
    state.reportChildId = e.target.value;
    renderCurrentView();
  });
}

function bindDropzone() {
  const dz = document.getElementById('bundleDropzone');
  if (!dz) return;
  dz.addEventListener('dragover', (e) => {
    e.preventDefault();
    dz.classList.add('dragover');
  });
  dz.addEventListener('dragleave', () => dz.classList.remove('dragover'));
  dz.addEventListener('drop', async (e) => {
    e.preventDefault();
    dz.classList.remove('dragover');
    if (e.dataTransfer?.files?.length) {
      await handleBundleFiles(e.dataTransfer.files);
    }
  });
}

async function handleBundleFiles(fileList) {
  const res = await syncBridge.importFiles(fileList);
  await refreshDataset();
  renderCurrentView();
  if (res.ok) {
    showToast(`Importación exitosa: +${res.totalAddedSessions} sesiones y +${res.totalAddedEvents} eventos.`, 'success');
  } else {
    const firstErr = res.results?.[0]?.error || res.error || 'No se pudo importar el archivo.';
    showToast(firstErr, 'error');
  }
}

function openStudentModal(student = null) {
  if (!student) return;
  document.getElementById('modalStudentTitle').textContent = '🧒 Ficha del Estudiante (Tablet)';
  const idInput = document.getElementById('inputStudentId');
  idInput.value = student.id || '';
  idInput.readOnly = true;
  document.getElementById('inputStudentName').value = student.fullName || student.name || '';
  document.getElementById('inputStudentAvatar').value = student.avatar || '🐋';
  document.getElementById('inputStudentTablet').value = student.tabletLabel || '';
  openModal('modalStudentEditor');
}

function populateSessionOptionsForChild(childId, selectedSessionId = '') {
  const select = document.getElementById('inputNoteSessionId');
  const childSessions = buildSessionSummaries(
    state.sessions.filter((s) => (s.anonChildId || 'NINO_01') === childId),
    state.events,
    []
  );
  const opts = ['<option value="">(Nota general sin sesión específica)</option>'];
  childSessions.forEach((ss) => {
    opts.push(`<option value="${esc(ss.sessionId)}" data-date="${esc(ss.dateKey)}" ${ss.sessionId === selectedSessionId ? 'selected' : ''}>${esc(ss.shortDate)} · ${esc(ss.sessionId)} (${ss.totalTrials} ens.)</option>`);
  });
  select.innerHTML = opts.join('');
}

function openAnnotationModal({ note = null, childId = null, sessionId = '', sessionDate = '' } = {}) {
  const targetChildId = note?.childId || childId || state.students[0]?.id || '';
  document.getElementById('modalAnnotationTitle').textContent = note ? '✏️ Editar Anotación' : '📝 Nueva Anotación de Sesión';
  document.getElementById('inputNoteId').value = note?.annotationId || '';

  const childSelect = document.getElementById('inputNoteChildId');
  childSelect.innerHTML = state.students.map((s) =>
    `<option value="${esc(s.id)}" ${s.id === targetChildId ? 'selected' : ''}>${esc(s.avatar || '🐋')} ${esc(s.name)}</option>`
  ).join('');

  populateSessionOptionsForChild(targetChildId, note?.sessionId || sessionId);

  const catSelect = document.getElementById('inputNoteCategory');
  catSelect.innerHTML = ANNOTATION_CATEGORIES.map((c) =>
    `<option value="${c.id}" ${(note?.category || 'OBSERVACION_CLINICA') === c.id ? 'selected' : ''}>${c.icon} ${esc(c.label)}</option>`
  ).join('');

  document.getElementById('inputNoteDate').value = note?.sessionDate || sessionDate || new Date().toISOString().slice(0, 10);
  document.getElementById('inputNoteText').value = note?.text || '';
  document.getElementById('inputNoteTags').value = Array.isArray(note?.tags) ? note.tags.join(', ') : '';

  openModal('modalAnnotationEditor');
}

function bindGlobalEvents() {
  document.querySelectorAll('#mainNav .nav-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.activeView = btn.dataset.view || 'overview';
      renderCurrentView();
    });
  });

  document.querySelectorAll('[data-close-modal]').forEach((btn) => {
    btn.addEventListener('click', () => closeModal(btn.dataset.closeModal));
  });

  document.getElementById('btnTopDemo')?.addEventListener('click', async () => {
    const res = await teacherRepository.toggleDemoCohort();
    await refreshDataset();
    renderCurrentView();
    if (res.active) {
      showToast(`Modo Demo ON: ${res.students} estudiantes ficticios cargados (separados de los datos reales).`, 'info');
    } else {
      showToast(`Modo Demo OFF: datos ficticios eliminados (${res.removedCount} registros demo). Tus datos reales permanecen intactos.`, 'success');
    }
  });

  document.getElementById('btnQuickSettings')?.addEventListener('click', () => {
    document.getElementById('inputTeacherName').value = state.settings.teacherName || '';
    document.getElementById('inputInstitutionName').value = state.settings.institutionName || '';
    document.getElementById('inputDefaultGroup').value = state.settings.defaultGroup || '';
    openModal('modalTeacherSettings');
  });

  document.getElementById('hiddenBundleInput')?.addEventListener('change', async (e) => {
    if (e.target.files?.length) {
      await handleBundleFiles(e.target.files);
      e.target.value = '';
    }
  });

  document.getElementById('hiddenBackupInput')?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const res = await teacherRepository.importTeacherBackup(text);
    e.target.value = '';
    await refreshDataset();
    renderCurrentView();
    if (res.ok) showToast(`Respaldo restaurado: ${res.students} estudiantes, ${res.annotations} notas.`, 'success');
    else showToast(res.error || 'Error restaurando respaldo.', 'error');
  });

  document.getElementById('formTeacherSettings')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const updatedSettings = await teacherRepository.saveSettings({
      teacherName: document.getElementById('inputTeacherName').value.trim(),
      institutionName: document.getElementById('inputInstitutionName').value.trim(),
      defaultGroup: document.getElementById('inputDefaultGroup').value.trim()
    });
    await syncBridge.syncMetadataToServer(updatedSettings);
    closeModal('modalTeacherSettings');
    await refreshDataset();
    renderCurrentView();
    showToast('Configuración guardada.', 'success');
  });

  document.getElementById('formStudentEditor')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('inputStudentId').value.trim();
    const saved = await teacherRepository.saveStudent({
      id,
      tabletLabel: document.getElementById('inputStudentTablet').value.trim()
    });
    closeModal('modalStudentEditor');
    state.selectedStudentId = saved.id;
    await refreshDataset();
    renderCurrentView();
    showToast(`Etiqueta de tablet actualizada para ${saved.name}.`, 'success');
  });

  document.getElementById('inputNoteChildId')?.addEventListener('change', (e) => {
    populateSessionOptionsForChild(e.target.value, '');
  });

  document.getElementById('inputNoteSessionId')?.addEventListener('change', (e) => {
    const opt = e.target.selectedOptions?.[0];
    if (opt?.dataset?.date) {
      document.getElementById('inputNoteDate').value = opt.dataset.date;
    }
  });

  document.getElementById('formAnnotationEditor')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const res = await teacherRepository.saveAnnotation({
      annotationId: document.getElementById('inputNoteId').value || null,
      childId: document.getElementById('inputNoteChildId').value,
      sessionId: document.getElementById('inputNoteSessionId').value,
      sessionDate: document.getElementById('inputNoteDate').value,
      category: document.getElementById('inputNoteCategory').value,
      author: state.settings.teacherName || 'Docente',
      text: document.getElementById('inputNoteText').value,
      tags: document.getElementById('inputNoteTags').value
    });
    if (!res.ok) {
      showToast(res.error || 'No se pudo guardar la anotación.', 'error');
      return;
    }
    closeModal('modalAnnotationEditor');
    await refreshDataset();
    renderCurrentView();
    showToast('Anotación registrada y vinculada al reporte semanal.', 'success');
  });

  // Delegación de acciones dentro de viewContent
  document.getElementById('viewContent')?.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    const action = btn.dataset.action;

    if (action === 'load-demo') {
      document.getElementById('btnTopDemo')?.click();
    } else if (action === 'trigger-import') {
      document.getElementById('hiddenBundleInput')?.click();
    } else if (action === 'new-student') {
      openStudentModal(null);
    } else if (action === 'edit-student') {
      const st = state.students.find((s) => s.id === btn.dataset.id);
      if (st) openStudentModal(st);
    } else if (action === 'select-student') {
      state.selectedStudentId = btn.dataset.id;
      renderCurrentView();
    } else if (action === 'inspect-student') {
      state.selectedStudentId = btn.dataset.id;
      state.activeView = 'students';
      renderCurrentView();
    } else if (action === 'go-reports') {
      state.activeView = 'reports';
      renderCurrentView();
    } else if (action === 'go-sync') {
      state.activeView = 'sync';
      renderCurrentView();
    } else if (action === 'report-for-student') {
      state.reportChildId = btn.dataset.id;
      state.activeView = 'reports';
      renderCurrentView();
    } else if (action === 'add-note-for-student') {
      openAnnotationModal({ childId: btn.dataset.id });
    } else if (action === 'add-note-for-session') {
      openAnnotationModal({
        childId: btn.dataset.child,
        sessionId: btn.dataset.session,
        sessionDate: btn.dataset.date
      });
    } else if (action === 'add-note-free') {
      openAnnotationModal({ childId: state.sessionFilterChild !== 'ALL' ? state.sessionFilterChild : null });
    } else if (action === 'edit-note') {
      const note = state.annotations.find((n) => n.annotationId === btn.dataset.id);
      if (note) openAnnotationModal({ note });
    } else if (action === 'delete-note') {
      await teacherRepository.deleteAnnotation(btn.dataset.id);
      await refreshDataset();
      renderCurrentView();
      showToast('Anotación eliminada.', 'info');
    } else if (action === 'download-pdf') {
      const model = buildWeeklyReportModel({
        weekKey: state.reportWeekKey,
        childId: state.reportChildId,
        students: state.students,
        sessions: state.sessions,
        events: state.events,
        annotations: state.annotations,
        settings: state.settings
      });
      const res = downloadWeeklyPdf(model);
      showToast(`PDF generado: ${res.fileName} (${Math.round(res.byteLength / 1024)} KB)`, 'success');
    } else if (action === 'print-report') {
      if (typeof window !== 'undefined' && typeof window.print === 'function') {
        window.print();
      }
    } else if (action === 'check-live-sync') {
      const res = await syncBridge.pollLiveInbox();
      await refreshDataset();
      renderCurrentView();
      if (res.ingestedBatches > 0) {
        showToast(`📡 Recibido por Wi-Fi: +${res.totalAddedSessions} sesiones, +${res.totalAddedEvents} eventos.`, 'success');
      } else {
        showToast('Receptor revisado: sin envíos nuevos en cola.', 'info');
      }
    } else if (action === 'import-pasted-json') {
      const txt = document.getElementById('pasteJsonInput')?.value || '';
      const res = await syncBridge.importJsonText(txt);
      await refreshDataset();
      renderCurrentView();
      if (res.ok) showToast(`JSON importado: +${res.sessionsAdded} sesiones, +${res.eventsAdded} eventos.`, 'success');
      else showToast(res.error || 'JSON inválido.', 'error');
    } else if (action === 'export-backup') {
      const res = await syncBridge.downloadTeacherBackup();
      showToast(`Respaldo descargado: ${res.fileName}`, 'success');
    } else if (action === 'trigger-restore-backup') {
      document.getElementById('hiddenBackupInput')?.click();
    } else if (action === 'clear-all') {
      if (typeof window !== 'undefined' && window.confirm('¿Vaciar toda la base de datos local del docente? Esta acción no afecta las tablets de los niños.')) {
        await teacherRepository.clearAllData();
        await refreshDataset();
        renderCurrentView();
        showToast('Base de datos local vaciada.', 'info');
      }
    }
  });
}

async function initApp() {
  bindGlobalEvents();
  await refreshDataset();
  await syncBridge.syncMetadataToServer(state.settings);
  syncBridge.subscribe(async (ev) => {
    if (ev?.type === 'INBOX_INGESTED') {
      await refreshDataset();
      renderCurrentView();
      showToast(`📡 Progreso recibido de tablet: +${ev.totalAddedSessions} sesiones, +${ev.totalAddedEvents} eventos.`, 'success');
    }
  });
  syncBridge.startLivePolling(3000);
  renderCurrentView();

  if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
}

if (typeof document !== 'undefined') {
  initApp();
}

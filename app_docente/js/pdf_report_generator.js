/**
 * Neuroaventura Docente: Generador de Reportes Semanales (Vista HTML + PDF 1.4 Binario Puro)
 * 100% offline, cero dependencias externas.
 * Soporta acentos y símbolos en español mediante WinAnsiEncoding (ISO-8859-1 / CP1252).
 */

import { renderBarChartSvg } from './charts_svg.js';
import { formatShortDate } from './clinical_analytics.js';

function esc(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatDeltaHtml(val, unit = '', invertGood = false) {
  if (val == null || !Number.isFinite(val)) return '<span class="delta-neutral">—</span>';
  if (val === 0) return `<span class="delta-neutral">0${esc(unit)}</span>`;
  const sign = val > 0 ? '+' : '';
  const isPositive = invertGood ? val < 0 : val > 0;
  const cls = isPositive ? 'delta-good' : 'delta-warn';
  return `<span class="${cls}">${sign}${val}${esc(unit)}</span>`;
}

function formatDeltaText(val, unit = '') {
  if (val == null || !Number.isFinite(val)) return '-';
  if (val === 0) return `0${unit}`;
  return `${val > 0 ? '+' : ''}${val}${unit}`;
}

const CATEGORY_LABELS = {
  OBSERVACION_CLINICA: 'Observacion Clinica',
  ATENCION: 'Atencion y Foco',
  CONDUCTA: 'Conducta e Impulsividad',
  LOGRO: 'Logro Destacado',
  AJUSTE_PEDAGOGICO: 'Ajuste Pedagogico',
  FAMILIA: 'Comunicacion con Familia'
};

/**
 * Vista previa HTML imprimible (A4) con gráficas SVG y observaciones docentes.
 */
export function renderWeeklyReportHtml(model) {
  const scopeTitle = model.scope === 'INDIVIDUAL' && model.targetStudent
    ? `Reporte Semanal Individual: ${model.targetStudent.avatar || '🐋'} ${model.targetStudent.name}`
    : `Reporte Semanal Grupal (${model.summary.studentsCount} estudiantes)`;

  const chartItems = model.stationBreakdown.map((st) => ({
    label: `Est. ${st.station}`,
    value: st.current.accuracyPct,
    color: st.meta.color
  }));

  const stationRows = model.stationBreakdown.map((st) => {
    const c = st.current;
    let extraInfo = '—';
    if (st.station === 1) {
      extraInfo = `Hits: ${c.hits ?? 0} · Com: ${c.commissions ?? 0} · Om: ${c.omissions ?? 0}`;
    } else if (st.station === 2) {
      extraInfo = `Span máx: ${c.maxSpan ?? 0} · Intrus.: ${c.intrusions ?? 0}`;
    } else if (st.station === 3) {
      extraInfo = `Parada: ${c.stopSuccessRatePct != null ? `${c.stopSuccessRatePct}%` : '—'} · SSRT: ${c.ssrtMs != null ? `${c.ssrtMs} ms` : '—'}`;
    } else if (st.station === 4) {
      extraInfo = `Reorg.: ${c.reorgLatencyMs != null ? `${c.reorgLatencyMs} ms` : '—'} · Bienestar: ${c.avgWelfarePct != null ? `${c.avgWelfarePct}%` : '—'}`;
    }
    return `
      <tr>
        <td><b>${esc(st.meta.icon)} ${esc(st.meta.name)}</b><div class="sub-cell">${esc(st.meta.domain)}</div></td>
        <td>${c.totalTrials}</td>
        <td><b>${c.accuracyPct != null ? `${c.accuracyPct}%` : 'S/D'}</b> ${formatDeltaHtml(st.accDelta, '%')}</td>
        <td>${c.meanRtMs > 0 ? `${c.meanRtMs} ms` : '—'} ${formatDeltaHtml(st.rtDelta, ' ms', true)}</td>
        <td>${esc(extraInfo)}</td>
      </tr>
    `;
  }).join('');

  const studentRowsHtml = model.scope === 'GROUP'
    ? `
      <div class="report-section">
        <h4>Resumen por Estudiante</h4>
        <table class="report-table">
          <thead>
            <tr><th>Estudiante</th><th>Sesiones</th><th>Ensayos</th><th>Precisión</th><th>TR Medio</th><th>IIV (DE)</th><th>Notas</th></tr>
          </thead>
          <tbody>
            ${model.perStudentRows.map((r) => `
              <tr>
                <td><b>${esc(r.avatar)} ${esc(r.name)}</b> ${r.tabletLabel ? `<span class="badge-soft">${esc(r.tabletLabel)}</span>` : ''}</td>
                <td>${r.sessionsCount}</td>
                <td>${r.trialsCount}</td>
                <td><b>${r.accuracyPct != null ? `${r.accuracyPct}%` : 'S/D'}</b></td>
                <td>${r.meanRtMs > 0 ? `${r.meanRtMs} ms` : '—'}</td>
                <td>${r.sdRtMs > 0 ? `${r.sdRtMs} ms` : '—'}</td>
                <td>${r.annotationsCount}</td>
              </tr>
            `).join('') || '<tr><td colspan="7" class="muted-center">Sin estudiantes en este alcance.</td></tr>'}
          </tbody>
        </table>
      </div>
    `
    : '';

  const notesHtml = model.annotations.length
    ? model.annotations.map((n) => `
      <div class="report-note-card">
        <div class="report-note-head">
          <span><b>${esc(n.childName)}</b> · ${esc(formatShortDate(n.sessionDate))}</span>
          <span class="badge-cat">${esc(CATEGORY_LABELS[n.category] || n.category)}</span>
        </div>
        <div class="report-note-body">${esc(n.text)}</div>
        <div class="report-note-foot">
          <span>Sesión: ${esc(n.sessionId || 'General')}</span>
          <span>Registrado por: ${esc(n.author || 'Docente')}</span>
        </div>
      </div>
    `).join('')
    : '<p class="muted-empty">No se registraron anotaciones docentes para esta semana.</p>';

  const auditHtml = model.auditEvents.length
    ? `
      <div class="report-section">
        <h4>Cambios de Nivel de Dificultad</h4>
        <table class="report-table">
          <thead><tr><th>Fecha</th><th>Estudiante</th><th>Estación</th><th>Ajuste</th></tr></thead>
          <tbody>
            ${model.auditEvents.slice(0, 12).map((a) => `
              <tr>
                <td>${esc(formatShortDate(String(a.timestampIso || a.recordedAt || '').slice(0, 10)))}</td>
                <td>${esc(a.anonChildId || '—')}</td>
                <td>Estación ${esc(a.station ?? a.context?.station ?? 1)}</td>
                <td>${esc(a.previousMode || 'normal')} → <b>${esc(a.newMode || 'normal')}</b> (${esc(a.direction || 'SAME')})</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `
    : '';

  return `
    <article class="weekly-report-sheet" id="weeklyReportSheet">
      <header class="report-header">
        <div>
          <div class="report-eyebrow">NEUROAVENTURA · ISLA DE LA PLATA · INFORME SEMANAL</div>
          <h3>${esc(scopeTitle)}</h3>
          <div class="report-meta">
            <span>📅 ${esc(model.weekRange.label)}</span>
            <span>🏫 ${esc(model.institutionName)}</span>
            <span>👩‍🏫 ${esc(model.teacherName)}</span>
          </div>
        </div>
        <div class="report-stamp">
          <div>Emitido: ${esc(formatShortDate(model.generatedAtIso.slice(0, 10)))}</div>
          <div class="muted-small">Semana ${esc(model.weekKey)}</div>
        </div>
      </header>

      <div class="report-kpi-row">
        <div class="report-kpi"><span>Sesiones</span><strong>${model.summary.sessionsCount}</strong></div>
        <div class="report-kpi"><span>Ensayos</span><strong>${model.summary.trialsCount}</strong></div>
        <div class="report-kpi"><span>Precisión Semanal</span><strong>${model.summary.accuracyPct != null ? `${model.summary.accuracyPct}%` : 'S/D'}</strong><small>${formatDeltaHtml(model.summary.accuracyDelta, '% vs sem. ant.')}</small></div>
        <div class="report-kpi"><span>TR Medio / IIV</span><strong>${model.summary.meanRtMs > 0 ? `${model.summary.meanRtMs} ms` : '—'}</strong><small>DE: ${model.summary.sdRtMs > 0 ? `${model.summary.sdRtMs} ms` : '—'}</small></div>
        <div class="report-kpi"><span>Anotaciones</span><strong>${model.summary.annotationsCount}</strong></div>
      </div>

      <div class="report-grid-2">
        <div class="report-section">
          <h4>Desempeño por Estación Cognitiva</h4>
          <table class="report-table">
            <thead><tr><th>Estación</th><th>Ensayos</th><th>Precisión (Δ)</th><th>TR (Δ)</th><th>Indicadores</th></tr></thead>
            <tbody>${stationRows}</tbody>
          </table>
        </div>
        <div class="report-section">
          <h4>Precisión Semanal por Estación (%)</h4>
          ${renderBarChartSvg(chartItems, { maxVal: 100, unit: '%', height: 180 })}
        </div>
      </div>

      ${studentRowsHtml}
      ${auditHtml}

      <div class="report-section">
        <h4>📝 Anotaciones y Comentarios Docentes de la Semana</h4>
        ${notesHtml}
      </div>
    </article>
  `;
}

// ============================================================================
// GENERADOR BINARIO PDF 1.4 PURO (Sin dependencias externas)
// ============================================================================

const CP1252_MAP = {
  0x20AC: 0x80, 0x201A: 0x82, 0x0192: 0x83, 0x201E: 0x84, 0x2026: 0x85,
  0x2020: 0x86, 0x2021: 0x87, 0x02C6: 0x88, 0x2030: 0x89, 0x0160: 0x8A,
  0x2039: 0x8B, 0x0152: 0x8C, 0x017D: 0x8E, 0x2018: 0x91, 0x2019: 0x92,
  0x201C: 0x93, 0x201D: 0x94, 0x2022: 0x95, 0x2013: 0x96, 0x2014: 0x97,
  0x02DC: 0x98, 0x2122: 0x99, 0x0161: 0x9A, 0x203A: 0x9B, 0x0153: 0x9C,
  0x017E: 0x9E, 0x0178: 0x9F
};

/**
 * Normaliza texto UTF-8 (eliminando emojis no soportados por Helvetica Type1)
 * y codifica caracteres españoles a WinAnsi (bytes 0x20..0xFF).
 */
function toWinAnsiSafe(input) {
  const cleaned = String(input ?? '')
    .replace(/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}]/gu, '')
    .replace(/→/g, '->')
    .replace(/Δ/g, 'Delta ')
    .replace(/\s+/g, ' ')
    .trim();

  let out = '';
  for (let i = 0; i < cleaned.length; i++) {
    const code = cleaned.charCodeAt(i);
    if (code >= 0x20 && code <= 0x7E) {
      const ch = cleaned[i];
      if (ch === '\\' || ch === '(' || ch === ')') out += `\\${ch}`;
      else out += ch;
    } else if (code >= 0xA0 && code <= 0xFF) {
      out += String.fromCharCode(code);
    } else if (CP1252_MAP[code] !== undefined) {
      out += String.fromCharCode(CP1252_MAP[code]);
    } else {
      out += ' ';
    }
  }
  return out;
}

function wrapTextLines(text, maxChars = 88) {
  const words = String(text ?? '').replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
  if (!words.length) return [''];
  const lines = [];
  let current = '';
  for (const word of words) {
    if (!current) {
      current = word;
    } else if ((current.length + 1 + word.length) <= maxChars) {
      current += ` ${word}`;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

class PurePdfDocument {
  constructor() {
    this.pageW = 595; // A4 pt
    this.pageH = 842;
    this.margin = 42;
    this.pages = [];
    this.currentOps = [];
    this.y = this.pageH - this.margin;
    this.newPage();
  }

  newPage() {
    if (this.currentOps.length > 0 || this.pages.length > 0) {
      // Ya hay página activa; guardarla antes de abrir otra si no es la primera
      if (this.pages.length > 0 && this.currentOps.length > 0) {
        this.pages[this.pages.length - 1] = this.currentOps;
      }
    }
    this.currentOps = [];
    this.pages.push(this.currentOps);
    this.y = this.pageH - this.margin;
  }

  ensureSpace(neededPt) {
    if (this.y - neededPt < this.margin + 24) {
      this.newPage();
      return true;
    }
    return false;
  }

  rect(x, y, w, h, rgbFill = null, rgbStroke = null) {
    const parts = [];
    if (rgbFill) parts.push(`${rgbFill[0]} ${rgbFill[1]} ${rgbFill[2]} rg`);
    if (rgbStroke) parts.push(`${rgbStroke[0]} ${rgbStroke[1]} ${rgbStroke[2]} RG`);
    parts.push(`${x.toFixed(1)} ${y.toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)} re`);
    if (rgbFill && rgbStroke) parts.push('B');
    else if (rgbFill) parts.push('f');
    else parts.push('S');
    this.currentOps.push(parts.join('\n'));
  }

  line(x1, y1, x2, y2, rgb = [0.8, 0.84, 0.88], width = 0.8) {
    this.currentOps.push(
      `${width} w ${rgb[0]} ${rgb[1]} ${rgb[2]} RG ${x1.toFixed(1)} ${y1.toFixed(1)} m ${x2.toFixed(1)} ${y2.toFixed(1)} l S`
    );
  }

  text(x, y, str, { size = 10, bold = false, color = [0.06, 0.09, 0.16] } = {}) {
    const font = bold ? '/F2' : '/F1';
    const encoded = toWinAnsiSafe(str);
    this.currentOps.push(
      `BT ${font} ${size} Tf ${color[0]} ${color[1]} ${color[2]} rg 1 0 0 1 ${x.toFixed(1)} ${y.toFixed(1)} Tm (${encoded}) Tj ET`
    );
  }

  heading(title) {
    this.ensureSpace(28);
    this.y -= 8;
    this.text(this.margin, this.y, title, { size: 12, bold: true, color: [0.01, 0.41, 0.63] });
    this.y -= 5;
    this.line(this.margin, this.y, this.pageW - this.margin, this.y, [0.75, 0.85, 0.93], 1);
    this.y -= 14;
  }

  paragraph(str, { size = 9.5, bold = false, maxChars = 90, xOffset = 0, color = [0.12, 0.16, 0.23] } = {}) {
    const lines = wrapTextLines(str, maxChars);
    for (const ln of lines) {
      this.ensureSpace(size + 5);
      this.text(this.margin + xOffset, this.y, ln, { size, bold, color });
      this.y -= (size + 4.5);
    }
  }

  finalizeBytes(footerPrefix = 'Neuroaventura Docente') {
    const totalPages = this.pages.length;
    const objects = [];

    const addObj = (bodyStr) => {
      objects.push(bodyStr);
      return objects.length;
    };

    const fontRegularId = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
    const fontBoldId = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');

    const pageIds = [];
    const pagesPlaceholderId = addObj(''); // #3 Pages

    for (let i = 0; i < totalPages; i++) {
      const ops = [...this.pages[i]];
      // Pie de pagina en todas las paginas
      ops.push(`0.85 0.88 0.92 RG 0.6 w ${this.margin} 30 m ${this.pageW - this.margin} 30 l S`);
      ops.push(
        `BT /F1 8 Tf 0.39 0.45 0.54 rg 1 0 0 1 ${this.margin} 18 Tm (${toWinAnsiSafe(`${footerPrefix}  |  Pagina ${i + 1} de ${totalPages}`)}) Tj ET`
      );
      const streamContent = ops.join('\n');
      const contentId = addObj(`<< /Length ${streamContent.length} >>\nstream\n${streamContent}\nendstream`);
      const pageId = addObj(
        `<< /Type /Page /Parent ${pagesPlaceholderId} 0 R /MediaBox [0 0 ${this.pageW} ${this.pageH}] /Resources << /Font << /F1 ${fontRegularId} 0 R /F2 ${fontBoldId} 0 R >> >> /Contents ${contentId} 0 R >>`
      );
      pageIds.push(pageId);
    }

    objects[pagesPlaceholderId - 1] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`;
    const catalogId = addObj(`<< /Type /Catalog /Pages ${pagesPlaceholderId} 0 R >>`);

    // Ensamblar bytes 1:1 (cada caracter de string = 1 byte)
    const chunks = [];
    let byteOffset = 0;
    const pushStr = (s) => {
      chunks.push(s);
      byteOffset += s.length;
    };

    pushStr('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
    const offsets = [0];
    for (let i = 0; i < objects.length; i++) {
      offsets.push(byteOffset);
      pushStr(`${i + 1} 0 obj\n${objects[i]}\nendobj\n`);
    }

    const xrefStart = byteOffset;
    pushStr(`xref\n0 ${objects.length + 1}\n`);
    pushStr('0000000000 65535 f \n');
    for (let i = 1; i <= objects.length; i++) {
      pushStr(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`);
    }
    pushStr(`trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`);

    const fullStr = chunks.join('');
    const bytes = new Uint8Array(fullStr.length);
    for (let i = 0; i < fullStr.length; i++) {
      bytes[i] = fullStr.charCodeAt(i) & 0xFF;
    }
    return bytes;
  }
}

/**
 * Construye un archivo PDF binario válido (Uint8Array) con el Reporte Semanal completo.
 */
export function buildWeeklyPdfBytes(model) {
  const doc = new PurePdfDocument();
  const contentW = doc.pageW - doc.margin * 2;

  // Encabezado Banner
  const headerH = 74;
  const headerY = doc.y - headerH + 10;
  doc.rect(doc.margin, headerY, contentW, headerH, [0.01, 0.41, 0.63]);
  const title = model.scope === 'INDIVIDUAL' && model.targetStudent
    ? `REPORTE SEMANAL INDIVIDUAL: ${model.targetStudent.name}`
    : `REPORTE SEMANAL GRUPAL (${model.summary.studentsCount} ESTUDIANTES)`;
  doc.text(doc.margin + 14, headerY + 50, title, { size: 13.5, bold: true, color: [1, 1, 1] });
  doc.text(doc.margin + 14, headerY + 33, `${model.weekRange.label}  |  ${model.institutionName}`, { size: 9.5, color: [0.85, 0.95, 1] });
  doc.text(doc.margin + 14, headerY + 17, `Docente: ${model.teacherName}  |  Emitido: ${formatShortDate(model.generatedAtIso.slice(0, 10))}`, { size: 9, color: [0.85, 0.95, 1] });
  doc.y = headerY - 16;

  // Tarjetas KPI
  const kpis = [
    { label: 'Sesiones', val: `${model.summary.sessionsCount}` },
    { label: 'Ensayos', val: `${model.summary.trialsCount}` },
    { label: 'Precision (Delta)', val: `${model.summary.accuracyPct != null ? `${model.summary.accuracyPct}%` : 'S/D'} (${formatDeltaText(model.summary.accuracyDelta, '%')})` },
    { label: 'TR Medio / IIV', val: `${model.summary.meanRtMs > 0 ? `${model.summary.meanRtMs}ms` : '-'} / ${model.summary.sdRtMs > 0 ? `${model.summary.sdRtMs}ms` : '-'}` },
    { label: 'Anotaciones', val: `${model.summary.annotationsCount}` }
  ];
  const cardGap = 6;
  const cardW = (contentW - cardGap * (kpis.length - 1)) / kpis.length;
  const cardH = 42;
  const cardY = doc.y - cardH;
  kpis.forEach((k, idx) => {
    const cx = doc.margin + idx * (cardW + cardGap);
    doc.rect(cx, cardY, cardW, cardH, [0.96, 0.98, 1], [0.82, 0.88, 0.94]);
    doc.text(cx + 6, cardY + 27, k.label, { size: 7.5, color: [0.39, 0.45, 0.54] });
    doc.text(cx + 6, cardY + 11, k.val, { size: 9.5, bold: true, color: [0.06, 0.09, 0.16] });
  });
  doc.y = cardY - 16;

  // Gráfica de barras vectoriales por estación
  doc.heading('1. Resumen Grafico de Precision por Estacion (%)');
  doc.ensureSpace(95);
  const chartH = 74;
  const chartBaseY = doc.y - chartH;
  doc.rect(doc.margin, chartBaseY, contentW, chartH, [0.98, 0.99, 1], [0.88, 0.91, 0.95]);
  const barColors = [
    [0.01, 0.52, 0.78],
    [0.02, 0.59, 0.41],
    [0.88, 0.11, 0.28],
    [0.03, 0.57, 0.70]
  ];
  const slotW = (contentW - 40) / 4;
  model.stationBreakdown.forEach((st, idx) => {
    const acc = st.current.accuracyPct;
    const bx = doc.margin + 24 + idx * slotW + slotW * 0.22;
    const bw = slotW * 0.56;
    const maxBarH = 42;
    const bh = acc != null ? Math.max(2, (acc / 100) * maxBarH) : 2;
    doc.rect(bx, chartBaseY + 18, bw, bh, acc != null ? barColors[idx] : [0.8, 0.84, 0.88]);
    doc.text(bx + bw * 0.28, chartBaseY + 21 + bh, acc != null ? `${acc}%` : 'S/D', { size: 8.5, bold: true });
    doc.text(bx + 2, chartBaseY + 6, `Est. ${st.station}`, { size: 8, color: [0.28, 0.33, 0.41] });
  });
  doc.y = chartBaseY - 14;

  // Tabla por Estación
  doc.heading('2. Indicadores Detallados por Estacion Cognitiva');
  model.stationBreakdown.forEach((st) => {
    const c = st.current;
    doc.ensureSpace(34);
    const accStr = c.accuracyPct != null ? `${c.accuracyPct}% (vs sem ant: ${formatDeltaText(st.accDelta, '%')})` : 'Sin datos';
    const rtStr = c.meanRtMs > 0 ? `${c.meanRtMs} ms (DE: ${c.sdRtMs} ms)` : '-';
    doc.text(doc.margin, doc.y, `Estacion ${st.station}: ${st.meta.name} [${st.meta.domain}]`, { size: 9.8, bold: true });
    doc.y -= 13;
    let detail = `Ensayos: ${c.totalTrials}  |  Precision: ${accStr}  |  TR Medio: ${rtStr}`;
    if (st.station === 1) detail += `  |  Hits: ${c.hits ?? 0}, Com: ${c.commissions ?? 0}, Om: ${c.omissions ?? 0}`;
    if (st.station === 2) detail += `  |  Span max: ${c.maxSpan ?? 0}, Intrusiones: ${c.intrusions ?? 0}`;
    if (st.station === 3) detail += `  |  Parada: ${c.stopSuccessRatePct ?? '-'}%, SSRT: ${c.ssrtMs ?? '-'} ms`;
    if (st.station === 4) detail += `  |  Reorg: ${c.reorgLatencyMs ?? '-'} ms`;
    doc.paragraph(detail, { size: 8.8, xOffset: 8, maxChars: 92, color: [0.28, 0.33, 0.41] });
    doc.y -= 3;
  });

  // Si es reporte grupal, listar estudiantes
  if (model.scope === 'GROUP' && model.perStudentRows.length > 0) {
    doc.heading('3. Resumen Comparativo de Estudiantes');
    model.perStudentRows.forEach((r) => {
      doc.ensureSpace(16);
      const line = `${r.name} (${r.childId})${r.tabletLabel ? ` [${r.tabletLabel}]` : ''}: ${r.sessionsCount} ses., ${r.trialsCount} ens., Prec: ${r.accuracyPct != null ? `${r.accuracyPct}%` : 'S/D'}, TR: ${r.meanRtMs > 0 ? `${r.meanRtMs} ms` : '-'}, Notas: ${r.annotationsCount}`;
      doc.paragraph(line, { size: 8.8, maxChars: 94 });
    });
  }

  // Cambios de dificultad si existieron
  if (model.auditEvents.length > 0) {
    doc.heading('Ajustes de Nivel de Dificultad en la Semana');
    model.auditEvents.slice(0, 10).forEach((a) => {
      const dt = formatShortDate(String(a.timestampIso || a.recordedAt || '').slice(0, 10));
      doc.paragraph(
        `${dt} | ${a.anonChildId || '-'} | Estacion ${a.station ?? a.context?.station ?? 1}: ${a.previousMode || 'normal'} -> ${a.newMode || 'normal'} (${a.direction || 'SAME'})`,
        { size: 8.8, maxChars: 94 }
      );
    });
  }

  // Sección dedicada de Anotaciones y Comentarios Docentes
  doc.heading('Anotaciones y Comentarios Docentes por Sesion');
  if (!model.annotations.length) {
    doc.paragraph('No se registraron anotaciones docentes en esta semana.', { size: 9.5, color: [0.39, 0.45, 0.54] });
  } else {
    model.annotations.forEach((n, idx) => {
      doc.ensureSpace(44);
      const cat = CATEGORY_LABELS[n.category] || n.category;
      const head = `${idx + 1}. ${n.childName} | Fecha: ${formatShortDate(n.sessionDate)} | [${cat}] | Sesion: ${n.sessionId || 'General'}`;
      doc.text(doc.margin, doc.y, head, { size: 9.2, bold: true, color: [0.06, 0.09, 0.16] });
      doc.y -= 13;
      doc.paragraph(n.text, { size: 9.2, xOffset: 10, maxChars: 88, color: [0.15, 0.2, 0.28] });
      doc.text(doc.margin + 10, doc.y, `Autor: ${n.author || 'Docente'}`, { size: 8, color: [0.45, 0.5, 0.58] });
      doc.y -= 12;
    });
  }

  return doc.finalizeBytes(`Neuroaventura Docente - ${model.weekKey}`);
}

function uint8ToBase64(bytes) {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

export function downloadWeeklyPdf(model) {
  const bytes = buildWeeklyPdfBytes(model);
  const targetSlug = model.scope === 'INDIVIDUAL' && model.targetStudent
    ? model.targetStudent.id
    : 'GRUPAL';
  const fileName = `Neuroaventura_Reporte_${targetSlug}_${model.weekKey}.pdf`;

  if (typeof window !== 'undefined' && window.NeuroTeacherServer?.saveAndShareFile && typeof btoa === 'function') {
    const okNative = window.NeuroTeacherServer.saveAndShareFile(fileName, uint8ToBase64(bytes), 'application/pdf');
    if (okNative) {
      return { ok: true, fileName, byteLength: bytes.length, nativeShared: true };
    }
  }

  const blob = new Blob([bytes], { type: 'application/pdf' });
  if (typeof document !== 'undefined' && typeof URL !== 'undefined') {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      try { document.body.removeChild(a); } catch {}
      try { URL.revokeObjectURL(url); } catch {}
    }, 300);
  }
  return { ok: true, fileName, byteLength: bytes.length };
}

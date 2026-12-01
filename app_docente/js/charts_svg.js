/**
 * Neuroaventura Docente: Generador de Gráficas SVG Offline
 * Sin librerías externas; produce SVG responsive compatible con pantalla e impresión.
 */

function esc(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function renderBarChartSvg(items = [], { maxVal = 100, unit = '', height = 165, emptyText = 'Sin datos suficientes.' } = {}) {
  if (!items.length) {
    return `<div class="empty-chart-msg">${esc(emptyText)}</div>`;
  }

  const w = 440;
  const padL = 38;
  const padR = 14;
  const padT = 22;
  const padB = 34;
  const chartW = w - padL - padR;
  const chartH = height - padT - padB;
  const slot = chartW / Math.max(1, items.length);
  const barW = Math.min(46, Math.max(18, slot * 0.56));
  const safeMax = Math.max(1, maxVal);

  const gridLines = [0, 50, 100].map((pct) => {
    const y = padT + chartH - (pct / 100) * chartH;
    const valLbl = Math.round((pct / 100) * safeMax);
    return `
      <line x1="${padL}" y1="${y.toFixed(1)}" x2="${w - padR}" y2="${y.toFixed(1)}" stroke="#e2e8f0" stroke-dasharray="3,3" stroke-width="1"/>
      <text x="${padL - 6}" y="${(y + 3).toFixed(1)}" text-anchor="end" font-size="9.5" fill="#64748b">${valLbl}</text>
    `;
  }).join('');

  const bars = items.map((it, idx) => {
    const rawVal = it.value == null ? 0 : Math.max(0, Number(it.value) || 0);
    const hasVal = it.value != null && Number.isFinite(Number(it.value));
    const ratio = Math.min(1, rawVal / safeMax);
    const bh = hasVal ? Math.round(ratio * chartH) : 0;
    const x = padL + idx * slot + (slot - barW) * 0.5;
    const y = padT + chartH - bh;
    const color = it.color || '#0284c7';
    const valText = hasVal ? `${rawVal}${unit}` : 'S/D';
    return `
      <rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${bh}" rx="6" fill="${color}" opacity="${hasVal ? 1 : 0.25}">
        <title>${esc(it.label)}: ${esc(valText)}</title>
      </rect>
      <text x="${(x + barW * 0.5).toFixed(1)}" y="${Math.max(12, y - 5).toFixed(1)}" text-anchor="middle" font-size="10.5" font-weight="700" fill="#0f172a">${esc(valText)}</text>
      <text x="${(x + barW * 0.5).toFixed(1)}" y="${(height - 10).toFixed(1)}" text-anchor="middle" font-size="10" font-weight="600" fill="#475569">${esc(it.label)}</text>
    `;
  }).join('');

  return `
    <svg viewBox="0 0 ${w} ${height}" width="100%" height="${height}" role="img" aria-label="Gráfica de barras">
      ${gridLines}
      <line x1="${padL}" y1="${padT + chartH}" x2="${w - padR}" y2="${padT + chartH}" stroke="#94a3b8" stroke-width="1.5"/>
      <line x1="${padL}" y1="${padT}" x2="${padL}" y2="${padT + chartH}" stroke="#94a3b8" stroke-width="1.5"/>
      ${bars}
    </svg>
  `;
}

export function renderLineChartSvg(points = [], { unit = '', color = '#0284c7', height = 165, emptyText = 'Sin datos suficientes para tendencia.' } = {}) {
  const valid = (points || []).filter((p) => p && p.value != null && Number.isFinite(Number(p.value)));
  if (!valid.length) {
    return `<div class="empty-chart-msg">${esc(emptyText)}</div>`;
  }

  const w = 440;
  const padL = 42;
  const padR = 20;
  const padT = 20;
  const padB = 34;
  const chartW = w - padL - padR;
  const chartH = height - padT - padB;

  const vals = valid.map((p) => Number(p.value));
  const maxV = Math.max(1, ...vals);
  const minV = Math.min(0, ...vals);
  const span = Math.max(1, maxV - minV);

  const coords = valid.map((p, i) => {
    const x = padL + (valid.length === 1 ? chartW * 0.5 : (i / (valid.length - 1)) * chartW);
    const y = padT + chartH - ((Number(p.value) - minV) / span) * chartH;
    return { x, y, v: Math.round(Number(p.value)), label: String(p.label || `#${i + 1}`) };
  });

  const polyline = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
  const areaPoints = `${coords[0].x.toFixed(1)},${(padT + chartH).toFixed(1)} ${polyline} ${coords[coords.length - 1].x.toFixed(1)},${(padT + chartH).toFixed(1)}`;
  const step = coords.length > 7 ? Math.ceil(coords.length / 7) : 1;

  const dots = coords.map((c, idx) => `
    <circle cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="4.2" fill="${color}" stroke="#ffffff" stroke-width="1.6">
      <title>${esc(c.label)}: ${c.v}${esc(unit)}</title>
    </circle>
    <text x="${c.x.toFixed(1)}" y="${Math.max(12, c.y - 7).toFixed(1)}" text-anchor="middle" font-size="9.5" font-weight="700" fill="#0f172a">${c.v}${esc(unit)}</text>
    ${(idx === 0 || idx === coords.length - 1 || idx % step === 0)
      ? `<text x="${c.x.toFixed(1)}" y="${(height - 10).toFixed(1)}" text-anchor="middle" font-size="9.5" font-weight="600" fill="#475569">${esc(c.label)}</text>`
      : ''}
  `).join('');

  return `
    <svg viewBox="0 0 ${w} ${height}" width="100%" height="${height}" role="img" aria-label="Gráfica de tendencia">
      <line x1="${padL}" y1="${padT + chartH}" x2="${w - padR}" y2="${padT + chartH}" stroke="#94a3b8" stroke-width="1.5"/>
      <line x1="${padL}" y1="${padT}" x2="${padL}" y2="${padT + chartH}" stroke="#94a3b8" stroke-width="1.5"/>
      <text x="${padL - 6}" y="${padT + 8}" text-anchor="end" font-size="9.5" fill="#64748b">${Math.round(maxV)}${esc(unit)}</text>
      <text x="${padL - 6}" y="${padT + chartH}" text-anchor="end" font-size="9.5" fill="#64748b">${Math.round(minV)}${esc(unit)}</text>
      ${coords.length > 1 ? `<polygon points="${areaPoints}" fill="${color}" opacity="0.10" />` : ''}
      ${coords.length > 1 ? `<polyline fill="none" stroke="${color}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round" points="${polyline}" />` : ''}
      ${dots}
    </svg>
  `;
}

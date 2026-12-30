/**
 * Lightweight SVG/CSS Chart Components for Real Performance Analytics
 * Zero external chart library dependencies. Strictly renders actual student data.
 */

function esc(str = "") {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export function renderHorizontalBarChart(rows) {
  if (!rows.length) {
    return `<p class="chart-empty">No performance data yet. Complete a quiz to see your chart.</p>`;
  }

  return `
    <div class="bar-chart">
      ${rows
        .map((r) => {
          const pct = Math.max(0, Math.min(100, Math.round(r.value)));
          const tone = pct >= 75 ? "is-good" : pct >= 50 ? "is-mid" : "is-low";
          return `
            <div class="bar-row">
              <div class="bar-row-head">
                <span class="bar-label">${esc(r.label)}</span>
                <span class="bar-value">${pct}% <small>${esc(r.meta || "")}</small></span>
              </div>
              <div class="bar-track">
                <div class="bar-fill ${tone}" style="width:${pct}%"></div>
              </div>
            </div>
          `;
        })
        .join("")}
    </div>
  `;
}

export function renderTrendChart(points) {
  if (!points.length) {
    return `<p class="chart-empty">Complete at least 1 quiz to visualize your score trend.</p>`;
  }

  const width = 520;
  const height = 160;
  const padX = 28;
  const padY = 20;
  const innerW = width - padX * 2;
  const innerH = height - padY * 2;

  const coords = points.map((p, i) => {
    const x = points.length === 1 ? width / 2 : padX + (i / (points.length - 1)) * innerW;
    const y = padY + innerH - (Math.max(0, Math.min(100, p.accuracy)) / 100) * innerH;
    return { x, y, ...p };
  });

  const polyline = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(" ");
  const gridLines = [0, 50, 100]
    .map((val) => {
      const y = padY + innerH - (val / 100) * innerH;
      return `
        <line x1="${padX}" y1="${y}" x2="${width - padX}" y2="${y}" stroke="#E2E8F0" stroke-dasharray="4 4" />
        <text x="4" y="${y + 4}" font-size="10" fill="#64748B">${val}%</text>
      `;
    })
    .join("");

  const dots = coords
    .map(
      (c) => `
        <circle cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="4.5" fill="#635BFF" stroke="#FFFFFF" stroke-width="2">
          <title>${esc(c.label)}: ${c.accuracy}%</title>
        </circle>
      `
    )
    .join("");

  return `
    <div class="svg-chart-wrap">
      <svg viewBox="0 0 ${width} ${height}" class="trend-svg" role="img" aria-label="Recent quiz accuracy trend">
        ${gridLines}
        ${coords.length > 1 ? `<polyline fill="none" stroke="#635BFF" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" points="${polyline}" />` : ""}
        ${dots}
      </svg>
    </div>
  `;
}

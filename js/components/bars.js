// Små søylegrafer for uker (sju søyler, mandag først).

export const DAY_LETTERS = ['M', 'T', 'O', 'T', 'F', 'L', 'S'];

/**
 * @param {number[]} values  sju dagssummer
 * @param {number} max       felles maksimum, så uker kan sammenlignes
 * @param {{ width?: number, height?: number, labels?: boolean, highlight?: number }} options
 */
export function weekBars(values, max, { width = 66, height = 28, labels = false, highlight = -1 } = {}) {
  const barW = labels ? width / 7 * 0.62 : 6;
  const gap = (width - barW * 7) / 6;
  const labelH = labels ? 20 : 0;
  const chartH = height - labelH;
  const radius = Math.min(barW / 2, labels ? 6 : 3);

  const bars = values.map((v, i) => {
    const x = i * (barW + gap);
    // Dager uten sparing vises som en liten strek på grunnlinjen.
    const h = v > 0 && max > 0 ? Math.max(radius * 2, (v / max) * chartH) : 4;
    const cls = v > 0 ? (i === highlight ? 'is-today' : 'is-on') : 'is-off';
    const bar = `<rect class="${cls}" x="${x.toFixed(2)}" y="${(chartH - h).toFixed(2)}" width="${barW.toFixed(2)}" height="${h.toFixed(2)}" rx="${Math.min(radius, h / 2)}"/>`;
    const label = labels
      ? `<text x="${(x + barW / 2).toFixed(2)}" y="${height - 3}" text-anchor="middle" class="bar-label">${DAY_LETTERS[i]}</text>`
      : '';
    return bar + label;
  }).join('');

  return `<svg class="week-bars" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" aria-hidden="true">${bars}</svg>`;
}

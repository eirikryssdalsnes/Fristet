// Små søylegrafer for uker (sju søyler, mandag først).

export const DAY_LETTERS = ['M', 'T', 'O', 'T', 'F', 'L', 'S'];

/**
 * @param {number[]} values  sju dagssummer
 * @param {number} max       felles maksimum, så uker kan sammenlignes
 * @param {{ width?: number, height?: number, labels?: boolean, highlight?: number }} options
 */
export function weekBars(values, max, { width = 64, height = 24, labels = false, highlight = -1 } = {}) {
  const gap = width / 7 * 0.3;
  const barW = (width - gap * 6) / 7;
  const labelH = labels ? 18 : 0;
  const chartH = height - labelH;
  const radius = Math.min(barW / 2, 3);

  const bars = values.map((v, i) => {
    const x = i * (barW + gap);
    // Dager uten sparing vises som en liten prikk på grunnlinjen.
    const h = v > 0 && max > 0 ? Math.max(radius * 2, (v / max) * chartH) : Math.min(3, barW);
    const y = chartH - h;
    const color = v > 0 ? (i === highlight ? 'var(--accent)' : 'var(--chart-2)') : 'var(--chart-track)';
    const bar = `<rect x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${barW.toFixed(2)}" height="${h.toFixed(2)}" rx="${radius}" fill="${color}"/>`;
    const label = labels
      ? `<text x="${(x + barW / 2).toFixed(2)}" y="${height - 2}" text-anchor="middle" class="bar-label">${DAY_LETTERS[i]}</text>`
      : '';
    return bar + label;
  }).join('');

  return `<svg class="bars" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" aria-hidden="true">${bars}</svg>`;
}

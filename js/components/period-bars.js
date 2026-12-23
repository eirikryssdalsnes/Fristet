// Søylegraf for Analyse og butikksiden: én søyle per uke eller måned, med etikett under
// og trenden som en linje. Beløpet over den valgte søylen er HTML, fordi iOS tegner
// tekst i SVG ujevnt når den skaleres.

import { esc } from '../dom.js';
import { kr, isoWeek } from '../format.js';

const WIDTH = 326;
const CHART_H = 120;
const LABEL_H = 22;
const VALUE_H = 22; // plass over søylene når beløpet vises der
const CHAR_W = 8.5; // omtrentlig bredde på et tegn i beløpet
const month = new Intl.DateTimeFormat('nb-NO', { month: 'short' });

function label(bucket, key) {
  if (key === 'uke') return String(isoWeek(bucket.start));
  return month.format(bucket.start).replace('.', '');
}

/** Linjen over søylene trenden bygger på. Det som havner utenfor grafen, kuttes. */
function trendSvg(trend, slot, max, top) {
  const point = i => [slot * i + slot / 2, CHART_H - (trend.at(i) / max) * CHART_H];
  const [[x1, y1], [x2, y2]] = [point(trend.from), point(trend.to)];
  return `
    <svg y="${top - 1}" width="${WIDTH}" height="${CHART_H + 2}" viewBox="0 -1 ${WIDTH} ${CHART_H + 2}">
      <line class="trend-line" x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}"/>
    </svg>`;
}

/** Beløpet over den valgte søylen, løftet over nabosøyler og trendlinjen når det ellers ville truffet dem. */
function valueLabel(bars, slot, barW, trend, max) {
  const at = bars.findIndex(b => b.current);
  if (at < 0 || !bars[at].sum) return '';
  const { cx, sum } = bars[at];
  const text = kr(sum);
  const width = text.length * CHAR_W;
  const side = cx + width / 2 > WIDTH ? 'is-end' : cx < width / 2 ? 'is-start' : '';
  const x = side === 'is-end' ? cx + barW / 2 : side === 'is-start' ? cx - barW / 2 : cx;
  const left = side === 'is-end' ? x - width : side === 'is-start' ? x : x - width / 2;
  const under = bars.filter(b => b.cx + barW / 2 > left && b.cx - barW / 2 < left + width);
  const tops = under.map(b => b.y);
  if (trend) {
    under.filter(b => b.i >= trend.from && b.i <= trend.to)
      .forEach(b => tops.push(VALUE_H + CHART_H - (Math.min(max, trend.at(b.i)) / max) * CHART_H));
  }
  const y = Math.min(...tops) - 4;
  return `<span class="bar-value ${side}" style="left:${(x / WIDTH * 100).toFixed(2)}%;top:${(y / (VALUE_H + CHART_H + LABEL_H) * 100).toFixed(2)}%" aria-hidden="true">${text}</span>`;
}

/**
 * @param {{ start: Date, sum: number, current: boolean }[]} buckets  fra stats.series
 * @param {string} key  periodenøkkel (uke, maned, ar)
 * @param {object} options
 * @param {(bucket: object) => string} [options.nameOf]  navn til skjermleser; gjør søylene trykkbare
 * @param {boolean} [options.showValue]  beløpet over den valgte søylen. Av når det alt står et annet sted
 * @param {{ at: (i: number) => number, from: number, to: number } | null} [options.trend]  fra compare.js
 */
export function periodBars(buckets, key, { nameOf = null, trend = null, showValue = true } = {}) {
  const top = showValue ? VALUE_H : 0;
  const height = top + CHART_H + LABEL_H;
  const slot = WIDTH / buckets.length;
  const barW = Math.min(26, slot * 0.6);
  const max = Math.max(1, ...buckets.map(b => b.sum));
  const bars = buckets.map((b, i) => {
    const h = b.sum > 0 ? Math.max(barW / 2, (b.sum / max) * CHART_H) : 4;
    return { ...b, i, h, cx: slot * i + slot / 2, y: top + CHART_H - h };
  });

  const drawn = bars.map(b => {
    const cls = b.sum > 0 ? (b.current ? 'is-today' : 'is-on') : 'is-off';
    return `
      <rect class="${cls}" x="${(b.cx - barW / 2).toFixed(1)}" y="${b.y.toFixed(1)}" width="${barW.toFixed(1)}" height="${b.h.toFixed(1)}" rx="${Math.min(barW / 2, 8, b.h / 2).toFixed(1)}"/>
      <text x="${b.cx.toFixed(1)}" y="${height - 4}" text-anchor="middle" class="bar-label ${b.current ? 'is-current' : ''}">${label(b, key)}</text>`;
  }).join('');

  const buttons = nameOf ? `
    <div class="bar-buttons">
      ${buckets.map((b, i) => `<button type="button" data-bar="${i}" aria-pressed="${b.current}" aria-label="${esc(`${nameOf(b)}, ${kr(b.sum)}`)}"></button>`).join('')}
    </div>` : '';

  return `
    <div class="period-chart">
      <svg class="week-bars period-bars" viewBox="0 0 ${WIDTH} ${height}" aria-hidden="true">${drawn}${trend ? trendSvg(trend, slot, max, top) : ''}</svg>
      ${showValue ? valueLabel(bars, slot, barW, trend, max) : ''}
      ${buttons}
    </div>`;
}

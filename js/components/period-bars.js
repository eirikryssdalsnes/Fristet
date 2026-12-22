// Søylegraf for Oversikt: én søyle per uke eller måned, med etikett under.

import { esc } from '../dom.js';
import { kr, isoWeek } from '../format.js';

const WIDTH = 326;
const HEIGHT = 164;
const LABEL_H = 22;
const VALUE_H = 22;
const CHART_H = HEIGHT - LABEL_H - VALUE_H;
const month = new Intl.DateTimeFormat('nb-NO', { month: 'short' });

function label(bucket, key) {
  if (key === 'uke') return String(isoWeek(bucket.start));
  return month.format(bucket.start).replace('.', '');
}

/** Høyden på trendlinjen over søyle i. at(i) gir verdien. */
const trendY = ({ at }, i, max) => VALUE_H + CHART_H - (Math.min(max, Math.max(0, at(i))) / max) * CHART_H;

/** Stiplet linje over søylene trenden bygger på. */
function trendLine(trend, slot, max) {
  const point = i => [slot * i + slot / 2, trendY(trend, i, max)];
  const [[x1, y1], [x2, y2]] = [point(trend.from), point(trend.to)];
  return `<line class="trend-line" x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}"/>`;
}

/**
 * @param {{ start: Date, sum: number, current: boolean }[]} buckets  fra stats.series
 * @param {string} key  periodenøkkel (uke, maned, ar, totalt)
 * @param {object} options
 * @param {(bucket: object) => string} [options.nameOf]  navn til skjermleser; gjør søylene trykkbare
 * @param {{ at: (i: number) => number, from: number, to: number } | null} [options.trend]
 */
export function periodBars(buckets, key, { nameOf = null, trend = null } = {}) {
  const slot = WIDTH / buckets.length;
  const barW = Math.min(26, slot * 0.6);
  const max = Math.max(1, ...buckets.map(b => b.sum));

  let amount = '';
  const bars = buckets.map((b, i) => {
    const cx = slot * i + slot / 2;
    const h = b.sum > 0 ? Math.max(barW / 2, (b.sum / max) * CHART_H) : 4;
    const y = VALUE_H + CHART_H - h;
    const cls = b.sum > 0 ? (b.current ? 'is-today' : 'is-on') : 'is-off';
    // Beløpet står over den valgte søylen, og over trendlinjen hvis den går der.
    // Nær kantene forankres det mot kanten.
    const onTrend = trend && i >= trend.from && i <= trend.to;
    const top = onTrend ? Math.min(y, trendY(trend, i, max)) : y;
    const anchor = cx > WIDTH - 40 ? 'end' : cx < 40 ? 'start' : 'middle';
    const tx = anchor === 'end' ? cx + barW / 2 : anchor === 'start' ? cx - barW / 2 : cx;
    if (b.current && b.sum > 0) {
      amount = `<text x="${tx.toFixed(1)}" y="${(top - 8).toFixed(1)}" text-anchor="${anchor}" class="bar-value">${kr(b.sum)}</text>`;
    }
    return `
      <rect class="${cls}" x="${(cx - barW / 2).toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${h.toFixed(1)}" rx="${Math.min(barW / 2, 8, h / 2).toFixed(1)}"/>
      <text x="${cx.toFixed(1)}" y="${HEIGHT - 4}" text-anchor="middle" class="bar-label ${b.current ? 'is-current' : ''}">${label(b, key)}</text>`;
  }).join('');

  const buttons = nameOf ? `
    <div class="bar-buttons">
      ${buckets.map((b, i) => `<button type="button" data-bar="${i}" aria-pressed="${b.current}" aria-label="${esc(`${nameOf(b)}, ${kr(b.sum)}`)}"></button>`).join('')}
    </div>` : '';

  return `
    <div class="period-chart">
      <svg class="week-bars period-bars" viewBox="0 0 ${WIDTH} ${HEIGHT}" aria-hidden="true">${bars}${trend ? trendLine(trend, slot, max) : ''}${amount}</svg>
      ${buttons}
    </div>`;
}

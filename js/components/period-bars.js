// Søylegraf for Oversikt: én søyle per uke eller måned, med etikett under.

import { kr, isoWeek } from '../format.js';

const WIDTH = 358;
const HEIGHT = 200;
const LABEL_H = 22;
const VALUE_H = 22;
const month = new Intl.DateTimeFormat('nb-NO', { month: 'short' });

function label(bucket, key) {
  if (key === 'uke') return String(isoWeek(bucket.start));
  return month.format(bucket.start).replace('.', '');
}

/**
 * @param {{ start: Date, sum: number, current: boolean }[]} buckets  fra stats.series
 * @param {string} key  periodenøkkel (uke, maned, ar, totalt)
 */
export function periodBars(buckets, key) {
  const n = buckets.length;
  const slot = WIDTH / n;
  const barW = Math.min(28, slot * 0.6);
  const chartH = HEIGHT - LABEL_H - VALUE_H;
  const max = Math.max(1, ...buckets.map(b => b.sum));

  const bars = buckets.map((b, i) => {
    const cx = slot * i + slot / 2;
    const h = b.sum > 0 ? Math.max(barW / 2, (b.sum / max) * chartH) : 4;
    const y = VALUE_H + chartH - h;
    const cls = b.sum > 0 ? (b.current ? 'is-today' : 'is-on') : 'is-off';
    // Beløpet vises over søylen som pågår, så det er tydelig hva «nå» er.
    // Nær kantene forankres teksten mot kanten, så den ikke klippes.
    const anchor = cx > WIDTH - 40 ? 'end' : cx < 40 ? 'start' : 'middle';
    const tx = anchor === 'end' ? cx + barW / 2 : anchor === 'start' ? cx - barW / 2 : cx;
    const value = b.current && b.sum > 0
      ? `<text x="${tx.toFixed(1)}" y="${(y - 8).toFixed(1)}" text-anchor="${anchor}" class="bar-value">${kr(b.sum)}</text>`
      : '';
    return `
      <rect class="${cls}" x="${(cx - barW / 2).toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${h.toFixed(1)}" rx="${Math.min(barW / 2, 8, h / 2).toFixed(1)}"/>
      ${value}
      <text x="${cx.toFixed(1)}" y="${HEIGHT - 4}" text-anchor="middle" class="bar-label ${b.current ? 'is-current' : ''}">${label(b, key)}</text>`;
  }).join('');

  return `<svg class="week-bars period-bars" viewBox="0 0 ${WIDTH} ${HEIGHT}" aria-hidden="true">${bars}</svg>`;
}

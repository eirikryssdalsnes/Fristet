// Uker og måneder: stegene mellom dem, og trenden i grafen. Rene funksjoner, alle beløp i øre.
//
// Trenden bygger bare på perioder som er over og har alle data (se isUsable).

import { startOfWeek, addDays } from './stats.js';

const START_SLACK = 3; // dager den første perioden kan mangle i starten og likevel telle
const MIN_FOR_TREND = 3;

/** Uker og måneder kan man bla mellom. */
export const canStep = key => key === 'uke' || key === 'maned';

/** Starten på perioden som inneholder datoen. */
export const periodStart = (key, date) =>
  (key === 'uke' ? startOfWeek(date) : new Date(date.getFullYear(), date.getMonth(), 1));

/** Starten på perioden n steg frem (eller tilbake ved negativ n). */
export const shift = (key, start, n) =>
  (key === 'uke' ? addDays(start, 7 * n) : new Date(start.getFullYear(), start.getMonth() + n, 1));

const midnight = date => new Date(date.getFullYear(), date.getMonth(), date.getDate());

/**
 * Hvor langt bankkjøpene rekker. Banken bokfører ikke i helgen, så en import fredag
 * eller senere dekker resten av uka.
 */
function bankEnd(importedAt) {
  const end = addDays(midnight(importedAt), 1);
  while (end.getDay() === 6 || end.getDay() === 0) end.setDate(end.getDate() + 1);
  return end;
}

/** Er perioden over, og har den alle data? Banken må være hentet, og kjøpene gått gjennom. */
function isUsable({ start, end }, { from, now, bank }) {
  if (end > now || addDays(start, START_SLACK) < midnight(from)) return false;
  if (!bank) return true;
  const lines = bank.lines(start, end);
  return end <= bankEnd(bank.importedAt) && lines.length > 0 && lines.every(t => !t.isPurchase || t.reviewedAt);
}

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/**
 * Trendlinjen over søylene, eller null når det er færre enn tre hele perioder å bygge på.
 * Medianen av alle stigningene brukes, så én uvanlig uke ikke styrer resultatet.
 * @param {{ start: Date, end: Date, sum: number }[]} buckets  fra stats.series
 * @param {object} options
 * @param {Date | null} options.from  da dataene begynner
 * @param {{ importedAt: Date, lines: (start: Date, end: Date) => object[] } | null} [options.bank]
 * @returns {{ from: number, to: number, at: (i: number) => number } | null}
 */
export function trendLine(buckets, { from, now = new Date(), bank = null }) {
  if (!from) return null;
  const points = buckets.map((b, i) => ({ ...b, i })).filter(b => isUsable(b, { from, now, bank }));
  if (points.length < MIN_FOR_TREND) return null;
  const slopes = points.flatMap((a, k) => points.slice(k + 1).map(b => (b.sum - a.sum) / (b.i - a.i)));
  const slope = median(slopes);
  const base = median(points.map(p => p.sum - slope * p.i));
  return { from: points[0].i, to: points[points.length - 1].i, at: i => base + slope * i };
}

// Sammenligner en uke eller måned med de forrige. Rene funksjoner, alle beløp i øre.
//
// Tre regler holder tallene ærlige:
// - En periode som ikke er over, sammenlignes bare til og med samme dag i de forrige.
// - Perioder som mangler data (se problem), er aldri med.
// - En trend nevnes bare når tallene peker så tydelig én vei at det neppe er tilfeldig.

import { startOfWeek, addDays, sumBetween } from './stats.js';

const LOOKBACK = { uke: 8, maned: 6 };   // hvor mange perioder snitt og trend ser på
const START_SLACK = { uke: 1, maned: 3 }; // dager en periode kan mangle i starten og likevel telle
const MIN_FOR_AVERAGE = 2;
const MIN_FOR_TREND = 4;
const TREND_LEVEL = 0.1;

export const canCompare = key => key in LOOKBACK;

/** Starten på perioden som inneholder datoen. */
export const periodStart = (key, date) =>
  (key === 'uke' ? startOfWeek(date) : new Date(date.getFullYear(), date.getMonth(), 1));

/** Starten på perioden n steg frem (eller tilbake ved negativ n). */
export const shift = (key, start, n) =>
  (key === 'uke' ? addDays(start, 7 * n) : new Date(start.getFullYear(), start.getMonth() + n, 1));

const midnightAfter = date => new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1);
const daysBetween = (a, b) => Math.round((b - a) / 86400000); // tåler sommertid

/**
 * Hvor langt bankkjøpene rekker. Banken bokfører ikke i helgen, så en import fredag
 * eller senere dekker resten av uka.
 */
function bankEnd(importedAt) {
  const end = midnightAfter(importedAt);
  while (end.getDay() === 6 || end.getDay() === 0) end.setDate(end.getDate() + 1);
  return end;
}

/**
 * Hvorfor en periode ikke kan sammenlignes, eller null:
 * «start» før dataene begynner, «import» banken er ikke hentet, «gap» ingen banklinjer,
 * «unreviewed» kjøp som ikke er gått gjennom.
 */
function problem({ key, start, end, from, bank, selected }) {
  if (!from || addDays(start, START_SLACK[key]) < new Date(from.getFullYear(), from.getMonth(), from.getDate())) return 'start';
  if (!bank) return null;
  const covered = bankEnd(bank.importedAt);
  if (covered <= start) return 'import';
  const lines = bank.lines(start, end);
  if (lines.some(t => t.isPurchase && !t.reviewedAt)) return 'unreviewed';
  if (!selected && (!lines.length || covered < end)) return 'gap';
  return null;
}

/** Sannsynligheten for å få minst så høy |S| ved tilfeldig rekkefølge (Mann-Kendall, eksakt). */
export function trendProbability(s, n) {
  let counts = [1]; // antall rekkefølger med k ombyttinger
  for (let size = 2; size <= n; size++) {
    const next = new Array(counts.length + size - 1).fill(0);
    counts.forEach((c, k) => { for (let j = 0; j < size; j++) next[k + j] += c; });
    counts = next;
  }
  const pairs = (n * (n - 1)) / 2;
  const all = counts.reduce((a, b) => a + b, 0);
  const extreme = counts.reduce((a, c, k) => a + (Math.abs(pairs - 2 * k) >= Math.abs(s) ? c : 0), 0);
  return extreme / all;
}

/**
 * Trend i punktene [x, sum]: { slope, at } der slope er øre per periode og at(x) er linjen,
 * eller null når det ikke er noen tydelig retning. Medianen av alle stigningene brukes,
 * så én uvanlig uke ikke styrer resultatet.
 */
export function findTrend(points) {
  if (points.length < MIN_FOR_TREND) return null;
  const slopes = [];
  let s = 0;
  points.forEach(([x1, y1], i) => points.slice(i + 1).forEach(([x2, y2]) => {
    slopes.push((y2 - y1) / (x2 - x1));
    s += Math.sign(y2 - y1);
  }));
  const slope = median(slopes);
  if (Math.abs(slope) < 100 || trendProbability(s, points.length) > TREND_LEVEL) return null;
  const base = median(points.map(([x, y]) => y - slope * x));
  return { slope, at: x => base + slope * x };
}

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

const difference = (sum, before) => ({ sum: before, diff: sum - before, fraction: before > 0 ? (sum - before) / before : null });

/**
 * @param {object[]} entries  registreringene i visningen (Spart eller Brukt)
 * @param {'uke'|'maned'} key
 * @param {Date} start        starten på den valgte perioden
 * @param {{ from: Date, importedAt: Date, lines: (start: Date, end: Date) => object[] } | null} bank
 */
export function compare(entries, key, start, { now = new Date(), bank = null } = {}) {
  const from = bank?.from ?? entries.reduce((first, e) => {
    const at = new Date(e.at);
    return !first || at < first ? at : first;
  }, null);
  const end = shift(key, start, 1);
  const cutoff = new Date(Math.min(end, midnightAfter(now), ...(bank ? [bankEnd(bank.importedAt)] : [])));
  const complete = cutoff >= end;
  const result = { start, complete, lastDay: addDays(cutoff, -1), problem: null, previous: null, average: null, trend: null, trendCount: 0, trendReady: false };

  result.problem = problem({ key, start, end, from, bank, selected: true });
  if (result.problem) return result;

  const days = daysBetween(start, cutoff);
  const sum = sumBetween(entries, start, cutoff);
  const earlier = Array.from({ length: LOOKBACK[key] }, (_, i) => {
    const s = shift(key, start, -(i + 1));
    const e = shift(key, s, 1);
    return {
      x: -(i + 1),
      start: s,
      problem: problem({ key, start: s, end: e, from, bank }),
      full: sumBetween(entries, s, e),
      same: complete ? sumBetween(entries, s, e) : sumBetween(entries, s, new Date(Math.min(e, addDays(s, days))))
    };
  });

  const [last] = earlier;
  result.previous = { start: last.start, problem: last.problem, ...(last.problem ? {} : difference(sum, last.same)) };

  const usable = earlier.filter(p => !p.problem);
  if (usable.length >= MIN_FOR_AVERAGE) {
    const mean = usable.reduce((t, p) => t + p.same, 0) / usable.length;
    const whole = Math.round(mean / 100) * 100;
    result.average = { count: usable.length, ...difference(sum, whole), diff: Math.round((sum - whole) / 100) * 100 };
  }

  const points = usable.map(p => [p.x, p.full]).reverse();
  if (complete) points.push([0, sum]);
  const recent = points.slice(-LOOKBACK[key]);
  result.trendCount = recent.length;
  result.trendReady = recent.length >= MIN_FOR_TREND;
  result.trend = findTrend(recent);
  if (result.trend) result.trend.from = recent[0][0];
  return result;
}

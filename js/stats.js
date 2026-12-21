// Summer og grupperinger av registreringer. Alle beløp i øre.

const DAY = 86400000;

/** Mandag kl. 00:00 i uka datoen ligger i (lokal tid). */
export function startOfWeek(date) {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const offset = (d.getDay() + 6) % 7; // mandag = 0
  d.setDate(d.getDate() - offset);
  return d;
}

export function addDays(date, days) {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

export const PERIODS = [
  { key: 'uke', label: 'Uke', center: 'Denne uka' },
  { key: 'maned', label: 'Måned', center: 'Denne måneden' },
  { key: 'ar', label: 'År', center: 'I år' },
  { key: 'totalt', label: 'Totalt', center: 'Totalt' }
];

/** Start og slutt [start, end) for en periode som inneholder now. */
export function periodRange(key, now = new Date()) {
  switch (key) {
    case 'uke': {
      const start = startOfWeek(now);
      return [start, addDays(start, 7)];
    }
    case 'maned':
      return [new Date(now.getFullYear(), now.getMonth(), 1), new Date(now.getFullYear(), now.getMonth() + 1, 1)];
    case 'ar':
      return [new Date(now.getFullYear(), 0, 1), new Date(now.getFullYear() + 1, 0, 1)];
    default:
      return [new Date(0), new Date(8.64e15)];
  }
}

function inRange(entry, start, end) {
  const t = new Date(entry.at);
  return t >= start && t < end;
}

/** Kjøp man egentlig ikke trengte. Alt annet er sparing. */
export function isSpent(entry) {
  return entry.type === 'spent';
}

export function total(entries) {
  return entries.reduce((sum, e) => sum + e.amount, 0);
}

export function sumBetween(entries, start, end) {
  return entries.reduce((sum, e) => (inRange(e, start, end) ? sum + e.amount : sum), 0);
}

export function between(entries, start, end) {
  return entries.filter(e => inRange(e, start, end));
}

/** Sum og antall per vane i et tidsrom, sortert etter sum (størst først). */
export function byHabit(entries, start, end) {
  const map = new Map();
  for (const e of entries) {
    if (!inRange(e, start, end)) continue;
    const row = map.get(e.habitId) || { habitId: e.habitId, sum: 0, count: 0 };
    row.sum += e.amount;
    row.count += 1;
    map.set(e.habitId, row);
  }
  return [...map.values()].sort((a, b) => b.sum - a.sum);
}

/**
 * Vanene som er logget flest ganger. Ved likt antall går den som står først i lista foran.
 * Resultatet beholder rekkefølgen fra lista, så knappene ikke bytter plass for hvert trykk.
 */
export function mostUsed(habits, entries, max) {
  const counts = new Map();
  for (const e of entries) counts.set(e.habitId, (counts.get(e.habitId) || 0) + 1);
  const count = h => counts.get(h.id) || 0;
  const top = new Set([...habits].sort((a, b) => count(b) - count(a)).slice(0, max));
  return habits.filter(h => top.has(h));
}

/**
 * Uker med registreringer, nyeste først. Inneværende uke er alltid med.
 * Hver uke: { start, total, count, days: [7 summer, mandag først] }.
 */
export function weeks(entries, now = new Date()) {
  const map = new Map();
  const ensure = start => {
    const key = start.getTime();
    if (!map.has(key)) map.set(key, { start, total: 0, count: 0, days: [0, 0, 0, 0, 0, 0, 0] });
    return map.get(key);
  };
  ensure(startOfWeek(now));
  for (const e of entries) {
    const t = new Date(e.at);
    const week = ensure(startOfWeek(t));
    week.total += e.amount;
    week.count += 1;
    week.days[(t.getDay() + 6) % 7] += e.amount;
  }
  return [...map.values()].sort((a, b) => b.start - a.start);
}

/**
 * Gjennomsnittlig sparing per uke siden første registrering.
 * Første uke regnes som en hel uke, så tallet ikke blir urealistisk høyt
 * etter bare én dag.
 */
export function weeklyRate(entries, now = new Date()) {
  if (!entries.length) return 0;
  const first = new Date(entries.reduce((min, e) => (e.at < min ? e.at : min), entries[0].at));
  const weeksSpan = Math.max(1, (now - first) / (7 * DAY));
  return Math.round(total(entries) / weeksSpan);
}

/**
 * Sparing som tidsserie for søylevisningen, eldste først.
 * Uke: de siste 8 ukene. Måned: de siste 6 månedene. År: årets 12 måneder.
 * Totalt: de siste 12 månedene.
 * Hver søyle: { start, end, sum, current } der current er perioden som pågår.
 */
export function series(entries, key, now = new Date()) {
  const buckets = [];
  if (key === 'uke') {
    const thisWeek = startOfWeek(now);
    for (let i = 7; i >= 0; i--) {
      const start = addDays(thisWeek, -7 * i);
      buckets.push({ start, end: addDays(start, 7), current: i === 0 });
    }
  } else if (key === 'ar') {
    for (let m = 0; m < 12; m++) {
      const start = new Date(now.getFullYear(), m, 1);
      buckets.push({ start, end: new Date(now.getFullYear(), m + 1, 1), current: m === now.getMonth() });
    }
  } else {
    const months = key === 'maned' ? 6 : 12;
    for (let i = months - 1; i >= 0; i--) {
      const start = new Date(now.getFullYear(), now.getMonth() - i, 1);
      buckets.push({ start, end: new Date(start.getFullYear(), start.getMonth() + 1, 1), current: i === 0 });
    }
  }
  return buckets.map(b => ({ ...b, sum: sumBetween(entries, b.start, b.end) }));
}

/**
 * Hele prosentandeler som alltid summerer til 100 (største rest-metoden).
 * Vanlig avrunding kan gi 99 eller 101 % totalt; her får de andelene med størst
 * desimalrest det som mangler. Returnerer 0 for alle hvis summen er 0.
 */
export function shares(values) {
  const sum = values.reduce((s, v) => s + v, 0);
  if (sum <= 0) return values.map(() => 0);
  const exact = values.map(v => (v / sum) * 100);
  const result = exact.map(Math.floor);
  let missing = 100 - result.reduce((s, v) => s + v, 0);
  const order = exact
    .map((v, i) => ({ i, rest: v - Math.floor(v) }))
    .sort((a, b) => b.rest - a.rest || a.i - b.i);
  for (const { i } of order) {
    if (missing <= 0) break;
    result[i] += 1;
    missing -= 1;
  }
  return result;
}

/** Fremdrift i hele prosent, rundet ned, så et mål aldri viser 100 % før det er nådd. */
export function progressPct(progress, target) {
  if (target <= 0) return 0;
  return Math.min(100, Math.max(0, Math.floor((progress / target) * 100)));
}

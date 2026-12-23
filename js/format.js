// Formatering av tall og datoer på norsk (nb-NO). Beløp inn er alltid øre.

const LOCALE = 'nb-NO';

const krWhole = new Intl.NumberFormat(LOCALE, {
  style: 'currency', currency: 'NOK', minimumFractionDigits: 0, maximumFractionDigits: 0
});
const krFraction = new Intl.NumberFormat(LOCALE, {
  style: 'currency', currency: 'NOK', minimumFractionDigits: 2, maximumFractionDigits: 2
});
const decimal2 = new Intl.NumberFormat(LOCALE, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const integer = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 0 });
const percent = new Intl.NumberFormat(LOCALE, { style: 'percent', maximumFractionDigits: 0 });

/** «1 240,50 kr», eller «45 kr» når øre er null. */
export function kr(ore) {
  return ore % 100 === 0 ? krWhole.format(ore / 100) : krFraction.format(ore / 100);
}

/** Beløp uten «kr»: «1 240» eller «1 240,50». */
export function krNumber(ore) {
  return ore % 100 === 0 ? integer.format(ore / 100) : decimal2.format(ore / 100);
}

/** «+120 kr» med ekte minustegn ved negative tall. */
export function krSigned(ore) {
  return (ore < 0 ? '−' : '+') + kr(Math.abs(ore));
}

/** Deler et beløp i kroner og øre for totalsummen: { kroner: '1 240', ore: ',50' }. */
export function krParts(ore) {
  const parts = decimal2.formatToParts(ore / 100);
  let kroner = '';
  let rest = '';
  let afterDecimal = false;
  for (const p of parts) {
    if (p.type === 'decimal') afterDecimal = true;
    if (afterDecimal) rest += p.value;
    else kroner += p.value;
  }
  return { kroner, ore: rest };
}

/** Beløp til redigeringsfelt: 4500 → «45», 4550 → «45,50». */
export function krInput(ore) {
  if (ore % 100 === 0) return String(ore / 100);
  return (ore / 100).toFixed(2).replace('.', ',');
}

/**
 * Tolker brukerens beløp («45», «45,5», «1 240,50») til øre.
 * Returnerer null hvis teksten ikke er et gyldig positivt beløp.
 */
export function parseKr(text) {
  const clean = String(text).replace(/[\s\u00a0kr]/gi, '').replace(',', '.');
  if (!/^\d+(\.\d{0,2})?$/.test(clean)) return null;
  const ore = Math.round(parseFloat(clean) * 100);
  if (!Number.isFinite(ore) || ore <= 0 || ore > 10_000_000_00) return null;
  return ore;
}

export function int(n) {
  return integer.format(n);
}

export function pct(fraction) {
  return percent.format(fraction);
}

/** Velger entall eller flertall: plural(1, 'billett', 'billetter'). */
export function plural(n, one, many) {
  return n === 1 ? one : many;
}

// Datoer

const dayMonth = new Intl.DateTimeFormat(LOCALE, { day: 'numeric', month: 'short' });
const dayMonthLong = new Intl.DateTimeFormat(LOCALE, { day: 'numeric', month: 'long' });
const monthLong = new Intl.DateTimeFormat(LOCALE, { month: 'long' });
const weekdayDate = new Intl.DateTimeFormat(LOCALE, { weekday: 'long', day: 'numeric', month: 'long' });
const weekdayName = new Intl.DateTimeFormat(LOCALE, { weekday: 'long' });
const time = new Intl.DateTimeFormat(LOCALE, { hour: '2-digit', minute: '2-digit' });

/** ISO-ukenummer (mandag som første dag). */
export function isoWeek(date) {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil(((d - yearStart) / 86400000 + 1) / 7);
}

export function weekLabel(monday) {
  return `Uke ${isoWeek(monday)}`;
}

/** «15.–21. des.» eller «29. des.–4. jan.» */
export function weekRange(monday) {
  const sunday = new Date(monday);
  sunday.setDate(sunday.getDate() + 6);
  if (monday.getMonth() === sunday.getMonth()) {
    return `${monday.getDate()}.–${dayMonth.format(sunday)}`;
  }
  return `${dayMonth.format(monday)}–${dayMonth.format(sunday)}`;
}

export function shortDate(date) {
  return dayMonth.format(date);
}

export function longDate(date) {
  return dayMonthLong.format(date);
}

/** «Desember» */
export function monthName(date) {
  const s = monthLong.format(date);
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** «Mandag 15. desember» */
export function dayHeading(date) {
  const s = weekdayDate.format(date);
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** «tirsdag» */
export function weekday(date) {
  return weekdayName.format(date);
}

export function clock(date) {
  return time.format(date);
}

/** Dato som «2026-12-18» i lokal tid. */
export function dateKey(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Tolker «2026-12-14» som lokal midnatt. */
export function parseDateKey(key) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key || '');
  if (!m) return null;
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

/** Hele dager mellom to datonøkler, uansett rekkefølge. */
export const daysBetween = (a, b) => Math.round(Math.abs(parseDateKey(a) - parseDateKey(b)) / 86400000);

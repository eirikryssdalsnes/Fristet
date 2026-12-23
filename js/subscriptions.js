// Faste trekk: neste dato, sum per måned og år, og forslag fra kjøpene.
// Rene funksjoner uten DOM og database. Beløp i øre, datoer som «åååå-mm-dd».

import { dateKey, parseDateKey } from './format.js';

// interval er måneder mellom hvert trekk.
export const INTERVALS = [
  { months: 1, label: 'Hver måned' },
  { months: 3, label: 'Hver 3. måned' },
  { months: 6, label: 'Hvert halvår' },
  { months: 12, label: 'Hvert år' }
];

// En måned er 28–31 dager. Banken kan i tillegg bokføre noen dager før eller etter.
const MIN_GAP_DAYS = 26;
const MAX_GAP_DAYS = 35;
const DAY_MS = 86400000;

/** Trekk nummer n, der negative tall er trekk før det første. Trekkes det den 31., brukes siste dag i måneder som er kortere. */
export function occurrence(subscription, n) {
  const first = parseDateKey(subscription.firstOn);
  const month = first.getMonth() + n * subscription.interval;
  const lastDay = new Date(first.getFullYear(), month + 1, 0).getDate();
  return dateKey(new Date(first.getFullYear(), month, Math.min(first.getDate(), lastDay)));
}

/** Datoen for neste trekk, i dag medregnet. */
export function nextDraw(subscription, today = dateKey(new Date())) {
  const [first, now] = [parseDateKey(subscription.firstOn), parseDateKey(today)];
  const months = (now.getFullYear() - first.getFullYear()) * 12 + now.getMonth() - first.getMonth();
  let n = Math.max(0, Math.floor(months / subscription.interval));
  while (occurrence(subscription, n) < today) n += 1;
  return occurrence(subscription, n);
}

/** Trekkdatoen i måneden today ligger i, eller null. */
function drawInMonth(subscription, today) {
  const draw = nextDraw(subscription, `${today.slice(0, 7)}-01`);
  return draw.slice(0, 7) === today.slice(0, 7) ? draw : null;
}

/** Hva alt koster i året. 12 går opp i alle intervallene, så svaret er alltid hele øre. */
export function yearTotal(subscriptions) {
  return subscriptions.reduce((sum, s) => sum + s.amount * (12 / s.interval), 0);
}

/** Gjennomsnitt per måned, avrundet til nærmeste øre. */
export const monthTotal = subscriptions => Math.round(yearTotal(subscriptions) / 12);

/**
 * Trekkene denne måneden: én post per dag, og summen som gjenstår (i dag medregnet).
 * @returns {{ days: { day: number, passed: boolean }[], left: number }}
 */
export function monthDraws(subscriptions, today = dateKey(new Date())) {
  const days = new Map();
  let left = 0;
  for (const s of subscriptions) {
    const draw = drawInMonth(s, today);
    if (!draw) continue;
    const passed = draw < today;
    if (!passed) left += s.amount;
    days.set(draw, { day: Number(draw.slice(8)), passed });
  }
  return { days: [...days.keys()].sort().map(key => days.get(key)), left };
}

/** Abonnementene med neste trekk, det som kommer først øverst. */
export function byNextDraw(subscriptions, today = dateKey(new Date())) {
  return subscriptions
    .map(subscription => ({ subscription, next: nextDraw(subscription, today) }))
    .sort((a, b) => a.next.localeCompare(b.next) || b.subscription.amount - a.subscription.amount
      || a.subscription.name.localeCompare(b.subscription.name, 'nb'));
}

const daysBetween = (from, to) => Math.round((parseDateKey(to) - parseDateKey(from)) / DAY_MS);

/** Hvor mange av de siste kjøpene i butikken som er likt beløp med en måned mellom. */
function monthlyRun(purchases) {
  let count = 1;
  for (let i = purchases.length - 1; i > 0; i--) {
    const gap = daysBetween(purchases[i - 1].bookedOn, purchases[i].bookedOn);
    if (purchases[i - 1].amount !== purchases[i].amount || gap < MIN_GAP_DAYS || gap > MAX_GAP_DAYS) break;
    count += 1;
  }
  return count;
}

/**
 * Kjøp som ser ut som månedlige abonnementer: samme butikk og beløp minst to måneder på rad,
 * uten andre kjøp i butikken imellom, og uten at det siste trekket har uteblitt.
 * Butikker som alt er lagt inn, er ikke med.
 */
export function findMonthly(transactions, subscriptions, merchantOf) {
  const lastDay = transactions.reduce((max, t) => (t.bookedOn > max ? t.bookedOn : max), '');
  const usedIds = new Set(subscriptions.map(s => s.merchantId).filter(Boolean));
  const usedNames = new Set(subscriptions.map(s => s.name.toLowerCase()));
  const groups = new Map();
  for (const t of transactions) {
    if (!t.isPurchase || !t.merchantId) continue;
    if (!groups.has(t.merchantId)) groups.set(t.merchantId, []);
    groups.get(t.merchantId).push(t);
  }
  const found = [];
  for (const [merchantId, purchases] of groups) {
    const merchant = merchantOf(merchantId);
    if (!merchant || usedIds.has(merchantId) || usedNames.has(merchant.name.toLowerCase())) continue;
    purchases.sort((a, b) => a.bookedOn.localeCompare(b.bookedOn));
    const latest = purchases[purchases.length - 1];
    const months = monthlyRun(purchases);
    if (months < 2 || daysBetween(latest.bookedOn, lastDay) > MAX_GAP_DAYS) continue;
    found.push({ merchantId, name: merchant.name, amount: latest.amount, months, lastOn: latest.bookedOn });
  }
  return found.sort((a, b) => b.months - a.months || b.amount - a.amount);
}

// Ikonet velges ut fra navnet, så du slipper å velge det selv. Første treff gjelder.
const ICON_RULES = [
  [/strømm|netflix|hbo|\bmax\b|viaplay|disney|tv ?2|\btv\b|youtube|prime|skyshowtime|allente/i, 'strommetjeneste'],
  [/strøm(?!m)|nettleie|kraft|tibber|fjordkraft|elvia|\bbkk\b/i, 'lyn'],
  [/leie|bolig|felleskost|sameie/i, 'hus'],
  [/internett|bredbånd|fiber|wifi|altibox|globalconnect/i, 'wifi'],
  [/mobil|telefon|telenor|telia|talkmore|onecall|chilimobil|\bice\b|mycall/i, 'mobil'],
  [/spotify|tidal|musi[kc]/i, 'musikk'],
  [/icloud|google one|dropbox|onedrive|\bsky(?!ss)/i, 'sky'],
  [/tren|\bsats\b|\bevo\b|fitness|\bgym|strava/i, 'trening'],
  [/avis|aftenposten|\bvg\b|\bdn\b|\bbt\b|bergens tidende|e24|finansavisen|dagbladet|morgenbladet/i, 'avis'],
  [/forsikring|gjensidige|fremtind|\btryg\b/i, 'skjold'],
  [/bok|bøker|storytel|fabel|audible|kindle/i, 'bok'],
  [/spill|playstation|xbox|nintendo|steam/i, 'spill'],
  [/buss|\bvy\b|skyss|ruter|\btog\b/i, 'buss'],
  [/parkering/i, 'parkering'],
  [/claude|chatgpt|openai|adobe|microsoft|office|\bapp/i, 'apper']
];

export const iconFor = name => ICON_RULES.find(([pattern]) => pattern.test(name))?.[1] ?? 'mynt';

// Finner abonnementer der banken trekker mer enn det som er lagt inn.
// Rene funksjoner uten DOM og database. Beløp i øre, datoer som «åååå-mm-dd».
//
// Det er bedre å tie enn å bomme, så alt som er tvetydig gir ingen melding:
// flere trekk rundt samme dato, regninger som varierer, og hopp som er for store.

import { parseDateKey } from './format.js';
import { occurrence } from './subscriptions.js';

const DAY_MS = 86400000;
const MAX_DAYS_OFF = 5;          // banken bokfører ofte noen dager etter trekkdatoen
const MAX_INCREASE = 1.5;
const MIN_INCREASE = 100;        // 1 kr
const MIN_CURRENCY_INCREASE = 1.05; // beløp med øre er ofte valuta, og svinger litt av seg selv

const words = text => ` ${text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `;

/** Samme tekst fra banken, uansett mellomrom. */
export const sameText = (a, b) => words(a) === words(b);

/** Samme navn, eller det ene inneholder det andre som hele ord: «Spotify» og «Spotify Familie». */
export function sameName(a, b) {
  const [x, y] = [words(a), words(b)];
  if (x === y) return x.trim() !== '';
  const [short, long] = x.length < y.length ? [x, y] : [y, x];
  return short.trim().length >= 3 && long.includes(short);
}

export const daysBetween = (a, b) => Math.round(Math.abs(parseDateKey(a) - parseDateKey(b)) / DAY_MS);

/** Nummeret på trekket en dato hører til, eller null når den ikke er nær noe trekk. */
export function drawNumber(subscription, bookedOn) {
  const [first, date] = [parseDateKey(subscription.firstOn), parseDateKey(bookedOn)];
  const months = (date.getFullYear() - first.getFullYear()) * 12 + date.getMonth() - first.getMonth();
  const near = Math.round(months / subscription.interval);
  return [near - 1, near, near + 1].find(n => daysBetween(occurrence(subscription, n), bookedOn) <= MAX_DAYS_OFF) ?? null;
}

const isFixedPayment = t => t.direction === 'out' && (t.isPurchase || /avtalegiro/i.test(t.bankType));

/** Trekkene som hører til abonnementet: nummer → banklinjer. */
function drawsFor(subscription, transactions, merchantOf) {
  const draws = new Map();
  for (const t of transactions) {
    if (!isFixedPayment(t)) continue;
    const linked = (subscription.merchantId && t.merchantId === subscription.merchantId)
      || (subscription.bankText && sameText(subscription.bankText, t.rawText));
    if (!linked && !sameName(subscription.name, merchantOf(t.merchantId)?.name ?? t.rawText)) continue;
    const n = drawNumber(subscription, t.bookedOn);
    if (n !== null) draws.set(n, [...(draws.get(n) ?? []), t]);
  }
  return draws;
}

function isIncrease(from, to) {
  if (to - from < MIN_INCREASE || to > from * MAX_INCREASE) return false;
  const whole = from % 100 === 0 && to % 100 === 0;
  return whole || to >= from * MIN_CURRENCY_INCREASE;
}

/**
 * @returns {{ subscription: object, amount: number, bookedOn: string } | null}  det banken trekker nå
 */
export function priceChange(subscription, transactions, merchantOf) {
  const draws = drawsFor(subscription, transactions, merchantOf);
  if (!draws.size) return null;
  const last = Math.max(...draws.keys());
  const lastDay = transactions.reduce((max, t) => (t.bookedOn > max ? t.bookedOn : max), '');
  // Skulle det ha kommet et nytt trekk siden, er dette trolig sagt opp eller byttet.
  if (daysBetween(occurrence(subscription, last + 1), lastDay) > MAX_DAYS_OFF
    && occurrence(subscription, last + 1) < lastDay) return null;

  const [latest, ...more] = draws.get(last);
  if (more.length || latest.amount === subscription.keptAmount) return null;
  if (!isIncrease(subscription.amount, latest.amount)) return null;
  // Var trekket før verken den gamle eller den nye prisen, varierer beløpet av seg selv.
  const before = draws.get(last - 1);
  if (before && !before.some(t => t.amount === subscription.amount || t.amount === latest.amount)) return null;
  return { subscription, amount: latest.amount, bookedOn: latest.bookedOn };
}

export const priceChanges = (subscriptions, transactions, merchantOf) =>
  subscriptions.map(s => priceChange(s, transactions, merchantOf)).filter(Boolean);

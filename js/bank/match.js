// Sammenligner kjøp: hva som er importert fra før, og hva som ligner på noe du har logget selv.
// Rene funksjoner uten DOM og database.

import { dateKey, parseDateKey } from '../format.js';

const MAX_DAYS_BEFORE = 3; // banken bokfører ofte noen dager etter kjøpet

const rowKey = r => [r.bookedOn, r.direction, r.amount, r.bankType, r.rawText.replace(/\s+/g, ' ')].join('|');

/**
 * Radene som ikke er importert før. To like kjøp samme dag kan være ekte, så de telles:
 * har filen n like og databasen m, er max(0, n − m) nye.
 */
export function newRows(rows, transactions) {
  const known = new Map();
  for (const t of transactions) known.set(rowKey(t), (known.get(rowKey(t)) || 0) + 1);
  return rows.filter(row => {
    const left = known.get(rowKey(row)) || 0;
    if (left) known.set(rowKey(row), left - 1);
    return !left;
  });
}

/** Hele dager fra registreringen til bokføringen, i lokal tid. */
function daysBefore(entry, bookedOn) {
  const at = parseDateKey(dateKey(new Date(entry.at)));
  return Math.round((parseDateKey(bookedOn) - at) / 86400000);
}

/**
 * Hvor godt en egen registrering passer til en banklinje. Lavest er best, null er ikke likt.
 * Likt beløp samme dag går foran likt beløp dagene før, som går foran samme vane med annet beløp.
 */
function likeness(transaction, merchant, entry) {
  const days = daysBefore(entry, transaction.bookedOn);
  if (days < 0 || days > MAX_DAYS_BEFORE) return null;
  if (entry.amount === transaction.amount) return days;
  if (merchant?.habitId && merchant.habitId === entry.habitId) return 10 + days;
  return null;
}

/**
 * Finner den neste banklinjen som ligner på et kjøp du har logget selv, eller null.
 * Bare kjøp («spent») uten kobling sammenlignes, og hver registrering brukes bare én gang.
 * @param {object[]} lines      banklinjene som skal sjekkes
 * @param {object[]} purchases  registreringer med type «spent»
 * @param {(id: string) => object} merchantOf
 * @param {Map<string, {same: boolean, entryId: string}>} answers  svar så langt, per banklinje
 */
export function findDuplicate(lines, purchases, merchantOf, answers = new Map()) {
  const taken = new Set([...answers.values()].filter(a => a.same).map(a => a.entryId));
  const free = purchases.filter(e => e.type === 'spent' && !e.transactionId && !taken.has(e.id));
  let best = null;
  for (const transaction of lines) {
    if (transaction.duplicateChecked || answers.has(transaction.id)) continue;
    for (const entry of free) {
      const score = likeness(transaction, merchantOf(transaction.merchantId), entry);
      if (score !== null && (!best || score < best.score)) best = { transaction, entry, score };
    }
  }
  return best && { transaction: best.transaction, entry: best.entry };
}

/** Hvor mange like kjøp (samme butikk og beløp) det er samme dag, for linjene der det er flere enn ett. */
export function identicalLines(lines) {
  const key = t => `${t.bookedOn}|${t.merchantId}|${t.amount}`;
  const counts = new Map();
  for (const t of lines) counts.set(key(t), (counts.get(key(t)) || 0) + 1);
  return new Map(lines.map(t => [t.id, counts.get(key(t))]).filter(([, count]) => count > 1));
}

/** Er det alt logget et kjøp med samme beløp og dato? Brukes ved manuell logging. */
export function sameAsLogged(entry, purchases) {
  const day = dateKey(new Date(entry.at));
  return purchases.some(e => e.id !== entry.id && e.amount === entry.amount && dateKey(new Date(e.at)) === day);
}

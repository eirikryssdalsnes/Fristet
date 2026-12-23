// Finner abonnementer i banktransaksjonene. Rene funksjoner, beløp i øre.
//
// Et forslag som åpenbart er feil, er verre enn et som mangler. Derfor kreves ett av tre tegn:
// - AvtaleGiro, som er en avtale om fast trekk.
// - En tjeneste som selges som abonnement (subscription i bank/merchants.js), trukket én gang siste måned.
// - Likt beløp i samme butikk hver måned, uten andre kjøp der imellom: tre måneder på rad, eller to
//   for det som ofte er abonnement. Steder man spiser, drikker og handler mat, foreslås aldri slik.

import { guessCategory } from './categories.js';
import { recognize, titleCase } from './bank/recognize.js';
import { isSaving } from './spending.js';
import { isAmexInvoice, lastDayFor } from './bank/amex.js';
import { daysBetween } from './format.js';
import { drawNumber, sameName, sameText } from './price-change.js';

// En måned er 28–31 dager. Banken kan i tillegg bokføre noen dager før eller etter.
const MIN_GAP_DAYS = 26;
const MAX_GAP_DAYS = 35;

const NEVER = new Set(['dagligvarer', 'kantine', 'mat', 'kaffe', 'kiosk', 'uteliv']);
const OFTEN = new Set(['underholdning', 'helse', 'regninger']);

/** Hvor mange av de siste trekkene som har likt beløp og en måned imellom. */
function monthlyRun(lines) {
  let count = 1;
  for (let i = lines.length - 1; i > 0; i--) {
    const gap = daysBetween(lines[i - 1].bookedOn, lines[i].bookedOn);
    if (lines[i - 1].amount !== lines[i].amount || gap < MIN_GAP_DAYS || gap > MAX_GAP_DAYS) break;
    count += 1;
  }
  return count;
}

const isGiro = t => t.direction === 'out' && /avtalegiro/i.test(t.bankType) && !isSaving(t) && !isAmexInvoice(t);

/** Hvorfor dette ser ut som et abonnement: «giro», «service» eller «monthly». null når det ikke gjør det. */
function reasonFor(lines, merchant, months) {
  const last = lines[lines.length - 1];
  const before = lines[lines.length - 2];
  // To trekk samme måned er kjøp eller to ulike avtaler, og da vet vi ikke hva som er fast.
  if (before && daysBetween(before.bookedOn, last.bookedOn) < MIN_GAP_DAYS) return null;
  if (!merchant) return 'giro';
  const known = recognize(last.rawText);
  if (known.subscription) return 'service';
  const category = merchant.category ?? guessCategory(merchant, last.rawText);
  if (known.person || NEVER.has(category)) return null;
  return months >= (OFTEN.has(category) ? 2 : 3) ? 'monthly' : null;
}

/** Er dette alt lagt inn, også under et annet navn? */
const isAdded = (found, subscriptions) => subscriptions.some(s =>
  (s.merchantId && s.merchantId === found.merchantId)
  || (s.bankText && sameText(s.bankText, found.bankText))
  || sameName(s.name, found.name)
  || (s.amount === found.amount && drawNumber(s, found.lastOn) !== null));

/**
 * @returns {{ name: string, amount: number, lastOn: string, months: number, reason: string,
 *   merchantId: string | null, bankText: string, lineId: string }[]}  de sikreste først
 */
export function findSubscriptions(transactions, subscriptions, merchantOf) {
  const lastDay = lastDayFor(transactions);
  const groups = new Map();
  for (const t of transactions) {
    if (!t.isPurchase && !isGiro(t)) continue;
    const key = t.merchantId ?? t.rawText.replace(/\s+/g, ' ').toLowerCase();
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(t);
  }
  const found = [];
  for (const lines of groups.values()) {
    lines.sort((a, b) => a.bookedOn.localeCompare(b.bookedOn));
    const last = lines[lines.length - 1];
    const merchant = merchantOf(last.merchantId);
    if (last.isPurchase && !merchant) continue;
    // Har du sagt nei, eller har trekket uteblitt, foreslås det ikke.
    if (lines.some(t => t.notSubscription) || daysBetween(last.bookedOn, lastDay(last)) > MAX_GAP_DAYS) continue;
    const months = monthlyRun(lines);
    const reason = reasonFor(lines, merchant, months);
    if (!reason) continue;
    const suggestion = {
      name: merchant?.name ?? titleCase(last.rawText),
      amount: last.amount, lastOn: last.bookedOn, months, reason,
      merchantId: merchant?.id ?? null, bankText: last.rawText, lineId: last.id
    };
    if (!isAdded(suggestion, subscriptions)) found.push(suggestion);
  }
  return found.sort((a, b) => b.months - a.months || b.amount - a.amount);
}

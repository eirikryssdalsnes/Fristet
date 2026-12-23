// Totalt forbruk: alle kjøp fra banken og Amex, faste regninger, og det du har logget selv.
// Rene funksjoner, beløp i øre.

import { findDuplicate } from './bank/match.js';
import { noon } from './bank/plan.js';
import { isAmex, isAmexInvoice, invoiceIsImported } from './bank/amex.js';

// Regninger som trekkes fra kontoen. Penger til sparing er ikke forbruk.
const BILL = /avtalegiro|betaling med kid/i;
const SAVING = /nordnet|sparing|\bfond\b|aksjesparekonto/i;

export const isSaving = t => SAVING.test(t.rawText);

const isBill = t => !t.isPurchase && t.direction === 'out' && BILL.test(t.bankType) && !isSaving(t);

/**
 * Alt som er brukt, som { at, amount, transaction, entry }, eldste først.
 * Betalingen av en Amex-faktura er ikke med når kjøpene på den er importert.
 * Et kjøp du har logget selv, er ikke med når det ligner et kjøp fra banken som ikke er gått
 * gjennom ennå. Da er det trolig det samme, og kvitteringen spør om det.
 */
export function allSpending(transactions, purchases, merchantOf) {
  const amex = transactions.filter(t => isAmex(t) && t.isPurchase);
  const lines = transactions.filter(t => t.isPurchase
    || (isBill(t) && !(isAmexInvoice(t) && invoiceIsImported(t, amex))));
  const unreviewed = lines.filter(t => t.isPurchase && !t.reviewedAt);
  const own = purchases.filter(e => !e.transactionId && !findDuplicate(unreviewed, [e], merchantOf));
  return [
    ...lines.map(t => ({ at: noon(t.bookedOn), amount: t.amount, transaction: t, entry: null })),
    ...own.map(e => ({ at: e.at, amount: e.amount, transaction: null, entry: e }))
  ].sort((a, b) => a.at.localeCompare(b.at));
}

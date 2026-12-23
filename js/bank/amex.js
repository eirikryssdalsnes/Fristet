// Det som er spesielt for Amex. Rene funksjoner uten DOM.
//
// Kjøpene kommer fra Amex sin egen fil, mens fakturaen betales fra kontoen i Nordea.
// Den samme krona finnes derfor to steder, og skal bare telles ett av dem.

import { daysBetween } from '../format.js';

/** bankType på linjene fra Amex, siden filen deres ikke har noen betalingstype. */
export const AMEX = 'American Express';

export const isAmex = t => t.bankType === AMEX;

/** Hvor linjen kommer fra, slik det skrives i appen. */
export const sourceName = t => (isAmex(t) ? 'Amex' : 'Nordea');

/** Betaling av fakturaen, trukket fra kontoen i Nordea. */
export const isAmexInvoice = t => !isAmex(t) && !t.isPurchase && t.direction === 'out'
  && /american ?expr|\bamex\b/i.test(t.rawText);

// En faktura gjelder omtrent en måned, og forfaller noen uker etter at den er laget.
const INVOICE_COVERS = { from: 60, to: 25 }; // dager før betalingen

/**
 * Om kjøpene på en betalt faktura er importert. Er de ikke det, er betalingen det eneste
 * sporet av dem, og da skal den fortsatt telle.
 */
export function invoiceIsImported(invoice, amexPurchases) {
  return amexPurchases.some(t => {
    if (t.bookedOn >= invoice.bookedOn) return false;
    const days = daysBetween(t.bookedOn, invoice.bookedOn);
    return days <= INVOICE_COVERS.from && days >= INVOICE_COVERS.to;
  });
}

/**
 * Siste dag som er hentet, for samme kilde som linjen. Amex hentes sjeldnere enn kontoen,
 * så et trekk der kan ikke regnes som uteblitt fordi Nordea er hentet senere.
 * @returns {(line: object) => string}
 */
export function lastDayFor(transactions) {
  const last = { amex: '', nordea: '' };
  for (const t of transactions) {
    const source = isAmex(t) ? 'amex' : 'nordea';
    if (t.bookedOn > last[source]) last[source] = t.bookedOn;
  }
  return line => (isAmex(line) ? last.amex : last.nordea);
}

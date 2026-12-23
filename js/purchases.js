// Kjøpene fra banken: per butikk og år, og søk. Rene funksjoner, beløp i øre.

const newestFirst = (a, b) => b.bookedOn.localeCompare(a.bookedOn) || b.amount - a.amount || a.id.localeCompare(b.id);

/** Kjøpene i en butikk, nyeste først. */
export const purchasesAt = (merchantId, transactions) =>
  transactions.filter(t => t.isPurchase && t.merchantId === merchantId).sort(newestFirst);

/** Årene det er handlet, eldste først. */
export const yearsOf = purchases => [...new Set(purchases.map(t => Number(t.bookedOn.slice(0, 4))))].sort((a, b) => a - b);

/** Sum, antall, snitt (hele kroner) og sum per måned i et år. */
export function yearSummary(purchases, year) {
  const months = new Array(12).fill(0);
  let count = 0;
  for (const t of purchases) {
    if (Number(t.bookedOn.slice(0, 4)) !== year) continue;
    months[Number(t.bookedOn.slice(5, 7)) - 1] += t.amount;
    count += 1;
  }
  const sum = months.reduce((s, m) => s + m, 0);
  return { sum, count, average: count ? Math.round(sum / count / 100) * 100 : 0, months };
}

/** «149», «149 kr» og «1 240,50» som beløp å lete etter, ellers null. */
function amountQuery(query) {
  const clean = query.replace(/kr\.?$/i, '').replace(/[\s\u00a0]/g, '').replace('.', ',');
  return /^\d+(,\d{0,2})?$/.test(clean) ? clean : null;
}

/** Uten øre treffer søket alle beløp med de kronene. Med øre må det du har skrevet, stemme. */
function hasAmount(ore, wanted) {
  if (!wanted.includes(',')) return Math.floor(ore / 100) === Number(wanted);
  return (ore / 100).toFixed(2).replace('.', ',').startsWith(wanted);
}

/**
 * Kjøp der butikkens navn eller bankens tekst inneholder alle ordene, eller der beløpet stemmer.
 * @returns {object[]}  nyeste først
 */
export function searchPurchases(query, transactions, merchantOf) {
  const wanted = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (!wanted.length) return [];
  const amount = amountQuery(query.trim());
  return transactions.filter(t => {
    if (!t.isPurchase) return false;
    if (amount && hasAmount(t.amount, amount)) return true;
    const text = `${merchantOf(t.merchantId)?.name ?? ''} ${t.rawText}`.toLowerCase();
    return wanted.every(word => text.includes(word));
  }).sort(newestFirst);
}

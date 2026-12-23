// Regner ut hvilke poster som skal lagres når noe skjer på kvitteringen.
// Rene funksjoner: de leser data og returnerer { transactions, entries, merchants },
// og state.commit lagrer alt i én transaksjon.

import { parseDateKey } from '../format.js';
import { recognize, shouldMark } from './recognize.js';
import { newRows } from './match.js';

/** Kl. 12 lokal tid på bokføringsdatoen, siden banken ikke oppgir klokkeslett. */
export function noon(bookedOn) {
  const date = parseDateKey(bookedOn);
  date.setHours(12);
  return date.toISOString();
}

/** Feltene en registrering får fra butikken: vanen, eller butikkens navn og ikon. */
function fromMerchant(merchant) {
  return merchant.habitId
    ? { habitId: merchant.habitId, note: null, icon: null }
    : { habitId: null, note: merchant.name, icon: merchant.icon };
}

/** Egne valg for en butikk, nyeste kjøp først. */
function choicesFor(merchantId, transactions) {
  return transactions
    .filter(t => t.merchantId === merchantId && t.isPurchase && t.reviewedAt)
    .sort((a, b) => b.bookedOn.localeCompare(a.bookedOn) || b.reviewedAt.localeCompare(a.reviewedAt))
    .map(t => t.unnecessary);
}

/** Om et kjøp i butikken markeres på forhånd slik det står nå. */
export function suggestion(merchant, rawText, transactions) {
  return shouldMark(merchant.suggest, recognize(rawText), choicesFor(merchant.id, transactions));
}

/**
 * Nye poster fra en bankfil.
 * @param {(fields: object) => object} build  lager en post med id og tidsstempler (db.build)
 */
export function planImport({ rows, transactions, merchants, build, importId }) {
  const byKey = new Map(merchants.map(m => [m.key, m]));
  const added = { transactions: [], merchants: [] };

  const merchantFor = rawText => {
    const { key, name, icon } = recognize(rawText);
    if (!byKey.has(key)) {
      const merchant = build({ key, name, icon, suggest: 'auto', habitId: null, category: null });
      byKey.set(key, merchant);
      added.merchants.push(merchant);
    }
    return byKey.get(key);
  };

  for (const row of newRows(rows, transactions)) {
    const merchant = row.isPurchase ? merchantFor(row.rawText) : null;
    added.transactions.push(build({
      ...row,
      merchantId: merchant?.id ?? null,
      unnecessary: merchant ? suggestion(merchant, row.rawText, transactions) : false,
      reviewedAt: null,
      duplicateChecked: false,
      notSubscription: false,
      importId
    }));
  }
  return added;
}

/** Registreringen for en markert banklinje: den som finnes, også om den er slettet, ellers en ny. */
function countedEntry(transaction, merchant, linked, build) {
  if (linked) return linked.deletedAt ? { ...linked, deletedAt: null } : null;
  return build({
    ...fromMerchant(merchant),
    amount: transaction.amount,
    type: 'spent',
    at: noon(transaction.bookedOn),
    transactionId: transaction.id
  });
}

/** Kobler et kjøp du har logget selv, til banklinjen. Bankens beløp gjelder. */
const linkTo = (entry, transaction) => ({ ...entry, transactionId: transaction.id, amount: transaction.amount });

/**
 * «Ferdig»: linjene blir vurdert, og de markerte telles i Unødvendig.
 * @param {(transactionId: string) => object} linkedEntry  registreringen til en linje, også slettet
 * @param {Map<string, {same: boolean, entryId: string}>} answers  svarene på varsler om like kjøp
 */
export function planFinish({ lines, purchases, merchantOf, linkedEntry, answers, build, now }) {
  const changes = { transactions: [], entries: [] };
  for (const line of lines) {
    const answer = answers.get(line.id);
    const next = {
      ...line,
      reviewedAt: line.reviewedAt ?? now,
      duplicateChecked: line.duplicateChecked || Boolean(answer),
      unnecessary: line.unnecessary || Boolean(answer?.same)
    };
    changes.transactions.push(next);
    if (answer?.same) changes.entries.push(linkTo(purchases.find(e => e.id === answer.entryId), line));
    else if (next.unnecessary) {
      const entry = countedEntry(line, merchantOf(line.merchantId), linkedEntry(line.id), build);
      if (entry) changes.entries.push(entry);
    }
  }
  return changes;
}

/** Ett trykk på en linje. I en ferdig uke gjelder endringen i Unødvendig med en gang. */
export function planToggle({ line, purchases, merchantOf, linkedEntry, answer, build, now }) {
  const unnecessary = !line.unnecessary;
  if (!line.reviewedAt) return { transactions: [{ ...line, unnecessary }], entries: [] };
  if (unnecessary) {
    return planFinish({
      lines: [{ ...line, unnecessary }],
      purchases, merchantOf, linkedEntry, build, now,
      answers: new Map(answer ? [[line.id, answer]] : [])
    });
  }
  const linked = linkedEntry(line.id);
  return {
    transactions: [{ ...line, unnecessary }],
    entries: linked && !linked.deletedAt ? [{ ...linked, deletedAt: now }] : []
  };
}

/**
 * Endrer en butikk. Nytt forslag gjelder bare kjøp som ikke er vurdert, så valg i ferdige
 * uker står. Navn og vane følger med til kjøpene som alt er talt, men ikke til dem du
 * har logget selv og koblet, for de har sin egen vane og tekst.
 */
export function planMerchant({ merchant, patch, transactions, linkedEntry }) {
  const next = { ...merchant, ...patch };
  const own = transactions.filter(t => t.merchantId === merchant.id);
  const before = fromMerchant(merchant);
  const changes = { merchants: [next], transactions: [], entries: [] };

  if (next.suggest !== merchant.suggest) {
    for (const t of own.filter(t => !t.reviewedAt)) {
      const unnecessary = suggestion(next, t.rawText, transactions);
      if (unnecessary !== t.unnecessary) changes.transactions.push({ ...t, unnecessary });
    }
  }
  for (const entry of own.map(t => linkedEntry(t.id)).filter(Boolean)) {
    if (entry.habitId === before.habitId && entry.note === before.note) {
      changes.entries.push({ ...entry, ...fromMerchant(next) });
    }
  }
  return changes;
}

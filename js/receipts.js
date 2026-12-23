// Kvitteringene: import av bankfil, uker med kjøp, markering og butikker.
// Skjermene bruker denne filen. Reglene ligger som rene funksjoner i js/bank/.

import * as db from './db.js';
import * as state from './state.js';
import { startOfWeek } from './stats.js';
import { dateKey, parseDateKey } from './format.js';
import { decode, parseStatement } from './bank/parse.js';
import { findDuplicate, identicalLines } from './bank/match.js';
import { planImport, planFinish, planToggle, planMerchant, suggestion } from './bank/plan.js';

const now = () => new Date().toISOString();
const isPurchase = t => t.isPurchase;
const isNew = t => !t.reviewedAt;
const nameOf = t => state.merchant(t.merchantId)?.name ?? t.rawText;
const collator = new Intl.Collator('nb');
// Fast rekkefølge også innenfor en dag, så en linje aldri flytter seg når den markeres.
const byDay = (a, b) => a.bookedOn.localeCompare(b.bookedOn)
  || collator.compare(nameOf(a), nameOf(b)) || a.amount - b.amount || a.id.localeCompare(b.id);

/** Nøkkelen til uka en banklinje hører til: datoen for mandagen. */
export function weekKey({ bookedOn }) {
  if (!weekOfDay.has(bookedOn)) weekOfDay.set(bookedOn, dateKey(startOfWeek(parseDateKey(bookedOn))));
  return weekOfDay.get(bookedOn);
}
const weekOfDay = new Map(); // dato → uke, så hver dato bare regnes ut én gang

/** Banklinjene per uke. */
const linesByWeek = state.fromTransactions(list => {
  const weeks = new Map();
  for (const t of list) {
    const key = weekKey(t);
    if (!weeks.has(key)) weeks.set(key, []);
    weeks.get(key).push(t);
  }
  return weeks;
});

const purchaseWeeks = state.fromTransactions(() =>
  [...linesByWeek()].filter(([, lines]) => lines.some(isPurchase)).map(([key]) => key).sort());

/** Ukene som har kjøp, eldste først. */
export const weekKeys = () => [...purchaseWeeks()];

/** Uka som åpnes først: den nyeste med nye kjøp, ellers den nyeste. */
export function defaultWeek() {
  const fresh = state.transactions().filter(t => isPurchase(t) && isNew(t)).map(weekKey).sort();
  return fresh.pop() ?? weekKeys().pop() ?? null;
}

/** Den første uka med nye kjøp i et tidsrom, for eksempel en måned. */
export function firstNewWeek(start, end) {
  return linesBetween(start, end).filter(t => isPurchase(t) && isNew(t)).map(weekKey).sort()[0];
}

function linesBetween(start, end) {
  const [from, to] = [dateKey(start), dateKey(end)];
  return state.transactions().filter(t => t.bookedOn >= from && t.bookedOn < to);
}

/** Hva som er hentet fra banken, til compare.js. null når ingenting er importert. */
export function bankCoverage() {
  const days = state.transactions().map(t => t.bookedOn).sort();
  if (!days.length) return null;
  const last = state.lastImport();
  return {
    from: parseDateKey(days[0]),
    importedAt: last ? new Date(last.at) : parseDateKey(days[days.length - 1]),
    lines: linesBetween
  };
}

/** Er forrige uke ikke hentet ennå? Den er komplett først når det importeres etter søndag. */
export function importIsDue(today = new Date()) {
  const last = state.lastImport();
  return !last || new Date(last.at) < startOfWeek(today);
}

/**
 * Det som gjenstår av kvitteringen for ukene som er over, eller null når alt er klassifisert.
 * Kjøp fra uka som pågår, venter til mandag.
 * @returns {{ count: number, key: string|null }|null}  count = 0 når uka må importeres først
 */
export function weekTask(today = new Date()) {
  const monday = dateKey(startOfWeek(today));
  const waiting = state.transactions().filter(t => isPurchase(t) && isNew(t) && t.bookedOn < monday);
  if (waiting.length) return { count: waiting.length, key: waiting.map(weekKey).sort().pop() };
  return importIsDue(today) ? { count: 0, key: null } : null;
}

/** Alt som skal vises på kvitteringen for en uke. */
export function week(key) {
  const all = [...(linesByWeek().get(key) ?? [])].sort(byDay);
  const lines = all.filter(isPurchase);
  const marked = lines.filter(t => t.unnecessary);
  const sum = list => list.reduce((s, t) => s + t.amount, 0);
  return {
    lines,
    others: all.filter(t => !t.isPurchase),
    marked: marked.length,
    markedSum: sum(marked),
    total: sum(lines),
    open: lines.some(isNew),
    started: lines.some(t => t.reviewedAt),
    identical: identicalLines(lines)
  };
}

/**
 * Leser en bankfil og lagrer det som er nytt. Kaster BankFileError hvis filen ikke kan leses.
 * Returnerer antall nye kjøp, antall kjøp som var importert fra før, og en angrefunksjon.
 */
export async function importFile(file) {
  const { rows, reserved, unreadable } = parseStatement(decode(await file.arrayBuffer()));
  const added = planImport({
    rows,
    transactions: state.transactions(),
    merchants: state.merchants(),
    build: db.build,
    importId: db.uuid()
  });
  const undo = await state.commit({ ...added, meta: [{ key: 'lastImport', value: { at: now(), reserved } }] });
  const addedCount = added.transactions.filter(isPurchase).length;
  return { added: addedCount, known: rows.filter(isPurchase).length - addedCount, unreadable, changed: added.transactions.length > 0, undo };
}

const context = () => ({
  purchases: state.purchases(),
  merchantOf: state.merchant,
  linkedEntry: state.linkedEntry,
  build: db.build,
  now: now()
});

const newLines = key => week(key).lines.filter(isNew);

/** Neste kjøp i uka som ligner på noe du har logget selv, og ikke er besvart. */
export function nextDuplicate(key, answers) {
  return findDuplicate(newLines(key), state.purchases(), state.merchant, answers);
}

/** «Ferdig»: teller de markerte kjøpene. Returnerer summen og en angrefunksjon. */
export async function finishWeek(key, answers) {
  const changes = planFinish({ lines: newLines(key), answers, ...context() });
  const sum = changes.transactions.filter(t => t.unnecessary).reduce((s, t) => s + t.amount, 0);
  return { sum, undo: await state.commit(changes) };
}

/** Et likt kjøp for en linje i en ferdig uke som er i ferd med å bli markert. */
export function duplicateOnToggle(line) {
  if (!line.reviewedAt || line.unnecessary || state.linkedEntry(line.id)) return null;
  return findDuplicate([line], state.purchases(), state.merchant);
}

export function toggle(line, answer = null) {
  return state.commit(planToggle({ line, answer, ...context() }));
}

export function updateMerchant(merchant, patch) {
  return state.commit(planMerchant({
    merchant, patch, transactions: state.transactions(), linkedEntry: state.linkedEntry
  }));
}

const rawTextOf = merchant => state.transactions().find(t => t.merchantId === merchant.id)?.rawText ?? merchant.name;

/** Bankens tekster for en butikk, uten gjentakelser. */
export function rawTexts(merchant) {
  const texts = state.transactions().filter(t => t.merchantId === merchant.id).map(t => t.rawText.replace(/\s+/g, ' '));
  return [...new Set(texts)];
}

/** Om nye kjøp i butikken markeres på forhånd slik det står nå. */
export const marksByDefault = merchant => suggestion(merchant, rawTextOf(merchant), state.transactions());

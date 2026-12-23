// Appens tilstand i minnet, lastet fra IndexedDB ved oppstart.
// Visningene leser herfra og kaller handlingene under. Hver handling
// oppdaterer minnet først (så skjermen svarer med en gang) og lagrer
// deretter i databasen. Feiler lagringen, rulles endringen tilbake.

import * as db from './db.js';
import { isSpent } from './stats.js';
import { findSubscriptions } from './subscription-finder.js';
import { priceChanges } from './price-change.js';
import { allSpending } from './spending.js';
import { isAmex } from './bank/amex.js';
import { categoryForIcon, guessCategory } from './categories.js';

const state = {
  habits: [],   // alle vaner som ikke er slettet, også arkiverte
  entries: [],  // alle registreringer som ikke er slettet, både sparing og kjøp
  transactions: [], // banklinjer som ikke er slettet
  merchants: [],    // butikker som ikke er slettet
  profile: [],       // brukerens profil, null eller én post
  subscriptions: [], // faste trekk som ikke er slettet
  unmarked: [],     // slettede registreringer som hører til en banklinje, og kan gjenopprettes
  lastImport: null, // { at, reserved } fra forrige fil fra Nordea
  // Hva skjermene viser: «saved» (Droppet), «spent» (Unødvendig) eller, bare i Analyse, «total» (Totalt). Lagres ikke.
  mode: 'saved'
};

const listeners = new Set();

// Øker for hver endring, så avledede verdier bare regnes ut på nytt når noe er endret.
let version = 0;

/** Husker resultatet av compute til listen, eller noe annet i tilstanden, er endret. */
function derived(store, compute) {
  let key = [];
  let value;
  return () => {
    const list = state[store];
    const next = [version, list, list.length];
    if (next.some((v, i) => v !== key[i])) {
      key = next;
      value = compute(list);
    }
    return value;
  };
}

const byId = store => {
  const index = derived(store, list => new Map(list.map(r => [r.id, r])));
  return id => index().get(id);
};

const alive = r => !r.deletedAt;
const byOrder = (a, b) => a.order - b.order;

// Endringer som pågår, og hvor mange som er startet. Brukes av reload.
let pending = 0;
let started = 0;

/** Holder øye med en endring, så reload ikke leser midt i den. */
async function tracked(change) {
  pending += 1;
  started += 1;
  try {
    return await change();
  } finally {
    pending -= 1;
  }
}

const read = () => Promise.all([...db.STORES.map(db.getAll), db.getMeta('lastImport')]);

/**
 * Forrige import fra Nordea. Tidspunktet lagres bare på enheten som importerte. Andre enheter
 * finner det fra banklinjene de har fått. Amex regnes ikke med, ellers ville påminnelsen om
 * Ukens kvittering forsvunnet uten at kontoen var hentet.
 */
function latestImport(own, transactions) {
  const at = transactions.reduce((max, t) => (!isAmex(t) && t.createdAt > max ? t.createdAt : max), '');
  return at > (own?.at ?? '') ? { at, reserved: 0 } : own ?? null;
}

function fill([habits, entries, , transactions, merchants, subscriptions, profile, lastImport]) {
  state.habits = habits.filter(alive).sort(byOrder);
  state.entries = entries.filter(alive).sort((a, b) => a.at.localeCompare(b.at));
  state.transactions = transactions.filter(alive);
  state.merchants = merchants.filter(alive);
  state.subscriptions = subscriptions.filter(alive);
  state.profile = profile.filter(alive);
  state.unmarked = entries.filter(e => !alive(e) && e.transactionId);
  state.lastImport = latestImport(lastImport, state.transactions);
}

export async function load() {
  fill(await read());
}

/** Leser alt på nytt etter synkronisering. Venter til endringer som pågår, er lagret. */
export async function reload() {
  for (;;) {
    const mark = started;
    const data = await read();
    if (pending === 0 && started === mark) {
      fill(data);
      break;
    }
    await new Promise(resolve => setTimeout(resolve, 50));
  }
  emit();
}

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function emit() {
  version += 1;
  listeners.forEach(fn => fn(state));
}

// Utvalg

export const habits = () => state.habits.filter(h => !h.archived);
export const archivedHabits = () => state.habits.filter(h => h.archived);
export const habit = byId('habits');
export const mode = () => state.mode;
export const transactions = () => state.transactions;
export const transaction = byId('transactions');
/** Avledet verdi av banklinjene, som bare regnes ut på nytt etter en endring. */
export const fromTransactions = compute => derived('transactions', compute);
export const merchants = () => state.merchants;
export const merchant = byId('merchants');
export const subscriptions = () => state.subscriptions;
export const subscription = id => state.subscriptions.find(s => s.id === id);
/** { firstName, lastName, birthDate, avatar } eller null. Visningene bruker sync.account(). */
export const profile = () => state.profile[0] ?? null;
export const lastImport = () => state.lastImport;
/** Registreringen som hører til en banklinje, også når den er slettet. */
export const linkedEntry = id => [...state.entries, ...state.unmarked].find(e => e.transactionId === id);

/** Sparingene. Kjøp er aldri med her, så totalsummen holdes ren. */
export const entries = derived('entries', list => list.filter(e => !isSpent(e)));
/** De unødvendige kjøpene. */
export const purchases = derived('entries', list => list.filter(isSpent));
/** Både sparing og kjøp. */
export const allEntries = () => state.entries;
/** Registreringene som hører til visningen som er valgt. */
export const modeEntries = () => (state.mode === 'spent' ? purchases() : entries());

/** Alt som er brukt, se spending.js. */
export const spending = derived('transactions', list => allSpending(list, purchases(), merchant));

/** Bankens tekst for hver butikk, fra det første kjøpet. */
const rawTextOf = derived('transactions', list => {
  const texts = new Map();
  for (const t of list) if (t.merchantId && !texts.has(t.merchantId)) texts.set(t.merchantId, t.rawText);
  return texts;
});

const merchantCategories = derived('merchants', list => new Map(list.map(m =>
  [m.id, m.category ?? guessCategory(m, rawTextOf().get(m.id) ?? m.name)])));

export const merchantCategory = id => merchantCategories().get(id) ?? 'annet';

function lineCategory(t) {
  return t.isPurchase ? merchantCategory(t.merchantId) : 'regninger';
}

/** Kategorien til en registrering eller en post fra spending(). */
export function categoryOf(item) {
  const entry = item.entry ?? item;
  const line = item.transaction ?? (entry.transactionId && transaction(entry.transactionId));
  return line ? lineCategory(line) : categoryForIcon(habit(entry.habitId)?.icon ?? entry.icon);
}

/** Totalt finnes bare i Analyse. Andre skjermer viser Unødvendig i stedet. */
export function leaveTotal() {
  if (state.mode === 'total') state.mode = 'spent';
}

/** Tilbake til Totalt, når du kommer tilbake til Analyse. */
export function returnToTotal() {
  state.mode = 'total';
}

/** Bytter mellom Droppet, Unødvendig og Totalt. */
export function setMode(mode) {
  if (state.mode === mode) return;
  state.mode = mode;
  emit();
}

/** Kjører en optimistisk endring: oppdater minnet, lagre, rull tilbake ved feil. */
function optimistic(apply, persist, rollback) {
  return tracked(async () => {
    apply();
    emit();
    try {
      return await persist();
    } catch (err) {
      rollback();
      emit();
      throw err;
    }
  });
}

function replaceIn(list, record) {
  const i = list.findIndex(r => r.id === record.id);
  if (i >= 0) list[i] = record;
}

// Registreringer

/** Uten vane er habitId null, og registreringen har sitt eget ikon. */
export function logEntry({ habitId = null, amount, type = 'saved', note = null, icon = null }) {
  const entry = db.build({ habitId, amount, type, at: new Date().toISOString(), note, icon, transactionId: null });
  return optimistic(
    () => { state.entries.push(entry); },
    async () => { await db.insert('entries', entry); return entry; },
    () => { state.entries = state.entries.filter(e => e.id !== entry.id); }
  );
}

export function updateEntry(id, patch) {
  const before = state.entries.find(e => e.id === id);
  if (!before) return Promise.resolve();
  return optimistic(
    () => {
      replaceIn(state.entries, { ...before, ...patch });
      state.entries.sort((a, b) => a.at.localeCompare(b.at));
    },
    async () => { const saved = await db.update('entries', id, patch); replaceIn(state.entries, saved); return saved; },
    () => { replaceIn(state.entries, before); }
  );
}

export function removeEntry(id) {
  const before = state.entries.find(e => e.id === id);
  if (!before) return Promise.resolve();
  return optimistic(
    () => { state.entries = state.entries.filter(e => e.id !== id); },
    async () => { await db.softDelete('entries', id); },
    () => { state.entries.push(before); state.entries.sort((a, b) => a.at.localeCompare(b.at)); }
  );
}

/** Gjenoppretter en slettet registrering (angre sletting). */
export function restoreEntry(id) {
  return tracked(async () => {
    const saved = await db.restore('entries', id);
    state.entries.push(saved);
    state.entries.sort((a, b) => a.at.localeCompare(b.at));
    emit();
  });
}

// Bank

const byTime = (a, b) => a.at.localeCompare(b.at);

/** Legger en post inn i minnet i stedet for den som har samme id. record = null fjerner den. */
function put(store, id, record) {
  const without = list => list.filter(r => r.id !== id);
  if (store === 'meta') {
    state.lastImport = record?.value ?? null;
    return;
  }
  if (store === 'entries') {
    state.unmarked = without(state.unmarked);
    if (record?.deletedAt && record.transactionId) state.unmarked.push(record);
  }
  state[store] = without(state[store]);
  if (record && alive(record)) state[store].push(record);
  if (store === 'entries') state.entries.sort(byTime);
}

function current(store, id) {
  if (store === 'meta') return { key: 'lastImport', value: state.lastImport };
  const list = store === 'entries' ? [...state.entries, ...state.unmarked] : state[store];
  return list.find(r => r.id === id) ?? null;
}

/**
 * Lagrer endringer i flere tabeller samtidig, i én databasetransaksjon.
 * Returnerer en funksjon som angrer: endrede poster får tilbake det de hadde, og nye slettes mykt.
 * @param {Record<string, object[]>} changes  tabell → hele poster
 */
export async function commit(changes) {
  const now = new Date().toISOString();
  const steps = Object.entries(changes).flatMap(([store, records]) => records.map(record => ({
    store,
    id: record.id,
    before: current(store, record.id),
    after: store === 'meta' ? record : { ...record, updatedAt: now }
  })));
  const stamped = Object.fromEntries(Object.keys(changes).map(store =>
    [store, steps.filter(s => s.store === store).map(s => s.after)]));

  await optimistic(
    () => steps.forEach(s => put(s.store, s.id, s.after)),
    () => db.saveAll(stamped),
    () => steps.forEach(s => put(s.store, s.id, s.before))
  );

  return () => {
    const undo = {};
    for (const s of steps) {
      const record = s.before ?? { ...s.after, deletedAt: new Date().toISOString() };
      (undo[s.store] ??= []).push(record);
    }
    return commit(undo);
  };
}

// Abonnementer

/** Abonnementene der banken trekker mer enn det som er lagt inn. */
export const raisedSubscriptions = derived('subscriptions', list => priceChanges(list, state.transactions, merchant));

/** Forslag til abonnementer fra banktransaksjonene. */
export const suggestedSubscriptions = derived('subscriptions', list => findSubscriptions(state.transactions, list, merchant));

/** Forslaget kommer ikke igjen. Returnerer en funksjon som angrer. */
export function rejectSubscription(lineId) {
  return commit({ transactions: [{ ...transaction(lineId), notSubscription: true }] });
}

/** Lagrer et nytt abonnement (id = null) eller endrer et som finnes. */
export function saveSubscription(id, fields) {
  const record = id ? { ...subscription(id), ...fields } : db.build({ merchantId: null, bankText: null, keptAmount: null, ...fields });
  return commit({ subscriptions: [record] });
}

/** Myk sletting. Returnerer en funksjon som angrer. */
export function removeSubscription(id) {
  return commit({ subscriptions: [{ ...subscription(id), deletedAt: new Date().toISOString() }] });
}

// Profil

/** Lagrer hele eller deler av profilen. Alle enheter bruker samme id, så det bare finnes én. */
export function saveProfile(fields) {
  const before = profile() ?? { ...db.build({}), id: db.PROFILE_ID };
  return commit({ profile: [{ ...before, ...fields }] });
}

// Vaner

export function addHabit({ name, icon, amount }) {
  return tracked(async () => {
    const order = state.habits.reduce((max, h) => Math.max(max, h.order), -1) + 1;
    const record = db.build({ name, icon, amount, order, archived: false });
    await db.insert('habits', record);
    state.habits.push(record);
    emit();
    return record;
  });
}

export function updateHabit(id, patch) {
  return tracked(async () => {
    const saved = await db.update('habits', id, patch);
    replaceIn(state.habits, saved);
    state.habits.sort(byOrder);
    emit();
    return saved;
  });
}

/** Flytter en aktiv vane ett hakk opp (-1) eller ned (+1) blant de aktive. */
export function moveHabit(id, direction) {
  return tracked(async () => {
    const list = habits();
    const i = list.findIndex(h => h.id === id);
    const j = i + direction;
    if (i < 0 || j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]];
    // Gi alle vaner (også arkiverte bakerst) en ny, tett rekkefølge.
    const ordered = [...list, ...archivedHabits()];
    const saved = await db.updateMany('habits', ordered.map((h, order) => ({ id: h.id, patch: { order } })));
    saved.forEach(r => replaceIn(state.habits, r));
    state.habits.sort(byOrder);
    emit();
  });
}

export function archiveHabit(id, archived = true) {
  return updateHabit(id, { archived });
}

// Farger

/** Fargen en vane har i grafer, fast etter plassering i vanelista. Det som ikke er en vane, har sin egen. */
export function habitColor(id) {
  if (!id) return 'var(--habit-none)';
  const i = state.habits.findIndex(h => h.id === id);
  return `var(--habit-${(Math.max(0, i) % 6) + 1})`;
}

/** Fargen et abonnement har i lista, etter rekkefølgen de ble lagt inn i. */
export function subscriptionColor(id) {
  const ordered = [...state.subscriptions].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  return `var(--habit-${(Math.max(0, ordered.findIndex(s => s.id === id)) % 6) + 1})`;
}

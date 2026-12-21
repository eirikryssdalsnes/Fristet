// Appens tilstand i minnet, lastet fra IndexedDB ved oppstart.
// Visningene leser herfra og kaller handlingene under. Hver handling
// oppdaterer minnet først (så skjermen svarer med en gang) og lagrer
// deretter i databasen. Feiler lagringen, rulles endringen tilbake.

import * as db from './db.js';
import { isSpent } from './stats.js';

const state = {
  habits: [],   // alle vaner som ikke er slettet, også arkiverte
  entries: [],  // alle registreringer som ikke er slettet, både sparing og kjøp
  goals: [],    // alle mål som ikke er slettet
  mode: 'saved' // hva skjermene viser: «saved» (Spart) eller «spent» (Brukt). Lagres ikke.
};

const listeners = new Set();

const alive = r => !r.deletedAt;
const byOrder = (a, b) => a.order - b.order;

export async function load() {
  const [habits, entries, goals] = await Promise.all([
    db.getAll('habits'), db.getAll('entries'), db.getAll('goals')
  ]);
  state.habits = habits.filter(alive).sort(byOrder);
  state.entries = entries.filter(alive).sort((a, b) => a.at.localeCompare(b.at));
  state.goals = goals.filter(alive).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  await syncGoals();
}

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function emit() {
  listeners.forEach(fn => fn(state));
}

// Utvalg

export const habits = () => state.habits.filter(h => !h.archived);
export const archivedHabits = () => state.habits.filter(h => h.archived);
export const habit = id => state.habits.find(h => h.id === id);
export const goals = () => state.goals;
export const mode = () => state.mode;

/** Sparingene. Kjøp er aldri med her, så totalsum, mål og fun facts holdes rene. */
export const entries = () => state.entries.filter(e => !isSpent(e));
/** De unødvendige kjøpene. */
export const purchases = () => state.entries.filter(isSpent);
/** Både sparing og kjøp. */
export const allEntries = () => state.entries;
/** Registreringene som hører til visningen som er valgt. */
export const modeEntries = () => (state.mode === 'spent' ? purchases() : entries());

/** Bytter mellom Spart og Brukt. */
export function setMode(mode) {
  if (state.mode === mode) return;
  state.mode = mode;
  emit();
}

/** Kjører en optimistisk endring: oppdater minnet, lagre, rull tilbake ved feil. */
async function optimistic(apply, persist, rollback) {
  apply();
  emit();
  try {
    return await persist();
  } catch (err) {
    rollback();
    emit();
    throw err;
  }
}

function replaceIn(list, record) {
  const i = list.findIndex(r => r.id === record.id);
  if (i >= 0) list[i] = record;
}

// Registreringer

/** Uten vane er habitId null, og registreringen har sitt eget ikon. */
export function logEntry({ habitId = null, amount, type = 'saved', note = null, icon = null }) {
  const entry = db.build({ habitId, amount, type, at: new Date().toISOString(), note, icon });
  return optimistic(
    () => { state.entries.push(entry); },
    async () => { await db.insert('entries', entry); await syncGoals(); return entry; },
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
    async () => { const saved = await db.update('entries', id, patch); replaceIn(state.entries, saved); await syncGoals(); return saved; },
    () => { replaceIn(state.entries, before); }
  );
}

export function removeEntry(id) {
  const before = state.entries.find(e => e.id === id);
  if (!before) return Promise.resolve();
  return optimistic(
    () => { state.entries = state.entries.filter(e => e.id !== id); },
    async () => { await db.softDelete('entries', id); await syncGoals(); },
    () => { state.entries.push(before); state.entries.sort((a, b) => a.at.localeCompare(b.at)); }
  );
}

/** Gjenoppretter en slettet registrering (angre sletting). */
export async function restoreEntry(id) {
  const saved = await db.restore('entries', id);
  state.entries.push(saved);
  state.entries.sort((a, b) => a.at.localeCompare(b.at));
  await syncGoals();
  emit();
}

// Vaner

export async function addHabit({ name, icon, amount }) {
  const order = state.habits.reduce((max, h) => Math.max(max, h.order), -1) + 1;
  const record = db.build({ name, icon, amount, order, archived: false });
  await db.insert('habits', record);
  state.habits.push(record);
  emit();
  return record;
}

export async function updateHabit(id, patch) {
  const saved = await db.update('habits', id, patch);
  replaceIn(state.habits, saved);
  state.habits.sort(byOrder);
  emit();
  return saved;
}

/** Flytter en aktiv vane ett hakk opp (-1) eller ned (+1) blant de aktive. */
export async function moveHabit(id, direction) {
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
}

export function archiveHabit(id, archived = true) {
  return updateHabit(id, { archived });
}

// Mål

/** Spart beløp som teller mot et mål: alt som er logget etter at målet ble opprettet. */
export function goalProgress(goal) {
  return entries().reduce((sum, e) => (e.at >= goal.createdAt ? sum + e.amount : sum), 0);
}

export async function addGoal({ name, target, icon = 'flagg' }) {
  const record = db.build({ name, target, icon, completedAt: null });
  await db.insert('goals', record);
  state.goals.push(record);
  await syncGoals();
  emit();
  return record;
}

export async function updateGoal(id, patch) {
  const saved = await db.update('goals', id, patch);
  replaceIn(state.goals, saved);
  await syncGoals();
  emit();
  return saved;
}

export async function removeGoal(id) {
  await db.softDelete('goals', id);
  state.goals = state.goals.filter(g => g.id !== id);
  emit();
}

export async function restoreGoal(id) {
  const saved = await db.restore('goals', id);
  state.goals.push(saved);
  state.goals.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  await syncGoals();
  emit();
}

/** Fargen en vane har i grafer, fast etter plassering i vanelista. Det som ikke er en vane, er grått. */
export function habitColor(id) {
  if (!id) return 'var(--habit-none)';
  const i = state.habits.findIndex(h => h.id === id);
  return `var(--habit-${(Math.max(0, i) % 6) + 1})`;
}

/** Setter eller fjerner completedAt slik at det stemmer med fremdriften. */
async function syncGoals() {
  let changed = false;
  for (const goal of state.goals) {
    const reached = goalProgress(goal) >= goal.target;
    if (reached && !goal.completedAt) {
      replaceIn(state.goals, await db.update('goals', goal.id, { completedAt: new Date().toISOString() }));
      changed = true;
    } else if (!reached && goal.completedAt) {
      replaceIn(state.goals, await db.update('goals', goal.id, { completedAt: null }));
      changed = true;
    }
  }
  if (changed) emit();
}

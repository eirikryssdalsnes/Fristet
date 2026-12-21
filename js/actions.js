// Handlinger som brukes fra flere skjermer.

import * as state from './state.js';
import { kr } from './format.js';
import { showToast } from './components/toast.js';

/** Lagrer en registrering og viser en toast med «Angre» i fem sekunder. */
async function log(fields, text) {
  try {
    const entry = await state.logEntry(fields);
    showToast(text, {
      action: 'Angre',
      onAction: () => state.removeEntry(entry.id).catch(() => showToast('Kunne ikke angre. Prøv igjen.'))
    });
    return entry;
  } catch (err) {
    console.error(err);
    showToast('Registreringen ble ikke lagret. Prøv igjen.');
    return null;
  }
}

/** Logger en sparing: vanen ble droppet. */
export function logHabit(habit, amount = habit.amount) {
  return log({ habitId: habit.id, amount }, `+${kr(amount)} · ${habit.name}`);
}

/** Logger et unødvendig kjøp av noe som er en vane. */
export function logPurchase(habit, amount = habit.amount) {
  return log({ habitId: habit.id, amount, type: 'spent' }, `Kjøp på ${kr(amount)} · ${habit.name}`);
}

/** Logger et unødvendig kjøp som ikke hører til en vane. */
export function logOtherPurchase(amount, note) {
  return log({ amount, note, type: 'spent' }, `Kjøp på ${kr(amount)} · ${note || 'Annet'}`);
}

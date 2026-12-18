// Handlinger som brukes fra flere skjermer.

import * as state from './state.js';
import { kr } from './format.js';
import { showToast } from './components/toast.js';

/** Logger en sparing og viser en toast med «Angre» i fem sekunder. */
export async function logHabit(habit, amount = habit.amount) {
  try {
    const entry = await state.logEntry(habit.id, amount);
    showToast(`+${kr(amount)} · ${habit.name}`, {
      action: 'Angre',
      onAction: () => state.removeEntry(entry.id).catch(() => showToast('Kunne ikke angre. Prøv igjen.'))
    });
    return entry;
  } catch (err) {
    console.error(err);
    showToast('Sparingen ble ikke lagret. Prøv igjen.');
    return null;
  }
}

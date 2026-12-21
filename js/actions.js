// Handlinger som brukes fra flere skjermer.

import * as state from './state.js';
import { kr } from './format.js';
import { sameAsLogged } from './bank/match.js';
import { showToast } from './components/toast.js';

/** Lagrer en registrering og viser en toast med «Angre» i fem sekunder. */
async function log(fields, text) {
  try {
    const entry = await state.logEntry(fields);
    const twice = entry.type === 'spent' && sameAsLogged(entry, state.purchases());
    showToast(twice ? 'Likt et kjøp du har logget før' : text, {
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

const toastText = (type, amount, name) =>
  (type === 'spent' ? `Kjøp på ${kr(amount)} · ${name}` : `+${kr(amount)} · ${name}`);

/** Logger en vane som ble droppet («saved») eller kjøpt likevel («spent»). */
export function logHabit(habit, amount = habit.amount, type = 'saved') {
  return log({ habitId: habit.id, amount, type }, toastText(type, amount, habit.name));
}

/** Logger noe som ikke er en vane, med valgfri tekst og eget ikon. */
export function logOther({ amount, note, icon, type }) {
  return log({ amount, note, icon, type }, toastText(type, amount, note || 'Annet'));
}

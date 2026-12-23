// Arket bak «Annet»: vanene som ikke får plass i Oversikt, og et skjema for noe som ikke er en vane.

import * as state from '../state.js';
import { parseKr } from '../format.js';
import { logOther } from '../actions.js';
import { HABIT_ICONS, habitIcon } from './icons.js';
import { iconPicker } from './icon-picker.js';
import { habitButton, bindHabitButton } from './habit-button.js';
import { openSheet } from './sheet.js';

function habitSection(habits) {
  if (!habits.length) return '';
  return `
    <p class="field-label">Flere vaner</p>
    <div class="actions actions-all">${habits.map(h => habitButton(h)).join('')}</div>
    <hr class="sheet-split">`;
}

/**
 * @param {object[]} habits  vanene som ikke vises i Oversikt
 * @param {(habit: object, amount: number) => void} onLogHabit
 */
export function openOtherSheet(habits, onLogHabit) {
  const type = state.mode();
  const spent = type === 'spent';
  openSheet({
    title: 'Annet',
    body: `
      ${habitSection(habits)}
      <form novalidate>
        <label class="field">
          <span class="field-label">Beløp</span>
          <span class="input-amount">
            <input class="input" name="amount" type="text" inputmode="decimal" autocomplete="off" placeholder="0"
              ${habits.length ? '' : 'autofocus'}>
          </span>
        </label>
        <label class="field">
          <span class="field-label">${spent ? 'Hva kjøpte du?' : 'Hva droppet du?'}</span>
          <input class="input" name="note" type="text" maxlength="80" autocomplete="off" placeholder="Valgfritt">
        </label>
        ${iconPicker(HABIT_ICONS, key => habitIcon(key, 24), 'mynt')}
        <p class="field-error" data-error></p>
        <div class="sheet-actions">
          <button class="btn btn-block" type="submit">${spent ? 'Logg kjøp' : 'Logg sparing'}</button>
        </div>
      </form>`,
    onMount(el, close) {
      el.querySelectorAll('[data-habit]').forEach(button =>
        bindHabitButton(button, state.habit(button.dataset.habit), onLogHabit, close));

      const form = el.querySelector('form');
      const field = name => form.elements.namedItem(name);
      form.addEventListener('submit', e => {
        e.preventDefault();
        const amount = parseKr(field('amount').value);
        if (!amount) {
          el.querySelector('[data-error]').textContent = 'Skriv et beløp, for eksempel 45 eller 45,50.';
          return;
        }
        close();
        logOther({ amount, note: field('note').value.trim() || null, icon: field('icon').value, type });
      });
    }
  });
}

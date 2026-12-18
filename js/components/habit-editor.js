// Ark for å legge til eller endre en vane.

import * as state from '../state.js';
import { esc } from '../dom.js';
import { krInput, parseKr } from '../format.js';
import { HABIT_ICONS, habitIcon, icon } from './icons.js';
import { openSheet } from './sheet.js';
import { showToast } from './toast.js';

const MAX_NAME = 32;

export function shortcutUrl(habit) {
  return `${location.origin}${location.pathname}?logg=${habit.id}`;
}

function iconPicker(selected) {
  return `
    <fieldset class="icon-picker">
      <legend class="field-label">Ikon</legend>
      ${Object.entries(HABIT_ICONS).map(([key, def]) => `
        <label class="icon-option">
          <input type="radio" name="icon" value="${key}" ${key === selected ? 'checked' : ''}>
          <span class="icon-option-face" title="${esc(def.label)}">${habitIcon(key, 24)}</span>
          <span class="visually-hidden">${esc(def.label)}</span>
        </label>`).join('')}
    </fieldset>`;
}

/** Åpner redigering for en vane, eller et tomt skjema når habit mangler. */
export function openHabitEditor(habit = null) {
  const isNew = !habit;
  const body = `
    <form class="form" novalidate>
      <label class="field">
        <span class="field-label">Navn</span>
        <input class="input" name="name" type="text" maxlength="${MAX_NAME}" autocomplete="off"
          value="${esc(habit?.name || '')}" placeholder="For eksempel Kaffe på toget" ${isNew ? 'autofocus' : ''}>
      </label>
      <label class="field">
        <span class="field-label">Beløp hver gang</span>
        <span class="input-amount">
          <input class="input" name="amount" type="text" inputmode="decimal" autocomplete="off"
            value="${habit ? krInput(habit.amount) : ''}" placeholder="0">
        </span>
      </label>
      ${iconPicker(habit?.icon || 'mynt')}
      <p class="field-error" data-error></p>
      <div class="sheet-actions">
        <button class="btn btn-block" type="submit">${isNew ? 'Legg til' : 'Lagre'}</button>
        ${isNew ? '' : `<button class="btn btn-block btn-danger" type="button" data-archive>Arkiver vane</button>`}
      </div>
      ${isNew ? '' : `
        <div class="shortcut">
          <p class="field-label">Snarvei-lenke</p>
          <div class="shortcut-row">
            <code class="shortcut-url">${esc(shortcutUrl(habit))}</code>
            <button class="round-btn round-btn-quiet" type="button" data-copy aria-label="Kopier lenke">${icon('copy', 20)}</button>
          </div>
          <p class="hint">Åpnes lenken, logges vanen med en gang. Kan brukes i en iOS-snarvei.</p>
        </div>`}
    </form>`;

  openSheet({
    title: isNew ? 'Ny vane' : 'Endre vane',
    body,
    onMount(el, close) {
      const form = el.querySelector('form');
      const error = el.querySelector('[data-error]');

      form.addEventListener('submit', async e => {
        e.preventDefault();
        // form.elements brukes fordi form.name er skjemaets eget navn-attributt.
        const fields = form.elements;
        const name = fields.namedItem('name').value.trim();
        const amount = parseKr(fields.namedItem('amount').value);
        const iconKey = fields.namedItem('icon').value;
        if (!name) { error.textContent = 'Gi vanen et navn.'; fields.namedItem('name').focus(); return; }
        if (!amount) { error.textContent = 'Skriv et beløp, for eksempel 45 eller 45,50.'; fields.namedItem('amount').focus(); return; }
        try {
          if (isNew) await state.addHabit({ name, icon: iconKey, amount });
          else await state.updateHabit(habit.id, { name, icon: iconKey, amount });
          close();
        } catch (err) {
          console.error(err);
          error.textContent = 'Kunne ikke lagre. Prøv igjen.';
        }
      });

      el.querySelector('[data-archive]')?.addEventListener('click', async () => {
        await state.archiveHabit(habit.id, true);
        close();
        showToast(`${habit.name} er arkivert`, {
          action: 'Angre',
          onAction: () => state.archiveHabit(habit.id, false)
        });
      });

      el.querySelector('[data-copy]')?.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(shortcutUrl(habit));
          showToast('Lenken er kopiert', { duration: 2000 });
        } catch {
          const range = document.createRange();
          range.selectNodeContents(el.querySelector('.shortcut-url'));
          getSelection().removeAllRanges();
          getSelection().addRange(range);
        }
      });
    }
  });
}

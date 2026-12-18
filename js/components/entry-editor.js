// Ark for å endre eller slette én registrering.

import * as state from '../state.js';
import { esc } from '../dom.js';
import { kr, krInput, parseKr, dayHeading, clock } from '../format.js';
import { habitDot } from './icons.js';
import { openSheet } from './sheet.js';
import { showToast } from './toast.js';

export function openEntryEditor(entry) {
  const habit = state.habit(entry.habitId);
  const name = habit ? habit.name : 'Ukjent vane';
  const at = new Date(entry.at);
  openSheet({
    title: name,
    body: `
      <form novalidate>
        <p class="sheet-meta">${dayHeading(at)} kl. ${clock(at)}</p>
        <label class="field">
          <span class="field-label">Beløp</span>
          <span class="input-amount">
            <input class="input" name="amount" type="text" inputmode="decimal" autocomplete="off" value="${krInput(entry.amount)}">
          </span>
        </label>
        <label class="field">
          <span class="field-label">Notat</span>
          <input class="input" name="note" type="text" maxlength="80" autocomplete="off" value="${esc(entry.note || '')}" placeholder="Valgfritt">
        </label>
        <p class="field-error" data-error></p>
        <div class="sheet-actions">
          <button class="btn btn-block" type="submit">Lagre</button>
          <button class="btn btn-block btn-danger" type="button" data-delete>Slett registrering</button>
        </div>
      </form>`,
    onMount(el, close) {
      const form = el.querySelector('form');
      const error = el.querySelector('[data-error]');
      form.addEventListener('submit', async e => {
        e.preventDefault();
        const amount = parseKr(form.elements.namedItem('amount').value);
        const note = form.elements.namedItem('note').value.trim() || null;
        if (!amount) {
          error.textContent = 'Skriv et beløp, for eksempel 45 eller 45,50.';
          return;
        }
        try {
          await state.updateEntry(entry.id, { amount, note });
          close();
        } catch {
          error.textContent = 'Kunne ikke lagre. Prøv igjen.';
        }
      });
      el.querySelector('[data-delete]').addEventListener('click', async () => {
        close();
        try {
          await state.removeEntry(entry.id);
          showToast(`${name} er slettet`, { action: 'Angre', onAction: () => state.restoreEntry(entry.id) });
        } catch {
          showToast('Kunne ikke slette. Prøv igjen.');
        }
      });
    }
  });
}

/** Rad for en registrering i en liste. data-entry brukes av bindEntryRows. */
export function entryRow(entry, when) {
  const habit = state.habit(entry.habitId);
  const sub = [when, entry.note].filter(Boolean).map(esc).join(' · ');
  return `
    <li>
      <button class="row" type="button" data-entry="${entry.id}">
        ${habitDot(habit?.icon, state.habitColor(entry.habitId))}
        <span class="row-main">
          <span class="row-title">${esc(habit ? habit.name : 'Ukjent vane')}</span>
          <span class="row-sub">${sub}</span>
        </span>
        <span class="row-value">+${kr(entry.amount)}</span>
      </button>
    </li>`;
}

export function bindEntryRows(root) {
  root.querySelectorAll('[data-entry]').forEach(button => {
    button.addEventListener('click', () => {
      const entry = state.entries().find(e => e.id === button.dataset.entry);
      if (entry) openEntryEditor(entry);
    });
  });
}

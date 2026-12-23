// Ark for å endre eller slette én registrering.

import * as state from '../state.js';
import { esc } from '../dom.js';
import { isSpent } from '../stats.js';
import { krSigned, krInput, parseKr, dateKey, parseDateKey } from '../format.js';
import { HABIT_ICONS, habitDot, habitIcon } from './icons.js';
import { iconPicker, revealSelectedIcon } from './icon-picker.js';
import { segmented, bindSegmented } from './segmented.js';
import { openSheet } from './sheet.js';
import { showToast } from './toast.js';
import { swipeBack, bindSwipe } from './swipe.js';
import { weekKey, toggle } from '../receipts.js';

const TYPES = [
  { key: 'saved', label: 'Droppet' },
  { key: 'spent', label: 'Kjøpt' }
];

/** Navnet på en registrering: vanen, eller teksten når den ikke hører til en vane. */
export function entryName(entry) {
  if (!entry.habitId) return entry.note || 'Annet';
  return state.habit(entry.habitId)?.name ?? 'Ukjent vane';
}

/** «08:05» til <input type="time">, i lokal tid. */
function timeKey(date) {
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

/** Leser dato- og tidsfeltet som et lokalt tidspunkt, eller null hvis noe mangler. */
function readWhen(form) {
  const day = parseDateKey(form.elements.namedItem('date').value);
  const m = /^(\d{2}):(\d{2})/.exec(form.elements.namedItem('time').value);
  if (!day || !m) return null;
  day.setHours(Number(m[1]), Number(m[2]), 0, 0);
  return day;
}

/** Sletter en registrering, med «Angre». Et kjøp fra banken blir i stedet umarkert på kvitteringen. */
async function removeWithUndo(entry) {
  const name = entryName(entry);
  const line = entry.transactionId && state.transaction(entry.transactionId);
  try {
    let undo = () => state.restoreEntry(entry.id);
    if (line?.unnecessary) undo = await toggle(line);
    else await state.removeEntry(entry.id);
    showToast(line ? `${name} er fjernet fra Brukt` : `${name} er slettet`, {
      action: 'Angre',
      onAction: () => undo().catch(() => showToast('Kunne ikke angre. Prøv igjen.'))
    });
  } catch {
    showToast('Kunne ikke slette. Prøv igjen.');
  }
}

export function openEntryEditor(entry) {
  const name = entryName(entry);
  let type = isSpent(entry) ? 'spent' : 'saved';
  const at = new Date(entry.at);
  openSheet({
    title: name,
    body: `
      <form novalidate>
        <div class="field">${segmented('type', TYPES, type, 'Type')}</div>
        <div class="field-row">
          <label class="field">
            <span class="field-label">Dato</span>
            <input class="input" name="date" type="date" value="${dateKey(at)}" max="${dateKey(new Date())}" required>
          </label>
          <label class="field">
            <span class="field-label">Tid</span>
            <input class="input" name="time" type="time" value="${timeKey(at)}" required>
          </label>
        </div>
        <label class="field">
          <span class="field-label">Beløp</span>
          <span class="input-amount">
            <input class="input" name="amount" type="text" inputmode="decimal" autocomplete="off" value="${krInput(entry.amount)}">
          </span>
        </label>
        <label class="field">
          <span class="field-label">${entry.habitId ? 'Notat' : 'Hva var det?'}</span>
          <input class="input" name="note" type="text" maxlength="80" autocomplete="off" value="${esc(entry.note || '')}" placeholder="Valgfritt">
        </label>
        ${entry.habitId ? '' : iconPicker(HABIT_ICONS, key => habitIcon(key, 24), entry.icon || 'mynt')}
        <p class="field-error" data-error></p>
        <div class="sheet-actions">
          <button class="btn btn-block" type="submit">Lagre</button>
          <button class="btn btn-block btn-danger" type="button" data-delete>Slett registrering</button>
        </div>
      </form>`,
    onMount(el, close) {
      if (!entry.habitId) revealSelectedIcon(el);
      const form = el.querySelector('form');
      const error = el.querySelector('[data-error]');
      bindSegmented(el, 'type', value => { type = value; });
      form.addEventListener('submit', async e => {
        e.preventDefault();
        const amount = parseKr(form.elements.namedItem('amount').value);
        const note = form.elements.namedItem('note').value.trim() || null;
        const icon = entry.habitId ? null : form.elements.namedItem('icon').value;
        const when = readWhen(form);
        if (!amount) {
          error.textContent = 'Skriv et beløp, for eksempel 45 eller 45,50.';
          return;
        }
        if (!when) {
          error.textContent = 'Velg dato og tid.';
          return;
        }
        if (when > new Date()) {
          error.textContent = 'Tidspunktet kan ikke være frem i tid.';
          return;
        }
        try {
          await state.updateEntry(entry.id, { amount, note, icon, type, at: when.toISOString() });
          close();
        } catch {
          error.textContent = 'Kunne ikke lagre. Prøv igjen.';
        }
      });
      el.querySelector('[data-delete]').addEventListener('click', () => { close(); removeWithUndo(entry); });
    }
  });
}

/**
 * Rad for en registrering i en liste. data-entry brukes av bindEntryRows.
 * Sveip til venstre sletter. Kjøp fra banken åpner kvitteringen for uka i stedet for redigeringsarket.
 */
export function entryRow(entry, when) {
  const habit = state.habit(entry.habitId);
  const transaction = entry.transactionId && state.transaction(entry.transactionId);
  const [open, close] = transaction
    ? [`<a class="row" href="#/kvittering/${weekKey(transaction)}">`, '</a>']
    : [`<button class="row" type="button" data-entry="${entry.id}">`, '</button>'];
  // Uten vane er notatet allerede tittelen.
  const sub = [when, entry.habitId && entry.note].filter(Boolean).map(esc).join(' · ');
  return `
    <li class="swipe" data-swipe-entry="${entry.id}">
      ${swipeBack(transaction ? 'Fjern' : 'Slett')}
      ${open}
        ${habitDot(habit?.icon ?? entry.icon, state.habitColor(entry.habitId))}
        <span class="row-main">
          <span class="row-title">${esc(entryName(entry))}</span>
          <span class="row-sub">${sub}</span>
        </span>
        <span class="row-value">${krSigned(isSpent(entry) ? -entry.amount : entry.amount)}</span>
      ${close}
    </li>`;
}

export function bindEntryRows(root) {
  const find = id => state.allEntries().find(e => e.id === id);
  bindSwipe(root, item => {
    const entry = find(item.dataset.swipeEntry);
    if (entry) removeWithUndo(entry);
  });
  root.querySelectorAll('[data-entry]').forEach(button => {
    button.addEventListener('click', () => {
      const entry = find(button.dataset.entry);
      if (entry) openEntryEditor(entry);
    });
  });
}

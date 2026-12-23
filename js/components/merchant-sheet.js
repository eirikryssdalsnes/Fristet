// Ark for en butikk: navn, om den skal markeres, og hvilken vane den hører til.

import * as state from '../state.js';
import * as receipts from '../receipts.js';
import { esc } from '../dom.js';
import { icon } from './icons.js';
import { segmented, bindSegmented } from './segmented.js';
import { openSheet } from './sheet.js';

export const SUGGESTIONS = [
  { key: 'auto', label: 'Automatisk' },
  { key: 'always', label: 'Alltid' },
  { key: 'never', label: 'Aldri' }
];

function habitOptions(selected) {
  const habits = state.habits();
  const chosen = selected && !habits.some(h => h.id === selected) ? state.habit(selected) : null;
  return [...habits, ...(chosen ? [chosen] : [])].map(h =>
    `<option value="${h.id}" ${h.id === selected ? 'selected' : ''}>${esc(h.name)}</option>`).join('');
}

/** @param {boolean} options.link  vis lenken til butikkens kjøp (ikke når arket åpnes derfra) */
export function openMerchantSheet(merchant, { link = true } = {}) {
  let suggest = merchant.suggest;
  openSheet({
    title: merchant.name,
    body: `
      <p class="sheet-meta">${receipts.rawTexts(merchant).slice(0, 3).map(esc).join('<br>')}</p>
      ${link ? `<a class="row sheet-link" href="#/butikk/${merchant.id}"><span class="row-main row-title">Alle kjøp</span><span class="row-chevron">${icon('chevron', 18)}</span></a>` : ''}
      <form novalidate>
        <label class="field">
          <span class="field-label">Navn</span>
          <input class="input" name="name" type="text" maxlength="40" autocomplete="off" value="${esc(merchant.name)}">
        </label>
        <div class="field">
          <span class="field-label">Marker som unødvendig</span>
          ${segmented('suggest', SUGGESTIONS, suggest, 'Marker som unødvendig')}
        </div>
        <label class="field">
          <span class="field-label">Vane</span>
          <span class="input-select">
            <select class="input" name="habit"><option value="">Ingen</option>${habitOptions(merchant.habitId)}</select>
            ${icon('down', 20)}
          </span>
        </label>
        <p class="field-error" data-error></p>
        <div class="sheet-actions"><button class="btn btn-block" type="submit">Lagre</button></div>
      </form>`,
    onMount(el, close) {
      const form = el.querySelector('form');
      const error = el.querySelector('[data-error]');
      el.querySelector('.sheet-link')?.addEventListener('click', () => close());
      bindSegmented(el, 'suggest', value => { suggest = value; });
      form.addEventListener('submit', async e => {
        e.preventDefault();
        const name = form.elements.namedItem('name').value.trim();
        if (!name) { error.textContent = 'Gi butikken et navn.'; return; }
        try {
          await receipts.updateMerchant(merchant, { name, suggest, habitId: form.elements.namedItem('habit').value || null });
          close();
        } catch {
          error.textContent = 'Kunne ikke lagre. Prøv igjen.';
        }
      });
    }
  });
}

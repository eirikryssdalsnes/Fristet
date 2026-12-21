// Ark for å logge et unødvendig kjøp som ikke hører til en vane.

import { parseKr } from '../format.js';
import { logOtherPurchase } from '../actions.js';
import { openSheet } from './sheet.js';

export function openPurchaseEditor() {
  openSheet({
    title: 'Annet kjøp',
    body: `
      <form novalidate>
        <label class="field">
          <span class="field-label">Beløp</span>
          <span class="input-amount">
            <input class="input" name="amount" type="text" inputmode="decimal" autocomplete="off" placeholder="0" autofocus>
          </span>
        </label>
        <label class="field">
          <span class="field-label">Hva kjøpte du?</span>
          <input class="input" name="note" type="text" maxlength="80" autocomplete="off" placeholder="Valgfritt">
        </label>
        <p class="field-error" data-error></p>
        <div class="sheet-actions">
          <button class="btn btn-block" type="submit">Logg kjøp</button>
        </div>
      </form>`,
    onMount(el, close) {
      const form = el.querySelector('form');
      form.addEventListener('submit', e => {
        e.preventDefault();
        const amount = parseKr(form.elements.namedItem('amount').value);
        if (!amount) {
          el.querySelector('[data-error]').textContent = 'Skriv et beløp, for eksempel 45 eller 45,50.';
          return;
        }
        close();
        logOtherPurchase(amount, form.elements.namedItem('note').value.trim() || null);
      });
    }
  });
}

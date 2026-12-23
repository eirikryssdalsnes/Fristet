// Arket der et abonnement legges inn, endres eller slettes.

import * as state from '../state.js';
import { esc } from '../dom.js';
import { krInput, parseKr, dateKey, parseDateKey } from '../format.js';
import { INTERVALS, nextDraw } from '../subscriptions.js';
import { picker, bindPickers } from './picker.js';
import { openSheet } from './sheet.js';
import { showToast } from './toast.js';

function intervalChoice(selected) {
  return `
    <fieldset class="choice">
      <legend class="field-label">Hvor ofte</legend>
      <div class="choice-grid">
        ${INTERVALS.map(({ months, label }) => `
          <label class="choice-option">
            <input type="radio" name="interval" value="${months}" ${months === selected ? 'checked' : ''}>
            <span>${label}</span>
          </label>`).join('')}
      </div>
    </fieldset>`;
}

/** Datoene man kan velge: fra året før til to år frem. */
function dateRange(date) {
  const year = Number(date.slice(0, 4));
  return { min: `${year - 1}-01-01`, max: `${year + 2}-12-31` };
}

function form(values, date, isNew) {
  return `
    <form novalidate>
      <label class="field">
        <span class="field-label">Navn</span>
        <input class="input" name="name" type="text" maxlength="40" autocomplete="off" value="${esc(values?.name || '')}">
      </label>
      <div class="field-row">
        <label class="field">
          <span class="field-label">Beløp</span>
          <input class="input" name="amount" type="text" inputmode="decimal" autocomplete="off" value="${values ? krInput(values.amount) : ''}">
        </label>
        ${picker({ kind: 'date', name: 'date', label: 'Dato for trekk', value: date, ...dateRange(date) })}
      </div>
      ${intervalChoice(values?.interval ?? 1)}
      <p class="field-error" data-error role="alert"></p>
      <div class="sheet-actions">
        <button class="btn btn-block" type="submit">Lagre</button>
        ${isNew ? '' : '<button class="btn btn-block btn-danger" type="button" data-delete>Slett</button>'}
      </div>
    </form>`;
}

/** Sletter et abonnement, med «Angre». */
export async function removeSubscription(subscription) {
  try {
    const undo = await state.removeSubscription(subscription.id);
    showToast(`${subscription.name} er slettet`, {
      action: 'Angre',
      onAction: () => undo().catch(() => showToast('Kunne ikke angre. Prøv igjen.'))
    });
  } catch {
    showToast('Kunne ikke slette. Prøv igjen.');
  }
}

/**
 * @param {object | null} subscription  null for et nytt
 * @param {object | null} suggestion    fra subscription-finder.js, fyller ut et nytt på forhånd
 */
export function openSubscriptionEditor(subscription = null, suggestion = null) {
  const shownDate = subscription ? nextDraw(subscription)
    : suggestion ? nextDraw({ firstOn: suggestion.lastOn, interval: 1 }) : dateKey(new Date());

  openSheet({
    title: subscription ? 'Endre abonnement' : 'Nytt abonnement',
    body: form(subscription ?? suggestion, shownDate, !subscription),
    onMount(el, close) {
      const formEl = el.querySelector('form');
      const field = name => formEl.elements.namedItem(name);
      const error = el.querySelector('[data-error]');
      bindPickers(el);

      formEl.addEventListener('submit', async e => {
        e.preventDefault();
        const name = field('name').value.trim();
        const amount = parseKr(field('amount').value);
        const date = field('date').value;
        if (!name) { error.textContent = 'Skriv et navn.'; return; }
        if (!amount) { error.textContent = 'Skriv et beløp, for eksempel 149.'; return; }
        if (!parseDateKey(date)) { error.textContent = 'Velg en dato.'; return; }
        const fields = { name, amount, interval: Number(field('interval').value) };
        // Er datoen urørt, beholdes den første. Ellers ville et trekk den 31. blitt den 28. for godt.
        if (!subscription || date !== shownDate) fields.firstOn = date;
        if (suggestion) Object.assign(fields, { merchantId: suggestion.merchantId, bankText: suggestion.bankText });
        try {
          await state.saveSubscription(subscription?.id ?? null, fields);
          close();
        } catch {
          error.textContent = 'Kunne ikke lagre. Prøv igjen.';
        }
      });

      el.querySelector('[data-delete]')?.addEventListener('click', () => { close(); removeSubscription(subscription); });
    }
  });
}

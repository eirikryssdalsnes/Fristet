// Arket der et abonnement legges inn, endres eller slettes.

import * as state from '../state.js';
import { esc } from '../dom.js';
import { kr, krInput, parseKr, dateKey, parseDateKey } from '../format.js';
import { INTERVALS, findMonthly, nextDraw } from '../subscriptions.js';
import { openSheet } from './sheet.js';
import { showToast } from './toast.js';

const COUNT_WORDS = ['', '', 'to', 'tre', 'fire', 'fem', 'seks'];
const MAX_SUGGESTIONS = 3;

function suggestionRows(found) {
  if (!found.length) return '';
  return `
    <p class="field-label">Funnet i kjøpene dine</p>
    <ul class="suggestions">
      ${found.map((f, i) => `
        <li>
          <span class="row-main"><span class="row-title">${esc(f.name)}</span>
            <span class="row-sub">${kr(f.amount)}, ${COUNT_WORDS[f.months] ?? f.months} måneder på rad</span></span>
          <button class="suggestion-pick" type="button" data-pick="${i}" aria-label="Velg ${esc(f.name)}">Velg</button>
        </li>`).join('')}
    </ul>`;
}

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

function form(subscription, date, found) {
  return `
    <form novalidate>
      ${suggestionRows(found)}
      <label class="field">
        <span class="field-label">Navn</span>
        <input class="input" name="name" type="text" maxlength="40" autocomplete="off" value="${esc(subscription?.name || '')}">
      </label>
      <div class="field-row">
        <label class="field">
          <span class="field-label">Beløp</span>
          <input class="input" name="amount" type="text" inputmode="decimal" autocomplete="off" value="${subscription ? krInput(subscription.amount) : ''}">
        </label>
        <label class="field">
          <span class="field-label">Dato for trekk</span>
          <input class="input" name="date" type="date" value="${date}">
        </label>
      </div>
      ${intervalChoice(subscription?.interval ?? 1)}
      <p class="field-error" data-error role="alert"></p>
      <div class="sheet-actions">
        <button class="btn btn-block" type="submit">Lagre</button>
        ${subscription ? '<button class="btn btn-block btn-danger" type="button" data-delete>Slett</button>' : ''}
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

export function openSubscriptionEditor(subscription = null) {
  const shownDate = subscription ? nextDraw(subscription) : dateKey(new Date());
  const found = subscription ? []
    : findMonthly(state.transactions(), state.subscriptions(), state.merchant).slice(0, MAX_SUGGESTIONS);

  openSheet({
    title: subscription ? 'Endre abonnement' : 'Nytt abonnement',
    body: form(subscription, shownDate, found),
    onMount(el, close) {
      const formEl = el.querySelector('form');
      const field = name => formEl.elements.namedItem(name);
      const error = el.querySelector('[data-error]');
      let picked = null;

      el.querySelectorAll('[data-pick]').forEach(b => b.addEventListener('click', () => {
        picked = found[Number(b.dataset.pick)];
        field('name').value = picked.name;
        field('amount').value = krInput(picked.amount);
        field('date').value = nextDraw({ firstOn: picked.lastOn, interval: 1 });
        field('interval').value = '1';
        error.textContent = '';
      }));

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
        if (picked) fields.merchantId = picked.merchantId;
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

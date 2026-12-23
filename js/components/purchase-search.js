// Søk i kjøpene fra banken, på butikk eller beløp. Ligger i Historikk.

import * as state from '../state.js';
import * as receipts from '../receipts.js';
import { purchasesAt, searchPurchases } from '../purchases.js';
import { titleCase } from '../bank/recognize.js';
import { esc } from '../dom.js';
import { kr, longDate, parseDateKey } from '../format.js';
import { habitIcon, icon } from './icons.js';

const MAX_HITS = 50;
const MAX_STORES = 3;

export const searchField = query => `
  <label class="search">
    ${icon('search', 20)}
    <input class="input" type="search" data-search value="${esc(query)}" placeholder="Butikk eller beløp" aria-label="Søk etter butikk eller beløp"
      autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="search">
  </label>`;

export function bindSearchField(el, onQuery) {
  const input = el.querySelector('[data-search]');
  input.addEventListener('input', () => onQuery(input.value));
  input.addEventListener('keydown', e => { if (e.key === 'Enter') input.blur(); }); // lukk tastaturet
}

function merchantRow(merchant, purchases) {
  return `
    <li>
      <a class="row" href="#/butikk/${merchant.id}">
        <span class="icon-dot">${habitIcon(merchant.icon, 22, 2)}</span>
        <span class="row-main"><span class="row-title">${esc(merchant.name)}</span><span class="row-sub">${purchases.length} kjøp</span></span>
        <span class="row-chevron">${icon('chevron', 18)}</span>
      </a>
    </li>`;
}

function purchaseRow(t) {
  const merchant = state.merchant(t.merchantId);
  const date = parseDateKey(t.bookedOn);
  const year = date.getFullYear() === new Date().getFullYear() ? '' : ` ${date.getFullYear()}`;
  return `
    <li>
      <a class="row" href="#/kvittering/${receipts.weekKey(t)}">
        <span class="icon-dot">${habitIcon(merchant?.icon, 22, 2)}</span>
        <span class="row-main"><span class="row-title">${esc(merchant?.name ?? titleCase(t.rawText))}</span><span class="row-sub">${longDate(date)}${year}</span></span>
        <span class="row-value">${kr(t.amount)}</span>
      </a>
    </li>`;
}

/** Treffene: butikkene som passer med navnet, og kjøpene under. */
export function searchHits(query) {
  const found = searchPurchases(query, state.transactions(), state.merchant);
  if (!found.length) return `<p class="empty">Ingen kjøp passer med «${esc(query.trim())}».</p>`;
  const merchants = state.merchants()
    .filter(m => m.name.toLowerCase().includes(query.trim().toLowerCase()))
    .map(m => [m, purchasesAt(m.id, state.transactions())])
    .filter(([, purchases]) => purchases.length)
    .sort((a, b) => b[1].length - a[1].length)
    .slice(0, MAX_STORES);
  return `
    ${merchants.length ? `<ul class="list search-stores">${merchants.map(m => merchantRow(...m)).join('')}</ul>` : ''}
    <ul class="list">${found.slice(0, MAX_HITS).map(purchaseRow).join('')}</ul>
    ${found.length > MAX_HITS ? `<p class="hint list-hint">De ${MAX_HITS} nyeste av ${found.length} kjøp</p>` : ''}`;
}

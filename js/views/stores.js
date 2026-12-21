// Butikker: alle butikker appen har sett i bankfilene, og om de markeres på forhånd.

import * as state from '../state.js';
import * as receipts from '../receipts.js';
import { esc } from '../dom.js';
import { habitIcon, icon } from '../components/icons.js';
import { openMerchantSheet } from '../components/merchant-sheet.js';

function statusText(merchant) {
  if (merchant.suggest === 'always') return 'Markeres alltid';
  if (merchant.suggest === 'never') return 'Markeres aldri';
  return receipts.marksByDefault(merchant) ? 'Markeres automatisk' : 'Markeres ikke';
}

function row(merchant) {
  const habit = state.habit(merchant.habitId);
  return `
    <li>
      <button class="row" type="button" data-merchant="${merchant.id}">
        <span class="icon-dot">${habitIcon(merchant.icon, 22, 2)}</span>
        <span class="row-main">
          <span class="row-title">${esc(merchant.name)}</span>
          <span class="row-sub">${statusText(merchant)}${habit ? ` · ${esc(habit.name)}` : ''}</span>
        </span>
        <span class="row-chevron">${icon('chevron', 18)}</span>
      </button>
    </li>`;
}

export function render(el) {
  const merchants = [...state.merchants()].sort((a, b) => a.name.localeCompare(b.name, 'nb'));
  el.innerHTML = `
    <div class="topbar">
      <a class="round-btn" href="#/innstillinger" aria-label="Tilbake til innstillinger">${icon('back', 22)}</a>
    </div>
    <div class="page-head" style="margin-top: var(--s-3)"><h1 class="page-title">Butikker</h1></div>
    <ul class="list">
      ${merchants.map(row).join('') || '<li class="empty">Butikkene kommer hit når du importerer fra Nordea.</li>'}
    </ul>`;
  el.querySelectorAll('[data-merchant]').forEach(b =>
    b.addEventListener('click', () => openMerchantSheet(state.merchant(b.dataset.merchant))));
}

// Butikker: alle butikker appen har sett i bankfilene, med kategori og om de markeres på forhånd.
// Butikkene uten kategori står først.

import * as state from '../state.js';
import * as receipts from '../receipts.js';
import { CATEGORIES } from '../categories.js';
import { esc } from '../dom.js';
import { habitIcon, icon } from '../components/icons.js';

function statusText(merchant) {
  if (merchant.suggest === 'always') return 'Markeres alltid';
  if (merchant.suggest === 'never') return 'Markeres aldri';
  return receipts.marksByDefault(merchant) ? 'Markeres automatisk' : 'Markeres ikke';
}

function row(merchant) {
  return `
    <li>
      <a class="row" href="#/butikk/${merchant.id}">
        <span class="icon-dot">${habitIcon(merchant.icon, 22, 2)}</span>
        <span class="row-main">
          <span class="row-title">${esc(merchant.name)}</span>
          <span class="row-sub">${CATEGORIES[state.merchantCategory(merchant.id)].label} · ${statusText(merchant).toLowerCase()}</span>
        </span>
        <span class="row-chevron">${icon('chevron', 18)}</span>
      </a>
    </li>`;
}

const isUnsorted = m => state.merchantCategory(m.id) === 'annet';

export function render(el) {
  const merchants = [...state.merchants()].sort((a, b) => isUnsorted(b) - isUnsorted(a) || a.name.localeCompare(b.name, 'nb'));
  el.innerHTML = `
    <div class="topbar">
      <a class="round-btn" href="#/innstillinger" aria-label="Tilbake til innstillinger">${icon('back', 22)}</a>
    </div>
    <div class="page-head" style="margin-top: var(--s-3)"><h1 class="page-title">Butikker</h1></div>
    <ul class="list">
      ${merchants.map(row).join('') || '<li class="empty">Butikkene kommer hit når du importerer fra Nordea.</li>'}
    </ul>`;
}

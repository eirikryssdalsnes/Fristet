// Siste kjøp: de nyeste unødvendige kjøpene. Åpnes fra Oversikt i Unødvendig.

import * as state from '../state.js';
import { backButton } from '../components/back-button.js';
import { bindEntryRows } from '../components/entry-editor.js';
import { entryDays } from '../components/entry-days.js';

const COUNT = 30;

export function render(el) {
  const latest = state.purchases().slice(-COUNT).reverse();
  el.innerHTML = `
    <div class="topbar">
      ${backButton('#/', { spent: true })}
      ${latest.length ? '<a class="link" href="#/historikk">Se alle</a>' : ''}
    </div>
    <div class="page-head" style="margin: var(--s-3) 0 0"><h1 class="page-title">Siste kjøp</h1></div>
    ${entryDays(latest) || '<p class="empty">Ingen unødvendige kjøp ennå.</p>'}`;
  bindEntryRows(el);
  // Lenken hører til Unødvendig, også når appen har gått tilbake til Droppet i bakgrunnen.
  el.querySelector('.topbar .link')?.addEventListener('click', () => state.setMode('spent'));
}

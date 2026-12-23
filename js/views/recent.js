// Siste kjøp: de nyeste unødvendige kjøpene. Åpnes fra Oversikt i Brukt.

import * as state from '../state.js';
import { icon } from '../components/icons.js';
import { bindEntryRows } from '../components/entry-editor.js';
import { entryDays } from '../components/entry-days.js';

const COUNT = 30;

export function render(el) {
  const latest = state.purchases().slice(-COUNT).reverse();
  el.innerHTML = `
    <div class="topbar">
      <a class="round-btn" href="#/" aria-label="Tilbake til Oversikt">${icon('back', 22)}</a>
      ${latest.length ? '<a class="link" href="#/historikk">Se alle</a>' : ''}
    </div>
    <div class="page-head" style="margin: var(--s-3) 0 0"><h1 class="page-title">Siste kjøp</h1></div>
    ${entryDays(latest) || '<p class="empty">Ingen unødvendige kjøp ennå.</p>'}`;
  bindEntryRows(el);
  // Lenkene hører til Brukt, også når appen har gått tilbake til Spart i bakgrunnen.
  el.querySelectorAll('.topbar a').forEach(a => a.addEventListener('click', () => state.setMode('spent')));
}

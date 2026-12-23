// Forslag til abonnementer fra banktransaksjonene. Ligger nederst på siden Abonnement.

import * as state from '../state.js';
import { esc } from '../dom.js';
import { kr } from '../format.js';
import { icon } from './icons.js';
import { openSubscriptionEditor } from './subscription-editor.js';
import { showToast } from './toast.js';

const COUNT_WORDS = ['', '', 'to', 'tre', 'fire', 'fem', 'seks'];

function whyText({ reason, months }) {
  if (months > 1) return `${COUNT_WORDS[months] ?? months} måneder på rad`;
  return reason === 'giro' ? 'AvtaleGiro' : 'trukket én gang';
}

export function suggestionList(found) {
  if (!found.length) return '';
  return `
    <section class="section" aria-labelledby="suggestions-title">
      <div class="section-head"><h2 class="section-title" id="suggestions-title">Er dette abonnementer?</h2></div>
      <ul class="list">
        ${found.map((f, i) => `
          <li class="row suggestion">
            <span class="row-main"><span class="row-title">${esc(f.name)}</span><span class="row-sub">${kr(f.amount)} · ${whyText(f)}</span></span>
            <button class="link" type="button" data-add="${i}" aria-label="Legg til ${esc(f.name)}">Legg til</button>
            <button class="round-btn round-btn-quiet" type="button" data-reject="${i}" aria-label="${esc(f.name)} er ikke et abonnement">${icon('close', 18)}</button>
          </li>`).join('')}
      </ul>
    </section>`;
}

async function reject(suggestion) {
  try {
    const undo = await state.rejectSubscription(suggestion.lineId);
    showToast(`${suggestion.name} foreslås ikke igjen`, {
      action: 'Angre',
      onAction: () => undo().catch(() => showToast('Kunne ikke angre. Prøv igjen.'))
    });
  } catch {
    showToast('Kunne ikke lagre. Prøv igjen.');
  }
}

export function bindSuggestions(el, found) {
  el.querySelectorAll('[data-add]').forEach(b =>
    b.addEventListener('click', () => openSubscriptionEditor(null, found[Number(b.dataset.add)])));
  el.querySelectorAll('[data-reject]').forEach(b =>
    b.addEventListener('click', () => reject(found[Number(b.dataset.reject)])));
}

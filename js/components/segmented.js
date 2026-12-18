// Segmentvelger (for eksempel Uke · Måned · År · Totalt).

import { esc } from '../dom.js';

export function segmented(name, options, value, label) {
  return `
    <div class="segmented" role="group" aria-label="${esc(label)}" data-segmented="${name}">
      ${options.map(o => `
        <button type="button" data-value="${o.key}" aria-pressed="${o.key === value}">${esc(o.label)}</button>`).join('')}
    </div>`;
}

export function bindSegmented(root, name, onChange) {
  const group = root.querySelector(`[data-segmented="${name}"]`);
  group?.addEventListener('click', e => {
    const button = e.target.closest('button[data-value]');
    if (!button || button.getAttribute('aria-pressed') === 'true') return;
    group.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === button)));
    onChange(button.dataset.value);
  });
}

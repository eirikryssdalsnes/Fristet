// Segmentvelger (for eksempel Uke · Måned · År · Totalt). Markeringen glir over til det nye valget.

import { esc, reducedMotion } from '../dom.js';

const SLIDE = { duration: 200, easing: 'cubic-bezier(0.2, 0, 0, 1)' };

// Valget markeringen glir fra. Noen velgere tegner hele skjermen på nytt når de brukes,
// og da må den nye velgeren vite hvor markeringen sto.
let moving = null; // { name, from }

const position = i => `translateX(${i * 100}%)`;

export function segmented(name, options, value, label) {
  const at = Math.max(0, options.findIndex(o => o.key === value));
  return `
    <div class="segmented" role="group" aria-label="${esc(label)}" data-segmented="${name}">
      <span class="segmented-thumb" style="width: calc((100% - 6px) / ${options.length}); transform: ${position(at)}" aria-hidden="true"></span>
      ${options.map(o => `
        <button type="button" data-value="${o.key}" aria-pressed="${o.key === value}">${esc(o.label)}${o.notice ? `<span class="segment-notice"><span class="visually-hidden">${esc(o.notice)}</span></span>` : ''}</button>`).join('')}
    </div>`;
}

function slide(group, from) {
  const thumb = group.querySelector('.segmented-thumb');
  if (!reducedMotion()) thumb.animate([{ transform: position(from) }, { transform: thumb.style.transform }], SLIDE);
}

export function bindSegmented(root, name, onChange) {
  const group = root.querySelector(`[data-segmented="${name}"]`);
  if (!group) return;
  if (moving?.name === name) slide(group, moving.from);
  const buttons = [...group.querySelectorAll('button')];
  group.addEventListener('click', e => {
    const button = e.target.closest('button[data-value]');
    if (!button || button.getAttribute('aria-pressed') === 'true') return;
    const from = buttons.findIndex(b => b.getAttribute('aria-pressed') === 'true');
    buttons.forEach(b => b.setAttribute('aria-pressed', String(b === button)));
    group.querySelector('.segmented-thumb').style.transform = position(buttons.indexOf(button));
    slide(group, from);
    moving = { name, from };
    onChange(button.dataset.value);
    moving = null;
  });
}

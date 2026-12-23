// Sveip en rad til venstre for å slette den.

import { bindDrag } from './drag.js';
import { reducedMotion } from '../dom.js';

const DELETE_AT = 0.35;      // andel av bredden raden må dras
const FLICK = 0.6;           // eller fart i piksler per millisekund
const MIN_FLICK_PX = 48;
const EASING = 'cubic-bezier(0.2, 0, 0, 1)';

/** Feltet som kommer til syne bak raden. Må ligge rett før .row i en <li class="swipe">. */
export const swipeBack = label => `<span class="swipe-back" aria-hidden="true">${label}</span>`;

async function leave(item, row) {
  if (reducedMotion()) return;
  await row.animate([{ transform: 'translateX(-100%)' }], { duration: 150, easing: EASING, fill: 'forwards' }).finished;
  await item.animate([{ height: `${item.offsetHeight}px` }, { height: '0px' }], { duration: 150, easing: EASING, fill: 'forwards' }).finished;
}

/** @param {(item: HTMLElement) => void} onDelete  får <li>-elementet når raden har glidd ut */
export function bindSwipe(root, onDelete) {
  root.querySelectorAll('.swipe').forEach(item => {
    const row = item.querySelector('.row');
    let deleting = false;
    const place = x => {
      row.style.transform = x ? `translateX(${x}px)` : '';
      item.classList.toggle('is-armed', -x > item.offsetWidth * DELETE_AT);
    };
    bindDrag(row, {
      axis: 'x',
      onStart: () => item.classList.add('is-swiping'),
      onMove: distance => { if (!deleting) place(Math.min(0, distance)); },
      onEnd: async (distance, velocity) => {
        if (deleting) return;
        const far = -distance > item.offsetWidth * DELETE_AT;
        const flicked = velocity < -FLICK && -distance > MIN_FLICK_PX;
        item.classList.remove('is-swiping');
        if (!far && !flicked) { place(0); return; }
        deleting = true;
        item.classList.add('is-armed');
        await leave(item, row);
        onDelete(item);
      }
    });
  });
}

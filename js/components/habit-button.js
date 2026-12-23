// Rund knapp for en vane. Brukes i Oversikt og i arket bak «Annet».

import * as state from '../state.js';
import { esc } from '../dom.js';
import { kr } from '../format.js';
import { habitIcon } from './icons.js';
import { openAmountPad } from './amount-pad.js';

const LONG_PRESS_MS = 450;
const isSpentMode = () => state.mode() === 'spent';

/** logged: gi knappen en kort bekreftelse (rett etter logging). */
export function habitButton(h, { logged = false } = {}) {
  return `
    <button class="action ${logged ? 'is-logged' : ''}" type="button" data-habit="${h.id}"
      aria-label="${isSpentMode() ? 'Logg kjøp' : 'Logg'}: ${esc(h.name)}, ${kr(h.amount)}. Hold inne for å velge beløp.">
      <span class="action-circle">${habitIcon(h.icon, 26)}</span>
      <span class="action-label">${esc(h.name)}</span>
    </button>`;
}

/**
 * Kort trykk logger standardbeløpet. Langt trykk åpner beløpsskjermen
 * når fingeren slippes. `onLog(vane, beløp)` lagrer, og `onUse` kalles
 * før loggingen (brukes til å lukke arket).
 */
export function bindHabitButton(button, habit, onLog, onUse = () => {}) {
  let timer = 0;
  let held = false;
  let tracking = false;
  let x = 0;
  let y = 0;

  const reset = () => {
    clearTimeout(timer);
    tracking = false;
    button.classList.remove('is-pressed', 'is-held');
  };

  button.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    tracking = true;
    held = false;
    x = e.clientX;
    y = e.clientY;
    button.classList.add('is-pressed');
    timer = setTimeout(() => {
      held = true;
      button.classList.add('is-held');
    }, LONG_PRESS_MS);
  });

  // Sveiping i raden avbryter trykket.
  button.addEventListener('pointermove', e => {
    if (tracking && Math.hypot(e.clientX - x, e.clientY - y) > 10) reset();
  });
  button.addEventListener('pointercancel', reset);

  button.addEventListener('pointerup', () => {
    if (!tracking) return;
    const wasHeld = held;
    reset();
    onUse();
    if (wasHeld) openAmountPad(habit, amount => onLog(habit, amount), { verb: isSpentMode() ? 'Logg kjøp på' : 'Logg' });
    else onLog(habit, habit.amount);
  });

  // Tastatur og VoiceOver: Enter eller mellomrom logger standardbeløpet.
  button.addEventListener('keydown', e => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    onUse();
    onLog(habit, habit.amount);
  });

  button.addEventListener('contextmenu', e => e.preventDefault());
}

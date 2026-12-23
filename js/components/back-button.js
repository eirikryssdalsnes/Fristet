// Tilbakeknappen øverst til venstre. Trykket håndteres samlet i app.js.

import { icon } from './icons.js';

/**
 * @param {string} fallback  siden som åpnes når det ikke er noe å gå tilbake til
 * @param {{ spent?: boolean }} [options]  spent: siden åpnes fra Unødvendig, og du skal tilbake dit
 */
export const backButton = (fallback, { spent = false } = {}) => `
  <button class="round-btn" type="button" data-back="${fallback}" ${spent ? 'data-spent' : ''} aria-label="Tilbake">${icon('back', 22)}</button>`;

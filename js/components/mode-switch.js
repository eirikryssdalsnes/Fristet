// Bytter mellom Spart og Unødvendig, og i Analyse også Totalt.

import * as state from '../state.js';
import { segmented, bindSegmented } from './segmented.js';

const MODES = [
  { key: 'saved', label: 'Spart' },
  { key: 'spent', label: 'Unødvendig' }
];
const TOTAL = { key: 'total', label: 'Totalt' };

export function modeSwitch({ total = false } = {}) {
  return `
    <div class="mode-switch ${total ? 'has-total' : ''}">${segmented('mode', total ? [...MODES, TOTAL] : MODES, state.mode(), 'Vis')}</div>`;
}

export function bindModeSwitch(root) {
  bindSegmented(root, 'mode', state.setMode);
}

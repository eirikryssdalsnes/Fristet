// Bytter mellom Droppet og Unødvendig, og i Analyse også Totalt.

import * as state from '../state.js';
import { segmented, bindSegmented } from './segmented.js';

const MODES = [
  { key: 'saved', label: 'Droppet' },
  { key: 'spent', label: 'Unødvendig' }
];
const TOTAL = { key: 'total', label: 'Totalt' };

/** @param {{ total?: boolean, notice?: string }} options  notice: gir Unødvendig en prikk, med teksten til skjermleser */
export function modeSwitch({ total = false, notice = '' } = {}) {
  const modes = MODES.map(m => (m.key === 'spent' ? { ...m, notice } : m));
  return `
    <div class="mode-switch ${total ? 'has-total' : ''}">${segmented('mode', total ? [...modes, TOTAL] : modes, state.mode(), 'Vis')}</div>`;
}

export function bindModeSwitch(root) {
  bindSegmented(root, 'mode', state.setMode);
}

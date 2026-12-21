// Bytter mellom Spart og Brukt. Valget gjelder Hjem, Oversikt og Historikk.

import * as state from '../state.js';
import { segmented, bindSegmented } from './segmented.js';

const MODES = [
  { key: 'saved', label: 'Spart' },
  { key: 'spent', label: 'Brukt' }
];

export function modeSwitch() {
  return `<div class="mode-switch">${segmented('mode', MODES, state.mode(), 'Vis')}</div>`;
}

export function bindModeSwitch(root) {
  bindSegmented(root, 'mode', state.setMode);
}

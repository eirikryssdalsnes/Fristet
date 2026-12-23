// Det store beløpet øverst på en skjerm. Øre er mindre, og skjules når beløpet er hele kroner.

import { krParts } from '../format.js';

export function heroAmount(ore) {
  const { kroner, ore: rest } = krParts(ore);
  return `<span class="hero-kr">${kroner}</span><span class="hero-ore">${rest === ',00' ? '' : rest}&nbsp;kr</span>`;
}

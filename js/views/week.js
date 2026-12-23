// Én uke: søylegraf per dag, kvitteringen fra banken, og alle registreringer, som kan endres eller slettes.

import * as state from '../state.js';
import * as stats from '../stats.js';
import * as receipts from '../receipts.js';
import { backButton } from '../components/back-button.js';
import { kr, weekLabel, weekRange, dateKey, parseDateKey } from '../format.js';
import { weekBars } from '../components/bars.js';
import { icon } from '../components/icons.js';
import { modeSwitch, bindModeSwitch } from '../components/mode-switch.js';
import { bindEntryRows } from '../components/entry-editor.js';
import { entryDays } from '../components/entry-days.js';

/** Kvitteringen for uka, når det er hentet kjøp fra banken. */
function receiptRow(monday) {
  const key = dateKey(monday);
  if (state.mode() !== 'spent' || !receipts.weekKeys().includes(key)) return '';
  const { lines, marked, open } = receipts.week(key);
  return `
    <a class="row receipt-card" href="#/kvittering/${key}">
      <span class="icon-dot icon-dot-accent">${icon('receipt', 22)}</span>
      <span class="row-main"><span class="row-title">Kvittering</span>
        <span class="row-sub ${open ? 'is-open' : ''}">${open ? 'Ikke gått gjennom' : `${marked} av ${lines.length} kjøp var unødvendige`}</span></span>
      <span class="row-chevron">${icon('chevron', 18)}</span>
    </a>`;
}

export function render(el, [key]) {
  const monday = stats.startOfWeek(parseDateKey(key) || new Date());
  const end = stats.addDays(monday, 7);
  const entries = stats.between(state.modeEntries(), monday, end).reverse(); // nyeste først
  const [week] = stats.weeks(entries, monday);
  const max = Math.max(0, ...week.days);
  const today = new Date();
  const todayIndex = today >= monday && today < end ? (today.getDay() + 6) % 7 : -1;

  el.innerHTML = `
    <div class="topbar">
      ${backButton('#/historikk')}
      ${modeSwitch()}
      <span class="topbar-space" aria-hidden="true"></span>
    </div>
    <header class="week-head" style="margin-top: var(--s-3)">
      <h1 class="page-title">${weekLabel(monday)}</h1>
      <p class="week-meta">${weekRange(monday)}</p>
      <p class="week-total">${kr(week.total)}</p>
    </header>
    <div class="development">
      ${weekBars(week.days, max, { width: 318, height: 140, labels: true, highlight: todayIndex })}
    </div>
    ${receiptRow(monday)}
    ${entries.length ? entryDays(entries) : `<p class="empty">${state.mode() === 'spent' ? 'Ingen unødvendige kjøp' : 'Ingen sparing'} denne uka.</p>`}`;

  bindModeSwitch(el);
  bindEntryRows(el);
}

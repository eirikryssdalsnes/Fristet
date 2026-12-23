// Én uke: søylegraf per dag og alle registreringer, som kan endres eller slettes.

import * as state from '../state.js';
import * as stats from '../stats.js';
import { kr, weekLabel, weekRange, parseDateKey } from '../format.js';
import { weekBars } from '../components/bars.js';
import { icon } from '../components/icons.js';
import { modeSwitch, bindModeSwitch } from '../components/mode-switch.js';
import { bindEntryRows } from '../components/entry-editor.js';
import { entryDays } from '../components/entry-days.js';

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
      <a class="round-btn" href="#/historikk" aria-label="Tilbake til historikk">${icon('back', 22)}</a>
      ${modeSwitch()}
      <span class="topbar-space" aria-hidden="true"></span>
    </div>
    <header class="week-head" style="margin-top: var(--s-3)">
      <h1 class="page-title">${weekLabel(monday)}</h1>
      <p class="week-meta">${weekRange(monday)}</p>
      <p class="week-total">${kr(week.total)}</p>
    </header>
    <div class="chart-card">
      ${weekBars(week.days, max, { width: 318, height: 140, labels: true, highlight: todayIndex })}
    </div>
    ${entries.length ? entryDays(entries) : `<p class="empty">${state.mode() === 'spent' ? 'Ingen unødvendige kjøp' : 'Ingen sparing'} denne uka.</p>`}`;

  bindModeSwitch(el);
  bindEntryRows(el);
}

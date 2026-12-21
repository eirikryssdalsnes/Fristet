// Én uke: søylegraf per dag og alle registreringer, som kan endres eller slettes.

import * as state from '../state.js';
import * as stats from '../stats.js';
import { kr, weekLabel, weekRange, dayHeading, clock, parseDateKey } from '../format.js';
import { weekBars } from '../components/bars.js';
import { icon } from '../components/icons.js';
import { modeSwitch, bindModeSwitch } from '../components/mode-switch.js';
import { entryRow, bindEntryRows } from '../components/entry-editor.js';

export function render(el, [key]) {
  const monday = stats.startOfWeek(parseDateKey(key) || new Date());
  const end = stats.addDays(monday, 7);
  const entries = stats.between(state.modeEntries(), monday, end).reverse(); // nyeste først
  const [week] = stats.weeks(entries, monday);
  const max = Math.max(0, ...week.days);
  const today = new Date();
  const todayIndex = today >= monday && today < end ? (today.getDay() + 6) % 7 : -1;

  // Grupper registreringene per dag, nyeste dag først.
  const days = [];
  for (const entry of entries) {
    const d = new Date(entry.at);
    let day = days[days.length - 1];
    if (!day || day.key !== d.toDateString()) {
      day = { key: d.toDateString(), date: d, total: 0, entries: [] };
      days.push(day);
    }
    day.total += entry.amount;
    day.entries.push(entry);
  }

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
    ${days.length ? days.map(day => `
      <section class="section">
        <div class="section-head">
          <h2 class="section-title" style="font-size: var(--fs-row)">${dayHeading(day.date)}</h2>
          <span class="day-total">${kr(day.total)}</span>
        </div>
        <ul class="list">${day.entries.map(e => entryRow(e, e.transactionId ? 'Fra Nordea' : clock(new Date(e.at)))).join('')}</ul>
      </section>`).join('') : `<p class="empty">${state.mode() === 'spent' ? 'Ingen unødvendige kjøp' : 'Ingen sparing'} denne uka.</p>`}`;

  bindModeSwitch(el);
  bindEntryRows(el);
}

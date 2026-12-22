// Historikk: alle uker, én rad per uke med sum og en liten søylegraf.

import * as state from '../state.js';
import * as stats from '../stats.js';
import { bankRow } from './transactions.js';
import { kr, weekLabel, weekRange, dateKey } from '../format.js';
import { weekBars } from '../components/bars.js';
import { icon } from '../components/icons.js';
import { modeSwitch, bindModeSwitch } from '../components/mode-switch.js';

function weekRow(week, max) {
  return `
    <li>
      <a class="row" href="#/uke/${dateKey(week.start)}">
        <span class="row-main">
          <span class="row-title">${weekLabel(week.start)}</span>
          <span class="row-sub">${weekRange(week.start)}</span>
        </span>
        ${weekBars(week.days, max)}
        <span class="row-value week-sum">${kr(week.total)}</span>
        <span class="row-chevron">${icon('chevron', 18)}</span>
      </a>
    </li>`;
}

export function render(el) {
  const entries = state.modeEntries();
  const weeks = stats.weeks(entries);
  const max = Math.max(0, ...weeks.flatMap(w => w.days));
  const thisYear = new Date().getFullYear();

  // Grupper per år (etter året uka starter i), med år som overskrift når det ikke er i år.
  const groups = [];
  for (const week of weeks) {
    const year = week.start.getFullYear();
    let group = groups[groups.length - 1];
    if (!group || group.year !== year) {
      group = { year, weeks: [] };
      groups.push(group);
    }
    group.weeks.push(week);
  }

  el.innerHTML = `
    <div class="topbar">
      <a class="round-btn" href="#/oversikt" aria-label="Tilbake til oversikt">${icon('back', 22)}</a>
      ${modeSwitch()}
      <span class="topbar-space" aria-hidden="true"></span>
    </div>
    <div class="page-head" style="margin-top: var(--s-3)"><h1 class="page-title">Historikk</h1></div>
    ${state.mode() === 'spent' ? bankRow() : ''}
    ${groups.map((g, i) => `
      <section class="${i ? 'section' : ''}">
        ${g.year !== thisYear ? `<div class="section-head"><h2 class="section-title">${g.year}</h2></div>` : ''}
        <ul class="list">${g.weeks.map(w => weekRow(w, max)).join('')}</ul>
      </section>`).join('')}
    ${entries.length ? '' : `<p class="hint list-hint">${state.mode() === 'spent' ? 'Kjøpene' : 'Sparingene'} du logger, havner her uke for uke.</p>`}`;

  bindModeSwitch(el);
}

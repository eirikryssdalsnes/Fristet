// Historikk: én rad per uke med sum og en liten søylegraf.

import * as state from '../state.js';
import * as stats from '../stats.js';
import { kr, weekLabel, weekRange, dateKey } from '../format.js';
import { weekBars } from '../components/bars.js';
import { icon } from '../components/icons.js';

function weekRow(week, max) {
  return `
    <li>
      <a class="row week-row" href="#/uke/${dateKey(week.start)}">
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
  const weeks = stats.weeks(state.entries());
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

  const hasEntries = state.entries().length > 0;

  el.innerHTML = `
    <div class="page-head"><h1 class="page-title">Historikk</h1></div>
    ${groups.map(g => `
      <section class="section">
        ${g.year !== thisYear ? `<h2 class="section-title">${g.year}</h2>` : ''}
        <ul class="list">${g.weeks.map(w => weekRow(w, max)).join('')}</ul>
      </section>`).join('')}
    ${hasEntries ? '' : '<p class="hint list-hint">Sparingene du logger, havner her uke for uke.</p>'}`;
}

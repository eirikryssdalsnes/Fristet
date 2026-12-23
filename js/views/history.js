// Historikk: alle uker, én rad per uke. I Unødvendig hører også bankimporten og søket i kjøpene
// fra banken til her, og uker som ikke er gått gjennom, sier fra om det.

import * as state from '../state.js';
import * as stats from '../stats.js';
import * as receipts from '../receipts.js';
import { remember, recall } from '../nav.js';
import { kr, weekLabel, weekRange, dateKey, parseDateKey } from '../format.js';
import { backButton } from '../components/back-button.js';
import { pickBankFile } from '../components/bank-import.js';
import { weekBars } from '../components/bars.js';
import { icon } from '../components/icons.js';
import { modeSwitch, bindModeSwitch } from '../components/mode-switch.js';
import { searchField, bindSearchField, searchHits } from '../components/purchase-search.js';

/** Ukene med registreringer, og i Unødvendig også ukene som bare har kjøp fra banken. Nyeste først. */
function allWeeks() {
  const weeks = stats.weeks(state.modeEntries());
  if (state.mode() !== 'spent') return weeks;
  const known = new Set(weeks.map(w => dateKey(w.start)));
  const bankOnly = receipts.weekKeys().filter(key => !known.has(key))
    .map(key => ({ start: parseDateKey(key), total: 0, count: 0, days: [0, 0, 0, 0, 0, 0, 0] }));
  return [...weeks, ...bankOnly].sort((a, b) => b.start - a.start);
}

function weekRow(week, max, open) {
  return `
    <li>
      <a class="row" href="#/uke/${dateKey(week.start)}">
        <span class="row-main">
          <span class="row-title">${weekLabel(week.start)}</span>
          <span class="row-sub ${open ? 'is-open' : ''}">${open ? 'Ikke gått gjennom' : weekRange(week.start)}</span>
        </span>
        ${weekBars(week.days, max)}
        <span class="row-value week-sum">${kr(week.total)}</span>
        <span class="row-chevron">${icon('chevron', 18)}</span>
      </a>
    </li>`;
}

/** Ukene, gruppert etter året uka starter i. Året er overskrift når det ikke er i år. */
function weekList() {
  const weeks = allWeeks();
  const max = Math.max(0, ...weeks.flatMap(w => w.days));
  const openKeys = new Set(state.mode() === 'spent' ? receipts.openWeekKeys() : []);
  const years = [...new Set(weeks.map(w => w.start.getFullYear()))];
  return years.map((year, i) => `
    <section class="${i ? 'section' : ''}">
      ${year !== new Date().getFullYear() ? `<div class="section-head"><h2 class="section-title">${year}</h2></div>` : ''}
      <ul class="list">
        ${weeks.filter(w => w.start.getFullYear() === year).map(w => weekRow(w, max, openKeys.has(dateKey(w.start)))).join('')}
      </ul>
    </section>`).join('');
}

const importCard = `
  <div class="card-pad empty import-card">
    <p>Last ned transaksjonene som CSV fra Nordea eller Amex, og velg filen her.</p>
    <button class="btn" type="button" data-import>Velg fil</button>
  </div>`;

function drawResults(el, query) {
  el.querySelector('[data-results]').innerHTML = query.trim() ? searchHits(query) : weekList();
}

export function render(el, params, { changed } = {}) {
  const spent = state.mode() === 'spent';
  const canSearch = spent && receipts.weekKeys().length > 0;
  const input = el.querySelector('[data-search]');
  if (!changed && input && canSearch) { // behold feltet, ellers lukkes tastaturet
    drawResults(el, input.value);
    return;
  }
  const query = canSearch ? recall('query') ?? '' : '';
  el.innerHTML = `
    <div class="topbar">
      ${backButton('#/analyse')}
      ${modeSwitch()}
      ${canSearch
        ? `<button class="round-btn" type="button" data-import aria-label="Importer fra Nordea eller Amex">${icon('import', 20)}</button>`
        : '<span class="topbar-space" aria-hidden="true"></span>'}
    </div>
    <div class="page-head" style="margin-top: var(--s-3)"><h1 class="page-title">Historikk</h1></div>
    ${canSearch ? searchField(query) : spent ? importCard : ''}
    <div data-results></div>
    ${spent || state.entries().length ? '' : '<p class="hint list-hint">Sparingene du logger, havner her uke for uke.</p>'}`;

  bindModeSwitch(el);
  drawResults(el, query);
  el.querySelector('[data-import]')?.addEventListener('click', pickBankFile);
  if (canSearch) {
    bindSearchField(el, value => {
      remember({ query: value }); // står der når du kommer tilbake fra et treff
      drawResults(el, value);
    });
  }
}

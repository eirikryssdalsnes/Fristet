// Banktransaksjoner: søk i kjøpene, og alle uker som er hentet fra banken.
// Trykk åpner kvitteringen for uka.

import * as state from '../state.js';
import * as receipts from '../receipts.js';
import { purchasesAt, searchPurchases } from '../purchases.js';
import { titleCase } from '../bank/recognize.js';
import { esc } from '../dom.js';
import { kr, plural, weekLabel, weekRange, longDate, parseDateKey } from '../format.js';
import { habitIcon, icon } from '../components/icons.js';
import { pickBankFile } from '../components/bank-import.js';

/** Raden i Historikk som fører hit. */
export function bankRow() {
  const count = receipts.weekKeys().length;
  return `
    <a class="row bank-row" href="#/transaksjoner">
      <span class="icon-dot icon-dot-accent">${icon('receipt', 22)}</span>
      <span class="row-main"><span class="row-title">Banktransaksjoner</span>
        <span class="row-sub">${count ? `${count} ${plural(count, 'uke', 'uker')} fra Nordea` : 'Importer fra Nordea'}</span></span>
      <span class="row-chevron">${icon('chevron', 18)}</span>
    </a>`;
}

function weekRow(key) {
  const { lines, marked, markedSum, open } = receipts.week(key);
  const monday = parseDateKey(key);
  const status = open ? 'Ikke gått gjennom' : `${marked} av ${lines.length} unødvendige`;
  return `
    <li>
      <a class="row" href="#/kvittering/${key}">
        <span class="row-main">
          <span class="row-title">${weekLabel(monday)}</span>
          <span class="row-sub">${weekRange(monday)} · ${status}</span>
        </span>
        <span class="row-value">${kr(markedSum)}</span>
        <span class="row-chevron">${icon('chevron', 18)}</span>
      </a>
    </li>`;
}

/** Alle ukene, gruppert per år. */
function weekList(keys) {
  const years = [...new Set(keys.map(k => k.slice(0, 4)))];
  const thisYear = String(new Date().getFullYear());
  return years.map((year, i) => `
    <section class="${i ? 'section' : ''}">
      ${year !== thisYear ? `<div class="section-head"><h2 class="section-title">${year}</h2></div>` : ''}
      <ul class="list">${keys.filter(k => k.startsWith(year)).map(weekRow).join('')}</ul>
    </section>`).join('');
}

// Søk

const MAX_HITS = 50;

function merchantRow(merchant, purchases) {
  return `
    <li>
      <a class="row" href="#/butikk/${merchant.id}">
        <span class="icon-dot">${habitIcon(merchant.icon, 22, 2)}</span>
        <span class="row-main"><span class="row-title">${esc(merchant.name)}</span><span class="row-sub">${purchases.length} kjøp</span></span>
        <span class="row-chevron">${icon('chevron', 18)}</span>
      </a>
    </li>`;
}

function purchaseRow(t) {
  const merchant = state.merchant(t.merchantId);
  const date = parseDateKey(t.bookedOn);
  const year = date.getFullYear() === new Date().getFullYear() ? '' : ` ${date.getFullYear()}`;
  return `
    <li>
      <a class="row" href="#/kvittering/${receipts.weekKey(t)}">
        <span class="icon-dot">${habitIcon(merchant?.icon, 22, 2)}</span>
        <span class="row-main"><span class="row-title">${esc(merchant?.name ?? titleCase(t.rawText))}</span><span class="row-sub">${longDate(date)}${year}</span></span>
        <span class="row-value">${kr(t.amount)}</span>
      </a>
    </li>`;
}

/** Butikkene som passer med navnet, og kjøpene under. */
function hits(query) {
  const found = searchPurchases(query, state.transactions(), state.merchant);
  if (!found.length) return `<p class="empty">Ingen kjøp passer med «${esc(query.trim())}».</p>`;
  const merchants = state.merchants()
    .filter(m => m.name.toLowerCase().includes(query.trim().toLowerCase()))
    .map(m => [m, purchasesAt(m.id, state.transactions())])
    .filter(([, purchases]) => purchases.length)
    .sort((a, b) => b[1].length - a[1].length)
    .slice(0, 3);
  return `
    ${merchants.length ? `<ul class="list search-stores">${merchants.map(m => merchantRow(...m)).join('')}</ul>` : ''}
    <ul class="list">${found.slice(0, MAX_HITS).map(purchaseRow).join('')}</ul>
    ${found.length > MAX_HITS ? `<p class="hint list-hint">De ${MAX_HITS} nyeste av ${found.length} kjøp</p>` : ''}`;
}

function drawResults(el, query) {
  el.querySelector('[data-results]').innerHTML = query.trim() ? hits(query) : weekList(receipts.weekKeys().reverse());
}

function bindSearch(el) {
  const input = el.querySelector('[data-search]');
  input.addEventListener('input', () => {
    // Søket huskes på siden i historikken, så det står der når du kommer tilbake fra et treff.
    history.replaceState({ query: input.value }, '');
    drawResults(el, input.value);
  });
  input.addEventListener('keydown', e => { if (e.key === 'Enter') input.blur(); }); // lukk tastaturet
}

export function render(el, params, { changed } = {}) {
  const hasWeeks = receipts.weekKeys().length > 0;
  const input = el.querySelector('[data-search]');
  if (!changed && input && hasWeeks) { // behold feltet, ellers lukkes tastaturet
    drawResults(el, input.value);
    return;
  }
  const query = history.state?.query ?? '';
  el.innerHTML = `
    <div class="topbar">
      <button class="round-btn" type="button" data-back aria-label="Tilbake">${icon('back', 22)}</button>
      ${hasWeeks ? `<button class="round-btn" type="button" data-import aria-label="Importer fra Nordea">${icon('import', 20)}</button>` : ''}
    </div>
    <div class="page-head" style="margin-top: var(--s-3)"><h1 class="page-title">Banktransaksjoner</h1></div>
    ${hasWeeks ? `
      <label class="search">
        ${icon('search', 20)}
        <input class="input" type="search" data-search value="${esc(query)}" placeholder="Butikk eller beløp" aria-label="Søk etter butikk eller beløp"
          autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="search">
      </label>
      <div data-results></div>` : `
      <div class="card-pad empty">
        <p>Last ned transaksjonene som CSV i nettbanken og velg filen her.</p>
        <button class="btn" type="button" data-import>Importer fra Nordea</button>
      </div>`}`;
  el.querySelector('[data-back]').addEventListener('click', () => {
    if (history.length > 1) history.back();
    else location.hash = '#/historikk';
  });
  el.querySelector('[data-import]').addEventListener('click', pickBankFile);
  if (!hasWeeks) return;
  drawResults(el, query);
  bindSearch(el);
}

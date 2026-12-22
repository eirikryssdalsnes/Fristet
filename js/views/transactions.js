// Banktransaksjoner: alle uker som er hentet fra banken. Trykk åpner kvitteringen for uka.

import * as receipts from '../receipts.js';
import { kr, plural, weekLabel, weekRange, parseDateKey } from '../format.js';
import { icon } from '../components/icons.js';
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

export function render(el) {
  const keys = receipts.weekKeys().reverse();
  const years = [...new Set(keys.map(k => k.slice(0, 4)))];
  const thisYear = String(new Date().getFullYear());
  el.innerHTML = `
    <div class="topbar">
      <a class="round-btn" href="#/historikk" aria-label="Tilbake til historikk">${icon('back', 22)}</a>
      ${keys.length ? `<button class="round-btn" type="button" data-import aria-label="Importer fra Nordea">${icon('import', 20)}</button>` : ''}
    </div>
    <div class="page-head" style="margin-top: var(--s-3)"><h1 class="page-title">Banktransaksjoner</h1></div>
    ${years.map((year, i) => `
      <section class="${i ? 'section' : ''}">
        ${year !== thisYear ? `<div class="section-head"><h2 class="section-title">${year}</h2></div>` : ''}
        <ul class="list">${keys.filter(k => k.startsWith(year)).map(weekRow).join('')}</ul>
      </section>`).join('')}
    ${keys.length ? '' : `
      <div class="card-pad empty">
        <p>Last ned transaksjonene som CSV i nettbanken og velg filen her.</p>
        <button class="btn" type="button" data-import>Importer fra Nordea</button>
      </div>`}`;
  el.querySelector('[data-import]').addEventListener('click', pickBankFile);
}

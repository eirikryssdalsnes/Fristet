// En butikk: hva som er brukt der i året, per måned, og alle kjøpene.

import * as state from '../state.js';
import * as receipts from '../receipts.js';
import { purchasesAt, yearsOf, yearSummary } from '../purchases.js';
import { esc } from '../dom.js';
import { kr, krParts, dayHeading, monthName, parseDateKey } from '../format.js';
import { habitIcon, icon } from '../components/icons.js';
import { periodBars } from '../components/period-bars.js';
import { openMerchantSheet } from '../components/merchant-sheet.js';

let month = null; // måneden som er valgt i grafen (0–11), null er den siste med kjøp

function yearSwitch(id, years, year) {
  const at = years.indexOf(year);
  const arrow = (target, label, name) =>
    `<button class="week-arrow" type="button" ${target ? `data-year="${id}/${target}"` : 'disabled'} aria-label="${label}">${icon(name, 18, 2.2)}</button>`;
  if (years.length < 2) return '';
  return `
    <div class="week-switch">
      ${arrow(years[at - 1], 'Forrige år', 'back')}
      <span class="week-switch-title">${year}</span>
      ${arrow(years[at + 1], 'Neste år', 'chevron')}
    </div>`;
}

function hero(merchant, year, { sum, count, average }) {
  const { kroner, ore } = krParts(sum);
  return `
    <div class="hero">
      <span class="icon-dot icon-dot-accent">${habitIcon(merchant.icon, 22, 2)}</span>
      <h1 class="store-name">${esc(merchant.name)}</h1>
      <p class="hero-amount"><span class="hero-kr">${kroner}</span><span class="hero-ore">${ore} kr</span></p>
      <p class="hero-delta">Brukt i ${year}</p>
    </div>
    <dl class="figures">
      <div><dt>Kjøp</dt><dd>${count}</dd></div>
      <div><dt>I snitt</dt><dd>${kr(average)}</dd></div>
    </dl>`;
}

function buckets(year, months) {
  const last = months.findLastIndex(sum => sum > 0);
  return months.map((sum, m) => ({ start: new Date(year, m, 1), sum, current: m === (month ?? last) }));
}

function row(t) {
  return `
    <li>
      <a class="row" href="#/kvittering/${receipts.weekKey(t)}">
        <span class="row-main">
          <span class="row-title">${dayHeading(parseDateKey(t.bookedOn))}</span>
          ${t.unnecessary ? '<span class="row-sub">Unødvendig</span>' : ''}
        </span>
        <span class="row-value">${kr(t.amount)}</span>
        <span class="row-chevron">${icon('chevron', 18)}</span>
      </a>
    </li>`;
}

export function render(el, [id, yearParam], { changed } = {}) {
  if (changed) month = null;
  const merchant = state.merchant(id);
  const purchases = purchasesAt(id, state.transactions());
  const years = yearsOf(purchases);
  const thisYear = new Date().getFullYear();
  const year = Number(yearParam) || (years.includes(thisYear) ? thisYear : years.at(-1) ?? thisYear);
  const summary = yearSummary(purchases, year);

  el.innerHTML = `
    <div class="glow" aria-hidden="true"></div>
    <div class="topbar">
      <button class="round-btn" type="button" data-back aria-label="Tilbake">${icon('back', 22)}</button>
      ${yearSwitch(id, years, year)}
      ${merchant ? `<button class="round-btn" type="button" data-settings aria-label="Innstillinger for butikken">${icon('settings', 20)}</button>` : ''}
    </div>
    ${merchant && summary.count ? `
      ${hero(merchant, year, summary)}
      <section class="chart-card" aria-label="Per måned">
        ${periodBars(buckets(year, summary.months), 'ar', { nameOf: b => monthName(b.start) })}
      </section>
      <section class="section" aria-labelledby="purchases-title">
        <div class="section-head"><h2 class="section-title" id="purchases-title">Kjøp</h2></div>
        <ul class="list">${purchases.filter(t => t.bookedOn.startsWith(String(year))).map(row).join('')}</ul>
      </section>` : `<p class="empty">${merchant ? `Ingen kjøp hos ${esc(merchant.name)}.` : 'Fant ikke butikken.'}</p>`}`;

  el.querySelector('[data-back]').addEventListener('click', () => {
    if (history.length > 1) history.back();
    else location.hash = '#/butikker';
  });
  el.querySelector('[data-settings]')?.addEventListener('click', () => openMerchantSheet(merchant, { link: false }));
  // Bytte av år erstatter siden i historikken, så «Tilbake» går dit du kom fra.
  el.querySelectorAll('[data-year]').forEach(b =>
    b.addEventListener('click', () => location.replace(`#/butikk/${b.dataset.year}`)));
  el.querySelectorAll('[data-bar]').forEach(b => b.addEventListener('click', () => {
    month = Number(b.dataset.bar);
    render(el, [id, yearParam]);
    el.querySelector(`[data-bar="${month}"]`)?.focus({ preventScroll: true });
  }));
}

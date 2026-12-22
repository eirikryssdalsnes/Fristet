// Abonnement: det som trekkes fast, hva det koster i måneden og året, og når det trekkes.

import * as state from '../state.js';
import { esc } from '../dom.js';
import { kr, krParts, dateKey, parseDateKey, shortDate, monthName } from '../format.js';
import { icon, subscriptionDot } from '../components/icons.js';
import { openSubscriptionEditor } from '../components/subscription-editor.js';
import { INTERVALS, byNextDraw, iconFor, monthDraws, monthTotal, yearTotal } from '../subscriptions.js';

const MIN_LABEL_GAP = 2.5; // dager mellom to datoer under linjen før tallene kolliderer

function hero(subscriptions) {
  const { kroner, ore } = krParts(monthTotal(subscriptions));
  return `
    <div class="hero">
      <span class="pill-label">Per måned</span>
      <p class="hero-amount"><span class="hero-kr">${kroner}</span><span class="hero-ore">${ore === ',00' ? '' : ore}&nbsp;kr</span></p>
      <p class="hero-delta">${kr(yearTotal(subscriptions))} i året</p>
    </div>`;
}

/** Dagene som får tall under prikken. Går bakfra, så det som gjenstår i måneden, vinner plassen. */
function labelledDays(days) {
  const shown = [];
  for (const { day } of [...days].reverse()) {
    if (!shown.length || shown[shown.length - 1] - day >= MIN_LABEL_GAP) shown.push(day);
  }
  return shown;
}

/** Måneden som en linje: en prikk per trekkdag, og en strek for i dag. */
function monthCard(subscriptions, now) {
  const { days, left } = monthDraws(subscriptions, dateKey(now));
  const length = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const at = day => `left:${(((day - 1) / (length - 1)) * 100).toFixed(2)}%`;
  const labels = labelledDays(days);
  const status = left ? `${kr(left)} igjen` : days.length ? 'Alt er trukket' : 'Ingen trekk';
  return `
    <section class="month-card" aria-labelledby="month-title">
      <div class="month-head"><h2 id="month-title">${monthName(now)}</h2><span class="month-left">${status}</span></div>
      <div class="month-line" aria-hidden="true">
        <span class="month-today" style="${at(now.getDate())}"></span>
        ${days.map(d => `<span class="month-day${d.passed ? ' is-passed' : ''}" style="${at(d.day)}">${labels.includes(d.day) ? `<span>${d.day}.</span>` : ''}</span>`).join('')}
      </div>
    </section>`;
}

function row({ subscription, next }) {
  const { id, name, amount, interval } = subscription;
  const often = interval === 1 ? '' : ` · ${INTERVALS.find(i => i.months === interval).label.toLowerCase()}`;
  return `
    <li>
      <button class="row" type="button" data-subscription="${id}">
        ${subscriptionDot(iconFor(name), state.subscriptionColor(id))}
        <span class="row-main"><span class="row-title">${esc(name)}</span><span class="row-sub">${shortDate(parseDateKey(next))}${often}</span></span>
        <span class="row-value">${kr(amount)}</span>
      </button>
    </li>`;
}

export function render(el) {
  const subscriptions = state.subscriptions();
  const now = new Date();
  const add = `<button class="round-btn" type="button" data-new aria-label="Nytt abonnement">${icon('plus', 22)}</button>`;

  el.innerHTML = `
    <div class="glow" aria-hidden="true"></div>
    <div class="page-head"><h1 class="page-title">Abonnement</h1>${subscriptions.length ? add : ''}</div>
    ${subscriptions.length ? `
      ${hero(subscriptions)}
      ${monthCard(subscriptions, now)}
      <ul class="list">${byNextDraw(subscriptions, dateKey(now)).map(row).join('')}</ul>` : `
      <div class="card-pad empty">
        <p>Legg inn alt du betaler fast, som leie, strøm og Spotify.</p>
        <button class="btn" type="button" data-new>Nytt abonnement</button>
      </div>`}`;

  el.querySelector('[data-new]').addEventListener('click', () => openSubscriptionEditor());
  el.querySelectorAll('[data-subscription]').forEach(b =>
    b.addEventListener('click', () => openSubscriptionEditor(state.subscription(b.dataset.subscription))));
}

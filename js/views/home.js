// Hjem: totalsum med linjegraf, vaneknapper, nøkkeltallkort, nærmeste mål og siste registreringer.

import * as state from '../state.js';
import * as stats from '../stats.js';
import { esc, reducedMotion } from '../dom.js';
import { kr, krNumber, krParts, clock, dayHeading } from '../format.js';
import { logHabit } from '../actions.js';
import { buildInsights, DISCLAIMER } from '../funfacts.js';
import { habitIcon, icon } from '../components/icons.js';
import { sparkline } from '../components/sparkline.js';
import { openAmountPad } from '../components/amount-pad.js';
import { entryRow, bindEntryRows } from '../components/entry-editor.js';

const LONG_PRESS_MS = 450;
const RECENT_COUNT = 5;

let shownTotal = null;    // totalsummen som sist ble tegnet, for opptelling
let justLogged = null;    // vane-id som får en kort bekreftelse ved neste tegning
let countFrame = 0;
let insightScroll = 0;    // beholder plassen i kortraden mellom tegninger

function heroAmount(ore) {
  const { kroner, ore: rest } = krParts(ore);
  return `<span class="hero-kr">${kroner}</span><span class="hero-ore">${rest} kr</span>`;
}

function hero(entries) {
  const sum = stats.total(entries);
  const [start, end] = stats.periodRange('uke');
  const week = stats.sumBetween(entries, start, end);
  const delta = week > 0
    ? `<span class="hero-delta-value">+${kr(week)}</span> denne uka`
    : 'Ingenting spart denne uka ennå';
  return `
    <div class="hero">
      <span class="pill-label">Spart totalt</span>
      <p class="hero-amount" data-total="${sum}">${heroAmount(shownTotal ?? sum)}</p>
      <p class="hero-delta">${delta}</p>
    </div>
    ${sparkline(entries)}`;
}

function actionButton(h) {
  return `
    <button class="action ${h.id === justLogged ? 'is-logged' : ''}" type="button" data-habit="${h.id}"
      aria-label="Logg ${esc(h.name)}, ${kr(h.amount)}. Hold inne for å velge beløp.">
      <span class="action-circle">${habitIcon(h.icon, 26)}</span>
      <span class="action-label">${esc(h.name)}</span>
    </button>`;
}

function actions(habits) {
  // Opptil tre vaner + «Mer» fyller én rad; flere enn det kan sveipes.
  const scroll = habits.length > 3;
  return `
    <div class="actions ${scroll ? 'is-scroll' : ''}">
      ${habits.map(actionButton).join('')}
      <a class="action" href="#/innstillinger">
        <span class="action-circle">${habits.length ? icon('more', 26) : icon('plus', 26)}</span>
        <span class="action-label">${habits.length ? 'Mer' : 'Ny vane'}</span>
      </a>
    </div>`;
}

function insights(entries) {
  const cards = buildInsights(entries, id => state.habit(id)?.name || 'Ukjent vane');
  if (!cards.length) {
    return `
      <div class="insight" style="margin-top: var(--s-8); min-height: 0">
        <span class="insight-label">Regnestykket</span>
        <span class="insight-sub insight-sub-wrap">Logg en sparing, så ser du her hva den kan bli til.</span>
      </div>`;
  }
  const pages = Math.ceil(cards.length / 2);
  const hasProjection = cards.some(c => c.projection);
  return `
    <div class="insights" data-insights>
      ${cards.map(c => `
        <div class="insight">
          <span class="insight-label">${esc(c.label)}</span>
          <span class="insight-value ${c.accent ? 'is-accent' : ''}">${esc(c.value)}</span>
          <span class="insight-sub">${esc(c.sub)}</span>
        </div>`).join('')}
    </div>
    ${pages > 1 ? `<div class="dots" aria-hidden="true">${Array.from({ length: pages }, (_, i) => `<span class="dot ${i === 0 ? 'is-active' : ''}"></span>`).join('')}</div>` : ''}
    ${hasProjection ? `<p class="hint" style="text-align: center">${esc(DISCLAIMER)}</p>` : ''}`;
}

/** Det aktive målet som er nærmest å bli nådd, som et lite kort. */
function nearestGoal() {
  const open = state.goals()
    .filter(g => !g.completedAt)
    .map(g => ({ goal: g, progress: state.goalProgress(g) }))
    .sort((a, b) => b.progress / b.goal.target - a.progress / a.goal.target);
  if (!open.length) return '';
  const { goal, progress } = open[0];
  const share = Math.min(1, progress / goal.target);
  return `
    <section class="section" aria-labelledby="goal-title">
      <div class="section-head">
        <h2 class="section-title" id="goal-title">Nærmeste mål</h2>
        <a class="link" href="#/mal">Alle mål</a>
      </div>
      <a class="goal" href="#/mal">
        <span class="goal-name">${esc(goal.name)}</span>
        <span class="goal-amount"><strong>${krNumber(progress)}</strong> av ${kr(goal.target)}</span>
        <span class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(share * 100)}"
          aria-label="${esc(goal.name)}"><span class="progress-fill" style="width:${(share * 100).toFixed(1)}%"></span></span>
        <span class="goal-meta"><span>${Math.round(share * 100)} %</span><span>${kr(goal.target - progress)} igjen</span></span>
      </a>
    </section>`;
}

/** «I dag · 08:12», «I går · 17:40» eller «Mandag 14. desember · 08:09». */
function whenLabel(date, now = new Date()) {
  const day = d => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diff = Math.round((day(now) - day(date)) / 86400000);
  const prefix = diff === 0 ? 'I dag' : diff === 1 ? 'I går' : dayHeading(date);
  return `${prefix} · ${clock(date)}`;
}

function recent(entries) {
  const latest = entries.slice(-RECENT_COUNT).reverse();
  return `
    <section class="section" aria-labelledby="recent-title">
      <div class="section-head">
        <h2 class="section-title" id="recent-title">Siste</h2>
        ${entries.length ? '<a class="link" href="#/historikk">Se alle</a>' : ''}
      </div>
      <ul class="list">
        ${latest.length
          ? latest.map(e => entryRow(e, whenLabel(new Date(e.at)))).join('')
          : '<li class="empty">Trykk på en vane når du lar være å kjøpe noe.</li>'}
      </ul>
    </section>`;
}

/** Teller totalsummen opp eller ned til ny verdi. */
function animateTotal(el, from, to) {
  cancelAnimationFrame(countFrame);
  if (from === to || reducedMotion()) {
    el.innerHTML = heroAmount(to);
    shownTotal = to;
    return;
  }
  const started = performance.now();
  const step = now => {
    const t = Math.min(1, (now - started) / 420);
    const value = Math.round(from + (to - from) * (1 - Math.pow(1 - t, 3)));
    el.innerHTML = heroAmount(value);
    shownTotal = value;
    if (t < 1) countFrame = requestAnimationFrame(step);
  };
  countFrame = requestAnimationFrame(step);
}

/**
 * Kort trykk logger standardbeløpet. Langt trykk åpner beløpsskjermen
 * når fingeren slippes.
 */
function bindAction(button, habit) {
  let timer = 0;
  let held = false;
  let tracking = false;
  let x = 0;
  let y = 0;

  const reset = () => {
    clearTimeout(timer);
    tracking = false;
    button.classList.remove('is-pressed', 'is-held');
  };

  const log = amount => {
    justLogged = habit.id;
    logHabit(habit, amount);
  };

  button.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    tracking = true;
    held = false;
    x = e.clientX;
    y = e.clientY;
    button.classList.add('is-pressed');
    timer = setTimeout(() => {
      held = true;
      button.classList.add('is-held');
    }, LONG_PRESS_MS);
  });

  // Sveiping i raden avbryter trykket.
  button.addEventListener('pointermove', e => {
    if (tracking && Math.hypot(e.clientX - x, e.clientY - y) > 10) reset();
  });
  button.addEventListener('pointercancel', reset);

  button.addEventListener('pointerup', () => {
    if (!tracking) return;
    const wasHeld = held;
    reset();
    if (wasHeld) openAmountPad(habit, log);
    else log(habit.amount);
  });

  // Tastatur og VoiceOver: Enter eller mellomrom logger standardbeløpet.
  button.addEventListener('keydown', e => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    log(habit.amount);
  });

  button.addEventListener('contextmenu', e => e.preventDefault());
}

function bindInsights(el) {
  const row = el.querySelector('[data-insights]');
  if (!row) return;
  const dots = el.querySelectorAll('.dot');
  const update = () => {
    insightScroll = row.scrollLeft;
    const page = Math.round(row.scrollLeft / row.clientWidth);
    dots.forEach((d, i) => d.classList.toggle('is-active', i === page));
  };
  row.scrollLeft = insightScroll;
  update();
  row.addEventListener('scroll', update, { passive: true });
}

export function render(el) {
  const entries = state.entries();
  const habits = state.habits();

  el.innerHTML = `
    <div class="glow" aria-hidden="true"></div>
    <div class="topbar">
      <a class="round-btn" href="#/innstillinger" aria-label="Innstillinger">${icon('settings', 20)}</a>
      <a class="round-btn" href="#/historikk" aria-label="Historikk">${icon('clock', 20)}</a>
    </div>
    ${hero(entries)}
    ${actions(habits)}
    ${insights(entries)}
    ${nearestGoal()}
    ${recent(entries)}`;

  const amountEl = el.querySelector('.hero-amount');
  const target = Number(amountEl.dataset.total);
  animateTotal(amountEl, shownTotal ?? target, target);

  el.querySelectorAll('[data-habit]').forEach(button => bindAction(button, state.habit(button.dataset.habit)));
  bindEntryRows(el);
  bindInsights(el);
  justLogged = null;
}

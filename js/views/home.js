// Hjem: totalsum med linjegraf, vaneknapper, nærmeste mål og siste registreringer.

import * as state from '../state.js';
import * as stats from '../stats.js';
import { esc, reducedMotion } from '../dom.js';
import { kr, krNumber, krParts, clock, dayHeading } from '../format.js';
import { logHabit, logPurchase } from '../actions.js';
import { habitIcon, icon, goalDot } from '../components/icons.js';
import { sparkline } from '../components/sparkline.js';
import { openAmountPad } from '../components/amount-pad.js';
import { entryRow, bindEntryRows } from '../components/entry-editor.js';
import { openSheet } from '../components/sheet.js';
import { modeSwitch, bindModeSwitch } from '../components/mode-switch.js';
import { openPurchaseEditor } from '../components/purchase-editor.js';

const LONG_PRESS_MS = 450;
const RECENT_COUNT = 5;
const MAX_ACTIONS = 4;

let shownTotal = null;    // totalsummen som sist ble tegnet, for opptelling
let shownMode = null;     // visningen totalsummen ble tegnet i
let justLogged = null;    // vane-id som får en kort bekreftelse ved neste tegning
let countFrame = 0;

// Det som skiller Spart og Brukt på denne skjermen.
const COPY = {
  saved: {
    total: 'Spart totalt',
    noneThisWeek: 'Ingenting spart denne uka ennå',
    empty: 'Trykk på en vane når du lar være å kjøpe noe.',
    log: 'Logg',
    save: logHabit
  },
  spent: {
    total: 'Brukt unødvendig',
    noneThisWeek: 'Ingen unødvendige kjøp denne uka',
    empty: 'Trykk på en vane når du kjøpte noe du ikke trengte.',
    log: 'Logg kjøp på',
    save: logPurchase
  }
};
const copy = () => COPY[state.mode()];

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
    : copy().noneThisWeek;
  return `
    <div class="hero">
      <span class="pill-label">${copy().total}</span>
      <p class="hero-amount" data-total="${sum}">${heroAmount(shownTotal ?? sum)}</p>
      <p class="hero-delta">${delta}</p>
    </div>
    ${sparkline(entries, { pulse: Boolean(justLogged) })}`;
}

function actionButton(h) {
  return `
    <button class="action ${h.id === justLogged ? 'is-logged' : ''}" type="button" data-habit="${h.id}"
      aria-label="${state.mode() === 'spent' ? 'Logg kjøp' : 'Logg'}: ${esc(h.name)}, ${kr(h.amount)}. Hold inne for å velge beløp.">
      <span class="action-circle">${habitIcon(h.icon, 26)}</span>
      <span class="action-label">${esc(h.name)}</span>
    </button>`;
}

/** Knappen for kjøp som ikke hører til en vane. Finnes bare i Brukt. */
function otherButton() {
  return `
    <button class="action" type="button" data-other aria-label="Logg et annet kjøp">
      <span class="action-circle">${icon('plus', 26)}</span>
      <span class="action-label">Annet</span>
    </button>`;
}

function actions(habits) {
  const other = state.mode() === 'spent' ? otherButton() : '';
  if (!habits.length && !other) {
    return `
      <div class="actions" style="grid-template-columns: 1fr">
        <a class="action" href="#/innstillinger">
          <span class="action-circle">${icon('plus', 26)}</span>
          <span class="action-label">Ny vane</span>
        </a>
      </div>`;
  }
  // Raden har fire plasser, og i Brukt går den siste til «Annet». Får ikke alle vanene
  // plass, vises de første (i rekkefølgen fra innstillinger) og en knapp som viser alle.
  const slots = MAX_ACTIONS - (other ? 1 : 0);
  const shown = habits.length > slots ? habits.slice(0, slots - 1) : habits;
  const more = habits.length > slots
    ? `<button class="action" type="button" data-all-habits aria-label="Vis alle ${habits.length} vaner">
        <span class="action-circle">${icon('grid', 24)}</span>
        <span class="action-label">Alle (${habits.length})</span>
      </button>`
    : '';
  const columns = shown.length + (more ? 1 : 0) + (other ? 1 : 0);
  return `
    <div class="actions" style="grid-template-columns: repeat(${columns}, minmax(0, 1fr))">
      ${shown.map(actionButton).join('')}${more}${other}
    </div>`;
}

/** Ark med alle vanene. Trykk logger og lukker, langt trykk åpner beløpsskjermen. */
function openAllHabits() {
  const habits = state.habits();
  openSheet({
    title: 'Alle vaner',
    body: `
      <p class="sheet-meta">Hold inne for å velge beløp.</p>
      <div class="actions actions-all">${habits.map(actionButton).join('')}</div>`,
    onMount(sheet, close) {
      sheet.querySelectorAll('[data-habit]').forEach(button =>
        bindAction(button, state.habit(button.dataset.habit), close));
    }
  });
}

/** Det aktive målet som er nærmest å bli nådd, som et lite kort. */
function nearestGoal() {
  const open = state.goals()
    .filter(g => !g.completedAt)
    .map(g => ({ goal: g, progress: state.goalProgress(g) }))
    .sort((a, b) => b.progress / b.goal.target - a.progress / a.goal.target);
  if (!open.length) return '';
  const { goal, progress } = open[0];
  const percent = stats.progressPct(progress, goal.target);
  return `
    <section class="section" aria-labelledby="goal-title">
      <div class="section-head">
        <h2 class="section-title" id="goal-title">Nærmeste mål</h2>
        <a class="link" href="#/mal">Alle mål</a>
      </div>
      <a class="goal" href="#/mal">
        <span class="goal-head">${goalDot(goal.icon)}<span class="goal-name">${esc(goal.name)}</span></span>
        <span class="goal-amount"><strong>${krNumber(progress)}</strong> av ${kr(goal.target)}</span>
        <span class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${percent}"
          aria-label="${esc(goal.name)}"><span class="progress-fill" style="width:${Math.min(100, (progress / goal.target) * 100).toFixed(1)}%"></span></span>
        <span class="goal-meta"><span>${percent}&nbsp;%</span><span>${kr(Math.max(0, goal.target - progress))} igjen</span></span>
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
          : `<li class="empty">${copy().empty}</li>`}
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
 * når fingeren slippes. `onUse` kalles før loggingen (brukes til å lukke arket).
 */
function bindAction(button, habit, onUse = () => {}) {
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
    copy().save(habit, amount);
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
    onUse();
    if (wasHeld) openAmountPad(habit, log, { verb: copy().log });
    else log(habit.amount);
  });

  // Tastatur og VoiceOver: Enter eller mellomrom logger standardbeløpet.
  button.addEventListener('keydown', e => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    onUse();
    log(habit.amount);
  });

  button.addEventListener('contextmenu', e => e.preventDefault());
}

export function render(el) {
  const entries = state.modeEntries();
  const habits = state.habits();
  // Tell bare opp innenfor samme visning, ikke fra spart sum til brukt sum.
  if (shownMode !== state.mode()) {
    shownMode = state.mode();
    shownTotal = null;
  }

  el.innerHTML = `
    <div class="glow" aria-hidden="true"></div>
    <div class="topbar">
      <a class="round-btn" href="#/innstillinger" aria-label="Innstillinger">${icon('settings', 20)}</a>
      ${modeSwitch()}
      <a class="round-btn" href="#/historikk" aria-label="Historikk">${icon('clock', 20)}</a>
    </div>
    ${hero(entries)}
    ${actions(habits)}
    ${state.mode() === 'saved' ? nearestGoal() : ''}
    ${recent(entries)}`;

  const amountEl = el.querySelector('.hero-amount');
  const target = Number(amountEl.dataset.total);
  animateTotal(amountEl, shownTotal ?? target, target);

  el.querySelectorAll('[data-habit]').forEach(button => bindAction(button, state.habit(button.dataset.habit)));
  el.querySelector('[data-all-habits]')?.addEventListener('click', openAllHabits);
  el.querySelector('[data-other]')?.addEventListener('click', openPurchaseEditor);
  bindModeSwitch(el);
  bindEntryRows(el);
  justLogged = null;
}

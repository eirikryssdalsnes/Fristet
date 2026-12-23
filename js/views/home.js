// Hjem: totalsum med linjegraf, vaneknapper, nærmeste mål og siste registreringer.

import * as state from '../state.js';
import * as stats from '../stats.js';
import * as receipts from '../receipts.js';
import * as sync from '../sync/sync.js';
import { esc, reducedMotion } from '../dom.js';
import { kr, krNumber, krParts, clock, dayHeading, weekLabel, monthName } from '../format.js';
import { logHabit } from '../actions.js';
import { icon, goalDot } from '../components/icons.js';
import { avatar } from '../components/avatar.js';
import { sparkline, bindSparkline } from '../components/sparkline.js';
import { habitButton, bindHabitButton } from '../components/habit-button.js';
import { entryRow, bindEntryRows } from '../components/entry-editor.js';
import { modeSwitch, bindModeSwitch } from '../components/mode-switch.js';
import { openOtherSheet } from '../components/other-sheet.js';

const RECENT_COUNT = 5;
const HABITS_SHOWN = 3;

let shownTotal = null;    // totalsummen som sist ble tegnet, for opptelling
let shownMode = null;     // visningen totalsummen ble tegnet i
let justLogged = null;    // vane-id som får en kort bekreftelse ved neste tegning
let countFrame = 0;

// Det som skiller Spart og Brukt på denne skjermen.
const COPY = {
  saved: {
    label: () => 'Spart totalt',
    noneThisWeek: 'Ingenting spart denne uka ennå'
  },
  spent: {
    label: now => `Brukt i ${monthName(now).toLowerCase()}`,
    noneThisWeek: 'Ingen unødvendige kjøp denne uka'
  }
};
const copy = () => COPY[state.mode()];

/** Avataren din når du har en bruker, ellers innstillingsikonet. */
function settingsButton() {
  const profile = sync.account()?.profile;
  return `<a class="round-btn" href="#/innstillinger" aria-label="Innstillinger">${profile ? avatar(profile, 26) : icon('settings', 20)}</a>`;
}

function heroAmount(ore) {
  const { kroner, ore: rest } = krParts(ore);
  return `<span class="hero-kr">${kroner}</span><span class="hero-ore">${rest} kr</span>`;
}

/** Det som teller i det store tallet og kurven: alt i Spart, bare denne måneden i Brukt. */
function heroEntries(entries, now) {
  if (state.mode() === 'saved') return entries;
  const [start, end] = stats.periodRange('maned', now);
  return entries.filter(e => new Date(e.at) >= start && new Date(e.at) < end);
}

function hero(entries) {
  const now = new Date();
  const counted = heroEntries(entries, now);
  const sum = stats.total(counted);
  const [start, end] = stats.periodRange('uke', now);
  const week = stats.sumBetween(entries, start, end);
  const delta = week > 0
    ? `<span class="hero-delta-value">+${kr(week)}</span> denne uka`
    : copy().noneThisWeek;
  return `
    <div class="hero">
      <span class="pill-label">${copy().label(now)}</span>
      <p class="hero-amount" data-total="${sum}">${heroAmount(shownTotal ?? sum)}</p>
      <p class="hero-delta">${delta}</p>
    </div>
    ${sparkline(counted, { pulse: Boolean(justLogged) })}`;
}

/** De vanene som brukes mest i visningen, og «Annet» for resten. Likt i Spart og Brukt. */
function actions(shown) {
  return `
    <div class="actions" style="grid-template-columns: repeat(${shown.length + 1}, minmax(0, 1fr))">
      ${shown.map(h => habitButton(h, { logged: h.id === justLogged })).join('')}
      <button class="action" type="button" data-other aria-label="Annet: flere vaner, eller noe som ikke er en vane">
        <span class="action-circle">${icon('plus', 26)}</span>
        <span class="action-label">Annet</span>
      </button>
    </div>`;
}

/** Påminnelsen om kvitteringen. Kommer hver mandag i Brukt, og blir til uka er klassifisert. */
function receiptCard() {
  const now = new Date();
  const task = receipts.weekTask(now);
  if (!task) return '';
  const status = task.count
    ? `${task.count} kjøp å gå gjennom`
    : `Legg inn kjøpene fra ${weekLabel(stats.addDays(now, -7)).toLowerCase()}`;
  return `
    <a class="row receipt-card" href="#/kvittering${task.key ? `/${task.key}` : ''}">
      <span class="icon-dot icon-dot-accent">${icon('receipt', 22)}</span>
      <span class="row-main"><span class="row-title">Ukens kvittering</span><span class="row-sub">${status}</span></span>
      <span class="row-chevron">${icon('chevron', 20)}</span>
    </a>`;
}

/** Uten et aktivt mål er dette veien til målene. */
function goalsLink() {
  return `
    <a class="row receipt-card" href="#/mal">
      ${goalDot('flagg')}
      <span class="row-main"><span class="row-title">Mål</span><span class="row-sub">${state.goals().length ? 'Alle er nådd' : 'Sett et mål for sparingen'}</span></span>
      <span class="row-chevron">${icon('chevron', 20)}</span>
    </a>`;
}

/** Det aktive målet som er nærmest å bli nådd, som et lite kort. */
function nearestGoal() {
  const open = state.goals()
    .filter(g => !g.completedAt)
    .map(g => ({ goal: g, progress: state.goalProgress(g) }))
    .sort((a, b) => b.progress / b.goal.target - a.progress / a.goal.target);
  if (!open.length) return goalsLink();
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

/** «I dag», «I går» eller «Mandag 14. desember». */
function dayLabel(date, now = new Date()) {
  const day = d => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diff = Math.round((day(now) - day(date)) / 86400000);
  return diff === 0 ? 'I dag' : diff === 1 ? 'I går' : dayHeading(date);
}

/** Dagen og klokkeslettet: «I dag · 08:12». Banken oppgir ikke klokkeslett. */
function whenLabel(entry) {
  const date = new Date(entry.at);
  const prefix = dayLabel(date);
  return entry.transactionId ? prefix : `${prefix} · ${clock(date)}`;
}

/** I Brukt ligger kjøpene bak et trykk, så siden ikke blir en ny nettbank. */
function recentLink() {
  return `
    <a class="row receipt-card" href="#/siste">
      <span class="icon-dot icon-dot-accent">${icon('clock', 22)}</span>
      <span class="row-main"><span class="row-title">Siste kjøp</span></span>
      <span class="row-chevron">${icon('chevron', 20)}</span>
    </a>`;
}

/** De siste sparingene. */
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
          ? latest.map(e => entryRow(e, whenLabel(e))).join('')
          : `<li class="empty">Trykk på en vane når du lar være å kjøpe noe.</li>`}
      </ul>
    </section>`;
}

/** Mens fingeren følger kurven, viser det store tallet summen den dagen, med datoen under. */
function bindCurve(el, counted) {
  const amountEl = el.querySelector('.hero-amount');
  const deltaEl = el.querySelector('.hero-delta');
  const delta = deltaEl.innerHTML;
  const sum = Number(amountEl.dataset.total);
  bindSparkline(el, counted, stop => {
    cancelAnimationFrame(countFrame);
    shownTotal = sum;
    amountEl.innerHTML = heroAmount(stop ? stop.sum : sum);
    deltaEl.innerHTML = stop ? dayLabel(stop.date) : delta;
  });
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

export function render(el) {
  const entries = state.modeEntries();
  const habits = state.habits();
  // Bankkjøp teller ikke her: knappene skal følge det du logger selv.
  const shown = stats.mostUsed(habits, entries.filter(e => !e.transactionId), HABITS_SHOWN);
  // Typen låses her, så et åpent ark eller beløpsskjermen ikke bytter type hvis appen
  // går tilbake til Spart i bakgrunnen.
  const mode = state.mode();
  const log = (habit, amount) => {
    justLogged = habit.id;
    logHabit(habit, amount, mode);
  };
  // Tell bare opp innenfor samme visning, ikke fra spart sum til brukt sum.
  if (shownMode !== state.mode()) {
    shownMode = state.mode();
    shownTotal = null;
  }

  el.innerHTML = `
    <div class="topbar">
      ${settingsButton()}
      ${modeSwitch()}
      <a class="round-btn" href="#/historikk" aria-label="Historikk">${icon('clock', 20)}</a>
    </div>
    ${hero(entries)}
    ${actions(shown)}
    ${mode === 'saved' ? nearestGoal() + recent(entries) : receiptCard() + recentLink()}`;

  const amountEl = el.querySelector('.hero-amount');
  const target = Number(amountEl.dataset.total);
  animateTotal(amountEl, shownTotal ?? target, target);

  el.querySelectorAll('[data-habit]').forEach(button => bindHabitButton(button, state.habit(button.dataset.habit), log));
  el.querySelector('[data-other]').addEventListener('click', () =>
    openOtherSheet(habits.filter(h => !shown.includes(h)), log));
  bindModeSwitch(el);
  bindEntryRows(el);
  bindCurve(el, heroEntries(entries, new Date()));
  justLogged = null;
}

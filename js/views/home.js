// Oversikt, den første skjermen: totalsum med linjegraf, vaneknapper og siste registreringer.

import * as state from '../state.js';
import * as stats from '../stats.js';
import * as receipts from '../receipts.js';
import * as sync from '../sync/sync.js';
import { reducedMotion } from '../dom.js';
import { kr, clock, dayHeading, shortDate, weekday, weekLabel, monthName } from '../format.js';
import { logHabit } from '../actions.js';
import { icon } from '../components/icons.js';
import { avatar } from '../components/avatar.js';
import { heroAmount } from '../components/hero-amount.js';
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

// Det som skiller Droppet og Unødvendig på denne skjermen.
const COPY = {
  saved: {
    label: () => 'Droppet totalt',
    noneThisWeek: 'Ingenting spart denne uka ennå'
  },
  spent: {
    label: now => `Unødvendig i ${monthName(now).toLowerCase()}`,
    noneThisWeek: 'Ingen unødvendige kjøp denne uka'
  }
};
const copy = () => COPY[state.mode()];

/** Avataren din når du har en bruker, ellers innstillingsikonet. */
function settingsButton() {
  const profile = sync.account()?.profile;
  return `<a class="round-btn" href="#/innstillinger" aria-label="Innstillinger">${profile ? avatar(profile, 26) : icon('settings', 20)}</a>`;
}

/** Det som teller i det store tallet og kurven: alt i Droppet, bare denne måneden i Unødvendig. */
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

/** De vanene som brukes mest i visningen, og «Annet» for resten. Likt i Droppet og Unødvendig. */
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

/**
 * Påminnelsen om kvitteringen. Kommer i Unødvendig fra mandag kl. 00, og blir til uka er
 * klassifisert. Står du i Droppet, viser en prikk på bryteren at den venter.
 */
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

const daysAgo = (date, now = new Date()) => {
  const day = d => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  return Math.round((day(now) - day(date)) / 86400000);
};

/** «I dag», «I går» eller older(date). */
function dayLabel(date, older) {
  return ['I dag', 'I går'][daysAgo(date)] ?? older(date);
}

/** «I dag · 08:12», «Mandag · 17:40», og «14. des. · 08:09» når det er over en uke siden. */
function whenLabel(entry) {
  const date = new Date(entry.at);
  const older = d => (daysAgo(d) < 7 ? weekday(d).replace(/^./, c => c.toUpperCase()) : shortDate(d));
  return `${dayLabel(date, older)} · ${clock(date)}`;
}

/** I Unødvendig ligger kjøpene bak et trykk, så siden ikke blir en ny nettbank. */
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
    deltaEl.innerHTML = stop ? dayLabel(stop.date, dayHeading) : delta;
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
    // Hele kroner underveis, så øre ikke blinker frem. Det siste steget er det eksakte beløpet.
    const value = t < 1 ? Math.round((from + (to - from) * (1 - Math.pow(1 - t, 3))) / 100) * 100 : to;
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
  // går tilbake til Droppet i bakgrunnen.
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
      ${modeSwitch({ notice: mode === 'saved' && receipts.weekTask() ? 'Ukens kvittering venter' : '' })}
      <a class="round-btn" href="#/historikk" aria-label="Historikk">${icon('clock', 20)}</a>
    </div>
    ${hero(entries)}
    ${actions(shown)}
    ${mode === 'saved' ? recent(entries) : receiptCard() + recentLink()}`;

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

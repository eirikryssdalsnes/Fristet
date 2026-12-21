// Oversikt: ringgraf eller søyler for valgt periode, fordeling etter vane og uke for uke.

import * as state from '../state.js';
import * as stats from '../stats.js';
import { esc } from '../dom.js';
import { kr, pct, plural, weekLabel, weekRange, dateKey, shortDate } from '../format.js';
import { habitDot, icon } from '../components/icons.js';
import { ringChart } from '../components/ring.js';
import { weekBars } from '../components/bars.js';
import { periodBars } from '../components/period-bars.js';
import { segmented, bindSegmented } from '../components/segmented.js';
import { modeSwitch, bindModeSwitch } from '../components/mode-switch.js';

const PERIOD_KEY = 'fristet.period';
const CHART_KEY = 'fristet.chart';
const WEEKS_SHOWN = 3;
const monthName = new Intl.DateTimeFormat('nb-NO', { month: 'long' });

// Hva søylevisningen dekker, per periode (se stats.series).
const BAR_LABELS = { uke: 'Siste 8 uker', maned: 'Siste 6 måneder', totalt: 'Siste 12 måneder' };

let period = readSetting(PERIOD_KEY, ['uke', 'maned', 'ar', 'totalt'], 'maned');
let chart = readSetting(CHART_KEY, ['ring', 'bars'], 'ring');

function readSetting(key, allowed, fallback) {
  try {
    const v = localStorage.getItem(key);
    return allowed.includes(v) ? v : fallback;
  } catch {
    return fallback;
  }
}

function saveSetting(key, value) {
  try { localStorage.setItem(key, value); } catch { /* ikke viktig */ }
}

/** Teksten under summen i ringen: «Uke 51», «Desember», «2026» eller «Siden 3. nov.». */
function ringLabel(entries, now = new Date()) {
  if (period === 'uke') return weekLabel(stats.startOfWeek(now));
  if (period === 'maned') {
    const m = monthName.format(now);
    return m.charAt(0).toUpperCase() + m.slice(1);
  }
  if (period === 'ar') return String(now.getFullYear());
  return entries.length ? `Siden ${shortDate(new Date(entries[0].at))}` : 'Totalt';
}

/** Tidsrommet som vises: perioden som pågår (ring), eller hele søyleserien. */
function range(entries) {
  if (chart === 'ring') return { span: stats.periodRange(period), label: ringLabel(entries) };
  const buckets = stats.series(entries, period);
  return {
    span: [buckets[0].start, buckets[buckets.length - 1].end],
    label: BAR_LABELS[period] || String(new Date().getFullYear()),
    buckets
  };
}

/** «3 ganger», eller i Brukt: «3 kjøp · droppet 8 ganger» i samme periode. */
function countText(row, savedCounts) {
  const times = n => `${n} ${plural(n, 'gang', 'ganger')}`;
  if (state.mode() === 'saved') return times(row.count);
  // «Annet» er ulike ting i Spart og Brukt, så der gir ikke sammenligningen mening.
  const dropped = row.habitId && savedCounts.get(row.habitId);
  return `${row.count} kjøp${dropped ? ` · droppet ${times(dropped)}` : ''}`;
}

function rowName(habitId) {
  if (!habitId) return 'Annet';
  return state.habit(habitId)?.name ?? 'Ukjent vane';
}

function habitList(rows, span) {
  if (!rows.length) {
    return `<li class="empty">${state.mode() === 'spent' ? 'Ingen unødvendige kjøp' : 'Ingen sparing'} i perioden.</li>`;
  }
  const savedCounts = new Map(stats.byHabit(state.entries(), span[0], span[1]).map(r => [r.habitId, r.count]));
  const percents = stats.shares(rows.map(r => r.sum));
  return rows.map((r, i) => {
    const h = state.habit(r.habitId);
    return `
      <li>
        <div class="row">
          ${habitDot(h?.icon, state.habitColor(r.habitId))}
          <span class="row-main">
            <span class="row-title">${esc(rowName(r.habitId))}</span>
            <span class="row-sub">${countText(r, savedCounts)}</span>
          </span>
          <span class="row-end">
            <span class="row-value">${kr(r.sum)}</span>
            <span class="row-sub">${pct(percents[i] / 100)}</span>
          </span>
        </div>
      </li>`;
  }).join('');
}

function breakdown(entries) {
  const { span, label, buckets } = range(entries);
  const rows = stats.byHabit(entries, span[0], span[1]);
  const sum = rows.reduce((s, r) => s + r.sum, 0);
  const center = `
    <span class="ring-top">${state.mode() === 'spent' ? 'Brukt' : 'Spart'}</span>
    <span class="ring-sum">${kr(sum)}</span>
    <span class="ring-label">${label}</span>`;

  const visual = chart === 'ring'
    ? `<div class="ring-wrap">
        ${ringChart(rows.map(r => ({ value: r.sum, color: state.habitColor(r.habitId) })))}
        <div class="ring-center">${center}</div>
      </div>`
    : `<div class="bars-head">${center}</div>
      <div class="bars-wrap">${periodBars(buckets, period)}</div>`;

  return `
    ${visual}
    ${segmented('period', stats.PERIODS, period, 'Periode')}
    <section class="section" aria-labelledby="by-habit-title">
      <div class="section-head">
        <h2 class="section-title" id="by-habit-title">Etter vane</h2>
        <a class="link" href="#/innstillinger">Endre</a>
      </div>
      <ul class="list">${habitList(rows, span)}</ul>
    </section>`;
}

function weekRows(entries) {
  const weeks = stats.weeks(entries).slice(0, WEEKS_SHOWN);
  const max = Math.max(0, ...weeks.flatMap(w => w.days));
  return weeks.map(w => `
    <li>
      <a class="row" href="#/uke/${dateKey(w.start)}">
        <span class="row-main">
          <span class="row-title">${weekLabel(w.start)}</span>
          <span class="row-sub">${weekRange(w.start)}</span>
        </span>
        ${weekBars(w.days, max)}
        <span class="row-value week-sum">${kr(w.total)}</span>
      </a>
    </li>`).join('');
}

function chartToggle() {
  const option = (key, label, iconName) => `
    <button type="button" data-chart="${key}" aria-pressed="${chart === key}" aria-label="${label}">${icon(iconName, 18, 2.2)}</button>`;
  return `
    <div class="icon-toggle" role="group" aria-label="Visning">
      ${option('ring', 'Ringgraf', 'ring')}
      ${option('bars', 'Søylegraf', 'bars')}
    </div>`;
}

export function render(el) {
  const entries = state.modeEntries();
  el.innerHTML = `
    <div class="page-head">
      <h1 class="page-title">Oversikt</h1>
      ${chartToggle()}
    </div>
    ${modeSwitch()}
    <div data-breakdown>${breakdown(entries)}</div>
    <section class="section" aria-labelledby="weeks-title">
      <div class="section-head">
        <h2 class="section-title" id="weeks-title">Uke for uke</h2>
        <a class="link" href="#/historikk">Se alle</a>
      </div>
      <ul class="list">${weekRows(entries)}</ul>
    </section>`;

  const container = el.querySelector('[data-breakdown]');
  bindBreakdown(container);
  bindModeSwitch(el);
  el.querySelectorAll('[data-chart]').forEach(button => {
    button.addEventListener('click', () => {
      if (chart === button.dataset.chart) return;
      chart = button.dataset.chart;
      saveSetting(CHART_KEY, chart);
      el.querySelectorAll('[data-chart]').forEach(b => b.setAttribute('aria-pressed', String(b === button)));
      redraw(container);
    });
  });
}

function redraw(container) {
  container.innerHTML = breakdown(state.modeEntries());
  bindBreakdown(container);
}

function bindBreakdown(container) {
  bindSegmented(container, 'period', value => {
    period = value;
    saveSetting(PERIOD_KEY, value);
    redraw(container);
  });
}

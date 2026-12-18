// Oversikt: ringgraf per vane for valgt periode, fordeling og uke for uke.

import * as state from '../state.js';
import * as stats from '../stats.js';
import { esc } from '../dom.js';
import { kr, pct, plural, weekLabel, weekRange, dateKey, shortDate } from '../format.js';
import { habitDot, icon } from '../components/icons.js';
import { ringChart } from '../components/ring.js';
import { weekBars } from '../components/bars.js';
import { segmented, bindSegmented } from '../components/segmented.js';

const PERIOD_KEY = 'fristet.period';
const WEEKS_SHOWN = 3;
const monthName = new Intl.DateTimeFormat('nb-NO', { month: 'long' });

let period = readPeriod();

function readPeriod() {
  try {
    const v = localStorage.getItem(PERIOD_KEY);
    return stats.PERIODS.some(p => p.key === v) ? v : 'maned';
  } catch {
    return 'maned';
  }
}

/** Teksten under summen i ringen: «Uke 51», «Desember», «2026» eller «Siden 3. nov.». */
function periodLabel(entries, now = new Date()) {
  if (period === 'uke') return weekLabel(stats.startOfWeek(now));
  if (period === 'maned') {
    const m = monthName.format(now);
    return m.charAt(0).toUpperCase() + m.slice(1);
  }
  if (period === 'ar') return String(now.getFullYear());
  return entries.length ? `Siden ${shortDate(new Date(entries[0].at))}` : 'Totalt';
}

function breakdown(entries) {
  const [start, end] = stats.periodRange(period);
  const rows = stats.byHabit(entries, start, end);
  const sum = rows.reduce((s, r) => s + r.sum, 0);
  const ring = ringChart(rows.map(r => ({ value: r.sum, color: state.habitColor(r.habitId) })));

  const list = rows.length
    ? rows.map(r => {
        const h = state.habit(r.habitId);
        return `
          <li>
            <div class="row">
              ${habitDot(h?.icon, state.habitColor(r.habitId))}
              <span class="row-main">
                <span class="row-title">${esc(h ? h.name : 'Ukjent vane')}</span>
                <span class="row-sub">${r.count} ${plural(r.count, 'gang', 'ganger')}</span>
              </span>
              <span class="row-end">
                <span class="row-value">${kr(r.sum)}</span>
                <span class="row-sub">${pct(r.sum / sum)}</span>
              </span>
            </div>
          </li>`;
      }).join('')
    : '<li class="empty">Ingen sparing i perioden.</li>';

  return `
    <div class="ring-wrap">
      ${ring}
      <div class="ring-center">
        <span class="ring-top">Spart</span>
        <span class="ring-sum">${kr(sum)}</span>
        <span class="ring-label">${periodLabel(entries)}</span>
      </div>
    </div>
    ${segmented('period', stats.PERIODS, period, 'Periode')}
    <section class="section" aria-labelledby="by-habit-title">
      <div class="section-head">
        <h2 class="section-title" id="by-habit-title">Etter vane</h2>
        <a class="link" href="#/innstillinger">Endre</a>
      </div>
      <ul class="list">${list}</ul>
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

export function render(el) {
  const entries = state.entries();
  el.innerHTML = `
    <div class="page-head">
      <h1 class="page-title">Oversikt</h1>
      <a class="round-btn" href="#/historikk" aria-label="Historikk">${icon('clock', 20)}</a>
    </div>
    <div data-breakdown>${breakdown(entries)}</div>
    <section class="section" aria-labelledby="weeks-title">
      <div class="section-head">
        <h2 class="section-title" id="weeks-title">Uke for uke</h2>
        <a class="link" href="#/historikk">Se alle</a>
      </div>
      <ul class="list">${weekRows(entries)}</ul>
    </section>`;
  bindBreakdown(el.querySelector('[data-breakdown]'));
}

function bindBreakdown(container) {
  bindSegmented(container, 'period', value => {
    period = value;
    try { localStorage.setItem(PERIOD_KEY, value); } catch { /* ikke viktig */ }
    container.innerHTML = breakdown(state.entries());
    bindBreakdown(container);
  });
}

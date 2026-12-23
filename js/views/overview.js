// Oversikt: velg uke, måned, år eller alt. Viser fordelingen, og utviklingen med trend.

import * as state from '../state.js';
import * as stats from '../stats.js';
import * as receipts from '../receipts.js';
import { trendLine, canStep, periodStart, shift } from '../compare.js';
import { esc } from '../dom.js';
import { kr, pct, plural, weekLabel, weekRange, shortDate } from '../format.js';
import { habitDot, icon } from '../components/icons.js';
import { ringChart, arcAt } from '../components/ring.js';
import { periodBars } from '../components/period-bars.js';
import { segmented, bindSegmented } from '../components/segmented.js';
import { modeSwitch, bindModeSwitch } from '../components/mode-switch.js';

const PERIOD_KEY = 'fristet.period';
const monthName = new Intl.DateTimeFormat('nb-NO', { month: 'long' });

let period = readPeriod();
let selected = null; // starten på valgt uke eller måned, null er den som pågår

function readPeriod() {
  try {
    const saved = localStorage.getItem(PERIOD_KEY);
    return stats.PERIODS.some(p => p.key === saved) ? saved : 'maned';
  } catch {
    return 'maned';
  }
}

function savePeriod() {
  try { localStorage.setItem(PERIOD_KEY, period); } catch { /* ikke viktig */ }
}

const isSpentMode = () => state.mode() === 'spent';
const capital = text => text.charAt(0).toUpperCase() + text.slice(1);

/** «uke 50», «november», eller «desember 2025» når det er et annet år. */
function periodName(start) {
  if (period === 'uke') return weekLabel(start).toLowerCase();
  const year = start.getFullYear();
  return monthName.format(start) + (year === new Date().getFullYear() ? '' : ` ${year}`);
}

/** Tidsrommet som vises, med teksten i midten av ringen. */
function view(entries, now = new Date()) {
  if (canStep(period)) {
    const start = selected ?? periodStart(period, now);
    return {
      start,
      end: shift(period, start, 1),
      title: period === 'uke' ? weekLabel(start) : capital(monthName.format(start)),
      label: period === 'uke' ? weekRange(start) : String(start.getFullYear())
    };
  }
  const [start, end] = stats.periodRange(period, now);
  if (period === 'ar') return { start, end, title: String(now.getFullYear()), label: 'Hittil i år' };
  return { start, end, title: 'Totalt', label: entries.length ? `Siden ${shortDate(new Date(entries[0].at))}` : '' };
}

// Ringen

function arrow(step, label, name, enabled) {
  return `<button class="round-btn" type="button" data-step="${step}" aria-label="${label}" ${enabled ? '' : 'disabled'}>${icon(name, 20)}</button>`;
}

const ringText = (top, sum, label) => `
  <span class="ring-top">${esc(top)}</span>
  <span class="ring-sum ${kr(sum).length > 10 ? 'is-long' : ''}">${kr(sum)}</span>
  <span class="ring-label">${label}</span>`;

/** Et trykk på en del av ringen lyser den opp og viser den i midten. Et nytt trykk, eller midten, nullstiller. */
function bindRing(container, rows) {
  const wrap = container.querySelector('.ring-wrap');
  const center = wrap.querySelector('.ring-center');
  const whole = center.innerHTML;
  const values = rows.map(r => r.sum);
  const percents = stats.shares(values);
  let picked = null;
  wrap.addEventListener('click', e => {
    const box = wrap.getBoundingClientRect();
    const radius = box.width / 2;
    const hit = arcAt(values, (e.clientX - box.left) / radius - 1, (e.clientY - box.top) / radius - 1);
    picked = hit === picked ? null : hit;
    wrap.querySelectorAll('[data-arc]').forEach(arc =>
      arc.classList.toggle('is-dim', picked !== null && Number(arc.dataset.arc) !== picked));
    center.innerHTML = picked === null ? whole
      : ringText(rowName(rows[picked].habitId), values[picked], pct(percents[picked] / 100));
  });
}

function ring(rows, { start, title, label }, entries) {
  const sum = rows.reduce((s, r) => s + r.sum, 0);
  const steps = canStep(period);
  const before = steps && entries.length > 0 && new Date(entries[0].at) < start;
  const after = steps && start < periodStart(period, new Date());
  const name = period === 'uke' ? 'uke' : 'måned';
  return `
    <div class="ring-row">
      ${steps ? arrow(-1, `Forrige ${name}`, 'back', before) : ''}
      <div class="ring-wrap">
        ${ringChart(rows.map(r => ({ value: r.sum, color: state.habitColor(r.habitId) })), { size: 240 })}
        <div class="ring-center" aria-live="polite">${ringText(title, sum, label)}</div>
      </div>
      ${steps ? arrow(1, `Neste ${name}`, 'chevron', after) : ''}
    </div>`;
}

// Utvikling

/** Søylene. Den valgte perioden er uthevet, og vinduet flyttes bare når den ligger utenfor. */
function chartBuckets(entries, start, now = new Date()) {
  if (!canStep(period)) return stats.series(entries, period, now);
  const recent = stats.series(entries, period, now);
  const buckets = start < recent[0].start ? stats.series(entries, period, start) : recent;
  return buckets.map(b => ({ ...b, current: b.start.getTime() === start.getTime() }));
}

function development(entries, start) {
  const buckets = chartBuckets(entries, start);
  const bank = isSpentMode() ? receipts.bankCoverage() : null;
  const from = bank?.from ?? (entries.length ? new Date(entries[0].at) : null);
  return `
    <section class="section" aria-labelledby="development-title">
      <div class="section-head">
        <h2 class="section-title" id="development-title">Utvikling</h2>
        <a class="link" href="#/historikk">Historikk</a>
      </div>
      <div class="development">
        ${periodBars(buckets, period, { nameOf: canStep(period) ? b => capital(periodName(b.start)) : null, trend: trendLine(buckets, { from, bank }) })}
      </div>
    </section>`;
}

// Fordeling

/** «3 ganger», eller i Brukt: «3 kjøp · droppet 8 ganger» i samme periode. */
function countText(row, savedCounts) {
  const times = n => `${n} ${plural(n, 'gang', 'ganger')}`;
  if (!isSpentMode()) return times(row.count);
  // «Annet» er ulike ting i Spart og Brukt, så der gir ikke sammenligningen mening.
  const dropped = row.habitId && savedCounts.get(row.habitId);
  return `${row.count} kjøp${dropped ? ` · droppet ${times(dropped)}` : ''}`;
}

function rowName(habitId) {
  if (!habitId) return 'Annet';
  return state.habit(habitId)?.name ?? 'Ukjent vane';
}

function habitList(rows, start, end) {
  if (!rows.length) {
    return `<li class="empty">${isSpentMode() ? 'Ingen unødvendige kjøp' : 'Ingen sparing'} i perioden.</li>`;
  }
  const savedCounts = new Map(stats.byHabit(state.entries(), start, end).map(r => [r.habitId, r.count]));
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

function content(entries) {
  const shown = view(entries);
  const rows = stats.byHabit(entries, shown.start, shown.end);
  return `
    ${ring(rows, shown, entries)}
    ${development(entries, shown.start)}
    <section class="section" aria-labelledby="by-habit-title">
      <div class="section-head">
        <h2 class="section-title" id="by-habit-title">Etter vane</h2>
        <a class="link" href="#/innstillinger">Endre</a>
      </div>
      <ul class="list">${habitList(rows, shown.start, shown.end)}</ul>
    </section>`;
}

export function render(el, params, { changed } = {}) {
  if (changed) selected = null;
  el.innerHTML = `
    <div class="page-head">
      <h1 class="page-title">Oversikt</h1>
      ${modeSwitch()}
    </div>
    ${segmented('period', stats.PERIODS, period, 'Periode')}
    <div data-content></div>`;
  const container = el.querySelector('[data-content]');
  draw(container);
  bindModeSwitch(el);
  bindSegmented(el, 'period', value => {
    period = value;
    selected = null;
    savePeriod();
    draw(container);
  });
}

function draw(container) {
  const entries = state.modeEntries();
  container.innerHTML = content(entries);
  const { start, end } = view(entries);
  bindRing(container, stats.byHabit(entries, start, end));
  const select = date => {
    selected = date;
    draw(container);
  };
  container.querySelectorAll('[data-step]').forEach(b => b.addEventListener('click', () => {
    select(shift(period, start, Number(b.dataset.step)));
    const again = container.querySelector(`[data-step="${b.dataset.step}"]`);
    (again.disabled ? container.querySelector('[data-step]:not(:disabled)') : again)?.focus({ preventScroll: true });
  }));
  const buckets = chartBuckets(entries, start);
  container.querySelectorAll('[data-bar]').forEach(b => b.addEventListener('click', () => {
    select(buckets[Number(b.dataset.bar)].start);
    container.querySelector(`[data-bar="${b.dataset.bar}"]`)?.focus({ preventScroll: true });
  }));
}

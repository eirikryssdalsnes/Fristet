// Analyse av Spart, Brukt eller Totalt: velg uke, måned, år eller alt. Viser fordelingen,
// og utviklingen med trend. Spart fordeles på vaner, og kjøp på kategorier.

import * as state from '../state.js';
import * as stats from '../stats.js';
import * as receipts from '../receipts.js';
import { trendLine, canStep, periodStart, shift } from '../compare.js';
import { remember, recall } from '../nav.js';
import { esc } from '../dom.js';
import { kr, pct, plural, weekLabel, weekRange, shortDate } from '../format.js';
import { CATEGORIES, countLabel } from '../categories.js';
import { habitDot, shapeDot, icon } from '../components/icons.js';
import { openCategorySheet } from '../components/category-sheet.js';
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


// Det som skiller de tre visningene. keyOf gir gruppen en post hører til.
const VIEWS = {
  saved: {
    items: state.entries,
    keyOf: e => e.habitId,
    name: id => (id ? state.habit(id)?.name ?? 'Ukjent vane' : 'Annet'),
    dot: (id, color) => habitDot(state.habit(id)?.icon, color),
    title: 'Etter vane',
    edit: '#/innstillinger',
    history: '#/historikk',
    historyLabel: 'Historikk',
    empty: 'Ingen sparing i perioden.'
  },
  spent: {
    items: state.purchases,
    keyOf: state.categoryOf,
    name: key => CATEGORIES[key].label,
    dot: (key, color) => shapeDot(CATEGORIES[key].icon, color),
    title: 'Etter kategori',
    edit: '#/butikker',
    history: '#/historikk',
    historyLabel: 'Historikk',
    empty: 'Ingen unødvendige kjøp i perioden.'
  }
};
VIEWS.total = { ...VIEWS.spent, items: state.spending, history: '#/transaksjoner', historyLabel: 'Transaksjoner', empty: 'Ingen kjøp i perioden.' };
const current = () => VIEWS[state.mode()];

const COLORS = 8;
/** Fargen til rad nummer i. Vaner har sin faste farge, kategoriene får farge etter størrelse. */
const colorOf = (row, i) => (state.mode() === 'saved' ? state.habitColor(row.key) : `var(--category-${(i % COLORS) + 1})`);

const groups = (items, start, end) => stats.groupBy(items, start, end, current().keyOf);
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
  return { start, end, title: 'Alt', label: entries.length ? `Siden ${shortDate(new Date(entries[0].at))}` : '' };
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
      : ringText(current().name(rows[picked].key), values[picked], pct(percents[picked] / 100));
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
        ${ringChart(rows.map((r, i) => ({ value: r.sum, color: colorOf(r, i) })), { size: 240 })}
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
  const mode = state.mode();
  const coverage = mode === 'saved' ? null : receipts.bankCoverage();
  const from = coverage?.from ?? (entries.length ? new Date(entries[0].at) : null);
  // I Totalt teller kjøpene også før de er gått gjennom, så der holder det at banken er hentet.
  const options = mode === 'total' && coverage ? { from, now: coverage.importedAt } : { from, bank: coverage };
  return `
    <section class="section" aria-labelledby="development-title">
      <div class="section-head">
        <h2 class="section-title" id="development-title">Utvikling</h2>
        <a class="link" href="${current().history}">${current().historyLabel}</a>
      </div>
      <div class="development">
        ${periodBars(buckets, period, { nameOf: canStep(period) ? b => capital(periodName(b.start)) : null, trend: trendLine(buckets, options) })}
      </div>
    </section>`;
}

// Fordeling

/** «3 ganger», eller for kjøp: «3 kjøp». I Brukt også hvor ofte du lot være: «droppet 8 ganger». */
function countText(row, dropped) {
  const times = n => `${n} ${plural(n, 'gang', 'ganger')}`;
  if (state.mode() === 'saved') return times(row.count);
  // «Annet» er ulike ting i Spart og Brukt, så der gir ikke sammenligningen mening.
  const count = row.key !== 'annet' && dropped.get(row.key);
  return `${countLabel(row.key, row.count)}${count ? ` · droppet ${times(count)}` : ''}`;
}

/** Hvor mange ganger du har droppet noe i hver kategori. Bare for Brukt. */
function droppedCounts(start, end) {
  if (state.mode() !== 'spent') return new Map();
  return new Map(stats.groupBy(state.entries(), start, end, state.categoryOf).map(r => [r.key, r.count]));
}

/** Fordelingen. En kategori kan trykkes på for å se butikkene i den. */
function groupList(rows, start, end) {
  const { name, dot, empty } = current();
  if (!rows.length) return `<li class="empty">${empty}</li>`;
  const dropped = droppedCounts(start, end);
  const percents = stats.shares(rows.map(r => r.sum));
  const isCategory = state.mode() !== 'saved';
  return rows.map((r, i) => {
    const content = `
      ${dot(r.key, colorOf(r, i))}
      <span class="row-main">
        <span class="row-title">${esc(name(r.key))}</span>
        <span class="row-sub">${countText(r, dropped)}</span>
      </span>
      <span class="row-end">
        <span class="row-value">${kr(r.sum)}</span>
        <span class="row-sub">${pct(percents[i] / 100)}</span>
      </span>`;
    return `<li>${isCategory
      ? `<button class="row" type="button" data-category="${r.key}">${content}</button>`
      : `<div class="row">${content}</div>`}</li>`;
  }).join('');
}

function content(entries) {
  const shown = view(entries);
  const rows = groups(entries, shown.start, shown.end);
  const { title, edit } = current();
  return `
    ${ring(rows, shown, entries)}
    ${development(entries, shown.start)}
    <section class="section" aria-labelledby="groups-title">
      <div class="section-head">
        <h2 class="section-title" id="groups-title">${title}</h2>
        <a class="link" href="${edit}">Endre</a>
      </div>
      <ul class="list">${groupList(rows, shown.start, shown.end)}</ul>
    </section>`;
}

export function render(el, params, { changed } = {}) {
  if (changed) selected = recall('start') ? new Date(recall('start')) : null;
  remember({ total: state.mode() === 'total' }); // leses i app.js når du kommer tilbake
  el.innerHTML = `
    <div class="page-head">
      <h1 class="page-title">Analyse</h1>
      ${modeSwitch({ total: true })}
    </div>
    ${segmented('period', stats.PERIODS, period, 'Periode')}
    <div data-content></div>`;
  const container = el.querySelector('[data-content]');
  draw(container);
  bindModeSwitch(el);
  bindSegmented(el, 'period', value => {
    period = value;
    selected = null;
    remember({ start: null });
    savePeriod();
    draw(container);
  });
}

function draw(container) {
  const entries = current().items();
  container.innerHTML = content(entries);
  const { start, end } = view(entries);
  bindRing(container, groups(entries, start, end));
  container.querySelectorAll('[data-category]').forEach(b => b.addEventListener('click', () =>
    openCategorySheet(b.dataset.category, stats.between(entries, start, end).filter(e => state.categoryOf(e) === b.dataset.category))));
  const select = date => {
    selected = date;
    remember({ start: date.getTime() });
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

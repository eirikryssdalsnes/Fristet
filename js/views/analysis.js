// Analyse av Droppet, Unødvendig eller Totalt: velg uke, måned eller i år. Viser fordelingen,
// og utviklingen med trend. Droppet fordeles på vaner, og kjøp på kategorier.

import * as state from '../state.js';
import * as stats from '../stats.js';
import * as receipts from '../receipts.js';
import { trendLine, canStep, periodStart, shift } from '../compare.js';
import { remember, recall } from '../nav.js';
import { esc } from '../dom.js';
import { kr, pct, plural, weekLabel, weekRange } from '../format.js';
import { CATEGORIES, countLabel } from '../categories.js';
import { habitDot, shapeDot, icon } from '../components/icons.js';
import { heroAmount } from '../components/hero-amount.js';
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
    empty: 'Ingen sparing i perioden.'
  },
  spent: {
    items: state.purchases,
    keyOf: state.categoryOf,
    name: key => CATEGORIES[key].label,
    dot: (key, color) => shapeDot(CATEGORIES[key].icon, color),
    title: 'Etter kategori',
    edit: '#/butikker',
    empty: 'Ingen unødvendige kjøp i perioden.'
  }
};
VIEWS.total = { ...VIEWS.spent, items: state.spending, empty: 'Ingen kjøp i perioden.' };
const current = () => VIEWS[state.mode()];

// Ringen viser de største hver for seg og samler resten, ellers blir den bare prikker.
const RING_PARTS = 6;
const REST_COLOR = 'var(--part-rest)';
const ownParts = rows => (rows.length > RING_PARTS ? RING_PARTS - 1 : rows.length);

/** Fargen til rad nummer i. Vaner har sin faste farge, kategoriene får farge etter størrelse. */
function colorOf(rows, i) {
  if (i >= ownParts(rows)) return REST_COLOR;
  return state.mode() === 'saved' ? state.habitColor(rows[i].key) : `var(--category-${i + 1})`;
}

/** Delene i ringen, med navn, sum, andel og farge. */
function ringParts(rows) {
  const percents = stats.shares(rows.map(r => r.sum));
  const parts = rows.map((r, i) => ({ name: current().name(r.key), sum: r.sum, percent: percents[i], color: colorOf(rows, i) }));
  const rest = parts.splice(ownParts(rows));
  if (!rest.length) return parts;
  const total = key => rest.reduce((s, p) => s + p[key], 0);
  return [...parts, { name: 'Øvrige', sum: total('sum'), percent: total('percent'), color: REST_COLOR }];
}

const groups = (items, start, end) => stats.groupBy(items, start, end, current().keyOf);
const capital = text => text.charAt(0).toUpperCase() + text.slice(1);

/** «uke 50», «november», eller «desember 2025» når det er et annet år. */
function periodName(start) {
  if (period === 'uke') return weekLabel(start).toLowerCase();
  const year = start.getFullYear();
  return monthName.format(start) + (year === new Date().getFullYear() ? '' : ` ${year}`);
}

/** Tidsrommet som vises, med teksten i midten av ringen. */
function view(now = new Date()) {
  if (canStep(period)) {
    const start = selected ?? periodStart(period, now);
    return { start, end: shift(period, start, 1), title: capital(periodName(start)), label: period === 'uke' ? weekRange(start) : '' };
  }
  const [start, end] = stats.periodRange(period, now);
  return { start, end, title: String(now.getFullYear()), label: '' };
}

// Ringen

const ringText = (top, sum, label) => `
  <span class="ring-title">${esc(top)}</span>
  <span class="ring-sum ${kr(sum).length > 9 ? 'is-long' : ''}">${heroAmount(sum)}</span>
  <span class="ring-label">${label}</span>`;

/** Et trykk på en del av ringen lyser den opp og viser den i midten. Et nytt trykk, eller midten, nullstiller. */
function bindRing(container, parts) {
  const wrap = container.querySelector('.ring-wrap');
  const center = wrap.querySelector('.ring-center');
  const whole = center.innerHTML;
  const values = parts.map(p => p.sum);
  let picked = null;
  wrap.addEventListener('click', e => {
    const box = wrap.getBoundingClientRect();
    const radius = box.width / 2;
    const hit = arcAt(values, (e.clientX - box.left) / radius - 1, (e.clientY - box.top) / radius - 1);
    picked = hit === picked ? null : hit;
    wrap.querySelectorAll('[data-arc]').forEach(arc =>
      arc.classList.toggle('is-dim', picked !== null && Number(arc.dataset.arc) !== picked));
    const part = parts[picked];
    center.innerHTML = part ? ringText(part.name, part.sum, pct(part.percent / 100)) : whole;
  });
}

function ring(parts, { title, label }) {
  const sum = parts.reduce((s, p) => s + p.sum, 0);
  return `
    <div class="ring-wrap">
      ${ringChart(parts.map(p => ({ value: p.sum, color: p.color })), { size: 264, stroke: 12 })}
      <div class="ring-center" aria-live="polite">${ringText(title, sum, label)}</div>
    </div>`;
}

// Velgeren under ringen: uke, måned og i år, med piler for å bla

const arrow = (step, name) => `<button class="round-btn" type="button" data-step="${step}">${icon(name, 20)}</button>`;

const periodControls = () => `
  <div class="period-controls">
    ${arrow(-1, 'back')}
    <div class="period-switch">${segmented('period', stats.PERIODS, period, 'Periode')}</div>
    ${arrow(1, 'chevron')}
  </div>`;

/** Pilene er skjult for «I år», og slått av når det ikke er mer å bla i. */
function updateArrows(el, entries, start) {
  const steps = canStep(period);
  const name = period === 'uke' ? 'uke' : 'måned';
  const more = {
    '-1': steps && entries.length > 0 && new Date(entries[0].at) < start,
    1: steps && start < periodStart(period, new Date())
  };
  el.querySelectorAll('[data-step]').forEach(b => {
    b.classList.toggle('is-gone', !steps);
    b.disabled = !more[b.dataset.step];
    b.setAttribute('aria-label', `${b.dataset.step === '1' ? 'Neste' : 'Forrige'} ${name}`);
  });
}

// Utvikling

/** Søylene. Den valgte perioden er uthevet, og vinduet flyttes bare når den ligger utenfor. */
function chartBuckets(entries, start, now = new Date()) {
  if (!canStep(period)) return stats.series(entries, period, now);
  const recent = stats.series(entries, period, now);
  const buckets = start < recent[0].start ? stats.series(entries, period, start) : recent;
  return buckets.map(b => ({ ...b, current: b.start.getTime() === start.getTime() }));
}

/** Søylene ligger rett på bakgrunnen. Summen for den valgte står i ringen, så den gjentas ikke her. */
function development(entries, start) {
  const buckets = chartBuckets(entries, start);
  if (!buckets.some(b => b.sum > 0)) return '';
  const mode = state.mode();
  const coverage = mode === 'saved' ? null : receipts.bankCoverage();
  const from = coverage?.from ?? (entries.length ? new Date(entries[0].at) : null);
  // I Totalt teller kjøpene også før de er gått gjennom, så der holder det at banken er hentet.
  const options = mode === 'total' && coverage ? { from, now: coverage.importedAt } : { from, bank: coverage };
  const steps = canStep(period);
  return `
    <section class="development" aria-label="Utvikling">
      ${periodBars(buckets, period, { nameOf: steps ? b => capital(periodName(b.start)) : null, trend: trendLine(buckets, options), showValue: !steps })}
    </section>`;
}

// Fordeling

/** «3 ganger», eller for kjøp: «3 kjøp». I Unødvendig også hvor ofte du lot være: «droppet 8 ganger». */
function countText(row, dropped) {
  const times = n => `${n} ${plural(n, 'gang', 'ganger')}`;
  if (state.mode() === 'saved') return times(row.count);
  // «Annet» er ulike ting i Droppet og Unødvendig, så der gir ikke sammenligningen mening.
  const count = row.key !== 'annet' && dropped.get(row.key);
  return `${countLabel(row.key, row.count)}${count ? ` · droppet ${times(count)}` : ''}`;
}

/** Hvor mange ganger du har droppet noe i hver kategori. Bare for Unødvendig. */
function droppedCounts(start, end) {
  if (state.mode() !== 'spent') return new Map();
  return new Map(stats.groupBy(state.entries(), start, end, state.categoryOf).map(r => [r.key, r.count]));
}

/** Fordelingen. En kategori kan trykkes på for å se butikkene i den. */
function groupList(rows, start, end) {
  const { name, dot } = current();
  const dropped = droppedCounts(start, end);
  const percents = stats.shares(rows.map(r => r.sum));
  const isCategory = state.mode() !== 'saved';
  return rows.map((r, i) => {
    const content = `
      ${dot(r.key, colorOf(rows, i))}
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

function distribution(rows, { start, end }) {
  const { title, edit, empty } = current();
  if (!rows.length) return `<p class="empty">${empty}</p>`;
  return `
    <section class="section" aria-labelledby="groups-title">
      <div class="section-head">
        <h2 class="section-title" id="groups-title">${title}</h2>
        <a class="link" href="${edit}">Endre</a>
      </div>
      <ul class="list">${groupList(rows, start, end)}</ul>
    </section>`;
}

export function render(el, params, { changed } = {}) {
  if (changed) selected = recall('start') ? new Date(recall('start')) : null;
  remember({ total: state.mode() === 'total' }); // leses i app.js når du kommer tilbake
  el.innerHTML = `
    <div class="topbar">${modeSwitch({ total: true })}</div>
    <h1 class="visually-hidden">Analyse</h1>
    <div data-ring></div>
    ${periodControls()}
    <div data-details></div>
    <a class="row receipt-card" href="#/historikk">
      <span class="icon-dot icon-dot-accent">${icon('clock', 22)}</span>
      <span class="row-main"><span class="row-title">Historikk</span></span>
      <span class="row-chevron">${icon('chevron', 20)}</span>
    </a>`;
  draw(el);
  bindModeSwitch(el);
  bindSegmented(el, 'period', value => {
    period = value;
    selected = null;
    remember({ start: null });
    savePeriod();
    draw(el);
  });
  el.querySelectorAll('[data-step]').forEach(b => b.addEventListener('click', () => {
    select(el, shift(period, view().start, Number(b.dataset.step)));
    if (b.disabled) el.querySelector('[data-step]:not(:disabled)')?.focus({ preventScroll: true });
  }));
}

function select(el, date) {
  selected = date;
  remember({ start: date.getTime() });
  draw(el);
}

/** Tegner alt som avhenger av perioden. Velgerne blir stående, så markeringen kan gli. */
function draw(el) {
  const entries = current().items();
  const shown = view();
  const { start, end } = shown;
  const rows = groups(entries, start, end);
  const parts = ringParts(rows);
  el.querySelector('[data-ring]').innerHTML = ring(parts, shown);
  updateArrows(el, entries, start);
  el.querySelector('[data-details]').innerHTML = development(entries, start) + distribution(rows, shown);

  bindRing(el, parts);
  el.querySelectorAll('[data-category]').forEach(b => b.addEventListener('click', () =>
    openCategorySheet(b.dataset.category, stats.between(entries, start, end).filter(e => state.categoryOf(e) === b.dataset.category))));
  const buckets = chartBuckets(entries, start);
  el.querySelectorAll('[data-bar]').forEach(b => b.addEventListener('click', () => {
    select(el, buckets[Number(b.dataset.bar)].start);
    el.querySelector(`[data-bar="${b.dataset.bar}"]`)?.focus({ preventScroll: true });
  }));
}

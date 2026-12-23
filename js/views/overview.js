// Oversikt: velg uke, måned, år eller alt. Viser fordelingen, utviklingen og
// hvordan perioden ligger an mot de forrige.

import * as state from '../state.js';
import * as stats from '../stats.js';
import * as receipts from '../receipts.js';
import { compare, canCompare, periodStart, shift } from '../compare.js';
import { esc } from '../dom.js';
import { kr, krSigned, pct, plural, weekLabel, weekRange, shortDate, weekday } from '../format.js';
import { habitDot, icon } from '../components/icons.js';
import { ringChart, arcAt } from '../components/ring.js';
import { periodBars } from '../components/period-bars.js';
import { segmented, bindSegmented } from '../components/segmented.js';
import { modeSwitch, bindModeSwitch } from '../components/mode-switch.js';

const PERIOD_KEY = 'fristet.period';
const MAX_FRACTION = 10; // prosenten sier lite når forrige periode var nesten null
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
const unit = n => (period === 'uke' ? plural(n, 'uke', 'uker') : plural(n, 'måned', 'måneder'));

/** «uke 50», «november», eller «desember 2025» når det er et annet år. */
function periodName(start) {
  if (period === 'uke') return weekLabel(start).toLowerCase();
  const year = start.getFullYear();
  return monthName.format(start) + (year === new Date().getFullYear() ? '' : ` ${year}`);
}

/** Tidsrommet som vises, med teksten i midten av ringen. */
function view(entries, now = new Date()) {
  if (canCompare(period)) {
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
  <span class="ring-sum">${kr(sum)}</span>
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
  const steps = canCompare(period);
  const before = steps && entries.length > 0 && new Date(entries[0].at) < start;
  const after = steps && start < periodStart(period, new Date());
  const name = unit(1);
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

function compareRow(title, sub, value, valueSub) {
  return `
    <li class="row">
      <span class="row-main"><span class="row-title">${title}</span><span class="row-sub">${sub}</span></span>
      <span class="row-end"><span class="row-value">${value}</span>${valueSub ? `<span class="row-sub">${valueSub}</span>` : ''}</span>
    </li>`;
}

const diffText = diff => (diff === 0 ? 'Likt' : krSigned(diff));

function fractionText({ diff, fraction }) {
  if (!diff || fraction === null || Math.abs(fraction) > MAX_FRACTION) return '';
  return `${diff < 0 ? '−' : '+'}${pct(Math.abs(fraction))}`;
}

function messageRow(text, link) {
  return link
    ? `<li><a class="row" href="${link}"><span class="row-main compare-note">${text}</span><span class="row-chevron">${icon('chevron', 18)}</span></a></li>`
    : `<li class="row"><span class="row-main compare-note">${text}</span></li>`;
}

/** Hvorfor en periode ikke kan sammenlignes, og hva du kan gjøre med det. */
function problemRow(reason, start) {
  const name = capital(periodName(start));
  if (reason === 'unreviewed') {
    return messageRow(`${name} har kjøp du ikke har gått gjennom`, `#/kvittering/${receipts.firstNewWeek(start, shift(period, start, 1))}`);
  }
  if (reason === 'import' || reason === 'gap') return messageRow(`${name} mangler kjøp fra Nordea`, '#/kvittering');
  if (isSpentMode() && receipts.bankCoverage()) return messageRow('Importer eldre kjøp for å sammenligne', '#/kvittering');
  return messageRow(`Sammenligningen kommer når du har en hel ${unit(1)} å måle mot`);
}

function trendRow({ trend, trendReady, trendCount }) {
  if (!trendReady) return '';
  const sub = `Siste ${trendCount} hele ${unit(trendCount)}`;
  if (!trend) return compareRow('Trend', sub, 'Ingen tydelig', '');
  const perPeriod = Math.round(Math.abs(trend.slope) / 100) * 100;
  return compareRow('Trend', sub, trend.slope < 0 ? 'Nedover' : 'Oppover', `ca. ${kr(perPeriod)} per ${unit(1)}`);
}

function compareRows(result) {
  if (result.problem) return problemRow(result.problem, result.start);
  const { previous, average, complete, lastDay } = result;
  // En periode som ikke er over, måles til og med samme dag i den forrige.
  const until = complete ? '' : ` til og med ${period === 'uke' ? weekday(lastDay) : `${lastDay.getDate()}.`}`;
  const first = previous.problem
    ? problemRow(previous.problem, previous.start)
    : compareRow(`Mot ${periodName(previous.start)}`, `${kr(previous.sum)}${until}`, diffText(previous.diff), fractionText(previous));
  const mean = average
    ? compareRow('Mot snittet', `${kr(average.sum)} ${complete ? 'over' : 'til samme dag ·'} ${average.count} ${unit(average.count)}`, diffText(average.diff), fractionText(average))
    : '';
  return first + mean + trendRow(result);
}

/** Søylene. Den valgte perioden er uthevet, og vinduet flyttes bare når den ligger utenfor. */
function chartBuckets(entries, start, now = new Date()) {
  if (!canCompare(period)) return stats.series(entries, period, now);
  const recent = stats.series(entries, period, now);
  const buckets = start < recent[0].start ? stats.series(entries, period, start) : recent;
  return buckets.map(b => ({ ...b, current: b.start.getTime() === start.getTime() }));
}

function development(entries, start) {
  const buckets = chartBuckets(entries, start);
  const comparable = canCompare(period);
  const result = comparable && compare(entries, period, start, { bank: isSpentMode() ? receipts.bankCoverage() : null });
  let trend = null;
  if (result?.trend) {
    const at = buckets.findIndex(b => b.current);
    const from = Math.max(0, at + result.trend.from);
    const to = result.complete ? at : at - 1;
    if (to > from) trend = { from, to, at: i => result.trend.at(i - at) };
  }
  return `
    <section class="section" aria-labelledby="development-title">
      <div class="section-head">
        <h2 class="section-title" id="development-title">Utvikling</h2>
        <a class="link" href="#/historikk">Historikk</a>
      </div>
      <div class="development">
        ${periodBars(buckets, period, { nameOf: comparable ? b => capital(periodName(b.start)) : null, trend })}
        ${result ? `<ul class="compare">${compareRows(result)}</ul>` : ''}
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

// Én uke: søylegraf per dag og alle registreringer, som kan endres eller slettes.

import * as state from '../state.js';
import * as stats from '../stats.js';
import { esc } from '../dom.js';
import { kr, krInput, parseKr, weekLabel, weekRange, dayHeading, clock, parseDateKey } from '../format.js';
import { weekBars } from '../components/bars.js';
import { habitIcon, icon } from '../components/icons.js';
import { openSheet } from '../components/sheet.js';
import { showToast } from '../components/toast.js';

function openEntryEditor(entry) {
  const habit = state.habit(entry.habitId);
  const name = habit ? habit.name : 'Ukjent vane';
  openSheet({
    title: name,
    body: `
      <form novalidate>
        <p class="sheet-meta">${dayHeading(new Date(entry.at))} kl. ${clock(new Date(entry.at))}</p>
        <label class="field">
          <span class="field-label">Beløp</span>
          <span class="input-amount">
            <input class="input" name="amount" type="text" inputmode="decimal" autocomplete="off" value="${krInput(entry.amount)}">
          </span>
        </label>
        <label class="field">
          <span class="field-label">Notat</span>
          <input class="input" name="note" type="text" maxlength="80" autocomplete="off" value="${esc(entry.note || '')}" placeholder="Valgfritt">
        </label>
        <p class="field-error" data-error></p>
        <div class="sheet-actions">
          <button class="btn btn-block" type="submit">Lagre</button>
          <button class="btn btn-block btn-danger" type="button" data-delete>Slett registrering</button>
        </div>
      </form>`,
    onMount(el, close) {
      const form = el.querySelector('form');
      form.addEventListener('submit', async e => {
        e.preventDefault();
        const amount = parseKr(form.elements.namedItem('amount').value);
        const note = form.elements.namedItem('note').value.trim() || null;
        if (!amount) {
          el.querySelector('[data-error]').textContent = 'Skriv et beløp, for eksempel 45 eller 45,50.';
          return;
        }
        try {
          await state.updateEntry(entry.id, { amount, note });
          close();
        } catch {
          el.querySelector('[data-error]').textContent = 'Kunne ikke lagre. Prøv igjen.';
        }
      });
      el.querySelector('[data-delete]').addEventListener('click', async () => {
        close();
        try {
          await state.removeEntry(entry.id);
          showToast(`${name} er slettet`, { action: 'Angre', onAction: () => state.restoreEntry(entry.id) });
        } catch {
          showToast('Kunne ikke slette. Prøv igjen.');
        }
      });
    }
  });
}

function entryRow(entry) {
  const habit = state.habit(entry.habitId);
  const at = new Date(entry.at);
  const sub = [clock(at), entry.note].filter(Boolean).map(esc).join(' · ');
  return `
    <li>
      <button class="row" type="button" data-entry="${entry.id}">
        <span class="row-icon">${habitIcon(habit?.icon, 20)}</span>
        <span class="row-main">
          <span class="row-title">${esc(habit ? habit.name : 'Ukjent vane')}</span>
          <span class="row-sub">${sub}</span>
        </span>
        <span class="row-value">${kr(entry.amount)}</span>
      </button>
    </li>`;
}

export function render(el, [key]) {
  const monday = stats.startOfWeek(parseDateKey(key) || new Date());
  const end = stats.addDays(monday, 7);
  const entries = stats.between(state.entries(), monday, end).reverse(); // nyeste først
  const [week] = stats.weeks(entries, monday);
  const max = Math.max(0, ...week.days);
  const today = new Date();
  const todayIndex = today >= monday && today < end ? (today.getDay() + 6) % 7 : -1;

  // Grupper registreringene per dag, nyeste dag først.
  const days = [];
  for (const entry of entries) {
    const d = new Date(entry.at);
    const dayKey = d.toDateString();
    let day = days[days.length - 1];
    if (!day || day.key !== dayKey) {
      day = { key: dayKey, date: d, total: 0, entries: [] };
      days.push(day);
    }
    day.total += entry.amount;
    day.entries.push(entry);
  }

  el.innerHTML = `
    <div class="page-head page-head-back">
      <a class="icon-btn" href="#/historikk" aria-label="Tilbake til historikk">${icon('back', 24)}</a>
    </div>
    <header class="week-head">
      <h1 class="page-title">${weekLabel(monday)}</h1>
      <p class="week-meta">${weekRange(monday)}</p>
      <p class="week-total num">${kr(week.total)}</p>
    </header>
    <div class="card card-pad week-chart">
      ${weekBars(week.days, max, { width: 310, height: 120, labels: true, highlight: todayIndex })}
    </div>
    ${days.length ? days.map(day => `
      <section class="section">
        <div class="day-head">
          <h2 class="section-title">${dayHeading(day.date)}</h2>
          <span class="day-total num">${kr(day.total)}</span>
        </div>
        <ul class="list list-icons">${day.entries.map(entryRow).join('')}</ul>
      </section>`).join('') : '<p class="empty">Ingen registreringer denne uka.</p>'}`;

  el.querySelectorAll('[data-entry]').forEach(button => {
    button.addEventListener('click', () => {
      const entry = state.entries().find(e => e.id === button.dataset.entry);
      if (entry) openEntryEditor(entry);
    });
  });
}

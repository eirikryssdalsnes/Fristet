// Innstillinger: vaner (legg til, endre, sorter, arkiver) og lagring.

import * as state from '../state.js';
import { esc } from '../dom.js';
import { kr, int, plural } from '../format.js';
import { VERSION } from '../version.js';
import { habitDot, icon } from '../components/icons.js';
import { openHabitEditor } from '../components/habit-editor.js';

let persisted = null; // svar fra navigator.storage.persisted(), hentes én gang

function habitRows(habits) {
  return habits.map((h, i) => `
    <li class="habit-row">
      <button class="row" type="button" data-edit="${h.id}">
        ${habitDot(h.icon, state.habitColor(h.id))}
        <span class="row-main">
          <span class="row-title">${esc(h.name)}</span>
          <span class="row-sub num">${kr(h.amount)}</span>
        </span>
      </button>
      <span class="habit-sort">
        <button class="round-btn round-btn-quiet" type="button" data-move="${h.id}" data-dir="-1" aria-label="Flytt ${esc(h.name)} opp" ${i === 0 ? 'disabled' : ''}>${icon('up', 20)}</button>
        <button class="round-btn round-btn-quiet" type="button" data-move="${h.id}" data-dir="1" aria-label="Flytt ${esc(h.name)} ned" ${i === habits.length - 1 ? 'disabled' : ''}>${icon('down', 20)}</button>
      </span>
    </li>`).join('');
}

function archivedRows(habits) {
  return habits.map(h => `
    <li>
      <div class="row">
        ${habitDot(h.icon, state.habitColor(h.id))}
        <span class="row-main"><span class="row-title">${esc(h.name)}</span></span>
        <button class="link" type="button" data-restore="${h.id}">Gjenopprett</button>
      </div>
    </li>`).join('');
}

function storageText() {
  if (persisted === true) return 'Varig lagring er slått på.';
  if (persisted === false) return 'iOS kan rydde bort dataene hvis telefonen går tom for plass. Legg appen på hjemskjermen for best beskyttelse.';
  return '';
}

export function render(el) {
  const habits = state.habits();
  const archived = state.archivedHabits();
  const count = state.allEntries().length;

  el.innerHTML = `
    <div class="topbar">
      <a class="round-btn" href="#/" aria-label="Tilbake til hjem">${icon('back', 22)}</a>
    </div>
    <div class="page-head" style="margin-top: var(--s-3)"><h1 class="page-title">Innstillinger</h1></div>

    <section aria-labelledby="habits-title">
      <div class="section-head"><h2 class="section-title" id="habits-title">Vaner</h2></div>
      <ul class="list">
        ${habitRows(habits)}
        <li>
          <button class="row row-add" type="button" data-new-habit>
            <span class="icon-dot icon-dot-accent">${icon('plus', 22)}</span>
            <span class="row-main"><span class="row-title">Ny vane</span></span>
          </button>
        </li>
      </ul>
      <p class="hint list-hint">Hjem viser de tre du logger oftest. Resten ligger under «Annet».</p>
    </section>

    ${archived.length ? `
      <section class="section" aria-labelledby="archived-title">
        <div class="section-head"><h2 class="section-title" id="archived-title">Arkiverte vaner</h2></div>
        <ul class="list">${archivedRows(archived)}</ul>
        <p class="hint list-hint">Arkiverte vaner vises ikke på hjemskjermen, men sparingen teller fortsatt.</p>
      </section>` : ''}

    <section class="section" aria-labelledby="bank-title">
      <div class="section-head"><h2 class="section-title" id="bank-title">Bank</h2></div>
      <ul class="list">
        <li>
          <a class="row" href="#/butikker">
            <span class="icon-dot">${icon('store', 22)}</span>
            <span class="row-main">
              <span class="row-title">Butikker</span>
              <span class="row-sub">Hva som markeres som unødvendig</span>
            </span>
            <span class="row-chevron">${icon('chevron', 18)}</span>
          </a>
        </li>
      </ul>
    </section>

    <section class="section" aria-labelledby="data-title">
      <div class="section-head"><h2 class="section-title" id="data-title">Data</h2></div>
      <div class="card-pad">
        <p class="num">${int(count)} ${plural(count, 'registrering', 'registreringer')}</p>
        <p class="hint">Dataene ligger bare på denne enheten. ${storageText()}</p>
      </div>
    </section>

    <p class="about">Fristet ${VERSION}</p>`;

  el.querySelectorAll('[data-edit]').forEach(b =>
    b.addEventListener('click', () => openHabitEditor(state.habit(b.dataset.edit))));
  el.querySelectorAll('[data-move]').forEach(b =>
    b.addEventListener('click', () => state.moveHabit(b.dataset.move, Number(b.dataset.dir))));
  el.querySelectorAll('[data-restore]').forEach(b =>
    b.addEventListener('click', () => state.archiveHabit(b.dataset.restore, false)));
  el.querySelector('[data-new-habit]').addEventListener('click', () => openHabitEditor());

  if (persisted === null && navigator.storage?.persisted) {
    navigator.storage.persisted().then(value => {
      persisted = value;
      if (location.hash.startsWith('#/innstillinger')) render(el);
    });
  }
}

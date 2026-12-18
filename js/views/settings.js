// Innstillinger: vaner (legg til, endre, sorter, arkiver), tema og lagring.

import * as state from '../state.js';
import * as theme from '../theme.js';
import { esc } from '../dom.js';
import { kr, int, plural } from '../format.js';
import { VERSION } from '../version.js';
import { habitIcon, icon } from '../components/icons.js';
import { openHabitEditor } from '../components/habit-editor.js';
import { segmented, bindSegmented } from '../components/segmented.js';

const THEMES = [
  { key: 'system', label: 'System' },
  { key: 'light', label: 'Lys' },
  { key: 'dark', label: 'Mørk' }
];

let persisted = null; // svar fra navigator.storage.persisted(), hentes én gang

function habitRows(habits) {
  return habits.map((h, i) => `
    <li class="habit-row">
      <button class="row" type="button" data-edit="${h.id}">
        <span class="row-icon">${habitIcon(h.icon, 20)}</span>
        <span class="row-main">
          <span class="row-title">${esc(h.name)}</span>
          <span class="row-sub num">${kr(h.amount)}</span>
        </span>
      </button>
      <span class="habit-sort">
        <button class="icon-btn" type="button" data-move="${h.id}" data-dir="-1" aria-label="Flytt ${esc(h.name)} opp" ${i === 0 ? 'disabled' : ''}>${icon('up', 20)}</button>
        <button class="icon-btn" type="button" data-move="${h.id}" data-dir="1" aria-label="Flytt ${esc(h.name)} ned" ${i === habits.length - 1 ? 'disabled' : ''}>${icon('down', 20)}</button>
      </span>
    </li>`).join('');
}

function archivedRows(habits) {
  return habits.map(h => `
    <li>
      <div class="row">
        <span class="row-icon">${habitIcon(h.icon, 20)}</span>
        <span class="row-main"><span class="row-title">${esc(h.name)}</span></span>
        <button class="link-btn" type="button" data-restore="${h.id}">Gjenopprett</button>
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
  const count = state.entries().length;

  el.innerHTML = `
    <div class="page-head"><h1 class="page-title">Innstillinger</h1></div>

    <section class="section" aria-labelledby="habits-title">
      <h2 class="section-title" id="habits-title">Vaner</h2>
      <ul class="list list-icons">
        ${habitRows(habits)}
        <li>
          <button class="row row-add" type="button" data-new-habit>
            <span class="row-icon row-icon-accent">${icon('plus', 20)}</span>
            <span class="row-main"><span class="row-title">Ny vane</span></span>
          </button>
        </li>
      </ul>
      <p class="hint list-hint">Trykk på en vane for å endre navn, beløp eller ikon.</p>
    </section>

    ${archived.length ? `
      <section class="section" aria-labelledby="archived-title">
        <h2 class="section-title" id="archived-title">Arkiverte vaner</h2>
        <ul class="list list-icons">${archivedRows(archived)}</ul>
        <p class="hint list-hint">Arkiverte vaner vises ikke på hjemskjermen, men sparingen teller fortsatt.</p>
      </section>` : ''}

    <section class="section" aria-labelledby="theme-title">
      <h2 class="section-title" id="theme-title">Utseende</h2>
      ${segmented('theme', THEMES, theme.getMode(), 'Tema')}
    </section>

    <section class="section" aria-labelledby="data-title">
      <h2 class="section-title" id="data-title">Data</h2>
      <div class="card card-pad">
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
  bindSegmented(el, 'theme', mode => { theme.setMode(mode); render(el); });

  if (persisted === null && navigator.storage?.persisted) {
    navigator.storage.persisted().then(value => {
      persisted = value;
      if (location.hash.startsWith('#/innstillinger')) render(el);
    });
  }
}

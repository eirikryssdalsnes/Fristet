// Innstillinger: vaner (legg til, endre, sorter, arkiver), bruker og lagring.

import * as state from '../state.js';
import { esc } from '../dom.js';
import { kr, int, plural, clock, shortDate, dateKey } from '../format.js';
import { VERSION } from '../version.js';
import { habitDot, icon } from '../components/icons.js';
import { openHabitEditor } from '../components/habit-editor.js';
import { openSignUp, openLogin, openProfile } from '../components/account-sheets.js';
import { avatar } from '../components/avatar.js';
import * as sync from '../sync/sync.js';
import * as push from '../sync/push.js';
import { showToast } from '../components/toast.js';

let reminder = false; // om mandagsvarselet er på. Leses når skjermen åpnes.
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

/** Hvordan det står til med lagringen på brukeren. */
function savedText({ phase, syncedAt, waiting }) {
  const left = waiting ? ` ${int(waiting)} ${plural(waiting, 'endring', 'endringer')} venter.` : '';
  if (phase === 'syncing') return 'Lagrer …';
  if (phase === 'offline') return `Får ikke kontakt.${left}`;
  if (phase === 'error') return `Siste lagring feilet.${left}`;
  if (!syncedAt) return 'Ikke lagret på brukeren ennå.';
  const date = new Date(syncedAt);
  const day = dateKey(date) === dateKey(new Date()) ? '' : `${shortDate(date)} `;
  return `Sist lagret på brukeren ${day}kl. ${clock(date)}.`;
}

/** Øverst: hvem du er, eller hvordan du får en bruker. */
function accountCard(account) {
  if (!account) {
    return `
      <div class="card-pad account-card">
        <h2 class="section-title">Lag en bruker</h2>
        <p>Da har du alt med deg hvis du bytter eller mister telefonen.</p>
        <button class="btn btn-block" type="button" data-signup>Registrer deg</button>
        <button class="btn btn-block btn-quiet" type="button" data-login>Logg inn</button>
      </div>`;
  }
  const { profile, email, expired } = account;
  const sub = expired ? 'Logg inn på nytt' : profile ? email : 'Legg til navn og avatar';
  return `
    <ul class="list">
      <li>
        <button class="row" type="button" ${expired ? 'data-login' : 'data-profile'}>
          ${avatar(profile, 26)}
          <span class="row-main">
            <span class="row-title">${esc(profile?.firstName ?? email ?? 'Bruker')}</span>
            <span class="row-sub">${esc(sub)}</span>
          </span>
          <span class="row-chevron">${icon('chevron', 18)}</span>
        </button>
      </li>
    </ul>`;
}

/** Bryteren for mandagsvarselet. Vises bare når du er logget inn og telefonen støtter det. */
function reminderRow(status) {
  if (!status.signedIn || !push.isSupported()) return '';
  const blocked = push.isBlocked();
  return `
    <li>
      <button class="row" type="button" role="switch" aria-checked="${reminder && !blocked}" data-reminder>
        <span class="icon-dot">${icon('bell', 22)}</span>
        <span class="row-main">
          <span class="row-title">Varsel på mandager</span>
          <span class="row-sub">${blocked ? 'Varsler er av på telefonen' : 'Når kvitteringen er klar'}</span>
        </span>
        <span class="switch" aria-hidden="true"></span>
      </button>
    </li>`;
}

async function onReminder(button) {
  if (push.isBlocked()) {
    showToast('Slå på varsler for Fristet i innstillingene på telefonen først.');
    return;
  }
  const on = !reminder;
  button.disabled = true;
  button.setAttribute('aria-checked', String(on));
  try {
    reminder = Boolean(await sync.setReminder(on)) && on;
    if (reminder) showToast('Du får varsel mandag kl. 17');
  } catch {
    showToast('Varselet ble ikke endret. Sjekk nettet og prøv igjen.');
  } finally {
    button.disabled = false;
    button.setAttribute('aria-checked', String(reminder));
  }
}

/** Varselet kan være slått av utenfor appen, så bryteren følger det telefonen sier. */
async function readReminder(el) {
  reminder = await push.isOn().catch(() => false);
  el.querySelector('[data-reminder]:not(:disabled)')?.setAttribute('aria-checked', String(reminder && !push.isBlocked()));
}

function storageText() {
  if (persisted === true) return 'Varig lagring er slått på.';
  if (persisted === false) return 'iOS kan rydde bort dataene hvis telefonen går tom for plass. Legg appen på hjemskjermen for best beskyttelse.';
  return '';
}

export function render(el, params, { changed } = {}) {
  const habits = state.habits();
  const archived = state.archivedHabits();
  const count = state.allEntries().length;
  const status = sync.getStatus();

  el.innerHTML = `
    <div class="topbar">
      <a class="round-btn" href="#/" aria-label="Tilbake til Oversikt">${icon('back', 22)}</a>
    </div>
    <div class="page-head" style="margin-top: var(--s-3)"><h1 class="page-title">Innstillinger</h1></div>

    ${accountCard(sync.account())}

    <section class="section" aria-labelledby="habits-title">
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
      <p class="hint list-hint">Oversikt viser de tre du logger oftest. Resten ligger under «Annet».</p>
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
        ${reminderRow(status)}
      </ul>
    </section>

    <section class="section" aria-labelledby="data-title">
      <div class="section-head"><h2 class="section-title" id="data-title">Data</h2></div>
      <div class="card-pad">
        <p class="num">${int(count)} ${plural(count, 'registrering', 'registreringer')}</p>
        <p class="hint">${status.signedIn ? savedText(status) : 'Bare lagret på denne telefonen.'} ${storageText()}</p>
      </div>
    </section>

    <p class="about">Fristet ${VERSION}</p>`;

  el.querySelectorAll('[data-edit]').forEach(b =>
    b.addEventListener('click', () => openHabitEditor(state.habit(b.dataset.edit))));
  el.querySelectorAll('[data-move]').forEach(b =>
    b.addEventListener('click', () => state.moveHabit(b.dataset.move, Number(b.dataset.dir))));
  el.querySelectorAll('[data-restore]').forEach(b =>
    b.addEventListener('click', () => state.archiveHabit(b.dataset.restore, false)));
  el.querySelector('[data-signup]')?.addEventListener('click', openSignUp);
  el.querySelector('[data-login]')?.addEventListener('click', openLogin);
  el.querySelector('[data-profile]')?.addEventListener('click', openProfile);
  const switchEl = el.querySelector('[data-reminder]');
  switchEl?.addEventListener('click', () => onReminder(switchEl));
  if (changed) readReminder(el);
  el.querySelector('[data-new-habit]').addEventListener('click', () => openHabitEditor());

  if (persisted === null && navigator.storage?.persisted) {
    navigator.storage.persisted().then(value => {
      persisted = value;
      if (location.hash.startsWith('#/innstillinger')) render(el);
    });
  }
}

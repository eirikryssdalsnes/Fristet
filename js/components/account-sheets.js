// Arkene for brukeren: registrering, innlogging og profil.

import * as state from '../state.js';
import * as sync from '../sync/sync.js';
import { esc } from '../dom.js';
import { dateKey, parseDateKey } from '../format.js';
import { AVATARS, avatarPicker, bindAvatarPicker } from './avatar.js';
import { picker, bindPickers } from './picker.js';
import { openSheet } from './sheet.js';
import { showToast } from './toast.js';

const MIN_PASSWORD = 8;
const OLDEST = '1900-01-01';

const ERRORS = {
  signup_disabled: 'Registreringen er ikke åpnet ennå.',
  user_already_exists: 'E-posten er i bruk. Logg inn i stedet.',
  email_exists: 'E-posten er i bruk. Logg inn i stedet.',
  weak_password: 'Passordet er for enkelt. Prøv et lengre.',
  email_address_invalid: 'E-postadressen kan ikke brukes.',
  validation_failed: 'E-postadressen er ikke gyldig.',
  email_address_not_authorized: 'Appen kan ikke sende e-post til denne adressen ennå.',
  over_email_send_rate_limit: 'For mange har registrert seg akkurat nå. Prøv igjen om en time.',
  email_not_confirmed: 'Bekreft e-posten først. Du har fått en lenke.',
  invalid_credentials: 'Feil e-post eller passord.'
};

function errorText({ status, code }) {
  if (ERRORS[code]) return ERRORS[code];
  if (status === 0) return 'Får ikke kontakt. Sjekk nettet og prøv igjen.';
  if (status === 400) return 'Feil e-post eller passord.';
  if (status === 429) return 'For mange forsøk. Vent litt og prøv igjen.';
  return 'Det virker ikke nå. Prøv igjen senere.';
}

// Felt

const profileFields = profile => `
  ${avatarPicker(profile?.avatar ?? Object.keys(AVATARS)[0])}
  <div class="field-row">
    <label class="field">
      <span class="field-label">Fornavn</span>
      <input class="input" name="firstName" type="text" maxlength="40" autocomplete="given-name" value="${esc(profile?.firstName)}">
    </label>
    <label class="field">
      <span class="field-label">Etternavn</span>
      <input class="input" name="lastName" type="text" maxlength="60" autocomplete="family-name" value="${esc(profile?.lastName)}">
    </label>
  </div>
  ${picker({
    kind: 'date', name: 'birthDate', label: 'Fødselsdato', value: profile?.birthDate ?? '',
    min: OLDEST, max: dateKey(new Date()), start: '2000-01-01', placeholder: 'Velg dato'
  })}`;

const loginFields = passwordType => `
  <label class="field">
    <span class="field-label">E-post</span>
    <input class="input" name="email" type="email" inputmode="email" autocomplete="username" autocapitalize="none" spellcheck="false">
  </label>
  <label class="field">
    <span class="field-label">Passord</span>
    <input class="input" name="password" type="password" autocomplete="${passwordType}" ${passwordType === 'new-password' ? `placeholder="Minst ${MIN_PASSWORD} tegn"` : ''}>
  </label>`;

/** Leser profilen fra skjemaet. Kaster en Error med teksten som skal vises når noe mangler. */
function readProfile(field) {
  const profile = {
    avatar: field('avatar').value,
    firstName: field('firstName').value.trim(),
    lastName: field('lastName').value.trim(),
    birthDate: field('birthDate').value
  };
  if (!profile.firstName || !profile.lastName) throw new Error('Skriv fornavn og etternavn.');
  if (!parseDateKey(profile.birthDate) || profile.birthDate < OLDEST || profile.birthDate > dateKey(new Date())) {
    throw new Error('Velg fødselsdatoen din.');
  }
  return profile;
}

/** Kobler skjemaet til submit(field). Kaster den, vises feilen, og knappen kan brukes igjen. */
function bindForm(el, submit) {
  const form = el.querySelector('form');
  const button = form.querySelector('[type="submit"]');
  const error = form.querySelector('[data-error]');
  const field = name => form.elements.namedItem(name);
  bindPickers(form);
  form.addEventListener('input', () => { error.textContent = ''; });
  form.addEventListener('submit', async e => {
    e.preventDefault();
    button.disabled = true;
    error.textContent = '';
    try {
      await submit(field, button);
    } catch (err) {
      error.textContent = 'status' in err ? errorText(err) : err.message;
    } finally {
      button.disabled = false;
    }
  });
  return { field, showError: text => { error.textContent = text; } };
}

const actions = (submit, other = '') => `
  <p class="field-error" data-error role="alert"></p>
  <div class="sheet-actions">
    <button class="btn btn-block" type="submit">${submit}</button>
    ${other}
  </div>`;

function greet() {
  const name = state.profile()?.firstName;
  showToast(name ? `Hei, ${name}` : 'Du er logget inn');
}

const BORROWED = 'Dataene på denne telefonen hører til en annen bruker. Går du videre, kopieres de til denne.';

/**
 * Kobler telefonen til brukeren. Har den data fra en annen bruker, må man bekrefte først.
 * @param {{ session: object | null }} asked  husker økten mellom de to trykkene
 */
async function connect(session, profile, asked, button, close) {
  if (!asked.session && await sync.belongsToOther(session.userId)) {
    asked.session = session;
    button.textContent = 'Kopier og fortsett';
    throw new Error(BORROWED);
  }
  close();
  await sync.connect(session, profile);
  greet();
}

// Arkene

export function openSignUp() {
  openSheet({
    title: 'Registrer deg',
    body: `
      <form novalidate>
        ${profileFields(null)}
        ${loginFields('new-password')}
        ${actions('Registrer deg', '<button class="btn btn-block btn-quiet" type="button" data-other>Jeg har bruker</button>')}
      </form>`,
    onMount(el, close) {
      const asked = { session: null };
      const { showError } = bindForm(el, async (field, button) => {
        const profile = readProfile(field);
        const email = field('email').value.trim();
        const password = field('password').value;
        if (!/^\S+@\S+\.\S+$/.test(email)) throw new Error('Skriv e-postadressen din.');
        if (password.length < MIN_PASSWORD) throw new Error(`Passordet må ha minst ${MIN_PASSWORD} tegn.`);
        const session = asked.session ?? await sync.register(email, password, profile);
        if (!session) {
          close();
          showToast(`Bekreft e-posten vi har sendt til ${email}, og logg inn.`, { duration: 10000 });
          return;
        }
        await connect(session, profile, asked, button, close);
      });
      bindAvatarPicker(el, showError);
      el.querySelector('[data-other]').addEventListener('click', () => { close(); openLogin(); });
    }
  });
}

export function openLogin() {
  openSheet({
    title: 'Logg inn',
    body: `<form novalidate>${loginFields('current-password')}${actions('Logg inn')}</form>`,
    onMount(el, close) {
      const asked = { session: null };
      const { field } = bindForm(el, async (_, button) => {
        const email = field('email').value.trim();
        const password = field('password').value;
        if (!email || !password) throw new Error('Skriv e-post og passord.');
        const session = asked.session ?? await sync.authenticate(email, password);
        await connect(session, null, asked, button, close);
      });
      // En annen e-post er en annen bruker, så bekreftelsen gjelder ikke lenger.
      el.querySelector('form').addEventListener('input', () => {
        asked.session = null;
        el.querySelector('[type="submit"]').textContent = 'Logg inn';
      });
      field('email').value = sync.account()?.email ?? '';
    }
  });
}

export function openProfile() {
  const { profile, email } = sync.account();
  openSheet({
    title: profile?.firstName ?? 'Profil',
    body: `
      <p class="sheet-meta">${esc(email)}</p>
      <form novalidate>
        ${profileFields(profile)}
        ${actions('Lagre', '<button class="btn btn-block btn-danger" type="button" data-logout>Logg ut</button>')}
      </form>`,
    onMount(el, close) {
      const { showError } = bindForm(el, async field => {
        const next = readProfile(field);
        await state.saveProfile(next).catch(() => { throw new Error('Kunne ikke lagre. Prøv igjen.'); });
        close();
      });
      bindAvatarPicker(el, showError);
      el.querySelector('[data-logout]').addEventListener('click', async () => {
        close();
        await sync.signOut();
        showToast('Du er logget ut. Alt ligger fortsatt på telefonen.');
      });
    }
  });
}

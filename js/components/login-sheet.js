// Arket der man logger inn for å synkronisere.

import { openSheet } from './sheet.js';
import { showToast } from './toast.js';
import * as sync from '../sync/sync.js';

const BODY = `
  <form novalidate>
    <label class="field">
      <span class="field-label">E-post</span>
      <input class="input" name="email" type="email" inputmode="email" autocomplete="username" autocapitalize="none" spellcheck="false" autofocus>
    </label>
    <label class="field">
      <span class="field-label">Passord</span>
      <input class="input" name="password" type="password" autocomplete="current-password">
    </label>
    <p class="field-error" data-error role="alert"></p>
    <div class="sheet-actions">
      <button class="btn btn-block" type="submit">Logg inn</button>
    </div>
  </form>`;

function errorText(status) {
  if (status === 0) return 'Får ikke kontakt. Sjekk nettet og prøv igjen.';
  if (status === 400) return 'Feil e-post eller passord.';
  if (status === 429) return 'For mange forsøk. Vent litt og prøv igjen.';
  return 'Innloggingen virker ikke nå. Prøv igjen senere.';
}

export function openLogin() {
  openSheet({
    title: 'Logg inn',
    body: BODY,
    onMount(el, close) {
      const form = el.querySelector('form');
      const button = el.querySelector('[type="submit"]');
      const error = el.querySelector('[data-error]');
      const field = name => form.elements.namedItem(name);
      let other = null; // innlogget, men enheten har data fra en annen bruker

      form.addEventListener('input', () => { other = null; button.textContent = 'Logg inn'; error.textContent = ''; });

      form.addEventListener('submit', async e => {
        e.preventDefault();
        const email = field('email').value.trim();
        const password = field('password').value;
        if (!email || !password) { error.textContent = 'Skriv e-post og passord.'; return; }
        button.disabled = true;
        error.textContent = '';
        try {
          const session = other ?? await sync.authenticate(email, password);
          if (!other && await sync.belongsToOther(session.userId)) {
            other = session;
            error.textContent = 'Dataene på denne enheten hører til en annen bruker. Går du videre, kopieres de til denne.';
            button.textContent = 'Kopier og logg inn';
            return;
          }
          close();
          await sync.connect(session);
          if (sync.getStatus().phase === 'idle') showToast('Dataene er synkronisert');
        } catch (err) {
          error.textContent = errorText(err.status);
        } finally {
          button.disabled = false;
        }
      });
    }
  });
}

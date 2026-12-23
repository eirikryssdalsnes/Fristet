// Oppdatering av appen. Passer på at alle filene som vises, er fra samme versjon.

import { VERSION } from './version.js';

const RETRY_KEY = 'fristet.reloadedFor';
const root = document.documentElement;

/** Er siden, stilarket og koden fra samme versjon? */
function isConsistent() {
  const styles = getComputedStyle(root).getPropertyValue('--version').replace(/["'\s]/g, '');
  return root.dataset.version === VERSION && styles === VERSION;
}

/** Laster på nytt når filene er blandet. Bare én gang per versjon, så den aldri går i ring. */
export function reloadIfMixed() {
  if (isConsistent()) return false;
  try {
    if (sessionStorage.getItem(RETRY_KEY) === VERSION) return false;
    sessionStorage.setItem(RETRY_KEY, VERSION);
  } catch {
    return false;
  }
  location.reload();
  return true;
}

/** Et åpent ark eller en «Angre» skal ikke forsvinne fordi appen oppdateres. */
const isBusy = () => ['sheet-root', 'toast-root'].some(id => document.getElementById(id).childElementCount > 0);

/** Henter nye versjoner ved oppstart, og når appen åpnes igjen fra bakgrunnen. */
export function watchForUpdates() {
  root.dataset.ready = '';
  if (!('serviceWorker' in navigator)) return;
  const worker = navigator.serviceWorker;
  let known = Boolean(worker.controller); // false første gang appen åpnes: da er det ingenting å bytte ut
  let waiting = false;

  worker.addEventListener('controllerchange', () => {
    if (!known) { known = true; return; }
    if (isBusy()) waiting = true;
    else location.reload();
  });
  document.addEventListener('visibilitychange', async () => {
    if (document.hidden) return;
    if (waiting && !isBusy()) { location.reload(); return; }
    const registration = await worker.getRegistration();
    registration?.update().catch(() => {}); // uten nett prøves det igjen neste gang
  });
  worker.register('./sw.js').catch(err => console.warn('Service worker:', err));
}

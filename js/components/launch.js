// Oppstartsskjerm med et fun fact. Vises noen sekunder første gang appen åpnes
// hver dag, og forsvinner med ett trykk hvor som helst.

import { esc, reducedMotion } from '../dom.js';
import { dateKey } from '../format.js';

const MIN_MS = 3000;
const MAX_MS = 5500;
const MS_PER_WORD = 180;

const MARK = `
  <svg width="64" height="64" viewBox="0 0 1024 1024" aria-hidden="true">
    <rect x="318" y="392" width="160" height="356" rx="80" fill="currentColor"/>
    <rect x="546" y="276" width="160" height="472" rx="80" fill="currentColor"/>
  </svg>`;

const DAY_KEY = 'fristet.launchDay';

/** Sant hvis oppstartsskjermen ikke er vist i dag. Markerer dagen som vist. */
export function firstOpenToday(now = new Date()) {
  const today = dateKey(now);
  try {
    if (localStorage.getItem(DAY_KEY) === today) return false;
    localStorage.setItem(DAY_KEY, today);
  } catch { /* uten lagring vises den hver gang */ }
  return true;
}

/** @param {string} fact */
export function showLaunch(fact) {
  const words = fact.split(/\s+/).length;
  const duration = Math.min(MAX_MS, Math.max(MIN_MS, words * MS_PER_WORD));

  const el = document.createElement('div');
  el.className = 'launch';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', 'Fun fact');
  el.innerHTML = `
    <div class="launch-glow" aria-hidden="true"></div>
    <div class="launch-mark">${MARK}</div>
    <p class="launch-text">${esc(fact)}</p>
    <div class="launch-foot">
      <span class="launch-progress" aria-hidden="true"><span style="animation-duration: ${duration}ms"></span></span>
      <span class="launch-hint">Trykk for å fortsette</span>
    </div>`;

  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    clearTimeout(timer);
    el.classList.add('is-leaving');
    setTimeout(() => el.remove(), reducedMotion() ? 0 : 250);
  };
  const timer = setTimeout(close, duration);
  el.addEventListener('pointerdown', close);
  el.addEventListener('keydown', close);

  document.body.appendChild(el);
  el.tabIndex = -1;
  el.focus({ preventScroll: true });
  return close;
}

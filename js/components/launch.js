// Oppstartsskjerm med et fun fact. Vises noen sekunder når appen åpnes,
// og forsvinner med ett trykk hvor som helst.

import { esc, reducedMotion } from '../dom.js';

const DURATION_MS = 6000;

const MARK = `
  <svg width="64" height="64" viewBox="0 0 1024 1024" aria-hidden="true">
    <rect x="318" y="392" width="160" height="356" rx="80" fill="currentColor"/>
    <rect x="546" y="276" width="160" height="472" rx="80" fill="currentColor"/>
  </svg>`;

// Klikket kommer først når fingeren slippes. Da kan skjermen være borte, og klikket
// ville truffet det som ligger under. Et trykk som startet her, stoppes derfor her.
let startedOnLaunch = false;
document.addEventListener('pointerdown', e => {
  startedOnLaunch = Boolean(e.target.closest?.('.launch'));
}, true);
document.addEventListener('click', e => {
  if (!startedOnLaunch) return;
  startedOnLaunch = false;
  e.preventDefault();
  e.stopPropagation();
}, true);

/** @param {string} fact */
export function showLaunch(fact) {
  if (document.querySelector('.launch')) return () => {};
  const duration = DURATION_MS;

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

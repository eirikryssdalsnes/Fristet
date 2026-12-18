// Oppstartsskjerm med et fun fact. Vises noen sekunder når appen åpnes,
// og forsvinner med ett trykk hvor som helst, så logging ikke blir tregere.

import { esc, reducedMotion } from '../dom.js';

const MIN_MS = 3000;
const MAX_MS = 5500;
const MS_PER_WORD = 180;

const MARK = `
  <svg width="64" height="64" viewBox="0 0 1024 1024" aria-hidden="true">
    <rect x="318" y="392" width="160" height="356" rx="80" fill="currentColor"/>
    <rect x="546" y="276" width="160" height="472" rx="80" fill="currentColor"/>
  </svg>`;

/** @param {{ text: string, note: string }} fact */
export function showLaunch(fact) {
  const words = fact.text.split(/\s+/).length;
  const duration = Math.min(MAX_MS, Math.max(MIN_MS, words * MS_PER_WORD));

  const el = document.createElement('div');
  el.className = 'launch';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', 'Fun fact');
  el.innerHTML = `
    <div class="launch-glow" aria-hidden="true"></div>
    <div class="launch-mark">${MARK}</div>
    <p class="launch-text">${esc(fact.text)}</p>
    ${fact.note ? `<p class="launch-note">${esc(fact.note)}</p>` : ''}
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

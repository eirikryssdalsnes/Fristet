// Beløpsskjerm med stort tall og eget talltastatur. Åpnes med langt trykk på en vane.
// Eget tastatur betyr at iOS ikke trenger å vise systemtastaturet.

import * as state from '../state.js';
import { esc } from '../dom.js';
import { kr, krInput, parseKr } from '../format.js';
import { habitDot, icon } from './icons.js';

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', ',', '0', 'del'];
const MAX_DIGITS = 6;

/** Neste verdi etter et tastetrykk, eller samme verdi hvis trykket ikke gir mening. */
export function pressKey(value, key) {
  if (key === 'del') return value.slice(0, -1);
  if (key === ',') return value.includes(',') ? value : (value || '0') + ',';
  if (value.includes(',')) return value.split(',')[1].length >= 2 ? value : value + key;
  if (value.replace(',', '').length >= MAX_DIGITS) return value;
  return value === '0' ? key : value + key;
}

/**
 * @param {object} habit
 * @param {(amount: number) => void} onLog  kalles med beløp i øre
 * @param {{ verb?: string }} options        teksten foran beløpet på knappen
 */
export function openAmountPad(habit, onLog, { verb = 'Logg' } = {}) {
  let value = krInput(habit.amount);
  const openedAt = performance.now();
  const previousFocus = document.activeElement;

  const el = document.createElement('div');
  el.className = 'pad';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-label', `Beløp for ${habit.name}`);
  el.innerHTML = `
    <div class="topbar">
      <button class="round-btn" type="button" data-close aria-label="Lukk">${icon('close', 20, 2.2)}</button>
      <span class="pad-title">${habitDot(habit.icon, state.habitColor(habit.id), { small: true })}<span>${esc(habit.name)}</span></span>
      <span style="width: 44px" aria-hidden="true"></span>
    </div>
    <div class="pad-display">
      <p class="pad-amount" aria-live="polite"><span class="pad-value" data-value></span><span class="pad-unit">kr</span></p>
      <p class="pad-note">Standard er ${kr(habit.amount)}</p>
    </div>
    <div class="pad-keys">
      ${KEYS.map(k => `<button class="pad-key" type="button" data-key="${k}" aria-label="${k === 'del' ? 'Slett' : k}">${k === 'del' ? icon('backspace', 26, 1.8) : k}</button>`).join('')}
    </div>
    <button class="btn btn-block" type="button" data-log></button>`;

  const valueEl = el.querySelector('[data-value]');
  const logBtn = el.querySelector('[data-log]');

  function update() {
    valueEl.textContent = value || '0';
    const amount = parseKr(value);
    logBtn.disabled = !amount;
    logBtn.textContent = amount ? `${verb} ${kr(amount)}` : 'Skriv et beløp';
  }

  function close() {
    document.removeEventListener('keydown', onKey);
    window.removeEventListener('hashchange', close);
    el.classList.add('is-closing');
    setTimeout(() => el.remove(), 200);
    previousFocus?.focus?.({ preventScroll: true });
  }

  function submit() {
    const amount = parseKr(value);
    if (!amount) return;
    close();
    onLog(amount);
  }

  // Fysisk tastatur (Mac, iPad med tastatur).
  function onKey(e) {
    if (e.key === 'Escape') close();
    else if (e.key === 'Enter') submit();
    else if (e.key === 'Backspace') { value = pressKey(value, 'del'); update(); }
    else if (/^[0-9]$/.test(e.key) || e.key === ',' || e.key === '.') {
      value = pressKey(value, e.key === '.' ? ',' : e.key);
      update();
    }
  }

  // iOS sender et klikk etter at fingeren slippes; ignorer det rett etter åpning.
  const fresh = () => performance.now() - openedAt < 400;

  el.querySelector('[data-close]').addEventListener('click', () => { if (!fresh()) close(); });
  el.querySelector('.pad-keys').addEventListener('click', e => {
    const key = e.target.closest('[data-key]');
    if (!key || fresh()) return;
    value = pressKey(value, key.dataset.key);
    update();
  });
  logBtn.addEventListener('click', () => { if (!fresh()) submit(); });
  document.addEventListener('keydown', onKey);
  window.addEventListener('hashchange', close);

  update();
  document.getElementById('sheet-root').appendChild(el);
  logBtn.focus({ preventScroll: true });
  return close;
}

// Diskret melding nederst, eventuelt med en handling som «Angre».

import { esc } from '../dom.js';

const root = document.getElementById('toast-root');
let active = null;

function dismiss(toast) {
  if (!toast || toast.closed) return;
  toast.closed = true;
  clearTimeout(toast.timer);
  toast.el.classList.add('is-leaving');
  setTimeout(() => toast.el.remove(), 200);
  if (active === toast) active = null;
}

/**
 * Viser en toast. Bare én vises om gangen; en ny erstatter den forrige.
 * @param {string} text
 * @param {{ action?: string, onAction?: () => void, duration?: number }} options
 */
export function showToast(text, { action, onAction, duration = 5000 } = {}) {
  dismiss(active);
  const el = document.createElement('div');
  el.className = 'toast';
  el.setAttribute('role', 'status');
  el.innerHTML = `<span class="toast-text">${esc(text)}</span>${action ? `<button class="toast-action" type="button">${esc(action)}</button>` : ''}`;
  const toast = { el, closed: false, timer: null };
  el.querySelector('.toast-action')?.addEventListener('click', () => {
    dismiss(toast);
    onAction?.();
  });
  root.appendChild(el);
  toast.timer = setTimeout(() => dismiss(toast), duration);
  active = toast;
  return () => dismiss(toast);
}

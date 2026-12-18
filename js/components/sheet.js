// Ark som glir opp nedenfra. Brukes til alle skjema i appen.

import { esc } from '../dom.js';
import { icon } from './icons.js';

const root = document.getElementById('sheet-root');

// Holder arket over tastaturet på iOS, der position: fixed ellers havner bak det.
function trackKeyboard(sheet) {
  const vv = window.visualViewport;
  if (!vv) return () => {};
  const update = () => {
    const covered = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
    sheet.style.setProperty('--keyboard', `${covered}px`);
  };
  vv.addEventListener('resize', update);
  vv.addEventListener('scroll', update);
  update();
  return () => {
    vv.removeEventListener('resize', update);
    vv.removeEventListener('scroll', update);
  };
}

/**
 * Åpner et ark.
 * @param {{ title: string, body: string, onMount?: (el: HTMLElement, close: () => void) => void, onClose?: () => void }} options
 * @returns {() => void} close
 */
export function openSheet({ title, body, onMount, onClose }) {
  const previousFocus = document.activeElement;
  const backdrop = document.createElement('div');
  backdrop.className = 'sheet-backdrop';
  const sheet = document.createElement('div');
  sheet.className = 'sheet';
  sheet.setAttribute('role', 'dialog');
  sheet.setAttribute('aria-modal', 'true');
  sheet.setAttribute('aria-label', title);
  sheet.innerHTML = `
    <div class="sheet-grabber" aria-hidden="true"></div>
    <div class="sheet-head">
      <h2 class="sheet-title">${esc(title)}</h2>
      <button class="round-btn round-btn-quiet" type="button" data-close aria-label="Lukk">${icon('close', 22)}</button>
    </div>
    ${body}`;

  let closed = false;
  const untrack = trackKeyboard(sheet);

  function close() {
    if (closed) return;
    closed = true;
    untrack();
    document.removeEventListener('keydown', onKey);
    sheet.classList.add('is-closing');
    backdrop.classList.add('is-closing');
    setTimeout(() => { sheet.remove(); backdrop.remove(); }, 200);
    previousFocus?.focus?.({ preventScroll: true });
    onClose?.();
  }

  function onKey(e) {
    if (e.key === 'Escape') close();
  }

  // iOS sender et klikk etter at fingeren slippes. Åpnes arket på pointerup,
  // ville det klikket ellers truffet bakgrunnen og lukket arket med en gang.
  const openedAt = performance.now();
  backdrop.addEventListener('click', () => {
    if (performance.now() - openedAt > 400) close();
  });
  sheet.querySelector('[data-close]').addEventListener('click', close);
  document.addEventListener('keydown', onKey);

  root.append(backdrop, sheet);
  onMount?.(sheet, close);

  const autofocus = sheet.querySelector('[autofocus]');
  if (autofocus) {
    autofocus.focus({ preventScroll: true });
    if (autofocus.select) autofocus.select();
  }
  return close;
}

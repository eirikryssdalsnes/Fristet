// Ark som glir opp nedenfra. Brukes til alle skjema i appen.

import { esc } from '../dom.js';
import { icon } from './icons.js';
import { bindDrag } from './drag.js';

const root = document.getElementById('sheet-root');
const app = document.getElementById('app');
let openCount = 0;

/** Siden bak et ark kan verken rulles, trykkes på eller leses opp. */
function holdPage(change) {
  openCount += change;
  app.inert = openCount > 0;
  document.documentElement.classList.toggle('has-sheet', openCount > 0);
}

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

const CLOSE_AT = 0.3;  // andel av høyden arket må dras ned
const FLICK = 0.5;     // eller fart i piksler per millisekund

/** Toppen av arket kan dras ned for å lukke det. Slippes det for tidlig, glir det opp igjen. */
function bindDragToClose(sheet, backdrop, close) {
  const place = y => {
    sheet.style.transform = y ? `translateY(${y}px)` : '';
    backdrop.style.opacity = y ? 1 - y / sheet.offsetHeight : '';
  };
  bindDrag(sheet.querySelector('.sheet-top'), {
    axis: 'y',
    ignore: 'button',
    onStart: () => [sheet, backdrop].forEach(el => {
      el.classList.remove('is-settling');
      el.classList.add('is-dragged'); // inngangsanimasjonen skal ikke spilles på nytt
    }),
    onMove: distance => place(Math.max(0, distance)),
    onEnd: (distance, velocity) => {
      if (distance > sheet.offsetHeight * CLOSE_AT || (distance > 0 && velocity > FLICK)) { close(); return; }
      [sheet, backdrop].forEach(el => el.classList.add('is-settling'));
      place(0);
    }
  });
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
    <div class="sheet-top">
      <div class="sheet-grabber" aria-hidden="true"></div>
      <div class="sheet-head">
        <h2 class="sheet-title">${esc(title)}</h2>
        <button class="round-btn round-btn-quiet" type="button" data-close aria-label="Lukk">${icon('close', 22)}</button>
      </div>
    </div>
    ${body}`;

  let closed = false;
  const untrack = trackKeyboard(sheet);

  function close() {
    if (closed) return;
    closed = true;
    untrack();
    document.removeEventListener('keydown', onKey);
    window.removeEventListener('hashchange', close);
    holdPage(-1);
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
  bindDragToClose(sheet, backdrop, close);

  window.addEventListener('hashchange', close); // for eksempel sveip tilbake på iPhone
  holdPage(1);
  root.append(backdrop, sheet);
  onMount?.(sheet, close);

  const autofocus = sheet.querySelector('[autofocus]');
  if (autofocus) {
    autofocus.focus({ preventScroll: true });
    if (autofocus.select) autofocus.select();
  }
  return close;
}

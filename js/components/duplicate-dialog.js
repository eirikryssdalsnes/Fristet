// Advarsel midt på skjermen når et kjøp fra banken ligner på noe du har logget selv.

import { esc } from '../dom.js';
import { sourceName } from '../bank/amex.js';
import { kr, dateKey, parseDateKey, shortDate } from '../format.js';

const root = document.getElementById('sheet-root');

function row(name, source, amount) {
  return `
    <div class="dialog-row">
      <span class="row-main"><span class="row-title">${esc(name)}</span><span class="row-sub">${esc(source)}</span></span>
      <span class="row-value">${kr(amount)}</span>
    </div>`;
}

/**
 * Spør om en banklinje og en egen registrering er samme kjøp.
 * Datoene vises bare når de er ulike, siden banken ofte bokfører senere.
 * @returns {Promise<boolean | null>} true = samme, false = to kjøp, null = avbrutt
 */
export function askDuplicate({ transaction, bankName, entry, entryName }) {
  const logged = new Date(entry.at);
  const sameDay = dateKey(logged) === transaction.bookedOn;
  const when = date => (sameDay ? '' : ` ${shortDate(date)}`);
  const previousFocus = document.activeElement;

  const el = document.createElement('div');
  el.className = 'dialog-backdrop';
  el.innerHTML = `
    <div class="dialog" role="alertdialog" aria-modal="true" aria-labelledby="dialog-title">
      <h2 class="dialog-title" id="dialog-title">Er dette samme kjøp?</h2>
      <div class="dialog-card">
        ${row(bankName, `Loggført hos ${sourceName(transaction)}${when(parseDateKey(transaction.bookedOn))}`, transaction.amount)}
        ${row(entryName, `Loggført av deg${when(logged)}`, entry.amount)}
      </div>
      <button class="btn btn-block" type="button" data-same>Ja, tell det én gang</button>
      <button class="btn btn-block btn-quiet" type="button" data-different>Nei, det er to kjøp</button>
    </div>`;

  return new Promise(resolve => {
    const finish = answer => {
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('hashchange', cancel);
      el.remove();
      previousFocus?.focus?.({ preventScroll: true });
      resolve(answer);
    };
    const cancel = () => finish(null);
    window.addEventListener('hashchange', cancel);
    const buttons = [...el.querySelectorAll('button')];
    function onKey(e) {
      if (e.key === 'Escape') finish(null);
      if (e.key !== 'Tab') return;
      e.preventDefault(); // fokus blir i dialogen, som har to knapper
      buttons[document.activeElement === buttons[0] ? 1 : 0].focus();
    }
    el.addEventListener('click', e => {
      if (e.target === el) finish(null);
    });
    el.querySelector('[data-same]').addEventListener('click', () => finish(true));
    el.querySelector('[data-different]').addEventListener('click', () => finish(false));
    document.addEventListener('keydown', onKey);
    root.append(el);
    buttons[0].focus({ preventScroll: true });
  });
}

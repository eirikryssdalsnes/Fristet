// Kvitteringen for en uke: kjøpene fra banken, der du markerer det du ikke trengte.

import * as state from '../state.js';
import * as receipts from '../receipts.js';
import { esc } from '../dom.js';
import { kr, krParts, weekLabel, dayHeading, parseDateKey } from '../format.js';
import { habitIcon, icon } from '../components/icons.js';
import { titleCase } from '../bank/recognize.js';
import { bindPress } from '../components/press.js';
import { pickBankFile } from '../components/bank-import.js';
import { askDuplicate } from '../components/duplicate-dialog.js';
import { openMerchantSheet } from '../components/merchant-sheet.js';
import { entryName } from '../components/entry-editor.js';
import { showToast } from '../components/toast.js';

const TEETH = 32;
const COUNT_WORDS = { 2: 'To', 3: 'Tre', 4: 'Fire' };

let othersOpen = false;
let dismissUndo = () => {}; // lukker «Angre» når du endrer noe etter «Ferdig»

function topbar(key) {
  const keys = receipts.weekKeys();
  const at = keys.indexOf(key);
  const arrow = (target, label, name) =>
    `<button class="week-arrow" type="button" ${target ? `data-week="${target}"` : 'disabled'} aria-label="${label}">${icon(name, 18, 2.2)}</button>`;
  return `
    <div class="glow" aria-hidden="true"></div>
    <div class="topbar">
      <button class="round-btn" type="button" data-back aria-label="Tilbake">${icon('back', 22)}</button>
      ${key ? `
        <div class="week-switch">
          ${arrow(keys[at - 1], 'Forrige uke', 'back')}
          <h1 class="week-switch-title">${weekLabel(parseDateKey(key))}</h1>
          ${arrow(keys[at + 1], 'Neste uke', 'chevron')}
        </div>` : '<h1 class="week-switch-title">Kvittering</h1>'}
      <button class="round-btn" type="button" data-import aria-label="Importer fra Nordea">${icon('import', 20)}</button>
    </div>`;
}

function hero({ lines, marked, markedSum }) {
  const { kroner, ore } = krParts(markedSum);
  return `
    <div class="hero">
      <span class="pill-label">Brukt unødvendig</span>
      <p class="hero-amount"><span class="hero-kr">${kroner}</span><span class="hero-ore">${ore} kr</span></p>
      <p class="hero-delta"><span class="hero-delta-value">${marked}</span> av ${lines.length} kjøp</p>
    </div>`;
}

function line(t, { started, identical }) {
  const merchant = state.merchant(t.merchantId);
  const fresh = started && !t.reviewedAt;
  return `
    <li>
      <button class="receipt-line" type="button" data-line="${t.id}" aria-pressed="${t.unnecessary}">
        <span class="mark">${t.unnecessary ? icon('check', 22, 3) : habitIcon(merchant?.icon, 22, 2)}</span>
        <span class="row-main">
          <span class="receipt-name"><span class="row-title">${esc(merchant?.name ?? titleCase(t.rawText))}</span>${fresh ? '<span class="tag">Ny</span>' : ''}</span>
          ${identical.has(t.id) ? `<span class="row-sub">${COUNT_WORDS[identical.get(t.id)] ?? identical.get(t.id)} like kjøp denne dagen</span>` : ''}
        </span>
        <span class="row-value">${kr(t.amount)}</span>
      </button>
    </li>`;
}

/** Den taggete kanten nederst på kvitteringen. */
function edge() {
  const teeth = Array.from({ length: TEETH }, (_, i) => `L${TEETH - i - 0.5} 1L${TEETH - i - 1} 0`).join('');
  return `<svg class="receipt-edge" viewBox="0 0 ${TEETH} 1" preserveAspectRatio="none" aria-hidden="true"><path d="M0 0H${TEETH}${teeth}Z"/></svg>`;
}

function receipt(data) {
  const days = [...new Set(data.lines.map(t => t.bookedOn))];
  return `
    <section class="receipt" aria-label="Kjøp">
      ${days.map(day => `
        <h2 class="receipt-day">${dayHeading(parseDateKey(day))}</h2>
        <ul class="receipt-lines">${data.lines.filter(t => t.bookedOn === day).map(t => line(t, data)).join('')}</ul>`).join('')}
      <p class="receipt-total"><span>Totalt</span><span>${kr(data.total)}</span></p>
    </section>
    ${edge()}`;
}

function others(list) {
  if (!list.length) return '';
  return `
    <details class="others" ${othersOpen ? 'open' : ''}>
      <summary><span>Overføringer og regninger</span><span class="others-count">${list.length}</span>${icon('down', 20)}</summary>
      <ul class="others-list">
        ${list.map(t => `
          <li><span class="row-title">${esc(titleCase(t.rawText))}</span><span class="row-value">${t.direction === 'in' ? '+' : '−'}${kr(t.amount)}</span></li>`).join('')}
      </ul>
    </details>`;
}

/** Reserverte kjøp har ingen dato, så de nevnes bare i den nyeste uka. */
function reservedNote(key) {
  const count = state.lastImport()?.reserved ?? 0;
  if (!count || key !== receipts.weekKeys().pop()) return '';
  return `<p class="receipt-note">${count} kjøp er ikke bokført ennå</p>`;
}

function bottomButton(data) {
  if (data.open) {
    return `<div class="receipt-bar"><button class="btn btn-block btn-split" type="button" data-finish><span>Ferdig</span><span>${kr(data.markedSum)}</span></button></div>`;
  }
  if (receipts.importIsDue()) {
    return '<div class="receipt-bar"><button class="btn btn-block" type="button" data-import>Importer fra Nordea</button></div>';
  }
  return '';
}

function renderEmpty(el) {
  el.innerHTML = `
    ${topbar(null)}
    <div class="empty receipt-empty">
      <p>Last ned transaksjonene som CSV i nettbanken og velg filen her.</p>
      <button class="btn" type="button" data-import>Importer fra Nordea</button>
    </div>`;
  bindCommon(el);
}

function bindCommon(el) {
  el.querySelector('[data-back]').addEventListener('click', () => {
    state.setMode('spent'); // kortet inn hit ligger i Brukt
    if (history.length > 1) history.back();
    else location.hash = '#/';
  });
  el.querySelectorAll('[data-import]').forEach(b => b.addEventListener('click', pickBankFile));
  // Bytte av uke erstatter siden i historikken, så «Tilbake» går dit du kom fra.
  el.querySelectorAll('[data-week]').forEach(b =>
    b.addEventListener('click', () => location.replace(`#/kvittering/${b.dataset.week}`)));
}

/** Spør om et likt kjøp. Returnerer svaret slik plan.js vil ha det, eller null hvis avbrutt. */
async function ask({ transaction, entry }) {
  const same = await askDuplicate({
    transaction,
    entry,
    bankName: state.merchant(transaction.merchantId).name,
    entryName: entryName(entry)
  });
  return same === null ? null : { same, entryId: entry.id };
}

async function onToggle(id) {
  const t = state.transaction(id);
  const duplicate = receipts.duplicateOnToggle(t);
  const answer = duplicate && await ask(duplicate);
  if (duplicate && !answer) return;
  dismissUndo();
  try {
    await receipts.toggle(t, answer);
  } catch {
    showToast('Endringen ble ikke lagret. Prøv igjen.');
  }
}

async function onFinish(key) {
  const answers = new Map();
  for (let next = receipts.nextDuplicate(key, answers); next; next = receipts.nextDuplicate(key, answers)) {
    const answer = await ask(next);
    if (!answer) return; // ingenting er lagret ennå
    answers.set(next.transaction.id, answer);
  }
  try {
    const { sum, undo } = await receipts.finishWeek(key, answers);
    dismissUndo = showToast(sum ? `${kr(sum)} lagt i Brukt` : `${weekLabel(parseDateKey(key))} er ferdig`, {
      action: 'Angre',
      onAction: () => undo().catch(() => showToast('Kunne ikke angre. Prøv igjen.'))
    });
  } catch {
    showToast('Uka ble ikke lagret. Prøv igjen.');
  }
}

export function render(el, [param], { changed } = {}) {
  const keys = receipts.weekKeys();
  const key = keys.includes(param) ? param : receipts.defaultWeek();
  if (!key) { renderEmpty(el); return; }
  if (changed) othersOpen = false;

  const focused = document.activeElement?.dataset?.line;
  const data = receipts.week(key);
  el.innerHTML = `
    ${topbar(key)}
    ${hero(data)}
    ${receipt(data)}
    ${others(data.others)}
    ${reservedNote(key)}
    ${bottomButton(data)}`;

  bindCommon(el);
  el.querySelectorAll('[data-line]').forEach(button => bindPress(button, {
    onTap: () => onToggle(button.dataset.line),
    onHold: () => openMerchantSheet(state.merchant(state.transaction(button.dataset.line).merchantId))
  }));
  el.querySelector('.others')?.addEventListener('toggle', e => { othersOpen = e.target.open; });
  el.querySelector('[data-finish]')?.addEventListener('click', () => onFinish(key));
  if (focused) el.querySelector(`[data-line="${focused}"]`)?.focus({ preventScroll: true });
}

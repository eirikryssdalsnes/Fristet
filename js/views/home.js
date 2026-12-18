// Hjem: totalsum og hurtigknapper for vanene.

import * as state from '../state.js';
import * as stats from '../stats.js';
import { esc, reducedMotion } from '../dom.js';
import { kr, krParts, krInput, parseKr } from '../format.js';
import { logHabit } from '../actions.js';
import { habitIcon } from '../components/icons.js';
import { openSheet } from '../components/sheet.js';
import { openHabitEditor } from '../components/habit-editor.js';

const LONG_PRESS_MS = 450;

let shownTotal = null;    // totalsummen som sist ble tegnet, for opptelling
let justLogged = null;    // vane-id som får en kort bekreftelse ved neste tegning
let countFrame = 0;

function heroAmount(ore) {
  const { kroner, ore: rest } = krParts(ore);
  return `<span class="hero-kr">${kroner}</span><span class="hero-ore">${rest} kr</span>`;
}

function hero(entries) {
  const sum = stats.total(entries);
  const [start, end] = stats.periodRange('uke');
  const week = stats.sumBetween(entries, start, end);
  const delta = week > 0
    ? `<span class="hero-delta-value">+${kr(week)}</span> denne uka`
    : 'Ingenting spart denne uka ennå';
  return `
    <header class="hero">
      <p class="hero-label">Spart totalt</p>
      <p class="hero-amount num" data-total="${sum}" aria-live="polite">${heroAmount(shownTotal ?? sum)}</p>
      <p class="hero-delta">${delta}</p>
    </header>`;
}

function quickButtons(habits) {
  if (!habits.length) {
    return `
      <div class="card empty">
        <p>Legg til en vane du vil la være, så kan du logge den med ett trykk.</p>
        <button class="btn" type="button" data-new-habit>Ny vane</button>
      </div>`;
  }
  return `
    <div class="quick-grid">
      ${habits.map(h => `
        <button class="quick ${h.id === justLogged ? 'is-logged' : ''}" type="button" data-habit="${h.id}"
          aria-label="Logg ${esc(h.name)}, ${kr(h.amount)}. Hold inne for å endre beløpet.">
          <span class="quick-icon">${habitIcon(h.icon, 28)}</span>
          <span class="quick-name">${esc(h.name)}</span>
          <span class="quick-amount num">${kr(h.amount)}</span>
        </button>`).join('')}
    </div>`;
}

/** Teller totalsummen opp eller ned til ny verdi. */
function animateTotal(el, from, to) {
  cancelAnimationFrame(countFrame);
  if (from === to || reducedMotion()) {
    el.innerHTML = heroAmount(to);
    shownTotal = to;
    return;
  }
  const started = performance.now();
  const duration = 420;
  const step = now => {
    const t = Math.min(1, (now - started) / duration);
    const eased = 1 - Math.pow(1 - t, 3);
    const value = Math.round(from + (to - from) * eased);
    el.innerHTML = heroAmount(value);
    shownTotal = value;
    if (t < 1) countFrame = requestAnimationFrame(step);
  };
  countFrame = requestAnimationFrame(step);
}

function openAmountSheet(habit) {
  openSheet({
    title: habit.name,
    body: `
      <form novalidate>
        <label class="field">
          <span class="field-label">Beløp denne gangen</span>
          <span class="input-amount">
            <input class="input" name="amount" type="text" inputmode="decimal" autocomplete="off"
              value="${krInput(habit.amount)}" autofocus>
          </span>
        </label>
        <p class="field-error" data-error></p>
        <div class="sheet-actions">
          <button class="btn btn-block" type="submit">Logg</button>
        </div>
      </form>`,
    onMount(el, close) {
      const form = el.querySelector('form');
      form.addEventListener('submit', e => {
        e.preventDefault();
        const amount = parseKr(form.elements.namedItem('amount').value);
        if (!amount) {
          el.querySelector('[data-error]').textContent = 'Skriv et beløp, for eksempel 45 eller 45,50.';
          return;
        }
        close();
        justLogged = habit.id;
        logHabit(habit, amount);
      });
    }
  });
}

/**
 * Kort trykk logger standardbeløpet. Langt trykk åpner beløpsfeltet når
 * fingeren slippes, fordi iOS bare viser tastaturet etter en brukerhandling.
 */
function bindQuick(button, habit) {
  let timer = 0;
  let held = false;
  let tracking = false;
  let x = 0;
  let y = 0;

  const reset = () => {
    clearTimeout(timer);
    tracking = false;
    button.classList.remove('is-pressed', 'is-held');
  };

  button.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    tracking = true;
    held = false;
    x = e.clientX;
    y = e.clientY;
    button.classList.add('is-pressed');
    timer = setTimeout(() => {
      held = true;
      button.classList.add('is-held');
    }, LONG_PRESS_MS);
  });

  button.addEventListener('pointermove', e => {
    if (tracking && Math.hypot(e.clientX - x, e.clientY - y) > 10) reset();
  });
  button.addEventListener('pointercancel', reset);

  button.addEventListener('pointerup', () => {
    if (!tracking) return;
    const wasHeld = held;
    reset();
    if (wasHeld) {
      openAmountSheet(habit);
    } else {
      justLogged = habit.id;
      logHabit(habit);
    }
  });

  // Tastatur (og VoiceOver): Enter eller mellomrom logger standardbeløpet.
  button.addEventListener('keydown', e => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    justLogged = habit.id;
    logHabit(habit);
  });

  button.addEventListener('contextmenu', e => e.preventDefault());
}

export function render(el) {
  const entries = state.entries();
  const habits = state.habits();

  el.innerHTML = `
    ${hero(entries)}
    <section class="section" aria-labelledby="quick-title">
      <div class="section-head">
        <h2 class="section-title" id="quick-title">Vaner</h2>
        ${habits.length ? '<a class="link-btn" href="#/innstillinger">Endre</a>' : ''}
      </div>
      ${quickButtons(habits)}
    </section>`;

  const amountEl = el.querySelector('.hero-amount');
  const target = Number(amountEl.dataset.total);
  animateTotal(amountEl, shownTotal ?? target, target);

  el.querySelectorAll('[data-habit]').forEach(button => {
    bindQuick(button, state.habit(button.dataset.habit));
  });
  el.querySelector('[data-new-habit]')?.addEventListener('click', () => openHabitEditor());
  justLogged = null;
}

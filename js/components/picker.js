// Hjulvelger for dato, klokkeslett og valg fra en liste. Erstatter telefonens egne velgere,
// så alt har samme utseende. Verdien ligger i et skjult felt med navnet til feltet.

import { esc } from '../dom.js';
import { parseDateKey, shortDate } from '../format.js';
import { icon } from './icons.js';

const ITEM_H = 40;      // må stemme med .wheel i app.css
const SETTLE_MS = 120;  // iOS mangler «scrollend», så ro regnes som en pause i rullingen

const two = n => String(n).padStart(2, '0');
const range = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
const monthFormat = new Intl.DateTimeFormat('nb-NO', { month: 'long' });
const MONTHS = range(0, 11).map(m => monthFormat.format(new Date(2026, m, 1)));
const daysIn = (year, month) => new Date(year, month, 0).getDate();

// columns: navn og innhold for hvert hjul. indexes: hvilken rad verdien står på i hvert hjul.
// value: verdien for radene som er valgt. text: slik verdien vises i feltet.
const KINDS = {
  date: {
    columns: ({ min, max }) => [
      ['Dag', range(1, 31).map(d => `${d}.`)],
      ['Måned', MONTHS],
      ['År', range(Number(min.slice(0, 4)), Number(max.slice(0, 4))).map(String)]
    ],
    indexes: (value, { min }) => {
      const [year, month, day] = value.split('-').map(Number);
      return [day - 1, month - 1, year - Number(min.slice(0, 4))];
    },
    value: ([day, month, year], { min, max }) => {
      const y = Number(min.slice(0, 4)) + year;
      const value = `${y}-${two(month + 1)}-${two(Math.min(day + 1, daysIn(y, month + 1)))}`;
      return value < min ? min : value > max ? max : value;
    },
    text: value => `${shortDate(parseDateKey(value))} ${value.slice(0, 4)}`
  },
  time: {
    columns: () => [['Time', range(0, 23).map(two)], ['Minutt', range(0, 59).map(two)]],
    indexes: value => value.split(':').map(Number),
    value: ([hour, minute]) => `${two(hour)}:${two(minute)}`,
    text: value => value
  },
  choice: {
    columns: ({ label, options }) => [[label, options.map(o => o.label)]],
    indexes: (value, { options }) => [Math.max(0, options.findIndex(o => o.value === value))],
    value: ([i], { options }) => options[i].value,
    text: (value, { options }) => (options.find(o => o.value === value) ?? options[0]).label
  }
};

const pending = new Map(); // innstillingene til felt som er tegnet, men ikke koblet ennå
let nextId = 0;

/**
 * @param {object} config
 * @param {'date'|'time'|'choice'} config.kind
 * @param {string} config.name
 * @param {string} config.label
 * @param {string} config.value         «åååå-mm-dd», «tt:mm» eller en verdi fra options. Tom når ingenting er valgt.
 * @param {string} [config.start]       der hjulene står første gang når value er tom
 * @param {string} [config.placeholder]
 * @param {string} [config.min], [config.max]  for dato
 * @param {{ value: string, label: string }[]} [config.options]  for valg
 */
export function picker(config) {
  const id = String(nextId++);
  pending.set(id, config);
  const { kind, name, label, value, placeholder = '' } = config;
  const shown = value || kind === 'choice' ? KINDS[kind].text(value, config) : '';
  return `
    <div class="field picker" data-picker="${id}">
      <span class="field-label" id="picker-${id}">${esc(label)}</span>
      <button class="input picker-button" type="button" aria-expanded="false" aria-labelledby="picker-${id} picker-text-${id}">
        <span id="picker-text-${id}" data-placeholder="${esc(placeholder)}">${esc(shown)}</span>${kind === 'choice' ? icon('down', 20) : ''}
      </button>
      <input type="hidden" name="${name}" value="${esc(value)}">
    </div>`;
}

function wheelsHtml(config) {
  return KINDS[config.kind].columns(config).map(([label, items]) => `
    <div class="wheel" tabindex="0" role="spinbutton" aria-label="${esc(label)}">
      ${items.map(text => `<div class="wheel-item">${esc(text)}</div>`).join('')}
    </div>`).join('');
}

function bind(field, config) {
  const kind = KINDS[config.kind];
  const button = field.querySelector('button');
  const text = button.querySelector('span');
  const input = field.querySelector('input');
  // To felt ved siden av hverandre deler plassen under seg.
  const host = field.closest('.field-row') ?? field;
  let panel = null;
  let wheels = [];
  let timer = 0;

  const show = () => { text.textContent = input.value || config.kind === 'choice' ? kind.text(input.value, config) : ''; };
  const rowOf = wheel => Math.min(wheel.children.length - 1, Math.max(0, Math.round(wheel.scrollTop / ITEM_H)));

  const mark = () => kind.indexes(input.value, config).forEach((row, i) => {
    wheels[i].querySelector('.is-chosen')?.classList.remove('is-chosen');
    wheels[i].children[row].classList.add('is-chosen');
    wheels[i].setAttribute('aria-valuenow', row);
    wheels[i].setAttribute('aria-valuetext', wheels[i].children[row].textContent);
  });

  const set = value => {
    if (value === input.value) return;
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    show();
    if (panel) mark();
  };

  /** Flytter hjulene dit verdien er, for eksempel fra 31. til 28. når måneden byttes til februar. */
  const settle = behavior => kind.indexes(input.value, config).forEach((row, i) => {
    if (rowOf(wheels[i]) !== row) wheels[i].scrollTo({ top: row * ITEM_H, behavior });
  });

  const close = () => {
    clearTimeout(timer);
    panel?.remove();
    panel = null;
    button.setAttribute('aria-expanded', 'false');
  };

  const open = () => {
    field.closest('form').querySelectorAll('.picker-button[aria-expanded="true"]').forEach(b => b.click()); // ett om gangen
    document.activeElement?.blur?.(); // lukk tastaturet
    panel = document.createElement('div');
    panel.className = `wheels wheels-${config.kind}`;
    panel.innerHTML = wheelsHtml(config);
    host.after(panel);
    wheels = [...panel.children];
    if (!input.value && config.kind !== 'choice') set(config.start);
    mark();
    settle('instant');
    button.setAttribute('aria-expanded', 'true');
    panel.scrollIntoView({ block: 'nearest', behavior: 'smooth' });

    wheels.forEach(wheel => {
      wheel.addEventListener('scroll', () => {
        set(kind.value(wheels.map(rowOf), config));
        clearTimeout(timer);
        timer = setTimeout(() => { if (panel) settle('smooth'); }, SETTLE_MS);
      }, { passive: true });
      wheel.addEventListener('click', e => {
        const row = [...wheel.children].indexOf(e.target.closest('.wheel-item'));
        if (row >= 0) wheel.scrollTo({ top: row * ITEM_H, behavior: 'smooth' });
      });
      wheel.addEventListener('keydown', e => {
        const step = { ArrowUp: -1, ArrowDown: 1 }[e.key];
        if (!step) return;
        e.preventDefault();
        wheel.scrollTo({ top: (rowOf(wheel) + step) * ITEM_H, behavior: 'instant' });
      });
    });
  };

  button.addEventListener('click', () => (panel ? close() : open()));
}

/** Kobler alle velgerne i et skjema. */
export function bindPickers(root) {
  root.querySelectorAll('[data-picker]').forEach(field => {
    bind(field, pending.get(field.dataset.picker));
    pending.delete(field.dataset.picker);
  });
}

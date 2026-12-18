// Ikonvelger for vaner og mål: et rutenett med runde valg i et eget rullefelt.

import { esc } from '../dom.js';

/**
 * @param {Record<string, {label: string}>} icons  HABIT_ICONS eller GOAL_ICONS
 * @param {(key: string) => string} render          tegner ett ikon
 * @param {string} selected                         nøkkelen som er valgt
 */
export function iconPicker(icons, render, selected) {
  return `
    <fieldset class="icon-picker">
      <legend class="field-label">Ikon</legend>
      <div class="icon-scroll">
        <div class="icon-grid">
          ${Object.entries(icons).map(([key, def]) => `
            <label class="icon-option">
              <input type="radio" name="icon" value="${key}" ${key === selected ? 'checked' : ''}>
              <span class="icon-option-face" title="${esc(def.label)}">${render(key)}</span>
              <span class="visually-hidden">${esc(def.label)}</span>
            </label>`).join('')}
        </div>
      </div>
    </fieldset>`;
}

/** Ruller det valgte ikonet til syne i rullefeltet, uten å flytte resten av arket. */
export function revealSelectedIcon(root) {
  const scroller = root.querySelector('.icon-scroll');
  const option = scroller?.querySelector('input:checked')?.closest('.icon-option');
  if (!option) return;
  const top = option.offsetTop - scroller.offsetTop;
  if (top + option.offsetHeight > scroller.clientHeight) {
    scroller.scrollTop = top - (scroller.clientHeight - option.offsetHeight) / 2;
  }
}

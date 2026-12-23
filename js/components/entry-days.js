// Registreringer gruppert per dag, med sum. Bruk bindEntryRows på skjermen etterpå.

import * as state from '../state.js';
import { CATEGORIES } from '../categories.js';
import { kr, dayHeading, clock } from '../format.js';
import { entryRow } from './entry-editor.js';

/** @param {object[]} entries  nyeste først */
export function entryDays(entries) {
  const days = [];
  for (const entry of entries) {
    const date = new Date(entry.at);
    let day = days[days.length - 1];
    if (day?.date.toDateString() !== date.toDateString()) {
      day = { date, total: 0, entries: [] };
      days.push(day);
    }
    day.total += entry.amount;
    day.entries.push(entry);
  }
  return days.map(day => `
    <section class="day-section">
      <div class="section-head">
        <h2 class="section-title">${dayHeading(day.date)}</h2>
        <span class="day-total">${kr(day.total)}</span>
      </div>
      <ul class="list">${day.entries.map(e => entryRow(e, e.transactionId ? CATEGORIES[state.categoryOf(e)].label : clock(new Date(e.at)))).join('')}</ul>
    </section>`).join('');
}

// Ark for en kategori i Analyse: butikkene og vanene i den, med sum for perioden.

import * as state from '../state.js';
import { CATEGORIES, countLabel } from '../categories.js';
import { titleCase } from '../bank/recognize.js';
import { esc } from '../dom.js';
import { kr } from '../format.js';
import { entryName } from './entry-editor.js';
import { icon } from './icons.js';
import { openSheet } from './sheet.js';

/** Stedet pengene gikk: butikken, regningen eller det du har logget selv. */
function sourceOf(item) {
  const entry = item.entry ?? item;
  const line = item.transaction ?? state.transaction(entry.transactionId);
  const merchant = line && state.merchant(line.merchantId);
  if (merchant) return { key: merchant.id, name: merchant.name, link: `#/butikk/${merchant.id}` };
  const name = line ? titleCase(line.rawText) : entryName(entry);
  return { key: name, name, link: null };
}

function sources(items) {
  const rows = new Map();
  for (const item of items) {
    const source = sourceOf(item);
    const row = rows.get(source.key) ?? { ...source, sum: 0, count: 0 };
    row.sum += item.amount;
    row.count += 1;
    rows.set(source.key, row);
  }
  return [...rows.values()].sort((a, b) => b.sum - a.sum);
}

function sourceRow({ name, link, sum, count }, category) {
  const content = `
    <span class="row-main"><span class="row-title">${esc(name)}</span><span class="row-sub">${countLabel(category, count)}</span></span>
    <span class="row-value">${kr(sum)}</span>
    ${link ? `<span class="row-chevron">${icon('chevron', 18)}</span>` : ''}`;
  return `<li>${link ? `<a class="row" href="${link}">${content}</a>` : `<div class="row">${content}</div>`}</li>`;
}

/** @param {object[]} items  registreringer eller poster fra state.spending(), alle i kategorien */
export function openCategorySheet(category, items) {
  openSheet({
    title: CATEGORIES[category].label,
    body: `<ul class="sheet-list">${sources(items).map(row => sourceRow(row, category)).join('')}</ul>`,
    onMount(el, close) {
      el.querySelectorAll('a.row').forEach(a => a.addEventListener('click', () => close()));
    }
  });
}

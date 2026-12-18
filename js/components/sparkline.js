// Tynn linjegraf over hvordan totalsummen har vokst de siste dagene.

import * as stats from '../stats.js';

const WIDTH = 390;
const HEIGHT = 76;
const PAD_Y = 10;

/**
 * Totalsum ved slutten av hver dag, de siste `days` dagene (eldste først).
 * Summen er kumulativ, så linjen kan bare gå opp eller være flat.
 */
export function dailyTotals(entries, days = 30, now = new Date()) {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const ends = [];
  for (let i = days - 1; i >= 0; i--) ends.push(stats.addDays(today, 1 - i));
  const sorted = [...entries].sort((a, b) => a.at.localeCompare(b.at));
  const totals = [];
  let sum = 0;
  let j = 0;
  for (const end of ends) {
    while (j < sorted.length && new Date(sorted[j].at) < end) sum += sorted[j++].amount;
    totals.push(sum);
  }
  return totals;
}

export function sparkline(entries) {
  const values = dailyTotals(entries);
  const min = values[0];
  const max = values[values.length - 1];
  const flat = max === min;
  const step = WIDTH / (values.length - 1);
  const y = v => (flat ? HEIGHT - PAD_Y : HEIGHT - PAD_Y - ((v - min) / (max - min)) * (HEIGHT - 2 * PAD_Y));
  const points = values.map((v, i) => `${(i * step).toFixed(1)} ${y(v).toFixed(1)}`);
  const last = points[points.length - 1].split(' ');
  return `
    <svg class="sparkline" viewBox="0 0 ${WIDTH} ${HEIGHT}" preserveAspectRatio="none" fill="none" aria-hidden="true">
      <path class="${flat ? 'is-empty' : ''}" d="M${points.join(' L')}" stroke-width="2.25" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/>
      ${flat ? '' : `<circle cx="${last[0]}" cy="${last[1]}" r="4"/>`}
    </svg>`;
}

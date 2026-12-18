// Fun facts som små nøkkeltallkort, basert på mine faktiske tall.
//
// Regnestykkene bruker sluttverdien av en annuitet med årlige innskudd:
//   FV = P · ((1 + r)^n − 1) / r
// der P er årlig sparing (ukesnitt · 52), r er antatt årlig avkastning og n er antall år.

import * as stats from './stats.js';
import { kr, int, plural } from './format.js';

/** Fast antatt årlig avkastning. Bare en illustrasjon, ikke en garanti. */
export const ASSUMED_RETURN = 0.07;

export const DISCLAIMER = `«Om … år» er en illustrasjon med ${Math.round(ASSUMED_RETURN * 100)} % antatt årlig avkastning, ikke en garanti.`;

/**
 * Eksempelpriser for sammenligninger, i øre. Juster fritt.
 * one/many: entall og flertall etter tallet. neuter: true gir «ett» i stedet for «én».
 * note: liten tekst under tallet (én linje). Prisene er omtrentlige eksempler.
 */
export const PRICES = [
  { price: 16000, one: 'kinobillett', many: 'kinobilletter', note: 'Eksempelpris 160 kr' },
  { price: 14900, one: 'måned strømming', many: 'måneder strømming', note: '149 kr i måneden' },
  { price: 35000, one: 'middag ute', many: 'middager ute', note: 'Eksempelpris 350 kr' },
  { price: 85000, one: 'månedskort', many: 'månedskort', neuter: true, note: 'Kollektiv, 850 kr' },
  { price: 100000, one: 'flybillett', many: 'flybilletter', note: 'Oslo–Bergen, 1 000 kr' }
];

export function futureValue(annual, rate, years) {
  return annual * ((Math.pow(1 + rate, years) - 1) / rate);
}

/** Runder til et tall som er naturlig å si høyt: 255 810 kr → 256 000 kr. */
export function roundNice(ore) {
  const kroner = ore / 100;
  const step = kroner >= 10000 ? 1000 : kroner >= 1000 ? 100 : 10;
  return Math.round(kroner / step) * step * 100;
}

function count(n, neuter = false) {
  if (n === 1) return neuter ? 'ett' : 'én';
  return int(n);
}

function monthCard(entries, now) {
  const [start, end] = stats.periodRange('maned', now);
  const inMonth = stats.between(entries, start, end);
  return {
    label: 'Denne måneden',
    value: kr(stats.total(inMonth)),
    sub: `${int(inMonth.length)} ${plural(inMonth.length, 'registrering', 'registreringer')}`
  };
}

function futureCard(weekly, years) {
  return {
    label: `Om ${years} år`,
    value: kr(roundNice(futureValue(weekly * 52, ASSUMED_RETURN, years))),
    sub: `Med ${kr(weekly)} i uka`,
    accent: true,
    projection: true
  };
}

function comparisonCards(total) {
  const cards = [];
  for (const item of PRICES) {
    const n = Math.floor(total / item.price);
    if (n >= 1 && n <= 500) {
      cards.push({ label: 'Tilsvarer', value: `${count(n, item.neuter)} ${plural(n, item.one, item.many)}`, sub: item.note });
    }
  }
  const cheapest = PRICES.reduce((a, b) => (a.price <= b.price ? a : b));
  if (total > 0 && total < cheapest.price) {
    cards.push({ label: 'Snart', value: `${kr(cheapest.price - total)} igjen`, sub: `til ${count(1, cheapest.neuter)} ${cheapest.one}` });
  }
  return cards;
}

function topHabitCard(entries, habitName) {
  const rows = stats.byHabit(entries, new Date(0), new Date(8.64e15));
  if (rows.length < 2) return [];
  const top = rows[0];
  return [{
    label: 'Største post',
    value: habitName(top.habitId),
    sub: `${kr(top.sum)}, ${count(top.count)} ${plural(top.count, 'gang', 'ganger')}`
  }];
}

/**
 * Kortene på hjemskjermen, i rekkefølgen de vises.
 * @param {object[]} entries
 * @param {(id: string) => string} habitName
 */
export function buildInsights(entries, habitName, now = new Date()) {
  if (!entries.length) return [];
  // Ukesnittet rundes til hele kroner først, så kortene og regnestykket stemmer overens.
  const weekly = Math.round(stats.weeklyRate(entries, now) / 100) * 100;
  const cards = [monthCard(entries, now)];
  if (weekly >= 100) {
    cards.push(futureCard(weekly, 20));
    cards.push({ label: 'På ett år', value: kr(roundNice(weekly * 52)), sub: 'I dagens tempo' });
  }
  cards.push(...comparisonCards(stats.total(entries)));
  if (weekly >= 100) cards.push(futureCard(weekly, 10));
  cards.push(...topHabitCard(entries, habitName));
  return cards;
}

// Fun facts basert på mine faktiske tall.
//
// Regnestykkene bruker sluttverdien av en annuitet med årlige innskudd:
//   FV = P · ((1 + r)^n − 1) / r
// der P er årlig sparing (ukesnitt · 52), r er antatt årlig avkastning og n er antall år.

import * as stats from './stats.js';
import { kr, int, plural } from './format.js';

/** Fast antatt årlig avkastning. Bare en illustrasjon, ikke en garanti. */
export const ASSUMED_RETURN = 0.07;

/** Antall år det regnes på i sparefaktaene. */
const HORIZONS = [10, 20];

/**
 * Eksempelpriser for sammenligninger, i øre. Juster fritt.
 * one/many er entall og flertall slik de står etter tallet. neuter: true gir «ett» i stedet for «én».
 * Prisene er omtrentlige eksempler, ikke oppdaterte markedspriser.
 */
export const PRICES = [
  { price: 16000, one: 'kinobillett', many: 'kinobilletter' },
  { price: 14900, one: 'måned med en strømmetjeneste', many: 'måneder med en strømmetjeneste' },
  { price: 35000, one: 'middag på restaurant', many: 'middager på restaurant' },
  { price: 85000, one: 'månedskort for kollektivtransport', many: 'månedskort for kollektivtransport', neuter: true },
  { price: 100000, one: 'flybillett Oslo–Bergen', many: 'flybilletter Oslo–Bergen' }
];

const DISCLAIMER = `Illustrasjon basert på antatt årlig avkastning på ${Math.round(ASSUMED_RETURN * 100)} %. Ikke en garanti.`;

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

function savingsFacts(entries, now) {
  // Ukesnittet rundes til hele kroner først, så teksten og regnestykket stemmer overens.
  const weekly = Math.round(stats.weeklyRate(entries, now) / 100) * 100;
  if (weekly < 100) return [];
  const annual = weekly * 52;
  const facts = HORIZONS.map(years => {
    const withReturn = roundNice(futureValue(annual, ASSUMED_RETURN, years));
    const without = annual * years;
    return {
      kicker: 'Om noen år',
      text: `Sparer du ${kr(weekly)} i uka i ${years} år, kan det bli rundt ${kr(withReturn)}. Uten avkastning blir det ${kr(without)}.`,
      note: DISCLAIMER
    };
  });
  facts.push({
    kicker: 'På ett år',
    text: `Fortsetter du som nå, sparer du rundt ${kr(roundNice(annual))} på ett år.`,
    note: `Basert på snittet ditt på ${kr(weekly)} i uka.`
  });
  return facts;
}

function comparisonFacts(total) {
  const facts = [];
  for (const item of PRICES) {
    const n = Math.floor(total / item.price);
    if (n >= 1 && n <= 500) {
      facts.push({
        kicker: 'Til sammenligning',
        text: `Det du har spart, tilsvarer ${count(n, item.neuter)} ${plural(n, item.one, item.many)}.`,
        note: `Eksempelpris: ${kr(item.price)}.`
      });
    }
  }
  const cheapest = PRICES.reduce((a, b) => (a.price <= b.price ? a : b));
  if (total > 0 && total < cheapest.price) {
    facts.push({
      kicker: 'Snart',
      text: `Du mangler ${kr(cheapest.price - total)} på ${count(1, cheapest.neuter)} ${cheapest.one}.`,
      note: `Eksempelpris: ${kr(cheapest.price)}.`
    });
  }
  return facts;
}

function habitFact(entries, habitName) {
  const rows = stats.byHabit(entries, new Date(0), new Date(8.64e15));
  if (rows.length < 2) return [];
  const top = rows[0];
  return [{
    kicker: 'Største post',
    text: `${habitName(top.habitId)} står for mest av sparingen: ${kr(top.sum)} fordelt på ${count(top.count)} ${plural(top.count, 'gang', 'ganger')}.`,
    note: ''
  }];
}

/**
 * Lager listen med fun facts. Rekkefølgen blander typene, så kortet ikke
 * viser tre regnestykker på rad.
 * @param {object[]} entries  registreringer
 * @param {(id: string) => string} habitName
 */
export function buildFacts(entries, habitName, now = new Date()) {
  if (!entries.length) return [];
  const total = stats.total(entries);
  const groups = [savingsFacts(entries, now), comparisonFacts(total), habitFact(entries, habitName)];
  const mixed = [];
  for (let i = 0; groups.some(g => g.length > i); i++) {
    groups.forEach(g => { if (g[i]) mixed.push(g[i]); });
  }
  return mixed;
}

// Fun facts til oppstartsskjermen.
//
// De fleste faktaene regnes ut fra vanenes standardbeløp, så de stemmer også
// når det er lite logget. Ukesnittet brukes bare når det finnes nok historikk.
//
// Sluttverdi av sparing med årlige innskudd (annuitet):
//   FV = P · ((1 + r)^n − 1) / r
// der P er årlig sparing, r er antatt årlig avkastning og n er antall år.

import * as stats from './stats.js';
import { kr, int, plural } from './format.js';

/** Fast antatt årlig avkastning. Bare en illustrasjon, ikke en garanti. */
export const ASSUMED_RETURN = 0.07;

const DISCLAIMER = `Illustrasjon med ${Math.round(ASSUMED_RETURN * 100)} % antatt årlig avkastning, ikke en garanti.`;

// Ukesnittet brukes først når det er logget over minst så lang tid og så mange ganger.
const MIN_HISTORY_DAYS = 14;
const MIN_ENTRIES = 5;

/**
 * Eksempelpriser for sammenligninger, i øre. Juster fritt.
 * one/many: entall og flertall etter tallet. neuter: true gir «ett» i stedet for «én».
 * Prisene er omtrentlige eksempler.
 */
export const PRICES = [
  { price: 14900, one: 'måned med strømmetjeneste', many: 'måneder med strømmetjeneste' },
  { price: 16000, one: 'kinobillett', many: 'kinobilletter' },
  { price: 35000, one: 'middag ute', many: 'middager ute' },
  { price: 85000, one: 'månedskort for kollektivtransport', many: 'månedskort for kollektivtransport', neuter: true },
  { price: 100000, one: 'flybillett Oslo–Bergen', many: 'flybilletter Oslo–Bergen' }
];

const LAST_KEY = 'fristet.lastFact';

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

function priceNote(item) {
  return `Eksempelpris: ${kr(item.price)}.`;
}

/** Fakta per vane, ut fra standardbeløpet. */
function habitFacts(habits) {
  const facts = [];
  for (const h of habits) {
    facts.push({ text: `Dropper du «${h.name}» én gang i uka, sparer du ${kr(h.amount * 52)} i året.`, note: '' });
    const weekdays = h.amount * 5 * 52;
    facts.push({
      text: `Dropper du «${h.name}» hver ukedag og investerer pengene, kan det bli rundt ${kr(roundNice(futureValue(weekdays, ASSUMED_RETURN, 10)))} på ti år.`,
      note: `${kr(h.amount)} fem dager i uka. ${DISCLAIMER}`
    });
  }
  return facts;
}

/** Fakta ut fra det som faktisk er spart. */
function totalFacts(entries) {
  const total = stats.total(entries);
  if (total <= 0) return [];
  const facts = [];
  for (const item of PRICES) {
    const n = Math.floor(total / item.price);
    if (n >= 1 && n <= 500) {
      facts.push({ text: `Det du har spart, tilsvarer ${count(n, item.neuter)} ${plural(n, item.one, item.many)}.`, note: priceNote(item) });
    }
  }
  const next = PRICES.find(item => item.price > total);
  if (next) {
    facts.push({ text: `Du mangler ${kr(next.price - total)} på ${count(1, next.neuter)} ${next.one}.`, note: priceNote(next) });
  }
  if (entries.length >= 2) {
    facts.push({ text: `Du har latt være å kjøpe noe ${int(entries.length)} ganger. Til sammen er det ${kr(total)}.`, note: '' });
  }
  return facts;
}

/** Fakta som krever litt historikk: ukesnitt og sammenligning med forrige uke. */
function historyFacts(entries, now) {
  const facts = [];
  if (!entries.length) return facts;
  const first = new Date(entries.reduce((min, e) => (e.at < min ? e.at : min), entries[0].at));
  const days = (now - first) / 86400000;
  if (days >= MIN_HISTORY_DAYS && entries.length >= MIN_ENTRIES) {
    const weekly = Math.round(stats.weeklyRate(entries, now) / 100) * 100;
    if (weekly >= 100) {
      facts.push({
        text: `Sparer du ${kr(weekly)} i uka i 20 år, kan det bli rundt ${kr(roundNice(futureValue(weekly * 52, ASSUMED_RETURN, 20)))}.`,
        note: `Basert på snittet ditt. ${DISCLAIMER}`
      });
    }
  }
  const [thisStart, thisEnd] = stats.periodRange('uke', now);
  const lastStart = stats.addDays(thisStart, -7);
  const thisWeek = stats.sumBetween(entries, thisStart, thisEnd);
  const lastWeek = stats.sumBetween(entries, lastStart, thisStart);
  if (thisWeek > 0 && lastWeek > 0) {
    facts.push({ text: `Denne uka har du spart ${kr(thisWeek)}, mot ${kr(lastWeek)} forrige uke.`, note: '' });
  }
  return facts;
}

/** Alle fakta som gir mening for dataene akkurat nå. */
export function buildFacts(entries, habits, now = new Date()) {
  return [...totalFacts(entries), ...historyFacts(entries, now), ...habitFacts(habits)];
}

/** Velger et tilfeldig faktum, men ikke det samme som sist. */
export function pickFact(entries, habits, now = new Date()) {
  const facts = buildFacts(entries, habits, now);
  if (!facts.length) return null;
  let last = null;
  try { last = localStorage.getItem(LAST_KEY); } catch { /* ikke viktig */ }
  const pool = facts.length > 1 ? facts.filter(f => f.text !== last) : facts;
  const fact = pool[Math.floor(Math.random() * pool.length)];
  try { localStorage.setItem(LAST_KEY, fact.text); } catch { /* ikke viktig */ }
  return fact;
}

// Fun facts til oppstartsskjermen. Hvert faktum er én kort tekst.
//
// De fleste faktaene regnes ut fra vanenes standardbeløp, så de stemmer også
// når det er lite logget. Ukesnittet brukes bare når det finnes nok historikk.
//
// Sparingen skjer gjennom hele året, så regnestykket er en annuitet med ukentlige
// innskudd og rentes rente hver uke:
//
//   FV = P · ((1 + i)^m − 1) / i
//
// der P er sparing per uke, m = n · u er antall innskudd (n år, u uker per år) og
// i er den ukentlige renten som tilsvarer den årlige avkastningen r:
//
//   i = (1 + r)^(1/u) − 1      (ekvivalent periodisk rente, slik at (1 + i)^u = 1 + r)
//
// Innskuddet regnes på slutten av hver uke (etterskuddsannuitet).
// Kilde: Olivier, «Business Math: A Step-by-Step Handbook» (Lyryx/eCampusOntario),
// formel 11.2A (sluttverdi av etterskuddsannuitet), med ekvivalent periodisk rente
// i_eq = (1 + i)^(C/Y ÷ P/Y) − 1 for generelle annuiteter, og formel 9.4 (renteomregning).
// Et år har 365,25 / 7 ≈ 52,18 uker. Det brukes overalt, så årssummer og
// sluttverdier regnes med samme antall uker. tests/math.test.mjs sjekker
// formelen mot en simulering uke for uke.

import * as stats from './stats.js';
import { kr, int, plural } from './format.js';

/** Fast antatt årlig avkastning. Bare en illustrasjon, ikke en garanti. */
export const ASSUMED_RETURN = 0.07;

/** Gjennomsnittlig antall uker i et år (gregoriansk kalender). */
export const WEEKS_PER_YEAR = 365.25 / 7;

/** Gjennomsnittlig antall ukedager (mandag–fredag) i et år, uten helligdager. */
export const WEEKDAYS_PER_YEAR = WEEKS_PER_YEAR * 5;

// Avkastningen står i selve setningen, så det er tydelig at tallet er et regnestykke.
const pctText = () => `${Math.round(ASSUMED_RETURN * 100)} %`;

// Ukesnittet brukes først når det er logget over minst så lang tid og så mange ganger.
const MIN_HISTORY_DAYS = 14;
const MIN_ENTRIES = 5;

/**
 * Priser for sammenligninger, i øre, med kilde. Sjekk og oppdater når prisene endres.
 * one/many: entall og flertall etter tallet. neuter: true gir «ett» i stedet for «én».
 * Lista er sortert etter pris (testen sjekker det).
 */
export const PRICES = [
  {
    // Spotify Premium Individual, 139 kr/mnd. spotify.com/no/premium, sjekket desember 2026.
    price: 13900, one: 'måned med Spotify Premium', many: 'måneder med Spotify Premium'
  },
  {
    // Gjennomsnittlig billettpris på kino i Norge i 2025: 142,70 kr. Film & Kino, Årbok 2025.
    price: 14270, one: 'kinobillett', many: 'kinobilletter'
  },
  {
    // Netflix Standard, 149 kr/mnd. help.netflix.com/nb-NO (planer og priser), sjekket desember 2026.
    price: 14900, one: 'måned med Netflix', many: 'måneder med Netflix'
  },
  {
    // Ruter 30-dagersbillett, voksen, sone 1 (Oslo): 495 kr fra 1. november 2026.
    // Prisen er satt ned med statlig tilskudd som i utgangspunktet varer til april 2027. ruter.no
    price: 49500, one: 'månedskort på Ruter', many: 'månedskort på Ruter', neuter: true
  },
  {
    // Ruter 365-dagersbillett, voksen, sone 1: 7 550 kr. ruter.no, sjekket desember 2026.
    price: 755000, one: 'årskort på Ruter', many: 'årskort på Ruter', neuter: true
  }
];

const LAST_KEY = 'fristet.lastFact';

/** Sluttverdi av et fast ukentlig beløp etter `years` år, med årlig avkastning `rate`. */
export function futureValue(weekly, rate, years) {
  const deposits = WEEKS_PER_YEAR * years;
  if (rate === 0) return weekly * deposits;
  const weeklyRate = Math.pow(1 + rate, 1 / WEEKS_PER_YEAR) - 1;
  return weekly * ((Math.pow(1 + weeklyRate, deposits) - 1) / weeklyRate);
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

/** Fakta per vane, ut fra standardbeløpet. Vanens navn står først i setningen. */
function habitFacts(habits) {
  const facts = [];
  for (const h of habits) {
    facts.push(`${h.name} én gang i uka koster rundt ${kr(roundNice(h.amount * WEEKS_PER_YEAR))} i året.`);
    const perWeek = h.amount * 5;
    facts.push(
      `${h.name} hver ukedag i ti år blir rundt ${kr(roundNice(h.amount * WEEKDAYS_PER_YEAR * 10))}. ` +
      `Med ${pctText()} avkastning i året kan det bli rundt ${kr(roundNice(futureValue(perWeek, ASSUMED_RETURN, 10)))}.`
    );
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
      facts.push(`Det du har spart, holder til ${count(n, item.neuter)} ${plural(n, item.one, item.many)}.`);
    }
  }
  // Det billigste som ikke er nådd ennå.
  const next = PRICES.filter(item => item.price > total).sort((a, b) => a.price - b.price)[0];
  if (next) {
    facts.push(`${kr(next.price - total)} til, så har du spart nok til ${count(1, next.neuter)} ${next.one}.`);
  }
  if (entries.length >= 2) {
    facts.push(`Du har sagt nei ${int(entries.length)} ganger. Det har gitt ${kr(total)}.`);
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
      facts.push(
        `Du sparer ${kr(weekly)} i uka i snitt. ` +
        `Fortsetter du i 20 år med ${pctText()} avkastning, kan det bli rundt ${kr(roundNice(futureValue(weekly, ASSUMED_RETURN, 20)))}.`
      );
    }
  }
  const [thisStart, thisEnd] = stats.periodRange('uke', now);
  const lastStart = stats.addDays(thisStart, -7);
  const thisWeek = stats.sumBetween(entries, thisStart, thisEnd);
  const lastWeek = stats.sumBetween(entries, lastStart, thisStart);
  if (thisWeek > 0 && lastWeek > 0) {
    facts.push(`Du har spart ${kr(thisWeek)} denne uka, mot ${kr(lastWeek)} forrige uke.`);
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
  const pool = facts.length > 1 ? facts.filter(f => f !== last) : facts;
  const fact = pool[Math.floor(Math.random() * pool.length)];
  try { localStorage.setItem(LAST_KEY, fact); } catch { /* ikke viktig */ }
  return fact;
}

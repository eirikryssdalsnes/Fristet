// Tester for regnestykkene i Fristet. Kjøres med: node tests/math.test.mjs
// Ingen avhengigheter. Filene som testes bruker bare ren JavaScript (og localStorage
// i pickFact, som ikke testes her).

import assert from 'node:assert/strict';
import { futureValue, roundNice, PRICES, WEEKS_PER_YEAR, buildFacts } from '../js/funfacts.js';
import { shares, progressPct, weeklyRate, isSpent, byHabit, mostUsed } from '../js/stats.js';
import { niceCeil, stepPoints } from '../js/components/sparkline.js';

let failed = 0;
function test(name, fn) {
  try {
    fn();
    console.log(`ok   ${name}`);
  } catch (err) {
    failed += 1;
    console.log(`FEIL ${name}\n     ${err.message}`);
  }
}

const close = (a, b, tolerance, msg) =>
  assert.ok(Math.abs(a - b) <= tolerance, `${msg ?? ''} ${a} ≠ ${b} (±${tolerance})`);

// Simulerer uke for uke: renten for uka legges til, så kommer innskuddet (etterskudd).
function simulate(weekly, rate, weeks) {
  const weeklyRate = Math.pow(1 + rate, 1 / WEEKS_PER_YEAR) - 1;
  let balance = 0;
  for (let w = 0; w < weeks; w++) balance = balance * (1 + weeklyRate) + weekly;
  return balance;
}

test('ukerente gir nøyaktig 7 % på et år', () => {
  const weeklyRate = Math.pow(1.07, 1 / WEEKS_PER_YEAR) - 1;
  close(Math.pow(1 + weeklyRate, WEEKS_PER_YEAR), 1.07, 1e-12);
});

test('sluttverdi stemmer med simulering uke for uke', () => {
  // Et år er ikke et helt antall uker, så sammenlign på hele uker: years = uker / WEEKS_PER_YEAR.
  for (const weeks of [52, 260, 521, 1043]) {
    const years = weeks / WEEKS_PER_YEAR;
    close(futureValue(20000, 0.07, years), simulate(20000, 0.07, weeks), 1e-6 * weeks * 20000);
  }
});

test('sluttverdi med 0 % er bare summen av innskuddene', () => {
  close(futureValue(10000, 0, 10), 10000 * WEEKS_PER_YEAR * 10, 1e-6);
});

test('sluttverdi er større enn innskuddene når avkastningen er positiv', () => {
  const fv = futureValue(12000, 0.07, 20);
  assert.ok(fv > 12000 * WEEKS_PER_YEAR * 20);
});

test('kjent verdi: 120 kr i uka i 20 år med 7 %', () => {
  // Uavhengig regnet: i = 1,07^(7/365,25) − 1, m = 20 · 365,25/7.
  const i = Math.pow(1.07, 7 / 365.25) - 1;
  const m = 20 * 365.25 / 7;
  const expected = 12000 * (Math.pow(1 + i, m) - 1) / i;
  close(futureValue(12000, 0.07, 20), expected, 1e-6);
  // 265 401 kr, altså rundt 265 000 kr. Med ett innskudd i året (6 261 kr) blir det
  // bare rundt 257 000 kr, fordi sparingen i løpet av året da ikke får avkastning.
  close(expected / 100, 265401.06, 0.01);
  assert.equal(roundNice(expected), 26500000);
});

test('roundNice runder til naturlige tall', () => {
  assert.equal(roundNice(25581000), 25600000); // 255 810 kr → 256 000 kr
  assert.equal(roundNice(234799), 230000);      // 2 347,99 kr → 2 300 kr
  assert.equal(roundNice(98700), 99000);        // 987 kr → 990 kr (under 1 000 kr: nærmeste 10)
});

test('andeler summerer alltid til 100', () => {
  assert.deepEqual(shares([1, 1, 1]), [34, 33, 33]);
  assert.deepEqual(shares([0, 0]), [0, 0]);
  assert.deepEqual(shares([5]), [100]);
  for (let t = 0; t < 2000; t++) {
    const values = Array.from({ length: 1 + (t % 7) }, () => Math.floor(Math.random() * 100000));
    const result = shares(values);
    if (values.some(v => v > 0)) assert.equal(result.reduce((s, v) => s + v, 0), 100, values.join(','));
  }
});

test('fremdrift viser ikke 100 % før målet er nådd', () => {
  assert.equal(progressPct(199900, 200000), 99);
  assert.equal(progressPct(200000, 200000), 100);
  assert.equal(progressPct(300000, 200000), 100);
  assert.equal(progressPct(0, 200000), 0);
});

test('ukesnitt: totalt delt på antall uker siden første registrering', () => {
  const now = new Date('2026-12-18T12:00:00');
  const first = new Date(now - 28 * 86400000).toISOString();
  const entries = [{ at: first, amount: 40000 }, { at: now.toISOString(), amount: 40000 }];
  assert.equal(weeklyRate(entries, now), 20000);
});

test('niceCeil gir 1, 2 eller 5 ganger en tierpotens', () => {
  assert.equal(niceCeil(87), 100);
  assert.equal(niceCeil(120), 200);
  assert.equal(niceCeil(4100), 5000);
  assert.equal(niceCeil(5000), 5000);
});

test('prisene er sortert, heltall i øre og positive', () => {
  for (let k = 0; k < PRICES.length; k++) {
    assert.ok(Number.isInteger(PRICES[k].price) && PRICES[k].price > 0);
    if (k) assert.ok(PRICES[k].price >= PRICES[k - 1].price, 'PRICES skal være sortert');
  }
});

test('fun facts: tallene i setningene stemmer', () => {
  const habits = [{ id: 'a', name: 'Kaffe på toget', amount: 4500 }];
  const now = new Date('2026-12-18T12:00:00');
  const entries = Array.from({ length: 10 }, (_, k) => ({
    habitId: 'a', amount: 4500, at: new Date(now - (k * 3 + 1) * 86400000).toISOString()
  }));
  const facts = buildFacts(entries, habits, now);
  assert.ok(facts.some(f => f.includes('holder til tre kinobilletter') || f.includes('holder til 3 kinobilletter')),
    'skal finne 450 kr / 142,70 kr = 3 kinobilletter');
  assert.ok(facts.some(f => f.startsWith('Kaffe på toget én gang i uka koster rundt 2') && f.includes('300')),
    '45 kr · 52,18 uker = 2 348 kr ≈ 2 300 kr');
  for (const f of facts) assert.ok(!/NaN|undefined|Infinity/.test(f), f);
});

test('bare registreringer med type «spent» er kjøp', () => {
  assert.equal(isSpent({ type: 'spent' }), true);
  assert.equal(isSpent({ type: 'saved' }), false);
  assert.equal(isSpent({}), false);
});

test('kjøp uten vane samles i én gruppe', () => {
  const at = '2026-12-18T12:00:00.000Z';
  const rows = byHabit([
    { habitId: null, amount: 24950, at }, { habitId: 'a', amount: 4500, at }, { habitId: null, amount: 1000, at }
  ], new Date(0), new Date(8.64e15));
  assert.deepEqual(rows, [{ habitId: null, sum: 25950, count: 2 }, { habitId: 'a', sum: 4500, count: 1 }]);
});

test('de mest brukte vanene velges, i fast rekkefølge', () => {
  const habits = ['a', 'b', 'c', 'd', 'e'].map(id => ({ id }));
  const log = ids => [...ids].map(habitId => ({ habitId }));
  const ids = entries => mostUsed(habits, entries, 3).map(h => h.id).join('');
  assert.equal(ids([]), 'abc');
  assert.equal(ids(log('eeedda')), 'ade');
  assert.equal(ids(log('dcba')), 'abc'); // likt antall: den som står først i lista
  assert.equal(ids([...log('e'), { habitId: null }, { habitId: null }]), 'abe');
  assert.equal(mostUsed(habits.slice(0, 2), [], 3).length, 2);
});

test('linjegrafen går aldri bakover i tid', () => {
  const now = new Date('2026-12-18T12:00:00');
  const entries = [20, 5, 4.99, 4.98, 1, 0.001].map(d => ({ amount: 4500, at: new Date(now - d * 86400000).toISOString() }));
  const { points } = stepPoints(entries, now);
  for (let k = 1; k < points.length; k++) assert.ok(points[k][0] >= points[k - 1][0], `punkt ${k}`);
});

// icons.js er ren JavaScript uten DOM, så den kan også testes her.
const { HABIT_ICONS, GOAL_ICONS } = await import('../js/components/icons.js');
test('ikonnøkler som allerede er lagret, finnes fortsatt', () => {
  for (const key of ['kaffe', 'sparkesykkel', 'brus', 'godteri', 'ol', 'mat', 'bil', 'shopping', 'strommetjeneste', 'mynt']) {
    assert.ok(HABIT_ICONS[key], `vaneikon ${key}`);
  }
  for (const key of ['flagg', 'fly', 'ferie', 'ball', 'sykkel', 'bil', 'hus', 'hodetelefoner', 'mobil', 'gave']) {
    assert.ok(GOAL_ICONS[key], `målikon ${key}`);
  }
});

if (failed) {
  console.log(`\n${failed} test(er) feilet`);
  process.exit(1);
}
console.log('\nAlle tester bestått');

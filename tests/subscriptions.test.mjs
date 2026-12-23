// Tester for faste trekk: datoer, summer og forslag fra kjøpene.
// Kjøres med: TZ=Europe/Oslo node tests/subscriptions.test.mjs
// Alle navn, datoer og beløp er oppdiktet.

import assert from 'node:assert/strict';
import { nextDraw, yearTotal, monthTotal, monthDraws, byNextDraw, iconFor } from '../js/subscriptions.js';
import { findSubscriptions } from '../js/subscription-finder.js';
import { recognize } from '../js/bank/recognize.js';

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

const sub = (name, amount, firstOn, interval = 1) => ({ name, amount, firstOn, interval });
const TODAY = '2026-12-22';

test('neste trekk er i dag eller senere', () => {
  assert.equal(nextDraw(sub('a', 1, '2026-12-22'), TODAY), '2026-12-22');
  assert.equal(nextDraw(sub('a', 1, '2026-12-21'), TODAY), '2027-01-21');
  assert.equal(nextDraw(sub('a', 1, '2027-02-14'), TODAY), '2027-02-14');
  assert.equal(nextDraw(sub('a', 1, '2024-05-28'), TODAY), '2026-12-28');
});

test('kvartal, halvår og år', () => {
  assert.equal(nextDraw(sub('a', 1, '2026-10-01', 3), TODAY), '2027-01-01');
  assert.equal(nextDraw(sub('a', 1, '2026-05-10', 6), TODAY), '2027-05-10');
  assert.equal(nextDraw(sub('a', 1, '2025-02-14', 12), TODAY), '2027-02-14');
});

test('den 31. blir siste dag i korte måneder, og den 31. igjen etterpå', () => {
  const s = sub('a', 1, '2026-12-31');
  assert.equal(nextDraw(s, '2027-02-01'), '2027-02-28');
  assert.equal(nextDraw(s, '2027-03-01'), '2027-03-31');
  assert.equal(nextDraw(s, '2028-02-01'), '2028-02-29');
  assert.equal(nextDraw(sub('a', 1, '2024-02-29', 12), '2026-12-22'), '2027-02-28');
});

test('sum per år og måned', () => {
  const list = [sub('Leie', 750000, TODAY), sub('Avis', 118800, TODAY, 12), sub('Kvartal', 30000, TODAY, 3), sub('Halvår', 60000, TODAY, 6)];
  assert.equal(yearTotal(list), 9000000 + 118800 + 120000 + 120000);
  assert.equal(monthTotal(list), 750000 + 9900 + 10000 + 10000);
  assert.equal(monthTotal([sub('a', 10000, TODAY, 12)]), 833);
  assert.equal(yearTotal([]), 0);
});

test('måneden: én prikk per dag, og det som gjenstår', () => {
  const { days, left } = monthDraws([
    sub('Leie', 750000, '2026-12-01'), sub('Trening', 44900, '2026-11-01'), sub('Sky', 3900, '2026-12-24'),
    sub('I dag', 1000, '2026-12-22'), sub('Starter i januar', 9900, '2027-01-05'), sub('Avis', 118800, '2026-02-14', 12)
  ], TODAY);
  assert.deepEqual(days, [{ day: 1, passed: true }, { day: 22, passed: false }, { day: 24, passed: false }]);
  assert.equal(left, 4900);
});

test('sortert etter neste trekk', () => {
  const list = [sub('Leie', 9, '2026-12-01'), sub('Sky', 1, '2026-12-24'), sub('Avis', 1, '2026-02-14', 12)];
  assert.deepEqual(byNextDraw(list, TODAY).map(r => [r.subscription.name, r.next]),
    [['Sky', '2026-12-24'], ['Leie', '2027-01-01'], ['Avis', '2027-02-14']]);
});

let nextId = 0;
const buy = (merchantId, bookedOn, amount, more = {}) => ({
  id: String(nextId++), merchantId, bookedOn, amount, isPurchase: true, direction: 'out',
  bankType: 'Visa varekjøp/uttak', rawText: merchantId.toUpperCase(), ...more
});
const giro = (rawText, bookedOn, amount) => buy('', bookedOn, amount, { merchantId: null, isPurchase: false, bankType: 'Avtalegiro', rawText });
const merchantOf = id => (id ? { id, name: id, icon: recognize(id).icon, category: null } : undefined);
const find = (list, subscriptions = []) => findSubscriptions(list, subscriptions, merchantOf).map(f => `${f.name} ${f.amount} ${f.reason}`);
const monthly = (name, amount, count) => Array.from({ length: count }, (_, i) => buy(name, `2026-${12 - i}-05`, amount));

test('foreslår likt beløp tre måneder på rad, og to for det som ofte er abonnement', () => {
  assert.deepEqual(find(monthly('Boksen', 19900, 3)), ['Boksen 19900 monthly']);
  assert.deepEqual(find(monthly('Boksen', 19900, 2)), []);
  assert.deepEqual(find(monthly('Fjell Fitness', 39900, 2)), ['Fjell Fitness 39900 monthly']);
});

test('foreslår kjente tjenester og AvtaleGiro etter ett trekk', () => {
  assert.deepEqual(find([buy('Spotify', '2026-12-05', 13900)]), ['Spotify 13900 service']);
  assert.deepEqual(find([giro('UTLEIER AS', '2026-12-01', 500000)]), ['Utleier As 500000 giro']);
  assert.deepEqual(find([giro('NORDNET BANK', '2026-12-01', 50000)]), []); // sparing
});

test('foreslår aldri mat, kiosk og uteliv, selv med likt beløp hver måned', () => {
  for (const name of ['Rema 1000', 'Studentkafe', 'Kolonialen', 'Statoil', 'Narvesen', 'Magda', 'Flamme Burger']) {
    assert.deepEqual(find(monthly(name, 5900, 6)), [], name);
  }
});

test('foreslår ikke vanlige kjøp, privatpersoner eller det som har stoppet', () => {
  assert.deepEqual(find([buy('Boksen', '2026-10-05', 9900), buy('Boksen', '2026-11-05', 9900), buy('Boksen', '2026-11-20', 9900), buy('Boksen', '2026-12-05', 9900)]), []);
  assert.deepEqual(find([buy('Boksen', '2026-10-05', 9900), buy('Boksen', '2026-11-05', 9900), buy('Boksen', '2026-12-05', 10900)]), []);
  assert.deepEqual(find(monthly('Kari Nordmann', 50000, 4)), []);
  assert.deepEqual(find([buy('Spotify', '2026-10-05', 13900), buy('Rema 1000', '2026-12-20', 5000)]), []);
  assert.deepEqual(find([buy('Spotify', '2026-12-05', 13900), buy('Spotify', '2026-12-09', 13900)]), []);
});

test('foreslår ikke det du har avvist eller alt lagt inn, også under et annet navn', () => {
  const spotify = [buy('Spotify', '2026-12-05', 13900)];
  assert.deepEqual(find([{ ...spotify[0], notSubscription: true }]), []);
  assert.deepEqual(find(spotify, [sub('Spotify Familie', 1, '2026-01-20')]), []);
  assert.deepEqual(find(spotify, [{ ...sub('Musikk', 1, '2026-01-20'), merchantId: 'Spotify' }]), []);
  assert.deepEqual(find([giro('UTLEIER AS', '2026-12-01', 500000)], [sub('Leie', 500000, '2026-01-01')]), []);
  assert.deepEqual(find([giro('UTLEIER  AS', '2026-12-01', 510000)], [{ ...sub('Leie', 500000, '2026-01-15'), bankText: 'UTLEIER AS' }]), []);
});

test('Amex: fakturaen er ikke et abonnement, og et trekk er ikke uteblitt fordi Nordea er nyere', () => {
  assert.deepEqual(find([giro('AMERICAN EXPRESS', '2026-12-01', 90000)]), []);
  const amex = { bankType: 'American Express' };
  const list = [buy('SPOTIFY', '2026-11-10', 13900, amex), buy('KIWI', '2026-12-20', 5000)];
  assert.deepEqual(find(list), ['SPOTIFY 13900 service']);
  assert.deepEqual(find([...list, buy('KIWI', '2026-12-20', 5000, amex)]), []);
});

test('ikon ut fra navn', () => {
  const expected = { Leie: 'hus', Strøm: 'lyn', Strømming: 'strommetjeneste', Internett: 'wifi', Netflix: 'strommetjeneste', Spotify: 'musikk', 'iCloud+': 'sky', Treningssenter: 'trening', Mobil: 'mobil', Nettavis: 'avis', Nettleie: 'lyn', Skyss: 'buss', Ukjent: 'mynt' };
  for (const [name, key] of Object.entries(expected)) assert.equal(iconFor(name), key, name);
});

console.log(failed ? `\n${failed} feilet` : '\nAlle tester bestått');
process.exit(failed ? 1 : 0);

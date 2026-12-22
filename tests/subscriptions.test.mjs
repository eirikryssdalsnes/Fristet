// Tester for faste trekk: datoer, summer og forslag fra kjøpene.
// Kjøres med: TZ=Europe/Oslo node tests/subscriptions.test.mjs
// Alle navn, datoer og beløp er oppdiktet.

import assert from 'node:assert/strict';
import { nextDraw, yearTotal, monthTotal, monthDraws, byNextDraw, findMonthly, iconFor } from '../js/subscriptions.js';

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

const buy = (merchantId, bookedOn, amount) => ({ merchantId, bookedOn, amount, isPurchase: true });
const merchantOf = id => ({ id, name: id });

test('foreslår likt beløp med en måned mellom', () => {
  const found = findMonthly([buy('Musikk', '2026-10-28', 13900), buy('Musikk', '2026-11-27', 13900), buy('Rema', '2026-12-20', 21000)], [], merchantOf);
  assert.deepEqual(found, [{ merchantId: 'Musikk', name: 'Musikk', amount: 13900, months: 2, lastOn: '2026-11-27' }]);
});

test('foreslår ikke butikker du handler i ellers, enkeltkjøp eller det som har stoppet', () => {
  const list = [
    buy('Kiosk', '2026-11-10', 4500), buy('Kiosk', '2026-11-20', 4500), buy('Kiosk', '2026-12-10', 4500),
    buy('En gang', '2026-12-01', 9900),
    buy('Stoppet', '2026-08-01', 9900), buy('Stoppet', '2026-09-01', 9900),
    buy('Nytt beløp', '2026-11-05', 9900), buy('Nytt beløp', '2026-12-05', 10900)
  ];
  assert.deepEqual(findMonthly(list, [], merchantOf), []);
});

test('foreslår ikke det som alt er lagt inn, også når navnet er endret', () => {
  const list = [buy('Musikk', '2026-11-28', 13900), buy('Musikk', '2026-12-28', 13900)];
  assert.equal(findMonthly(list, [{ name: 'musikk' }], merchantOf).length, 0);
  assert.equal(findMonthly(list, [{ name: 'Noe annet', merchantId: 'Musikk' }], merchantOf).length, 0);
});

test('ikon ut fra navn', () => {
  const expected = { Leie: 'hus', Strøm: 'lyn', Strømming: 'strommetjeneste', Internett: 'wifi', Netflix: 'strommetjeneste', Spotify: 'musikk', 'iCloud+': 'sky', Treningssenter: 'trening', Mobil: 'mobil', Nettavis: 'avis', Nettleie: 'lyn', Skyss: 'buss', Ukjent: 'mynt' };
  for (const [name, key] of Object.entries(expected)) assert.equal(iconFor(name), key, name);
});

console.log(failed ? `\n${failed} feilet` : '\nAlle tester bestått');
process.exit(failed ? 1 : 0);

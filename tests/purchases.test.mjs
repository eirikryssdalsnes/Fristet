// Tester for prisøkning, butikksiden og søk.
// Kjøres med: TZ=Europe/Oslo node tests/purchases.test.mjs
// Alle navn, datoer og beløp er oppdiktet.

import assert from 'node:assert/strict';
import { priceChange } from '../js/price-change.js';
import { purchasesAt, yearsOf, yearSummary, searchPurchases } from '../js/purchases.js';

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

let nextId = 0;
const buy = (merchantId, bookedOn, amount, more = {}) =>
  ({ id: String(nextId++).padStart(3, '0'), merchantId, bookedOn, amount, isPurchase: true, direction: 'out', bankType: 'Visa varekjøp/uttak', rawText: merchantId.toUpperCase(), ...more });
const merchantOf = id => (id ? { id, name: id } : undefined);
const sub = (name, amount, firstOn, more = {}) => ({ id: name, name, amount, firstOn, interval: 1, merchantId: null, keptAmount: null, ...more });
const music = sub('Lydflyt', 13900, '2026-06-05');
const raised = (subscription, list) => priceChange(subscription, list, merchantOf)?.amount ?? null;

test('sier fra når siste trekk er høyere', () => {
  const list = [buy('Lydflyt', '2026-11-05', 13900), buy('Lydflyt', '2026-12-07', 14900)];
  assert.deepEqual(priceChange(music, list, merchantOf), { subscription: music, amount: 14900, bookedOn: '2026-12-07' });
  assert.equal(raised(music, list.slice(1)), 14900);
});

test('sier ikke fra når prisen er lik, lavere eller avvist', () => {
  assert.equal(raised(music, [buy('Lydflyt', '2026-12-05', 13900)]), null);
  assert.equal(raised(music, [buy('Lydflyt', '2026-12-05', 9900)]), null);
  assert.equal(raised({ ...music, keptAmount: 14900 }, [buy('Lydflyt', '2026-12-05', 14900)]), null);
  assert.equal(raised({ ...music, keptAmount: 14900 }, [buy('Lydflyt', '2026-12-05', 15900)]), 15900);
});

test('datoen må passe, også når abonnementet er lagt inn med neste trekk', () => {
  assert.equal(raised(music, [buy('Lydflyt', '2026-12-18', 14900)]), null);
  assert.equal(raised({ ...music, firstOn: '2027-01-05' }, [buy('Lydflyt', '2026-12-05', 14900)]), 14900);
  assert.equal(raised({ ...music, firstOn: '2026-01-31' }, [buy('Lydflyt', '2026-03-02', 14900)]), 14900);
  assert.equal(raised({ ...music, interval: 12, firstOn: '2025-12-05' }, [buy('Lydflyt', '2026-06-05', 14900)]), null);
});

test('tier når det er tvetydig: flere trekk, varierende regning, stort hopp', () => {
  assert.equal(raised(music, [buy('Lydflyt', '2026-12-05', 13900), buy('Lydflyt', '2026-12-06', 14900)]), null);
  assert.equal(raised(sub('Kraftlag', 60000, '2026-06-05'), [buy('Kraftlag', '2026-11-05', 55000), buy('Kraftlag', '2026-12-05', 70000)]), null);
  assert.equal(raised(music, [buy('Lydflyt', '2026-12-05', 29900)]), null);
});

test('svingninger i valuta er ikke en prisøkning', () => {
  const app = sub('Tekstapp', 24913, '2026-06-05');
  assert.equal(raised(app, [buy('Tekstapp', '2026-12-05', 25540)]), null);
  assert.equal(raised(app, [buy('Tekstapp', '2026-12-05', 27400)]), 27400);
});

test('et gammelt trekk teller ikke når det skulle ha kommet et nytt', () => {
  assert.equal(raised(music, [buy('Lydflyt', '2026-10-05', 14900), buy('Matbutikk', '2026-12-20', 5000)]), null);
  assert.equal(raised(music, [buy('Lydflyt', '2026-11-05', 14900), buy('Matbutikk', '2026-12-08', 5000)]), 14900);
});

test('navnet må passe som hele ord, eller butikken være koblet', () => {
  assert.equal(raised({ ...music, name: 'Lydflyt Familie' }, [buy('Lydflyt', '2026-12-05', 14900)]), 14900);
  assert.equal(raised({ ...music, name: 'Lyd' }, [buy('Lydflyt', '2026-12-05', 14900)]), null);
  assert.equal(raised({ ...music, name: 'Musikk', merchantId: 'Lydflyt' }, [buy('Lydflyt', '2026-12-05', 14900)]), 14900);
  assert.equal(raised(sub('Utleier', 750000, '2026-06-01'),
    [buy('', '2026-12-01', 770000, { merchantId: null, isPurchase: false, bankType: 'Avtalegiro', rawText: 'UTLEIER AS' })]), 770000);
});

test('året i en butikk: sum, antall, snitt og måneder', () => {
  const list = purchasesAt('Taxi', [buy('Taxi', '2026-01-31', 10000), buy('Taxi', '2026-12-01', 15050), buy('Taxi', '2025-12-31', 9900), buy('Kiosk', '2026-12-01', 100), buy('Taxi', '2026-12-02', 500, { isPurchase: false })]);
  assert.deepEqual(yearsOf(list), [2025, 2026]);
  const { sum, count, average, months } = yearSummary(list, 2026);
  assert.deepEqual([sum, count, average, months[0], months[11]], [25050, 2, 12500, 10000, 15050]);
  assert.equal(yearSummary([], 2026).average, 0);
});

test('søk på butikk og beløp', () => {
  const list = [buy('Taxi', '2026-12-01', 14900), buy('Kiosk', '2026-12-02', 14950), buy('Blå Kafé', '2026-12-03', 124050), buy('Rema 1000', '2026-12-04', 5000), buy('Kiosk', '2026-12-05', 1490)];
  const find = q => searchPurchases(q, list, merchantOf).map(t => t.amount);
  assert.deepEqual(find('taxi'), [14900]);
  assert.deepEqual(find('149'), [14950, 14900]);
  assert.deepEqual(find('149 kr'), [14950, 14900]);
  assert.deepEqual(find('149,5'), [14950]);
  assert.deepEqual(find('149,00'), [14900]);
  assert.deepEqual(find('1 240,50'), [124050]);
  assert.deepEqual(find('blå kafé'), [124050]);
  assert.deepEqual(find('1000'), [5000]);
  assert.deepEqual(find('  '), []);
});

console.log(failed ? `\n${failed} feilet` : '\nAlle tester bestått');
process.exit(failed ? 1 : 0);

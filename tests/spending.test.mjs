// Tester for totalt forbruk og kategorier.
// Kjøres med: TZ=Europe/Oslo node tests/spending.test.mjs
// Alle navn, datoer og beløp er oppdiktet.

import assert from 'node:assert/strict';
import { allSpending } from '../js/spending.js';
import { CATEGORIES, guessCategory, categoryForIcon } from '../js/categories.js';
import { MERCHANTS } from '../js/bank/merchants.js';
import { recognize } from '../js/bank/recognize.js';
import { HABIT_ICONS } from '../js/components/icons.js';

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

const line = (id, amount, more = {}) => ({
  id, amount, bookedOn: '2026-12-15', direction: 'out', isPurchase: true, bankType: 'Visa varekjøp/uttak',
  rawText: 'X', merchantId: 'm', reviewedAt: 'x', duplicateChecked: false, ...more
});
const entry = (id, amount, more = {}) =>
  ({ id, amount, type: 'spent', at: '2026-12-15T10:00:00.000Z', habitId: null, transactionId: null, ...more });
const sum = (lines, entries = []) => allSpending(lines, entries, () => ({})).reduce((s, x) => s + x.amount, 0);

test('kjøp og regninger teller, overføringer og sparing gjør ikke', () => {
  const other = (bankType, more) => line(bankType, 100, { isPurchase: false, merchantId: null, bankType, ...more });
  assert.equal(sum([
    line('a', 5000), other('Avtalegiro', { amount: 700 }), other('Betaling med kid', { amount: 30 }),
    other('Straksutbetaling'), other('Kontoregulering'), other('Straksinnbetaling', { direction: 'in' }),
    other('Avtalegiro', { rawText: 'NORDNET BANK' }), other('Visa varekjøp/uttak', { direction: 'in' })
  ]), 5730);
});

test('Amex-fakturaen telles bare når kjøpene på den ikke er importert', () => {
  const invoice = line('f', 90000, { isPurchase: false, merchantId: null, bankType: 'Avtalegiro', rawText: 'AMERICAN EXPRESS', bookedOn: '2026-12-15' });
  const amex = bookedOn => line(bookedOn, 5000, { bankType: 'American Express', bookedOn });
  assert.equal(sum([invoice]), 90000);
  assert.equal(sum([invoice, amex('2026-11-05')]), 5000);
  assert.equal(sum([invoice, amex('2026-12-10')]), 95000); // for nytt til å være på fakturaen
  assert.equal(sum([invoice, amex('2026-08-05')]), 95000);
  assert.equal(sum([invoice, line('n', 5000, { bookedOn: '2026-11-05' })]), 95000); // kjøp fra Nordea
});

test('ingenting telles to ganger', () => {
  assert.equal(sum([line('a', 5000)], [entry('e', 5000, { transactionId: 'a' })]), 5000);
  assert.equal(sum([line('a', 5000, { reviewedAt: null })], [entry('e', 5000)]), 5000);
  assert.equal(sum([line('a', 5000)], [entry('e', 5000)]), 10000); // besvart som to kjøp på kvitteringen
  assert.equal(sum([], [entry('e', 4500)]), 4500);
});

test('alle ord i ordlisten gir en kategori som finnes', () => {
  for (const m of MERCHANTS) {
    const key = m.category ?? categoryForIcon(m.icon);
    assert.ok(CATEGORIES[key] && key !== 'annet', m.name ?? String(m.pattern));
  }
  for (const icon of Object.keys(HABIT_ICONS)) assert.ok(CATEGORIES[categoryForIcon(icon)], icon);
});

test('butikker havner i riktig kategori', () => {
  const expected = {
    'REMA 1000 STORGATA': 'dagligvarer', 'STUDENTKAFE NHH': 'kantine', 'STATOIL TORGET': 'kiosk', 'NARVESEN 12': 'kiosk',
    'KOLONIALEN AS': 'kaffe', 'MAGDA': 'uteliv', 'SKYSS APP': 'transport', 'UBR* PENDING.UBER.COM': 'transport',
    'NORSK TIPPING APPLEPAY': 'pengespill', 'BERGEN KINO': 'underholdning', 'APOTEK 1 BERGEN': 'helse',
    'Vipps*Norges Handelshoeys': 'studier', 'HOTEL SOLGLØTT': 'reise', 'LILLE VINKEL SKO': 'shopping', 'LILLE': 'uteliv',
    'ESPRESSO HOUSE 12': 'kaffe', 'BURGER KING 5': 'mat', 'NOE UKJENT AS': 'annet'
  };
  for (const [text, key] of Object.entries(expected)) assert.equal(guessCategory(recognize(text), text), key, text);
});

console.log(failed ? `\n${failed} feilet` : '\nAlle tester bestått');
process.exit(failed ? 1 : 0);

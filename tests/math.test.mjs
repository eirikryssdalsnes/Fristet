// Tester for regnestykkene i Fristet. Kjøres med: node tests/math.test.mjs
// Ingen avhengigheter. Filene som testes bruker bare ren JavaScript.

import assert from 'node:assert/strict';
import { shares, progressPct, isSpent, byHabit, mostUsed } from '../js/stats.js';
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

test('niceCeil gir 1, 2 eller 5 ganger en tierpotens', () => {
  assert.equal(niceCeil(87), 100);
  assert.equal(niceCeil(120), 200);
  assert.equal(niceCeil(4100), 5000);
  assert.equal(niceCeil(5000), 5000);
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

test('linjegrafen går ikke utenfor kanten når et bankkjøp ligger senere i dag', () => {
  const now = new Date('2026-12-18T09:00:00');
  const entries = [10, 0].map(d => ({ amount: 4500, at: new Date(new Date('2026-12-18T12:00:00') - d * 86400000).toISOString() }));
  const { points } = stepPoints(entries, now);
  for (let k = 1; k < points.length; k++) assert.ok(points[k][0] >= points[k - 1][0] && points[k][0] <= 390, `punkt ${k}`);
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

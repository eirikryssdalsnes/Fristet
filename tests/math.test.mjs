// Tester for regnestykkene i Fristet. Kjøres med: node tests/math.test.mjs
// Ingen avhengigheter. Filene som testes bruker bare ren JavaScript.

import assert from 'node:assert/strict';
import { shares, progressPct, isSpent, byHabit, mostUsed } from '../js/stats.js';
import { linePoints, smoothPath, curveY, dayStops } from '../js/components/sparkline.js';
import { arcAt } from '../js/components/ring.js';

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

const NOW = new Date('2026-12-18T09:00:00');
const ago = (days, amount = 4500) => ({ amount, at: new Date(NOW - days * 86400000).toISOString() });
const later = { amount: 5900, at: new Date('2026-12-18T12:00:00').toISOString() }; // bankkjøp senere i dag

test('linjegrafen går alltid fremover og oppover, og ender på totalen', () => {
  for (const entries of [[ago(0)], [ago(1), ago(0.5), later], [20, 5, 4.99, 4.98, 1, 0.001].map(d => ago(d)), [ago(90), ago(40), ago(2), later]]) {
    const points = linePoints(entries, NOW);
    for (let k = 1; k < points.length; k++) {
      assert.ok(points[k][0] > points[k - 1][0] && points[k][0] <= 390, `x ${k}`);
      assert.ok(points[k][1] >= points[k - 1][1], `total ${k}`);
    }
    assert.equal(points[points.length - 1][1], entries.reduce((s, e) => s + e.amount, 0));
  }
});

test('linjegrafen starter på det som var logget før de siste 30 dagene', () => {
  assert.equal(linePoints([ago(90), ago(40), ago(2)], NOW)[0][1], 9000);
});

test('kurven holder seg mellom punktene', () => {
  const d = smoothPath([[0, 66], [30, 66], [60, 20], [90, 18], [120, 10]]);
  const ys = d.match(/-?[\d.]+ -?[\d.]+/g).map(p => Number(p.split(' ')[1]));
  assert.ok(!/NaN|Infinity/.test(d));
  assert.ok(ys.every(y => y >= 10 && y <= 66), d);
  assert.deepEqual(ys.slice(1, 4), [66, 66, 66]);
});

test('dagene langs kurven: summen da dagen var over, og totalen til slutt', () => {
  const entries = [ago(10, 100), ago(10, 200), ago(4, 300), ago(0, 400), { ...later, amount: 500 }];
  const stops = dayStops(entries, NOW);
  assert.equal(stops.length, 11); // 8. til 18. desember
  assert.deepEqual([stops[0].sum, stops[5].sum, stops[6].sum, stops[9].sum, stops[10].sum], [300, 300, 600, 600, 1500]);
  assert.deepEqual(stops.map(s => s.date.getDate()), [8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18]);
  assert.ok(stops.every((s, i) => s.x > 0 && s.x <= 374 && (!i || s.x > stops[i - 1].x)));
  assert.equal(dayStops([ago(90), ago(40), ago(2)], NOW)[0].sum, 9000);
  assert.deepEqual(dayStops([], NOW), []);
});

test('dagene langs kurven når appen er ny', () => {
  const stops = dayStops([ago(1.1, 100), ago(1, 200), ago(0, 300)], NOW);
  assert.deepEqual(stops.map(s => s.sum), [300, 600]);
  assert.equal(stops[1].x, 374);
});

test('punktet følger kurven', () => {
  const points = [[0, 66], [30, 66], [60, 20], [90, 18], [120, 10]];
  for (const [x, y] of points) assert.ok(Math.abs(curveY(points, x) - y) < 1e-9);
  for (let x = 1; x <= 120; x++) assert.ok(curveY(points, x) <= curveY(points, x - 1) + 1e-9);
});

test('trykk på ringen treffer riktig del', () => {
  const values = [50, 25, 25]; // høyre halvdel, nede til venstre, oppe til venstre
  assert.equal(arcAt(values, 0.9, 0), 0);
  assert.equal(arcAt(values, -0.65, 0.65), 1);
  assert.equal(arcAt(values, -0.65, -0.65), 2);
  assert.equal(arcAt(values, 0.2, 0.2), null);
  assert.equal(arcAt(values, 1, 1), null);
  assert.equal(arcAt([], 0.9, 0), null);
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

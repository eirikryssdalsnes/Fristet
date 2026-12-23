// Tester for trendlinjen i grafene.
// Kjøres med: TZ=Europe/Oslo node tests/compare.test.mjs

import assert from 'node:assert/strict';
import { trendLine, shift, periodStart } from '../js/compare.js';
import { series } from '../js/stats.js';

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

const day = text => new Date(`${text}T00:00:00`);
const NOW = new Date('2026-12-23T11:00:00'); // onsdag i uke 52
/** Én registrering hver onsdag, eldste uke først. Den siste havner i uke 51. */
const wednesdays = sums => sums.map((kr, i) =>
  ({ at: shift('uke', new Date(2026, 11, 16, 12), i - sums.length + 1).toISOString(), amount: kr * 100 }));
const first = entries => new Date(entries[0].at);

test('steg mellom uker og måneder tåler sommertid og årsskifte', () => {
  assert.deepEqual(shift('uke', day('2026-03-23'), 1), day('2026-03-30'));
  assert.deepEqual(shift('maned', day('2026-01-01'), -1), day('2025-12-01'));
  assert.deepEqual(periodStart('uke', NOW), day('2026-12-21'));
});

test('linjen følger en jevn stigning, uten uka som pågår', () => {
  const entries = [...wednesdays([100, 200, 300, 400]), { at: NOW.toISOString(), amount: 1 }];
  const trend = trendLine(series(entries, 'uke', NOW), { from: first(entries), now: NOW });
  assert.deepEqual([trend.from, trend.to], [3, 6]);
  assert.deepEqual([3, 4, 5, 6].map(trend.at), [10000, 20000, 30000, 40000]);
});

test('én uvanlig uke styrer ikke linjen', () => {
  const entries = wednesdays([100, 100, 100, 5000, 100, 100]);
  const trend = trendLine(series(entries, 'uke', NOW), { from: first(entries), now: NOW });
  assert.equal(trend.at(trend.from), 10000);
  assert.equal(trend.at(trend.to), 10000);
});

test('ingen linje før det er tre hele perioder', () => {
  const entries = wednesdays([100, 200]);
  assert.equal(trendLine(series(entries, 'uke', NOW), { from: first(entries), now: NOW }), null);
  assert.equal(trendLine(series([], 'uke', NOW), { from: null, now: NOW }), null);
});

test('uker banken mangler, eller som ikke er gått gjennom, er ikke med', () => {
  const entries = wednesdays([100, 200, 300, 400]);
  const lines = entries.map(e => ({ day: new Date(e.at), isPurchase: true, reviewedAt: 'x' }));
  const bank = { importedAt: NOW, lines: (start, end) => lines.filter(t => t.day >= start && t.day < end) };
  const run = () => trendLine(series(entries, 'uke', NOW), { from: first(entries), now: NOW, bank });
  assert.equal(run().to, 6);
  lines[3].reviewedAt = null;
  assert.equal(run().to, 5);
  lines.splice(0, 1);
  assert.equal(run(), null);
});

console.log(failed ? `\n${failed} feilet` : '\nAlle tester bestått');
process.exit(failed ? 1 : 0);

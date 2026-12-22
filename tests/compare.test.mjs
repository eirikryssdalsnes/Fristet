// Tester for sammenligning av uker og måneder.
// Kjøres med: TZ=Europe/Oslo node tests/compare.test.mjs

import assert from 'node:assert/strict';
import { compare, findTrend, trendProbability, shift, periodStart } from '../js/compare.js';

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
const entry = (date, kroner, time = '12:00') => ({ at: new Date(`${date}T${time}:00`).toISOString(), amount: kroner * 100 });
const MONDAY = day('2026-12-14'); // uke 51
/** Én registrering hver onsdag, eldste uke først. Den siste havner i uke 51. */
const wednesdays = sums => sums.map((kr, i) => {
  const d = shift('uke', new Date(2026, 11, 16, 12), i - sums.length + 1);
  return { at: d.toISOString(), amount: kr * 100 };
});
const line = (bookedOn, fields = {}) => ({ bookedOn, isPurchase: true, reviewedAt: 'x', ...fields });
const bank = (from, importedAt, lines) => ({
  from: day(from), importedAt: new Date(`${importedAt}T10:00:00`),
  lines: (start, end) => lines.filter(t => day(t.bookedOn) >= start && day(t.bookedOn) < end)
});

test('hel uke mot forrige uke og snittet', () => {
  const entries = [entry('2026-11-30', 100), entry('2026-12-07', 300), entry('2026-12-20', 150, '23:59')];
  const r = compare(entries, 'uke', MONDAY, { now: day('2026-12-22') });
  assert.equal(r.complete, true);
  assert.deepEqual([r.previous.sum, r.previous.diff, r.previous.fraction], [30000, -15000, -0.5]);
  assert.deepEqual([r.average.count, r.average.sum, r.average.diff], [2, 20000, -5000]);
});

test('uke som pågår, måles bare til og med samme dag i de forrige', () => {
  const entries = [
    entry('2026-11-30', 10), entry('2026-12-08', 40, '23:00'), entry('2026-12-09', 500), // tirsdag og onsdag i uke 50
    entry('2026-12-14', 60)
  ];
  const r = compare(entries, 'uke', MONDAY, { now: new Date('2026-12-15T09:00:00') });
  assert.equal(r.complete, false);
  assert.equal(r.lastDay.getDate(), 15);
  assert.deepEqual([r.previous.sum, r.previous.diff], [4000, 2000]);
});

test('måned som pågår: samme antall dager, og korte måneder går ikke over i neste', () => {
  const entries = [entry('2026-01-01', 10), entry('2026-02-28', 70), entry('2026-03-01', 5), entry('2026-03-30', 20)];
  const r = compare(entries, 'maned', day('2026-03-01'), { now: day('2026-03-30') });
  assert.equal(r.previous.sum, 7000); // hele februar, men ikke 1. mars
  assert.equal(r.previous.diff, 2500 - 7000);
});

test('uker over årsskiftet og sommertid', () => {
  assert.equal(periodStart('uke', day('2027-01-01')).getDate(), 28);
  assert.deepEqual([shift('uke', day('2026-10-26'), -1).getDate(), shift('uke', day('2026-10-26'), -1).getHours()], [19, 0]);
  const entries = [entry('2026-10-12', 1), entry('2026-10-20', 80), entry('2026-10-27', 50)];
  const r = compare(entries, 'uke', day('2026-10-26'), { now: day('2026-10-27') });
  assert.deepEqual([r.previous.sum, r.previous.diff], [8000, -3000]);
});

test('perioder før dataene begynner, er ikke med', () => {
  const r = compare([entry('2026-12-10', 100), entry('2026-12-15', 50)], 'uke', MONDAY, { now: day('2026-12-22') });
  assert.equal(r.previous.problem, 'start'); // uke 50 begynte torsdag
  assert.equal(r.average, null);
  assert.equal(compare([], 'uke', MONDAY, { now: day('2026-12-22') }).problem, 'start');
});

test('forrige periode uten beløp gir ingen prosent', () => {
  const r = compare([entry('2026-11-30', 100), entry('2026-12-15', 50)], 'uke', MONDAY, { now: day('2026-12-22') });
  assert.deepEqual([r.previous.sum, r.previous.diff, r.previous.fraction], [0, 5000, null]);
});

test('bank: uker som ikke er gått gjennom eller mangler kjøp, holdes utenfor', () => {
  const entries = [entry('2026-11-23', 100), entry('2026-11-30', 200), entry('2026-12-14', 90)];
  const lines = [line('2026-11-23'), line('2026-11-30'), line('2026-12-08', { reviewedAt: null }), line('2026-12-14')];
  const r = compare(entries, 'uke', MONDAY, { now: day('2026-12-22'), bank: bank('2026-11-23', '2026-12-21', lines) });
  assert.equal(r.previous.problem, 'unreviewed');
  assert.deepEqual([r.average.count, r.average.sum], [2, 15000]);
  const gap = compare(entries, 'uke', MONDAY, { now: day('2026-12-22'), bank: bank('2026-11-23', '2026-12-21', [lines[0], lines[1], lines[3]]) });
  assert.equal(gap.previous.problem, 'gap');
  const own = compare(entries, 'uke', day('2026-12-07'), { now: day('2026-12-22'), bank: bank('2026-11-23', '2026-12-21', lines) });
  assert.equal(own.problem, 'unreviewed');
});

test('bank: måler ikke lenger enn til siste import, men helgen etter en fredag teller', () => {
  const entries = [entry('2026-12-08', 40), entry('2026-12-11', 500), entry('2026-12-15', 60)];
  const lines = [line('2026-12-07'), line('2026-12-08'), line('2026-12-11'), line('2026-12-15')];
  const at = (imported, now) => compare(entries, 'uke', MONDAY, { now: day(now), bank: bank('2026-12-07', imported, lines) });
  assert.deepEqual([at('2026-12-15', '2026-12-18').previous.sum, at('2026-12-15', '2026-12-18').complete], [4000, false]);
  assert.deepEqual([at('2026-12-18', '2026-12-22').previous.sum, at('2026-12-18', '2026-12-22').complete], [54000, true]);
  assert.equal(at('2026-12-11', '2026-12-18').problem, 'import');
});

test('sannsynligheten for trend stemmer med opptelling av alle rekkefølger', () => {
  const orders = n => (n === 1 ? [[0]] : orders(n - 1).flatMap(p => Array.from({ length: n }, (_, i) => [...p.slice(0, i), n - 1, ...p.slice(i)])));
  for (const n of [4, 5, 6, 7]) {
    const scores = orders(n).map(p => p.reduce((s, a, i) => s + p.slice(i + 1).reduce((t, b) => t + Math.sign(b - a), 0), 0));
    for (const s of new Set(scores)) {
      const exact = scores.filter(x => Math.abs(x) >= Math.abs(s)).length / scores.length;
      assert.ok(Math.abs(trendProbability(s, n) - exact) < 1e-12, `n=${n} S=${s}`);
    }
  }
});

test('tydelig nedgang gir trend, svingninger gjør det ikke', () => {
  const points = sums => sums.map((s, i) => [i, s * 100]);
  assert.equal(Math.round(findTrend(points([600, 560, 510, 480, 430, 400])).slope), -4000);
  assert.equal(findTrend(points([600, 200, 550, 300, 580, 250])), null);
  assert.equal(findTrend(points([300, 300, 300, 300, 300])), null);
  assert.equal(findTrend(points([600, 500, 400])), null); // for få uker
  assert.ok(findTrend(points([100, 140, 180, 220, 900, 260, 300, 340])).slope < 6000); // én uvanlig uke styrer ikke
});

test('tilfeldige uker gir sjelden trend', () => {
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  let found = 0;
  for (let t = 0; t < 4000; t++) if (findTrend(Array.from({ length: 8 }, (_, i) => [i, Math.floor(random() * 100000)]))) found += 1;
  assert.ok(found / 4000 < 0.1, `${found / 40} %`);
});

test('uka som pågår er ikke med i trenden', () => {
  const falling = wednesdays([600, 550, 500, 450, 400, 900]);
  const open = compare(falling, 'uke', MONDAY, { now: day('2026-12-17') });
  assert.equal(open.trendCount, 4); // den første uka begynte onsdag og er utelatt
  assert.equal(Math.round(open.trend.slope), -5000);
  assert.equal(compare(falling, 'uke', MONDAY, { now: day('2026-12-22') }).trend, null);
});

if (failed) {
  console.log(`\n${failed} test(er) feilet`);
  process.exit(1);
}
console.log('\nAlle tester bestått');

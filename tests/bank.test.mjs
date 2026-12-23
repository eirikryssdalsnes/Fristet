// Tester for lesing av bankfil, gjenkjenning, like kjøp og telling i Unødvendig.
// Kjøres med: TZ=Europe/Oslo node tests/bank.test.mjs
// Alle personnavn, datoer og beløp er oppdiktet.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { decode, parseCsv, parseAmount, parseDate, parseStatement, readDates, BankFileError } from '../js/bank/parse.js';
import { recognize, shouldMark, looksLikePerson } from '../js/bank/recognize.js';
import { MERCHANTS } from '../js/bank/merchants.js';
import { HABIT_ICONS } from '../js/components/icons.js';
import { newRows, findDuplicate, identicalLines, sameAsLogged } from '../js/bank/match.js';
import { planImport, planFinish, planToggle, planMerchant, noon } from '../js/bank/plan.js';
import { sumBetween, startOfWeek, addDays } from '../js/stats.js';
import { isoWeek, parseDateKey } from '../js/format.js';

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

const NOW = '2026-12-21T20:00:00.000Z';
const bytes = text => new TextEncoder().encode(text);
const file = readFileSync(new URL('./data/nordea.csv', import.meta.url), 'utf8');
let nextId = 0;
const build = fields => ({ id: `id-${++nextId}`, createdAt: NOW, updatedAt: NOW, deletedAt: null, ...fields });

/** En liten kopi av tilstanden i appen, der endringene legges inn slik state.commit gjør. */
function store(entries = []) {
  const db = { transactions: [], merchants: [], entries: [...entries] };
  const merchantOf = id => db.merchants.find(m => m.id === id);
  const linkedEntry = id => db.entries.find(e => e.transactionId === id);
  const alive = () => db.entries.filter(e => !e.deletedAt);
  const context = () => ({ purchases: alive(), merchantOf, linkedEntry, build, now: NOW });
  const apply = changes => {
    for (const [name, records] of Object.entries(changes)) {
      for (const r of records) db[name] = [...db[name].filter(x => x.id !== r.id), r];
    }
  };
  return {
    db, merchantOf, alive, linkedEntry,
    import(rows) { const added = planImport({ rows, ...db, build, importId: 'i' }); apply(added); return added; },
    lines: () => db.transactions.filter(t => t.isPurchase),
    line: text => db.transactions.find(t => t.rawText === text),
    duplicate: answers => findDuplicate(db.transactions.filter(t => t.isPurchase && !t.reviewedAt), alive(), merchantOf, answers),
    finish(answers = new Map()) { apply(planFinish({ lines: db.transactions.filter(t => t.isPurchase && !t.reviewedAt), answers, ...context() })); },
    toggle(text, answer) { apply(planToggle({ line: this.line(text), answer, ...context() })); },
    merchant(name, patch) { apply(planMerchant({ merchant: db.merchants.find(m => m.name === name), patch, transactions: db.transactions, linkedEntry })); }
  };
}

const row = (rawText, amount, bookedOn = '2026-12-16') =>
  ({ rawText, amount, bookedOn, direction: 'out', bankType: 'Visa varekjøp/uttak', isPurchase: true });
const logged = (amount, at, fields = {}) =>
  build({ amount, at: new Date(at).toISOString(), type: 'spent', habitId: null, note: 'Kaffe', icon: 'kaffe', transactionId: null, ...fields });

// Lesing

test('beløp blir øre', () => {
  const cases = {
    '-1.234,50': -123450, '-1 234,50': -123450, '-1\u00a0234,50': -123450, '-53.5': -5350, '\u2212317,42': -31742,
    '1000': 100000, '1.000': 100000, '-23': -2300, '-0,05': -5, '1,234.50': 123450, '-1.234.567,8': -123456780, '-45,00 kr': -4500, '0': 0
  };
  for (const [text, ore] of Object.entries(cases)) assert.equal(parseAmount(text), ore, text);
  for (const text of ['', 'abc', '-', '12-3', null, undefined]) assert.equal(parseAmount(text), null, String(text));
});

test('datoer leses i tre formater, og umulige datoer avvises', () => {
  for (const text of ['17.12.2026', '2026-12-17', '2026/12/17']) assert.equal(parseDate(text), '2026-12-17');
  assert.equal(parseDate('1.2.2027'), '2027-02-01');
  for (const text of ['31.02.2026', '2026-13-01', 'Reservert', '']) assert.equal(parseDate(text), null, text);
});

test('tegnsett: UTF-8 med og uten BOM, og Windows-1252', () => {
  assert.equal(decode(bytes('Bokføringsdato')), 'Bokføringsdato');
  assert.equal(decode(new Uint8Array([0xef, 0xbb, 0xbf, ...bytes('Beløp')])), 'Beløp');
  assert.equal(decode(new Uint8Array([0xc6, 0xd8, 0xc5, 0xe6, 0xf8, 0xe5])), 'ÆØÅæøå');
});

test('anførselstegn, skilletegn og linjeskift inni felt', () => {
  assert.deepEqual(parseCsv('a;"b;c";"d ""e"""\r\n"f\ng";h;i\r\n', ';'), [['a', 'b;c', 'd "e"'], ['f\ng', 'h', 'i']]);
});

test('semikolon, komma og tabulator gir samme resultat', () => {
  const table = [['Beløp', 'Bokføringsdato', 'Tittel', 'Betalingstype'], ['-53.5', '2026/12/16', 'KIWI', 'Varekjøp']];
  for (const d of [';', ',', '\t']) {
    const { rows } = parseStatement(table.map(r => r.join(d)).join('\n'));
    assert.deepEqual(rows, [{ bookedOn: '2026-12-16', amount: 5350, direction: 'out', bankType: 'Varekjøp', rawText: 'KIWI', isPurchase: true }]);
  }
});

test('hele filen: reserverte telles, og bare varekjøp ut er kjøp', () => {
  const { rows, reserved, unreadable } = parseStatement(file);
  assert.equal(reserved, 2); // kontoreguleringen er ikke et kjøp
  assert.equal(unreadable, 0);
  assert.equal(rows.length, 9);
  assert.deepEqual(rows.filter(r => r.isPurchase).map(r => r.rawText), ['REMA 1000 HELLEVEIEN', 'MAGDA', 'MAGDA', 'Blåbær; gård og sånt']);
  assert.ok(rows.every(r => Number.isInteger(r.amount) && r.amount > 0));
  assert.deepEqual(rows.filter(r => r.direction === 'in').map(r => r.amount), [4500, 20000]);
});

test('samme fil i Windows-1252 gir samme innhold', () => {
  const latin = Uint8Array.from([...file].map(c => c.charCodeAt(0)));
  assert.deepEqual(parseStatement(decode(latin)), parseStatement(file));
});

test('tom dato er reservert, og rader som ikke kan leses, telles', () => {
  const head = 'Bokføringsdato;Beløp;Tittel;Betalingstype\n';
  const result = parseStatement(`${head};-10,00;KIWI;Varekjøp\n16.12.2026;feil;KIWI;Varekjøp\n16.12.2026;-10,00;KIWI;Varekjøp`);
  assert.deepEqual([result.reserved, result.unreadable, result.rows.length], [1, 1, 1]);
});

test('ukjent fil, Excel og PDF avvises med riktig årsak', () => {
  const reason = fn => { try { fn(); } catch (err) { assert.ok(err instanceof BankFileError); return err.reason; } return null; };
  assert.equal(reason(() => parseStatement('Navn;Alder\nKari;30')), 'unknown');
  assert.equal(reason(() => parseStatement('')), 'unknown');
  assert.equal(reason(() => decode(bytes('PK\u0003\u0004'))), 'excel');
  assert.equal(reason(() => decode(bytes('%PDF-1.7'))), 'pdf');
});

// Amex

const amexFile = readFileSync(new URL('./data/amex.csv', import.meta.url), 'utf8');

test('Amex: positive beløp er kjøp, innbetaling og refusjon er ikke', () => {
  const { source, rows, reserved, unreadable } = parseStatement(amexFile);
  assert.deepEqual([source, rows.length, reserved, unreadable], ['amex', 6, 0, 0]);
  assert.deepEqual(rows.filter(r => r.isPurchase).map(r => [r.bookedOn, r.amount]),
    [['2026-12-18', 21140], ['2026-12-15', 4900], ['2026-12-15', 4900], ['2026-12-09', 129900]]);
  assert.deepEqual(rows.filter(r => !r.isPurchase).map(r => [r.direction, r.amount]), [['in', 250000], ['in', 39900]]);
  assert.ok(rows.every(r => r.bankType === 'American Express'));
  assert.equal(parseStatement(file).source, 'nordea');
});

test('Amex: navn og kontonummer fra filen blir ikke lagret', () => {
  assert.ok(!/NORDMANN|00000/.test(JSON.stringify(parseStatement(amexFile).rows)));
});

test('Amex: engelsk fil med semikolon leses også', () => {
  const { source, rows } = parseStatement('Date;Description;Amount\n18/12/2026;KIWI 999;53.50');
  assert.deepEqual([source, rows[0].bookedOn, rows[0].amount, rows[0].isPurchase], ['amex', '2026-12-18', 5350, true]);
});

test('Amex: dag og måned finnes ut fra hele filen', () => {
  const read = (...texts) => readDates(texts, '2026-12-23');
  assert.deepEqual(read('12/18/2026', '12/05/2026'), ['2026-12-18', '2026-12-05']);
  assert.deepEqual(read('18/12/2026', '05/12/2026'), ['2026-12-18', '2026-12-05']);
  assert.deepEqual(read('12/10/2026', '12/08/2026', '12/05/2026'), ['2026-12-10', '2026-12-08', '2026-12-05']); // kortest periode
  assert.deepEqual(read('03/11/2026', '02/11/2026'), ['2026-11-03', '2026-11-02']);
  assert.deepEqual(read('01/02/2027'), ['2027-02-01']); // frem i tid begge veier, så den nyeste
  assert.deepEqual(read('18.12.2026', '2026-12-05', 'tull'), ['2026-12-18', '2026-12-05', null]);
});

test('Amex: snudde fortegn avvises i stedet for å lagres feil', () => {
  const lines = [5, 6, 7, 8, 9].map(d => `0${d}.12.2026;KIWI;-10,00`).join('\n');
  assert.throws(() => parseStatement(`Dato;Beskrivelse;Beløp\n${lines}`), BankFileError);
});

test('Amex og Nordea kan importeres om hverandre uten at noe dobles', () => {
  const s = store();
  const both = [amexFile, file].map(text => parseStatement(text).rows);
  both.forEach(rows => s.import(rows));
  const count = s.db.transactions.length;
  both.forEach(rows => assert.equal(s.import(rows).transactions.length, 0));
  assert.equal(count, 15);
  assert.equal(s.db.merchants.filter(m => m.name === 'Rema 1000').length, 1); // samme butikk uansett kort
});

// Butikker

test('bankens tekster får riktig navn og forslag', () => {
  const cases = [
    ['UBR* PENDING.UBER.COM Amsterdam NL', 'Uber', true], ['UBER *TRIP HELP.UBER.COM NL', 'Uber', true], ['RYDE TECHNOLOGY AS', 'Ryde', true],
    ['FLAMME BURGER F OSLO NO', 'Flamme Burger', true], ['FROGNER SPORTSB OSLO NO', 'Frogner Sportsbar', true],
    ['PARKSALONGEN OSLO NO', 'Parksalongen', true], ['MAGDA', 'Magda', true], ['NORSK TIPPING A OSLO NO', 'Norsk Tipping', true],
    ['NORSK TIPPING APPLEPAY', 'Norsk Tipping', true], ['Ritz St. Hanshaugen Oslo NO', 'Ritz', false], ['CAYA OSLO OSLO NO', 'Caya', false],
    ['GUTTA DRIFT AS OSLO NO', 'Gutta Drift', false], ['GUTTA DRIFT AS           OSLO         NO', 'Gutta Drift', false], ['KOLONIALEN AS', 'Kolonialen', false],
    ['REMA 1000 LARS HILLES GAT', 'Rema 1000', false], ['REMA 1000 HELLEVEIEN', 'Rema 1000', false],
    ['7080001341596 KIWI 813 ST', 'Kiwi', false], ['KIWI 999 Torgg  BERGEN', 'Kiwi', false],
    ['STUDENTKAFE NHH', 'Studentkafe', false], ['STUDENTKAFE STU', 'Studentkafe', false], ['APOTEK 1 BERGEN', 'Apotek 1', false],
    ['STATOIL HELLEVEIEN', 'Statoil', false], ['VYGRUPPEN AS 4723620000 NO', 'Vy', false], ['Vipps*Norges Handelshoeys', 'NHH', false],
    ['Scruffy Murph AB123CD4', "Scruffy Murphy's", true], ['HJØRNET PIZZA OG KEBAB', 'Hjørnet Pizza og Kebab', true],
    ['SKYSS APP', 'Skyss', false], ['BERGEN KINO', 'Bergen Kino', false], ['Vipps*NARVESEN 123', 'Narvesen', true]
  ];
  for (const [text, name, mark] of cases) {
    const found = recognize(text);
    assert.deepEqual([found.name, found.mark], [name, mark], text);
  }
});

test('ukjente butikker: tallkoder, sted og landkode fjernes, men aldri hele navnet', () => {
  assert.equal(recognize('12345678 BLOMSTER HJØRNET AS OSLO NO').name, 'Blomster Hjørnet');
  assert.equal(recognize('SMÅRETTER X      STAVANGER    NO').name, 'Småretter');
  assert.equal(recognize('4723620000').name, '4723620000');
  assert.equal(recognize('OSLO NO').name, 'Oslo');
  assert.equal(recognize('VAPIANO').mark, false);
});

test('alle ikoner i ordlisten finnes', () => {
  for (const m of MERCHANTS) assert.ok(HABIT_ICONS[m.icon], `${m.pattern} ${m.icon}`);
});

test('privatpersoner kjennes igjen og markeres aldri på forhånd', () => {
  for (const name of ['Kari Nordmann', 'NORDMANN, OLA', 'Anne-Marte Berg Hansen']) assert.ok(looksLikePerson(name), name);
  for (const name of ['Bergen Kino', 'Gutta Drift', 'Kari', 'Jon & Per Bakeri']) assert.ok(!looksLikePerson(name), name);
  const person = recognize('Vipps*Kari Nordmann');
  assert.equal(shouldMark('auto', person, [true, true, true]), false);
  assert.equal(shouldMark('always', person, []), true);
});

test('rekkefølgen for markering: butikken, egne valg, ordlisten, ellers ikke', () => {
  const uber = recognize('UBER');
  const rema = recognize('REMA 1000');
  assert.equal(shouldMark('never', uber, [true, true]), false);
  assert.equal(shouldMark('always', rema, [false, false]), true);
  assert.equal(shouldMark('auto', uber, [false, false, true]), false);
  assert.equal(shouldMark('auto', rema, [true, false]), false); // uavgjort
  assert.equal(shouldMark('auto', rema, [false, true, true, true, false, false, false]), true); // bare de fem siste
  assert.equal(shouldMark('auto', uber, []), true);
  assert.equal(shouldMark('auto', rema, []), false);
});

test('én markering på Rema blant flere kjøp gjør ikke at Rema markeres neste uke', () => {
  const s = store();
  s.import([row('REMA 1000 A', 100), row('REMA 1000 B', 200), row('REMA 1000 C', 300)]);
  s.toggle('REMA 1000 A');
  s.finish();
  s.import([row('REMA 1000 D', 400, '2026-12-22')]);
  assert.equal(s.line('REMA 1000 D').unnecessary, false);
});

// Import

test('samme fil to ganger gir ingen nye, og to ekte like kjøp beholdes', () => {
  const s = store();
  const { rows } = parseStatement(file);
  assert.equal(s.import(rows).transactions.length, 9);
  assert.equal(s.lines().filter(t => t.rawText === 'MAGDA').length, 2);
  assert.equal(s.import(rows).transactions.length, 0);
  assert.equal(newRows([...rows, rows[1]], s.db.transactions).length, 1); // et tredje likt kjøp er nytt
  assert.equal(new Set(s.db.merchants.map(m => m.key)).size, s.db.merchants.length);
});

// Telling i Unødvendig

const weekSum = (s, day) => {
  const start = startOfWeek(parseDateKey(day));
  return sumBetween(s.alive().filter(e => e.type === 'spent'), start, addDays(start, 7));
};

test('ingenting telles før «Ferdig», og da er summen lik kvitteringen', () => {
  const s = store();
  s.import(parseStatement(file).rows);
  assert.equal(s.alive().length, 0);
  s.finish();
  const marked = s.lines().filter(t => t.unnecessary).reduce((sum, t) => sum + t.amount, 0);
  assert.equal(marked, 12000);
  assert.equal(weekSum(s, '2026-12-16'), marked);
  assert.ok(s.lines().every(t => t.reviewedAt));
  const [entry] = s.alive();
  assert.deepEqual([entry.type, entry.note, entry.icon, new Date(entry.at).getHours()], ['spent', 'Magda', 'ol', 12]);
});

test('fjerne og markere igjen gir samme registrering, aldri to', () => {
  const s = store();
  s.import([row('UBER', 9900)]);
  s.finish();
  const { id } = s.alive()[0];
  s.toggle('UBER');
  assert.equal(s.alive().length, 0);
  s.toggle('UBER');
  assert.deepEqual(s.alive().map(e => e.id), [id]);
  assert.equal(s.db.entries.length, 1);
});

test('nye kjøp i en ferdig uke endrer ikke det som er talt', () => {
  const s = store();
  s.import([row('UBER', 9900)]);
  s.finish();
  const before = s.alive()[0];
  s.import([row('UBER', 9900), row('NARVESEN', 3900)]);
  assert.deepEqual(s.lines().filter(t => !t.reviewedAt).map(t => t.rawText), ['NARVESEN']);
  s.finish();
  assert.equal(s.alive().length, 2);
  assert.deepEqual(s.alive().find(e => e.id === before.id), before);
});

test('butikk med vane teller på vanen, og nytt forslag rører ikke ferdige uker', () => {
  const s = store();
  s.import([row('RYDE', 4000), row('RYDE', 4500, '2026-12-17')]);
  s.finish();
  s.import([row('RYDE', 5000, '2026-12-22')]);
  s.merchant('Ryde', { habitId: 'vane-ryde', suggest: 'never' });
  assert.ok(s.alive().every(e => e.habitId === 'vane-ryde' && e.note === null && e.icon === null));
  assert.deepEqual(s.lines().map(t => t.unnecessary), [true, true, false]);
  s.merchant('Ryde', { habitId: null, name: 'Sparkesykkel' });
  assert.ok(s.alive().every(e => e.habitId === null && e.note === 'Sparkesykkel'));
});

// Like kjøp

test('varsel: samme beløp og dato', () => {
  const s = store([logged(4500, '2026-12-16T08:10')]);
  s.import([row('NARVESEN', 4500), row('KIWI', 9900)]);
  assert.equal(s.duplicate().transaction.rawText, 'NARVESEN');
});

test('varsel: samme beløp inntil tre dager før, ikke fire og ikke etter', () => {
  const warns = at => { const s = store([logged(4500, at)]); s.import([row('NARVESEN', 4500)]); return Boolean(s.duplicate()); };
  assert.deepEqual(['2026-12-13T00:05', '2026-12-15T23:59', '2026-12-12T23:59', '2026-12-17T00:01'].map(warns), [true, true, false, false]);
});

test('varsel: samme vane med ulikt beløp, og bankens beløp gjelder', () => {
  const s = store([logged(4000, '2026-12-15T18:00', { habitId: 'vane-ryde', note: null, icon: null })]);
  s.import([row('RYDE', 5300)]);
  assert.equal(s.duplicate(), null); // ikke koblet til vanen ennå
  s.merchant('Ryde', { habitId: 'vane-ryde' });
  const { transaction, entry } = s.duplicate();
  s.finish(new Map([[transaction.id, { same: true, entryId: entry.id }]]));
  assert.deepEqual(s.alive().map(e => [e.id, e.amount, e.transactionId]), [[entry.id, 5300, transaction.id]]);
});

test('ingen varsel: annet beløp uten vane, sparing og kjøp som alt er koblet', () => {
  const s = store([
    logged(4600, '2026-12-16T08:00'),
    logged(4500, '2026-12-16T08:00', { type: 'saved' }),
    logged(4500, '2026-12-16T08:00', { transactionId: 'en annen' })
  ]);
  s.import([row('NARVESEN', 4500)]);
  assert.equal(s.duplicate(), null);
});

test('«samme kjøp» gir én registrering, og linjen markeres', () => {
  const s = store([logged(4500, '2026-12-16T08:00')]);
  s.import([row('REMA 1000', 4500)]);
  const { transaction, entry } = s.duplicate();
  s.finish(new Map([[transaction.id, { same: true, entryId: entry.id }]]));
  assert.equal(s.alive().length, 1);
  assert.deepEqual([s.lines()[0].unnecessary, s.lines()[0].duplicateChecked], [true, true]);
});

test('«to kjøp» gir to registreringer, og varselet kommer ikke tilbake', () => {
  const s = store([logged(4500, '2026-12-16T08:00')]);
  s.import([row('NARVESEN', 4500)]);
  const { transaction, entry } = s.duplicate();
  s.finish(new Map([[transaction.id, { same: false, entryId: entry.id }]]));
  assert.equal(s.alive().length, 2);
  assert.equal(findDuplicate(s.lines(), s.alive(), s.merchantOf), null);
});

test('én registrering kan bare kobles til én banklinje', () => {
  const s = store([logged(4500, '2026-12-16T08:00')]);
  s.import([row('NARVESEN', 4500), row('NARVESEN', 4500)]);
  const first = s.duplicate();
  assert.equal(s.duplicate(new Map([[first.transaction.id, { same: true, entryId: first.entry.id }]])), null);
  assert.ok(s.duplicate(new Map([[first.transaction.id, { same: false, entryId: first.entry.id }]])));
});

test('to like linjer samme dag telles som like, andre ikke', () => {
  const s = store();
  s.import([row('MAGDA', 6000), row('MAGDA', 6000), row('MAGDA', 7000), row('MAGDA', 6000, '2026-12-17')]);
  assert.deepEqual([...identicalLines(s.lines()).values()], [2, 2]);
});

test('manuell logging: varsel bare ved samme beløp og dato', () => {
  const entry = logged(4500, '2026-12-16T08:00');
  assert.equal(sameAsLogged(entry, [entry]), false);
  assert.equal(sameAsLogged(entry, [entry, logged(4500, '2026-12-16T22:00')]), true);
  assert.equal(sameAsLogged(entry, [entry, logged(4500, '2026-12-15T08:00'), logged(4600, '2026-12-16T08:00')]), false);
});

test('uker over årsskiftet: 1. januar 2027 hører til uke 53', () => {
  const day = parseDateKey('2027-01-01');
  assert.equal(isoWeek(day), 53);
  assert.equal(startOfWeek(new Date(noon('2027-01-01'))).getDate(), 28);
});

if (failed) {
  console.log(`\n${failed} test(er) feilet`);
  process.exit(1);
}
console.log('\nAlle tester bestått');

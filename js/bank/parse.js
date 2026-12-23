// Leser transaksjonslisten fra Nordea og Amex (CSV). Rene funksjoner uten DOM.
//
// Kolonnene finnes på navn. En ekte liste fra Nordea hadde Bokføringsdato, Beløp, Avsender,
// Mottaker, Navn, Tittel, Valuta og Betalingstype. Reserverte kjøp har teksten
// «Reservert» der datoen ellers står.
//
// Amex-delen er laget uten en ekte norsk fil. Den bygger på at Amex har dato, beskrivelse og
// beløp, at kjøp er positive beløp, og at innbetalinger og refusjoner er negative.

import { dateKey, daysBetween } from '../format.js';
import { AMEX } from './amex.js';

const COLUMNS = {
  date: ['bokføringsdato', 'bokføringsdag', 'bokført', 'dato'],
  amount: ['beløp'],
  title: ['tittel', 'tekst', 'beskrivelse'],
  name: ['navn'],
  type: ['betalingstype', 'type']
};

const AMEX_COLUMNS = {
  date: ['dato', 'transaksjonsdato', 'date'],
  amount: ['beløp', 'amount'],
  title: ['beskrivelse', 'description']
};
// Kolonner som bare finnes hos Nordea. Uten dette ville en Amex-fil sett ut som en liste fra Nordea.
const NORDEA_ONLY = ['betalingstype', 'bokføringsdato', 'tittel'];

const DELIMITERS = [';', ',', '\t'];
const HEADER_SEARCH_ROWS = 20;
const MAX_INCOMING = 3; // så mange innbetalinger og refusjoner kan en kort Amex-fil ha alene

/** reason: «excel», «pdf» eller «unknown», så skjermen kan si hva som er galt. */
export class BankFileError extends Error {
  constructor(reason) {
    super(`Kan ikke lese filen (${reason})`);
    this.reason = reason;
  }
}

/** Bytes til tekst: UTF-8 (BOM fjernes), ellers Windows-1252. */
export function decode(buffer) {
  const bytes = new Uint8Array(buffer);
  const magic = String.fromCharCode(...bytes.slice(0, 4));
  if (magic.startsWith('PK')) throw new BankFileError('excel');
  if (magic === '%PDF') throw new BankFileError('pdf');
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder('windows-1252').decode(bytes);
  }
}

/** Deler CSV-tekst i rader og felt. Felt i anførselstegn kan ha skilletegn og linjeskift. */
export function parseCsv(text, delimiter) {
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  const endField = () => { row.push(field); field = ''; };
  const endRow = () => {
    endField();
    if (row.some(f => f.trim())) rows.push(row);
    row = [];
  };
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c !== '"') field += c;
      else if (text[i + 1] === '"') { field += '"'; i += 1; }
      else quoted = false;
    } else if (c === '"' && !field.trim()) { quoted = true; field = ''; }
    else if (c === delimiter) endField();
    else if (c === '\n') endRow();
    else if (c !== '\r') field += c;
  }
  endRow();
  return rows;
}

/**
 * «-1.234,50», «-1 234,50» og «-53.5» til øre med fortegn, eller null.
 * Siste komma eller punktum er desimaltegn når det følges av ett eller to siffer.
 */
export function parseAmount(text) {
  const clean = String(text ?? '').replace(/[\s\u00a0\u202f]|kr|nok/gi, '').replace(/[\u2212\u2013]/g, '-');
  const m = /^([+-]?)([\d.,]*\d)$/.exec(clean);
  if (!m) return null;
  const decimals = /[.,](\d{1,2})$/.exec(m[2]);
  const whole = (decimals ? m[2].slice(0, decimals.index) : m[2]).replace(/[.,]/g, '') || '0';
  const ore = Number(whole) * 100 + Number((decimals?.[1] ?? '').padEnd(2, '0'));
  if (!Number.isSafeInteger(ore)) return null;
  return m[1] === '-' && ore ? -ore : ore;
}

/** «17.12.2026», «2026-12-17» og «2026/12/17» til «2026-12-17», eller null. */
export function parseDate(text) {
  const s = String(text ?? '').trim();
  let m = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/.exec(s);
  if (!m) {
    const d = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(s);
    if (!d) return null;
    m = [s, d[3], d[2], d[1]];
  }
  const [year, month, day] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const date = new Date(year, month - 1, day);
  if (date.getMonth() !== month - 1 || date.getDate() !== day) return null;
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function locate(names, columns) {
  return Object.fromEntries(Object.entries(columns).map(([key, options]) =>
    [key, options.map(o => names.indexOf(o)).find(i => i >= 0) ?? -1]));
}

/** Hvor kolonnene står, og hvem filen er fra, eller null når raden ikke er en overskrift vi kjenner. */
function findColumns(row) {
  const names = row.map(f => f.trim().toLowerCase());
  const amex = locate(names, AMEX_COLUMNS);
  if (Object.values(amex).every(i => i >= 0) && !NORDEA_ONLY.some(n => names.includes(n))) {
    return { source: 'amex', at: amex };
  }
  const at = locate(names, COLUMNS);
  return at.date >= 0 && at.amount >= 0 && (at.title >= 0 || at.name >= 0) ? { source: 'nordea', at } : null;
}

/** Finner skilletegnet ved å se hvilket som gir en kjent overskriftsrad. */
function readTable(text) {
  for (const delimiter of DELIMITERS) {
    const rows = parseCsv(text, delimiter);
    for (let i = 0; i < Math.min(rows.length, HEADER_SEARCH_ROWS); i++) {
      const found = findColumns(rows[i]);
      if (found) return { ...found, rows: rows.slice(i + 1) };
    }
  }
  throw new BankFileError('unknown');
}

/** Kjøp er «Visa varekjøp …» og «Varekjøp» der penger går ut. Refusjoner er ikke kjøp. */
function isPurchase(type, amount) {
  return amount < 0 && /varekjøp/i.test(type);
}

function readNordea(rows, cell) {
  const result = { rows: [], reserved: 0, unreadable: 0 };

  for (const row of rows) {
    const date = cell(row, 'date');
    const amount = parseAmount(cell(row, 'amount'));
    const bankType = cell(row, 'type');
    const rawText = cell(row, 'title') || cell(row, 'name') || bankType;
    const purchase = amount !== null && isPurchase(bankType || rawText, amount);
    if (!date || /^reserv/i.test(date)) {
      if (purchase) result.reserved += 1;
      continue;
    }
    const bookedOn = parseDate(date);
    if (!bookedOn || amount === null) {
      result.unreadable += 1;
      continue;
    }
    result.rows.push({
      bookedOn,
      amount: Math.abs(amount),
      direction: amount < 0 ? 'out' : 'in',
      bankType,
      rawText,
      isPurchase: purchase
    });
  }
  return result;
}

/**
 * Datoene i en Amex-fil. «12/05/2026» kan være både 12. mai og 5. desember, så hele filen avgjør:
 * rekkefølgen som gir færrest umulige datoer og datoer frem i tid, så den som gir kortest periode.
 * Er det fortsatt likt, gjelder den nyeste.
 */
export function readDates(texts, today = dateKey(new Date())) {
  const readAs = order => texts.map(text => {
    const m = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(text);
    if (!m) return parseDate(text);
    const [day, month] = order === 'dag først' ? [m[1], m[2]] : [m[2], m[1]];
    return parseDate(`${m[3]}-${month}-${day}`);
  });
  const [best] = ['dag først', 'måned først'].map(readAs).map(dates => {
    const known = dates.filter(Boolean).sort();
    const last = known[known.length - 1] ?? '';
    const impossible = dates.filter(d => !d || d > today).length;
    return { dates, impossible, last, days: last ? daysBetween(known[0], last) : 0 };
  }).sort((a, b) => a.impossible - b.impossible || a.days - b.days || b.last.localeCompare(a.last));
  return best.dates;
}

/** Positive beløp er kjøp og gebyrer. Innbetalinger og refusjoner er negative. */
function readAmex(rows, cell) {
  const result = { rows: [], reserved: 0, unreadable: 0 };
  const dates = readDates(rows.map(row => cell(row, 'date')));
  rows.forEach((row, i) => {
    const amount = parseAmount(cell(row, 'amount'));
    const rawText = cell(row, 'title');
    if (!dates[i] || amount === null || !rawText) {
      result.unreadable += 1;
      return;
    }
    result.rows.push({
      bookedOn: dates[i],
      amount: Math.abs(amount),
      direction: amount < 0 ? 'in' : 'out',
      bankType: AMEX,
      rawText,
      isPurchase: amount > 0
    });
  });
  // Er de fleste beløpene negative, betyr fortegnet noe annet enn vi tror. Da lagres ingenting.
  const incoming = result.rows.filter(r => r.direction === 'in').length;
  if (incoming > MAX_INCOMING && incoming > result.rows.length / 2) throw new BankFileError('unknown');
  return result;
}

/**
 * Hele listen: hvem den er fra, bokførte rader, antall reserverte kjøp og antall rader som ikke
 * lot seg lese. rows: { bookedOn, amount (øre, positivt), direction, bankType, rawText, isPurchase }
 */
export function parseStatement(text) {
  const { source, at, rows } = readTable(text);
  const cell = (row, key) => (at[key] >= 0 ? (row[at[key]] ?? '').trim() : '');
  const result = { source, ...(source === 'amex' ? readAmex : readNordea)(rows, cell) };
  if (!result.rows.length && !result.reserved && result.unreadable) throw new BankFileError('unknown');
  return result;
}

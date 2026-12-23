// Fra bankens tekst til butikk, og om et kjøp skal markeres på forhånd.

import { MERCHANTS, UNKNOWN_ICON, PLACES, COUNTRIES, FIRST_NAMES } from './merchants.js';

const RECENT_CHOICES = 5;

const PAYMENT_PREFIX = /^(VIPPS|KLARNA|PAYPAL|ZETTLE|IZETTLE|SUMUP|SQ|NYX|NETS)\s*\*\s*/i;
const COMPANY_FORM = /^(AS|ASA|ANS|DA|ENK|SA|NUF|AB|LTD|BV|APP)$/;
const LONG_NUMBER = /^\d{5,}$/;
const MIXED_CODE = /^(?=.*\d)(?=.*[A-ZÆØÅ])[A-ZÆØÅ0-9]{6,}$/;
const SMALL_WORDS = new Set(['OG', 'I', 'PÅ', 'AV', 'DE', 'OF', 'THE']);

const collapse = text => String(text).replace(/[\s\u00a0]+/g, ' ').trim();

/** «GUTTA DRIFT» → «Gutta Drift». Tekst som alt har små bokstaver, beholdes. */
export function titleCase(text) {
  const clean = collapse(text);
  if (clean !== clean.toUpperCase()) return clean;
  return clean.split(' ').map((word, i) => {
    if (i && SMALL_WORDS.has(word)) return word.toLowerCase();
    return word.toLowerCase().replace(/(^|[-/&.(])(\p{L})/gu, (_, before, letter) => before + letter.toUpperCase());
  }).join(' ');
}

/** Fjerner landkode, sted, tallkoder, selskapsform og avkuttede bokstaver rundt navnet. */
function cleanName(text) {
  let words = collapse(text).split(' ');
  const last = () => words[words.length - 1].toUpperCase();
  const dropLast = test => { while (words.length > 1 && test(last())) words.pop(); };

  // Banken skiller navn, sted og land med mange mellomrom når plassen er der.
  const parts = text.trim().split(/\s{2,}/);
  const hasCountry = words.length > 1 && COUNTRIES.includes(last());
  if (parts.length >= 3 && hasCountry) words = parts[0].split(' ');
  else if (hasCountry) words.pop();
  const named = words.filter(w => !LONG_NUMBER.test(w));
  if (named.length) words = named;
  if (hasCountry || parts.length > 1) dropLast(w => PLACES.includes(w));
  dropLast(w => MIXED_CODE.test(w) || LONG_NUMBER.test(w));
  dropLast(w => COMPANY_FORM.test(w) || /^[A-ZÆØÅ]$/.test(w));
  return words.join(' ');
}

/** «Kari Nordmann» og «Nordmann, Kari»: to til fire ord med et vanlig fornavn. */
export function looksLikePerson(name) {
  const upper = collapse(name).toUpperCase();
  if (!/^[\p{L}\-, .]+$/u.test(upper)) return false;
  const [before, after] = upper.split(', ');
  const words = (after ? `${after} ${before}` : upper).split(' ');
  return words.length >= 2 && words.length <= 4 && FIRST_NAMES.has(words[0].split('-')[0]);
}

/**
 * Kjenner igjen butikken i bankens tekst.
 * key er lik for alle kjøp fra samme butikk. person er true for det som ligner et navn.
 */
export function recognize(rawText) {
  const text = String(rawText).replace(PAYMENT_PREFIX, '');
  const upper = collapse(text).toUpperCase();
  const known = MERCHANTS.find(m => m.pattern.test(upper));
  const name = known?.name ?? titleCase(cleanName(text));
  return {
    key: name.toLowerCase(),
    name,
    icon: known?.icon ?? UNKNOWN_ICON,
    category: known?.category ?? null,
    mark: known?.mark ?? false,
    subscription: known?.subscription ?? false,
    person: !known && looksLikePerson(name)
  };
}

/**
 * Skal kjøpet markeres på forhånd?
 * @param {'auto'|'always'|'never'} suggest  valget på butikken
 * @param {{ mark: boolean, person: boolean }} known  fra recognize
 * @param {boolean[]} choices  egne valg for butikken, nyeste først
 */
export function shouldMark(suggest, known, choices) {
  if (suggest === 'always') return true;
  if (suggest === 'never' || known.person) return false;
  const recent = choices.slice(0, RECENT_CHOICES);
  if (recent.length) return recent.filter(Boolean).length * 2 > recent.length;
  return known.mark;
}

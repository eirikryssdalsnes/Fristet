// Kategoriene kjøp fordeles på i Analyse. Rene funksjoner.
//
// Et kjøp får kategorien du har valgt for butikken, ellers den fra ordlisten i
// bank/merchants.js, ellers den ikonet tilsier. Vaner får kategori fra ikonet.

import { recognize } from './bank/recognize.js';

// icon er en nøkkel i js/components/icons.js. Nøklene lagres på butikker, så de må aldri endres.
export const CATEGORIES = {
  dagligvarer: { label: 'Dagligvarer', icon: 'vogn' },
  kantine: { label: 'Lunsj og kantine', icon: 'lunsj' },
  mat: { label: 'Mat ute', icon: 'burger' },
  kaffe: { label: 'Kaffe og bakst', icon: 'kaffe' },
  kiosk: { label: 'Kiosk og bensin', icon: 'snacks' },
  uteliv: { label: 'Uteliv', icon: 'ol' },
  transport: { label: 'Transport', icon: 'buss' },
  reise: { label: 'Reise', icon: 'koffert' },
  underholdning: { label: 'Underholdning', icon: 'billett' },
  pengespill: { label: 'Pengespill', icon: 'terning' },
  shopping: { label: 'Shopping', icon: 'shopping' },
  helse: { label: 'Helse og trening', icon: 'apotek' },
  studier: { label: 'Studier', icon: 'skole' },
  regninger: { label: 'Bolig og regninger', icon: 'hus' },
  annet: { label: 'Annet', icon: 'mynt' }
};

const BY_ICON = {
  dagligvarer: ['vogn'],
  kantine: ['lunsj'],
  mat: ['mat', 'burger', 'pizza'],
  kaffe: ['kaffe', 'bakst', 'smoothie'],
  kiosk: ['brus', 'energi', 'godteri', 'sjokolade', 'iskrem', 'snacks', 'bensin', 'sigarett', 'snus'],
  uteliv: ['ol', 'vin', 'cocktail'],
  transport: ['sparkesykkel', 'bil', 'buss', 'parkering'],
  underholdning: ['strommetjeneste', 'apper', 'spill', 'billett', 'musikk'],
  pengespill: ['terning'],
  shopping: ['pakke', 'klaer', 'sko'],
  helse: ['apotek', 'trening', 'frisor'],
  studier: ['bok']
};
const FROM_ICON = Object.fromEntries(Object.entries(BY_ICON).flatMap(([key, icons]) => icons.map(icon => [icon, key])));

/** «3 kjøp», eller «3 trekk» for regninger. */
export const countLabel = (category, count) => `${count} ${category === 'regninger' ? 'trekk' : 'kjøp'}`;

/** Kategorien til en vane eller noe du har logget selv. Handleposen er et tydelig valg her. */
export const categoryForIcon = icon => (icon === 'shopping' ? 'shopping' : FROM_ICON[icon] ?? 'annet');

/** Kategorien appen velger for en butikk. Ukjente butikker har handleposen som ikon, og blir «Annet». */
export const guessCategory = (merchant, rawText) =>
  recognize(rawText).category ?? FROM_ICON[merchant.icon] ?? 'annet';

// Sjekker at tools/stamp.mjs er kjørt: at versjon, adresser og kontrollsummer stemmer med filene.
// Kjøres med: node tests/files.test.mjs

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stamped } from '../tools/stamp.mjs';

for (const [path, content] of Object.entries(stamped())) {
  const actual = readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
  assert.ok(actual === content, `${path} er ikke oppdatert. Kjør: node tools/stamp.mjs`);
}

console.log('Alle filer er med');

// Sjekker at alle filene appen bruker, ligger i cachen (sw.js) og hentes tidlig (index.html).
// Kjøres med: node tests/files.test.mjs

import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const read = path => readFileSync(new URL(path, root), 'utf8');
const files = dir => readdirSync(new URL(dir, root), { recursive: true }).map(f => `${dir}/${f}`);
const modules = files('js').filter(f => f.endsWith('.js')).sort();

const cached = [...read('sw.js').matchAll(/'\.\/((?:js|css)\/[^']+)'/g)].map(m => m[1]).sort();
assert.deepEqual(cached, [...modules, ...files('css')].sort(), 'ASSETS i sw.js');

const preloaded = [...read('index.html').matchAll(/modulepreload" href="([^"]+)"/g)].map(m => m[1]).sort();
assert.deepEqual(preloaded, modules.filter(f => f !== 'js/app.js'), 'modulepreload i index.html');

const version = read('js/version.js').match(/VERSION = '([^']+)'/)[1];
assert.equal(read('index.html').match(/data-version="([^"]+)"/)[1], version, 'versjonen i index.html');
assert.equal(read('css/tokens.css').match(/--version: "([^"]+)"/)[1], version, 'versjonen i tokens.css');

console.log('Alle filer er med');

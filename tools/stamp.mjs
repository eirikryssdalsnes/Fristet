// Gjør en versjon klar for publisering: setter versjonen i adressen til alle filene, og lister
// kontrollsummene deres i sw.js. Slik kan ikke filer fra to versjoner blandes på telefonen.
// Kjøres til slutt, etter at js/version.js og CACHE_VERSION er økt:  node tools/stamp.mjs

import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const root = new URL('../', import.meta.url);
const read = path => readFileSync(new URL(path, root), 'utf8');
const files = (dir, type) => readdirSync(new URL(dir, root), { recursive: true })
  .filter(f => f.endsWith(type)).map(f => `${dir}/${f}`.replaceAll('\\', '/')).sort();
const hash = content => createHash('sha256').update(content).digest('base64');

/** Bytter ut det som står mellom merkene «<name>» og «</name>» i en kommentar. */
function fill(text, name, content) {
  const pattern = new RegExp(`(<${name}>[^\\n]*\\n)[\\s\\S]*?(\\n[^\\n]*</${name}>)`);
  if (!pattern.test(text)) throw new Error(`Fant ikke <${name}>`);
  return text.replace(pattern, (_, start, end) => start + content + end);
}

/** Innholdet filene skal ha. Brukes også av tests/files.test.mjs. */
export function stamped() {
  const version = read('js/version.js').match(/VERSION = '([^']+)'/)[1];
  const cache = read('sw.js').match(/CACHE_VERSION = (\d+)/)[1];
  const modules = files('js', '.js');
  const styles = ['css/tokens.css', 'css/app.css'];
  const at = path => `${path}?v=${cache}`;

  const tokens = read('css/tokens.css').replace(/--version: "[^"]*"/, `--version: "${version}"`);

  const map = { imports: Object.fromEntries(modules.map(m => [`./${m}`, `./${at(m)}`])) };
  let index = read('index.html').replace(/data-version="[^"]*"/, `data-version="${version}"`);
  index = fill(index, 'filer', [
    `  <script type="importmap">${JSON.stringify(map)}</script>`,
    ...styles.map(s => `  <link rel="stylesheet" href="${at(s)}">`),
    ...modules.filter(m => m !== 'js/app.js').map(m => `  <link rel="modulepreload" href="${at(m)}">`),
    `  <script type="module" src="${at('js/app.js')}"></script>`
  ].join('\n'));

  const contentOf = { 'css/tokens.css': tokens, 'index.html': index };
  const assets = ['index.html', 'manifest.webmanifest', ...styles, ...modules, ...readdirSync(new URL('icons', root)).filter(f => /\.(png|svg)$/.test(f)).map(f => `icons/${f}`).sort()];
  const list = assets.map(path => {
    const content = contentOf[path] ?? readFileSync(new URL(path, root));
    const url = /^(js|css)\//.test(path) ? at(path) : path;
    return `  './${url}': '${hash(content)}'`;
  });
  return { 'css/tokens.css': tokens, 'index.html': index, 'sw.js': fill(read('sw.js'), 'filer', list.join(',\n')) };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  for (const [path, content] of Object.entries(stamped())) writeFileSync(new URL(path, root), content);
}

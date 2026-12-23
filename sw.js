// Service worker: gjør appen tilgjengelig offline.
// Øk CACHE_VERSION ved hver publisering, ellers henter ikke iPhonen nye filer.

const CACHE_VERSION = 36;
const CACHE = `fristet-v${CACHE_VERSION}`;

// Alle filer appen trenger for å starte uten nett.
const ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/tokens.css',
  './css/app.css',
  './js/app.js',
  './js/db.js',
  './js/dom.js',
  './js/format.js',
  './js/state.js',
  './js/nav.js',
  './js/actions.js',
  './js/receipts.js',
  './js/compare.js',
  './js/subscriptions.js',
  './js/subscription-finder.js',
  './js/price-change.js',
  './js/purchases.js',
  './js/bank/parse.js',
  './js/bank/merchants.js',
  './js/bank/recognize.js',
  './js/bank/match.js',
  './js/bank/plan.js',
  './js/sync/config.js',
  './js/sync/api.js',
  './js/sync/sync.js',
  './js/stats.js',
  './js/spending.js',
  './js/categories.js',
  './js/version.js',
  './js/update.js',
  './js/components/icons.js',
  './js/components/habit-editor.js',
  './js/components/segmented.js',
  './js/components/sheet.js',
  './js/components/back-button.js',
  './js/components/hero-amount.js',
  './js/components/picker.js',
  './js/components/category-sheet.js',
  './js/components/icon-picker.js',
  './js/components/toast.js',
  './js/components/drag.js',
  './js/components/swipe.js',
  './js/components/press.js',
  './js/components/purchase-search.js',
  './js/components/bank-import.js',
  './js/components/duplicate-dialog.js',
  './js/components/merchant-sheet.js',
  './js/components/subscription-editor.js',
  './js/components/subscription-suggestions.js',
  './js/components/account-sheets.js',
  './js/components/avatar.js',
  './js/components/entry-days.js',
  './js/views/home.js',
  './js/views/settings.js',
  './js/views/history.js',
  './js/views/week.js',
  './js/components/ring.js',
  './js/components/bars.js',
  './js/components/period-bars.js',
  './js/components/sparkline.js',
  './js/components/amount-pad.js',
  './js/components/entry-editor.js',
  './js/components/mode-switch.js',
  './js/components/habit-button.js',
  './js/components/other-sheet.js',
  './js/views/analysis.js',
  './js/views/receipt.js',
  './js/views/stores.js',
  './js/views/merchant.js',
  './js/views/recent.js',
  './js/views/subscriptions.js',
  './icons/apple-touch-icon.png',
  './icons/favicon.svg',
  './icons/favicon-32.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png'
];

// Åpnes én gang. Uten dette leter nettleseren gjennom alle cachene for hver fil.
let opened = null;
const cache = () => (opened ??= caches.open(CACHE));
const fromCache = (request, options) => cache().then(c => c.match(request, options));

// Versjonen i adressen gjør at GitHub Pages ikke kan svare med en eldre kopi av noen av filene.
async function store(url) {
  const response = await fetch(`${url}?v=${CACHE_VERSION}`, { cache: 'reload' });
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  await (await cache()).put(url, response);
}

self.addEventListener('install', event => {
  event.waitUntil(Promise.all(ASSETS.map(store)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('fristet-') && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Sidevisninger (også med ?logg=...) får alltid appskallet fra cachen.
  if (request.mode === 'navigate') {
    event.respondWith(
      fromCache('./index.html').then(cached => cached || fetch(request))
    );
    return;
  }

  // Øvrige filer: cache først, nett som reserve.
  event.respondWith(
    fromCache(request, { ignoreSearch: true }).then(cached => {
      if (cached) return cached;
      // no-cache: mellomlageret i nettleseren kan ha filen fra en eldre versjon.
      return fetch(request, { cache: 'no-cache' }).then(response => {
        if (response.ok) {
          const copy = response.clone();
          cache().then(c => c.put(request, copy));
        }
        return response;
      });
    })
  );
});

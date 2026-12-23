// Service worker: gjør appen tilgjengelig offline.
// Øk CACHE_VERSION ved hver publisering, ellers henter ikke iPhonen nye filer.

const CACHE_VERSION = 37;
const PREFIX = 'fristet-v';
const CACHE = `${PREFIX}${CACHE_VERSION}`;

// Alle filer appen trenger for å starte uten nett, med kontrollsum. Lages av tools/stamp.mjs.
const ASSETS = {
  // <filer>
  './index.html': '/WCDNarPgqTlzH9gDXrPojWajFDjWwB1nHs0ruURP4I=',
  './manifest.webmanifest': '37SZiuujG5QQeNXPJfdwo0ujMYODFwMyIJ7/OLDNWg4=',
  './css/tokens.css?v=37': 'mtCLny2oegtdRjLQXWD7y5SOauTcbHgkbwlii3D2nR4=',
  './css/app.css?v=37': 'iGXhmnY0WaR0LGd2hZLiE+lPZgcovgNcV1zIs+/JePI=',
  './js/actions.js?v=37': 'X/AYvrP+fZ5IK21M8YHAWxLejd14PmC744HLEqqlKcI=',
  './js/app.js?v=37': 'wGkft4ltbW5wZScU8JeehP85YlLndZRI0mUh8gHab4g=',
  './js/bank/match.js?v=37': 'MlxmdoEu0TCkm/CA4U09FtMv93Z3884r+8vNnB88LQk=',
  './js/bank/merchants.js?v=37': 'e1wrcIzW2EmKPukhU8X87l8tzdn8REV/uNSQfijhfZU=',
  './js/bank/parse.js?v=37': 'E3JNQXsXBA1SCBk7qyxT58dt4yajwsDP9xGXhcwJ6SA=',
  './js/bank/plan.js?v=37': 'h+iTm379TszYCmbJ8Goxpy7K3vsvv4bZKWmXlhmpxK8=',
  './js/bank/recognize.js?v=37': 'YJYg+hxtNE29/LbsMyfIpggz/n7KI+h+nzBQIU7Xl6w=',
  './js/categories.js?v=37': 'fVcrXIC86esARslEdTuVzzuSaRcWcxDcjSUqdt1SV9U=',
  './js/compare.js?v=37': 'tf4BzBFPNH3UoBqNbxkwG5KNw1PjKjSvHPONKttnuTU=',
  './js/components/account-sheets.js?v=37': 'yWdCwpVISMGF7JFaoWymdRMe1EvsAGwQwnAP3/6SkSk=',
  './js/components/amount-pad.js?v=37': 'r6MSdYGEnKd+H7s41DphtZpr+Lf28AeF0fe2LMydaG8=',
  './js/components/avatar.js?v=37': 'YcyvHfFSXkugnq8khl4yZ8Bl66DhTh2MVzb6jrulw2o=',
  './js/components/back-button.js?v=37': 'ZMmqqpsknNYI8YIPzsL3Wbf6hF5nJQpphJ0RJnoJUfU=',
  './js/components/bank-import.js?v=37': 'sTv22a2OtO5XC1TvOsQNb94+rwX0ye2UPgliWANcRsg=',
  './js/components/bars.js?v=37': 'u2PBJB1ROzXb4GgKOKSsslVG6zSKnl4Rxssbc1dl2U4=',
  './js/components/category-sheet.js?v=37': 'q8B9K21Hnp4cQ1c2eBL8v8egnI/v711RElzgEEyHzcs=',
  './js/components/drag.js?v=37': 'iXzbaOxFjJrxdDF7Bsq5TV0+aec+ia4w6SIv1KWnFow=',
  './js/components/duplicate-dialog.js?v=37': 'ZoQpEc8HI4QUHq/go/8zprjNJVFOF6iUqTdVLmao3QY=',
  './js/components/entry-days.js?v=37': 'TykiJGBXhMb8GywOXWxXvdsH6L74u254qAwxKlZ2J60=',
  './js/components/entry-editor.js?v=37': 'HYnsq29L6soDaCVeiVext90PF51fJLQWHg86vmsh7Qs=',
  './js/components/habit-button.js?v=37': 'aGX7UAtzrTzBX8zvkMiEgaThZ+wIYKtOPxgPStmbKAQ=',
  './js/components/habit-editor.js?v=37': 'qVahmq4ZXInHpVdqCepzbDpOMIBqgAhmBTUEidUuwl8=',
  './js/components/hero-amount.js?v=37': 'DXvXyZ5ltS9cwkmwMH7/vEe+3mpKk/l/BEtI0bwSZ4M=',
  './js/components/icon-picker.js?v=37': 'WHDJI+XdVIHO3wsrLj69QMIn6OQVNqKWrAo472iXg/0=',
  './js/components/icons.js?v=37': 'a1ls3wAa2vqyrOVSZSoGc9XMR2acc6JUh1dYkPdj15s=',
  './js/components/merchant-sheet.js?v=37': 'K05bUgpvGAEHwbm5J/NbrK0GFy2Ovxe/H1Iz29q2k+Y=',
  './js/components/mode-switch.js?v=37': 'AfKQJdRjpf9Xg79JrXQZ1EXJV5+GTRG/cyDPP3YrGbE=',
  './js/components/other-sheet.js?v=37': 'Kjm+fDSui+tuMq/Iczs38Go5zuhtbENCyXKSlgiiZec=',
  './js/components/period-bars.js?v=37': 'Cfiw5oItbSR8X5L/XVIyUeC3XZ6c6n04E0exGKCnooE=',
  './js/components/picker.js?v=37': 'Ud733fb6oXf/mQh1psD9r6CcGjRD9llEkM3zskIg3F4=',
  './js/components/press.js?v=37': 'NXo0AV/HbOIEXHbpbb3CV/hKkSbKrO3TUAB+NOq4R6Y=',
  './js/components/purchase-search.js?v=37': 'jzkepgWfOW8T6BgroKa8O3yNT7lmaC84haxW0VBv4cM=',
  './js/components/ring.js?v=37': '31Y+keERTVGGBz8ZH0pcklIsnmptdDadITy3lBYCh+I=',
  './js/components/segmented.js?v=37': 'PdNZk6pN8eJq8rRJHNPLIHixeYIjid70zAXbJBik9k8=',
  './js/components/sheet.js?v=37': '2SyQyPR/+U00wgRAlqM7LRoBKEqHLiPywk7pcSMWj7A=',
  './js/components/sparkline.js?v=37': 'YOhlmlnQp7HznilfjaLVFSsJIJPeTwxSgU0LGSGqUes=',
  './js/components/subscription-editor.js?v=37': 'aqMMBsOqCNbvm+fQN6OO78VuzD30he+eWcltmII1rmg=',
  './js/components/subscription-suggestions.js?v=37': 'HCZ/PqywLW70/hqeQe1geT4DawdHCvLrjj5utmzNqik=',
  './js/components/swipe.js?v=37': 'i2kpj0Ax2dLNZTp2YKtM41jKpE3UjXp/7WldY4weuyw=',
  './js/components/toast.js?v=37': 'OFPQJ09QwYfTCMvg/jFbfu1uwkGz64yghtYL/Xj3ANA=',
  './js/db.js?v=37': 'EF1cGSBOcn7ohXoc66eafLuRnTGjbCl2u8amLZnevI0=',
  './js/dom.js?v=37': 'uI3nIGSZpd3CO2BJf+iLD1gnK7QFjJDBXRi1Aa+nB6U=',
  './js/format.js?v=37': '5O22mX1M8GtDzq/CsajKdjAJlxRg2Qh5wpd+sxFd0dA=',
  './js/nav.js?v=37': 'eHvV3GSlxWW37YiAtT1JoQt8+agQQizGpm8t28L3gik=',
  './js/price-change.js?v=37': 'HnKklIAEtvLpFuv6mlu/sI7s4VCAJf36b3Ssg0oifdQ=',
  './js/purchases.js?v=37': '/ttKXPfwZK53TlaGw04jTZ/lasqj8BF8rJjKP/vtQNs=',
  './js/receipts.js?v=37': 'Bb7Lnocrg4z7vMY+ZzSqUHoMWSVCNWdaXRCi+9B+kP8=',
  './js/spending.js?v=37': 'ZxsFmFe7dtlbCJd/+0Ee4U7TcpRdet9P4wNDGNAFdrE=',
  './js/state.js?v=37': 'mhUhiTJoqx8mag7V+L2MKRk9V8pAchu8uZDVTl83r/U=',
  './js/stats.js?v=37': '4l4BJ048abM3MZkoe7lWgVJeTQr//m+1MIVUjMNKoaA=',
  './js/subscription-finder.js?v=37': 'H2S18lT+iyUeYG0TTLuokkp0lx8L2uBaoWhvoUF8bQI=',
  './js/subscriptions.js?v=37': 'P2r0J9+QaX8CGd5MdyVGMD2FZbqAx6+layhhZs//NIk=',
  './js/sync/api.js?v=37': 'l6yZS2rvBgYiq/eJxnhgE7TLFVZB3N+IDyXAqrYhHw4=',
  './js/sync/config.js?v=37': 'UPSivovXo6PsFu3awucSK3DcCltGFMpC2XG5tQ8eI3c=',
  './js/sync/sync.js?v=37': '8dz8rLfwFnv+5PCoc9nk7nCxUVZAPi//f0CSDm0Wr8U=',
  './js/update.js?v=37': 'EQOiZwm1QH5+D/r11wzgJ/gsCkQGP8DAoFvWdBzyDvo=',
  './js/version.js?v=37': 'gFcHjTTND1t0ScoQ+yr1p5SvafSJcaSR3tjGqBa2KAo=',
  './js/views/analysis.js?v=37': 'zdusFxW00knsqSpaKUIAZoKXu9yzFtyVUJHf0gnOXbo=',
  './js/views/history.js?v=37': 'vP6UmwfxIKd2APCY5O4xNKUr78Yfet53f2qdaj/JmeA=',
  './js/views/home.js?v=37': 'ePfg7odvOadUljoto1guImHWojG6fqDJ7qccePXY0F8=',
  './js/views/merchant.js?v=37': 'wbw3pOPyQESzH9zdpOQSvGLJrl7aCSt4IA6uzAwsQPs=',
  './js/views/receipt.js?v=37': 'pvYHfc7RMbCv8DuGYhxpY0XjNC2LcYFvqN8ulPkStyg=',
  './js/views/recent.js?v=37': 'BBOxpAUpWZFiIVkj3ogaiPvi/xzSxAlyWC9J1/7wqn4=',
  './js/views/settings.js?v=37': 'LhfEV/c9xpd/aqebiqn5MIdDq+WH/FsrzbkOlfqkhos=',
  './js/views/stores.js?v=37': 'wV84Ug1wAolzsfkotc+GBRg++3x8hs7ihTTGGuNqc98=',
  './js/views/subscriptions.js?v=37': 'A0R1xYUHuZAjQJ8GrkP3y5p0ivVheHIoKw65Aaw0fgI=',
  './js/views/week.js?v=37': 'nQ7GU7LZdEEVzupe147K4w0mLy98fogqumZEBLz7af8=',
  './icons/apple-touch-icon.png': 'oswhIbIyqHFyJ4dLEPlzcg7U+LcCLgp7qJs0551/bho=',
  './icons/favicon-32.png': '21pS5STk9TS3bdr/wRHhgL2qO7kQoOVUs0x9tbjdF5A=',
  './icons/favicon.svg': 'FSY0DNIatVtvQmu8pQTztYQhsjEWYVvBlCqc+eWQnc4=',
  './icons/icon-192.png': '2xU3PyfcSyx1D2RwG1onE5IvCZvJ5eDPfakD81envBc=',
  './icons/icon-512.png': 'HRDP7y2/VrvD+UUKleMMoMyqiBVnmpfmHWUhL5M6WGE=',
  './icons/icon-maskable-512.png': 'HRDP7y2/VrvD+UUKleMMoMyqiBVnmpfmHWUhL5M6WGE=',
  './icons/icon.svg': 'qsQ0LUrKJCMWve2+Ur0w3TBZgcl7tGhAIJ5/Z1jrZB0='
  // </filer>
};

// Åpnes én gang. Uten dette leter nettleseren gjennom alle cachene for hver fil.
let opened = null;
const cache = () => (opened ??= caches.open(CACHE));

async function hash(buffer) {
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', buffer));
  return btoa(String.fromCharCode(...bytes));
}

/** Henter en fil, og godtar den bare hvis innholdet er nøyaktig det denne versjonen skal ha. */
async function fetchVerified(url) {
  const address = url.includes('?') ? url : `${url}?v=${CACHE_VERSION}`;
  const response = await fetch(address, { cache: 'reload' });
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  if (await hash(await response.clone().arrayBuffer()) !== ASSETS[url]) throw new Error(`${url} er fra en annen versjon`);
  return [url, response];
}

/** Alt eller ingenting: mangler én fil, beholdes den gamle versjonen, og det prøves igjen senere. */
async function install() {
  const files = await Promise.all(Object.keys(ASSETS).map(fetchVerified));
  const store = await cache();
  await Promise.all(files.map(([url, response]) => store.put(url, response)));
  await self.skipWaiting();
}

/** Forrige versjon beholdes, så en side som er i ferd med å lastes, får resten av sine egne filer. */
async function activate() {
  const number = key => Number(key.slice(PREFIX.length));
  const older = (await caches.keys()).filter(k => k.startsWith(PREFIX) && k !== CACHE).sort((a, b) => number(b) - number(a));
  await Promise.all(older.slice(1).map(k => caches.delete(k)));
  await self.clients.claim();
}

/** Adressen må stemme helt, også versjonen, så en side aldri får en fil fra en annen versjon. */
async function respond(request) {
  const cached = await (await cache()).match(request) ?? await caches.match(request);
  return cached ?? fetch(request, { cache: 'no-cache' });
}

self.addEventListener('install', event => event.waitUntil(install()));
self.addEventListener('activate', event => event.waitUntil(activate()));

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  // Sidevisninger (også med ?logg=...) får alltid appskallet fra cachen.
  event.respondWith(request.mode === 'navigate'
    ? cache().then(c => c.match('./index.html')).then(cached => cached ?? fetch(request))
    : respond(request));
});

// Oppstart og ruting.

import * as db from './db.js';
import * as state from './state.js';
import * as theme from './theme.js';
import { icon } from './components/icons.js';

const TABS = [
  { path: '/', label: 'Hjem', icon: 'home' },
  { path: '/historikk', label: 'Historikk', icon: 'history' },
  { path: '/mal', label: 'Mål', icon: 'goal' },
  { path: '/innstillinger', label: 'Innstillinger', icon: 'settings' }
];

// Midlertidig visning til skjermene er på plass.
const placeholder = {
  render(el) {
    el.innerHTML = '<div class="empty"><p>Fristet er klar.</p></div>';
  }
};

// Rute → visning. Mønsteret matches mot location.hash uten «#».
const ROUTES = [
  { pattern: /^\/?$/, tab: '/', view: placeholder }
];

const viewEl = document.getElementById('view');
const tabbarEl = document.getElementById('tabbar');
let current = null;

function resolve() {
  const path = location.hash.replace(/^#/, '') || '/';
  for (const route of ROUTES) {
    const match = route.pattern.exec(path);
    if (match) return { route, params: match.slice(1) };
  }
  return { route: ROUTES[0], params: [] };
}

function renderTabbar(activeTab) {
  tabbarEl.innerHTML = TABS.map(t => `
    <a class="tab" href="#${t.path}" ${t.path === activeTab ? 'aria-current="page"' : ''}>
      ${icon(t.icon, 26)}<span>${t.label}</span>
    </a>`).join('');
}

/** Tegner gjeldende visning. full=true ved navigasjon (nullstiller scroll). */
function render(full = false) {
  const { route, params } = resolve();
  const changed = !current || current.route !== route || current.params.join() !== params.join();
  if (changed && current?.route.view.destroy) current.route.view.destroy();
  current = { route, params };
  renderTabbar(route.tab);
  if (changed || full) {
    viewEl.style.animation = 'none';
    void viewEl.offsetWidth; // start inngangsanimasjonen på nytt
    viewEl.style.animation = '';
    window.scrollTo(0, 0);
  }
  route.view.render(viewEl, params, { changed });
}

function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  const hadController = Boolean(navigator.serviceWorker.controller);
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    // Ny versjon tok over: last inn på nytt én gang så filene stemmer.
    if (!hadController || reloading) return;
    reloading = true;
    location.reload();
  });
  navigator.serviceWorker.register('./sw.js').catch(err => console.warn('Service worker:', err));
}

async function start() {
  theme.init();
  // Ber iOS om varig lagring, så dataene ikke ryddes bort.
  if (navigator.storage?.persist) navigator.storage.persist().catch(() => {});

  await db.open();
  await state.load();

  state.subscribe(() => render());
  window.addEventListener('hashchange', () => render(true));
  render(true);

  registerServiceWorker();
}

start().catch(err => {
  console.error(err);
  viewEl.innerHTML = `<div class="empty"><p>Appen kunne ikke starte. Prøv å lukke og åpne den igjen.</p></div>`;
});

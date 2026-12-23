// Oppstart og ruting.

import * as db from './db.js';
import * as state from './state.js';
import * as sync from './sync/sync.js';
import * as nav from './nav.js';
import { logHabit } from './actions.js';
import { icon } from './components/icons.js';
import { reducedMotion } from './dom.js';
import { showToast } from './components/toast.js';
import * as home from './views/home.js';
import * as settings from './views/settings.js';
import * as analysisView from './views/analysis.js';
import * as historyView from './views/history.js';
import * as weekView from './views/week.js';
import * as recentView from './views/recent.js';
import * as receiptView from './views/receipt.js';
import * as storesView from './views/stores.js';
import * as merchantView from './views/merchant.js';
import * as transactionsView from './views/transactions.js';
import * as subscriptionsView from './views/subscriptions.js';

const TABS = [
  { path: '/', label: 'Oversikt', icon: 'home' },
  { path: '/analyse', label: 'Analyse', icon: 'overview' },
  { path: '/abonnement', label: 'Abonnement', icon: 'repeat', notice: 'Prisøkning' }
];

// Rute → visning. Mønsteret matches mot location.hash uten «#».
// hasMode: skjermen kan vise både Spart og Brukt, og får fargene til den som er valgt.
// hasTotal: skjermen kan også vise Totalt.
// mode: skjermen har alltid fargene til denne visningen. tab: null skjuler fanelinjen.
// glow: skjermen har fargegløden øverst. Den ligger fast i index.html, så den kan tone over.
const ROUTES = [
  { pattern: /^\/?$/, tab: '/', view: home, hasMode: true, glow: true },
  { pattern: /^\/analyse$/, tab: '/analyse', view: analysisView, hasMode: true, hasTotal: true },
  { pattern: /^\/historikk$/, tab: '/analyse', view: historyView, hasMode: true },
  { pattern: /^\/uke\/(\d{4}-\d{2}-\d{2})$/, tab: '/analyse', view: weekView, hasMode: true },
  { pattern: /^\/siste$/, tab: '/', view: recentView, mode: 'spent' },
  { pattern: /^\/abonnement$/, tab: '/abonnement', view: subscriptionsView, mode: 'spent', glow: true },
  { pattern: /^\/kvittering(?:\/(\d{4}-\d{2}-\d{2}))?$/, tab: null, view: receiptView, mode: 'spent', glow: true },
  { pattern: /^\/transaksjoner$/, tab: '/analyse', view: transactionsView, mode: 'spent' },
  { pattern: /^\/innstillinger$/, tab: '/', view: settings },
  { pattern: /^\/butikker$/, tab: '/', view: storesView },
  { pattern: /^\/butikk\/([0-9a-f-]{36})(?:\/(\d{4}))?$/, tab: null, view: merchantView, mode: 'spent', glow: true }
];

const viewEl = document.getElementById('view');
const tabbarEl = document.getElementById('tabbar');
let current = null;
const VIEW_IN_MS = 120;

function resolve() {
  const path = location.hash.replace(/^#/, '') || '/';
  for (const route of ROUTES) {
    const match = route.pattern.exec(path);
    if (match) return { route, params: match.slice(1) };
  }
  return { route: ROUTES[0], params: [] };
}

function buildTabbar() {
  tabbarEl.innerHTML = TABS.map(t => `
    <a class="tab" href="#${t.path}">
      ${icon(t.icon, 20)}<span>${t.label}</span>
      ${t.notice ? `<span class="tab-notice" hidden><span class="visually-hidden">${t.notice}</span></span>` : ''}
    </a>`).join('');
}

function updateTabbar(activeTab) {
  tabbarEl.hidden = activeTab === null;
  tabbarEl.querySelectorAll('.tab').forEach((tab, i) => {
    if (TABS[i].path === activeTab) tab.setAttribute('aria-current', 'page');
    else tab.removeAttribute('aria-current');
  });
  tabbarEl.querySelector('.tab-notice').hidden = !state.raisedSubscriptions().length;
}

/** Tegner gjeldende visning. full=true ved navigasjon (nullstiller scroll). */
function render(full = false, scrollTo = 0) {
  const { route, params } = resolve();
  const changed = !current || current.route !== route || current.params.join() !== params.join();
  if (changed && current?.route.view.destroy) current.route.view.destroy();
  current = { route, params };
  if (!route.hasTotal) state.leaveTotal();
  else if (changed && nav.recall('total')) state.returnToTotal();
  document.documentElement.dataset.mode = route.mode ?? (route.hasMode ? state.mode() : 'saved');
  document.documentElement.toggleAttribute('data-glow', Boolean(route.glow));
  updateTabbar(route.tab);
  route.view.render(viewEl, params, { changed });
  if (changed || full) {
    window.scrollTo(0, scrollTo);
    if (!reducedMotion()) viewEl.animate([{ opacity: 0 }, { opacity: 1 }], { duration: VIEW_IN_MS, easing: 'ease-out' });
  }
}

/** ?logg=<vane-id> logger vanen direkte (for iOS-snarveier). */
function handleLogParam() {
  const params = new URLSearchParams(location.search);
  const id = params.get('logg');
  if (!id) return;
  params.delete('logg');
  const query = params.toString();
  history.replaceState(history.state, '', location.pathname + (query ? `?${query}` : '') + location.hash);
  const habit = state.habit(id);
  if (habit && !habit.archived) logHabit(habit);
  else showToast('Fant ikke vanen fra snarveien.');
}

/** Tilbakeknappene, og trykk på fanen du alt står på, som ruller til toppen. */
function bindNavigation() {
  viewEl.addEventListener('click', e => {
    const button = e.target.closest('[data-back]');
    if (!button) return;
    if ('spent' in button.dataset) state.setMode('spent');
    nav.back(button.dataset.back);
  });
  tabbarEl.addEventListener('click', e => {
    const tab = e.target.closest('.tab');
    if (tab?.hash !== (location.hash || '#/')) return;
    e.preventDefault();
    window.scrollTo({ top: 0, behavior: reducedMotion() ? 'instant' : 'smooth' });
  });
}

// iOS lar appen ligge i bakgrunnen i stedet for å starte den på nytt. Etter en
// stund skal den likevel åpne i Spart, men ikke ved et kort bytte til en annen
// app og tilbake.
const RETURN_AFTER_MS = 60 * 1000;

function resetModeOnReturn() {
  let hiddenAt = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) hiddenAt = Date.now();
    else if (hiddenAt && Date.now() - hiddenAt >= RETURN_AFTER_MS) {
      state.setMode('saved'); // appen åpner alltid klar til å logge en sparing
      render(); // datoen kan ha skiftet
    }
  });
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
  // Et trykk på mandagsvarselet mens appen er åpen (se sw.js).
  navigator.serviceWorker.addEventListener('message', event => {
    if (event.data === 'kvittering') location.hash = '#/kvittering';
  });
  navigator.serviceWorker.register('./sw.js').catch(err => console.warn('Service worker:', err));
}

function startSync() {
  let phase = null;
  sync.subscribe(status => {
    if (status.phase === 'expired' && phase !== 'expired') showToast('Du er logget ut. Logg inn igjen under Innstillinger.');
    phase = status.phase;
    if (current.route.view === settings) render();
  });
  sync.start();
}

async function start() {
  // Ber iOS om varig lagring, så dataene ikke ryddes bort.
  if (navigator.storage?.persist) navigator.storage.persist().catch(() => {});

  await db.open();
  await state.load();
  await sync.restore();

  buildTabbar();
  state.subscribe(() => render());
  window.addEventListener('hashchange', () => {
    nav.leave();
    render(true, nav.arrive());
  });
  render(true, nav.arrive());
  bindNavigation();
  handleLogParam();
  resetModeOnReturn();

  registerServiceWorker();
  startSync();
}

start().catch(err => {
  console.error(err);
  viewEl.innerHTML = `<div class="empty"><p>Appen kunne ikke starte. Prøv å lukke og åpne den igjen.</p></div>`;
});

// Synkronisering med databasen. Appen leser og skriver alltid lokalt først, og denne
// filen utveksler endringer i bakgrunnen: hent det som er nytt, send det som venter.
//
// Endringer som ikke er sendt, står i tabellen «outbox» (se db.js), så ingenting går
// tapt om appen lukkes eller er uten nett. Er en post endret to steder, vinner den nyeste.

import * as db from '../db.js';
import * as state from '../state.js';
import * as api from './api.js';
import * as push from './push.js';

const PULL_SIZE = 500;
const PUSH_SIZE = 100;
const DELAY_MS = 1500;        // samler flere raske trykk i én sending
const RETRY_MS = 60 * 1000;   // nytt forsøk når serveren ikke svarer
const EXPIRY_MARGIN_MS = 60 * 1000;

let session = null;
let running = null;
let again = false;
let timer = null;
let stale = false; // noe er hentet, men ikke lest inn i minnet ennå
const listeners = new Set();

// phase: «idle», «syncing», «offline», «error» eller «expired» (må logge inn på nytt)
const status = { phase: 'idle', email: null, syncedAt: null, waiting: 0 };

export const getStatus = () => ({ ...status, signedIn: Boolean(session) });

/**
 * Brukeren på denne enheten, eller null når ingen er logget inn.
 * expired: økten er utløpt, så brukeren må logge inn på nytt.
 */
export function account() {
  const expired = status.phase === 'expired';
  return session || expired ? { profile: state.profile(), email: status.email, expired } : null;
}

export function subscribe(fn) {
  listeners.add(fn);
}

function setStatus(patch) {
  Object.assign(status, patch);
  listeners.forEach(fn => fn(getStatus()));
}

function schedule(delay) {
  clearTimeout(timer);
  timer = setTimeout(sync, delay);
}

// Økten

async function saveSession(next) {
  session = next;
  await db.setMeta('session', next);
}

/** Økten er avvist. Dataene og det som venter blir liggende til neste innlogging. */
async function expire() {
  await saveSession(null);
  await db.setMeta('expired', true);
  setStatus({ phase: 'expired' });
}

async function renew() {
  try {
    await saveSession(await api.refresh(session));
  } catch (err) {
    if ([400, 401, 403].includes(err.status)) await expire();
    throw err;
  }
}

/** Kjører et kall med gyldig adgangsnøkkel. Avvises den, fornyes den én gang. */
async function authorized(request) {
  if (session.expiresAt - EXPIRY_MARGIN_MS < Date.now()) await renew();
  try {
    return await request(session.accessToken);
  } catch (err) {
    if (err.status !== 401) throw err;
    await renew();
    return request(session.accessToken);
  }
}

// Utveksling

/** Henter alt som er nytt. */
async function pull() {
  let cursor = (await db.getMeta('syncCursor')) ?? 0;
  for (;;) {
    const from = cursor;
    const rows = await authorized(token => api.fetchAfter(token, from, PULL_SIZE));
    if (!rows.length) return;
    cursor = rows[rows.length - 1].rev;
    if (await db.applyRemote(rows, cursor)) stale = true;
    if (rows.length < PULL_SIZE) return;
  }
}

async function pushWaiting() {
  for (;;) {
    const changes = await db.waiting(PUSH_SIZE);
    if (!changes.length) return;
    await authorized(token => api.push(token, changes));
    await db.markSent(changes);
  }
}

async function exchange() {
  try {
    await pull();
    if (await db.getMeta('joining')) {
      // En nyinstallert app har eksempelvaner. De skal ikke komme i tillegg til dine egne.
      if (await db.dropUnusedSeeds()) stale = true;
      await db.setMeta('joining', false);
    }
  } finally {
    // Også når nettet falt ut underveis, så skjermen viser det som rakk å komme.
    if (stale) { await state.reload(); stale = false; }
  }
  await pushWaiting();
}

async function run() {
  // En annen fane kan ha fornyet økten, logget ut eller byttet bruker.
  session = (await db.getMeta('session')) ?? null;
  if (!session) return;
  setStatus({ phase: 'syncing', email: session.email });
  try {
    await exchange();
    const syncedAt = new Date().toISOString();
    await db.setMeta('syncedAt', syncedAt);
    setStatus({ phase: 'idle', syncedAt, waiting: 0 });
  } catch (err) {
    const waiting = await db.countWaiting();
    if (!session) { setStatus({ waiting }); return; }
    console.warn('Synkronisering:', err.message);
    setStatus({ phase: err.status === 0 ? 'offline' : 'error', waiting });
    schedule(RETRY_MS);
  }
}

// Bare én fane synkroniserer om gangen.
const exclusive = fn => (navigator.locks ? navigator.locks.request('fristet-sync', fn) : fn());

/** Synkroniserer nå. Kalles den mens en synk pågår, kjøres én til etterpå. */
export function sync() {
  clearTimeout(timer);
  if (running) { again = true; return running; }
  running = exclusive(run)
    .catch(err => { console.error(err); setStatus({ phase: 'error' }); })
    .finally(() => {
      running = null;
      if (again) { again = false; schedule(0); }
    });
  return running;
}

// Innlogging

/** Har denne enheten data som er synkronisert med en annen bruker? */
export async function belongsToOther(userId) {
  const owner = await db.getMeta('syncUser');
  return Boolean(owner) && owner !== userId;
}

/** Sjekker e-post og passord. Selve koblingen skjer i connect. Kaster ApiError. */
export const authenticate = (email, password) => api.signIn(email, password);

/**
 * Oppretter en bruker. Returnerer økten, eller null når e-posten må bekreftes først. Da
 * ligger profilen klar på enheten til brukeren logger inn. Kaster ApiError.
 */
export async function register(email, password, profile) {
  const next = await api.signUp(email, password);
  if (!next) await db.setMeta('pendingProfile', { email: email.toLowerCase(), profile });
  return next;
}

/** Profilen fra registreringen, når den venter på denne brukeren. */
async function takePendingProfile(email) {
  const pending = await db.getMeta('pendingProfile');
  if (pending?.email !== email.toLowerCase()) return null;
  await db.setMeta('pendingProfile', null);
  return pending.profile;
}

/**
 * Kobler enheten til brukeren: alt lokalt legges i kø, og alt i databasen hentes.
 * @param {object | null} profile  fra registreringen, null ved vanlig innlogging
 */
export async function connect(next, profile = null) {
  if (running) await running;
  await exclusive(async () => {
    await db.enqueueAll(next.userId);
    await db.setMeta('expired', false);
    await saveSession(next);
  });
  await state.reload(); // profilen til en tidligere bruker er tatt bort
  const own = profile ?? await takePendingProfile(next.email);
  if (own) await state.saveProfile(own);
  setStatus({ phase: 'syncing', email: next.email, syncedAt: null });
  return sync();
}

/** Slår mandagsvarselet på eller av. Returnerer false hvis varsler ikke er tillatt. */
export const setReminder = on => (on ? push.turnOn(authorized) : push.turnOff(authorized));

/** Logger ut. Dataene blir liggende på enheten. */
export async function signOut() {
  if (running) await running;
  if (session) await push.turnOff(authorized).catch(() => {});
  const old = session;
  await exclusive(() => saveSession(null));
  setStatus({ phase: 'idle', email: null, syncedAt: null, waiting: 0 });
  if (old) api.signOut(old).catch(() => {}); // uten nett utløper økten av seg selv
}

/** Leser økten, så den første skjermen vet hvem som er logget inn. */
export async function restore() {
  session = (await db.getMeta('session')) ?? null;
  const expired = !session && Boolean(await db.getMeta('expired'));
  setStatus({
    phase: expired ? 'expired' : 'idle',
    email: session?.email ?? null,
    syncedAt: (await db.getMeta('syncedAt')) ?? null
  });
}

/** Kalles én gang, etter restore. */
export function start() {
  db.onLocalChange(() => { if (session) schedule(DELAY_MS); });
  window.addEventListener('online', sync);
  // Send det som venter før iOS fryser appen, og hent nytt når den åpnes igjen.
  document.addEventListener('visibilitychange', () => { if (session) sync(); });
  sync();
}

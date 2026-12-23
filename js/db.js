// IndexedDB-laget. All lesing og skriving av data går gjennom denne filen.
//
// Hver post (unntatt meta) har id (UUID), createdAt, updatedAt og deletedAt.
// Poster slettes aldri hardt: sletting setter deletedAt, slik at endringen
// kan synkroniseres.
//
// Hver skriving noterer posten i «outbox» i samme transaksjon. Der står den til
// js/sync/sync.js har sendt den til databasen.
//
// Beløp lagres alltid i øre som heltall.

const DB_NAME = 'fristet';

// SCHEMA_VERSION er både IndexedDB-versjonen og schemaVersion i meta.
// Øk den bare sammen med et nytt steg i MIGRATIONS.
export const SCHEMA_VERSION = 9;

// goals er sparemål fra tidligere versjoner. Appen bruker dem ikke, men dataene beholdes.
export const STORES = ['habits', 'entries', 'goals', 'transactions', 'merchants', 'subscriptions', 'profile'];

/** Profilen er én post per bruker, så id-en er den samme på alle enheter. */
export const PROFILE_ID = '00000000-0000-4000-8000-000000000001';

// Eksempelvanene som legges inn første gang appen åpnes.
const SEED_HABITS = [
  { name: 'Kaffe på toget', icon: 'kaffe', amount: 4500 },
  { name: 'Ryde', icon: 'sparkesykkel', amount: 4000 },
  { name: 'Brus', icon: 'brus', amount: 3000 }
];

// Migreringer kjøres i rekkefølge fra gammel til ny versjon inne i
// upgrade-transaksjonen. Et steg skal aldri slette brukerdata: nye felter
// får standardverdier, gamle felter beholdes.
const MIGRATIONS = {
  1(db, tx) {
    const habits = db.createObjectStore('habits', { keyPath: 'id' });
    habits.createIndex('order', 'order');

    const entries = db.createObjectStore('entries', { keyPath: 'id' });
    entries.createIndex('habitId', 'habitId');
    entries.createIndex('at', 'at');

    db.createObjectStore('goals', { keyPath: 'id' });
    db.createObjectStore('meta', { keyPath: 'key' });

    const now = new Date().toISOString();
    SEED_HABITS.forEach((h, i) => {
      tx.objectStore('habits').add({
        ...baseRecord(now),
        name: h.name,
        icon: h.icon,
        amount: h.amount,
        order: i,
        archived: false
      });
    });
    tx.objectStore('meta').put({ key: 'deviceId', value: uuid() });
  },

  // v2: mål får et ikon. Eksisterende mål får flagget, alt annet beholdes.
  2(db, tx) {
    tx.objectStore('goals').openCursor().onsuccess = event => {
      const cursor = event.target.result;
      if (!cursor) return;
      if (!cursor.value.icon) cursor.update({ ...cursor.value, icon: 'flagg' });
      cursor.continue();
    };
  },

  // v3: registreringer får en type, «saved» (droppet) eller «spent» (kjøpt likevel).
  // Alt som er logget fra før, også det som er slettet, er sparing.
  3(db, tx) {
    tx.objectStore('entries').openCursor().onsuccess = event => {
      const cursor = event.target.result;
      if (!cursor) return;
      if (!cursor.value.type) cursor.update({ ...cursor.value, type: 'saved' });
      cursor.continue();
    };
  },

  // v4: registreringer uten vane får et eget ikon. For de andre er feltet null,
  // fordi vanen har ikonet. Kjøp uten vane fra v3 beholder mynten de har hatt.
  4(db, tx) {
    tx.objectStore('entries').openCursor().onsuccess = event => {
      const cursor = event.target.result;
      if (!cursor) return;
      const { icon, habitId } = cursor.value;
      if (icon === undefined) cursor.update({ ...cursor.value, icon: habitId ? null : 'mynt' });
      cursor.continue();
    };
  },

  // v5: banklinjer og butikker. Registreringer kan kobles til en banklinje; alt som er
  // logget fra før, er logget manuelt og får null.
  5(db, tx) {
    const transactions = db.createObjectStore('transactions', { keyPath: 'id' });
    transactions.createIndex('bookedOn', 'bookedOn');
    transactions.createIndex('merchantId', 'merchantId');
    db.createObjectStore('merchants', { keyPath: 'id' }).createIndex('key', 'key');

    tx.objectStore('entries').openCursor().onsuccess = event => {
      const cursor = event.target.result;
      if (!cursor) return;
      if (cursor.value.transactionId === undefined) cursor.update({ ...cursor.value, transactionId: null });
      cursor.continue();
    };
  },

  // v6: abonnementer og andre faste trekk. Ny tabell, ingenting annet endres.
  6(db) {
    db.createObjectStore('subscriptions', { keyPath: 'id' });
  },

  // v7: kø for endringer som ikke er synkronisert. Ingen eksisterende data endres.
  7(db) {
    db.createObjectStore('outbox', { keyPath: 'key' });
  },

  // v8: ny tabell for brukerens profil, og abonnementer husker en pris fra banken du har
  // sagt nei til å oppdatere til.
  8(db, tx) {
    db.createObjectStore('profile', { keyPath: 'id' });
    tx.objectStore('subscriptions').openCursor().onsuccess = event => {
      const cursor = event.target.result;
      if (!cursor) return;
      if (cursor.value.keptAmount === undefined) cursor.update({ ...cursor.value, keptAmount: null });
      cursor.continue();
    };
  },

  // v9: butikker kan ha en kategori du har valgt selv (null: appen velger). Banklinjer husker
  // at du har sagt at de ikke er abonnementer, og abonnementer husker bankens tekst.
  9(db, tx) {
    const fields = {
      merchants: { category: null },
      transactions: { notSubscription: false },
      subscriptions: { bankText: null }
    };
    for (const [store, added] of Object.entries(fields)) {
      tx.objectStore(store).openCursor().onsuccess = event => {
        const cursor = event.target.result;
        if (!cursor) return;
        cursor.update({ ...added, ...cursor.value });
        cursor.continue();
      };
    }
  }
};

let dbPromise = null;

export function uuid() {
  if (crypto.randomUUID) return crypto.randomUUID();
  // Reserve for eldre nettlesere uten randomUUID (RFC 4122 v4).
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map(x => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

function baseRecord(now) {
  return { id: uuid(), createdAt: now, updatedAt: now, deletedAt: null };
}

export function open() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, SCHEMA_VERSION);

    req.onupgradeneeded = event => {
      const db = req.result;
      const tx = req.transaction;
      for (let v = event.oldVersion + 1; v <= SCHEMA_VERSION; v++) {
        MIGRATIONS[v](db, tx);
      }
      tx.objectStore('meta').put({ key: 'schemaVersion', value: SCHEMA_VERSION });
      // Hent alt på nytt: den gamle versjonen hoppet over tabeller den ikke kjente.
      tx.objectStore('meta').put({ key: 'syncCursor', value: 0 });
    };

    req.onsuccess = () => {
      const db = req.result;
      // En nyere fane/versjon vil oppgradere: lukk så den ikke blokkeres.
      db.onversionchange = () => db.close();
      resolve(db);
    };
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(new Error('Databasen er låst av en annen fane.'));
  });
  return dbPromise;
}

let notifyChange = () => {};

/** fn kalles etter hver lokale endring. */
export function onLocalChange(fn) {
  notifyChange = fn;
}

const outboxRow = (store, id) => ({ key: `${store}/${id}`, store, id });

/** Lagrer en post og legger den i kø. Transaksjonen må omfatte «outbox». */
function write(tx, store, record) {
  tx.objectStore(store).put(record);
  tx.objectStore('outbox').put(outboxRow(store, record.id));
}

function promisify(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function done(tx) {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error('Transaksjonen ble avbrutt.'));
  });
}

/** Alle poster i en tabell, også myk-slettede. */
export async function getAll(store) {
  const db = await open();
  return promisify(db.transaction(store).objectStore(store).getAll());
}

export async function get(store, id) {
  const db = await open();
  return promisify(db.transaction(store).objectStore(store).get(id));
}

/** Lager en ny post med id og tidsstempler. Returnerer posten. */
export function build(fields) {
  return { ...baseRecord(new Date().toISOString()), ...fields };
}

/** Lagrer en ferdig bygget post (se build). */
export async function insert(store, record) {
  const db = await open();
  const tx = db.transaction([store, 'outbox'], 'readwrite');
  write(tx, store, record);
  await done(tx);
  notifyChange();
  return record;
}

/** Oppdaterer felter på en post og setter updatedAt. */
export async function update(store, id, patch) {
  const [next] = await updateMany(store, [{ id, patch }]);
  if (!next) throw new Error(`Fant ikke ${store}/${id}`);
  return next;
}

/** Myk sletting: posten blir liggende med deletedAt satt. */
export function softDelete(store, id) {
  return update(store, id, { deletedAt: new Date().toISOString() });
}

/** Angrer en myk sletting. */
export function restore(store, id) {
  return update(store, id, { deletedAt: null });
}

/**
 * Oppdaterer flere poster i én transaksjon (brukes også til sortering).
 * Lesing og skriving skjer i callbacks, ikke med await, fordi eldre Safari
 * lukker transaksjonen mellom await-steg.
 */
export async function updateMany(store, patches) {
  const db = await open();
  const tx = db.transaction([store, 'outbox'], 'readwrite');
  const os = tx.objectStore(store);
  const now = new Date().toISOString();
  const results = [];
  for (const { id, patch } of patches) {
    const req = os.get(id);
    req.onsuccess = () => {
      if (!req.result) return;
      const next = { ...req.result, ...patch, id, updatedAt: now };
      write(tx, store, next);
      results.push(next);
    };
  }
  await done(tx);
  notifyChange();
  return results;
}

/**
 * Lagrer hele poster i flere tabeller i én transaksjon, så enten alt eller ingenting lagres.
 * @param {Record<string, object[]>} changes  tabell → poster
 */
export async function saveAll(changes) {
  const stores = Object.keys(changes).filter(name => changes[name].length);
  if (!stores.length) return;
  const db = await open();
  const tx = db.transaction([...stores, 'outbox'], 'readwrite');
  for (const name of stores) {
    for (const record of changes[name]) {
      if (name === 'meta') tx.objectStore('meta').put(record); // gjelder bare denne enheten
      else write(tx, name, record);
    }
  }
  await done(tx);
  notifyChange();
}

export async function getMeta(key) {
  const db = await open();
  const row = await promisify(db.transaction('meta').objectStore('meta').get(key));
  return row ? row.value : undefined;
}

export async function setMeta(key, value) {
  const db = await open();
  const tx = db.transaction('meta', 'readwrite');
  tx.objectStore('meta').put({ key, value });
  await done(tx);
}

// Synkronisering

/**
 * Tar imot poster fra databasen. En post lagres bare når den er nyere enn den lokale.
 * Løpenummeret lagres i samme transaksjon, så ingenting hoppes over om appen lukkes.
 * @param {{ store: string, data: object }[]} rows
 * @returns {Promise<boolean>} om noe ble endret
 */
export async function applyRemote(rows, cursor) {
  const db = await open();
  const tx = db.transaction([...STORES, 'outbox', 'meta'], 'readwrite');
  let changed = false;
  for (const { store, data } of rows) {
    if (!STORES.includes(store)) continue; // fra en nyere versjon av appen
    const req = tx.objectStore(store).get(data.id);
    req.onsuccess = () => {
      const local = req.result;
      if (local && local.updatedAt > data.updatedAt) return; // den lokale sendes senere
      tx.objectStore('outbox').delete(outboxRow(store, data.id).key);
      if (local?.updatedAt === data.updatedAt) return;
      tx.objectStore(store).put(data);
      changed = true;
    };
  }
  tx.objectStore('meta').put({ key: 'syncCursor', value: cursor });
  await done(tx);
  return changed;
}

/** Inntil limit endringer som venter på å bli sendt. */
export async function waiting(limit) {
  const db = await open();
  const tx = db.transaction([...STORES, 'outbox']);
  const changes = [];
  tx.objectStore('outbox').getAll(null, limit).onsuccess = event => {
    for (const { store, id } of event.target.result) {
      tx.objectStore(store).get(id).onsuccess = e => changes.push({ store, record: e.target.result });
    }
  };
  await done(tx);
  return changes;
}

export async function countWaiting() {
  const db = await open();
  return promisify(db.transaction('outbox').objectStore('outbox').count());
}

/** Tar sendte endringer ut av køen, unntatt poster som er endret igjen i mellomtiden. */
export async function markSent(changes) {
  const db = await open();
  const tx = db.transaction([...STORES, 'outbox'], 'readwrite');
  for (const { store, record } of changes) {
    const req = tx.objectStore(store).get(record.id);
    req.onsuccess = () => {
      if (req.result.updatedAt === record.updatedAt) tx.objectStore('outbox').delete(outboxRow(store, record.id).key);
    };
  }
  await done(tx);
}

/**
 * Gjør klar for en ny innlogging: alt lokalt legges i kø, og alt i databasen hentes på nytt.
 * Var enheten koblet til en annen bruker, fjernes kopien av den profilen, så den ikke
 * havner hos denne. Profilen ligger fortsatt i databasen til den den hører til.
 */
export async function enqueueAll(userId) {
  const db = await open();
  const tx = db.transaction([...STORES, 'outbox', 'meta'], 'readwrite');
  tx.objectStore('meta').get('syncUser').onsuccess = event => {
    const owner = event.target.result?.value;
    if (owner && owner !== userId) tx.objectStore('profile').clear();
    for (const store of STORES) {
      tx.objectStore(store).getAllKeys().onsuccess = keys => {
        for (const id of keys.target.result) tx.objectStore('outbox').put(outboxRow(store, id));
      };
    }
    tx.objectStore('meta').put({ key: 'syncUser', value: userId });
  };
  for (const [key, value] of Object.entries({ syncCursor: 0, joining: true })) {
    tx.objectStore('meta').put({ key, value });
  }
  await done(tx);
}

/**
 * Fjerner eksempelvaner som ikke er brukt eller endret, når brukeren har egne vaner fra før.
 * Kalles etter første henting: det som da står i kø, fantes ikke i databasen.
 */
export async function dropUnusedSeeds() {
  const [habits, entries, merchants, queue] = await Promise.all(['habits', 'entries', 'merchants', 'outbox'].map(getAll));
  const local = new Set(queue.filter(row => row.store === 'habits').map(row => row.id));
  if (habits.every(h => local.has(h.id))) return false;

  const used = new Set([...entries, ...merchants].map(r => r.habitId));
  const isSeed = h => h.createdAt === h.updatedAt
    && SEED_HABITS.some(s => s.name === h.name && s.icon === h.icon && s.amount === h.amount);
  const unused = habits.filter(h => local.has(h.id) && isSeed(h) && !used.has(h.id));
  await updateMany('habits', unused.map(h => ({ id: h.id, patch: { deletedAt: new Date().toISOString() } })));
  return unused.length > 0;
}

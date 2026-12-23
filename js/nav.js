// Navigasjon frem og tilbake. Hver side i historikken husker hvor den var rullet, og kan
// huske små valg, så den ser lik ut når du kommer tilbake.

let current = null;          // { id, depth } for siden som vises
const scrolls = new Map();   // id → rulleposisjon

history.scrollRestoration = 'manual';

/** Siden er i ferd med å byttes. Må kalles før den nye tegnes. */
export function leave() {
  if (current) scrolls.set(current.id, window.scrollY);
}

/** Registrerer siden som skal vises. Returnerer hvor den skal være rullet. */
export function arrive() {
  const saved = history.state;
  if (!saved?.id) {
    const depth = saved?.depth ?? (current ? current.depth + 1 : 0);
    history.replaceState({ ...saved, id: `${Date.now()}-${Math.random()}`, depth }, '');
  }
  current = { id: history.state.id, depth: history.state.depth };
  return scrolls.get(current.id) ?? 0;
}

/** Tilbake dit du kom fra. Er dette den første siden, åpnes fallback i stedet. */
export function back(fallback) {
  if (current?.depth > 0) history.back();
  else replace(fallback);
}

/** Bytter side uten at den nåværende blir liggende i historikken. */
export function replace(hash) {
  history.replaceState({ depth: current?.depth ?? 0 }, '', hash);
  window.dispatchEvent(new HashChangeEvent('hashchange'));
}

/** Husker et valg på siden, til du kommer tilbake til den. */
export const remember = values => history.replaceState({ ...history.state, ...values }, '');
export const recall = key => history.state?.[key];

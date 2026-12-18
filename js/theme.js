// Tema: System (følger iPhone), Lys eller Mørk. Valget lagres i localStorage.
// Det første valget gjøres allerede i <head> i index.html, så det ikke blinker.

const KEY = 'fristet.theme';
const media = matchMedia('(prefers-color-scheme: dark)');

export function getMode() {
  try {
    const v = localStorage.getItem(KEY);
    return v === 'light' || v === 'dark' ? v : 'system';
  } catch {
    return 'system';
  }
}

export function setMode(mode) {
  try {
    if (mode === 'system') localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, mode);
  } catch { /* privat modus: temaet gjelder bare denne økten */ }
  apply();
}

function resolved() {
  const mode = getMode();
  if (mode === 'system') return media.matches ? 'dark' : 'light';
  return mode;
}

/** Setter data-theme og oppdaterer theme-color så statuslinjen matcher. */
export function apply() {
  const root = document.documentElement;
  root.dataset.theme = resolved();
  const bg = getComputedStyle(root).getPropertyValue('--bg').trim();
  document.querySelectorAll('meta[name="theme-color"]').forEach(meta => {
    meta.setAttribute('content', bg);
  });
}

export function init() {
  apply();
  media.addEventListener('change', () => {
    if (getMode() === 'system') apply();
  });
}

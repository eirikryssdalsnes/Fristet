// Egne linjeikoner, 24×24. Fargen arves fra currentColor.

const UI = {
  home: '<path d="M4 10.5 12 4l8 6.5V19a1.5 1.5 0 0 1-1.5 1.5H15v-6H9v6H5.5A1.5 1.5 0 0 1 4 19Z"/>',
  goal: '<path d="M6 21V4"/><path d="M6 4.5h11l-2.2 4 2.2 4H6"/>',
  settings: '<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  back: '<path d="M15 5l-7 7 7 7"/>',
  chevron: '<path d="M9 5l7 7-7 7"/>',
  up: '<path d="M6 14l6-6 6 6"/>',
  down: '<path d="M6 10l6 6 6-6"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  clock: '<path d="M4 12a8 8 0 1 0 2.4-5.7L4 8.5"/><path d="M4 4v4.5h4.5"/><path d="M12 8v4l3 2"/>',
  overview: '<path d="M12 4a8 8 0 1 0 8 8h-8Z"/><path d="M15 3.5A6.5 6.5 0 0 1 20.5 9H15Z"/>',
  ring: '<path d="M12 4a8 8 0 1 1-7.4 5"/>',
  bars: '<path d="M6 19v-6M12 19V6M18 19v-9"/>',
  more: '<circle cx="6" cy="12" r="1.4" fill="currentColor"/><circle cx="12" cy="12" r="1.4" fill="currentColor"/><circle cx="18" cy="12" r="1.4" fill="currentColor"/>',
  backspace: '<path d="M9 6h10a1.5 1.5 0 0 1 1.5 1.5v9A1.5 1.5 0 0 1 19 18H9l-5.5-6Z"/><path d="M11.5 9.5l5 5M16.5 9.5l-5 5"/>',
  copy: '<rect x="8.5" y="8.5" width="11" height="11" rx="2"/><path d="M15.5 8.5V6a1.5 1.5 0 0 0-1.5-1.5H6A1.5 1.5 0 0 0 4.5 6v8A1.5 1.5 0 0 0 6 15.5h2.5"/>'
};

// Ikoner som kan velges for en vane. Nøkkelen lagres på vanen.
export const HABIT_ICONS = {
  kaffe: {
    label: 'Kaffe',
    svg: '<path d="M6.5 7.5h11"/><path d="M8 4.5h8l1 3H7Z"/><path d="M7.5 7.5l1.1 12.2a1.5 1.5 0 0 0 1.5 1.3h3.8a1.5 1.5 0 0 0 1.5-1.3l1.1-12.2"/><path d="M8.2 12.5h7.6"/>'
  },
  sparkesykkel: {
    label: 'Sparkesykkel',
    svg: '<circle cx="5.5" cy="17.5" r="2.5"/><circle cx="18.5" cy="17.5" r="2.5"/><path d="M8 17.5h8"/><path d="M16 17.5 13 5"/><path d="M10.5 5h4.5"/>'
  },
  brus: {
    label: 'Brus',
    svg: '<path d="M8 6.5h8"/><path d="M9 3.5h6"/><path d="M7.5 6.5 9 3.5M16.5 6.5 15 3.5"/><rect x="7" y="6.5" width="10" height="14" rx="2"/><path d="M7 15h10"/>'
  },
  godteri: {
    label: 'Godteri',
    svg: '<circle cx="12" cy="12" r="3.75"/><path d="M8.6 10.4 4 7.5v9l4.6-2.9"/><path d="M15.4 10.4 20 7.5v9l-4.6-2.9"/>'
  },
  ol: {
    label: 'Øl',
    svg: '<path d="M6.5 6.5h9V19a1.5 1.5 0 0 1-1.5 1.5H8A1.5 1.5 0 0 1 6.5 19Z"/><path d="M15.5 9.5h1.75a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H15.5"/><path d="M6.5 6.5a2.5 2.5 0 0 1 4.5-2 2.5 2.5 0 0 1 4.5 2"/>'
  },
  mat: {
    label: 'Takeaway',
    svg: '<path d="M5 8.5h14l-1.2 11a1.5 1.5 0 0 1-1.5 1.5H7.7a1.5 1.5 0 0 1-1.5-1.5Z"/><path d="M9 8.5V7a3 3 0 0 1 6 0v1.5"/>'
  },
  bil: {
    label: 'Taxi',
    svg: '<path d="M4 16.5v-4.2l1.8-4.4A1.5 1.5 0 0 1 7.2 7h9.6a1.5 1.5 0 0 1 1.4.9l1.8 4.4v4.2Z"/><path d="M4 12.5h16"/><path d="M6 16.5v2M18 16.5v2"/><path d="M7.5 14.5h1M15.5 14.5h1"/>'
  },
  shopping: {
    label: 'Shopping',
    svg: '<path d="M4 12.5 11.5 5H19v7.5L11.5 20Z"/><circle cx="15.25" cy="8.75" r="1.25"/>'
  },
  strommetjeneste: {
    label: 'Strømming',
    svg: '<rect x="3.5" y="5" width="17" height="12" rx="2"/><path d="M10.5 8.75v4.5l3.9-2.25Z"/><path d="M8.5 20h7"/>'
  },
  mynt: {
    label: 'Annet',
    svg: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4.5"/>'
  }
};

function svg(paths, size, weight) {
  return `<svg class="icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${weight}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
}

export function icon(name, size = 24, weight = 2) {
  return svg(UI[name] || '', size, weight);
}

export function habitIcon(key, size = 26, weight = 1.9) {
  const def = HABIT_ICONS[key] || HABIT_ICONS.mynt;
  return svg(def.svg, size, weight);
}

/** Vanens ikon i en fylt sirkel med vanens farge (brukes i lister). */
export function habitDot(key, color, { small = false } = {}) {
  return `<span class="habit-dot${small ? ' habit-dot-sm' : ''}" style="background:${color}">${habitIcon(key, small ? 16 : 22, 2)}</span>`;
}

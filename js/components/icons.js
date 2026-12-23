// Egne linjeikoner, 24×24. Fargen arves fra currentColor.

const DOT = (x, y) => `<circle cx="${x}" cy="${y}" r="1.3" fill="currentColor" stroke="none"/>`;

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
  backspace: '<path d="M9 6h10a1.5 1.5 0 0 1 1.5 1.5v9A1.5 1.5 0 0 1 19 18H9l-5.5-6Z"/><path d="M11.5 9.5l5 5M16.5 9.5l-5 5"/>',
  repeat: '<path d="M4.5 11a7.5 7.5 0 0 1 13-4.5L20 9M20 4.5V9h-4.5"/><path d="M19.5 13a7.5 7.5 0 0 1-13 4.5L4 15M4 19.5V15h4.5"/>',
  import: '<path d="M12 4v11"/><path d="M7.5 10.5 12 15l4.5-4.5"/><path d="M5 19.5h14"/>',
  receipt: '<path d="M6 3.5h12V20l-2-1.5-2 1.5-2-1.5-2 1.5-2-1.5L6 20Z"/><path d="M9.5 8.5h5M9.5 12.5h5"/>',
  store: '<path d="M4 9.5 5.5 4h13L20 9.5a2.7 2.7 0 0 1-5.3 0 2.7 2.7 0 0 1-5.4 0 2.7 2.7 0 0 1-5.3 0Z"/><path d="M5.5 12.5V20h13v-7.5"/>',
  bell: '<path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 1.5h-15Z"/><path d="M10 20.5a2.2 2.2 0 0 0 4 0"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4 4"/>',
  copy: '<rect x="8.5" y="8.5" width="11" height="11" rx="2"/><path d="M15.5 8.5V6a1.5 1.5 0 0 0-1.5-1.5H6A1.5 1.5 0 0 0 4.5 6v8A1.5 1.5 0 0 0 6 15.5h2.5"/>'
};

// Bibliotek med motiver. Vaner og mål velger hver sin delmengde (se nøklene under).
// Nøkkelen lagres på vanen eller målet, så eksisterende nøkler må aldri endres.
const SHAPES = {
  // Mat og drikke
  kaffe: { label: 'Kaffe', svg: '<path d="M6.5 7.5h11"/><path d="M8 4.5h8l1 3H7Z"/><path d="M7.5 7.5l1.1 12.2a1.5 1.5 0 0 0 1.5 1.3h3.8a1.5 1.5 0 0 0 1.5-1.3l1.1-12.2"/><path d="M8.2 12.5h7.6"/>' },
  smoothie: { label: 'Smoothie', svg: '<path d="M6 8h12l-1.5 12a1.5 1.5 0 0 1-1.5 1.3H9a1.5 1.5 0 0 1-1.5-1.3Z"/><path d="M5 8h14"/><path d="M13 8l2-5h3"/>' },
  brus: { label: 'Brus', svg: '<path d="M8 6.5h8"/><path d="M9 3.5h6"/><path d="M7.5 6.5 9 3.5M16.5 6.5 15 3.5"/><rect x="7" y="6.5" width="10" height="14" rx="2"/><path d="M7 15h10"/>' },
  energi: { label: 'Energidrikk', svg: '<rect x="7" y="4.5" width="10" height="16.5" rx="2"/><path d="M9 4.5V3h6v1.5"/><path d="M12.8 8.5 10 13h4l-2.8 4.5"/>' },
  ol: { label: 'Øl', svg: '<path d="M6.5 6.5h9V19a1.5 1.5 0 0 1-1.5 1.5H8A1.5 1.5 0 0 1 6.5 19Z"/><path d="M15.5 9.5h1.75a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H15.5"/><path d="M6.5 6.5a2.5 2.5 0 0 1 4.5-2 2.5 2.5 0 0 1 4.5 2"/>' },
  vin: { label: 'Vin', svg: '<path d="M8 3h8l-.4 5.2a3.6 3.6 0 0 1-7.2 0Z"/><path d="M12 11.8V20"/><path d="M8.5 20.5h7"/>' },
  cocktail: { label: 'Drink', svg: '<path d="M4.5 4h15L12 12.5Z"/><path d="M12 12.5V20"/><path d="M8 20.5h8"/><path d="M15 4l2.5-2"/>' },
  mat: { label: 'Takeaway', svg: '<path d="M5 8.5h14l-1.2 11a1.5 1.5 0 0 1-1.5 1.5H7.7a1.5 1.5 0 0 1-1.5-1.5Z"/><path d="M9 8.5V7a3 3 0 0 1 6 0v1.5"/>' },
  lunsj: { label: 'Lunsj', svg: '<path d="M3 11.5h18a9 9 0 0 1-18 0Z"/><path d="M9 8.5c0-1.2 1.2-1.6 1.2-3M13.5 8.5c0-1.2 1.2-1.6 1.2-3"/>' },
  pizza: { label: 'Pizza', svg: '<path d="M5 8.5 12 21l7-12.5"/><path d="M4 7a13 13 0 0 1 16 0l-1 1.5a11 11 0 0 0-14 0Z"/>' + '__D(10.5,12)__D(13.5,15.5)' },
  burger: { label: 'Burger', svg: '<path d="M4 10.5a8 5.5 0 0 1 16 0Z"/><path d="M3.5 14h17"/><path d="M5 17.5h14v.5a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2Z"/>' },
  bakst: { label: 'Bakst', svg: '<path d="M6.5 12.5h11L16 20H8Z"/><path d="M5.5 12.5a3 3 0 0 1 2-5.2 4 4 0 0 1 4.5-2.3 4 4 0 0 1 4.5 2.3 3 3 0 0 1 2 5.2Z"/>' },
  iskrem: { label: 'Is', svg: '<path d="M8 10.5l4 10.5 4-10.5"/><path d="M7.5 10.5a4.5 4.5 0 1 1 9 0Z"/>' },
  sjokolade: { label: 'Sjokolade', svg: '<rect x="6" y="3" width="12" height="18" rx="1.5"/><path d="M6 9h12M6 15h12M12 3v18"/>' },
  godteri: { label: 'Godteri', svg: '<circle cx="12" cy="12" r="3.75"/><path d="M8.6 10.4 4 7.5v9l4.6-2.9"/><path d="M15.4 10.4 20 7.5v9l-4.6-2.9"/>' },
  snacks: { label: 'Snacks', svg: '<path d="M6 3h12l-1.5 3L18 9v6l-1.5 3L18 21H6l1.5-3L6 15V9l1.5-3Z"/><path d="M9.5 11l5 1.5"/>' },
  // Transport
  sparkesykkel: { label: 'Sparkesykkel', svg: '<circle cx="5.5" cy="17.5" r="2.5"/><circle cx="18.5" cy="17.5" r="2.5"/><path d="M8 17.5h8"/><path d="M16 17.5 13 5"/><path d="M10.5 5h4.5"/>' },
  bil: { label: 'Bil', svg: '<path d="M4 16.5v-4.2l1.8-4.4A1.5 1.5 0 0 1 7.2 7h9.6a1.5 1.5 0 0 1 1.4.9l1.8 4.4v4.2Z"/><path d="M4 12.5h16"/><path d="M6 16.5v2M18 16.5v2"/><path d="M7.5 14.5h1M15.5 14.5h1"/>' },
  buss: { label: 'Buss', svg: '<rect x="5" y="3" width="14" height="15" rx="3"/><path d="M5 11h14"/><path d="M8 18v2.5M16 18v2.5"/>' + '__D(8.5,14.5)__D(15.5,14.5)' },
  bensin: { label: 'Bensin', svg: '<path d="M4.5 21V5a2 2 0 0 1 2-2h5a2 2 0 0 1 2 2v16"/><path d="M3 21h12"/><path d="M4.5 10h9"/><path d="M13.5 8h2a2 2 0 0 1 2 2v6a1.5 1.5 0 0 0 3 0V8l-3-3"/>' },
  parkering: { label: 'Parkering', svg: '<rect x="3.5" y="3.5" width="17" height="17" rx="4"/><path d="M10 17V7h3a3 3 0 0 1 0 6h-3"/>' },
  fly: { label: 'Reise', svg: '<path d="M12 3c1 0 1.5 1 1.5 2.5V9l7 4v2l-7-2v4l2 1.5V20L12 19l-3.5 1v-1.5l2-1.5v-4l-7 2v-2l7-4V5.5C10.5 4 11 3 12 3Z"/>' },
  sykkel: { label: 'Sykkel', svg: '<circle cx="5.5" cy="16" r="3.5"/><circle cx="18.5" cy="16" r="3.5"/><path d="M5.5 16 9 9h6l3.5 7"/><path d="M9 9l3 7h-6.5"/><path d="M15 9l-1.5-3H11"/>' },
  bat: { label: 'Båt', svg: '<path d="M3 16h18l-2.5 4.5h-13Z"/><path d="M12 3v13"/><path d="M12 4.5l6 9h-6"/>' },
  // Shopping og fritid
  vogn: { label: 'Dagligvarer', svg: '<path d="M3 4h2.2l2.3 11h10l2-8H5.9"/><path d="M9 19.5h.01M16.5 19.5h.01"/>' },
  apotek: { label: 'Apotek', svg: '<path d="M9.5 4h5v5.5H20v5h-5.5V20h-5v-5.5H4v-5h5.5Z"/>' },
  shopping: { label: 'Shopping', svg: '<path d="M4 12.5 11.5 5H19v7.5L11.5 20Z"/><circle cx="15.25" cy="8.75" r="1.25"/>' },
  pakke: { label: 'Netthandel', svg: '<path d="M3 7.5 12 3l9 4.5v9L12 21l-9-4.5Z"/><path d="M3 7.5l9 4.5 9-4.5M12 12v9"/>' },
  klaer: { label: 'Klær', svg: '<path d="M9 3 4 5.5 2.5 10l3 1.5V21h13v-9.5l3-1.5L20 5.5 15 3a3 3 0 0 1-6 0Z"/>' },
  sko: { label: 'Sko', svg: '<path d="M3 17v-6.5l4 1 3-4 3 3c2 1 5 1.5 7 3.5V17Z"/><path d="M3 17h18v2.5H3Z"/>' },
  strommetjeneste: { label: 'Strømming', svg: '<rect x="3.5" y="5" width="17" height="12" rx="2"/><path d="M10.5 8.75v4.5l3.9-2.25Z"/><path d="M8.5 20h7"/>' },
  apper: { label: 'Apper', svg: '<rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="2"/><rect x="4" y="13" width="7" height="7" rx="2"/><path d="M16.5 13.5v6M13.5 16.5h6"/>' },
  spill: { label: 'Gaming', svg: '<path d="M7 8h10a4 4 0 0 1 4 4l.5 4a2.5 2.5 0 0 1-4.5 1.5L15.5 16h-7L7 17.5A2.5 2.5 0 0 1 2.5 16L3 12a4 4 0 0 1 4-4Z"/><path d="M7.5 11v3M6 12.5h3"/>' + '__D(16,11.5)__D(17.5,13.5)' },
  billett: { label: 'Kino', svg: '<path d="M3 6h18v4a2 2 0 0 0 0 4v4H3v-4a2 2 0 0 0 0-4Z"/><path d="M14 6v2M14 11v2M14 16v2"/>' },
  musikk: { label: 'Konsert', svg: '<path d="M9 18V5l11-2v13"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>' },
  bok: { label: 'Bok', svg: '<path d="M4 5a2 2 0 0 1 2-2h13v14H6a2 2 0 0 0-2 2Z"/><path d="M4 19a2 2 0 0 1 2-2h13v4H6a2 2 0 0 1-2-2Z"/>' },
  terning: { label: 'Spill og lotto', svg: '<rect x="4" y="4" width="16" height="16" rx="3"/>' + '__D(8.5,8.5)__D(15.5,8.5)__D(12,12)__D(8.5,15.5)__D(15.5,15.5)' },
  trening: { label: 'Trening', svg: '<path d="M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11"/>' },
  frisor: { label: 'Frisør', svg: '<circle cx="6" cy="18" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="M7.8 16.2 18 4M16.2 16.2 6 4"/>' },
  sigarett: { label: 'Røyk', svg: '<rect x="2.5" y="13" width="19" height="4" rx="1"/><path d="M17 13v4"/><path d="M18.5 9.5c0-2 2-2 2-4.5M15.5 9.5c0-2 2-2 2-4.5"/>' },
  snus: { label: 'Snus', svg: '<ellipse cx="12" cy="9" rx="8" ry="3"/><path d="M4 9v5c0 1.7 3.6 3 8 3s8-1.3 8-3V9"/>' },
  mynt: { label: 'Annet', svg: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4.5"/>' },
  // Abonnement
  lyn: { label: 'Strøm', svg: '<path d="M13 3 5.5 13.5H11L10 21l8-11h-5.5Z"/>' },
  wifi: { label: 'Internett', svg: '<path d="M3.5 9.5a12.5 12.5 0 0 1 17 0M6.5 13a8 8 0 0 1 11 0M9.5 16.3a3.8 3.8 0 0 1 5 0M12 19.5h.01"/>' },
  sky: { label: 'Skylagring', svg: '<path d="M7 18.5a4 4 0 0 1-.5-7.97A6 6 0 0 1 18 9.6a4.5 4.5 0 0 1-.5 8.9Z"/>' },
  avis: { label: 'Avis', svg: '<path d="M4 5h13v14H6a2 2 0 0 1-2-2Z"/><path d="M17 9h3v8a2 2 0 0 1-2 2h-1M7.5 9h6M7.5 12.5h6M7.5 16h3.5"/>' },
  // Mål
  flagg: { label: 'Mål', svg: '<path d="M6 21V4"/><path d="M6 4.5h11l-2.2 4 2.2 4H6"/>' },
  koffert: { label: 'Koffert', svg: '<rect x="3.5" y="7" width="17" height="13" rx="2"/><path d="M9 7V5a1.5 1.5 0 0 1 1.5-1.5h3A1.5 1.5 0 0 1 15 5v2"/><path d="M3.5 12.5h17"/>' },
  ferie: { label: 'Ferie', svg: '<path d="M4 11a8 8 0 0 1 16 0Z"/><path d="M12 11v9"/><path d="M8 20h8"/>' },
  fjell: { label: 'Tur', svg: '<path d="M3 20 9.5 8l4 7 2-3.5L21 20Z"/>' },
  telt: { label: 'Camping', svg: '<path d="M3 20 12 5l9 15Z"/><path d="M9 20l3-5.5 3 5.5"/>' },
  sno: { label: 'Vintertur', svg: '<path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9"/><path d="M9.5 4.5 12 7l2.5-2.5M9.5 19.5 12 17l2.5 2.5"/>' },
  ball: { label: 'Fotball', svg: '<circle cx="12" cy="12" r="8.5"/><path d="M12 8.5l3 2.2-1.1 3.6h-3.8L9 10.7Z"/><path d="M12 3.5v5M15 10.7l4.8-1.5M13.9 14.3l2.9 4M10.1 14.3l-2.9 4M9 10.7 4.2 9.2"/>' },
  hus: { label: 'Bolig', svg: '<path d="M4 11 12 4l8 7"/><path d="M6 9.5V20h12V9.5"/><path d="M10 20v-5h4v5"/>' },
  sofa: { label: 'Møbler', svg: '<path d="M5 11V8a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v3"/><path d="M3 12a2 2 0 0 1 4 0v2h10v-2a2 2 0 0 1 4 0v5H3Z"/><path d="M5 17v2M19 17v2"/>' },
  hodetelefoner: { label: 'Hodetelefoner', svg: '<path d="M4 15v-3a8 8 0 0 1 16 0v3"/><rect x="3" y="14" width="4" height="6" rx="1.5"/><rect x="17" y="14" width="4" height="6" rx="1.5"/>' },
  mobil: { label: 'Mobil', svg: '<rect x="7" y="3" width="10" height="18" rx="2"/><path d="M11 18h2"/>' },
  laptop: { label: 'PC', svg: '<rect x="4" y="5" width="16" height="11" rx="1.5"/><path d="M2 19.5h20"/>' },
  kamera: { label: 'Kamera', svg: '<path d="M4 8h3l1.5-2h7L17 8h3v11H4Z"/><circle cx="12" cy="13" r="3.5"/>' },
  klokke: { label: 'Klokke', svg: '<rect x="6.5" y="6.5" width="11" height="11" rx="3"/><path d="M9 6.5 9.5 3h5l.5 3.5M9 17.5l.5 3.5h5l.5-3.5"/><path d="M12 10v2.5l1.5 1"/>' },
  gitar: { label: 'Gitar', svg: '<path d="M14.5 9.5 20 4M18 2.5l3.5 3.5"/><path d="M11.5 7.5a3.5 3.5 0 0 0-3.4 2.6A4 4 0 0 0 4.5 14c0 3.3 2.2 5.5 5.5 5.5a4 4 0 0 0 3.9-3.6 3.5 3.5 0 0 0 2.6-3.4Z"/><circle cx="10.5" cy="13.5" r="1.5"/>' },
  diamant: { label: 'Smykke', svg: '<path d="M7 4h10l4 5-9 11L3 9Z"/><path d="M3 9h18M9.5 4 8 9l4 11 4-11-1.5-5"/>' },
  gave: { label: 'Gave', svg: '<rect x="4" y="9" width="16" height="11" rx="1.5"/><path d="M3 9h18M12 9v11"/><path d="M12 9c-1.5-3.5-5-4-5-2s3 2 5 2c2 0 5 0 5-2s-3.5-1.5-5 2"/>' },
  hjerte: { label: 'Hjerte', svg: '<path d="M12 20s-7.5-4.5-7.5-10A4 4 0 0 1 12 7.5 4 4 0 0 1 19.5 10C19.5 15.5 12 20 12 20Z"/>' },
  pote: { label: 'Kjæledyr', svg: '<path d="M8 16.5c0-2.5 2-4.5 4-4.5s4 2 4 4.5a2.5 2.5 0 0 1-4 2 2.5 2.5 0 0 1-4-2Z"/><circle cx="7.5" cy="9.5" r="1.7"/><circle cx="11" cy="6.5" r="1.7"/><circle cx="15" cy="6.8" r="1.7"/><circle cx="17.5" cy="10.2" r="1.7"/>' },
  skole: { label: 'Utdanning', svg: '<path d="M2.5 9 12 4.5 21.5 9 12 13.5Z"/><path d="M6.5 11v4.5c2.5 2 8.5 2 11 0V11"/><path d="M21.5 9v5"/>' },
  skjold: { label: 'Buffer', svg: '<path d="M12 3 5 6v5c0 4.5 3 8 7 10 4-2 7-5.5 7-10V6Z"/><path d="M9 12l2 2 4-4"/>' },
  vekst: { label: 'Investering', svg: '<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>' }
};

// Små fylte prikker (terningøyne, knapper) skrives som __D(x,y) over for å holde lista lesbar.
for (const shape of Object.values(SHAPES)) {
  shape.svg = shape.svg.replace(/__D\(([\d.]+),([\d.]+)\)/g, (_, x, y) => DOT(x, y));
}

function pick(keys) {
  return Object.fromEntries(keys.map(k => [k, SHAPES[k]]));
}

// Ikoner som kan velges for en vane.
export const HABIT_ICONS = pick([
  'kaffe', 'smoothie', 'brus', 'energi', 'ol', 'vin', 'cocktail', 'mat', 'lunsj', 'pizza', 'burger', 'bakst',
  'iskrem', 'sjokolade', 'godteri', 'snacks', 'sparkesykkel', 'bil', 'buss', 'bensin', 'parkering', 'vogn', 'apotek', 'shopping',
  'pakke', 'klaer', 'sko', 'strommetjeneste', 'apper', 'spill', 'billett', 'musikk', 'bok', 'terning', 'trening',
  'frisor', 'sigarett', 'snus', 'mynt'
]);

// Ikoner som kan velges for et sparemål.
export const GOAL_ICONS = pick([
  'flagg', 'fly', 'koffert', 'ferie', 'fjell', 'telt', 'sno', 'ball', 'billett', 'musikk', 'hus', 'sofa',
  'bil', 'sykkel', 'bat', 'hodetelefoner', 'mobil', 'laptop', 'kamera', 'spill', 'klokke', 'gitar', 'diamant',
  'klaer', 'gave', 'hjerte', 'pote', 'skole', 'skjold', 'vekst'
]);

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

export function goalIcon(key, size = 22, weight = 2) {
  const def = GOAL_ICONS[key] || GOAL_ICONS.flagg;
  return svg(def.svg, size, weight);
}

/** Målets ikon i en grønn sirkel. */
export function goalDot(key) {
  return `<span class="goal-dot">${goalIcon(key, 22, 2)}</span>`;
}

/** Vanens ikon i en fylt sirkel med vanens farge (brukes i lister). */
export function habitDot(key, color, { small = false } = {}) {
  return `<span class="habit-dot${small ? ' habit-dot-sm' : ''}" style="background:${color}">${habitIcon(key, small ? 16 : 22, 2)}</span>`;
}

/** Ikonet til et abonnement i en fylt sirkel. Nøklene velges i js/subscriptions.js. */
export function subscriptionDot(key, color) {
  return `<span class="habit-dot" style="background:${color}">${svg((SHAPES[key] || SHAPES.mynt).svg, 22, 2)}</span>`;
}

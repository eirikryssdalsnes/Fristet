// Linjegraf under totalsummen: hvordan totalen har vokst over tid.
//
// x-aksen er de siste 30 dagene, eller kortere når appen er ny. Totalen leses av noen få
// ganger med lik avstand, og punktene bindes sammen med en myk kurve. Én stigning per
// registrering ville blitt en hakkete trapp når det er mange. Er historikken kortere enn
// tre dager, fordeles registreringene jevnt i stedet for etter klokkeslett.

const WIDTH = 390;
const END_X = 374;  // punktet til slutt står på linje med kanten av kortene
const HEIGHT = 96;
const PAD_Y = 10;
const DAY = 86400000;
const MAX_SPAN = 30 * DAY;
const TIME_AXIS_FROM = 3 * DAY;
const SEGMENTS = 10;

/** Punktene i grafen som [x, total i øre]. Første punkt er totalen da perioden startet. */
export function linePoints(entries, now = new Date()) {
  const sorted = [...entries].sort((a, b) => a.at.localeCompare(b.at));
  if (!sorted.length) return [[0, 0], [END_X, 0]];
  const totals = [0];
  for (const e of sorted) totals.push(totals[totals.length - 1] + e.amount);

  const age = now - new Date(sorted[0].at);
  const byTime = age >= TIME_AXIS_FROM;
  const span = Math.min(MAX_SPAN, age);
  const segments = Math.min(SEGMENTS, byTime ? Math.floor(age / DAY) : sorted.length);
  // Hvor mange registreringer som er gjort når andelen f av perioden har gått.
  const countAt = f => {
    if (f === 1) return sorted.length; // bankkjøp ligger kl. 12, som kan være litt frem i tid
    if (!byTime) return Math.round(f * sorted.length);
    const until = now - span + f * span;
    return sorted.filter(e => new Date(e.at) < until).length;
  };
  return Array.from({ length: segments + 1 }, (_, i) => [(i / segments) * END_X, totals[countAt(i / segments)]]);
}

/** Siste øyeblikk av dagen, som starten på dagen etter. */
const endOfDay = date => new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1);

/**
 * Dagene man kan peke på i grafen: [{ x, sum, date }], der sum er totalen da dagen var over.
 * x følger samme akse som linePoints.
 */
export function dayStops(entries, now = new Date()) {
  const sorted = [...entries].sort((a, b) => a.at.localeCompare(b.at));
  if (!sorted.length) return [];
  const age = now - new Date(sorted[0].at);
  const span = Math.min(MAX_SPAN, age);
  const stops = [];
  let [sum, count] = [0, 0];
  const addUntil = end => {
    while (count < sorted.length && new Date(sorted[count].at) < end) { sum += sorted[count].amount; count += 1; }
  };

  if (age < TIME_AXIS_FROM) {
    // Aksen er antall registreringer, så bare dager med registreringer har en plass.
    while (count < sorted.length) {
      const date = new Date(sorted[count].at);
      addUntil(endOfDay(date));
      stops.push({ x: (count / sorted.length) * END_X, sum, date });
    }
    return stops;
  }
  const start = new Date(now - span);
  for (let date = start; endOfDay(date) <= now; date = endOfDay(date)) {
    addUntil(endOfDay(date));
    stops.push({ x: ((endOfDay(date) - start) / span) * END_X, sum, date });
  }
  return [...stops, { x: END_X, sum: sorted.reduce((s, e) => s + e.amount, 0), date: now }];
}

/** Stigningen i hvert punkt (monoton kubisk interpolasjon). */
function tangentsOf(points) {
  const slopes = points.slice(1).map(([x, y], i) => (y - points[i][1]) / (x - points[i][0]));
  return points.map((_, i) => {
    const [before, after] = [slopes[i - 1], slopes[i]];
    if (before === undefined) return after;
    if (after === undefined) return before;
    return before * after <= 0 ? 0 : (2 * before * after) / (before + after);
  });
}

/**
 * Myk kurve gjennom punktene. Kurven går aldri over eller under punktene den går mellom,
 * så totalen ser aldri ut til å synke.
 */
export function smoothPath(points) {
  const tangents = tangentsOf(points);
  const n = v => v.toFixed(1);
  return points.map(([x, y], i) => {
    if (!i) return `M${n(x)} ${n(y)}`;
    const [px, py] = points[i - 1];
    const third = (x - px) / 3;
    return `C${n(px + third)} ${n(py + tangents[i - 1] * third)} ${n(x - third)} ${n(y - tangents[i] * third)} ${n(x)} ${n(y)}`;
  }).join('');
}

/** Høyden på kurven fra smoothPath i x. */
export function curveY(points, x) {
  const i = Math.max(1, points.findIndex(([px]) => px >= x));
  const [[x0, y0], [x1, y1]] = [points[i - 1], points[i]];
  const tangents = tangentsOf(points);
  const third = (x1 - x0) / 3;
  const [t, u] = [(x - x0) / (x1 - x0), (x1 - x) / (x1 - x0)];
  return u ** 3 * y0 + 3 * u * u * t * (y0 + tangents[i - 1] * third) + 3 * u * t * t * (y1 - tangents[i] * third) + t ** 3 * y1;
}

/** Punktene i grafens koordinater. Uten økning i perioden ligger linjen flatt nederst. */
function drawnPoints(entries, now) {
  const values = linePoints(entries, now);
  const base = values[0][1];
  const rise = values[values.length - 1][1] - base;
  return values.map(([x, v]) => [x, HEIGHT - PAD_Y - (rise ? (v - base) / rise : 0) * (HEIGHT - 2 * PAD_Y)]);
}

const dotStyle = (x, y) => `left: calc(${(x / WIDTH * 100).toFixed(2)}% - 5px); top: ${(y - 5).toFixed(1)}px`;

/** @param {boolean} pulse  gi siste punkt en kort markering (etter ny logging) */
export function sparkline(entries, { pulse = false } = {}) {
  const points = drawnPoints(entries, new Date());
  const [lx, ly] = points[points.length - 1];
  const empty = !entries.length;
  // Punktet er HTML, så det forblir rundt selv om grafen strekkes i bredden.
  return `
    <div class="sparkline-wrap">
      <svg class="sparkline" viewBox="0 0 ${WIDTH} ${HEIGHT}" preserveAspectRatio="none" fill="none" aria-hidden="true">
        <path class="${empty ? 'is-empty' : ''}" d="${smoothPath(points)}${empty ? `H${WIDTH}` : ''}" stroke-width="2.25" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/>
      </svg>
      ${empty ? '' : `<span class="sparkline-dot ${pulse ? 'is-new' : ''}" style="${dotStyle(lx, ly)}" aria-hidden="true"></span>`}
    </div>`;
}

const HOLD_MS = 120;  // så grafen ikke reagerer når man bare ruller forbi
const MOVE_PX = 6;

/**
 * Lar fingeren gli langs kurven. onDay får dagen under fingeren, og null når den slippes.
 * @param {(stop: { sum: number, date: Date } | null) => void} onDay
 */
export function bindSparkline(root, entries, onDay) {
  const wrap = root.querySelector('.sparkline-wrap');
  const now = new Date();
  const stops = dayStops(entries, now);
  if (stops.length < 2) return;
  const points = drawnPoints(entries, now);
  const dot = wrap.querySelector('.sparkline-dot');
  const rest = dot.getAttribute('style');
  let from = null;
  let active = false;
  let shown = null;
  let timer = 0;

  const show = clientX => {
    const box = wrap.getBoundingClientRect();
    const x = ((clientX - box.left) / box.width) * WIDTH;
    const stop = stops.reduce((best, s) => (Math.abs(s.x - x) < Math.abs(best.x - x) ? s : best));
    if (stop === shown) return;
    shown = stop;
    dot.setAttribute('style', dotStyle(stop.x, curveY(points, stop.x)));
    wrap.style.setProperty('--at', `${(stop.x / WIDTH * 100).toFixed(2)}%`);
    onDay(stop);
  };
  const begin = () => {
    active = true;
    dot.classList.remove('is-new');
    wrap.classList.add('is-active');
    show(from.x);
  };
  const end = () => {
    clearTimeout(timer);
    from = null;
    if (!active) return;
    active = false;
    shown = null;
    wrap.classList.remove('is-active');
    dot.setAttribute('style', rest);
    onDay(null);
  };

  wrap.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button !== 0) return;
    from = { x: e.clientX, y: e.clientY };
    wrap.setPointerCapture(e.pointerId);
    timer = setTimeout(begin, HOLD_MS);
  });
  wrap.addEventListener('pointermove', e => {
    if (!from) return;
    const [dx, dy] = [Math.abs(e.clientX - from.x), Math.abs(e.clientY - from.y)];
    if (active) show(e.clientX);
    else if (dy > MOVE_PX && dy > dx) end(); // siden rulles
    else if (dx > MOVE_PX) { clearTimeout(timer); from.x = e.clientX; begin(); }
  });
  wrap.addEventListener('pointerup', end);
  wrap.addEventListener('pointercancel', end);
  // Når fingeren først følger kurven, skal ikke siden rulle.
  wrap.addEventListener('touchmove', e => { if (active && e.cancelable) e.preventDefault(); }, { passive: false });
  wrap.addEventListener('contextmenu', e => e.preventDefault());
}

// Linjegraf under totalsummen: hvordan totalen har vokst over tid.
//
// x-aksen er de siste 30 dagene, eller kortere når appen er ny. Totalen leses av noen få
// ganger med lik avstand, og punktene bindes sammen med en myk kurve. Én stigning per
// registrering ville blitt en hakkete trapp når det er mange. Er historikken kortere enn
// tre dager, fordeles registreringene jevnt i stedet for etter klokkeslett.

const WIDTH = 390;
const END_X = 374;  // punktet til slutt står på linje med kanten av kortene
const HEIGHT = 76;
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

/**
 * Myk kurve gjennom punktene (monoton kubisk interpolasjon). Kurven går aldri over eller
 * under punktene den går mellom, så totalen ser aldri ut til å synke.
 */
export function smoothPath(points) {
  const slopes = points.slice(1).map(([x, y], i) => (y - points[i][1]) / (x - points[i][0]));
  const tangents = points.map((_, i) => {
    const [before, after] = [slopes[i - 1], slopes[i]];
    if (before === undefined) return after;
    if (after === undefined) return before;
    return before * after <= 0 ? 0 : (2 * before * after) / (before + after);
  });
  const n = v => v.toFixed(1);
  return points.map(([x, y], i) => {
    if (!i) return `M${n(x)} ${n(y)}`;
    const [px, py] = points[i - 1];
    const third = (x - px) / 3;
    return `C${n(px + third)} ${n(py + tangents[i - 1] * third)} ${n(x - third)} ${n(y - tangents[i] * third)} ${n(x)} ${n(y)}`;
  }).join('');
}

/** @param {boolean} pulse  gi siste punkt en kort markering (etter ny logging) */
export function sparkline(entries, { pulse = false } = {}) {
  const values = linePoints(entries);
  const base = values[0][1];
  const rise = values[values.length - 1][1] - base;
  // Uten økning i perioden ligger linjen flatt nederst.
  const points = values.map(([x, v]) => [x, HEIGHT - PAD_Y - (rise ? (v - base) / rise : 0) * (HEIGHT - 2 * PAD_Y)]);
  const [lx, ly] = points[points.length - 1];
  const empty = !entries.length;
  // Punktet er HTML, så det forblir rundt selv om grafen strekkes i bredden.
  return `
    <div class="sparkline-wrap">
      <svg class="sparkline" viewBox="0 0 ${WIDTH} ${HEIGHT}" preserveAspectRatio="none" fill="none" aria-hidden="true">
        <path class="${empty ? 'is-empty' : ''}" d="${smoothPath(points)}${empty ? `H${WIDTH}` : ''}" stroke-width="2.25" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/>
      </svg>
      ${empty ? '' : `<span class="sparkline-dot ${pulse ? 'is-new' : ''}" style="left: calc(${(lx / WIDTH * 100).toFixed(2)}% - 5px); top: ${(ly - 5).toFixed(1)}px" aria-hidden="true"></span>`}
    </div>`;
}

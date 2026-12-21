// Linjegraf under totalsummen: hvordan totalen har vokst over tid.
//
// x-aksen er tid (siste 30 dager, eller kortere når appen er ny). Er historikken
// kortere enn tre dager, fordeles trinnene jevnt i stedet, så linjen ikke blir
// ett stup helt til høyre. Hver registrering er en kort stigning. y-aksen går til et «pent» tall over totalen
// (100, 200, 500, 1 000 …), så hvert trykk synlig løfter linjen.

const WIDTH = 390;
const HEIGHT = 76;
const PAD_Y = 10;
const DAY = 86400000;
const MAX_SPAN = 30 * DAY;
const TIME_AXIS_FROM = 3 * DAY;
const TIME_RAMP = 8; // bredden på en stigning i tidsvisningen, av 390

/** Minste tall på formen 1, 2 eller 5 · 10^n som er minst like stort som v. */
export function niceCeil(v) {
  if (v <= 0) return 1;
  const exp = Math.pow(10, Math.floor(Math.log10(v)));
  for (const m of [1, 2, 5, 10]) {
    if (m * exp >= v) return m * exp;
  }
  return 10 * exp;
}

/** Punktene i grafen som [x, verdi i øre], med trinn ved hver registrering. */
export function stepPoints(entries, now = new Date()) {
  const sorted = [...entries].sort((a, b) => a.at.localeCompare(b.at));
  const first = sorted.length ? new Date(sorted[0].at).getTime() : now.getTime();
  if (now - first < TIME_AXIS_FROM) return evenSteps(sorted);
  const span = Math.min(MAX_SPAN, now - first);
  const start = now - span;

  let value = 0;
  for (const e of sorted) {
    if (new Date(e.at).getTime() < start) value += e.amount;
  }
  const base = value;
  // Bankkjøp ligger kl. 12, som kan være litt frem i tid samme dag.
  const x = t => Math.min(WIDTH, ((t - start) / span) * WIDTH);
  const points = [[0, value]];
  for (const e of sorted) {
    const t = new Date(e.at).getTime();
    if (t < start) continue;
    // Kort skrå stigning i stedet for et loddrett trinn. Ligger to registreringer tett,
    // starter den der forrige sluttet, så linjen aldri går bakover.
    const previousX = points[points.length - 1][0];
    points.push([Math.max(previousX, x(t) - TIME_RAMP), value]);
    value += e.amount;
    points.push([x(t), value]);
  }
  points.push([WIDTH, value]);
  return { points, base, top: base + niceCeil(value - base) };
}

/** Jevnt fordelte trinn, ett per registrering (brukes når appen er ny). */
function evenSteps(sorted) {
  const gap = WIDTH / (sorted.length + 1);
  let value = 0;
  const points = [[0, 0]];
  sorted.forEach((e, i) => {
    const x = gap * (i + 1);
    points.push([x - gap * 0.45, value]);
    value += e.amount;
    points.push([x, value]);
  });
  points.push([WIDTH, value]);
  return { points, base: 0, top: niceCeil(value) };
}

/** @param {boolean} pulse  gi siste punkt en kort markering (etter ny logging) */
export function sparkline(entries, { pulse = false } = {}) {
  const { points, base, top } = stepPoints(entries);
  const y = v => HEIGHT - PAD_Y - ((v - base) / (top - base)) * (HEIGHT - 2 * PAD_Y);
  const d = points.map(([px, v], i) => `${i ? 'L' : 'M'}${px.toFixed(1)} ${y(v).toFixed(1)}`).join(' ');
  const empty = !entries.length;
  const [lx, lv] = points[points.length - 1];
  // Punktet er HTML, så det forblir rundt selv om grafen strekkes i bredden.
  return `
    <div class="sparkline-wrap">
      <svg class="sparkline" viewBox="0 0 ${WIDTH} ${HEIGHT}" preserveAspectRatio="none" fill="none" aria-hidden="true">
        <path class="${empty ? 'is-empty' : ''}" d="${d}" stroke-width="2.25" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/>
      </svg>
      ${empty ? '' : `<span class="sparkline-dot ${pulse ? 'is-new' : ''}" style="left: calc(${(lx / WIDTH * 100).toFixed(2)}% - 5px); top: ${(y(lv) - 5).toFixed(1)}px" aria-hidden="true"></span>`}
    </div>`;
}

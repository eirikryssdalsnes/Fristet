// Ringgraf med mellomrom og avrundede ender. Teksten i midten legges i HTML.

const MIN_SHARE = 0.037; // under dette ville en del ligget oppå naboene, fordi endene er runde

/** Hvor stor del av ringen hver verdi får. Små verdier får litt mer enn de skal, og de store gir av sitt. */
export function arcShares(values) {
  const sum = values.reduce((s, v) => s + v, 0);
  if (sum <= 0) return values.map(() => 0);
  const isSmall = v => v > 0 && v / sum < MIN_SHARE;
  const small = values.filter(isSmall);
  const left = 1 - small.length * MIN_SHARE;
  const rest = sum - small.reduce((s, v) => s + v, 0);
  if (left <= 0 || rest <= 0) return values.map(v => v / sum);
  return values.map(v => (isSmall(v) ? MIN_SHARE : (v / rest) * left));
}

/**
 * @param {{ value: number, color: string }[]} segments
 * @param {{ size?: number, stroke?: number, gap?: number }} options
 */
export function ringChart(segments, { size = 260, stroke = 14, gap = 10 } = {}) {
  const r = (size - stroke) / 2;
  const c = size / 2;
  const circumference = 2 * Math.PI * r;
  const parts = segments.map((s, i) => ({ ...s, i })).filter(x => x.value > 0);
  const shares = arcShares(parts.map(x => x.value));

  let arcs = '';
  if (parts.length === 1) {
    arcs = `<circle data-arc="${parts[0].i}" cx="${c}" cy="${c}" r="${r}" stroke="${parts[0].color}" stroke-width="${stroke}"/>`;
  } else if (parts.length > 1) {
    // Runde ender stikker stroke/2 ut i hver retning, så de trekkes fra i tillegg til mellomrommet.
    const trim = gap + stroke;
    let offset = 0;
    arcs = parts.map((seg, k) => {
      const length = shares[k] * circumference;
      const visible = Math.max(0.01, length - trim);
      const arc = `<circle data-arc="${seg.i}" cx="${c}" cy="${c}" r="${r}" stroke="${seg.color}" stroke-width="${stroke}" stroke-linecap="round"
        stroke-dasharray="${visible.toFixed(2)} ${(circumference - visible).toFixed(2)}"
        stroke-dashoffset="${(-(offset + trim / 2)).toFixed(2)}"/>`;
      offset += length;
      return arc;
    }).join('');
  }

  return `
    <svg class="ring" viewBox="0 0 ${size} ${size}" fill="none" aria-hidden="true">
      ${parts.length ? '' : `<circle cx="${c}" cy="${c}" r="${r}" stroke="var(--chart-track)" stroke-width="${stroke}"/>`}
      <g transform="rotate(-90 ${c} ${c})">${arcs}</g>
    </svg>`;
}

const TOUCH_INSIDE = 0.68; // andel av radien der treffområdet begynner, så ringen er lett å treffe

/**
 * Delen av ringen et punkt treffer, eller null i midten og utenfor.
 * @param {number[]} values  samme rekkefølge som i ringChart
 * @param {number} dx, dy    avstand fra midten, der 1 er ytterkanten av ringen
 */
export function arcAt(values, dx, dy) {
  const distance = Math.hypot(dx, dy);
  if (distance < TOUCH_INSIDE || distance > 1.05) return null;
  const turn = (Math.atan2(dx, -dy) / (2 * Math.PI) + 1) % 1; // fra toppen, med klokka
  let end = 0;
  const hit = arcShares(values).findIndex(share => (end += share) > turn);
  return hit < 0 ? null : hit;
}

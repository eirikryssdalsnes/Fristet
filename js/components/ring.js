// Ringgraf med mellomrom og avrundede ender. Teksten i midten legges i HTML.

/**
 * @param {{ value: number, color: string }[]} segments
 * @param {{ size?: number, stroke?: number, gap?: number }} options
 */
export function ringChart(segments, { size = 260, stroke = 14, gap = 10 } = {}) {
  const r = (size - stroke) / 2;
  const c = size / 2;
  const circumference = 2 * Math.PI * r;
  const parts = segments.map((s, i) => ({ ...s, i })).filter(x => x.value > 0);
  const sum = parts.reduce((s, x) => s + x.value, 0);

  let arcs = '';
  if (parts.length === 1) {
    arcs = `<circle data-arc="${parts[0].i}" cx="${c}" cy="${c}" r="${r}" stroke="${parts[0].color}" stroke-width="${stroke}"/>`;
  } else if (parts.length > 1) {
    // Runde ender stikker stroke/2 ut i hver retning, så de trekkes fra i tillegg til mellomrommet.
    const trim = gap + stroke;
    let offset = 0;
    arcs = parts.map(seg => {
      const length = (seg.value / sum) * circumference;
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
  const sum = values.reduce((s, v) => s + v, 0);
  if (distance < TOUCH_INSIDE || distance > 1.05 || sum <= 0) return null;
  const turn = (Math.atan2(dx, -dy) / (2 * Math.PI) + 1) % 1; // fra toppen, med klokka
  let end = 0;
  const hit = values.findIndex(v => (end += v / sum) > turn);
  return hit < 0 ? null : hit;
}

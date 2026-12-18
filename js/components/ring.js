// Tynn ringgraf i SVG. Teksten i midten legges i HTML over grafen.

/**
 * @param {{ value: number, color: string }[]} segments
 * @param {{ size?: number, stroke?: number, gap?: number }} options
 */
export function ringChart(segments, { size = 196, stroke = 10, gap = 4 } = {}) {
  const r = (size - stroke) / 2;
  const c = size / 2;
  const circumference = 2 * Math.PI * r;
  const sum = segments.reduce((s, x) => s + x.value, 0);
  const parts = segments.filter(x => x.value > 0);
  const useGap = parts.length > 1 ? gap : 0;

  let offset = 0;
  const arcs = parts.map(seg => {
    const length = (seg.value / sum) * circumference;
    // Små andeler får minst en synlig bit, selv etter mellomrommet.
    const visible = Math.max(1.5, length - useGap);
    const arc = `<circle cx="${c}" cy="${c}" r="${r}" fill="none" stroke="${seg.color}" stroke-width="${stroke}"
      stroke-dasharray="${visible.toFixed(2)} ${(circumference - visible).toFixed(2)}"
      stroke-dashoffset="${(-offset).toFixed(2)}"/>`;
    offset += length;
    return arc;
  }).join('');

  return `
    <svg class="ring" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-hidden="true">
      <circle cx="${c}" cy="${c}" r="${r}" fill="none" stroke="var(--chart-track)" stroke-width="${stroke}"/>
      <g transform="rotate(-90 ${c} ${c})">${arcs}</g>
    </svg>`;
}

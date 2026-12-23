// Dra et element langs én akse med fingeren. Brukes av ark og rader.
// Elementet må ha touch-action som lar appen få bevegelsen (se .sheet-top og .swipe .row).

const SLOP = 8;             // piksler før trykket regnes som et drag
const VELOCITY_MS = 80;     // farten måles over de siste millisekundene
const SWALLOW_MS = 300;     // iOS kan sende et klikk etter at fingeren slippes

/**
 * @param {HTMLElement} el
 * @param {object} options
 * @param {'x'|'y'} options.axis
 * @param {string} [options.ignore]  velger for det som ikke skal starte et drag
 * @param {() => void} [options.onStart]
 * @param {(distance: number) => void} options.onMove
 * @param {(distance: number, velocity: number) => void} options.onEnd  0, 0 når draget ble avbrutt
 */
export function bindDrag(el, { axis, ignore, onStart = () => {}, onMove, onEnd }) {
  let from = null;      // der fingeren traff, null når ingen drag er mulig
  let dragging = false;
  let swallowClick = false;
  let trail = [];       // [tid, avstand] for de siste bevegelsene

  const finish = (distance, velocity) => {
    from = null;
    if (!dragging) return;
    dragging = false;
    setTimeout(() => { swallowClick = false; }, SWALLOW_MS);
    onEnd(distance, velocity);
  };

  el.addEventListener('pointerdown', e => {
    if (from || !e.isPrimary || e.button !== 0 || (ignore && e.target.closest(ignore))) return;
    from = { id: e.pointerId, x: e.clientX, y: e.clientY };
    swallowClick = false;
    trail = [];
  });

  el.addEventListener('pointermove', e => {
    if (e.pointerId !== from?.id) return;
    const moved = { x: e.clientX - from.x, y: e.clientY - from.y };
    const distance = moved[axis];
    if (!dragging) {
      const across = Math.abs(moved[axis === 'x' ? 'y' : 'x']);
      if (across > SLOP && across >= Math.abs(distance)) { from = null; return; } // siden rulles
      if (Math.abs(distance) < SLOP) return;
      dragging = true;
      swallowClick = true;
      el.setPointerCapture(e.pointerId);
      onStart();
    }
    trail = [...trail.filter(([time]) => e.timeStamp - time < VELOCITY_MS), [e.timeStamp, distance]];
    onMove(distance);
  });

  el.addEventListener('pointerup', e => {
    if (e.pointerId !== from?.id) return;
    const distance = (axis === 'x' ? e.clientX : e.clientY) - from[axis];
    const recent = trail.filter(([time]) => e.timeStamp - time < VELOCITY_MS);
    const [time, before] = recent[0] ?? [e.timeStamp, distance];
    finish(distance, e.timeStamp > time ? (distance - before) / (e.timeStamp - time) : 0);
  });

  el.addEventListener('pointercancel', e => {
    if (e.pointerId === from?.id) finish(0, 0);
  });

  el.addEventListener('click', e => {
    if (!swallowClick) return;
    swallowClick = false;
    e.preventDefault();
    e.stopPropagation();
  }, true);
  el.addEventListener('dragstart', e => e.preventDefault()); // lenker kan ellers dras med mus
}

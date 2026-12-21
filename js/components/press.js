// Kort og langt trykk på samme element. Kort trykk går via click, så tastatur og
// VoiceOver virker. Langt trykk utløses når fingeren slippes.

const LONG_PRESS_MS = 450;
const MOVE_LIMIT = 10; // piksler før trykket regnes som rulling

export function bindPress(el, { onTap, onHold }) {
  let timer = 0;
  let held = false;
  let swallowClick = false;
  let x = 0;
  let y = 0;
  const reset = () => {
    clearTimeout(timer);
    held = false;
    el.classList.remove('is-held');
  };

  el.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    reset();
    swallowClick = false;
    x = e.clientX;
    y = e.clientY;
    timer = setTimeout(() => {
      held = true;
      el.classList.add('is-held');
    }, LONG_PRESS_MS);
  });
  el.addEventListener('pointermove', e => {
    if (Math.hypot(e.clientX - x, e.clientY - y) > MOVE_LIMIT) reset();
  });
  el.addEventListener('pointercancel', reset);
  el.addEventListener('pointerleave', reset);
  el.addEventListener('pointerup', () => {
    const wasHeld = held;
    reset();
    if (!wasHeld) return;
    swallowClick = true;
    onHold();
  });
  el.addEventListener('click', () => {
    if (swallowClick) swallowClick = false;
    else onTap();
  });
  el.addEventListener('contextmenu', e => e.preventDefault());
}

// Dragging and zooming the Architecture drawing, with archline's limits.
// Half a pane of space surrounds the drawing, so it can be dragged even when it fits, and the scroll position
// divided by the scale is the point of the drawing that is in the middle of the pane.
import { clamp } from '../camera.js';

const LEGIBLE = 0.6; // it never opens smaller than this
const LARGEST_FIT = 1.25;
const MIN = 0.3;
const MAX = 2;
const EDGE = 8;
const SLOP = 5; // a press that moves less than this is a click

/* scrolls() says whether a plain wheel scrolls instead of zooming. */
export function panArch(pane, scrolls) {
  let zoom = 'fit'; // 'fit' stays legible, 'whole' shows everything, and a number is what someone chose
  let mid = null; // the point of the drawing in the middle of the pane; null is where it opens
  let k = 1;
  let put = { x: 0, y: 0 }; // where place() last scrolled to
  const fingers = new Map();
  let start = null;
  let dragged = false;

  const drawing = () => pane.querySelector('.al-diagram');
  const size = () => ({ w: Number(drawing().dataset.w), h: Number(drawing().dataset.h) });
  const covered = () => parseFloat(getComputedStyle(pane).scrollPaddingBottom) || 0; // by the buttons at the bottom

  function whole() {
    const { w, h } = size();
    return Math.min(LARGEST_FIT, (pane.clientWidth - 2 * EDGE) / w, (pane.clientHeight - EDGE - covered()) / h);
  }

  function opening() {
    const { w, h } = size();
    const across = pane.clientWidth;
    const down = pane.clientHeight;
    const low = covered();
    return {
      x: w * k <= across - 2 * EDGE + 1 ? w / 2 : (across / 2 - EDGE) / k,
      y: h * k <= down - EDGE - low + 1 ? h / 2 + (low - EDGE) / 2 / k : (down / 2 - EDGE) / k,
    };
  }

  /* Sizes the drawing and scrolls to where it should be. Runs after every redraw and when the pane changes size. */
  function place() {
    const svg = drawing();
    if (!svg || !pane.clientWidth || !pane.clientHeight) return;
    const { w, h } = size();
    k = zoom === 'fit' ? Math.max(LEGIBLE, whole()) : zoom === 'whole' ? whole() : zoom;
    const to = mid || opening();
    const space = svg.parentElement;
    space.style.width = `${w * k + pane.clientWidth}px`;
    space.style.height = `${h * k + pane.clientHeight}px`;
    svg.setAttribute('width', w * k);
    svg.setAttribute('height', h * k);
    svg.style.left = `${pane.clientWidth / 2}px`;
    svg.style.top = `${pane.clientHeight / 2}px`;
    pane.scrollLeft = to.x * k;
    pane.scrollTop = to.y * k;
    put = { x: pane.scrollLeft, y: pane.scrollTop };
  }

  /* Moves what is under one point of the pane to another point, at a new scale. */
  function hold(from, to, scale) {
    if (!drawing()) return;
    const { w, h } = size();
    const next = clamp(scale, Math.min(MIN, whole()), MAX);
    const at = mid || opening();
    const x = pane.clientWidth / 2;
    const y = pane.clientHeight / 2;
    mid = {
      x: clamp(at.x + (from.x - x) / k - (to.x - x) / next, 0, w),
      y: clamp(at.y + (from.y - y) / k - (to.y - y) / next, 0, h),
    };
    zoom = next;
    place();
  }

  function pointIn(ev) {
    const p = pane.getBoundingClientRect();
    return { x: ev.clientX - p.left, y: ev.clientY - p.top };
  }

  /* The middle of the fingers, and how far apart they are. */
  function grip() {
    const [a, b = a] = [...fingers.values()];
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, apart: Math.hypot(a.x - b.x, a.y - b.y) };
  }

  pane.addEventListener('pointerdown', (ev) => {
    if (ev.button || !drawing()) return;
    if (ev.isPrimary) {
      fingers.clear();
      dragged = false;
      start = pointIn(ev);
    }
    if (fingers.size < 2) fingers.set(ev.pointerId, pointIn(ev));
  });
  addEventListener('pointermove', (ev) => {
    if (!fingers.has(ev.pointerId)) return;
    const p = pointIn(ev);
    if (!dragged && fingers.size === 1 && Math.hypot(p.x - start.x, p.y - start.y) < SLOP) return;
    dragged = true;
    pane.classList.add('is-held');
    const from = grip();
    fingers.set(ev.pointerId, p);
    const to = grip();
    hold(from, to, from.apart && to.apart ? (k * to.apart) / from.apart : k);
  });
  function letGo(ev) {
    fingers.delete(ev.pointerId);
    if (!fingers.size) pane.classList.remove('is-held');
  }
  addEventListener('pointerup', letGo);
  addEventListener('pointercancel', letGo);
  // Letting go after a drag is not a press on the part under the pointer.
  pane.addEventListener('click', (ev) => {
    if (dragged) ev.stopImmediatePropagation();
    dragged = false;
  }, true);

  pane.addEventListener('wheel', (ev) => {
    const pinch = ev.ctrlKey || ev.metaKey; // a trackpad pinch arrives as ctrl and small steps
    if (!drawing() || (scrolls() && !pinch)) return;
    ev.preventDefault();
    const p = pointIn(ev);
    hold(p, p, k * Math.exp(pinch ? -clamp(ev.deltaY, -25, 25) * 0.01 : -ev.deltaY * 0.0015));
  }, { passive: false });

  // The keyboard scrolls the pane itself.
  pane.addEventListener('scroll', () => {
    if (!drawing() || Math.hypot(pane.scrollLeft - put.x, pane.scrollTop - put.y) < 2) return;
    mid = { x: pane.scrollLeft / k, y: pane.scrollTop / k };
    put = { x: pane.scrollLeft, y: pane.scrollTop };
  });
  new ResizeObserver(place).observe(pane);

  return {
    place,
    /* Forgets the zoom and position, so the next drawing opens as new. */
    reset() {
      zoom = 'fit';
      mid = null;
    },
    fit() {
      zoom = 'whole';
      mid = null;
      place();
    },
    zoomBy(by) {
      const middle = { x: pane.clientWidth / 2, y: (pane.clientHeight - covered()) / 2 };
      hold(middle, middle, k * by);
    },
    /* Brings the selected part to the middle, unless it can be seen already. */
    show() {
      const part = pane.querySelector('.al-node.is-traced');
      if (!part) return;
      const r = part.getBoundingClientRect();
      const p = pane.getBoundingClientRect();
      const bottom = p.bottom - covered();
      if (r.left >= p.left && r.right <= p.right && r.top >= p.top && r.bottom <= bottom) return;
      hold(
        { x: (r.left + r.right) / 2 - p.left, y: (r.top + r.bottom) / 2 - p.top },
        { x: p.width / 2, y: (bottom - p.top) / 2 },
        k,
      );
    },
  };
}

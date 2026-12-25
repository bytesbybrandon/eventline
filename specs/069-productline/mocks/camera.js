// Turns the room: eases to wherever the page says to stand, and lets people drag it until they let go.
export const still = matchMedia('(prefers-reduced-motion: reduce)');
export const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

/* place() gives degrees around (turn) and down (tilt), the scale, where the middle goes (x, y), and optionally the point to look at (fx, fy, fz).
   after(now, to) runs on every frame, and press(id) when a block is pressed. Returns a function that asks for a new frame. */
export function camera(view, room, place, { after = () => {}, press, ease = 0.16 }) {
  const pull = { turn: 0, tilt: 0 }; // what dragging adds
  let now = null;
  let frame = 0;
  let drag = null;

  function draw() {
    frame = 0;
    const to = { fx: 0, fy: 0, fz: 0, ...place() };
    to.turn = clamp(to.turn + pull.turn, 0, 90);
    to.tilt = clamp(to.tilt + pull.tilt, -90, 0);
    const next = { ...to };
    let moving = false;
    if (now && !still.matches) {
      for (const key of ['turn', 'tilt', 'scale', 'fx', 'fy', 'fz']) {
        const gap = to[key] - now[key];
        if (Math.abs(gap) > (key === 'scale' ? 0.0005 : 0.03)) {
          next[key] = now[key] + gap * ease;
          moving = true;
        }
      }
    }
    now = next;
    room.style.transform = `translate(${now.x}px,${now.y}px) scale(${now.scale}) rotateX(${now.tilt}deg) rotateY(${now.turn}deg) translate3d(${-now.fx}px,${-now.fy}px,${-now.fz}px)`;
    view.classList.toggle('is-above', now.tilt < -58);
    view.classList.toggle('is-floor', now.tilt < -88);
    after(now, to);
    if (moving) kick();
  }
  function kick() { frame = frame || requestAnimationFrame(draw); }

  addEventListener('scroll', kick, { passive: true });
  new ResizeObserver(kick).observe(view);

  view.addEventListener('pointerdown', (ev) => {
    if (ev.button || ev.target.closest('.cap, .head, .dock')) return;
    drag = { id: ev.pointerId, x: ev.clientX, y: ev.clientY, block: ev.target.closest('.block, .print')?.dataset.block, far: false };
  });
  addEventListener('pointermove', (ev) => {
    if (!drag || ev.pointerId !== drag.id) return;
    const dx = ev.clientX - drag.x;
    const dy = ev.clientY - drag.y;
    drag.far = drag.far || Math.hypot(dx, dy) > 6;
    if (!drag.far) return;
    view.classList.add('is-held');
    pull.turn = dx * 0.25;
    pull.tilt = ev.pointerType === 'mouse' ? -dy * 0.25 : 0; // on touch, up and down is scrolling
    kick();
  });
  function letGo(ev) {
    if (!drag || ev.pointerId !== drag.id) return;
    if (ev.type === 'pointerup' && !drag.far && drag.block) press(drag.block);
    drag = null;
    pull.turn = 0;
    pull.tilt = 0;
    view.classList.remove('is-held');
    kick();
  }
  addEventListener('pointerup', letGo);
  addEventListener('pointercancel', letGo);

  room.addEventListener('keydown', (ev) => {
    const block = ev.target.closest('.block');
    if (!block || (ev.key !== 'Enter' && ev.key !== ' ')) return;
    ev.preventDefault();
    press(block.dataset.block);
  });

  draw();
  requestAnimationFrame(() => requestAnimationFrame(() => view.classList.add('is-set'))); // the blocks drop in
  return kick;
}

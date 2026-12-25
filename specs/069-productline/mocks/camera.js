// Turns the room: moves smoothly to wherever the page says to stand, and lets people drag it until they let go.
export const still = matchMedia('(prefers-reduced-motion: reduce)');
export const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

const HELD = 26; // the pace while dragging, close behind the pointer
const LONGEST = 0.05; // seconds; after a hitch, the turn carries on from where it was instead of leaping ahead
const NEAR = { turn: 0.02, tilt: 0.02, scale: 0.0002, fx: 0.05, fy: 0.05, fz: 0.05 }; // too close to see a difference

/* place() gives degrees around (turn) and down (tilt), the scale, where the middle goes (x, y), and optionally the point to look at (fx, fy, fz).
   A turn is a spring that never overshoots: it speeds up, settles, and keeps its speed when it is sent somewhere else.
   It takes about 7 / pace seconds, at any frame rate.
   after(now, to) runs on every frame, and press(id) when a block is pressed. Returns a function that asks for a new frame. */
export function camera(view, room, place, { after = () => {}, press, pace = 14 }) {
  const pull = { turn: 0, tilt: 0 }; // what dragging adds
  const speed = { turn: 0, tilt: 0, scale: 0, fx: 0, fy: 0, fz: 0 }; // per second
  let now = null;
  let frame = 0;
  let last = 0; // when the frame before this one was drawn, or 0 when the room was at rest
  let above = null;
  let drag = null;

  function draw(time = 0) {
    frame = 0;
    const to = { fx: 0, fy: 0, fz: 0, ...place() };
    to.turn = clamp(to.turn + pull.turn, 0, 90);
    to.tilt = clamp(to.tilt + pull.tilt, -90, 0);
    const next = { ...to };
    let moving = false;
    const dt = last ? Math.min((time - last) / 1000, LONGEST) : 1 / 60;
    const rate = drag?.far ? HELD : pace;
    const fade = Math.exp(-rate * dt);
    for (const key of Object.keys(speed)) {
      const gap = now ? now[key] - to[key] : 0;
      if (still.matches || (Math.abs(gap) < NEAR[key] && Math.abs(speed[key]) < NEAR[key] * 10)) {
        speed[key] = 0;
        continue;
      }
      // The exact path of a critically damped spring, so the length of a frame doesn't change it.
      const push = speed[key] + rate * gap;
      next[key] = to[key] + (gap + push * dt) * fade;
      speed[key] = (speed[key] - rate * push * dt) * fade;
      moving = true;
    }
    last = moving ? time : 0;
    now = next;
    room.style.transform = `translate(${now.x}px,${now.y}px) scale(${now.scale}) rotateX(${now.tilt}deg) rotateY(${now.turn}deg) translate3d(${-now.fx}px,${-now.fy}px,${-now.fz}px)`;
    // What would be in the way from above fades with the angle. It is set only when it changes, because it restyles the room.
    const high = clamp((-now.tilt - 42) / 34, 0, 1).toFixed(2);
    if (high !== above) {
      above = high;
      room.style.setProperty('--above', high);
    }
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

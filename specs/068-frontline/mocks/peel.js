// A sheet of masking film that peels off its host along a straight fold, from the bottom right corner.
// It only sets custom properties on the host; landing.css clips the film to what is still stuck (--kept)
// and turns the part that came loose (--loose) over the fold, as a real sheet would (--turn).

export const still = matchMedia('(prefers-reduced-motion: reduce)');
const clamp = (n) => Math.min(1, Math.max(0, n));
const ease = (p) => (p < 0.5 ? 4 * p ** 3 : 1 - (2 - 2 * p) ** 3 / 2);

/* The layers of a sheet with nothing written on it. */
export const LAYERS = '<div class="cast"></div><div class="film film--cut"></div><div class="flap"><div class="film film--flap"></div></div><div class="film film--gleam"></div>';

/* lean: the angle the film comes away at, in radians from the horizontal. */
export function film(host, lean = 0.6) {
  const dx = Math.cos(lean);
  const dy = Math.sin(lean);
  let k = 0; // 0 is stuck down, 1 is gone
  let at = 0; // how far the fold is from the top left corner
  let frame;

  /* The part of the sheet on one side of the fold. */
  function part(corners, sign) {
    const side = ([x, y]) => sign * (x * dx + y * dy - at);
    const out = corners.flatMap((a, i) => {
      const b = corners[(i + 1) % corners.length];
      const [sa, sb] = [side(a), side(b)];
      const cross = sa * sb < 0 ? [[a[0] + ((b[0] - a[0]) * sa) / (sa - sb), a[1] + ((b[1] - a[1]) * sa) / (sa - sb)]] : [];
      return sa <= 0 ? [a, ...cross] : cross;
    });
    return out.length > 2 ? `polygon(${out.map(([x, y]) => `${x.toFixed(1)}px ${y.toFixed(1)}px`).join(',')})` : 'polygon(0 0)';
  }

  function draw() {
    const [w, h] = [host.offsetWidth, host.offsetHeight];
    at = (w * dx + h * dy) * (1 - k);
    const corners = [[0, 0], [w, 0], [w, h], [0, h]];
    const set = (name, value) => host.style.setProperty(name, value);
    set('--k', k.toFixed(4));
    set('--at', `${at.toFixed(1)}px`);
    set('--lean', `${Math.atan2(dx, -dy).toFixed(4)}rad`);
    set('--kept', part(corners, 1));
    set('--loose', part(corners, -1));
    set('--turn', `matrix(${1 - 2 * dx * dx},${-2 * dx * dy},${-2 * dx * dy},${1 - 2 * dy * dy},${2 * at * dx},${2 * at * dy})`);
  }

  function set(value) {
    k = clamp(value);
    draw();
  }

  function to(goal, ms = 900) {
    cancelAnimationFrame(frame);
    if (still.matches) {
      set(goal);
      return Promise.resolve();
    }
    const from = k;
    const start = performance.now();
    return new Promise((done) => {
      const step = (now) => {
        const p = clamp((now - start) / ms);
        set(from + (goal - from) * ease(p));
        if (p < 1) frame = requestAnimationFrame(step);
        else done();
      };
      frame = requestAnimationFrame(step);
    });
  }

  draw();
  new ResizeObserver(draw).observe(host);
  return { set, to, covers: (x, y) => x * dx + y * dy < at, get k() { return k; } };
}

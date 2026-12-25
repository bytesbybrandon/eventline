// The handle between the model and the screens: drag, arrow keys, or double-click for the default width.
const KEY = 'frontline.mock.model-width';
const MIN = 200;
const STEP = 24;
const work = document.getElementById('work');
const model = document.getElementById('model-pane');
const handle = document.getElementById('model-resize');

// The same share of the window as the limit in app.css.
const most = () => Math.round(innerWidth * 0.45);
const widthNow = () => Math.round(model.getBoundingClientRect().width);

function report() {
  if (!handle.offsetParent) return;
  handle.setAttribute('aria-valuemin', MIN);
  handle.setAttribute('aria-valuemax', most());
  handle.setAttribute('aria-valuenow', widthNow());
  handle.setAttribute('aria-valuetext', `${widthNow()} pixels wide`);
}

function set(px) {
  work.style.setProperty('--model-width', `${Math.round(Math.min(most(), Math.max(MIN, px)))}px`);
  report();
}

const save = () => localStorage.setItem(KEY, widthNow());

let drag = null;
handle.addEventListener('pointerdown', (ev) => {
  if (ev.button !== 0) return;
  handle.setPointerCapture(ev.pointerId);
  drag = { x: ev.clientX, width: widthNow(), moved: false };
});
handle.addEventListener('pointermove', (ev) => {
  if (!drag || (!drag.moved && ev.clientX === drag.x)) return;
  drag.moved = true;
  set(drag.width + ev.clientX - drag.x);
});
handle.addEventListener('lostpointercapture', () => {
  if (drag?.moved) save();
  drag = null;
});

handle.addEventListener('dblclick', () => {
  work.style.removeProperty('--model-width');
  localStorage.removeItem(KEY);
  report();
});

handle.addEventListener('keydown', (ev) => {
  const to = { ArrowLeft: widthNow() - STEP, ArrowRight: widthNow() + STEP, Home: MIN, End: most() }[ev.key];
  if (to === undefined) return;
  ev.preventDefault();
  set(to);
  save();
});

const saved = Number(localStorage.getItem(KEY));
if (saved) set(saved);
report();
addEventListener('resize', report);

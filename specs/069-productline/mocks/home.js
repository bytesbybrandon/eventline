import { read, start } from './shared.js';
import { build, rename, select, tell } from './room.js';

const $ = (id) => document.getElementById(id);
const walk = $('walk');
const view = $('view');
const room = $('room');
const caps = [...document.querySelectorAll('.cap')];
const still = matchMedia('(prefers-reduced-motion: reduce)');
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

/* ---------- where the camera stands ---------- */

// Degrees around and down. A flat stop faces one wall exactly, so the blocks cover their own drawing.
const CORNER = { turn: 45, tilt: -32 };
const STOPS = [CORNER, { turn: 0, tilt: 0, flat: true }, { turn: 90, tilt: 0, flat: true }, { turn: 0, tilt: -90, flat: true }, CORNER, { turn: 50, tilt: -36 }];
const LAST = STOPS.length - 1;
const pull = { turn: 0, tilt: 0 }; // what dragging adds, until it is let go
let now = null;
let frame = 0;

const track = () => Math.max(1, walk.offsetHeight - view.offsetHeight); // never 0, which is what it is before the styles arrive

function sizes() {
  const w = view.clientWidth;
  const h = view.clientHeight;
  const tall = w < 900;
  return {
    corner: tall ? Math.min((w * 0.94) / 980, (h * 0.5) / 1100) : Math.min((w * 0.46) / 980, (h * 0.84) / 1100),
    flat: tall ? Math.min((w * 0.96) / 920, (h * 0.52) / 920) : Math.min((w * 0.56) / 920, (h * 0.78) / 920),
    x: w * (tall ? 0.5 : 0.67),
    y: h * (tall ? 0.67 : 0.48),
  };
}

function place() {
  const at = clamp((window.scrollY - walk.offsetTop) / track(), 0, 1) * LAST;
  const i = Math.min(Math.floor(at), LAST - 1);
  const part = at - i;
  // Each stop holds for a while on both sides, and the turn happens in between.
  const t = clamp((part - 0.24) / 0.52, 0, 1);
  const k = still.matches ? Math.round(part) : t * t * (3 - 2 * t);
  const a = STOPS[i];
  const b = STOPS[i + 1];
  const size = sizes();
  const scale = (s) => (s.flat ? size.flat : size.corner);
  const mix = (from, to) => from + (to - from) * k;
  return {
    turn: clamp(mix(a.turn, b.turn) + pull.turn, 0, 90),
    tilt: clamp(mix(a.tilt, b.tilt) + pull.tilt, -90, 0),
    scale: mix(scale(a), scale(b)),
    x: size.x,
    y: size.y,
    stop: Math.round(at),
  };
}

function draw() {
  frame = 0;
  const to = place();
  const ease = now && !still.matches ? 0.16 : 1;
  let moving = false;
  const next = { ...to };
  if (now) {
    for (const key of ['turn', 'tilt', 'scale']) {
      const gap = to[key] - now[key];
      if (Math.abs(gap) > (key === 'scale' ? 0.0005 : 0.03)) {
        next[key] = now[key] + gap * ease;
        moving = moving || ease < 1;
      }
    }
  }
  now = next;
  room.style.transform = `translate(${now.x}px,${now.y}px) scale(${now.scale}) rotateX(${now.tilt}deg) rotateY(${now.turn}deg)`;

  const stop = STOPS[to.stop];
  const off = Math.max(Math.abs(now.turn - stop.turn), Math.abs(now.tilt - stop.tilt));
  const there = off < (stop.flat ? 4 : 28);
  caps.forEach((cap, i) => cap.classList.toggle('is-now', there && i === to.stop));
  view.classList.toggle('is-above', now.tilt < -58);
  view.classList.toggle('is-floor', now.tilt < -88);
  const pressed = to.stop > 3 ? 0 : to.stop;
  for (const b of $('stops').children) b.setAttribute('aria-pressed', String(Number(b.dataset.stop) === pressed));
  if (moving) kick();
}
function kick() { frame = frame || requestAnimationFrame(draw); }

addEventListener('scroll', kick, { passive: true });
new ResizeObserver(kick).observe(view);

$('stops').addEventListener('click', (ev) => {
  const stop = ev.target.closest('[data-stop]')?.dataset.stop;
  if (stop) scrollTo({ top: walk.offsetTop + (Number(stop) / LAST) * track(), behavior: still.matches ? 'auto' : 'smooth' });
});

/* ---------- the blocks ---------- */

const on = { arch: true, screens: true };
let chosen;

function choose(id) {
  chosen = id;
  select(room, id);
  $('told').innerHTML = tell(id, on);
}

let drag = null;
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
  if (ev.type === 'pointerup' && !drag.far && drag.block) choose(drag.block);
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
  choose(block.dataset.block);
});

$('rename').addEventListener('input', (ev) => {
  const name = ev.target.value.replace(/\W/g, '').replace(/^[\d_]+/, '');
  if (name !== ev.target.value) ev.target.value = name;
  if (!name) return;
  rename(room, 'openInvoice', name);
  choose('openInvoice');
});
$('rename').addEventListener('focus', () => choose('openInvoice'));

$('walls').addEventListener('change', (ev) => {
  on[ev.target.value] = ev.target.checked;
  view.classList.toggle(`no-${ev.target.value}`, !ev.target.checked);
  choose(chosen);
});

build(room);
choose('openInvoice');
draw();
requestAnimationFrame(() => requestAnimationFrame(() => view.classList.add('is-set'))); // the blocks drop in

/* ---------- the first sentence ---------- */

const blanks = ['who', 'does', 'fact'].map($);
const words = (s) => (s.toLowerCase().match(/[a-z][a-z0-9]*/g) || []);
const cap = (w) => w[0].toUpperCase() + w.slice(1);
const pascal = (list) => list.map(cap).join('');
const camel = (list) => list[0] + pascal(list.slice(1));
let canRead = false;
let link = '';

function modelOf() {
  const [who, all, fact] = blanks.map((b) => words(b.value));
  const does = all.filter((w) => !/^(a|an|the|my|their|to)$/.test(w));
  if (!who.length || !does.length || !fact.length) return null;
  const thing = does.at(-1);
  const id = `${thing}Id`;
  return `system MyProject {
  event-naming: kebab
}

actor ${pascal(who)} { auth: session }
boundary ${cap(thing)}(${id})

${pascal(who)} -> ${camel(does)}(${id}: id) in ${cap(thing)}(${id})
  --[default]--> [${fact.join('-')} { ${id} }]
`;
}

/* The base64url of the text, as eventline's own #play links have it. */
const encode = (s) => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

function write() {
  for (const b of blanks) b.style.width = `${Math.max(b.value.length, 3) * 0.56 + 0.4}em`; // for browsers without field-sizing
  const text = modelOf();
  let wrong = text ? '' : 'Put at least one word in each blank.';
  if (text) {
    $('dsl').textContent = text;
    try {
      if (canRead) read(text);
    } catch (err) {
      wrong = err.message;
    }
  }
  link = wrong ? '' : `app/#play=${encode(text)}`;
  $('wrong').textContent = wrong || 'You can change every word later.';
}
$('line').addEventListener('input', write);
$('line').addEventListener('submit', (ev) => {
  ev.preventDefault();
  if (link) location.href = link;
  else blanks.find((b) => !words(b.value).length)?.focus();
});
write();
// Until eventline has loaded, the sentence is written out but not checked.
start().then(() => {
  canRead = true;
  write();
}).catch((err) => { $('wrong').textContent = `eventline did not load, so this isn't checked (${err.message}).`; });

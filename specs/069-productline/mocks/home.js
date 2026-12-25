import { camera, clamp, still } from './camera.js';
import { build, rename, select, tell } from './room.js';
import { read, start } from './shared.js';

const $ = (id) => document.getElementById(id);
const walk = $('walk');
const view = $('view');
const room = $('room');
const caps = [...document.querySelectorAll('.cap')];

/* ---------- where the camera stands ---------- */

// Degrees around and down. A flat stop faces one wall exactly, so the blocks cover their own drawing.
const CORNER = { turn: 45, tilt: -32 };
const STOPS = [CORNER, { turn: 0, tilt: 0, flat: true }, { turn: 90, tilt: 0, flat: true }, { turn: 0, tilt: -90, flat: true }, CORNER, { turn: 50, tilt: -36 }];
const LAST = STOPS.length - 1;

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
    turn: mix(a.turn, b.turn),
    tilt: mix(a.tilt, b.tilt),
    scale: mix(scale(a), scale(b)),
    x: size.x,
    y: size.y,
    stop: Math.round(at),
  };
}

/* Shows the words for this stop once the room has nearly got there. */
function arrive(now, to) {
  const stop = STOPS[to.stop];
  const off = Math.max(Math.abs(now.turn - stop.turn), Math.abs(now.tilt - stop.tilt));
  const there = off < (stop.flat ? 4 : 28);
  caps.forEach((cap, i) => cap.classList.toggle('is-now', there && i === to.stop));
  const pressed = to.stop > 3 ? 0 : to.stop;
  for (const b of $('stops').children) b.setAttribute('aria-pressed', String(Number(b.dataset.stop) === pressed));
}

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
camera(view, room, place, { after: arrive, press: choose });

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

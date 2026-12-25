// The docs page: where the room stands for each section, and the live example that changes the billing model.
import { camera } from '../camera.js';
import { build, rename, runsAs, select, tell } from '../room.js';
import { paint, read, start } from '../shared.js';

const $ = (id) => document.getElementById(id);
const view = $('view');
const room = $('room');
const band = matchMedia('(max-width: 899px)'); // the room is above the text, not beside it

const NAME = 'OverdueInvoices';
const NEW_NAME = 'LateInvoices';
const WRITTEN = { name: NAME, cached: true, say: `${NAME} runs as a table with a cache.` };

/* ---------- where the room stands ---------- */

const CORNER = { turn: 45, tilt: -32 };
const FACING = { model: { turn: 0, tilt: 0, flat: true }, arch: { turn: 90, tilt: 0, flat: true }, screens: { turn: 0, tilt: -90, flat: true } };
const SAY = { model: 'From the front: the model.', arch: 'From the side: the architecture.', screens: 'From above: the screens.' };
const CLOSE = { near: 600, fy: 120 }; // the architecture's two columns, with the read models in the middle

const SECTIONS = {
  intro: { at: CORNER, block: 'openInvoice', say: 'Three sides of one model. Drag to turn it.' },
  add: { at: CORNER, block: 'openInvoice' },
  follow: { at: { ...FACING.arch, ...CLOSE }, block: NAME, cache: true },
  names: { at: { ...FACING.arch, ...CLOSE }, block: NAME, cache: true },
  siblings: { at: CORNER, block: 'openInvoice', alone: true, say: 'One block, and a line to each side.' },
  both: { at: { turn: 45, tilt: -35, near: 620, fx: -5, fy: 120, fz: -165 }, block: NAME, cache: true, alone: true, say: 'A cache on the side. No warning on top.' },
  files: { at: FACING.model, block: 'openInvoice', say: 'billing.dsl, the one file every project has.' },
};
const parts = Object.keys(SECTIONS).map($);

let current = 'intro';
let look = null; // the side someone asked to face, until they read on
let edited = WRITTEN;
let on;
let kick = () => {};

function place() {
  const at = look ? FACING[look] : SECTIONS[current].at;
  const w = view.clientWidth;
  const h = view.clientHeight;
  // The band is wide and short, so it fills its width and lets the top and bottom of the room go.
  const corner = Math.min((w * 0.94) / 980, (h * 0.84) / (band.matches ? 800 : 1100));
  const flat = band.matches ? (w * 0.96) / 920 : Math.min((w * 0.96) / 920, (h * 0.84) / 920);
  const scale = at.near ? Math.min(1.1, (w * 0.94) / at.near) : at.flat ? flat : corner;
  return { ...at, scale, x: w / 2, y: h * 0.47 };
}

function choose(id) {
  select(room, id);
  $('told').innerHTML = tell(id, on);
}

function added() {
  const names = [on.arch && 'Architecture', on.screens && 'Screens'].filter(Boolean);
  return names.length ? `The model, with ${names.join(' and ')}.` : 'A new project: only the model.';
}

/* Puts the room in the state the current section talks about. */
function set() {
  const s = SECTIONS[current];
  const boxes = $('paint').querySelectorAll('input');
  on = Object.fromEntries([...boxes].map((b) => [b.value, current !== 'add' || b.checked]));
  view.classList.toggle('no-arch', !on.arch);
  view.classList.toggle('no-screens', !on.screens);
  view.classList.toggle('is-alone', Boolean(s.alone && !look));
  view.classList.toggle('is-near', Boolean(s.at.near && !look));

  let state = WRITTEN;
  if (current === 'follow') state = edited;
  if (current === 'names') state = { name: NEW_NAME, cached: true, say: 'A new name, and the cache came with it.' };
  rename(room, NAME, state.name);
  runsAs(room, NAME, s.cache && state.cached ? 'table, redis 5m' : 'table');
  choose(s.block);
  $('told').textContent = look ? SAY[look] : current === 'add' ? added() : s.say || state.say;
  for (const b of $('sides').querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.look === look));
  kick();
}

function follow() {
  const line = innerHeight * (band.matches ? 0.62 : 0.42);
  const id = (parts.findLast((el) => el.getBoundingClientRect().top <= line) || parts[0]).id;
  if (id === current) return;
  current = id;
  look = null;
  for (const a of $('toc').querySelectorAll('a')) {
    if (a.hash === `#${id}`) a.setAttribute('aria-current', 'true');
    else a.removeAttribute('aria-current');
  }
  set();
}

$('sides').addEventListener('click', (ev) => {
  const side = ev.target.closest('[data-look]')?.dataset.look;
  if (!side) return;
  look = look === side ? null : side;
  set();
});
$('paint').addEventListener('change', () => {
  current = 'add';
  set();
});

build(room);
set();
kick = camera(view, room, place, { press: choose, ease: 0.09 });
addEventListener('scroll', follow, { passive: true });
addEventListener('resize', follow);
follow();

/* ---------- the live example ---------- */

const EDITS = {
  'as-is': (text) => text,
  half: (text) => text.replace(/(readmodel OverdueInvoices.*)\]/, '$1'),
  renamed: (text) => text.replaceAll(NAME, NEW_NAME),
};
let example;

function show(edit) {
  const text = EDITS[edit](example);
  let r = read(example); // what the half-typed version falls back to
  let behind = false;
  try {
    r = read(text);
  } catch {
    behind = true;
  }
  const found = r.els.has(NAME);
  const line = text.split('\n').find((l) => l.includes(`readmodel ${edit === 'renamed' ? NEW_NAME : NAME}`));
  $('try-line').innerHTML = paint(line.trim(), r);
  $('try-choice').textContent = found ? 'Applied' : 'Names nothing in the model';
  $('try-choice').className = found ? '' : 'is-lost';
  if (behind) {
    edited = { ...WRITTEN, say: 'Behind: the last version it could read.' };
    $('try-told').textContent = 'A closing bracket is missing, so Architecture is behind. It shows the last version that could be read, and the choice stays.';
  } else if (found) {
    edited = WRITTEN;
    $('try-told').textContent = 'The cache is on the side of the block that faces Architecture.';
  } else {
    edited = { name: NEW_NAME, cached: false, say: `${NEW_NAME} runs as a table with no cache.` };
    $('try-told').textContent = 'The read model has its new name and no cache. The choice is kept and flagged until you change it.';
  }
  if (current === 'follow') set();
}

$('pick').addEventListener('change', (ev) => {
  if (example) show(ev.target.value);
});

start().then((text) => {
  example = text;
  show($('pick').querySelector(':checked').value);
}).catch((err) => { $('try-line').textContent = `The example could not load (${err.message}).`; });

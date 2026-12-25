// The landing page: a screen under film, and every gap in the tool library as a piece of film to pull off.
// What gets answered here is kept for this tab, and the app opens with it filled in.
import { checks, esc, load, screenHtml } from './render.js';
import { LAYERS, film, still } from './peel.js';

const $ = (id) => document.getElementById(id);
const CODE = 'LOAN_LIMIT';
const SAMPLE = 'You already have three tools. Bring one back to reserve another.';
const EMPTY = 'Nothing is waiting for a repair.';
const DESIGN = { level: 'design', theme: true };
const tall = matchMedia('(min-width: 60rem) and (min-height: 36rem) and (prefers-reduced-motion: no-preference)');

const m = await load('tool-library');
const gaps = checks(m).filter((c) => !c.ok); // one of each kind, so a kind names a gap
const gapOf = (kind) => gaps.find((c) => c.kind === kind);
const closed = new Map();

/* ---------- the first screen ---------- */

const stage = $('stage');
const sheet = film(stage);
const REST = 0.075; // one corner is loose from the start
let lift = 0;
let gone = false; // without room to stay put, the film comes off once and stays off
let moving = false;
let before = 0;

function goal() {
  if (!tall.matches) return gone ? 1 : REST + lift;
  const far = -$('act').getBoundingClientRect().top / ($('act').offsetHeight - innerHeight);
  return Math.max(REST + lift, Math.min(1, far / 0.6));
}

/* Moves a sheet some of the way to where it should be, and says whether it got there. */
function ease(it, want, rate, ms) {
  if (it.k === want) return true;
  const next = it.k + (want - it.k) * (1 - Math.exp((-rate * ms) / 1000));
  const there = still.matches || Math.abs(want - next) < 0.0008;
  it.set(there ? want : next);
  return there;
}

function step(now) {
  const ms = Math.min(now - before, 50);
  before = now;
  const first = ease(sheet, goal(), tall.matches ? 11 : 4, ms);
  const rest = pullTiles(ms);
  fillIfPassed();
  const top = stage.getBoundingClientRect().top;
  for (const a of $('head').querySelectorAll('a')) {
    const box = a.getBoundingClientRect();
    a.classList.toggle('is-on-film', sheet.covers(box.left + box.width / 2, box.top + box.height / 2 - top));
  }
  $('say').inert = sheet.k > 0.9;
  showTally();
  moving = !(first && rest);
  if (moving) requestAnimationFrame(step);
}

function kick() {
  if (moving) return;
  moving = true;
  before = performance.now();
  requestAnimationFrame(step);
}

/* Takes the film off without anyone having to scroll for it. */
function reveal() {
  gone = true;
  const act = $('act');
  scrollTo({ top: tall.matches ? act.offsetTop + (act.offsetHeight - innerHeight) * 0.72 : act.offsetTop, behavior: still.matches ? 'auto' : 'smooth' });
  kick();
}

addEventListener('scroll', () => {
  if (scrollY > 24) gone = true;
  kick();
}, { passive: true });
addEventListener('resize', () => { fit(); fitTiles(); kick(); });
$('peel').addEventListener('click', () => {
  reveal();
  $('ask-h').focus({ preventScroll: true });
});
for (const [on, off] of [['pointerenter', 'pointerleave'], ['focus', 'blur']]) {
  $('peel').addEventListener(on, () => { lift = 0.06; kick(); });
  $('peel').addEventListener(off, () => { lift = 0; kick(); });
}
stage.addEventListener('click', (ev) => { // the loose corner
  const { left, top } = stage.getBoundingClientRect();
  if (sheet.k < 0.3 && !sheet.covers(ev.clientX - left + 60, ev.clientY - top + 60)) reveal();
});
$('ask').addEventListener('focusin', () => { if (goal() < 0.9) reveal(); });

/* ---------- the message nobody wrote ---------- */

function drawScreen() {
  $('screen').innerHTML = screenHtml(m, 'ToolPage', { ...DESIGN, state: `reject:${CODE}` });
}

/* Makes the screen as large as its side of the bench. */
function fit() {
  const screen = $('screen');
  screen.style.zoom = 1;
  if (!tall.matches) return;
  const { clientWidth, clientHeight } = $('easel');
  screen.style.zoom = Math.min(clientWidth / screen.offsetWidth, clientHeight / screen.offsetHeight, 1.2);
}

/* Peels a piece of film off the place the message now has. */
function pullOff(strip) {
  const box = $('easel').getBoundingClientRect();
  const scrap = document.createElement('div');
  scrap.className = 'scrap';
  scrap.innerHTML = LAYERS;
  Object.assign(scrap.style, { left: `${strip.left - box.left}px`, top: `${strip.top - box.top}px`, width: `${strip.width}px`, height: `${strip.height}px` });
  $('easel').append(scrap);
  film(scrap, 0.3).to(1, 850).then(() => scrap.remove());
}

function write(value) {
  const text = value.trim();
  const had = closed.has('message');
  const strip = !had && text ? $('screen').querySelector('.f-film')?.getBoundingClientRect() : null;
  m.front.messages[CODE] = text;
  if (text) closed.set('message', { kind: 'message', name: CODE, text });
  else closed.delete('message');
  drawScreen();
  if (strip) pullOff(strip);
  $('sample').hidden = Boolean(text);
  $('ask-go').hidden = !text;
  count();
}

let typing;
let own = false; // once someone has typed, the words are theirs, even if they delete them
$('said').addEventListener('input', () => {
  own = true;
  clearInterval(typing);
  write($('said').value);
});
function fill() {
  if (still.matches) {
    $('said').value = SAMPLE;
    write(SAMPLE);
    return;
  }
  let n = 0;
  clearInterval(typing);
  typing = setInterval(() => {
    $('said').value = SAMPLE.slice(0, ++n);
    write($('said').value);
    if (n === SAMPLE.length) clearInterval(typing);
  }, 24);
}

/* Writes the example for anyone who scrolls on without answering, so this gap doesn't wait for them at the end. */
function fillIfPassed() {
  if (still.matches || own || closed.has('message')) return;
  const act = $('act').getBoundingClientRect();
  const passed = tall.matches ? -act.top / (act.height - innerHeight) > 0.86 : $('said').getBoundingClientRect().top < innerHeight * 0.25;
  const busy = document.activeElement === $('said') && act.bottom > 0;
  if (passed && !busy) fill();
}

$('sample').addEventListener('click', () => {
  $('said').focus({ preventScroll: true });
  fill();
});
$('answer').addEventListener('submit', (ev) => ev.preventDefault());

/* ---------- the other gaps ---------- */

/* The model once every gap is closed, to draw what is under each piece of film. */
const done = structuredClone(m);
for (const { el, kind } of gaps) if (kind === 'command' || kind === 'readmodel') done.els[el].screen = done.els[el].suggest;
done.front.empty[gapOf('empty').el] = EMPTY;
done.front.stale = [];

function partHtml({ el, kind, screen }) {
  const host = document.createElement('div');
  host.innerHTML = screenHtml(done, screen, { ...DESIGN, state: kind === 'empty' ? `empty:${el}` : 'normal' });
  const part = host.querySelector(`[data-el="${el}"]`);
  if (kind === 'stale') for (const row of [...part.querySelectorAll('tbody tr')].slice(1)) row.remove();
  host.firstElementChild.replaceChildren(part);
  return host.innerHTML;
}

const trigger = ({ el, screen }) => `@trigger(type=ui, name="${screen}", part="${m.els[el].part}")`;
const WORDS = {
  command: (c) => [`No screen offers ${c.el}`, `The ${m.els[c.el].actor.toLowerCase()} can do it in the model, and has no button for it anywhere.`, 'One line puts it on a screen:', trigger(c)],
  stale: (c) => [`${c.stale.name} is not in the model`, `Someone renamed it, and ${c.screen} still has the old button.`, 'Only the old button goes:', `${c.stale.name} is now ${c.stale.now}`],
  empty: (c) => [`${c.el} is blank when it's empty`, 'A list with no rows looks broken unless it says why.', 'One sentence, kept beside the model:', EMPTY],
  readmodel: (c) => [`No screen shows ${c.el}`, 'The model works it out, and nobody ever sees it.', 'One line puts it on a screen:', trigger(c)],
};

const tiles = new Map();
$('tiles').innerHTML = Object.keys(WORDS).map((kind) => {
  const c = gapOf(kind);
  const [title, why, how, text] = WORDS[kind](c);
  return `<li class="tile" data-kind="${kind}">
    <div class="tile__under" tabindex="-1" inert><p class="tile__fix">${esc(how)}</p><code class="tile__code">${esc(text)}</code><div class="sheet" inert>${partHtml(c)}</div></div>
    ${LAYERS.replace('<div class="flap">', `<button type="button" class="film film--say"><span class="tile__line">Line ${c.line}</span><b>${esc(title)}</b><span class="tile__why">${esc(why)}</span></button><div class="flap">`)}
  </li>`;
}).join('');
for (const tile of $('tiles').children) {
  const it = film(tile, 0.5);
  const button = tile.querySelector('button');
  const t = { tile, it, button, rest: 0.05, pulled: 0 };
  tiles.set(tile.dataset.kind, t);
  it.set(t.rest);
  const nudge = (k) => () => { t.rest = k; kick(); };
  button.addEventListener('pointerenter', nudge(0.13));
  button.addEventListener('pointerleave', nudge(0.05));
  button.addEventListener('focus', nudge(0.13));
  button.addEventListener('blur', nudge(0.05));
  button.addEventListener('click', () => close(tile.dataset.kind));
}

/* How far scrolling has pulled a sheet: one after another while the wall stays put, or each as it nears the top. */
function pullOf(i, tile) {
  if (still.matches) return 0;
  if (!tall.matches) return (innerHeight * 0.38 - tile.getBoundingClientRect().top) / (innerHeight * 0.36);
  const wall = $('gaps').getBoundingClientRect();
  return (-wall.top / (wall.height - innerHeight) - 0.08 - i * 0.19) / 0.19;
}

function pullTiles(ms) {
  let there = true;
  [...tiles].forEach(([kind, t], i) => {
    t.pulled = Math.max(t.pulled, Math.min(1, pullOf(i, t.tile))); // film doesn't stick back down
    if (t.pulled > 0.6) close(kind); // past here it lets go by itself
    const off = closed.has(kind);
    if (!ease(t.it, off ? 1 : Math.max(t.rest, t.pulled), off ? 4 : 11, ms)) there = false;
    t.tile.classList.toggle('is-moving', t.it.k > 0.14 && t.it.k < 1);
  });
  return there;
}

/* Shrinks what is under the sheets when the wall has to fit in the window, all by the same amount so they stay level. */
function fitTiles() {
  const parts = [...$('tiles').querySelectorAll('.sheet')];
  for (const part of parts) part.style.zoom = 1;
  if (!tall.matches) return;
  const highest = (els) => Math.max(...[...els].map((el) => el.offsetHeight));
  const text = highest($('tiles').querySelectorAll('.tile__fix')) + highest($('tiles').querySelectorAll('.tile__code'));
  const room = $('tiles').clientHeight - text - 80; // the space around the rows and between them
  const zoom = Math.max(0.5, Math.min(1, room / highest(parts)));
  for (const part of parts) part.style.zoom = zoom;
}

function close(kind) {
  if (closed.has(kind)) return;
  const { tile, button } = tiles.get(kind);
  const under = tile.querySelector('.tile__under');
  const focused = document.activeElement === button;
  closed.set(kind, { kind, name: gapOf(kind).el, text: kind === 'empty' ? EMPTY : '' });
  under.inert = false;
  if (focused) under.focus({ preventScroll: true });
  button.inert = true;
  count();
  kick();
}

/* ---------- wireframe and full design ---------- */

$('look-wire').innerHTML = screenHtml(m, 'CataloguePage', { level: 'wire' });
$('look-dressed').innerHTML = screenHtml(m, 'CataloguePage', DESIGN);
let sweep;
const cutAt = (n) => {
  $('cut').value = n;
  $('table').style.setProperty('--cut', `${n}%`);
};
$('cut').addEventListener('input', () => {
  cancelAnimationFrame(sweep);
  cutAt($('cut').value);
});
if (!still.matches) {
  cutAt(100);
  new IntersectionObserver(([entry], seen) => {
    if (!entry.isIntersecting) return;
    seen.disconnect();
    const start = performance.now();
    const run = (now) => {
      const p = Math.min(1, Math.max(0, (now - start) / 1600));
      cutAt(100 - 55 * (1 - (1 - p) ** 4));
      if (p < 1) sweep = requestAnimationFrame(run);
    };
    sweep = requestAnimationFrame(run);
  }, { threshold: 0.45 }).observe($('table'));
}

/* ---------- the end, and the count ---------- */

$('strips').innerHTML = gaps.map((c) => `<div class="strip" data-kind="${c.kind}">${LAYERS}</div>`).join('');
const strips = [...$('strips').children].map((el) => ({ kind: el.dataset.kind, it: film(el, 0.9), off: false }));
let atEnd = false;

/* Each closed gap takes a strip off the last line, but only while someone is there to see it. */
function settle() {
  if (!atEnd) return;
  let turn = 0;
  for (const s of strips) {
    const off = closed.has(s.kind);
    if (off === s.off) continue;
    s.off = off;
    if (off) setTimeout(() => { if (s.off) s.it.to(1, 1100); }, 140 * turn++);
    else s.it.to(0, 1);
  }
}
new IntersectionObserver(([entry]) => {
  atEnd = entry.isIntersecting;
  settle();
  showTally();
}, { threshold: 0.4 }).observe($('last').querySelector('.last__top'));

const leftNow = () => gaps.length - closed.size;
function showTally() {
  $('tally').hidden = sheet.k < 0.9 || atEnd || !leftNow();
}

function count() {
  sessionStorage.setItem('frontline.kept', JSON.stringify([...closed.values()]));
  const left = leftNow();
  const words = `${left} ${left === 1 ? 'gap' : 'gaps'} left`;
  $('tally').textContent = words;
  $('left').textContent = left ? `${words} in the tool library. They stay red until someone answers them.` : 'Every gap in the tool library has an answer, and the app opens with them filled in.';
  $('all').hidden = !left;
  const told = !closed.size ? '' : left ? `${words}.` : 'Nothing left out.';
  if ($('told').textContent !== told) $('told').textContent = told;
  showTally();
  settle();
}

$('tally').addEventListener('click', () => {
  const next = [...tiles].find(([kind]) => !closed.has(kind));
  if (!next) {
    reveal();
    $('said').focus({ preventScroll: true });
    return;
  }
  next[1].button.focus({ preventScroll: true });
  next[1].tile.scrollIntoView({ block: 'center', behavior: still.matches ? 'auto' : 'smooth' });
});
$('all').addEventListener('click', () => {
  if (!closed.has('message')) {
    $('said').value = SAMPLE;
    write(SAMPLE);
  }
  for (const kind of tiles.keys()) close(kind);
  $('last').querySelector('a.btn').focus({ preventScroll: true });
});

$('ask-line').textContent = `Line ${gapOf('message').line}: reject ${CODE}`;
// With reduced motion nothing comes off by scrolling, so the page asks for a press instead.
if (still.matches) for (const el of document.querySelectorAll('[data-still]')) el.textContent = el.dataset.still;
drawScreen();
fit();
fitTiles();
count();
kick();
document.fonts.ready.then(() => { fit(); fitTiles(); });

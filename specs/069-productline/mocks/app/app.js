// The app: the text, the drawings and the room built from it, and the selected block unfolded into its three sides.
import { camera, clamp, still } from '../camera.js';
import { esc, light, linesOf, paint, read, reveal, screenHtml, screenWith, start, statesOf } from '../shared.js';
import { archSvg } from './arch.js';
import { archText, caches, examples, followModel, loadArchline, newDocument, partsFor, problems, restyle, styleNow, styles, toggleCache, writeArch } from './archdoc.js';
import { areaName, areasOf, firstArea, homeOf, mapHtml, tiesOf } from './areas.js';
import { largeText } from './large.js';
import { layout } from './layout.js';
import { build, lay, mark } from './live.js';
import { panArch } from './pan.js';

const $ = (id) => document.getElementById(id);
const view = $('view');
const room = $('room');
const narrow = matchMedia('(max-width: 899px)'); // the room is above the text, not beside it
const arch = panArch($('drawing'), () => narrow.matches);

const SIDES = {
  model: { name: 'Model', asks: 'What does it do?', look: 'pane--model', turn: 0, tilt: 0 },
  arch: { name: 'Architecture', asks: 'How does it run?', look: 'pane--arch', turn: 90, tilt: 0 },
  screens: { name: 'Screens', asks: 'What do people see?', look: 'pane--screens', turn: 0, tilt: -90 },
};
const CORNER = { turn: 45, tilt: -32 };
const KINDS = { command: 'a command', event: 'an event', view: 'a read model', worker: 'an automation', policy: 'a policy', timer: 'a timer', actor: 'an actor' };
const PAUSE = 140; // eventline's own pause before it redraws
const FADE = 200; // how long .sheetover takes to fade in app.css
// open is the full drawing, which always has a side; without it you are in the room, where no side is the corner.
// also is the other names that the pressed part of the architecture stands for.
// fit shrinks the drawing of the model until all of it is on screen.
// area is the one context that is drawn: '' is the whole model, null the overview, and undefined whichever suits its size.
// animate is archline's; level, identity, state and phone are frontline's. A screen of '' is all of them.
// What is chosen about the architecture is not here but in its text, which archdoc.js keeps.
const PLAIN = { mode: 'eda', persistence: 'event-sourced', topology: 'monolith' }; // archline's default style
const fresh = () => ({ on: { model: true, arch: true, screens: false }, stand: 'model', last: 'model', open: true, fit: false, zoom: 1, area: undefined, chosen: 'refundInvoice', also: [], screen: null, animate: !still.matches, level: 'design', identity: 'tokens', state: 'normal', phone: false });

let example = '';
let ui = fresh();
let r; // the last version of the model that could be read
let part; // the part of it that is drawn: one context, or all of r
let plan; // where the blocks of that part are
let stale = true; // the room is out of sight and hasn't followed the last change
let behind = '';
let timer;
let archTimer;
let file = 'dsl'; // which of the two texts is on the left
let base = 'billing'; // what both are called
let kick = () => {};
let away = false; // the full drawing is out of sight: you are in the room, or it isn't facing that wall yet
let held = null; // the wall the room still faces while the full drawing fades away
let leaving;

/* ---------- where the room stands ---------- */

const facing = () => (ui.open ? ui.stand : held || ui.stand);

/* The scale that shows the whole room, and the one to start from, which keeps the names readable in a large model. */
function scales() {
  const w = view.clientWidth;
  const h = view.clientHeight;
  const { hx, hy, hz } = plan;
  let wide = (hx - 45 + hz - 180) * 1.414;
  let tall = 640 + wide * 0.53;
  const side = facing();
  if (side) [wide, tall] = { model: [hx * 2, hy * 2], arch: [hz * 2, hy * 2], screens: [hx * 2, hz * 2] }[side];
  const whole = Math.min(1.2, (w * 0.95) / wide, (h * 0.84) / tall);
  return { whole, first: narrow.matches ? whole : Math.max(whole, 0.5) };
}

function place() {
  const { whole, first } = scales();
  const scale = clamp(first * ui.zoom, whole, 1.8);
  // Close up, the room looks at the selected block.
  const near = plan.blocks.get(ui.chosen);
  const k = near ? clamp((scale / whole - 1) / 0.6, 0, 1) : 0;
  return {
    ...(SIDES[facing()] || CORNER), scale,
    x: view.clientWidth / 2, y: view.clientHeight * 0.47,
    fx: k * (near?.x ?? 0), fy: k * (near?.y ?? 0), fz: k * (near?.z ?? 0),
  };
}

/* Brings the full drawing in once the room faces its wall. */
function arrive(now) {
  if (!away || !ui.open) return;
  const { turn, tilt } = SIDES[ui.stand];
  if (Math.max(Math.abs(now.turn - turn), Math.abs(now.tilt - tilt)) > 1.5) return;
  away = false;
  $('full').classList.remove('is-away');
}

/* Lets the full drawing fade while the room still faces its wall, and then turns. */
function leave(side) {
  away = true;
  held = side;
  clearTimeout(leaving);
  leaving = setTimeout(() => {
    held = null;
    kick();
  }, still.matches ? 0 : FADE);
}

function zoomBy(by) {
  if (!plan) return;
  const { whole, first } = scales();
  ui.zoom = clamp(ui.zoom * by, whole / first, 1.8 / first);
  kick();
}

/* ---------- the three sides of what is selected ---------- */

const code = (name) => `<code${r.events.has(name) ? ' class="c-event"' : ''}>${esc(name)}</code>`;
const names = (list) => [...new Set(list)].map(code).join(', ');

function modelSays(b) {
  const next = [...plan.blocks.values()].filter((o) => o.after.includes(b.id)).map((o) => o.id);
  const then = next.length ? ` Followed by ${names(next)}.` : '';
  if (b.kind === 'command') {
    const c = r.model.commands.find((x) => x.name === b.id);
    const records = [...c.branches, c.always].flatMap((x) => x?.emits || []).map((e) => e.event);
    const refuses = c.branches.map((x) => x.reject).filter(Boolean);
    return `Line ${c.line}.${records.length ? ` Records ${names(records)}.` : ''}${refuses.length ? ` Refuses with ${names(refuses)}.` : ''}`;
  }
  if (b.kind === 'view') return `Line ${r.els.get(b.id).line}. Built from ${names(b.after)}.${then}`;
  if (b.kind === 'event') { // it can be recorded in one context and used in others, so this looks at the whole model
    const { emittedBy, consumedBy } = r.model.events.get(b.id);
    const makers = emittedBy.map((by) => (by.kind === 'command' ? by.name : by.worker)).filter(Boolean);
    const users = [...consumedBy.filter((by) => by.kind !== 'policy').map((by) => by.name), ...r.model.policies.filter((p) => p.trigger.event === b.id).flatMap((p) => p.rules.map((rule) => rule.worker)).filter(Boolean)];
    return `${makers.length ? `Recorded by ${names(makers)}.` : 'Nothing in the model records it.'}${users.length ? ` Followed by ${names(users)}.` : ''}`;
  }
  const sends = r.model.policies.flatMap((p) => p.rules).filter((rule) => rule.worker === b.id && rule.command).map((rule) => rule.command.name);
  return `${b.after.length ? `Runs after ${names(b.after)}.` : 'Runs on a timer.'}${sends.length ? ` Sends ${names(sends)}.` : ''}`;
}

const UNITS = { ms: 'millisecond', s: 'second', m: 'minute', h: 'hour', d: 'day' };

/* A time to live such as 5m, in words. */
function span(ttl) {
  const [, n, unit] = /^(\d+)(\w+)$/.exec(ttl);
  return `${n} ${UNITS[unit]}${n === '1' ? '' : 's'}`;
}

function archSays(b) {
  const style = styleNow();
  if (Object.keys(PLAIN).some((key) => style[key] !== PLAIN[key])) {
    const parts = partsFor(b.id);
    return parts.length ? `In this style it is part of: ${parts.map(esc).join(', ')}.` : 'This style draws no part for it.';
  }
  if (b.kind === 'command') return 'Handled by the API Server.';
  if (b.kind === 'event') return 'Kept in the event store.';
  if (b.kind === 'worker') return 'Runs in the background as a worker.';
  const copy = caches().get(b.id);
  return `A read model filled from the event store${copy ? `, with a copy in ${esc(copy.name)}${copy.ttl ? ` for ${span(copy.ttl)}` : ''}` : ''}.`;
}

function screensSay(b) {
  if (!b.page) return '<p>It is on no screen, and it needs none.</p>';
  const said = part.screens.els[b.id].screen ? `<p>On ${code(b.page)}.</p>` : `<p class="warn">On no screen yet. Suggested for ${code(b.page)}.</p>`;
  // A check that needs two sides runs only when both are on.
  const copy = ui.on.arch && caches().get(b.id);
  return said + (copy ? `<p class="warn">It can be ${copy.ttl ? `${span(copy.ttl)} old` : 'out of date'}, and no screen says so.</p>` : '');
}

/* The lines of the architecture's text that name something the model doesn't have. They are kept until someone changes them. */
function lostLines() {
  const lines = $('arch-text').value.split('\n');
  const lost = archProblems().filter((d) => d.rule === 'unknown-reference' && d.source.line).map((d) => d.source.line);
  return [...new Set(lost)].map((n) => {
    const line = lines[n - 1].trim();
    const act = /^cache\b/.test(line) ? `<button type="button" data-forget="${n}">remove it</button>` : `<button type="button" data-line="${n}">change it</button>`;
    return `<p class="lost"><code>${esc(line)}</code> names something the model doesn't have now. It is kept until you ${act}.</p>`;
  }).join('');
}

function sideHtml(id) {
  const s = SIDES[id];
  if (!ui.on[id]) return `<section class="side is-blank"><h2><button type="button" data-side="${id}">Add ${s.name}</button></h2><p>${s.asks} This side is blank until you add it.</p></section>`;
  const b = plan.blocks.get(ui.chosen);
  let body = `<p>${s.asks}</p>`;
  if (b) body = id === 'model' ? `<p>${modelSays(b)}</p>` : id === 'arch' ? `<p>${archSays(b)}</p>` : screensSay(b);
  if (id === 'arch') body += lostLines();
  const checks = (body.match(/class="(warn|lost)"/g) || []).length;
  const flag = checks ? ` <span class="flag">${checks} to check</span>` : '';
  const cache = id === 'arch' && b?.kind === 'view' ? `<button type="button" class="main" data-cache${archError() ? ' disabled' : ''}>${caches().has(b.id) ? 'Remove the cache' : 'Cache it for 5 minutes'}</button>` : '';
  const hide = id === 'model' ? '' : `<button type="button" data-hide="${id}">Hide from project</button>`;
  return `<section class="side side--${id}"><h2><button type="button" data-side="${id}" aria-pressed="${ui.stand === id}">${s.name}${flag}</button></h2>${body}<div class="do">${cache}${hide}</div></section>`;
}

/* ---------- drawing ---------- */

const known = (name) => r.knows(name);
const owns = (x, name) => x.els.has(name) || x.events.has(name) || x.workers.has(name);

/* What a name is. An actor, a timer and a policy are in the drawings but have no block in the room. */
function kindOf(name) {
  const el = r.els.get(name);
  if (el) return el.kind === 'command' ? 'command' : 'view';
  if (r.events.has(name)) return 'event';
  if (r.workers.has(name) || r.model.workers.some((w) => w.name === name)) return 'worker'; // some are declared, but run by nothing
  if (r.model.policies.some((p) => p.trigger.schedule === name)) return 'timer';
  return r.model.policies.some((p) => p.name === name) ? 'policy' : 'actor';
}

/* Finds each line's number in the version that was last read, so the highlight stays on its lines while you type. */
function lineBefore(now, was) {
  const most = Math.min(now.length, was.length);
  let top = 0;
  while (top < most && now[top] === was[top]) top++;
  let end = 0;
  while (end < most - top && now[now.length - 1 - end] === was[was.length - 1 - end]) end++;
  return (i) => {
    if (i < top) return i + 1;
    return i >= now.length - end ? i + 1 + was.length - now.length : top + 1;
  };
}

let painted = []; // each line of the text as the HTML that is on the page
let inks = new Map(); // the same, by line, for as long as the names of the model are the same
let inksOf;

/* Replaces only the lines between the first and the last that changed. */
function paintText(now) {
  if (inksOf !== r) {
    inks = new Map();
    inksOf = r;
  }
  const rows = now.map((line) => {
    if (!inks.has(line)) inks.set(line, paint(line, r));
    return inks.get(line);
  });
  const most = Math.min(rows.length, painted.length);
  let top = 0;
  while (top < most && rows[top] === painted[top]) top++;
  let end = 0;
  while (end < most - top && rows[rows.length - 1 - end] === painted[painted.length - 1 - end]) end++;
  const old = [...$('mirror').children];
  const fresh = document.createElement('template');
  fresh.innerHTML = rows.slice(top, rows.length - end).map((html) => `<span class="row">${html}\n</span>`).join('');
  $('mirror').insertBefore(fresh.content, old[painted.length - end] || null);
  for (const row of old.slice(top, painted.length - end)) row.remove();
  painted = rows;
}

function drawText() {
  const now = $('text').value.split('\n');
  paintText(now);
  const before = lineBefore(now, r.text.split('\n'));
  const within = (ranges, n) => ranges.some(([from, to]) => from <= n && n <= to);
  const lit = linesOf(r, ui.chosen);
  const also = ui.also.flatMap((name) => linesOf(r, name));
  [...$('mirror').children].forEach((row, i) => {
    const n = before(i);
    const look = within(lit, n) ? 'row is-lit' : within(also, n) ? 'row is-also' : 'row';
    if (row.className !== look) row.className = look;
  });
  light($('editor'), ui.chosen);
}

/* ---------- the architecture's text ---------- */

const archProblems = () => problems($('arch-text').value);
const archError = () => archProblems().find((d) => d.severity === 'error');
const SEVERITY = { error: 'Error', warn: 'Warning', info: 'Note' };

/* One line as HTML, with the statement and the names of the model marked. */
function paintArch(line) {
  let out = '';
  let from = 0;
  for (const m of line.matchAll(/(\/\/.*$)|([A-Za-z_][\w-]*)/g)) {
    const [text, comment, word] = m;
    const look = comment ? 'c-soft' : r.events.has(word) ? 'c-event' : known(word) ? 'c-name' : '';
    const first = !comment && !line.slice(0, m.index).trim();
    out += esc(line.slice(from, m.index)) + (first ? `<b>${text}</b>` : look ? `<span class="${look}">${esc(text)}</span>` : text);
    from = m.index + text.length;
  }
  return out + esc(line.slice(from));
}

function drawArchText() {
  const found = archProblems();
  const wrong = found.filter((d) => d.severity === 'error').map((d) => d.source);
  const names = (line) => (line.replace(/\/\/.*$/, '').match(/[\w-]+/g) || []).includes(ui.chosen);
  $('arch-mirror').innerHTML = $('arch-text').value.split('\n').map((line, i) => {
    const look = wrong.some((s) => s.line <= i + 1 && i + 1 <= (s.endLine ?? s.line)) ? ' is-wrong' : names(line) ? ' is-lit' : '';
    return `<span class="row${look}">${paintArch(line)}\n</span>`;
  }).join('');

  const list = found.map(({ severity, message, source: { line } }) => `<button type="button" class="is-${severity}" data-line="${line ?? 1}"><b>${SEVERITY[severity]}${line ? `, line ${line}` : ''}</b> ${esc(message)}</button>`).join('') || '<p>No problems found.</p>';
  if ($('problems').dataset.list !== list) { // the same list again would take the focus from it, and be read out twice
    $('problems').innerHTML = list;
    $('problems').dataset.list = list;
  }
  const checks = found.filter((d) => d.severity !== 'info').length;
  const [dsl, archFile] = $('files').children;
  dsl.textContent = `${base}.dsl`;
  archFile.innerHTML = `${base}.arch${checks ? `<b>${checks} to check</b>` : ''}`;
}

/* Reads the text again. With an error in it, the drawing keeps what it had. */
function followArch() {
  clearTimeout(archTimer);
  writeArch($('arch-text').value);
  stale = true;
  draw();
}

/* Lets a control write in the text. What was typed goes in first, and a control can't write in text with an error. */
function change(edit) {
  clearTimeout(archTimer);
  if (writeArch($('arch-text').value) && !archError()) {
    edit();
    $('arch-text').value = archText();
  }
  stale = true;
  draw();
}

function rowIntoView(row) {
  if (!row) return;
  const pane = $('arch-pane');
  const p = pane.getBoundingClientRect();
  const { top, bottom } = row.getBoundingClientRect();
  if (top < p.top || bottom > p.bottom) pane.scrollTop += top - p.top - p.height / 3;
}

/* Opens the text with one line selected. */
function goToLine(n) {
  showText(true, 'arch');
  const lines = $('arch-text').value.split('\n');
  const start = lines.slice(0, n - 1).reduce((sum, line) => sum + line.length + 1, 0);
  $('arch-text').focus({ preventScroll: true });
  $('arch-text').setSelectionRange(start, start + (lines[n - 1]?.length ?? 0));
  rowIntoView($('arch-mirror').children[n - 1]);
}

$('arch-text').addEventListener('input', () => {
  if (!r) return;
  drawArchText();
  clearTimeout(archTimer);
  archTimer = setTimeout(followArch, PAUSE);
});

/* A name of the model is the same selection here as anywhere else. */
function atArchCaret() {
  const { value, selectionStart, selectionEnd } = $('arch-text');
  if (!r || selectionStart !== selectionEnd) return;
  const word = /[\w-]*$/.exec(value.slice(0, selectionStart))[0] + /^[\w-]*/.exec(value.slice(selectionStart))[0];
  if (word !== ui.chosen || ui.also.length) choose(word, 'arch');
}
$('arch-text').addEventListener('click', atArchCaret);
$('arch-text').addEventListener('keyup', (ev) => { if (/^(Arrow|Page|Home|End)/.test(ev.key)) atArchCaret(); });

$('problems').addEventListener('click', (ev) => {
  const line = ev.target.closest('[data-line]')?.dataset.line;
  if (line) goToLine(Number(line));
});

$('lines').addEventListener('toggle', () => {
  if (!$('lines').open || !r) return;
  $('examples').innerHTML = examples().map(([title, lines]) => `<h3>${title}</h3>${lines.map(([code, note]) => `<button type="button" data-add="${esc(code)}"><code>${esc(code)}</code><span>${esc(note)}</span></button>`).join('')}`).join('');
});
$('examples').addEventListener('click', (ev) => {
  const line = ev.target.closest('[data-add]')?.dataset.add;
  if (!line) return;
  const text = $('arch-text').value;
  const before = text && !text.endsWith('\n') ? `${text}\n` : text;
  $('arch-text').value = `${before}${line}\n`;
  $('lines').open = false;
  followArch();
  goToLine(before.split('\n').length);
});

/* The name a box on eventline's board selects. A repeat stands for its original, and a named policy for its worker. */
function nameOf(box) {
  const { id, kind, label } = box.dataset;
  if (/^(actor|external|timer)$/.test(kind)) return label;
  const [, what, name] = /^(?:rep:\d+:)?(\w+):(.*)$/.exec(id) || [];
  if (what !== 'policy') return name;
  return r.model.policies.find((p) => p.name === name)?.rules.find((rule) => rule.worker)?.worker || name;
}

/* ---------- the controls of each drawing ---------- */

const pick = (key, label, options, now, off = false) => `<div class="pick" role="group" aria-label="${label}">${options.map(([value, words]) => `<button type="button" data-tune="${key}" data-value="${esc(value)}" aria-pressed="${value === now}"${off ? ' disabled' : ''}>${esc(words)}</button>`).join('')}</div>`;
const toggle = (key, words) => `<button type="button" data-tune="${key}" aria-pressed="${ui[key]}">${words}</button>`;

const archControls = () => styles().map(([key, label, options]) => pick(key, label, options, styleNow()[key], Boolean(archError()))).join('') + toggle('animate', 'Animate');

function screenControls() {
  const level = pick('level', 'Level of detail', [['wire', 'Wireframe'], ['design', 'Full design']], ui.level);
  const identity = ui.level === 'design' ? pick('identity', 'Identity', [['tokens', 'tokens.json'], ['plain', 'Plain default']], ui.identity) : '';
  if (!ui.screen) return level + identity;
  return level + identity + toggle('phone', 'Phone width') + pick('state', 'State of the screen', statesOf(part, ui.screen).map((s) => [s.id, s.label]), ui.state);
}

/* Draws the controls again, and keeps the focus on the one that was pressed. */
function putControls(html) {
  const at = $('tune').contains(document.activeElement) ? document.activeElement.dataset : null;
  $('tune').innerHTML = html;
  if (at) [...$('tune').querySelectorAll('button')].find((b) => b.dataset.tune === at.tune && b.dataset.value === at.value)?.focus();
}

$('tune').addEventListener('click', (ev) => {
  const { tune, value } = ev.target.closest('button')?.dataset || {};
  if (!tune) return;
  if (tune in PLAIN) {
    arch.reset(); // another style is another drawing
    change(() => restyle(tune, value));
    return;
  }
  ui[tune] = value ?? !ui[tune];
  drawView();
});

/* Every screen, small. */
function allScreens(look) {
  return `<div class="all">${part.screens.screens.map((s) => {
    const suggested = s.parts.every((id) => !part.screens.els[id].screen);
    return `<figure class="thumb${suggested ? ' is-suggested' : ''}"><figcaption><button type="button" data-screen="${esc(s.id)}">${esc(s.id)}</button> <span>${esc(s.actor)}</span>${suggested ? ' <em>Suggested</em>' : ''}</figcaption><div class="sheet" inert>${screenHtml(part, s.id, look)}</div></figure>`;
  }).join('')}</div>`;
}

/* The working drawing of the side you face, from each part's own renderer. */
function drawFull() {
  $('full').hidden = false;
  $('full').classList.toggle('is-away', away);
  room.inert = ui.open;
  if (!ui.open) return;
  const s = SIDES[ui.stand];
  $('full').className = `pane sheetover ${s.look}${away ? ' is-away' : ''}`;
  $('full-h').textContent = s.name;
  $('full-say').textContent = s.asks;
  const map = ui.area === null;
  putWhere();
  $('tabs').hidden = map || ui.stand !== 'screens';
  $('legend').hidden = map || ui.stand !== 'arch';
  $('tune').hidden = map || ui.stand === 'model';
  $('drawing').classList.toggle('is-map', map);
  $('drawing').classList.toggle('is-fit', ui.fit && ui.stand === 'model' && !map);
  if (map) $('drawing').innerHTML = mapHtml(r);
  else if (ui.stand === 'model') {
    $('drawing').innerHTML = part.board;
    const svg = $('drawing').querySelector('svg');
    svg.style.maxHeight = `${svg.viewBox.baseVal.height * 1.25}px`; // fitting never blows up a small model
    for (const box of $('drawing').querySelectorAll('.nd[data-id]')) {
      const name = nameOf(box);
      if (known(name)) box.dataset.el = name;
    }
  } else if (ui.stand === 'arch') {
    putControls(archControls());
    try {
      $('drawing').innerHTML = archSvg(ui.animate, ui.chosen, known, ui.area ? { here: (name) => owns(part, name), elsewhere: (name) => owns(r, name) && !owns(part, name) } : null);
      arch.place();
    } catch (err) {
      $('drawing').innerHTML = `<p class="nothing">archline can't draw this model. ${esc(err.message)}</p>`;
    }
  } else {
    const all = part.screens.screens;
    if (!all.length || (ui.screen !== '' && !all.some((x) => x.id === ui.screen))) ui.screen = (screenWith(part, ui.chosen) || all[0])?.id;
    if (!ui.screen || !statesOf(part, ui.screen).some((s) => s.id === ui.state)) ui.state = 'normal';
    putControls(all.length ? screenControls() : '');
    const look = { level: ui.level, theme: ui.identity === 'tokens', state: ui.state };
    $('tabs').innerHTML = (all.length ? `<button type="button" data-screen="" aria-pressed="${ui.screen === ''}">All screens</button>` : '') + all.map((x) => `<button type="button" data-screen="${esc(x.id)}" aria-pressed="${x.id === ui.screen}">${esc(x.id)}</button>`).join('');
    if (ui.screen) $('drawing').innerHTML = `<div class="sheet${ui.phone ? ' is-phone' : ''}">${screenHtml(part, ui.screen, look)}</div>`;
    else $('drawing').innerHTML = all.length ? allScreens(look) : '<p class="nothing">The model names nothing for people to see yet.</p>';
  }
  light($('drawing'), ui.chosen);
}

function drawAround() {
  view.classList.toggle('no-arch', !ui.on.arch);
  view.classList.toggle('no-screens', !ui.on.screens);
  if (!ui.open && stale) {
    lay(room, plan, part, caches());
    stale = false;
  }
  if (!stale) mark(room, plan, ui.chosen);
  $('told').innerHTML = ui.chosen ? `<b>${esc(ui.chosen)}</b><span>${KINDS[kindOf(ui.chosen)]}</span>` : ui.area === null ? `${areasOf(r).length} contexts. Open one, or find a name.` : 'Select a name to see its three sides.';
  $('sides').innerHTML = Object.keys(SIDES).map(sideHtml).join('');
  $('ways').hidden = false;
  for (const w of $('ways').querySelectorAll('[data-way]')) w.setAttribute('aria-pressed', String((w.dataset.way === 'drawing') === ui.open));
  for (const z of document.querySelectorAll('.zoom')) z.hidden = ui.open && (ui.stand !== 'arch' || ui.area === null);
  $('fit').hidden = !ui.open || ui.stand === 'screens' || ui.area === null;
  // On the model it stays on until it is pressed again; the architecture has zoom buttons to get back with.
  if (ui.stand === 'model') $('fit').setAttribute('aria-pressed', String(ui.fit));
  else $('fit').removeAttribute('aria-pressed');
  $('files').children[1].hidden = !ui.on.arch;
  const wrong = ui.stand === 'arch' && archError();
  const late = behind || (wrong ? `Behind: showing the last architecture text without an error. ${wrong.source.line ? `Line ${wrong.source.line}: ` : ''}${wrong.message}` : '');
  $('state').hidden = !late;
  $('state').textContent = late;
}

/* Everything but the text, which stays the same when only the view changes. */
function drawView() {
  drawAround();
  drawFull();
  kick();
}

function draw() {
  drawText();
  drawArchText();
  drawView();
}

/* ---------- one context at a time ---------- */

const NOWHERE = { blocks: new Map(), pages: [], hx: 460, hy: 460, hz: 460 }; // the overview has no blocks

/* The name that took the place of one that is gone, when one was only retyped. */
function retyped(was, name) {
  const kind = was?.blocks.get(name)?.kind;
  if (!kind) return null;
  const missing = (a, b) => [...a.blocks.values()].filter((x) => x.kind === kind && !b.blocks.has(x.id)).map((x) => x.id);
  return missing(plan, was)[missing(was, plan).indexOf(name)] || null;
}

/* Works out which part of the model to draw. `was` is the version before this one, to follow a context whose name was retyped. */
function narrowDown(was) {
  const areas = areasOf(r);
  if (ui.area && !areas.includes(ui.area)) {
    const before = was ? areasOf(was) : [];
    ui.area = before.length === areas.length ? areas[before.indexOf(ui.area)] : undefined;
  }
  if (ui.area === undefined || (ui.area === null && areas.length < 2)) ui.area = firstArea(r);
  const old = plan;
  part = ui.area ? read(r.text, ui.area) : r;
  plan = ui.area === null ? NOWHERE : layout(part);
  stale = true;
  if (ui.area === null) ui.chosen = null;
  else if (ui.chosen && !known(ui.chosen)) ui.chosen = retyped(old, ui.chosen);
}

/* Goes to a context, to the overview (null) or to the whole model (''). What was selected stays selected if it is there. */
function enter(area) {
  ui.area = area;
  ui.also = [];
  ui.screen = null;
  ui.zoom = 1;
  if (ui.chosen && area !== null && !(area === '' ? r : read(r.text, area)).knows(ui.chosen)) ui.chosen = null;
  narrowDown();
  arch.reset();
  $('drawing').scrollTo(0, 0);
}

/* The same, asked for by its name, so the text goes to it too. */
function openArea(area) {
  enter(area);
  draw();
  if (ui.chosen) {
    if (ui.open) showChosen();
    return;
  }
  const line = area && r.model.contexts.find((c) => c.name === area)?.line;
  const row = line && $('mirror').children[line - 1];
  if (row) $('editor').scrollTop += row.getBoundingClientRect().top - $('editor').getBoundingClientRect().top - 16;
}

/* The row above the drawing: which context, a name to find, and the contexts beside this one. */
function putWhere() {
  const put = (el, html) => { // the same again would close an open list
    if (el.dataset.html === html) return;
    el.innerHTML = html;
    el.dataset.html = html;
  };
  const areas = areasOf(r);
  $('areas').hidden = areas.length < 2;
  put($('area'), `<option value="overview">Overview</option>${areas.map((a) => `<option value="in:${esc(a)}">${esc(areaName(a))}</option>`).join('')}<option value="in:">Everything</option>`);
  $('area').value = ui.area === null ? 'overview' : `in:${ui.area}`;
  const ties = ui.area ? tiesOf(r).get(ui.area) : null;
  const list = (words, set) => (set?.size ? `<span>${words}</span>${[...set].map((a) => `<button type="button" data-area="${esc(a)}">${esc(areaName(a))}</button>`).join('')}` : '');
  put($('near'), list('Uses events from', ties?.from) + list('Used by', ties?.to));
}

$('area').addEventListener('change', () => {
  const { value } = $('area');
  openArea(value === 'overview' ? null : value.slice(3));
});
$('near').addEventListener('click', (ev) => {
  const area = ev.target.closest('[data-area]')?.dataset.area;
  if (!area) return;
  openArea(area);
  $('area').focus();
});

/* The names with those letters in them, first the ones that start with them. */
function matches(asked) {
  const small = asked.toLowerCase();
  const starts = (name) => name.toLowerCase().startsWith(small);
  const found = r.names.filter((name) => name.toLowerCase().includes(small));
  return [...found.filter(starts), ...found.filter((name) => !starts(name))];
}

/* The list under the field. It is our own, because picking from a browser's <datalist> sends a keydown without a key,
   which breaks scripts that listen for shortcuts, such as the one Dyad's preview adds. */
function listNames(names) {
  $('names').innerHTML = names.map((name, i) => `<div role="option" id="name-${i}" aria-selected="false">${esc(name)}</div>`).join('');
  $('names').hidden = !names.length;
  $('find').setAttribute('aria-expanded', String(names.length > 0));
  $('find').removeAttribute('aria-activedescendant');
}

/* Selects the name that was asked for, or else the first that has those letters in it. */
function find(asked = $('find').value.trim()) {
  listNames([]);
  if (!asked || !r) return;
  const name = known(asked) ? asked : matches(asked)[0];
  if (!name) {
    $('told').textContent = `No name has “${asked}” in it.`;
    return;
  }
  choose(name);
  $('find').value = name;
  $('find').select();
}
$('where').addEventListener('submit', (ev) => {
  ev.preventDefault();
  find($('names').querySelector('[aria-selected="true"]')?.textContent);
});
$('find').addEventListener('input', () => {
  const asked = $('find').value.trim();
  listNames(asked && r ? matches(asked).slice(0, 8) : []);
});
$('find').addEventListener('keydown', (ev) => {
  const rows = [...$('names').children];
  if (!rows.length) return;
  if (ev.key === 'Escape') {
    ev.preventDefault(); // the first press only closes the list
    listNames([]);
  }
  if (ev.key !== 'ArrowDown' && ev.key !== 'ArrowUp') return;
  ev.preventDefault();
  const now = rows.findIndex((row) => row.getAttribute('aria-selected') === 'true');
  const next = ev.key === 'ArrowDown' ? (now + 1) % rows.length : (now <= 0 ? rows.length : now) - 1;
  rows.forEach((row, i) => row.setAttribute('aria-selected', String(i === next)));
  $('find').setAttribute('aria-activedescendant', rows[next].id);
});
$('find').addEventListener('blur', () => listNames([]));
$('names').addEventListener('mousedown', (ev) => ev.preventDefault()); // keeps the field focused, and the list open
$('names').addEventListener('click', (ev) => {
  const row = ev.target.closest('[role="option"]');
  if (row) find(row.textContent);
});

/* ---------- moving around ---------- */

function showChosen() {
  if (ui.stand === 'arch') arch.show();
  else if (ui.chosen) reveal($('drawing'), ui.chosen);
}

/* Scrolls the text to the selected name, and then far enough to see the whole block it is in. */
function showLines() {
  const pane = $('editor');
  reveal(pane, ui.chosen);
  let first = pane.querySelector('.is-lit:has(.is-on)') || pane.querySelector('.is-lit');
  if (!first) return;
  let last = first;
  while (first.previousElementSibling?.classList.contains('is-lit')) first = first.previousElementSibling;
  while (last.nextElementSibling?.classList.contains('is-lit')) last = last.nextElementSibling;
  const p = pane.getBoundingClientRect();
  const { top } = first.getBoundingClientRect();
  if (top < p.top || last.getBoundingClientRect().bottom > p.bottom) pane.scrollTop += top - p.top - p.height / 5;
}

function choose(id, from, also = []) {
  if (!known(id)) return;
  ui.chosen = id;
  ui.also = also;
  // A name that isn't drawn here is shown in its own context.
  const home = ui.area === '' || (ui.area && part.knows(id)) ? undefined : homeOf(r, id);
  if (home !== undefined) enter(home);
  if (ui.stand === 'screens') ui.screen = screenWith(part, id)?.id || ui.screen;
  draw();
  if (from !== 'editor') showLines();
  if (from !== 'arch') rowIntoView($('arch-mirror').querySelector('.is-lit'));
  if (ui.open) showChosen();
}

/* Shows a side, or in the room, goes back to the corner. A blank side is added first. */
function stand(side) {
  if (side) {
    ui.on[side] = true;
    ui.last = side;
  }
  ui.stand = side;
  ui.zoom = 1;
  ui.screen = null;
  arch.reset();
  if (ui.open) $('drawing').scrollTo(0, 0); // otherwise it is fading, and would jump
  drawView();
  if (ui.open) showChosen();
}

/* Reads the text again. When it can't be read, everything keeps what it had and says so. */
function follow() {
  let next;
  try {
    next = read($('text').value);
    behind = '';
  } catch (err) {
    behind = `Behind: showing the last version that could be read. ${err.message}`;
  }
  if (next) {
    const was = r;
    r = next;
    followModel(r.text);
    writeArch($('arch-text').value); // a line that was wrong can be right with this model
    narrowDown(was);
  }
  const { scrollTop, scrollLeft } = $('drawing');
  draw();
  if (ui.stand !== 'arch') $('drawing').scrollTo(scrollLeft, scrollTop);
}

$('text').addEventListener('input', () => {
  if (!r) return;
  drawText();
  clearTimeout(timer);
  timer = setTimeout(follow, PAUSE);
});

function atCaret() {
  if (!r || behind) return;
  const { value, selectionStart } = $('text');
  const left = value.slice(0, selectionStart);
  const n = left.split('\n').length;
  const inside = (e) => e.line <= n && n <= e.endLine;
  // An event's name selects the event, and anywhere else the block it is in, as in eventline.
  const word = /[\w-]*$/.exec(left)[0] + /^[\w-]*/.exec(value.slice(selectionStart))[0];
  const id = r.events.has(word) ? word
    : [...r.els].find(([, e]) => inside(e))?.[0] || r.model.policies.find(inside)?.rules.find((rule) => rule.worker)?.worker || r.model.actors.find((a) => a.line === n)?.name;
  if (id && (id !== ui.chosen || ui.also.length)) choose(id, 'editor');
}
$('text').addEventListener('click', atCaret);
$('text').addEventListener('keyup', (ev) => { if (/^(Arrow|Page|Home|End)/.test(ev.key)) atCaret(); });

$('sides').addEventListener('click', (ev) => {
  const { side, hide, forget, cache, line } = ev.target.closest('button')?.dataset || {};
  if (side) {
    stand(ui.stand === side && !ui.open ? null : side);
    $('sides').querySelector(`[data-side="${side}"]`).focus();
  } else if (hide) {
    ui.on[hide] = false;
    if (hide === file) showText(!$('work').classList.contains('is-textless'), 'dsl'); // its text goes with it
    if (ui.stand === hide) stand(ui.open ? 'model' : null);
    else draw();
    $('sides').querySelector(`[data-side="${hide}"]`).focus();
  } else if (forget) {
    $('arch-text').value = $('arch-text').value.split('\n').toSpliced(Number(forget) - 1, 1).join('\n');
    followArch();
    $('sides').querySelector('[data-side="arch"]').focus();
  } else if (cache !== undefined) {
    change(() => toggleCache(ui.chosen));
    $('sides').querySelector('[data-cache]')?.focus();
  } else if (line) goToLine(Number(line));
});
$('ways').addEventListener('click', (ev) => {
  const way = ev.target.closest('[data-way]')?.dataset.way;
  if (!way) return;
  if (way === 'room' && ui.area === null) enter(areasOf(r)[0]); // the overview has no room
  if (way === 'room' && ui.open) leave(ui.stand);
  ui.open = way === 'drawing';
  stand(ui.open ? (ui.on[ui.last] ? ui.last : 'model') : null);
});
$('fold').addEventListener('click', () => {
  const folded = $('under').classList.toggle('is-folded');
  $('fold').setAttribute('aria-expanded', String(!folded));
});

/* ---------- the text: shown or hidden, and its width ---------- */

function showText(on, which = file) {
  file = which;
  $('work').classList.toggle('is-textless', !on);
  $('editor').hidden = !on || file !== 'dsl';
  $('arch-editor').hidden = !on || file !== 'arch';
  $('split').hidden = !on;
  $('hide').textContent = on ? 'Hide DSL' : 'Show DSL';
  for (const b of $('files').children) b.setAttribute('aria-pressed', String(b.dataset.file === file));
  if (!on || !r || !ui.chosen) return;
  // Hiding it lost where it was scrolled to.
  if (file === 'dsl') showLines();
  else rowIntoView($('arch-mirror').querySelector('.is-lit'));
}
$('hide').addEventListener('click', () => showText($('work').classList.contains('is-textless')));
document.querySelector('.skip').addEventListener('click', () => showText(true, 'dsl'));

/* Opening the architecture's text also brings up its drawing, so you can see what a line does. */
$('files').addEventListener('click', (ev) => {
  const which = ev.target.closest('[data-file]')?.dataset.file;
  if (!which || !r) return;
  showText(true, which);
  if (which === 'arch' && ui.open && ui.stand !== 'arch') stand('arch');
  if (narrow.matches) $(which === 'arch' ? 'arch-editor' : 'editor').scrollIntoView();
});

/* Asks for a share of the window, then keeps what the limits in app.css allowed. */
function split(percent) {
  const share = () => (document.querySelector('.top').offsetWidth / $('work').offsetWidth) * 100; // as wide as either text
  if (percent === null) $('work').style.removeProperty('--split');
  else {
    $('work').style.setProperty('--split', `${clamp(percent, 0, 100)}%`);
    $('work').style.setProperty('--split', `${share()}%`);
  }
  $('split').setAttribute('aria-valuenow', String(Math.round(share())));
}
$('split').addEventListener('pointerdown', (ev) => {
  if (ev.button) return;
  $('split').setPointerCapture(ev.pointerId);
  $('split').classList.add('is-held');
});
$('split').addEventListener('pointermove', (ev) => {
  if ($('split').hasPointerCapture(ev.pointerId)) split((ev.clientX / $('work').offsetWidth) * 100);
});
$('split').addEventListener('lostpointercapture', () => $('split').classList.remove('is-held'));
$('split').addEventListener('dblclick', () => split(null));
$('split').addEventListener('keydown', (ev) => {
  const at = Number($('split').getAttribute('aria-valuenow'));
  const to = { ArrowLeft: at - 2, ArrowRight: at + 2, Home: 0, End: 100 }[ev.key];
  if (to === undefined) return;
  ev.preventDefault();
  split(to);
});

view.addEventListener('click', (ev) => {
  const by = ev.target.closest('[data-zoom]')?.dataset.zoom;
  if (!by) return;
  if (ui.open) arch.zoomBy(Number(by));
  else zoomBy(Number(by));
});
$('fit').addEventListener('click', () => {
  if (ui.stand === 'arch') {
    arch.fit();
    return;
  }
  ui.fit = !ui.fit;
  drawView();
  showChosen();
});
view.addEventListener('wheel', (ev) => {
  if (narrow.matches && !ev.ctrlKey) return; // there, the wheel scrolls the page
  ev.preventDefault();
  zoomBy(Math.exp(-ev.deltaY * 0.0015));
}, { passive: false });

$('tabs').addEventListener('click', (ev) => {
  const id = ev.target.closest('[data-screen]')?.dataset.screen;
  if (id === undefined) return;
  ui.screen = id;
  draw();
  $('tabs').querySelector('[aria-pressed="true"]')?.focus();
});
/* A part of the architecture can stand for several names. Pressing it lights the lines of all of one kind,
   and pressing it again goes on to the next name. */
function press(box) {
  const all = box.dataset.names.split('\n');
  const id = all[(all.indexOf(ui.chosen) + 1) % all.length];
  choose(id, 'drawing', all.filter((name) => name !== id && kindOf(name) === kindOf(id)));
}
$('drawing').addEventListener('click', (ev) => {
  const area = ev.target.closest('[data-area]')?.dataset.area;
  if (area) {
    openArea(area);
    $('area').focus();
    return;
  }
  const box = ev.target.closest('.al-node');
  if (box) {
    if (box.dataset.names) press(box);
    return;
  }
  const small = ev.target.closest('[data-screen]')?.dataset.screen;
  const to = small || ev.target.closest('[data-go]')?.dataset.go;
  if (to) {
    ui.screen = to;
    draw();
    if (small) $('tabs').querySelector('[aria-pressed="true"]')?.focus();
    return;
  }
  const name = ev.target.closest('[data-el]')?.dataset.el;
  if (!name) return;
  if (name !== ui.chosen || ui.also.length) choose(name);
  else showLines(); // drawing it again would take the focus from a field on a screen
});
$('drawing').addEventListener('keydown', (ev) => {
  const box = ev.target.closest('.al-node[data-names]');
  if (!box || (ev.key !== 'Enter' && ev.key !== ' ')) return;
  ev.preventDefault();
  press(box);
  $('drawing').querySelector(`[data-node="${CSS.escape(box.dataset.node)}"]`)?.focus({ preventScroll: true });
});
$('drawing').addEventListener('submit', (ev) => ev.preventDefault());

function openExample(name, text, chosen) {
  clearTimeout(timer);
  clearTimeout(archTimer);
  ui = { ...fresh(), chosen };
  base = name;
  newDocument();
  $('project').textContent = name;
  $('saved').hidden = true;
  $('reset').textContent = chosen ? 'Start again' : 'Back to billing';
  $('big').hidden = !chosen;
  $('find').value = '';
  $('text').value = text;
  $('arch-text').value = archText();
  showText(!$('work').classList.contains('is-textless'), 'dsl');
  $('editor').scrollTo(0, 0);
  $('drawing').scrollTo(0, 0);
  arch.reset();
  follow();
  if (chosen) choose(chosen);
}
$('reset').addEventListener('click', () => {
  if (example) openExample('billing', example, 'refundInvoice');
});
$('big').addEventListener('click', () => {
  if (!example) return;
  openExample('shop', largeText(), null);
  $('reset').focus();
});

/* ---------- starting ---------- */

/* The model in a #play= link, in eventline's own form: the base64url of the text. */
function linked() {
  const text = /^#play=([\w-]+)/.exec(location.hash)?.[1];
  if (!text) return '';
  return new TextDecoder().decode(Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)));
}

Promise.all([start(), loadArchline()]).then(([text]) => {
  example = text;
  const own = linked();
  $('text').value = own || text;
  r = read($('text').value);
  followModel(r.text);
  $('arch-text').value = archText();
  if (own) {
    base = 'model';
    $('project').textContent = r.model.system?.name || 'Untitled';
    $('saved').hidden = false;
    $('reset').textContent = 'Back to billing';
    ui.chosen = [...r.els.keys()][0] || null;
  }
  build(room);
  narrowDown();
  draw();
  kick = camera(view, room, place, { after: arrive, press: choose, pace: 10 });
  if (ui.chosen) {
    showLines();
    reveal($('drawing'), ui.chosen);
  }
  setTimeout(() => view.classList.add('is-live'), 1700); // once the first blocks have dropped in
}).catch((err) => { $('told').textContent = `The mock could not start (${err.message}).`; });

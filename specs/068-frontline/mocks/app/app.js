import { checks, commandsOn, esc, human, isSuggested, load, partsOn, screenHtml, statesOf } from '../render.js';
import { sourceHtml } from '../source.js';

const $ = (id) => document.getElementById(id);
// The devices a screen can be judged on, in CSS pixels, and how wide its thumbnail is.
const SIZES = {
  desktop: { w: 1280, h: 800, thumb: 432 },
  tablet: { w: 820, h: 1180, thumb: 272 },
  phone: { w: 390, h: 844, thumb: 208 },
};
const stacked = matchMedia('(max-width: 1150px)'); // app.css stacks the panels here, and the page scrolls instead of the stage
const asked = new URLSearchParams(location.search);
const ui = {
  model: asked.get('model') === 'billing' ? 'billing' : 'tool-library',
  screen: asked.get('screen'),
  level: asked.get('level') === 'design' ? 'design' : 'wire',
  identity: 'tokens',
  state: asked.get('state') || 'normal',
  size: Object.hasOwn(SIZES, asked.get('size') || '') ? asked.get('size') : 'desktop',
  full: false,
  play: -1,
  lit: null,
};
const loaded = {};
const added = [];
let m;

/* Replaces a region's content and keeps the focus on the control that had it. */
function put(el, html) {
  const key = el.contains(document.activeElement) && document.activeElement.dataset.key;
  el.innerHTML = html;
  if (key) el.querySelector(`[data-key="${CSS.escape(key)}"]`)?.focus({ preventScroll: true });
}

const screenOf = (id) => m.screens.find((s) => s.id === id);
const gapsNow = () => checks(m).filter((c) => !c.ok);
const say = (text) => { $('say').textContent = text; };
const look = (extra) => ({ level: ui.level, theme: ui.identity === 'tokens', ...extra });

function light(id) {
  ui.lit = id;
  for (const el of document.querySelectorAll('.is-lit')) el.classList.remove('is-lit');
  if (!id) return;
  for (const el of document.querySelectorAll(`#board .one [data-el="${id}"], #source [data-el="${id}"]`)) el.classList.add('is-lit');
}

/* ---------- drawing ---------- */

function drawTabs() {
  const gaps = gapsNow();
  const tab = (id, text, count) => `<button type="button" data-screen="${id}" data-key="tab-${id}" aria-pressed="${(ui.screen || '') === id}">${text}${count ? `<sup>${count}<span class="sr"> gaps</span></sup>` : ''}</button>`;
  put($('tabs'), tab('', 'All screens', 0) + m.screens.filter((s) => partsOn(m, s).length).map((s) => tab(s.id, s.id, gaps.filter((g) => g.screen === s.id).length)).join(''));
}

function drawBar() {
  if (ui.play >= 0) return put($('bar'), playBar());
  if (!ui.screen) {
    return put($('bar'), `<span>${m.screens.length} screens for ${new Set(m.screens.map((s) => s.actor)).size} kinds of people. Open one to see its states.</span>`);
  }
  const gaps = gapsNow();
  const states = statesOf(m, screenOf(ui.screen)).map((s) => {
    const [kind, name] = s.id.split(':');
    const gap = gaps.some((g) => (kind === 'reject' && g.code === name) || (kind === 'empty' && g.kind === 'empty' && g.el === name));
    return `<button type="button" class="state${gap ? ' is-gap' : ''}" data-state="${s.id}" data-key="st-${s.id}" aria-pressed="${ui.state === s.id}">${s.label}</button>`;
  }).join('');
  put($('bar'), `<span>State</span>${states}`);
}

function playBar() {
  const { steps, stops, name } = m.flow;
  const stop = stops[ui.play];
  const at = stop ? steps.indexOf(stop.press) : steps.length;
  const list = steps.map((s, i) => `<li class="${i < at ? 'is-done' : i === at ? 'is-now' : ''}"${i === at ? ' aria-current="step"' : ''}>${s}</li>`).join('');
  const cue = stop
    ? `You are the ${m.els[stop.press].actor} on ${stop.screen}. Press <b>${ui.level === 'wire' ? stop.press : human(stop.press)}</b>.`
    : `${name} is complete: ${steps.length} steps, ${new Set(stops.map((s) => s.screen)).size} screens, ${new Set(stops.map((s) => m.els[s.press].actor)).size} people.`;
  return `<ol class="steps">${list}</ol><span class="cue">${cue}</span>
    <button type="button" class="btn" data-play="0" data-key="restart">Restart</button><button type="button" class="btn" data-play="-1" data-key="exit">Exit</button>`;
}

/* Draws every screen at its device's size, then scales it down to the room there is. It is never scaled up. */
function fit() {
  const { w, h, thumb } = SIZES[ui.size];
  const board = $('board');
  const set = (name, value) => board.style.setProperty(name, value);
  set('--w', `${w}px`);
  set('--h', `${h}px`);
  const one = board.querySelector('.one');
  if (!one) {
    const width = Math.min(thumb, board.clientWidth);
    set('--thumb', `${width}px`);
    set('--s', (width - 2) / w);
    return;
  }
  if (ui.full) return;
  const stage = $('stage');
  const above = one.getBoundingClientRect().top - stage.getBoundingClientRect().top + stage.scrollTop;
  const tall = stacked.matches ? innerHeight - 100 : stage.clientHeight - above - 40;
  const s = Math.min(1, (board.clientWidth - 42) / w, Math.max(0.5, tall / h)); // 42: the guides and the border
  set('--s', s);
  const view = one.querySelector('.view');
  $('scale').textContent = `${w} × ${h}${s < 1 ? ` at ${Math.round(s * 100)}%` : ''}${view.scrollHeight > view.clientHeight + 1 ? ', scroll it to see the rest' : ''}`;
}

let drawn = '';
function drawBoard() {
  if (!ui.screen) {
    const gaps = gapsNow();
    return put($('board'), `<div class="all">${m.screens.filter((s) => partsOn(m, s).length).map((s) => {
      const count = gaps.filter((g) => g.screen === s.id).length;
      return `<figure class="thumb${isSuggested(m, s) ? ' is-suggested' : ''}"><figcaption class="cap"><button type="button" class="open" data-screen="${s.id}" data-key="open-${s.id}">${s.id}</button><span>${s.actor}</span>${isSuggested(m, s) ? '<em>Suggested</em>' : count ? `<em>${count} ${count === 1 ? 'gap' : 'gaps'}</em>` : ''}</figcaption>
        <div class="sheet" inert><div class="view">${screenHtml(m, s.id, look())}</div></div></figure>`;
    }).join('')}</div>`);
  }
  const s = screenOf(ui.screen);
  const stop = ui.play >= 0 && m.flow.stops[ui.play];
  const o = look({ state: ui.state, stage: ui.play < 0 ? 1 : ui.play, press: stop?.press });
  const now = `${ui.model} ${s.id} ${ui.size} ${ui.full}`;
  const scrolled = now === drawn ? $('board').querySelector('.view')?.scrollTop : 0;
  drawn = now;
  put($('board'), `<div class="cap"><b>${s.id}</b><span>${s.actor} sees this</span><span id="scale"></span>${isSuggested(m, s) ? '<em>Suggested: no line in the model names this screen yet</em>' : ''}</div>
    <div class="one guides"><div class="sheet"><div class="view" tabindex="0" role="region" aria-label="${s.id}" data-key="view">${screenHtml(m, s.id, o)}</div></div>${ui.full ? '<button type="button" class="btn btn--ink leave" data-leave data-key="leave">Exit full screen</button>' : ''}</div>`);
  $('board').querySelector('.view').scrollTop = scrolled || 0;
}

const WORDS = {
  command: (c) => [`No screen offers ${c.el}`, `${m.els[c.el].actor} starts it`],
  readmodel: (c) => [`No screen shows ${c.el}`, 'or no person needs to see it'],
  message: (c) => [`${c.code} has no message`, `${c.el} can refuse with it on ${c.screen}`],
  empty: (c) => [`${c.el} has no empty state`, `a list on ${c.screen}`],
  stale: (c) => [`${c.stale.name} is not in the model`, `${c.screen} still has a button for it`],
};

function fixes(c) {
  const fix = (name, text) => `<button type="button" class="btn" data-fix="${name}" data-el="${c.el}" data-key="${name}-${c.el}">${text}</button>`;
  if (c.kind === 'command') return `<div class="fixes">${fix('add', `Put it on ${c.screen}`)}</div>`;
  if (c.kind === 'readmodel') return `<div class="fixes">${fix('add', `Put it on ${c.screen}`)}${fix('projection', 'No one reads it')}</div>`;
  if (c.kind === 'stale') return `<div class="fixes">${fix('stale', 'Remove the button')}</div>`;
  const name = c.code || c.el;
  return `<form data-save="${c.kind}" data-name="${name}"><label>${c.kind === 'message' ? 'Message people see' : 'What the empty list says'}<input name="text" required autocomplete="off" data-key="in-${name}"></label><button class="btn" type="submit">Save</button></form>`;
}

function drawCover() {
  const all = checks(m);
  const gaps = all.filter((c) => !c.ok);
  const items = gaps.map((c) => {
    const [title, why] = WORDS[c.kind](c);
    return `<li><button type="button" class="find" data-find="${all.indexOf(c)}" data-key="find-${c.kind}-${c.code || c.el}">${esc(title)}<span>Line ${c.line}: ${esc(why)}</span></button>${fixes(c)}</li>`;
  }).join('');
  put($('cover'), `<h2>${gaps.length ? `${gaps.length} ${gaps.length === 1 ? 'gap' : 'gaps'}` : 'Everything is covered'}</h2>
    <div class="cells" aria-hidden="true">${all.map((c) => `<i${c.ok ? '' : ' class="is-gap"'}></i>`).join('')}</div>
    <p>${all.length - gaps.length} of ${all.length} checks pass.</p><ul>${items}</ul>`);
}

function draw() {
  const playing = ui.play >= 0;
  $('work').classList.toggle('is-playing', playing);
  $('work').classList.toggle('is-full', ui.full);
  for (const el of document.querySelectorAll('.top, .stage__top, #bar, #model-pane, #model-resize, #cover')) el.inert = ui.full;
  $('full').hidden = !ui.screen;
  $('identity-field').hidden = ui.level === 'wire';
  $('play').disabled = !m.flow;
  $('play').textContent = m.flow ? `Play ${m.flow.name}` : 'No flow to play';
  $('play').title = m.flow ? '' : `${m.file} declares no flow, so there is no order to play the screens in`;
  $('play').hidden = playing;
  for (const [id, value] of [['model', ui.model], ['level', ui.level], ['size', ui.size]]) document.querySelector(`#${id} [value="${value}"]`).checked = true;
  drawTabs();
  drawBar();
  drawBoard();
  fit();
  drawCover();
  put($('source'), sourceHtml(m, { added }));
  light(ui.lit);
  const q = new URLSearchParams({ model: ui.model, level: ui.level });
  if (ui.size !== 'desktop') q.set('size', ui.size);
  if (ui.screen) q.set('screen', ui.screen);
  if (ui.state !== 'normal') q.set('state', ui.state);
  history.replaceState(null, '', `?${q}`);
}

/* ---------- moving around ---------- */

/* A device shows only so much at once, so this scrolls to what the chosen state changed. */
function seekState() {
  if (!ui.screen || ui.state === 'normal') return;
  const el = statesOf(m, screenOf(ui.screen)).find((s) => s.id === ui.state)?.el;
  const part = $('board').querySelector(`[data-el="${el}"]`)?.closest('.g-part');
  part?.querySelector('.g-error, .g-lag, .g-empty, .f-film')?.scrollIntoView({ block: 'nearest' });
}

function show(screen, state = 'normal', lit = null) {
  Object.assign(ui, { screen: screen || null, state, lit });
  say('');
  draw();
  if (!lit) $('stage').scrollTop = 0;
  seekState();
}

/* The screen alone at its real size: over the whole display, or over the window where the browser refuses that. */
function setFull(on) {
  if (ui.full === on) return;
  ui.full = on;
  draw();
  seekState();
  if (on) {
    $('board').querySelector('.leave').focus();
    document.documentElement.requestFullscreen?.().catch(() => {});
  } else {
    if (document.fullscreenElement) document.exitFullscreen();
    $('full').focus();
  }
}

function find(id, state) {
  const e = m.els[id];
  show(e.screen || e.suggest, state, id);
  $('source').querySelector('.is-lit')?.scrollIntoView({ block: 'nearest' });
  $('board').querySelector('.is-lit')?.scrollIntoView({ block: 'nearest' });
  seekState();
}

async function open(id) {
  const first = !loaded[id];
  loaded[id] ||= await load(id);
  m = loaded[id];
  if (first && id === 'tool-library') bringAnswers();
  ui.model = id;
  ui.play = -1;
  if (!screenOf(ui.screen)) Object.assign(ui, { screen: null, state: 'normal' });
  ui.lit = null;
  say('');
  draw();
}

function playTo(stop) {
  ui.play = stop;
  if (stop === 0) ui.level = 'design';
  const at = m.flow.stops[stop];
  show(at ? at.screen : ui.screen);
  if (ui.full && !at) say(`${m.flow.name} is complete.`); // the bar that says so is out of sight
  if (stop >= 0) $('stage').focus({ preventScroll: true });
}

function press(button) {
  if (button.classList.contains('is-next')) return playTo(ui.play + 1);
  const id = button.dataset.cmd;
  say(`${id} would record ${m.els[id].events}.`);
}

/* ---------- fixing a gap ---------- */

function writeBack(id, text) {
  const at = m.lines.findIndex((l) => l.includes(m.els[id].at));
  // A read model's shape can run over several lines, and its annotations go after the closing brace.
  let end = at;
  if (m.lines[at].trimEnd().endsWith('{')) while (!m.lines[end].trim().startsWith('}')) end++;
  m.lines.splice(end + 1, 0, text);
  added.push(text);
}

function putOnScreen(id) {
  const e = m.els[id];
  e.screen = e.suggest;
  writeBack(id, `    ${e.guessedList ? '@query(returns=list) ' : ''}@trigger(type=ui, name="${e.suggest}", part="${e.part}")`);
}

/* The gaps of the tool library that were already closed on the landing page, in this tab. */
function bringAnswers() {
  for (const { kind, name, text } of JSON.parse(sessionStorage.getItem('frontline.kept') || '[]')) {
    if (kind === 'message') m.front.messages[name] = text;
    else if (kind === 'empty') m.front.empty[name] = text;
    else if (kind === 'stale') m.front.stale = [];
    else putOnScreen(name);
  }
}

function fix(kind, id) {
  const e = m.els[id];
  if (kind === 'add') {
    putOnScreen(id);
    find(id);
    say(`Wrote the @trigger line for ${id}.`);
  } else if (kind === 'projection') {
    e.projection = true;
    writeBack(id, '    @projection');
    if (ui.screen && !partsOn(m, screenOf(ui.screen)).length) ui.screen = null;
    draw();
    say(`Marked ${id} as @projection, so no screen has to show it.`);
  } else {
    const [{ screen, name, now }] = m.front.stale;
    m.front.stale = [];
    draw();
    say(`Removed the button for ${name}. ${screen} already has ${now}.`);
  }
}

/* ---------- events ---------- */

$('model').addEventListener('change', (ev) => { ui.screen = null; ui.state = 'normal'; open(ev.target.value); });
$('level').addEventListener('change', (ev) => { ui.level = ev.target.value; draw(); });
$('identity').addEventListener('change', (ev) => { ui.identity = ev.target.value; draw(); });
$('size').addEventListener('change', (ev) => { ui.size = ev.target.value; draw(); seekState(); });
$('full').addEventListener('click', () => setFull(true));
$('play').addEventListener('click', () => playTo(0));
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) setFull(false); });
document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') setFull(false); });
new ResizeObserver(() => { if (m) fit(); }).observe($('stage'));
addEventListener('resize', () => { if (m) fit(); });

document.addEventListener('click', (ev) => {
  const el = ev.target.closest('button');
  if (!el || !m) return;
  const d = el.dataset;
  if (d.screen !== undefined) show(d.screen);
  else if (d.state) show(ui.screen, d.state);
  else if (d.leave !== undefined) setFull(false);
  else if (d.play) playTo(Number(d.play));
  else if (d.find) {
    const c = checks(m)[Number(d.find)];
    find(c.el, c.kind === 'message' ? `reject:${c.code}` : c.kind === 'empty' ? `empty:${c.el}` : 'normal');
  } else if (d.fix) fix(d.fix, d.el);
  else if (d.line) find(d.line, d.code && m.els[d.line].rejects.includes(d.code) ? `reject:${d.code}` : 'normal');
  else if (d.go && ui.play < 0) show(d.go);
  else if (d.cmd && el.type !== 'submit') press(el);
});

document.addEventListener('submit', (ev) => {
  ev.preventDefault();
  const { save, name } = ev.target.dataset;
  if (!save) return press(ev.target.querySelector('[data-cmd]'));
  const text = ev.target.elements.text.value.trim();
  if (!text) return;
  m.front[save === 'message' ? 'messages' : 'empty'][name] = text;
  const state = `${save === 'message' ? 'reject' : 'empty'}:${name}`;
  const at = m.screens.find((s) => statesOf(m, s).some((x) => x.id === state));
  show(at.id, state, save === 'message' ? commandsOn(m, at).find((id) => m.els[id].rejects.includes(name)) : name);
  say('Saved. The screen shows it now.');
});

document.addEventListener('input', (ev) => {
  if (ev.target.dataset.filter === undefined) return;
  const text = ev.target.value.trim().toLowerCase();
  for (const row of ev.target.closest('.g-part').querySelectorAll('[data-row]')) row.hidden = !row.dataset.row.includes(text);
});

/* Pointing at a part of the screen lights its lines, and the other way round. */
document.addEventListener('pointerover', (ev) => {
  if (ui.play >= 0 || !m) return;
  const el = ev.target.closest('#board .one [data-el], #source [data-el]');
  if (el && el.dataset.el !== ui.lit) light(el.dataset.el);
});

open(ui.model).catch((err) => { $('board').textContent = `The mock could not load its model (${err.message}).`; });

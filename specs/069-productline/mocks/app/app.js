import { architectureSvg, drawLine, esc, light, paint, read, reveal, screenHtml, screenWith, start } from '../shared.js';

const $ = (id) => document.getElementById(id);
const VIEWS = {
  model: { name: 'Model', title: 'Event model', say: 'What does it do?', look: 'pane pane--model' },
  architecture: { name: 'Architecture', title: 'Architecture', say: 'How does it run?', look: 'pane pane--arch' },
  screens: { name: 'Screens', title: 'Screens', say: 'What do people see?', look: 'pane pane--screens' },
};
const PAUSE = 140; // eventline's own pause before it redraws
const fresh = () => ({ on: { architecture: true, screens: false }, view: 'architecture', chosen: 'refundInvoice', screen: null, cached: new Set() });

let example = '';
let ui = fresh();
let r; // the last version of the model that could be read
let behind = '';
let timer;

const line = (animate) => drawLine($('line'), [$('editor'), $('drawing')], ui.chosen, animate);

/* ---------- drawing ---------- */

function drawText() {
  $('mirror').innerHTML = `${$('text').value.split('\n').map((l) => paint(l, r)).join('\n')}\n`;
}

function drawAspects() {
  const focused = document.activeElement?.dataset.view;
  $('aspects').innerHTML = Object.entries(VIEWS).map(([id, v]) => (id === 'model' || ui.on[id]
    ? `<button type="button" data-view="${id}" aria-pressed="${ui.view === id}">${v.name}</button>`
    : `<button type="button" class="add" data-view="${id}">Add ${v.name}</button>`)).join('');
  if (focused) $('aspects').querySelector(`[data-view="${focused}"]`)?.focus();
}

function drawView() {
  const v = VIEWS[ui.view];
  $('view').className = v.look;
  $('view-h').textContent = v.title;
  $('view-say').textContent = v.say;
  $('hide').hidden = ui.view === 'model';
  $('state').hidden = !behind;
  $('state').textContent = behind;
  $('tabs').hidden = ui.view !== 'screens';
  $('choices').hidden = ui.view !== 'architecture' || !ui.cached.size;

  if (ui.view === 'model') {
    $('drawing').innerHTML = r.board;
    for (const box of $('drawing').querySelectorAll('.nd[data-id]')) {
      const [kind, name] = box.dataset.id.split(':');
      if ((kind === 'cmd' || kind === 'view') && r.els.has(name)) box.dataset.el = name;
    }
  } else if (ui.view === 'architecture') {
    $('drawing').innerHTML = architectureSvg(r, ui.cached);
    $('choices').innerHTML = `<p>billing.arch</p><ul>${[...ui.cached].map((name) => `<li${r.els.has(name) ? '' : ' class="is-lost"'}><code>cache ${esc(name)} redis ttl 5m</code>${r.els.has(name) ? '' : ' names nothing in the model now. It is kept until you change it.'}</li>`).join('')}</ul>`;
  } else {
    const all = r.screens.screens;
    if (!all.some((s) => s.id === ui.screen)) ui.screen = (screenWith(r, ui.chosen) || all[0])?.id;
    $('tabs').innerHTML = all.map((s) => `<button type="button" data-screen="${esc(s.id)}" aria-pressed="${s.id === ui.screen}">${esc(s.id)}</button>`).join('');
    $('drawing').innerHTML = ui.screen ? `<div class="sheet">${screenHtml(r, ui.screen)}</div>` : '<p class="behind">The model names nothing for people to see yet.</p>';
  }
}

function drawTrace() {
  const e = r.els.get(ui.chosen);
  if (!e) {
    $('trace').innerHTML = '<span>Select a command or a read model to follow it through the project.</span>';
    return;
  }
  const out = [`<strong>${ui.chosen}</strong>`, `<span>Line ${e.line}</span>`];
  const cached = ui.cached.has(ui.chosen);
  if (ui.on.architecture) out.push(`<span>${e.kind === 'command' ? `${e.context || 'Main'} service` : cached ? 'Read models, cached for 5 minutes' : 'Read models'}</span>`);
  if (ui.on.screens) {
    const place = screenWith(r, ui.chosen);
    if (place) out.push(r.screens.els[ui.chosen].screen ? `<span>${place.id}</span>` : `<span class="warn">On no screen yet. Suggested for ${place.id}</span>`);
  }
  // A check that needs two aspects runs only when both are on.
  if (ui.on.architecture && ui.on.screens && cached) out.push('<span class="warn">It can be 5 minutes old, and no screen says so</span>');
  if (ui.view === 'architecture' && e.kind === 'read model') out.push(`<button type="button" class="btn" data-cache>${cached ? 'Remove the cache' : 'Cache it for 5 minutes'}</button>`);
  $('trace').innerHTML = out.join('');
}

function draw(animate = false) {
  drawText();
  drawAspects();
  drawView();
  drawTrace();
  light($('stage'), ui.chosen);
  line(animate);
}

/* ---------- moving around ---------- */

function choose(name, from) {
  if (!r.els.has(name)) return;
  ui.chosen = name;
  if (ui.view === 'screens') ui.screen = screenWith(r, name)?.id || ui.screen;
  draw(true);
  if (from !== 'editor') reveal($('editor'), name);
  reveal($('drawing'), name);
  line(true);
}

function show(view) {
  if (view !== 'model') ui.on[view] = true;
  ui.view = view;
  ui.screen = null;
  draw(true);
  if (ui.chosen) reveal($('drawing'), ui.chosen);
  line(true);
}

/* Reads the text again. When it can't be read, every view keeps what it had and says so. */
function follow() {
  try {
    r = read($('text').value);
    behind = '';
    if (!r.els.has(ui.chosen)) ui.chosen = null;
  } catch (err) {
    behind = `Behind: showing the last version that could be read. ${err.message}`;
  }
  const top = $('drawing').scrollTop;
  const left = $('drawing').scrollLeft;
  draw();
  $('drawing').scrollTo(left, top);
  line();
}

$('text').addEventListener('input', () => {
  drawText();
  light($('stage'), ui.chosen);
  line();
  clearTimeout(timer);
  timer = setTimeout(follow, PAUSE);
});

function atCaret() {
  if (!r || behind) return;
  const n = $('text').value.slice(0, $('text').selectionStart).split('\n').length;
  const found = [...r.els].find(([, e]) => e.line <= n && n <= e.endLine);
  if (found && found[0] !== ui.chosen) choose(found[0], 'editor');
}
$('text').addEventListener('click', atCaret);
$('text').addEventListener('keyup', (ev) => { if (/^(Arrow|Page|Home|End)/.test(ev.key)) atCaret(); });

$('aspects').addEventListener('click', (ev) => {
  const view = ev.target.closest('[data-view]')?.dataset.view;
  if (view && r) show(view);
});
$('hide').addEventListener('click', () => {
  ui.on[ui.view] = false;
  show('model');
  $('aspects').querySelector('[data-view="model"]').focus();
});
$('tabs').addEventListener('click', (ev) => {
  const id = ev.target.closest('[data-screen]')?.dataset.screen;
  if (!id) return;
  ui.screen = id;
  draw();
  $('tabs').querySelector('[aria-pressed="true"]')?.focus();
});
$('drawing').addEventListener('click', (ev) => {
  const to = ev.target.closest('[data-go]')?.dataset.go;
  if (to) {
    ui.screen = to;
    draw();
    return;
  }
  const name = ev.target.closest('[data-el]')?.dataset.el;
  if (name && name !== ui.chosen) choose(name);
});
$('drawing').addEventListener('keydown', (ev) => {
  const name = ev.target.closest('.a-row[data-el]')?.dataset.el;
  if (!name || (ev.key !== 'Enter' && ev.key !== ' ')) return;
  ev.preventDefault();
  choose(name);
  $('drawing').querySelector(`.a-row[data-el="${CSS.escape(name)}"]`)?.focus({ preventScroll: true });
});
$('drawing').addEventListener('submit', (ev) => ev.preventDefault());
$('trace').addEventListener('click', (ev) => {
  if (!ev.target.closest('[data-cache]')) return;
  if (!ui.cached.delete(ui.chosen)) ui.cached.add(ui.chosen);
  draw();
  $('trace').querySelector('[data-cache]')?.focus();
});
$('reset').addEventListener('click', () => {
  if (!example) return;
  clearTimeout(timer);
  ui = fresh();
  $('project').textContent = 'billing';
  $('file').textContent = 'billing.dsl';
  $('reset').textContent = 'Start the example again';
  $('text').value = example;
  follow();
  choose(ui.chosen);
});
$('stage').addEventListener('scroll', () => line(), true);

/* The model in a #play= link, in eventline's own form: the base64url of the text. */
function linked() {
  const code = /^#play=([\w-]+)/.exec(location.hash)?.[1];
  if (!code) return '';
  return new TextDecoder().decode(Uint8Array.from(atob(code.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)));
}

function openLinked() {
  const text = linked();
  if (!text) return false;
  r = read(text);
  $('text').value = text;
  $('project').textContent = r.model.system?.name || 'Untitled';
  $('file').textContent = 'Not saved';
  $('reset').textContent = 'Open the billing example';
  ui.chosen = [...r.els.keys()][0] || null;
  return true;
}

start().then((text) => {
  example = text;
  if (!openLinked()) {
    $('text').value = text;
    r = read(text);
  }
  if (ui.chosen) choose(ui.chosen);
  else draw();
  new ResizeObserver(() => line()).observe($('stage'));
  document.fonts.ready.then(() => line());
}).catch((err) => {
  $('view-h').textContent = 'The mock could not start';
  $('drawing').textContent = err.message;
});

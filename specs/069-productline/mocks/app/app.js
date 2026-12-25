// The app: the text, the drawings and the room built from it, and the selected block unfolded into its three sides.
import { camera, clamp, still } from '../camera.js';
import { esc, light, paint, read, reveal, screenHtml, screenWith, start } from '../shared.js';
import { archSvg, loadArchline } from './arch.js';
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
const KINDS = { command: 'a command', event: 'an event', view: 'a read model', worker: 'an automation' };
const PAUSE = 140; // eventline's own pause before it redraws
const FADE = 200; // how long .sheetover takes to fade in app.css
// open is the full drawing, which always has a side; without it you are in the room, where no side is the corner.
const fresh = () => ({ on: { model: true, arch: true, screens: false }, stand: 'model', last: 'model', open: true, zoom: 1, chosen: 'refundInvoice', screen: null, cached: new Set() });

let example = '';
let ui = fresh();
let r; // the last version of the model that could be read
let plan; // where its blocks are
let behind = '';
let timer;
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
  if (b.kind === 'event') return `${b.after.length ? `Recorded by ${names(b.after)}.` : 'Nothing in the model records it.'}${then}`;
  const sends = r.model.policies.flatMap((p) => p.rules).filter((rule) => rule.worker === b.id && rule.command).map((rule) => rule.command.name);
  return `${b.after.length ? `Runs after ${names(b.after)}.` : 'Runs on a timer.'}${sends.length ? ` Sends ${names(sends)}.` : ''}`;
}

function archSays(b) {
  if (b.kind === 'command') return 'Handled by the API Server.';
  if (b.kind === 'event') return 'Kept in the event store.';
  if (b.kind === 'worker') return 'Runs in the background as a worker.';
  return ui.cached.has(b.id) ? 'A read model filled from the event store, with a copy in Redis for 5 minutes.' : 'A read model filled from the event store.';
}

function screensSay(b) {
  if (!b.page) return '<p>It is on no screen, and it needs none.</p>';
  const said = r.screens.els[b.id].screen ? `<p>On ${code(b.page)}.</p>` : `<p class="warn">On no screen yet. Suggested for ${code(b.page)}.</p>`;
  // A check that needs two sides runs only when both are on.
  return said + (ui.on.arch && ui.cached.has(b.id) ? '<p class="warn">It can be 5 minutes old, and no screen says so.</p>' : '');
}

function sideHtml(id) {
  const s = SIDES[id];
  if (!ui.on[id]) return `<section class="side is-blank"><h2><button type="button" data-side="${id}">Add ${s.name}</button></h2><p>${s.asks} This side is blank until you add it.</p></section>`;
  const b = plan.blocks.get(ui.chosen);
  let body = `<p>${s.asks}</p>`;
  if (b) body = id === 'model' ? `<p>${modelSays(b)}</p>` : id === 'arch' ? `<p>${archSays(b)}</p>` : screensSay(b);
  const lost = id === 'arch' ? [...ui.cached].filter((name) => !r.els.has(name)) : [];
  body += lost.map((name) => `<p class="lost"><code>cache ${esc(name)}</code> names nothing in the model now. It is kept until you <button type="button" data-forget="${esc(name)}">remove it</button>.</p>`).join('');
  const checks = (body.match(/class="(warn|lost)"/g) || []).length;
  const flag = checks ? ` <span class="flag">${checks} to check</span>` : '';
  const cache = id === 'arch' && b?.kind === 'view' ? `<button type="button" class="main" data-cache>${ui.cached.has(b.id) ? 'Remove the cache' : 'Cache it for 5 minutes'}</button>` : '';
  const hide = id === 'model' ? '' : `<button type="button" data-hide="${id}">Hide from project</button>`;
  return `<section class="side side--${id}"><h2><button type="button" data-side="${id}" aria-pressed="${ui.stand === id}">${s.name}${flag}</button></h2>${body}<div class="do">${cache}${hide}</div></section>`;
}

/* ---------- drawing ---------- */

function drawText() {
  $('mirror').innerHTML = `${$('text').value.split('\n').map((l) => paint(l, r)).join('\n')}\n`;
  light($('editor'), ui.chosen);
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
  $('tabs').hidden = ui.stand !== 'screens';
  $('legend').hidden = ui.stand !== 'arch';
  if (ui.stand === 'model') {
    $('drawing').innerHTML = r.board;
    for (const box of $('drawing').querySelectorAll('.nd[data-id]')) {
      const [kind, name] = box.dataset.id.split(':');
      if ((kind === 'cmd' || kind === 'view') && r.els.has(name)) box.dataset.el = name;
    }
  } else if (ui.stand === 'arch') {
    try {
      $('drawing').innerHTML = archSvg(r.text, ui.cached, ui.chosen, (name) => plan.blocks.has(name));
      arch.place();
    } catch (err) {
      $('drawing').innerHTML = `<p class="nothing">archline can't draw this model. ${esc(err.message)}</p>`;
    }
  } else {
    const all = r.screens.screens;
    if (!all.some((x) => x.id === ui.screen)) ui.screen = (screenWith(r, ui.chosen) || all[0])?.id;
    $('tabs').innerHTML = all.map((x) => `<button type="button" data-screen="${esc(x.id)}" aria-pressed="${x.id === ui.screen}">${esc(x.id)}</button>`).join('');
    $('drawing').innerHTML = ui.screen ? `<div class="sheet">${screenHtml(r, ui.screen)}</div>` : '<p class="nothing">The model names nothing for people to see yet.</p>';
  }
  light($('drawing'), ui.chosen);
}

function drawAround() {
  const b = plan.blocks.get(ui.chosen);
  view.classList.toggle('no-arch', !ui.on.arch);
  view.classList.toggle('no-screens', !ui.on.screens);
  mark(room, plan, ui.chosen);
  $('told').innerHTML = b ? `<b>${esc(b.id)}</b><span>${KINDS[b.kind]}</span>` : 'Select a name to see its three sides.';
  $('sides').innerHTML = Object.keys(SIDES).map(sideHtml).join('');
  $('ways').hidden = false;
  for (const w of $('ways').querySelectorAll('[data-way]')) w.setAttribute('aria-pressed', String((w.dataset.way === 'drawing') === ui.open));
  for (const z of document.querySelectorAll('.zoom')) z.hidden = ui.open && ui.stand !== 'arch';
  $('fit').hidden = !ui.open || ui.stand !== 'arch';
  $('state').hidden = !behind;
  $('state').textContent = behind;
}

/* Everything but the text, which stays the same when only the view changes. */
function drawView() {
  drawAround();
  drawFull();
  kick();
}

function draw() {
  drawText();
  drawView();
}

function drawRoom() {
  plan = layout(r);
  const renamed = lay(room, plan, r, ui.cached);
  if (!plan.blocks.has(ui.chosen)) ui.chosen = renamed.get(ui.chosen) || null;
}

/* ---------- moving around ---------- */

function showChosen() {
  if (ui.stand === 'arch') arch.show();
  else if (ui.chosen) reveal($('drawing'), ui.chosen);
}

function choose(id, from) {
  if (!plan.blocks.has(id)) return;
  ui.chosen = id;
  if (ui.stand === 'screens') ui.screen = screenWith(r, id)?.id || ui.screen;
  draw();
  if (from !== 'editor') reveal($('editor'), id);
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
    r = next;
    drawRoom();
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
  const n = $('text').value.slice(0, $('text').selectionStart).split('\n').length;
  const inside = (e) => e.line <= n && n <= e.endLine;
  const id = [...r.els].find(([, e]) => inside(e))?.[0] || r.model.policies.find(inside)?.rules.find((rule) => rule.worker)?.worker;
  if (id && id !== ui.chosen) choose(id, 'editor');
}
$('text').addEventListener('click', atCaret);
$('text').addEventListener('keyup', (ev) => { if (/^(Arrow|Page|Home|End)/.test(ev.key)) atCaret(); });

$('sides').addEventListener('click', (ev) => {
  const { side, hide, forget, cache } = ev.target.closest('button')?.dataset || {};
  if (side) {
    stand(ui.stand === side && !ui.open ? null : side);
    $('sides').querySelector(`[data-side="${side}"]`).focus();
  } else if (hide) {
    ui.on[hide] = false;
    if (ui.stand === hide) stand(ui.open ? 'model' : null);
    else draw();
    $('sides').querySelector(`[data-side="${hide}"]`).focus();
  } else if (forget !== undefined || cache !== undefined) {
    const name = forget ?? ui.chosen;
    if (!ui.cached.delete(name)) ui.cached.add(name);
    drawRoom();
    draw();
    $('sides').querySelector(forget === undefined ? '[data-cache]' : '[data-side="arch"]')?.focus();
  }
});
$('ways').addEventListener('click', (ev) => {
  const way = ev.target.closest('[data-way]')?.dataset.way;
  if (!way) return;
  if (way === 'room' && ui.open) leave(ui.stand);
  ui.open = way === 'drawing';
  stand(ui.open ? (ui.on[ui.last] ? ui.last : 'model') : null);
});
$('fold').addEventListener('click', () => {
  const folded = $('under').classList.toggle('is-folded');
  $('fold').setAttribute('aria-expanded', String(!folded));
});

/* ---------- the width of the text ---------- */

/* Asks for a share of the window, then keeps what the limits in app.css allowed. */
function split(percent) {
  const share = () => ($('editor').offsetWidth / $('work').offsetWidth) * 100;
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
$('fit').addEventListener('click', () => arch.fit());
view.addEventListener('wheel', (ev) => {
  if (narrow.matches && !ev.ctrlKey) return; // there, the wheel scrolls the page
  ev.preventDefault();
  zoomBy(Math.exp(-ev.deltaY * 0.0015));
}, { passive: false });

$('tabs').addEventListener('click', (ev) => {
  const id = ev.target.closest('[data-screen]')?.dataset.screen;
  if (!id) return;
  ui.screen = id;
  draw();
  $('tabs').querySelector('[aria-pressed="true"]')?.focus();
});
/* A part of the architecture can stand for several names, so pressing it again goes on to the next one. */
function press(part) {
  const all = part.dataset.names.split(' ');
  choose(all[(all.indexOf(ui.chosen) + 1) % all.length]);
}
$('drawing').addEventListener('click', (ev) => {
  const part = ev.target.closest('.al-node');
  if (part) {
    if (part.dataset.names) press(part);
    return;
  }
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
  const part = ev.target.closest('.al-node[data-names]');
  if (!part || (ev.key !== 'Enter' && ev.key !== ' ')) return;
  ev.preventDefault();
  press(part);
  $('drawing').querySelector(`[data-node="${CSS.escape(part.dataset.node)}"]`)?.focus({ preventScroll: true });
});
$('drawing').addEventListener('submit', (ev) => ev.preventDefault());

$('reset').addEventListener('click', () => {
  if (!example) return;
  clearTimeout(timer);
  ui = fresh();
  $('project').textContent = 'billing';
  $('file').textContent = 'billing.dsl';
  $('reset').textContent = 'Start again';
  $('text').value = example;
  follow();
  choose('refundInvoice');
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
  r = read(own || text);
  $('text').value = own || text;
  if (own) {
    $('project').textContent = r.model.system?.name || 'Untitled';
    $('file').textContent = 'Not saved';
    $('reset').textContent = 'Open the billing example';
    ui.chosen = [...r.els.keys()][0] || null;
  }
  build(room);
  drawRoom();
  draw();
  kick = camera(view, room, place, { after: arrive, press: choose, pace: 10 });
  if (ui.chosen) {
    reveal($('editor'), ui.chosen);
    reveal($('drawing'), ui.chosen);
  }
  setTimeout(() => view.classList.add('is-live'), 1700); // once the first blocks have dropped in
}).catch((err) => { $('told').textContent = `The mock could not start (${err.message}).`; });

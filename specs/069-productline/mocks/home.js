import { architectureSvg, drawLine, light, paint, read, reveal, screenHtml, screenWith, start } from './shared.js';

const $ = (id) => document.getElementById(id);
const on = { architecture: true, screens: true };
let r;
let chosen = 'openInvoice';

const panes = () => [$('model'), ...['architecture', 'screens'].filter((a) => on[a]).map($)];
const line = (fresh) => drawLine($('line'), panes(), chosen, fresh);

function told() {
  const e = r.els.get(chosen);
  const screen = screenWith(r, chosen);
  const parts = [`<b>${chosen}</b> is written once, on line ${e.line}.`];
  if (on.architecture) parts.push(e.kind === 'command' ? `The ${e.context} service handles it.` : 'It is kept with the read models.');
  if (on.screens && screen) parts.push(r.screens.els[chosen].screen ? `It is on ${screen.id}.` : `No screen in the model shows it yet, so ${screen.id} is a suggestion.`);
  return parts.join(' ');
}

function choose(name) {
  chosen = name;
  const screen = screenWith(r, name) || r.screens.screens[0];
  $('screens').innerHTML = `<div class="sheet">${screenHtml(r, screen.id)}</div>`;
  light($('stage'), name);
  for (const pane of panes()) reveal(pane, name);
  $('told').innerHTML = told();
  line(true);
}

$('stage').addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-el]');
  if (el && r?.els.has(el.dataset.el)) choose(el.dataset.el);
});
$('stage').addEventListener('keydown', (ev) => {
  const el = ev.target.closest('.a-row[data-el]');
  if (!el || (ev.key !== 'Enter' && ev.key !== ' ')) return;
  ev.preventDefault();
  choose(el.dataset.el);
});
$('stage').addEventListener('submit', (ev) => ev.preventDefault());
$('stage').addEventListener('scroll', () => line(), true);

document.querySelector('.parts').addEventListener('change', (ev) => {
  on[ev.target.value] = ev.target.checked;
  $(`pane-${ev.target.value}`).hidden = !ev.target.checked;
  if (r) choose(chosen);
});

start().then((text) => {
  r = read(text);
  const lines = text.split('\n');
  const from = lines.findIndex((l) => l.includes('boundary Invoice'));
  const to = lines.findIndex((l) => l.includes('sendReminder'));
  $('model').innerHTML = `<ol class="code">${lines.slice(from, to + 1).map((l) => `<li>${paint(l.replace(/^ {2}/, ''), r, true)}</li>`).join('')}</ol>`;
  $('architecture').innerHTML = architectureSvg(r);
  choose(chosen);
  new ResizeObserver(() => line()).observe($('stage'));
  document.fonts.ready.then(() => line());
}).catch((err) => { $('model').textContent = `The mock could not load its model (${err.message}).`; });

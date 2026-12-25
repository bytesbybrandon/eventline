// The landing page's live piece: one command from the model, the screen it becomes, and the threads between them.
import { checks, esc, load, screenHtml } from './render.js';
import { sourceHtml } from './source.js';

const $ = (id) => document.getElementById(id);
const view = { level: 'wire', state: 'normal' };
const m = await load('tool-library');

$('hero-src').innerHTML = sourceHtml(m, { only: 'ToolDetails' }) + sourceHtml(m, { only: 'reserveTool' });

/* Draws a curve from the end of a line of the model to the part of the screen it makes. */
function threads() {
  const box = $('live').getBoundingClientRect();
  const code = view.state.startsWith('reject:') && view.state.slice(7);
  const line = (key) => $('hero-src').querySelector(`[data-key="${key}"]`);
  const part = (selector) => $('hero-screen').querySelector(selector);
  const pairs = [
    [line('l-ToolDetails'), part('[data-el="ToolDetails"] h3')],
    [line('l-reserveTool'), part('[data-el="reserveTool"] h3')],
    code && [line(`l-${code}`), part('.g-error, .f-film'), !m.front.messages[code]],
  ];
  $('threads').innerHTML = pairs.filter((p) => p && p[0] && p[1]).map(([from, to, gap]) => {
    const a = from.closest('li').getBoundingClientRect();
    const b = to.getBoundingClientRect();
    const [x1, y1, x2, y2] = [a.right - box.left + 6, a.top + 11 - box.top, b.left - box.left - 8, b.top + b.height / 2 - box.top];
    const bend = Math.max(40, (x2 - x1) / 2);
    const mark = gap ? ' class="is-gap"' : '';
    return `<path${mark} d="M${x1} ${y1}C${x1 + bend} ${y1} ${x2 - bend} ${y2} ${x2} ${y2}"/><circle${mark} cx="${x2}" cy="${y2}" r="4.5"/>`;
  }).join('');
}

function draw() {
  $('hero-screen').innerHTML = screenHtml(m, 'ToolPage', { level: view.level, theme: true, state: view.state });
  for (const b of $('hero-src').querySelectorAll('[data-code]')) b.setAttribute('aria-pressed', String(view.state === `reject:${b.dataset.code}`));
  threads();
}

$('hero-src').addEventListener('click', (ev) => {
  const b = ev.target.closest('button');
  if (!b) return;
  const next = b.dataset.code ? `reject:${b.dataset.code}` : 'normal';
  view.state = view.state === next ? 'normal' : next;
  draw();
});
$('hero-level').addEventListener('change', (ev) => { view.level = ev.target.value; draw(); });
$('hero-screen').addEventListener('submit', (ev) => ev.preventDefault());
$('hero-screen').addEventListener('click', (ev) => {
  const go = ev.target.closest('[data-go]');
  if (go) location.href = `app/?model=tool-library&level=${view.level}&screen=${go.dataset.go}`;
});
new ResizeObserver(threads).observe($('live'));
document.fonts.ready.then(threads);

const TITLES = {
  command: (c) => [`No screen offers ${c.el}`, 'A command a person starts'],
  readmodel: (c) => [`No screen shows ${c.el}`, 'A read model meant for people'],
  message: (c) => [`${c.code} has no message`, 'A refusal people can run into'],
  empty: (c) => [`${c.el} has no empty state`, 'A list with nothing in it'],
  stale: (c) => [`${c.stale.name} is not in the model`, 'A button for something that was renamed'],
};
$('gaps').innerHTML = checks(m).filter((c) => !c.ok).map((c) => {
  const [title, why] = TITLES[c.kind](c);
  const state = c.kind === 'message' ? `&state=reject:${c.code}` : c.kind === 'empty' ? `&state=empty:${c.el}` : '';
  return `<li><a href="app/?model=tool-library&amp;screen=${c.screen}${esc(state)}"><span>Line ${c.line}</span><b>${esc(title)}</b><i>${esc(why)}</i></a></li>`;
}).join('');

const LOOKS = [['Wireframe', { level: 'wire' }], ['Full design, plain default', { level: 'design' }], ['Full design, with tokens.json', { level: 'design', theme: true }]];
$('same').innerHTML = LOOKS.map(([name, o]) => `<figure><figcaption>${name}</figcaption><div class="sheet" inert>${screenHtml(m, 'CataloguePage', o)}</div></figure>`).join('');

draw();

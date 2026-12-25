// The room in the app: drawn from the model in the text, and changed in place as the text changes.
import { D, H, KIND, TIER, W, arrows, human, plate, print, text, threads } from '../room.js';
import { esc } from '../shared.js';

/* The largest size, up to `most`, at which the words fit. `per` is the width of a letter in ems. */
const fit = (words, wide, most, per = 0.6) => `font-size:${Math.min(most, wide / (Math.max(words.length, 1) * per)).toFixed(1)}px`;
const cut = (s, n) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

/* ---------- the drawings on the walls ---------- */

/* Straight where the two blocks overlap, and with one step across where they don't. */
function wire(a, b, i) {
  const way = b.y > a.y ? 1 : -1;
  const from = a.y + (way * H) / 2;
  const to = b.y - way * (H / 2 + 2);
  const lo = Math.max(a.x, b.x) - W / 2 + 15;
  const hi = Math.min(a.x, b.x) + W / 2 - 15;
  if (lo <= hi) return `M${(lo + hi) / 2} ${from}V${to}`;
  const side = b.x > a.x ? 1 : -1;
  return `M${a.x + side * 90} ${from}V${from + way * (22 + (i % 3) * 13)}H${b.x - side * 60}V${to}`;
}

function modelPlate({ blocks, hx, hy }) {
  const all = [...blocks.values()];
  const links = all.flatMap((b) => b.after.map((id) => blocks.get(id)).filter((a) => a && a.y !== b.y).map((a) => [a, b])).map(([a, b], i) => wire(a, b, i));
  const edge = hx - 50;
  return plate('model', 'Model', 'What does it do?', `${all.map((b) => print(b, b.x, b.y, W, H)).join('')}${arrows('model', [...links, `M${-edge} 408H${edge}`])}
    ${text(-edge, 436, 'first', 'small')}<text x="${edge}" y="436" class="small" text-anchor="end">later</text>`, hx, hy);
}

function archPlate({ blocks, hz, hy }, r) {
  const all = [...blocks.values()];
  const edge = hz - 160; // the outside of the first and last slots
  const group = (kind, name, from, to) => `<rect class="group" x="${from}" y="${TIER[kind] - 86}" width="${to - from}" height="148"/>${text(from + 20, TIER[kind] - 64, cut(name, Math.floor((to - from - 30) / 10.4)), 'small')}`;
  const commands = all.filter((b) => b.kind === 'command').sort((a, b) => a.z - b.z);
  const services = [];
  for (const c of commands) {
    const now = services.at(-1);
    if (now && now.context === c.context) now.to = c.z;
    else services.push({ context: c.context, from: c.z, to: c.z });
  }
  const has = (kind) => all.some((b) => b.kind === kind);
  const down = (from, to) => `M0 ${TIER[from] + 62}V${TIER[to] - 88}`;
  const links = commands.filter((c) => c.actor).map((c) => `M${c.z} -362V-328`);
  if (has('event')) links.push(...services.map((s) => `M${(s.from + s.to) / 2} -178V-148`));
  if (has('event') && has('view')) links.push(down('event', 'view'));
  if (r.model.policies.some((p) => p.from.length) && has('view')) links.push(down('view', 'worker'));
  if (r.model.policies.some((p) => p.trigger.event && p.rules.some((rule) => rule.worker))) links.push(`M${-edge} -60H${-edge - 56}V300H${-edge - 2}`);
  return plate('arch', 'Architecture', 'How does it run?', `
    ${services.map((s) => group('command', `${s.context || r.model.system?.name || 'Main'} service`, s.from - 135, s.to + 135)).join('')}
    ${has('event') ? group('event', 'event store', -edge, edge) : ''}${has('view') ? group('view', 'read models', -edge, edge) : ''}${has('worker') ? group('worker', 'workers', -edge, edge) : ''}
    ${commands.filter((c) => c.actor).map((c) => `<text x="${c.z}" y="-370" class="small" text-anchor="middle">${esc(cut(c.actor, 24))}</text>`).join('')}
    ${all.map((b) => print(b, b.z, b.y, D, H)).join('')}${arrows('arch', links)}`, hz, hy);
}

function screensPlate({ blocks, pages, hx, hz }) {
  const page = (p) => `<rect class="page${p.suggested ? ' is-suggested' : ''}" x="${p.x}" y="${p.y}" width="${p.wide}" height="${p.tall}"/>${text(p.x + 20, p.y + 40, p.id, 'name')}<text x="${p.x + p.wide - 20}" y="${p.y + 39}" class="small" text-anchor="end">${esc(p.who)}</text>`;
  const body = pages.length ? pages.map(page).join('') : text(20 - hx, 0, 'The model names nothing for people to see yet.', 'name');
  return plate('screens', 'Screens', 'What do people see?', body + [...blocks.values()].filter((b) => b.page).map((b) => print(b, b.x, b.z, W, D)).join(''), hx, hz);
}

/* ---------- the blocks ---------- */

/* The part of a screen that sits on top of a block: a small form, a short list or one value. */
function topOf(b, r) {
  const e = b.page && r.screens.els[b.id];
  if (!e) return '';
  const name = human(b.id);
  const title = `<b style="${fit(name, 214, 20, 0.52)}">${esc(name)}</b>`;
  if (e.kind === 'command') {
    const inputs = e.params.filter((p) => !p[2]);
    const shown = inputs.length > 2 ? inputs.slice(0, 1) : inputs;
    const more = inputs.length - shown.length;
    return `${title}${shown.map(([n, , , sample]) => `<span class="ui-field"><i>${esc(cut(human(n), 8))}</i><u>${esc(sample)}</u></span>`).join('')}${more ? `<i>and ${more} more fields</i>` : ''}<em style="${fit(name, 190, 16, 0.55)}">${esc(name)}</em>`;
  }
  if (!e.fields.length) return title;
  if (e.returns === 'list') return `${title}${e.rows.map((row) => `<span class="ui-row">${e.fields.slice(0, 2).map(([n]) => `<i>${esc(row[n])}</i>`).join('')}</span>`).join('')}`;
  const [n] = e.fields.find(([, type]) => type !== 'id') || e.fields[0];
  return `${title}<strong style="${fit(e.rows[0][n], 214, 66, 0.48)}">${esc(e.rows[0][n])}</strong><i>${esc(human(n))}</i>`;
}

function dress(el, b, r, cached, i) {
  const [seen, runs] = KIND[b.kind];
  const hot = cached.has(b.id);
  const loose = b.page && !r.screens.els[b.id].screen;
  el.className = `block block--${b.kind}${b.page ? ' has-top' : ''}${loose ? ' is-loose' : ''}${hot ? ' is-cached' : ''}${el.classList.contains('is-new') ? ' is-new' : ''}`;
  el.dataset.block = b.id;
  el.dataset.kind = b.kind;
  el.setAttribute('aria-label', `${b.id}, ${seen}`);
  for (const axis of ['x', 'y', 'z']) el.style.setProperty(`--${axis}`, `${b[axis]}px`);
  el.style.setProperty('--i', Math.max(0, 7 - i)); // the lowest tier lands first
  el.innerHTML = `<div class="face face--front"><b style="${fit(b.id, 216, 20)}">${esc(b.id)}</b><i>${seen}</i></div>
    <div class="face face--left"><b style="${fit(b.id, 190, 20)}">${esc(b.id)}</b><i>${hot ? `${runs}, redis 5m` : runs}</i></div>
    <div class="face face--top"><div class="ui">${topOf(b, r)}</div></div>`;
}

export function build(room) {
  room.innerHTML = '<div class="wall wall--model"></div><div class="wall wall--arch"></div><div class="wall wall--screens"></div><div class="thread thread--model"></div><div class="thread thread--arch"></div><div class="thread thread--screens"></div>';
}

/* Draws the model. A block that is still there glides to its new place, and one whose name was retyped stays the same block.
   Returns the old and new names of those. */
export function lay(room, plan, r, cached) {
  const { blocks, hx, hy, hz } = plan;
  room.style.setProperty('--hx', `${hx}px`);
  room.style.setProperty('--hy', `${hy}px`);
  room.style.setProperty('--hz', `${hz}px`);
  room.style.setProperty('--far', `${Math.max(3600, 7 * Math.max(hx, hz))}px`);
  for (const el of room.querySelectorAll('.plate')) el.remove();
  room.querySelector('.thread').insertAdjacentHTML('beforebegin', modelPlate(plan) + archPlate(plan, r) + screensPlate(plan));

  const have = new Map([...room.querySelectorAll('.block')].map((el) => [el.dataset.block, el]));
  const left = [...have.values()].filter((el) => !blocks.has(el.dataset.block));
  const renamed = new Map();
  const added = [];
  const drop = [...blocks.values()].sort((a, b) => b.y - a.y || a.x - b.x);
  drop.forEach((b, i) => {
    let el = have.get(b.id);
    if (!el) {
      const at = left.findIndex((old) => old.dataset.kind === b.kind);
      if (at >= 0) {
        [el] = left.splice(at, 1);
        renamed.set(el.dataset.block, b.id);
      }
    }
    if (!el) {
      el = document.createElement('div');
      el.className = 'is-new';
      el.tabIndex = 0;
      el.setAttribute('role', 'button');
      room.append(el);
      added.push(el);
    }
    dress(el, b, r, cached, i);
  });
  for (const el of left) el.remove();
  requestAnimationFrame(() => requestAnimationFrame(() => { for (const el of added) el.classList.remove('is-new'); }));
  return renamed;
}

/* Marks one block, its print on each wall and the threads to them, or nothing. */
export function mark(room, plan, id) {
  for (const el of room.querySelectorAll('[data-block]')) {
    const on = el.dataset.block === id;
    el.classList.toggle('is-on', on);
    if (el.classList.contains('block')) el.setAttribute('aria-pressed', String(on));
  }
  const b = plan.blocks.get(id);
  for (const el of room.querySelectorAll('.thread')) el.hidden = !b;
  if (b) threads(room, b, plan);
}

// What the home page and the app share: reading the model, drawing each aspect, and marking what is selected.
// The model is parsed and its board drawn by eventline itself. Screens are drawn by the frontline mock.

/* The address of a file, from this folder. Vite rewrites `new URL` when the path is written inside it, so it is always passed in. */
export const at = (path) => new URL(path, import.meta.url).href;
const ENTITY = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ENTITY[c]);

async function get(path) {
  const res = await fetch(at(path));
  if (!res.ok) throw new Error(`${path}: ${res.status}`);
  return res;
}

const script = (path) => new Promise((resolve, reject) => {
  const el = document.createElement('script');
  el.src = at(path);
  el.onload = resolve;
  el.onerror = () => reject(new Error(`${path} did not load`));
  document.head.append(el);
});

let tokens;
let frontline;

/* Loads the engines and returns the text of billing.dsl. */
export async function start() {
  const [text, identity, renderer] = await Promise.all([
    get('../eventline/examples/billing.dsl').then((r) => r.text()),
    get('../frontline/models/billing.tokens.json').then((r) => r.json()),
    import(/* @vite-ignore */ at('../frontline/render.js')),
    script('../eventline/eventline.js'),
  ]);
  tokens = identity;
  frontline = renderer;
  return text.trimEnd().replace(/\r\n/g, '\n');
}

export const OUTSIDE = '-'; // the area of what is in no context; a context can't have this name

/* Leaves only one context in a model that was just parsed. Its line numbers stay those of the whole text,
   and an event it uses from elsewhere stays, as one that nothing here records. */
function narrow(model, area) {
  const here = (x) => (x.context || OUTSIDE) === area;
  for (const key of ['boundaries', 'views', 'commands', 'policies', 'declarations', 'workers']) model[key] = model[key].filter(here);
  const acting = new Set(model.commands.map((c) => c.actor?.toLowerCase()));
  model.actors = model.actors.filter((a) => acting.has(a.name.toLowerCase()));
  model.contexts = model.contexts.filter((c) => c.name === area);
  model.flows = []; // a flow can cross contexts
  model.finalize();
}

/* Parses the text, and with an area, keeps only that context of it.
   Throws when it does not parse, so the caller can keep its last good version. */
export function read(text, area = '') {
  const model = window.eventline.parse(text);
  const machines = machinesOf(model); // from the whole model, because a policy can run a worker of another context
  if (area) narrow(model, area);
  let board;
  const els = new Map();
  for (const c of model.commands) els.set(c.name, { kind: 'command', line: c.line, endLine: c.endLine, context: c.context });
  for (const v of model.views) els.set(v.name, { kind: 'read model', line: v.line, endLine: v.endLine, context: v.context });
  const workers = new Set(model.policies.flatMap((p) => p.rules.map((rule) => rule.worker)).filter(Boolean));
  const events = new Set(model.events.keys());
  const names = new Set([...els.keys(), ...events, ...workers, ...model.workers.map((w) => w.name), ...model.policies.flatMap((p) => [p.name, p.trigger.schedule])]);
  const people = new Set([...model.actors.map((a) => a.name), ...model.commands.map((c) => c.actor)].filter(Boolean).map((name) => name.toLowerCase()));
  return {
    text, model, els, workers, events, screens: screensOf(model, machines),
    names: [...names].filter(Boolean),
    knows: (name) => Boolean(name) && (names.has(name) || people.has(name.toLowerCase())),
    // Drawn when it is first asked for, because the board of a large model takes the longest and is seldom shown.
    get board() { return (board ??= window.eventline.render(model, 'eventmodel', 'svg', 'dark')); },
  };
}

/* ---------- the model's text ---------- */

const WORDS = new Set(['system', 'actor', 'context', 'boundary', 'readmodel', 'flow', 'every', 'on', 'from', 'in', 'reject', 'external', 'description', 'role', 'publishes', 'infrastructure']);
const TOKEN = /(\/\/.*$)|("[^"]*")|(@[\w.]+)|([A-Za-z_]\w*(?:-\w+)*)/g;

/* One line of the model as HTML. A name is marked where it is declared, recorded or run; `button` makes it something to press. */
export function paint(line, r, button = false) {
  let out = '';
  let from = 0;
  for (const m of line.matchAll(TOKEN)) {
    const [text, comment, string, note, word] = m;
    out += esc(line.slice(from, m.index));
    from = m.index + text.length;
    const before = line.slice(0, m.index);
    if (comment || string || note) out += `<span class="c-soft">${esc(text)}</span>`;
    else if (r.events.has(word)) out += `<span class="c-event"${/(->\s*\[[^\]]*|\bevent\s+)$/.test(before) ? ` data-el="${word}"` : ''}>${word}</span>`;
    else if (r.els.has(word) && /(->|readmodel)\s*$/.test(before)) {
      out += button ? `<button type="button" class="c-name" data-el="${word}">${word}</button>` : `<span class="c-name" data-el="${word}">${word}</span>`;
    } else if (r.workers.has(word) && /->\s*$/.test(before)) out += `<span data-el="${word}">${word}</span>`;
    else out += WORDS.has(word) ? `<b>${word}</b>` : word;
  }
  return out + esc(line.slice(from));
}

/* ---------- screens ---------- */

const SESSION = /^(account|user|member|customer)Id$/;

function sample(name, type, i) {
  if (type === 'id') return `${name.slice(0, 3)}-${2041 - i * 38}`;
  if (type === 'number') return /days/i.test(name) ? ['31', '18', '6'][i] : ['1240', '310', '85'][i];
  if (type === 'date') return ['8 Jan 2027', '11 Jan 2027', '15 Jan 2027'][i];
  return type === 'boolean' ? 'yes' : ['open', 'paid', 'refunded'][i];
}

/* The names that act without looking at a screen, in small letters: the workers, declared or run by a policy, and the services. */
const machinesOf = (model) => new Set([...model.workers, ...model.services].map((x) => x.name)
  .concat(model.policies.flatMap((p) => p.rules.map((rule) => rule.worker)).filter(Boolean)).map((name) => name.toLowerCase()));

/* The shape frontline's renderer draws from. What no line puts on a screen gets a suggested one, and is marked as that.
   Only people get a suggestion. A machine's command is on a screen only when a line says so. */
function screensOf(model, machines) {
  const isPerson = (name) => Boolean(name) && !machines.has(name.toLowerCase());
  const els = {};
  const screens = new Map();
  const put = (id, name, actor) => {
    if (!screens.has(id)) screens.set(id, { id, actor, layout: 'split', parts: [] });
    screens.get(id).parts.push(name);
  };
  const uiOf = (e) => (e.triggers || []).find((t) => t.type === 'ui' && t.name)?.name;
  const typeOf = (t) => (/^(id|number|date|boolean|text)$/.test(t || '') ? t : 'text');
  const homeOf = (actor) => [...screens.values()].find((s) => s.actor === actor)?.id || `${actor}Page`;

  const shown = model.commands.filter((c) => c.actor && (uiOf(c) || (isPerson(c.actor) && !c.triggers?.length)));
  for (const c of shown.sort((a, b) => Number(!uiOf(a)) - Number(!uiOf(b)))) {
    const screen = uiOf(c);
    const suggest = screen || homeOf(c.actor);
    els[c.name] = {
      kind: 'command', actor: c.actor, screen, suggest, rejects: c.branches.map((b) => b.reject).filter(Boolean),
      params: c.paramDefs.map((p) => [p.name, typeOf(p.type), SESSION.test(p.name) ? 'session' : '', sample(p.name, typeOf(p.type), 1)]),
    };
    put(suggest, c.name, c.actor);
  }
  for (const v of model.views) {
    if (v.annotations?.projection || (v.triggers?.length && !uiOf(v))) continue;
    // Suggested to the person whose command records the first of its events that a person records.
    const makerOf = (source) => model.commands.find((c) => isPerson(c.actor) && c.branches.some((b) => b.emits.some((e) => e.event === source.name)))?.actor;
    const actor = v.sources.map(makerOf).find(Boolean) || model.actors.find((a) => isPerson(a.name))?.name || 'Visitor';
    const screen = uiOf(v);
    const suggest = screen || homeOf(actor);
    const fields = v.shape.map((f) => [f.name, typeOf(f.expr)]);
    const returns = v.query?.returns === 'list' || (!v.query && /[^su]s$/.test(v.name)) ? 'list' : 'one';
    els[v.name] = { kind: 'readmodel', screen, suggest, returns, async: v.update === 'async', fields, rows: [0, 1, 2].map((i) => Object.fromEntries(fields.map(([n, t]) => [n, sample(n, t, i)]))) };
    put(suggest, v.name, actor);
  }
  return { system: model.system?.name || 'System', els, screens: [...screens.values()], front: { messages: {}, empty: {}, stale: [] } };
}

export const screenWith = (r, name) => r.screens.screens.find((s) => s.parts.includes(name));
export const screenHtml = (r, id, look) => frontline.screenHtml({ ...r.screens, tokens }, id, { level: 'design', theme: true, ...look });
/* The states a screen can be in. Two commands on it can refuse with the same code, which is one state. */
export const statesOf = (r, id) => frontline.statesOf(r.screens, r.screens.screens.find((s) => s.id === id)).filter((s, i, all) => all.findIndex((o) => o.id === s.id) === i);

/* ---------- what is selected ---------- */

/* The lines of the model that a name stands for, as [first, last] pairs, with eventline's own rules:
   all of a definition, the lines where an actor acts, and every line that writes an event. */
export function linesOf({ text, model }, name) {
  if (!name) return [];
  const same = (x) => x.name === name;
  const runs = (p) => p.name === name || p.trigger.schedule === name || p.rules.some((rule) => rule.worker === name);
  const defined = [...model.commands.filter(same), ...model.views.filter(same), ...model.workers.filter(same), ...model.policies.filter(runs)];
  if (defined.length) return defined.map((x) => [x.line, x.endLine || x.line]);
  if (model.events.has(name)) {
    const written = new RegExp(`(^|[^\\w-])${name.replace(/[.*+?^|()[\]\\{}$]/g, '\\$&')}(?![\\w-])`);
    return text.split('\n').flatMap((line, i) => (written.test(line.replace(/\/\/.*$/, '')) ? [[i + 1, i + 1]] : []));
  }
  const acts = (who) => who?.toLowerCase() === name.toLowerCase();
  return [...model.actors.filter((a) => acts(a.name)), ...model.commands.filter((c) => acts(c.actor))].map((x) => [x.line, x.line]);
}

export function light(host, name) {
  for (const el of host.querySelectorAll('.is-on')) el.classList.remove('is-on');
  if (name) for (const el of host.querySelectorAll(`[data-el="${CSS.escape(name)}"]`)) el.classList.add('is-on');
}

function anchor(pane, name) {
  const el = pane.querySelector(`[data-el="${CSS.escape(name)}"]`);
  const title = el?.querySelector('h3');
  if (!title) return el;
  const range = document.createRange();
  range.selectNodeContents(title);
  return range;
}

/* Scrolls only the pane, so choosing something never moves the page. */
export function reveal(pane, name) {
  const el = anchor(pane, name);
  if (!el) return;
  const r = el.getBoundingClientRect();
  const p = pane.getBoundingClientRect();
  if (r.top < p.top + 20 || r.bottom > p.bottom - 20) pane.scrollTop += r.top - p.top - p.height / 3;
  if (r.left < p.left || r.right > p.right) pane.scrollLeft += r.left - p.left - p.width / 3;
}

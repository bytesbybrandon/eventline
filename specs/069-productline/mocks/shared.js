// What the home page and the app share: reading the model, drawing each aspect, and the line that joins them.
// The model is parsed and its board drawn by eventline itself. Screens are drawn by the frontline mock.
// The architecture is worked out here with a few plain rules, not by archline's engine.

const at = (path) => new URL(path, import.meta.url).href;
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

/* Parses the text. Throws when it does not parse, so the caller can keep its last good version. */
export function read(text) {
  const model = window.eventline.parse(text);
  const board = window.eventline.render(model, 'eventmodel', 'svg', 'dark');
  const els = new Map();
  for (const c of model.commands) els.set(c.name, { kind: 'command', line: c.line, endLine: c.endLine, context: c.context });
  for (const v of model.views) els.set(v.name, { kind: 'read model', line: v.line, endLine: v.endLine, context: v.context });
  const workers = new Set(model.policies.flatMap((p) => p.rules.map((rule) => rule.worker)).filter(Boolean));
  return { model, board, els, workers, events: new Set(model.events.keys()), screens: screensOf(model) };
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

/* ---------- architecture ---------- */

const unique = (list) => [...new Set(list)];
const ROW = 25;
const HEAD = 46;
const GAP = 44;
const SIDE = 34;
const box = (kind, title, rows = [], w = 204) => ({ kind, title, rows, w, h: HEAD + (rows.length ? rows.length * ROW + 9 : 0) });
const short = (s) => (s.length > 24 ? `${s.slice(0, 23)}…` : s);

/* Top to bottom, the way data moves: people, services, the event store, read models, workers. */
function architectureOf({ model, els, events }, cached) {
  const edges = [];
  const actors = new Map(unique(model.commands.map((c) => c.actor).filter(Boolean)).map((a) => [a, box('client', a, [], 128)]));
  const services = unique(model.commands.map((c) => c.context)).map((ctx) => {
    const own = model.commands.filter((c) => c.context === ctx);
    const b = box('service', ctx || model.system?.name || 'service', own.map((c) => ({ el: c.name, text: c.name })));
    for (const a of unique(own.map((c) => c.actor).filter(Boolean))) edges.push({ from: actors.get(a), to: b });
    return b;
  });
  const store = events.size ? box('event store', 'events', [...events].map((name) => ({ text: name, event: true }))) : null;
  if (store) for (const s of services) edges.push({ from: s, to: store });
  const views = model.views.length ? box('database', 'read models', model.views.map((v) => ({ el: v.name, text: v.name }))) : null;
  if (store && views) edges.push({ from: store, to: views });
  const hot = [...cached].filter((name) => els.has(name));
  const cache = hot.length && views ? box('cache', 'redis, 5m', hot.map((name) => ({ el: name, text: name }))) : null;
  if (cache) edges.push({ from: views, to: cache, across: true, pull: true });
  const workers = new Map();
  for (const p of model.policies) {
    for (const rule of p.rules) {
      if (!rule.worker || workers.has(rule.worker)) continue;
      const b = box('worker', rule.worker, rule.command ? [{ text: rule.command.name }] : [], 188);
      workers.set(rule.worker, b);
      if (p.trigger?.event && store) edges.push({ from: store, to: b, around: true });
      if (p.from?.length && views) edges.push({ from: views, to: b, pull: true });
    }
  }
  const tiers = [[...actors.values()], services, [store], [views, cache], [...workers.values()]].map((t) => t.filter(Boolean)).filter((t) => t.length);
  return { tiers, edges };
}

function edgePath(e, lane) {
  const { from: a, to: b } = e;
  if (e.across) return `M${a.x + a.w} ${a.y + a.h / 2}H${b.x - 3}`;
  const bx = b.x + b.w / 2;
  if (e.around) return `M${a.x + a.w} ${a.y + a.h / 2}H${lane}V${b.y - 20}H${bx + 14}V${b.y - 3}`;
  const ax = a.x + a.w / 2;
  const mid = (a.y + a.h + b.y) / 2;
  return `M${ax} ${a.y + a.h}C${ax} ${mid} ${bx} ${mid} ${bx} ${b.y - 3}`;
}

export function architectureSvg(r, cached = new Set()) {
  const { tiers, edges } = architectureOf(r, cached);
  const wide = (t) => t.reduce((sum, b) => sum + b.w, 0) + (t.length - 1) * 30;
  const width = Math.max(300, ...tiers.map(wide)) + SIDE * 2;
  let y = 12;
  for (const t of tiers) {
    let x = (width - wide(t)) / 2;
    for (const b of t) {
      Object.assign(b, { x, y });
      x += b.w + 30;
    }
    y += Math.max(...t.map((b) => b.h)) + GAP;
  }
  const lines = edges.map((e) => `<path class="a-edge${e.pull ? ' is-pull' : ''}" d="${edgePath(e, width - 12)}" marker-end="url(#a-arrow)"/>`).join('');
  const boxes = tiers.flat().map((b) => `<g transform="translate(${b.x} ${b.y})">
    <rect class="a-box" width="${b.w}" height="${b.h}" rx="8"/>
    <text class="a-title" x="12" y="20">${esc(short(b.title))}</text><text class="a-kind" x="12" y="36">${b.kind}</text>
    ${b.rows.map((row, i) => `<g class="a-row${row.event ? ' is-event' : ''}"${row.el ? ` data-el="${esc(row.el)}" tabindex="0" role="button" aria-label="${esc(row.el)}, in ${esc(b.title)}"` : ''} transform="translate(8 ${HEAD + i * ROW})"><rect width="${b.w - 16}" height="${ROW - 4}" rx="4"/><text x="6" y="15">${esc(short(row.text))}</text></g>`).join('')}
  </g>`).join('');
  return `<svg class="arch" viewBox="0 0 ${width} ${y - GAP + 14}" width="${width}" height="${y - GAP + 14}" role="group" aria-label="Architecture worked out from the model">
    <defs><marker id="a-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="a-head" d="M0 0L10 5L0 10z"/></marker></defs>${lines}${boxes}</svg>`;
}

/* ---------- screens ---------- */

const SESSION = /^(account|user|member|customer)Id$/;

function sample(name, type, i) {
  if (type === 'id') return `${name.slice(0, 3)}-${2041 - i * 38}`;
  if (type === 'number') return /days/i.test(name) ? ['31', '18', '6'][i] : ['1240', '310', '85'][i];
  if (type === 'date') return ['8 Jan 2027', '11 Jan 2027', '15 Jan 2027'][i];
  return type === 'boolean' ? 'yes' : ['open', 'paid', 'refunded'][i];
}

/* The shape frontline's renderer draws from. What no line puts on a screen gets a suggested one, and is marked as that. */
function screensOf(model) {
  const els = {};
  const screens = new Map();
  const put = (id, name, actor) => {
    if (!screens.has(id)) screens.set(id, { id, actor, layout: 'split', parts: [] });
    screens.get(id).parts.push(name);
  };
  const uiOf = (e) => (e.triggers || []).find((t) => t.type === 'ui' && t.name)?.name;
  const typeOf = (t) => (/^(id|number|date|boolean|text)$/.test(t || '') ? t : 'text');
  const homeOf = (actor) => [...screens.values()].find((s) => s.actor === actor)?.id || `${actor}Page`;

  const people = model.commands.filter((c) => c.actor && (uiOf(c) || !c.triggers?.length));
  for (const c of [...people].sort((a, b) => Number(!uiOf(a)) - Number(!uiOf(b)))) {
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
    const maker = model.commands.find((c) => c.branches.some((b) => b.emits.some((e) => e.event === v.sources[0]?.name)));
    const actor = maker?.actor || model.actors[0]?.name || 'Visitor';
    const screen = uiOf(v);
    const suggest = screen || homeOf(actor);
    const fields = v.shape.map((f) => [f.name, typeOf(f.expr)]);
    const returns = v.query?.returns === 'list' || (!v.query && /[^su]s$/.test(v.name)) ? 'list' : 'one';
    els[v.name] = { kind: 'readmodel', screen, suggest, returns, fields, rows: [0, 1, 2].map((i) => Object.fromEntries(fields.map(([n, t]) => [n, sample(n, t, i)]))) };
    put(suggest, v.name, actor);
  }
  return { system: model.system?.name || 'System', els, screens: [...screens.values()], front: { messages: {}, empty: {}, stale: [] } };
}

export const screenWith = (r, name) => r.screens.screens.find((s) => s.parts.includes(name));
export const screenHtml = (r, id) => frontline.screenHtml({ ...r.screens, tokens }, id, { level: 'design', theme: true });

/* ---------- the line ---------- */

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

/* Along, a rounded turn in the gutter, and along again. */
function turn(from, to, x) {
  const dy = to.y - from.y;
  if (Math.abs(dy) < 2) return `H${to.l}`;
  const k = Math.min(9, Math.abs(dy) / 2);
  const s = Math.sign(dy) * k;
  return `H${x - k}Q${x} ${from.y} ${x} ${from.y + s}V${to.y - s}Q${x} ${to.y} ${x + k} ${to.y}H${to.l}`;
}

/* One line that underlines the name in each pane and runs on to the next. Side by side only. */
export function drawLine(svg, panes, name, fresh = false) {
  const base = svg.getBoundingClientRect();
  const stops = name ? panes.map((pane) => {
    const el = anchor(pane, name);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    const p = pane.getBoundingClientRect();
    const y = Math.min(Math.max(r.bottom + 2, p.top + 8), p.bottom - 8);
    const l = Math.min(Math.max(r.left, p.left + 26), p.right - 10);
    return { y: y - base.top, l: l - base.left, r: Math.min(Math.max(r.right, l + 4), p.right - 6) - base.left, edge: p.left - base.left };
  }).filter(Boolean) : [];
  const beside = stops.every((s, i) => !i || s.edge > stops[i - 1].edge + 40);
  if (stops.length < 2 || !beside) {
    svg.innerHTML = '';
    return;
  }
  const d = stops.map((s, i) => `${i ? turn(stops[i - 1], s, s.edge + 13) : `M${s.l} ${s.y}`}H${s.r}`).join('');
  const end = stops.at(-1);
  // Following a scroll moves the line that is there, so it doesn't cut the animation short.
  if (!fresh && svg.firstChild) {
    for (const path of svg.querySelectorAll('path')) path.setAttribute('d', d);
    svg.querySelector('circle').setAttribute('cx', end.r);
    svg.querySelector('circle').setAttribute('cy', end.y);
    return;
  }
  svg.innerHTML = `<g class="${fresh ? 'is-fresh' : ''}"><path class="l-case" pathLength="1" d="${d}"/><path class="l-line" pathLength="1" d="${d}"/></g><circle class="l-dot" cx="${end.r}" cy="${end.y}" r="5"/>`;
}

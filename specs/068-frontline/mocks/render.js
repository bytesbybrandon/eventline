// Draws one screen at either level from the same definition, and runs the coverage checks. Used by the app and the landing page.
import { MODELS } from './models.js';

const ENTITY = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ENTITY[c]);

/* MyLoansPage -> My loans, reserveTool -> Reserve tool, invoiceId -> Invoice */
export const human = (name) => {
  const words = name.replace(/(Page|Screen|Id)$/, '').replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
};

async function get(path) {
  const res = await fetch(new URL(path, import.meta.url));
  if (!res.ok) throw new Error(`${path}: ${res.status}`);
  return res;
}

export async function load(id) {
  const m = structuredClone(MODELS[id]);
  const [text, tokens] = await Promise.all([
    get(`models/${m.file}`).then((r) => r.text()),
    get(`models/${id}.tokens.json`).then((r) => r.json()),
  ]);
  return { ...m, id, tokens, lines: text.trimEnd().split(/\r?\n/) };
}

export const lineOf = (m, text) => m.lines.findIndex((l) => l.includes(text)) + 1;

/* ---------- identity ---------- */

const TOKENS = {
  '--t-canvas': 'color.canvas', '--t-surface': 'color.surface', '--t-text': 'color.text', '--t-muted': 'color.muted',
  '--t-border': 'color.border', '--t-accent': 'color.accent', '--t-on-accent': 'color.on-accent',
  '--t-nav': 'color.nav', '--t-on-nav': 'color.on-nav', '--t-danger': 'color.danger', '--t-danger-soft': 'color.danger-soft',
  '--t-font': 'font.body', '--t-heading': 'font.heading', '--t-heading-weight': 'font.heading-weight', '--t-title': 'font.title-size',
  '--t-radius': 'radius.control', '--t-card': 'radius.card', '--t-space': 'space.unit',
};

function themeOf(tokens) {
  return Object.entries(TOKENS).map(([name, path]) => {
    const value = path.split('.').reduce((o, key) => o?.[key], tokens)?.$value;
    if (value === undefined) return '';
    return `${name}:${Array.isArray(value) ? value.map((f) => (f.includes(' ') ? `"${f}"` : f)).join(',') : value}`;
  }).filter(Boolean).join(';');
}

/* ---------- coverage ---------- */

export const isPending = (e) => !e.screen && !e.projection;
export const isSuggested = (m, screen) => screen.parts.every((id) => !m.els[id].screen);
export const partsOn = (m, screen) => screen.parts.filter((id) => !m.els[id].projection);
export const commandsOn = (m, screen) =>
  Object.keys(m.els).filter((id) => screen.parts.includes(id) || screen.parts.includes(m.els[id].row)).filter((id) => m.els[id].kind === 'command');

export function checks(m) {
  const out = [];
  for (const [id, e] of Object.entries(m.els)) {
    if (e.projection) continue;
    const place = e.screen || e.suggest;
    out.push({ kind: e.kind, el: id, ok: Boolean(e.screen), screen: place, line: lineOf(m, e.at) });
    if (!e.screen) continue;
    for (const code of e.rejects || []) {
      out.push({ kind: 'message', el: id, code, ok: Boolean(m.front.messages[code]), screen: place, line: lineOf(m, `reject ${code}`) });
    }
    if (e.returns === 'list') out.push({ kind: 'empty', el: id, ok: Boolean(m.front.empty[id]), screen: place, line: lineOf(m, e.at) });
  }
  for (const s of m.front.stale) out.push({ kind: 'stale', el: s.part, ok: false, screen: s.screen, stale: s, line: lineOf(m, m.els[s.now].at) });
  return out;
}

/* The states a screen can be in, each one from a line of the model. */
export function statesOf(m, screen) {
  const states = [{ id: 'normal', label: 'Normal' }];
  for (const id of partsOn(m, screen)) {
    if (m.els[id].async) states.push({ id: `lag:${id}`, label: 'Catching up', el: id });
    if (m.els[id].returns === 'list') states.push({ id: `empty:${id}`, label: `Empty ${id}`, el: id });
  }
  for (const id of commandsOn(m, screen)) {
    for (const code of m.els[id].rejects) states.push({ id: `reject:${code}`, label: code, el: id });
  }
  return states;
}

/* ---------- the screen ---------- */

const film = (text) => `<p class="f-film"><span>${esc(text)}</span></p>`;
const label = (c, name, type) => (c.wire ? `${esc(name)}<i>: ${esc(type)}</i>` : esc(human(name)));
const value = (c, v) => (c.wire ? `<span class="g-bar" style="width:${Math.min(String(v).length, 16)}ch"></span>` : esc(v));

function input(c, [name, type, , sample = '']) {
  if (type === 'boolean') return `<label class="g-check"><input type="checkbox"${c.wire ? '' : ' checked'}><span>${label(c, name, type)}</span></label>`;
  const kind = type === 'date' ? 'date' : 'text';
  return `<label class="g-field"><span>${label(c, name, type)}</span><input type="${kind}"${type === 'number' ? ' inputmode="decimal"' : ''} value="${c.wire ? '' : esc(sample)}" autocomplete="off"></label>`;
}

const typed = (e) => e.params.filter((p) => !p[2]);
// While a flow plays, the button to press next is marked; in a list, only on the row the flow is about.
const button = (c, id, type, row) => `<button type="${type}" class="g-btn${c.o.press === id && (!row || row.stage) ? ' is-next' : ''}" data-cmd="${id}" data-key="cmd-${id}${row ? `-${row.toolId}` : ''}">${c.wire ? id : esc(human(id))}</button>`;

function refusal(c, e) {
  const code = c.state.startsWith('reject:') && c.state.slice(7);
  if (!code || !e.rejects.includes(code)) return '';
  const message = c.m.front.messages[code];
  if (!message) return film(`${code} has no message`);
  return `<p class="g-error" role="alert">${c.wire ? `<b>${code}</b> ` : ''}${esc(message)}</p>`;
}

function form(c, id, e) {
  const filled = c.wire ? e.params.filter((p) => p[2]).map(([n, t, from]) => `<p class="g-note">${n}: ${t}, from the ${from}</p>`).join('') : '';
  return `<form class="g-form" novalidate><h3>${c.wire ? id : esc(human(id))}</h3>${filled}${typed(e).map((p) => input(c, p)).join('')}${refusal(c, e)}${button(c, id, 'submit')}</form>`;
}

function detail(c, id, e) {
  const row = e.rows[0];
  const named = !c.wire && row.name;
  const fields = e.fields.filter(([n]) => !(named && n === 'name'));
  return `<h3${named ? ' class="g-name"' : ''}>${named ? esc(row.name) : c.wire ? id : esc(human(id))}</h3>
    <dl class="g-detail">${fields.map(([n, t]) => `<div><dt>${label(c, n, t)}</dt><dd>${value(c, row[n])}</dd></div>`).join('')}</dl>`;
}

function rowActions(c, row, ids) {
  return ids.map((id) => {
    const e = c.m.els[id];
    return `<div class="g-act" data-el="${id}">${typed(e).map((p) => input(c, p)).join('')}${button(c, id, 'button', row)}</div>`;
  }).join('');
}

function cards(c, e, rows) {
  return `<ul class="g-cards">${rows.map((r) => `<li data-row="${esc(r.category.toLowerCase())}">
    <button type="button" class="g-open" data-go="${e.opens}" data-key="card-${r.toolId}" aria-label="${esc(r.name)}">${value(c, r.name)}</button>
    ${e.fields.filter(([n]) => n !== 'name' && (c.wire || n !== 'toolId')).map(([n, t]) => `<p><span>${label(c, n, t)}</span> ${value(c, r[n])}</p>`).join('')}</li>`).join('')}</ul>`;
}

function table(c, id, e, rows) {
  const acts = Object.keys(c.m.els).filter((k) => c.m.els[k].row === id);
  // The full design leaves ids out when the row has a name to go by.
  const fields = e.fields.filter(([n, t]) => c.wire || t !== 'id' || !e.fields.some(([f]) => f === 'name'));
  const refused = acts.map((k) => refusal(c, c.m.els[k])).join('');
  return `<table class="g-table"><thead><tr>${fields.map(([n, t]) => `<th scope="col">${label(c, n, t)}</th>`).join('')}${acts.length ? '<th scope="col"><span class="sr">Actions</span></th>' : ''}</tr></thead>
    <tbody>${rows.map((r, i) => `<tr data-row="${esc(Object.values(r).join(' ').toLowerCase())}">${fields.map(([n, t]) => `<td data-label="${esc(c.wire ? n : human(n))}">${value(c, r[n])}</td>`).join('')}${acts.length ? `<td class="g-acts">${rowActions(c, r, acts)}</td>` : ''}</tr>
      ${i === 0 && refused ? `<tr class="g-refused"><td colspan="${fields.length + 1}">${refused}</td></tr>` : ''}`).join('')}</tbody></table>`;
}

function list(c, id, e) {
  const stage = c.o.stage ?? 1;
  const rows = c.state === `empty:${id}` ? [] : e.rows.filter((r) => !r.stage || r.stage === stage);
  const [name, type, sample = ''] = e.filter || [];
  const filters = e.fields.some(([n]) => n === name) && type === 'text';
  const filter = name ? `<label class="g-field g-filter"><span>${label(c, name, type)}</span><input type="${type === 'date' ? 'date' : 'text'}" value="${c.wire ? '' : sample}"${filters ? ' data-filter' : ''} autocomplete="off"></label>` : '';
  const lag = c.state === `lag:${id}` ? `<p class="g-lag">${c.wire ? '@update(async): not caught up yet' : 'Your last change is on its way. This list will update shortly.'}</p>` : '';
  const empty = c.m.front.empty[id];
  const body = rows.length ? (e.layout === 'cards' ? cards(c, e, rows) : table(c, id, e, rows)) : empty ? `<p class="g-empty">${esc(empty)}</p>` : film(`${id} has no empty state`);
  const stale = c.m.front.stale.filter((s) => s.part === id).map((s) => film(`${s.name} is not in the model`)).join('');
  return `<div class="g-head"><h3>${c.wire ? id : esc(human(id))}</h3>${filter}</div>${lag}${body}${stale}`;
}

/* o: { level: 'wire' | 'design', theme: true to use the tokens, state, stage, press } */
export function screenHtml(m, screenId, o) {
  const s = m.screens.find((x) => x.id === screenId);
  const c = { m, o, wire: o.level === 'wire', state: o.state || 'normal' };
  const nav = m.screens.filter((x) => x.actor === s.actor && !x.from && partsOn(m, x).length);
  const parts = partsOn(m, s).map((id) => {
    const e = m.els[id];
    const body = e.kind === 'command' ? form(c, id, e) : e.returns === 'list' ? list(c, id, e) : detail(c, id, e);
    return `<section class="g-part g-part--${e.kind === 'command' ? 'form' : e.returns}${isPending(e) ? ' is-pending' : ''}" data-el="${id}">${isPending(e) ? '<p class="f-tag">Suggested, not in the model</p>' : ''}${body}</section>`;
  }).join('');
  const back = s.from ? `<button type="button" class="g-back" data-go="${s.from}" data-key="back">&larr; ${c.wire ? s.from : esc(human(s.from))}</button>` : '';
  return `<div class="gen gen--${c.wire ? 'wire' : 'design'}"${!c.wire && o.theme ? ` style="${esc(themeOf(m.tokens))}"` : ''}>
    <div class="g-nav"><b>${c.wire ? m.system : esc(human(m.system))}</b><span class="g-links">${nav.map((x) => `<button type="button" data-go="${x.id}" data-key="nav-${x.id}"${x.id === s.id || x.id === s.from ? ' aria-current="true"' : ''}>${c.wire ? x.id : esc(human(x.id))}</button>`).join('')}</span><span class="g-who">${s.actor}</span></div>
    <div class="g-body g-body--${s.layout || 'stack'}">${back}<h2 class="g-title">${c.wire ? s.id : esc(human(s.id))}</h2>${parts}</div>
  </div>`;
}

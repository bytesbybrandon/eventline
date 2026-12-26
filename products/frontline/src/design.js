// The full design (spec 080 FR-011 to FR-017): the wireframe's screens as people would see them, and one page to click through them.
// Its own entry, frontline-axi/design, so that a page which only runs the engine does not load it.
import { esc } from './html.js';
import { walk } from './flows.js';
import { examplesOf, elementId } from './examples.js';
import { elementsOn, isList } from './screens.js';
import { PLAIN, styleOf } from './tokens.js';

export { TOKENS, PLAIN, readTokens, writeTokens } from './tokens.js';

/**
 * A model's name as a label (FR-012): an ending Page, Screen or Id dropped, split at capitals, - and _, written as a sentence.
 * An acronym keeps its capitals, and a name of which nothing would be left is kept as written.
 *
 * # Performance & Risk Budget
 * - Tier: P1 (< 300 ms)
 * - Complexity: O(n) in the name
 * - Cyclomatic Complexity (CC): 2 measured; target <= 12
 * - Branch Coverage: 100% measured; target >= 80%
 * - CRAP Score: 2.0 measured; threshold <= 15
 * - Caching: none
 */
export function human(name) {
  const words = String(name).replace(/(Page|Screen|Id)$/, '').replace(/([\p{Ll}\d])(\p{Lu})/gu, '$1 $2').replace(/(\p{Lu})(?!\p{Lu}s(?!\p{Ll}))(\p{Lu}\p{Ll})/gu, '$1 $2').split(/[\s_-]+/).filter(Boolean);
  const text = words.map((w) => (/^\p{Lu}[\p{Lu}\d]+s?$/u.test(w) ? w : w.toLowerCase())).join(' ');
  return text ? text[0].toUpperCase() + text.slice(1) : String(name);
}

// A ui trigger can leave its screen's name out, which eventline warns about.
const titleOf = (screen) => (screen.name ? human(screen.name) : 'Unnamed screen');
const count = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

/**
 * The states a screen can be drawn in (FR-013): the normal one, a list with no rows, an async read model that has not caught up, and each refusal.
 *
 * # Performance & Risk Budget
 * - Tier: P1 (< 300 ms)
 * - Complexity: O(P + R) in the screen's parts and refusals
 * - Cyclomatic Complexity (CC): 1 measured, its callbacks at most 3; target <= 12
 * - Branch Coverage: 100% measured; target >= 80%
 * - CRAP Score: 3.0 measured; threshold <= 15
 * - Caching: none
 */
export function statesOf(screen) {
  const views = screen.parts.filter((p) => p.kind === 'view');
  const refusals = screen.parts.flatMap((p) => p.refusals || []);
  const states = [
    ['normal', 'Normal'],
    ...views.flatMap((p) => [...(p.async ? [[`lag:${p.name}`, `Catching up: ${p.name}`]] : []), ...(isList(p.returns) ? [[`empty:${p.name}`, `Empty: ${p.name}`]] : [])]),
    ...refusals.map((r) => [`reject:${r.code}`, r.code]),
  ];
  return [...new Map(states)].map(([id, label]) => ({ id, label }));
}

/* ---------- one screen ---------- */

const film = (text) => `<p class="f-film">${esc(text)}</p>`;
const INPUT = new Map([['date', 'type="date"'], ['number', 'type="text" inputmode="decimal"']]);
const WIDTH = new Map([['id', 8], ['date', 10], ['number', 5], ['boolean', 3]]);
const bar = (type) => `<span class="g-bar" style="width:${WIDTH.get(type) || 14}ch"></span>`;
const shownValue = (f, values) => (values?.has(f.name) ? esc(values.get(f.name)) : bar(f.type));
const quote = (names) => [...new Set(names)].map((n) => `\u201c${esc(n)}\u201d`).join(', ');
const note = (text) => `<p class="g-note">${text}</p>`;

// What an input starts with. A date input takes only a date written the ISO way.
function filled(type, value) {
  if (value === undefined || (type === 'date' && !/^\d{4}-\d\d-\d\d$/.test(value))) return '';
  if (type === 'boolean') return value === 'true' ? ' checked' : '';
  return ` value="${esc(value)}"`;
}

function input({ name, type, optional }, value) {
  const label = `<span>${esc(human(name))}${optional ? ' <i>(optional)</i>' : ''}</span>`;
  if (type === 'boolean') return `<label class="g-check"><input type="checkbox"${filled(type, value)}>${label}</label>`;
  return `<label class="g-field">${label}<input ${INPUT.get(type) || 'type="text"'} autocomplete="off"${filled(type, value)}></label>`;
}

// On a refusal's page, the scenario that ends in that refusal comes first.
const exampleOf = (p, { examples, state }) => examples.commands.get(`${elementId(p)} ${state}`) || examples.commands.get(elementId(p));

// A command's inputs, filled from the scenario that states its values, which is named below them.
function inputs(p, example) {
  const drawn = p.inputs.map((i) => input(i, example?.values.get(i.name)));
  const used = p.inputs.some((i, n) => drawn[n] !== input(i));
  return drawn.join('') + (used ? note(`Example from the scenario ${quote([example.scenario])}`) : '');
}

const refusal = (r) => (r.message === null ? film(`${r.code} has no message`) : `<p class="g-error" role="alert">${esc(r.message)}</p>`);

const refused = (p, state) => p.refusals.filter((r) => state === `reject:${r.code}`).map(refusal).join('');

function button(p, marked, next) {
  const label = esc(human(p.name));
  return marked ? `<a class="g-btn is-next" href="${esc(next)}">${label}</a>` : `<button type="button" class="g-btn">${label}</button>`;
}

const form = (p, o) => `<div class="g-form"><h3>${esc(human(p.name))}</h3>${inputs(p, exampleOf(p, o))}${refused(p, o.state)}${button(p, o.press === p, o.next)}</div>`;

// What a row has besides its fields: the link to the screen it opens, and its buttons. The first row stands for the one a flow or a refusal is about.
const opened = (value, i, target, to) => (i === 0 && target ? `<a class="g-open" href="${esc(to(target))}" aria-label="Open ${esc(titleOf(target))}">${value}</a>` : value);
// A scenario's values go in the row it is about: the one with the same key.
const about = (a, example, row) => (example && row?.has(a.boundaryKey) && row.get(a.boundaryKey) === example.values.get(a.boundaryKey) ? example : null);
const actions = (acts, first, row, o) => acts.map((a) => `<div class="g-act">${inputs(a, about(a, exampleOf(a, o), row))}${button(a, first && o.press?.line === a.line && o.press.name === a.name, o.next)}</div>`).join('');

const ROWS = [0, 1, 2];
// Rows are a frontline convention: a scenario states events, so the note says which event a row is.
const source = ({ event }, rows) => note(`${rows.length === 1 ? 'The values are' : 'Each row with values is'} one ${esc(event)} event, from the ${new Set(rows.map((r) => r.scenario)).size === 1 ? 'scenario' : 'scenarios'} ${quote(rows.map((r) => r.scenario))}`);

function list(p, o) {
  // An id is left out when the row has a name to go by.
  const named = p.fields.some((f) => f.name === 'name');
  const fields = p.fields.filter((f) => !named || f.name === 'name' || f.type !== 'id');
  const { first, acts } = o.rows.get(elementId(p));
  const target = p.opens ? o.links.named.get(p.opens) : null;
  const errors = first === p ? acts.map((a) => refused(a, o.state)).join('') : '';
  const example = o.examples.views.get(elementId(p));
  const shown = (example?.rows || []).filter((r) => fields.some((f) => r.values.has(f.name))).slice(0, ROWS.length);
  const value = (f, i, n) => opened(shownValue(f, shown[n]?.values), i, target, o.to);
  const pages = p.returns === 'page' ? '<p class="g-pages"><button type="button">Previous page</button><button type="button">Next page</button></p>' : '';
  return (p.cards ? cards : table)({ fields, acts, errors, shown, value }, first === p ? o : { ...o, press: null }) + (shown.length ? source(example, shown) : '') + pages;
}

function cards({ fields, acts, errors, shown, value }, o) {
  const card = (n) => `<li>${fields.map((f, i) => `<p><span>${esc(human(f.name))}</span> ${value(f, i, n)}</p>`).join('')}${acts.length ? `<div class="g-acts">${actions(acts, n === 0, shown[n]?.values, o)}</div>` : ''}${n === 0 ? errors : ''}</li>`;
  return `<ul class="g-cards" role="list">${ROWS.map(card).join('')}</ul>`;
}

function table({ fields, acts, errors, shown, value }, o) {
  const cells = (n) => fields.map((f, i) => `<td data-label="${esc(human(f.name))}">${value(f, i, n)}</td>`).join('');
  const row = (n) => `<tr>${cells(n)}${acts.length ? `<td><div class="g-acts">${actions(acts, n === 0, shown[n]?.values, o)}</div></td>` : ''}</tr>${n === 0 && errors ? `<tr><td colspan="${fields.length + 1}">${errors}</td></tr>` : ''}`;
  return `<table class="g-table"><thead><tr>${fields.map((f) => `<th scope="col">${esc(human(f.name))}</th>`).join('')}${acts.length ? '<th scope="col">Actions</th>' : ''}</tr></thead><tbody>${ROWS.map(row).join('')}</tbody></table>`;
}

// A record is one thing, so it shows the one example event that gives most of its fields.
function detail(p, { examples }) {
  const example = examples.views.get(elementId(p));
  const [best] = [...(example?.rows || [])].sort((a, b) => b.values.size - a.values.size);
  return `<dl class="g-detail">${p.fields.map((f) => `<div><dt>${esc(human(f.name))}</dt><dd>${shownValue(f, best?.values)}</dd></div>`).join('')}</dl>${best ? source(example, [best]) : ''}`;
}

function rows(p, o) {
  if (isList(p.returns) && o.state === `empty:${p.name}`) return p.empty === null ? film(`${p.name} has no empty state`) : `<p class="g-empty">${esc(p.empty)}</p>`;
  if (!p.fields.length) return '<p class="g-empty">The model names no fields for this.</p>';
  return isList(p.returns) ? list(p, o) : detail(p, o);
}

function view(p, o) {
  const lag = p.async && o.state === `lag:${p.name}` ? '<p class="g-lag">Your last change is on its way. This will update shortly.</p>' : '';
  return `<div class="g-head"><h3>${esc(human(p.name))}</h3>${p.filters.map((f) => input(f)).join('')}</div>${lag}${rows(p, o)}`;
}

const indexes = new WeakMap();
const peopleOf = (s) => s.actors.map((a) => a.name);

// The screens whose drawn rows open others: each with the ones it opens, itself left out.
function opensOf(screens, named) {
  const targets = (s) => s.parts.filter((p) => p.opens && p.fields.length).map((p) => named.get(p.opens)).filter((t) => t && t !== s);
  return new Map(screens.map((s) => [s, [...new Set(targets(s))]]));
}

// FR-029: of one person's screens, those the navigation needs so that every other one is reached by opening rows.
function entries(screens, opens) {
  const mine = new Set(screens);
  const opened = new Set(screens.flatMap((s) => opens.get(s)));
  const reached = new Set();
  const kept = new Set();
  // First those no row of theirs opens; then, of screens that open each other, the first the model names.
  for (const start of [...screens.filter((s) => !opened.has(s)), ...screens]) {
    if (reached.has(start)) continue;
    kept.add(start);
    const next = [start];
    while (next.length) {
      const s = next.pop();
      if (reached.has(s) || !mine.has(s)) continue;
      reached.add(s);
      next.push(...opens.get(s));
    }
  }
  return kept;
}

// Whose navigation each screen is in: the people it states. One that states no one is with the people whose screens rows join it to, else with the others like it.
function usersOf(screens, joined) {
  const people = new Map(screens.filter((s) => s.actors.length).map((s) => [s, peopleOf(s)]));
  for (const start of screens) {
    if (people.has(start)) continue;
    const group = new Set([start]);
    const found = new Set();
    for (const s of group) for (const other of joined(s)) if (other.actors.length) peopleOf(other).forEach((who) => found.add(who)); else group.add(other);
    for (const s of group) people.set(s, found.size ? [...found] : [null]);
  }
  return people;
}

function indexOf(r) {
  const named = new Map(r.screens.filter((s) => s.stated).map((s) => [s.name, s]));
  const opens = opensOf(r.screens, named);
  const openers = new Map(r.screens.map((s) => [s, []]));
  for (const s of r.screens) for (const target of opens.get(s)) openers.get(target).push(s);
  const people = usersOf(r.screens, (s) => [...opens.get(s), ...openers.get(s)]);
  const used = new Map();
  for (const s of r.screens) for (const who of people.get(s)) used.set(who, used.get(who) || []).get(who).push(s);
  for (const [who, screens] of used) used.set(who, entries(screens, opens));
  return { named, openers, people, used, at: new Map(r.screens.map((s, i) => [s, i])), examples: examplesOf(r.model) };
}

// Built once per result.
function indexed(r) {
  if (!indexes.has(r)) indexes.set(r, indexOf(r));
  return indexes.get(r);
}

// The screens a screen links to: those its people use, and those that open it.
function linksOf(r, screen) {
  const { named, openers, people, used, at } = indexed(r);
  const nav = [...new Set(people.get(screen).flatMap((who) => [...used.get(who)]))].sort((a, b) => at.get(a) - at.get(b));
  return { nav, named, from: openers.get(screen) };
}

// The commands on the rows of each list, each once; a list that is on the screen twice is acted on in the first.
function rowsOf(screen) {
  const on = new Map();
  for (const p of screen.parts) if (isList(p.returns) && !on.has(elementId(p))) on.set(elementId(p), { first: p, acts: [] });
  for (const a of elementsOn(screen, 'command')) if (a.row) on.get(elementId({ name: a.row.list, line: a.row.line })).acts.push(a);
  return on;
}

const systemOf = (r) => (r.model.system?.name ? human(r.model.system.name) : 'Untitled');

/**
 * One screen of frontline()'s result as the full design, for a state of statesOf(screen).
 * theme is what readTokens gave, left out for the plain one.
 * press is the part of the screen to mark, whose button links to next; to(screen) gives the address of another screen.
 *
 * # Performance & Risk Budget
 * - Tier: P1 (< 300 ms)
 * - Complexity: O(P + N) in the screen's parts and the screens its people use, after one O(S + P) index per result
 * - Cyclomatic Complexity (CC): 9 measured, its helpers at most 7; target <= 12
 * - Branch Coverage: 100% measured; target >= 80%
 * - CRAP Score: 9.0 measured; threshold <= 15
 * - Caching: the index of links, in a WeakMap keyed by the result
 */
export function drawScreen(r, { screen, state = 'normal', press = null, next = '#', theme = null, to = (s) => `#${encodeURIComponent(s.name)}` }) {
  const links = linksOf(r, screen);
  const here = (s) => (s === screen ? ' aria-current="page"' : links.from.includes(s) ? ' aria-current="true"' : '');
  const nav = links.nav.map((s) => `<a href="${esc(to(s))}"${here(s)}>${esc(titleOf(s))}</a>`).join('');
  const back = links.from.map((s) => `<a class="g-back" href="${esc(to(s))}">Back to ${esc(titleOf(s))}</a>`).join('');
  const o = { state, press, next, to, links, rows: rowsOf(screen), examples: indexed(r).examples };
  const draw = (ps) => ps.map((p) => `<section class="g-part${screen.stated ? '' : ' is-pending'}">${screen.stated ? '' : '<p class="f-tag">Suggested, not in the model</p>'}`
    + `${p.kind === 'command' ? form(p, o) : view(p, o)}</section>`).join('');
  const parts = screen.parts.filter((p) => !p.row);
  const [main, side] = [parts.filter((p) => !p.aside), parts.filter((p) => p.aside)];
  const body = main.length && side.length ? `<div class="g-split"><div>${draw(main)}</div><div>${draw(side)}</div></div>` : draw(parts);
  return `<div class="gen gen--design"${theme ? ` style="${esc(styleOf(theme))}"` : ''}><nav class="g-nav" aria-label="Screens"><b>${esc(systemOf(r))}</b><span class="g-links">${nav}</span><span class="g-who">${screen.actors.map((a) => esc(a.name)).join(', ')}</span></nav>`
    + `<div class="g-body">${back}<h2 class="g-title">${esc(titleOf(screen))}</h2>${body}</div></div>`;
}

/* ---------- the page ---------- */

// A section of the page: hidden until a link names it, so the page needs no script.
const section = (id, title, more, body = '') => `<section id="${id}"><header class="p-bar"><a href="#top">All screens and flows</a><h1>${title}</h1>${more}</header>${body}</section>`;

function screenSections(r, { screen, id, to }) {
  const states = statesOf(screen);
  const at = (i) => (i ? `${id}-${i}` : id);
  return states.map(({ id: state, label }, i) => {
    const links = states.map((s, n) => `<a href="#${at(n)}"${n === i ? ' aria-current="true"' : ''}>${esc(s.label)}</a>`).join('');
    const title = `${esc(screen.name || titleOf(screen))}${i ? `, ${esc(label)}` : ''}`;
    return section(at(i), title, `<nav class="p-links" aria-label="States">${links}</nav>`, drawScreen(r, { screen, state, to }));
  }).join('\n');
}

const said = (label, names) => (names.length ? `<li>${label} ${names.map(esc).join(', ')}</li>` : '');

function flowSections(r, { flow, stops }, id, to) {
  const end = `${id}-end`;
  const drawn = stops.map((s, i) => {
    const next = i + 1 < stops.length ? `${id}-${i + 2}` : end;
    const told = [said('Who:', s.who), said('Sees:', s.sees), said('Presses:', s.press ? [s.press] : []), said('Records:', s.records), ...s.gaps.map((g) => `<li>Not stated: ${esc(g.text)}</li>`)].join('');
    const go = s.pressed ? '' : `<a class="p-next" href="#${next}">${next === end ? 'Finish' : 'Next stop'}</a>`;
    return section(`${id}-${i + 1}`, `${esc(human(flow.name))}, stop ${i + 1} of ${stops.length}`, `<ul>${told}</ul>${go}`, s.screen ? drawScreen(r, { screen: s.screen, press: s.pressed, next: `#${next}`, to }) : '');
  });
  return [...drawn, section(end, `${esc(human(flow.name))} is complete`, `<p>${count(stops.length, 'stop')} on ${count(new Set(stops.map((s) => s.screen).filter(Boolean)).size, 'screen')}.</p><p><a class="p-next" href="#${id}-1">Start again</a></p>`)].join('\n');
}

function overview(r, { file, theme, tokens, flows, idOf }) {
  const other = r.otherGaps.filter((g) => g.id !== 'no-flow').length + r.coverage.reduce((n, i) => n + (i.id === 'stale-front-fact' ? i.findings.length : 0), 0);
  const flowList = flows.map(({ flow: f, stops }, i) => `<li><a href="#f${i + 1}-1">${esc(human(f.name))}</a>${f.description ? ` ${esc(f.description)}` : ''} (${count(stops.length, 'stop')})</li>`);
  const screens = r.screens.map((s) => {
    const states = statesOf(s).slice(1).map((x, i) => `<a href="#${idOf.get(s)}-${i + 1}">${esc(x.label)}</a>`).join('');
    return `<li><a href="#${idOf.get(s)}">${esc(titleOf(s))}</a>${s.stated ? '' : ' <b class="f-mark">Suggested, not in the model</b>'}${states ? `<span class="p-links">${states}</span>` : ''}</li>`;
  });
  return `<section id="top"><h1>${esc(systemOf(r))}</h1>
<p>The full design of ${esc(file)}, drawn from the model. ${indexed(r).examples.any ? "Example values come from the model's scenarios, and grey bars stand where no scenario gives one" : 'The model holds no examples, so grey bars stand where a value would be'}, and red marks what the model leaves unsaid. The buttons work inside a flow.</p>
<p>${theme ? `The look comes from ${esc(tokens)}. A font shows only where it is installed.` : "No tokens file was given, so this is frontline's plain theme."}</p>
<h2>Flows</h2>${flowList.length ? `<ul>${flowList.join('')}</ul>` : '<p>The model has no flow, so there is no path to walk through.</p>'}
<h2>Screens</h2>${screens.length ? `<ul>${screens.join('')}</ul>` : '<p>The model has no screens.</p>'}
${other ? `<p>${count(other, 'other gap')} ${other === 1 ? 'is' : 'are'} not drawn here. Run <code>frontline-axi check ${esc(file)}</code> to list ${other === 1 ? 'it' : 'them'}.</p>` : ''}</section>`;
}

/**
 * The whole design as one page, in the theme readTokens gave from the file named tokens, or in the plain one (FR-015): every screen in every state and every stop of every flow, reached by links, with no script and nothing loaded.
 *
 * # Performance & Risk Budget
 * - Tier: P1 (< 300 ms)
 * - Complexity: O(D) in what is drawn: each screen once for each of its states and once for each flow stop on it
 * - Cyclomatic Complexity (CC): 6 measured, its helpers at most 7; target <= 12
 * - Branch Coverage: 100% measured; target >= 80%
 * - CRAP Score: 7.0 measured, its highest helper; threshold <= 15
 * - Caching: none
 */
export function drawPage(r, { file = 'model.dsl', theme = null, tokens = 'the tokens file' } = {}) {
  const flows = walk(r);
  const idOf = new Map(r.screens.map((s, i) => [s, `s${i + 1}`]));
  const to = (s) => `#${idOf.get(s)}`;
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
<title>${esc(systemOf(r))}: the full design</title>
<style>${CSS}${theme ? `.gen--design { ${styleOf(theme)} }` : ''}${PAGE}</style>
</head>
<body>
<main>
${r.screens.map((screen) => screenSections(r, { screen, id: idOf.get(screen), to })).join('\n')}
${flows.map((f, i) => flowSections(r, f, `f${i + 1}`, to)).join('\n')}
${overview(r, { file, theme, tokens, flows, idOf })}
</main>
</body>
</html>
`;
}

/* ---------- styles ---------- */

const RING = 'outline: 3px solid #111; outline-offset: 3px; box-shadow: 0 0 0 3px #fff;'; // FR-026: white beside near-black shows on any colour

/** The styles of drawScreen's HTML, every one inside .gen--design, with the plain theme's values. */
export const CSS = `
.gen--design {
  ${styleOf(PLAIN)}
  container-type: inline-size; background: var(--t-canvas); color: var(--t-on-canvas); font: var(--t-weight) var(--t-size)/var(--t-line) var(--t-font); text-align: left; overflow-wrap: anywhere;
  & *, & *::before { box-sizing: border-box; }
  & :is(h2, h3, p, dl, dd) { margin: 0; padding: 0; }
  & :is(button, input) { font: inherit; color: inherit; }
  & i { font-style: normal; font-weight: var(--t-weight); color: var(--t-muted); }
  & :is(h2, h3) { font-family: var(--t-heading); font-weight: var(--t-heading-weight); }
  & h3 { font-size: var(--t-section); line-height: 1.2; }
  .g-nav { display: flex; flex-wrap: wrap; align-items: center; gap: 0.25rem 1.5rem; padding: 0.6rem calc(var(--t-space) * 1.6); background: var(--t-nav); color: var(--t-on-nav); border-bottom: var(--t-line-width) solid var(--t-border); }
  .g-nav b { font-family: var(--t-heading); font-weight: var(--t-heading-weight); }
  .g-links { display: flex; flex-wrap: wrap; gap: 0.25rem; }
  .g-links a { display: inline-flex; align-items: center; min-height: 2.5rem; padding: 0 0.8rem; border-radius: var(--t-radius); color: inherit; text-decoration: none; }
  .g-links a:is(:hover, [aria-current]) { text-decoration: underline; text-decoration-thickness: 2px; text-underline-offset: 0.4em; }
  .g-links a[aria-current] { font-weight: var(--t-strong); }
  .g-who { margin-left: auto; font-size: var(--t-small); }
  :is(.g-body, .g-split, .g-split > div) { display: grid; gap: calc(var(--t-space) * 1.4); align-items: start; }
  .g-split { grid-template-columns: minmax(0, 1.55fr) minmax(0, 1fr); }
  .g-body { width: 100%; max-width: var(--t-content); margin: 0 auto; padding: calc(var(--t-space) * 1.8) calc(var(--t-space) * 1.6) calc(var(--t-space) * 2.4); }
  .g-back { justify-self: start; display: inline-flex; align-items: center; min-height: 2.5rem; color: inherit; }
  .g-title { font-size: var(--t-title); line-height: 1.1; letter-spacing: var(--t-title-spacing); }
  .g-part { position: relative; color: var(--t-text); min-width: 0; padding: calc(var(--t-space) * 1.4); background: var(--t-surface); border: var(--t-line-width) solid var(--t-border); border-radius: var(--t-card); box-shadow: var(--t-shadow); }
  .g-form { display: grid; gap: var(--t-space); max-width: 30rem; }
  .g-field { display: grid; gap: 0.3rem; font-size: var(--t-small); font-weight: var(--t-strong); }
  .g-field input { width: 100%; min-width: 0; min-height: var(--t-control); padding: 0 0.75rem; background: var(--t-surface); border: max(1px, var(--t-line-width)) solid var(--t-muted); border-radius: var(--t-radius); font-size: var(--t-size); font-weight: var(--t-weight); }
  .g-check { display: inline-flex; align-items: center; gap: 0.5rem; min-height: var(--t-control); font-size: var(--t-small); }
  .g-check input { width: 1.5rem; height: 1.5rem; margin: 0; accent-color: var(--t-accent); }
  .g-btn { display: inline-flex; align-items: center; justify-self: start; min-height: var(--t-control); padding: 0 1.2rem; border: max(1px, var(--t-line-width)) solid var(--t-accent); border-radius: var(--t-radius); background: var(--t-accent); color: var(--t-on-accent); font-weight: var(--t-strong); text-decoration: none; cursor: pointer; }
  .g-head { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: end; gap: 0.75rem; }
  .g-head > * { max-width: 100%; }
  .g-cards { list-style: none; display: grid; grid-template-columns: repeat(auto-fill, minmax(min(13.5rem, 100%), 1fr)); gap: var(--t-space); margin: var(--t-space) 0 0; padding: 0; }
  .g-cards li { position: relative; display: grid; align-content: start; gap: 0.4rem; min-width: 0; padding: var(--t-space); border: max(1px, var(--t-line-width)) solid var(--t-border); border-radius: var(--t-card); }
  .g-cards p { min-width: 0; }
  .g-cards p > span:first-child { display: block; font-size: var(--t-small); color: var(--t-muted); }
  .g-table tbody tr { position: relative; }
  .g-open { color: inherit; border-bottom: 2px solid; }
  .g-open::after { content: ""; position: absolute; inset: 0; border-radius: inherit; }
  :is(li, tr):has(> :first-child .g-open:hover) { outline: 2px solid var(--t-accent); }
  .g-acts { position: relative; z-index: 1; display: flex; flex-wrap: wrap; align-items: end; gap: 0.6rem; }
  .g-act { display: flex; flex-wrap: wrap; align-items: end; gap: 0.6rem; }
  .g-act .g-field { width: 11rem; max-width: 100%; }
  .g-detail { display: flex; flex-wrap: wrap; gap: var(--t-space) calc(var(--t-space) * 2.4); margin-top: var(--t-space); }
  .g-detail > div { max-width: 100%; }
  .g-detail dt { font-size: var(--t-small); color: var(--t-muted); }
  .g-detail dd { font-size: var(--t-section); font-weight: var(--t-strong); }
  .g-table { width: 100%; margin-top: var(--t-space); border-collapse: collapse; font-variant-numeric: tabular-nums; }
  .g-table th { padding: 0 0.75rem 0.5rem 0; text-align: left; font-size: var(--t-small); font-weight: var(--t-strong); color: var(--t-muted); }
  .g-table td { padding: 0.7rem 0.75rem 0.7rem 0; border-top: var(--t-line-width) solid var(--t-border); }
  .g-pages { display: flex; gap: var(--t-space); margin-top: var(--t-space); }
  .g-pages button { min-height: 2.5rem; padding: 0; border: 0; background: none; text-decoration: underline; cursor: pointer; }
  .g-bar { display: inline-block; max-width: 100%; height: 0.7em; background: var(--t-border); vertical-align: middle; }
  .g-error { padding: 0.7rem 0.9rem; background: var(--t-danger-soft); color: var(--t-danger); border-radius: var(--t-radius); font-weight: var(--t-strong); }
  .g-lag { margin-top: var(--t-space); padding: 0.6rem 0.9rem; border: 1px dashed var(--t-muted); border-radius: var(--t-radius); color: var(--t-muted); }
  .g-note { margin-top: 0.5rem; font-size: var(--t-small); color: var(--t-muted); }
  .g-empty { max-width: 34rem; padding: calc(var(--t-space) * 1.5) 0; color: var(--t-muted); }
  .f-film, .f-tag { background: #c8152f; color: #fff; font: 600 0.875rem/1.4 system-ui, sans-serif; }
  .f-film { margin-top: 0.75rem; padding: 0.55rem 0.8rem; }
  .f-tag { position: absolute; top: -0.8rem; right: 0.8rem; padding: 0.1rem 0.6rem; }
  .is-pending { border: 2px dashed #c8152f; }
  :is(:focus-visible, .is-next) { ${RING} }
  .is-next:focus-visible { outline-offset: 9px; box-shadow: 0 0 0 3px #fff, 0 0 0 6px #111, 0 0 0 9px #fff; }
  @container (max-width: 40rem) {
    .g-split { grid-template-columns: minmax(0, 1fr); }
    .g-table :is(tbody, tr, td), .g-table { display: block; }
    .g-table thead { display: none; }
    .g-table tr { padding: 0.8rem 0; border-top: var(--t-line-width) solid var(--t-border); }
    .g-table td { padding: 0.15rem 0; border: 0; }
    .g-table td::before { content: attr(data-label) " "; color: var(--t-muted); font-size: var(--t-small); }
  }
}
`;

const PAGE = `
body { margin: 0; background: #fff; color: #1c1c1c; font: 1rem/1.5 system-ui, sans-serif; overflow-wrap: anywhere; }
main > section { display: none; }
main > section:target { display: flex; flex-direction: column; min-height: 100vh; }
main .gen--design { flex: 1; }
#top { display: block; }
main > section:target ~ #top { display: none; }
#top { max-width: 60rem; margin: 0 auto; padding: 2rem 1.5rem; }
#top li { margin: 0.6rem 0; }
h1 { margin: 0; font-size: 1.1rem; } #top h1 { font-size: 1.75rem; } h2 { font-size: 1.25rem; }
.p-bar { padding: 0.75rem 1.5rem; border-bottom: 2px solid #1c1c1c; }
.p-bar ul { display: flex; flex-wrap: wrap; gap: 0 1.5rem; margin: 0; padding: 0; list-style: none; }
.p-bar p { margin: 0.25rem 0; }
.p-links { display: flex; flex-wrap: wrap; gap: 0.25rem 1.25rem; }
:is(.p-bar, .p-links, #top) a { display: inline-block; min-height: 1.5rem; color: #1c1c1c; }
.p-links a[aria-current] { font-weight: 700; text-decoration-thickness: 3px; }
.p-bar .p-next { margin-top: 0.4rem; padding: 0.4rem 1rem; background: #1c1c1c; color: #fff; }
.f-mark { color: #b01028; }
:is(.p-bar, #top) a:focus-visible { ${RING} }
`;

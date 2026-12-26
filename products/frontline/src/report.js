// The printed text: contract 1.5's coverage sentences, the other gaps and check()'s findings.
import { elementsOn, factsOf, fromLine, isList, keysOf, lineOf } from './screens.js';
import { namedBy } from './coverage.js';

const and = (xs) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const named = (list) => (list.length ? ` (${list.map((s) => s.name).join(', ')})` : '');
// Owner decision 2026-12-25: a suggested screen says who uses it, the actors of the commands placed on it.
export const usedBy = (s) => (s.actors.length ? `used by: ${s.actors.map((a) => a.name).join(', ')}` : 'who reads it not stated');
const suggestedNames = (list) => (list.length ? ` (${list.map((s) => `${s.name}, ${usedBy(s)}`).join('; ')})` : '');

function itemText(item, at, text) {
  const { id, entries } = item;
  if (id === 'unoffered-command') return entries.map((e) => `${e.name} (${e.actor}${e.planned ? ', planned' : ''}), ${at(e.line)}`).join('; ');
  if (id === 'unshown-read-model') return unshownText(entries, at, text);
  if (id === 'unmessaged-refusal') return entries.map((e) => `${e.code} on ${e.screen} (${at(e.line)})`).join('; ');
  if (id === 'list-without-empty') return entries.map((e) => `${e.name} on ${e.screen} (${at(e.line)})`).join('; ');
  return entries.map((e) => `${namedBy(e)}, which the model no longer has (${at(e.line)})`).join('; ');
}

function unshownText(entries, at, text) {
  const ref = (e) => `${e.name} (${at(e.line)})`;
  const meant = entries.filter((e) => e.meant);
  const unknown = entries.filter((e) => !e.meant);
  const since = ['', 'since it has no', 'since neither has'][unknown.length] || 'since none has';
  const parts = [];
  if (meant.length) parts.push(and(meant.map(ref)));
  if (unknown.length) parts.push(`cannot tell for ${and(unknown.map(ref))}, ${since} a trigger, @query or @projection`);
  for (const e of entries) for (const p of e.timers) parts.push(`${e.name} is also read by a timer policy (${at(fromLine(p, e.name, text))})`);
  return parts.join('; ');
}

const TITLES = [
  'A command a person starts that no screen offers',
  'A read model meant for people that no screen shows',
  'A refusal code with no message',
  'A list with no empty state',
  'A screen element that names something the model no longer has',
];

/** Each coverage item's sentence, followed by its note when it has one. */
export function coverageItems(items, at, text) {
  return items.map((item, i) => {
    const none = item.id === 'list-without-empty' && !item.lists ? 'nothing to check, since no read model says returns=list or page' : 'none';
    const out = [`${TITLES[i]}: ${item.entries.length ? itemText(item, at, text) : none}.`];
    const later = item.later || [];
    if (later.length) out.push(`${and(later.map((l) => `${l.code} (${at(l.line)})`))} ${later.length === 1 ? 'is' : 'are'} reported under item 1, since no screen can cause ${later.length === 1 ? 'it' : 'them'} yet.`);
    return out;
  });
}

/** The coverage items as numbered lines, each note indented under its item. */
export const coverageLines = (items, at, text) => coverageItems(items, at, text).flatMap(([main, ...notes], i) => [`${i + 1}. ${main}`, ...notes.map((n) => `   ${n}`)]);

// The read models on each screen that a list opens, with their keys, by the screen's name.
function openedViews(model, overlay) {
  const on = new Map(model.views.map((v) => [factsOf(overlay, 'view', v).opens, []]));
  for (const v of model.views) {
    const names = new Set(v.triggers.filter((t) => t.type === 'ui' && t.name).map((t) => t.name));
    for (const name of names) on.get(name)?.push({ name: v.name, keys: keysOf(overlay, v) });
  }
  return on;
}

// The keys of the screen a list opens that no row, and nothing the list was asked for, gives.
function keylessRows(v, screen, on) {
  const known = new Set([...v.shape, ...v.paramDefs].map((f) => f.name));
  return on.get(screen).flatMap(({ name, keys }) => {
    const missing = keys.filter((key) => !known.has(key));
    return missing.length ? [{ id: 'row-without-key', message: `A row of ${v.name} opens ${screen} and does not say which ${name} to show: it has no ${missing.join(' or ')}`, line: lineOf(v, 'front', 'opens') }] : [];
  });
}

/** FR-033: cards and opens on a read model with no rows, and a list whose row does not say which one of the screen it opens to show. */
function layoutGaps(model, overlay) {
  const on = openedViews(model, overlay);
  return model.views.flatMap((v) => {
    const facts = factsOf(overlay, 'view', v);
    if (isList(v.query?.returns)) return facts.opens ? keylessRows(v, facts.opens, on) : [];
    return ['cards', 'opens'].filter((fact) => fact in facts)
      .map((fact) => ({ id: 'front-not-a-list', message: `@front.${fact} on ${v.name} is not drawn, since the model does not say it returns a list or page`, line: lineOf(v, 'front', fact) }));
  });
}

/** Model-level gaps as data: id inputs a person types on a stated screen, layout facts that cannot be drawn, actors with no stated screen, and a model with no flow. */
export function otherGaps(model, screens, overlay) {
  const out = [];
  const stated = screens.filter((s) => s.stated);
  for (const s of stated) {
    for (const p of elementsOn(s, 'command')) for (const g of p.gaps) out.push({ id: 'typed-input', message: `${g.input} is typed in by the person, since nothing on the screen supplies it`, line: g.line });
  }
  for (const g of layoutGaps(model, overlay)) out.push(g);
  const seen = new Set(stated.flatMap((s) => s.actors.map((a) => a.name)));
  for (const a of (model.actors || []).filter((x) => !seen.has(x.name))) out.push({ id: 'actor-without-screen', message: `${a.name} has no screen`, line: a.line });
  if (!(model.flows || []).length) out.push({ id: 'no-flow', message: 'The model has no flow, so the prototype has no path', line: null });
  return out;
}

/** One other gap as the sentence the report and the page print. */
export const gapLine = (g, at) => `${g.message}${typeof g.line === 'number' ? ` (${at(g.line)})` : ''}.`;

/** One of check()'s findings as the report and the page print it; an accepted one carries its reason, as eventline-axi validate shows it. */
export const findingLine = (f, at) => `${f.rule}: ${f.message}${f.accepted ? ` (accepted: ${f.accepted.reason})` : ''}${f.line ? ` (${at(f.line)})` : ''}`;

/** The whole printed text. */
export function reportText({ file, out, screens, gaps, items, findings, text }) {
  const at = (line) => `${file}:${line}`;
  const stated = screens.filter((s) => s.stated);
  const suggested = screens.filter((s) => !s.stated);
  const lines = [`frontline ${file}: ${plural(stated.length, 'stated screen')}${named(stated)}, ${suggested.length} suggested${suggestedNames(suggested)}`];
  if (out) lines.push(`wireframe: ${out}`);
  lines.push('', 'Coverage', ...coverageLines(items, at, text), '', 'Other gaps');
  lines.push(...(gaps.length ? gaps.map((g) => `- ${gapLine(g, at)}`) : ['- none']), '', 'eventline findings');
  lines.push(...(findings.length ? findings.map((f) => `- ${findingLine(f, at)}`) : ['- none']));
  return `${lines.join('\n')}\n`;
}

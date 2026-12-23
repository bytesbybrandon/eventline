// The timeline: one entry per change to the model or the .arch text, with the lines it wrote and what it did to the
// diagram. Entries are facts about that moment, so later changes never rewrite them.
import { DRAFT_IMPORTED } from './decider.js';
import { project } from './projection.js';

// Older entries drop off, so a long session can't fill the browser's storage.
export const HISTORY_LIMIT = 100;

const linesOf = (text) => String(text ?? '').split('\n').map((l) => l.trim()).filter(Boolean);

// The lines only one of the texts has, counting repeats. Moving a line is no change.
// Counts the other text's lines once, so a long model text is compared in linear time (spec 005).
function without(lines, others) {
  const left = new Map();
  for (const l of others) left.set(l, (left.get(l) ?? 0) + 1);
  return lines.filter((l) => {
    const n = left.get(l);
    if (n) left.set(l, n - 1);
    return !n;
  });
}
const lineChanges = (before, after) => ({ added: without(linesOf(after), linesOf(before)), removed: without(linesOf(before), linesOf(after)) });

// Turning a module on is a side effect of the line that needs it, so `uses` shows only when nothing else changed.
function archChanges(before, after) {
  const all = lineChanges(before, after);
  const rest = (lines) => lines.filter((l) => !/^uses\b/.test(l));
  const other = { added: rest(all.added), removed: rest(all.removed) };
  return other.added.length || other.removed.length ? other : all;
}

const described = (n) => (n.detail ? `${n.label} (${n.detail})` : n.label);

function nodeChange(old, n) {
  if (old.label !== n.label) return [{ id: n.id, from: old.label, to: n.label }];
  return described(old) === described(n) ? [] : [{ id: n.id, from: described(old), to: described(n) }];
}

function viewChanges(before, after) {
  const byId = (xs) => new Map(xs.map((x) => [x.id, x]));
  const oldNodes = byId(before.nodes), newNodes = byId(after.nodes), oldEdges = byId(before.edges), newEdges = byId(after.edges), oldGroups = byId(before.groups), newGroups = byId(after.groups);
  return {
    nodesAdded: after.nodes.filter((n) => !oldNodes.has(n.id)).map(({ id, label }) => ({ id, label })),
    nodesRemoved: before.nodes.filter((n) => !newNodes.has(n.id)).map((n) => n.label),
    nodesChanged: after.nodes.flatMap((n) => (oldNodes.has(n.id) ? nodeChange(oldNodes.get(n.id), n) : [])),
    edgesAdded: after.edges.filter((e) => !oldEdges.has(e.id)).length,
    edgesRemoved: before.edges.filter((e) => !newEdges.has(e.id)).length,
    edgesChanged: after.edges.filter((e) => oldEdges.has(e.id) && oldEdges.get(e.id).label !== e.label).length,
    groupsAdded: after.groups.filter((g) => !oldGroups.has(g.id)).map((g) => g.label),
    groupsRemoved: before.groups.filter((g) => !newGroups.has(g.id)).map((g) => g.label),
  };
}

const count = (n) => `${n} line${n === 1 ? '' : 's'}`;

// `after` with an entry for the event that led to it, when it changed anything. An import starts a new history.
export function record(before, after, event) {
  if (event.name === DRAFT_IMPORTED) return after;
  const lines = archChanges(before.arch, after.arch);
  const model = lineChanges(before.draft?.source.text, after.draft?.source.text);
  const modelChanged = model.added.length > 0 || model.removed.length > 0;
  if (!modelChanged && !lines.added.length && !lines.removed.length) return after;

  const summary = modelChanged ? `Model text: ${count(model.added.length)} added, ${count(model.removed.length)} removed.` : null;
  const entry = { id: event.id, at: event.at, name: event.name, summary, lines, changes: viewChanges(project(before), project(after)) };
  return { ...after, history: [...before.history, entry].slice(-HISTORY_LIMIT) };
}

const isText = (x) => typeof x === 'string';
const texts = (xs) => Array.isArray(xs) && xs.every(isText);
const all = (xs, keys) => Array.isArray(xs) && xs.every((x) => x && keys.every((k) => isText(x[k])));

// Whether an entry from a file or link has the shape above.
export function isEntry(e) {
  const c = e?.changes;
  return Boolean(c && e.lines) && [e.id, e.at, e.name].every(isText) && (e.summary === null || isText(e.summary))
    && texts(e.lines.added) && texts(e.lines.removed)
    && all(c.nodesAdded, ['id', 'label']) && all(c.nodesChanged, ['id', 'from', 'to'])
    && [c.nodesRemoved, c.groupsAdded, c.groupsRemoved].every(texts)
    && [c.edgesAdded, c.edgesRemoved, c.edgesChanged].every(Number.isInteger);
}

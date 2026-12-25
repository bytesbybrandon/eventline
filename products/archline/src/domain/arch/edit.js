// Edits made from the UI (header toggles, the Services and Data tabs) rewrite only the statements they change, so the rest of
// the text, comments included, stays as the user wrote it.
import { parseArch } from './index.js';
import { targetKey, runKey } from './modules/deploy.js';
import { primaryTarget } from './modules/data.js';
import { DEFAULT_LOAD } from '../load.js';
import { FAILURE_OPTIONS } from '../failure.js';

// A context-qualified name such as Sales.Order is written bare (spec 009 B8).
const NAME = /^[A-Za-z_][A-Za-z0-9_.-]*$/;
/**
 * Writes a name bare when it is a plain or context-qualified name, else quoted with its quotes and backslashes escaped.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(n) where n = characters in the name
 * - Cyclomatic Complexity (CC): 2 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 2.0 measured; threshold <= 10
 * - Caching: none
 */
export const quote = (name) => (NAME.test(name) ? name : `"${String(name).replace(/["\\]/g, '\\$&')}"`);

// `refs` hold the draft's ids ({ id, kind, name }) and scoped names (see scopedOf). A line written here names an element by
// #id when the model gives it one, so a rename in eventline keeps the line, and the text is read with them so lines written
// either way are found.
const SERVICE = ['service'];
const READ_MODEL = ['read-model'];
const COMMAND = ['command'];
/**
 * Names an element by #id when the refs give it one of these kinds, else by its quoted name.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(i) where i = refs.ids, a find over the ids
 * - Cyclomatic Complexity (CC): 4 measured, its callbacks at most 2; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 4.0 measured; threshold <= 10
 * - Caching: none
 */
export const refFor = (refs, kinds, name) => {
  const found = (refs?.ids || []).find((x) => kinds.includes(x.kind) && x.name === name);
  return found ? `#${found.id}` : quote(name);
};
/**
 * Parses the text with the refs, or with no names when there are none.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(L), one parseArch of the text with the refs
 * - Cyclomatic Complexity (CC): 2 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 2.0 measured; threshold <= 10
 * - Caching: none
 */
const read = (text, refs) => parseArch(text, refs ?? {});
/**
 * Whether two names are the same, ignoring case.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(1)
 * - Cyclomatic Complexity (CC): 1 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 1.0 measured; threshold <= 10
 * - Caching: none
 */
const sameName = (a, b) => String(a).toLowerCase() === String(b).toLowerCase();
/**
 * The overlay of `ready`: the caller's parse of `text` when nothing had to be turned on, else a new parse, so a change
 * parses its text once in the common case (#251). The decider keeps the parse of the current text as `archOverlay`.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(1) when the passed overlay is of this text, else O(L), one parse of ready
 * - Cyclomatic Complexity (CC): 3 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 3.0 measured; threshold <= 10
 * - Caching: none
 */
const overlayOf = (text, ready, refs, overlay) => (overlay && ready === text ? overlay : read(ready, refs).overlay);

/**
 * The style line for a mode, persistence and topology.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(1)
 * - Cyclomatic Complexity (CC): 1 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 1.0 measured; threshold <= 10
 * - Caching: none
 */
const styleLine = (s) => `style ${s.mode} ${s.persistence} ${s.topology}`;
/**
 * The group line (shared store) or unit line (shared deployment) for a grouping and its service refs.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(n) where n = service refs
 * - Cyclomatic Complexity (CC): 2 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 2.0 measured; threshold <= 10
 * - Caching: none
 */
const groupingLine = ({ label, share, refs }) => `${share === 'store' ? 'group' : 'unit'} ${quote(label)} { services: ${refs.join(', ')} }`;

/**
 * changes: { at: 0-based line index, remove: line count, lines: replacement }. Applied bottom-up so indexes hold.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(L · k + k log k) where k = changes, a splice over the lines per change
 * - Cyclomatic Complexity (CC): 2 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 2.0 measured; threshold <= 10
 * - Caching: none
 */
function edit(text, changes) {
  const ls = String(text).split('\n');
  for (const c of [...changes].sort((a, b) => b.at - a.at)) ls.splice(c.at, c.remove, ...c.lines);
  return ls.join('\n');
}
/**
 * The change that replaces a statement, all its lines, with the given lines.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(1)
 * - Cyclomatic Complexity (CC): 1 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 1.0 measured; threshold <= 10
 * - Caching: none
 */
const replace = (st, lines) => ({ at: st.line - 1, remove: st.endLine - st.line + 1, lines });
/**
 * Adds a line at the end of the text, after dropping trailing blank space.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(L), a trim and a copy of the text
 * - Cyclomatic Complexity (CC): 2 measured; target <= 8
 * - Branch Coverage: 50% measured; target >= 90%, below target
 * - CRAP Score: 2.5 measured; threshold <= 10
 * - Caching: none
 */
const append = (text, line) => {
  const t = String(text).replace(/\s+$/, '');
  return `${t}${t ? '\n' : ''}${line}\n`;
};

/**
 * The overlay's groupings: style's groups, then deploy's units.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(g) where g = groups and units
 * - Cyclomatic Complexity (CC): 1 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 1.0 measured; threshold <= 10
 * - Caching: none
 */
const groupingsOf = (overlay) => [...overlay.style.groups, ...overlay.deploy.units];
/**
 * The scale lines that size the unit or service with this key.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(s · u) where s = scale lines, u = units, a find over units per scale
 * - Cyclomatic Complexity (CC): 1 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 1.0 measured; threshold <= 10
 * - Caching: none
 */
const scalesFor = (overlay, key, ids) => overlay.deploy.scales.filter((s) => targetKey(overlay.deploy.units, s.target, ids) === key);

/**
 * Writes the style line in place of the current one, or after the header lines.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(L), one edit, plus one parse when no overlay is passed
 * - Cyclomatic Complexity (CC): 5 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 5.0 measured; threshold <= 10
 * - Caching: none
 */
export function setStyle(text, style, overlay = parseArch(text).overlay) {
  const current = overlay.style.style;
  if (current) return edit(text, [replace(current, [styleLine(style)])]);
  const after = overlay.core.uses ?? overlay.core.arch;
  return edit(text, [{ at: after ? after.endLine : 0, remove: 0, lines: [styleLine(style)] }]);
}

/**
 * Appends a group or unit line, turning on the modules it needs.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(L + n · i) where n = names, i = refs.ids, a find over ids per name
 * - Cyclomatic Complexity (CC): 2 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 2.0 measured; threshold <= 10
 * - Caching: none
 */
export const addGrouping = (text, { names, ...grouping }, refs, overlay) => append(
  enable(text, ['style', ...(grouping.share === 'deployment' ? ['deploy'] : [])], overlay),
  groupingLine({ ...grouping, refs: names.map((n) => refFor(refs, SERVICE, n)) }),
);

/**
 * The run lines for the unit, service or worker with this key.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(r · u) where r = run lines, u = units, a find over units per run
 * - Cyclomatic Complexity (CC): 1 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 1.0 measured; threshold <= 10
 * - Caching: none
 */
const runsFor = (overlay, key, ids) => overlay.deploy.runs.filter((r) => runKey(overlay.deploy.units, r.target, ids) === key);
/**
 * The primary lines that set up the store with this key.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(p · g) where p = primary lines, g = groupings, rebuilt and searched per primary
 * - Cyclomatic Complexity (CC): 1 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 1.0 measured; threshold <= 10
 * - Caching: none
 */
const primariesFor = (overlay, key, ids) => overlay.data.primaries.filter((p) => primaryTarget(groupingsOf(overlay), p.target, ids) === key);

/**
 * Writes one line for something: in place of the first line it has, dropping any others, or at the end. A null line
 * removes it.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(L · k) where k = existing statements, a splice per one
 * - Cyclomatic Complexity (CC): 4 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 4.0 measured; threshold <= 10
 * - Caching: none
 */
function upsert(text, existing, line) {
  if (!existing.length) return line === null ? text : append(text, line);
  const [current, ...extra] = existing;
  return edit(text, [replace(current, line === null ? [] : [line]), ...extra.map((st) => replace(st, []))]);
}

/**
 * Text written before a module existed doesn't list it in `uses`, which would make its statements errors.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(L), at most one edit, plus one parse when no overlay is passed
 * - Cyclomatic Complexity (CC): 3 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 3.0 measured; threshold <= 10
 * - Caching: none
 */
function enable(text, modules, overlay = parseArch(text).overlay) {
  const { core } = overlay;
  const missing = modules.filter((m) => !core.active.has(m));
  return missing.length ? edit(text, [replace(core.uses, [`uses ${[...core.active, ...missing].join(', ')}`])]) : text;
}

/**
 * The availability target in percent, and the number of zones; null removes the line.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(L), with one parse when a module had to be turned on
 * - Cyclomatic Complexity (CC): 3 measured; target <= 8
 * - Branch Coverage: 50% measured; target >= 90%, below target
 * - CRAP Score: 4.1 measured; threshold <= 10
 * - Caching: none
 */
export function setTarget(text, percent, overlay) {
  const ready = enable(text, ['style', 'deploy'], overlay);
  const { target } = overlayOf(text, ready, undefined, overlay).deploy;
  return upsert(ready, target ? [target] : [], percent && `target ${percent}%`);
}

/**
 * Writes the zones line, or removes it when count is null.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(L), with one parse when a module had to be turned on
 * - Cyclomatic Complexity (CC): 3 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 3.0 measured; threshold <= 10
 * - Caching: none
 */
export function setZones(text, count, overlay) {
  const ready = enable(text, ['style', 'deploy'], overlay);
  const { zones } = overlayOf(text, ready, undefined, overlay).deploy;
  return upsert(ready, zones ? [zones] : [], count && `zones ${count}`);
}

/**
 * The kind, shard, replicas and relay settings of a store or primary, as block entries.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(1)
 * - Cyclomatic Complexity (CC): 5 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 5.0 measured; threshold <= 10
 * - Caching: none
 */
const settings = ({ kind, shard, replicas, relay }) => [
  ...(kind ? [`kind: ${kind}`] : []), ...(shard ? [`shard: ${quote(shard)}`] : []), ...(replicas ? [`replicas: ${replicas}`] : []),
  ...(relay ? [`relay: ${relay}`] : []),
];

/**
 * What a service, unit or worker runs on; null goes back to what the topology implies. A limit stays while it applies.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(L · k + r · u + i) where k = lines replaced, r = run lines, u = units, i = refs.ids
 * - Cyclomatic Complexity (CC): 5 measured; target <= 8
 * - Branch Coverage: 60% measured; target >= 90%, below target
 * - CRAP Score: 6.6 measured; threshold <= 10
 * - Caching: none
 */
export function setRun(text, key, name, on, refs, overlay) {
  const ready = enable(text, ['style', 'deploy'], overlay);
  const existing = runsFor(overlayOf(text, ready, refs, overlay), key, refs?.ids);
  const max = on === 'functions' ? existing[0]?.max : null;
  return upsert(ready, existing, on && `run ${refFor(refs, ['service', 'worker'], name)} on ${on}${max ? ` { max: ${max} }` : ''}`);
}

/**
 * Writes the store line with this id and its read models and settings, turning on the modules it needs.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(L · k + n · i + t) where k = lines replaced, i = refs.ids, n = read models named, t = stores
 * - Cyclomatic Complexity (CC): 1 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 1.0 measured; threshold <= 10
 * - Caching: none
 */
export function setStore(text, { id, label, names, ...rest }, refs, overlay) {
  const ready = enable(text, ['style', 'deploy', 'data'], overlay);
  const line = `store ${quote(label)} { ${[`readmodels: ${names.map((n) => refFor(refs, READ_MODEL, n)).join(', ')}`, ...settings(rest)].join('; ')} }`;
  return upsert(ready, overlayOf(text, ready, refs, overlay).data.stores.filter((s) => s.id === id), line);
}

/**
 * Removes the store lines with this id.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(L · k + t) where k = lines removed, t = stores, plus one parse when no overlay is passed
 * - Cyclomatic Complexity (CC): 2 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 2.0 measured; threshold <= 10
 * - Caching: none
 */
export const removeStore = (text, id, overlay = parseArch(text).overlay) => upsert(text, overlay.data.stores.filter((s) => s.id === id), null);

/**
 * name is null for the one store of a monolith. With nothing set, the line goes away.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(L · k + p · g + i) where k = lines replaced, i = refs.ids, p = primary lines, g = groupings
 * - Cyclomatic Complexity (CC): 3 measured; target <= 8
 * - Branch Coverage: 75% measured; target >= 90%, below target
 * - CRAP Score: 3.1 measured; threshold <= 10
 * - Caching: none
 */
export function setPrimary(text, key, name, values, refs, overlay) {
  const ready = enable(text, ['style', 'deploy', 'data'], overlay);
  const parts = settings(values);
  return upsert(ready, primariesFor(overlayOf(text, ready, refs, overlay), key, refs?.ids), parts.length ? `primary ${name === null ? '' : `${refFor(refs, SERVICE, name)} `}{ ${parts.join('; ')} }` : null);
}

/**
 * cache is { engine, ttl }, or null to follow the model's annotation.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(L · k + c + i) where k = lines replaced, i = refs.ids, c = cache lines
 * - Cyclomatic Complexity (CC): 4 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 4.0 measured; threshold <= 10
 * - Caching: none
 */
export function setCache(text, key, name, cache, refs, overlay) {
  const ready = enable(text, ['style', 'deploy', 'data'], overlay);
  const line = cache && ['cache', refFor(refs, READ_MODEL, name), ...(cache.engine === 'cache' ? [] : [cache.engine]), ...(cache.ttl ? ['ttl', cache.ttl] : [])].join(' ');
  return upsert(ready, overlayOf(text, ready, refs, overlay).data.caches.filter((c) => sameName(c.target, name)), line);
}

/**
 * cdn is { ttl, hit }, or null for none.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(L · k + c + i) where k = lines replaced, i = refs.ids, c = cdn lines
 * - Cyclomatic Complexity (CC): 4 measured; target <= 8
 * - Branch Coverage: 75% measured; target >= 90%, below target
 * - CRAP Score: 4.3 measured; threshold <= 10
 * - Caching: none
 */
export function setCdn(text, key, name, cdn, refs, overlay) {
  const ready = enable(text, ['style', 'deploy', 'data'], overlay);
  const line = cdn && ['cdn', refFor(refs, READ_MODEL, name), ...(cdn.ttl ? ['ttl', cdn.ttl] : []), ...(cdn.hit ? ['hit', `${Math.round(cdn.hit * 100)}%`] : [])].join(' ');
  return upsert(ready, overlayOf(text, ready, refs, overlay).data.cdns.filter((c) => sameName(c.target, name)), line);
}

/**
 * tenancy is { model, field, dedicated }, or null for one tenant.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(L + d) where d = dedicated tenant names
 * - Cyclomatic Complexity (CC): 6 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 6.0 measured; threshold <= 10
 * - Caching: none
 */
export function setTenancy(text, tenancy, overlay) {
  const ready = enable(text, ['style', 'deploy', 'data'], overlay);
  const { tenancy: current } = overlayOf(text, ready, undefined, overlay).data;
  const names = tenancy?.dedicated ?? [];
  return upsert(ready, current ? [current] : [], tenancy && `tenancy ${tenancy.model} by ${tenancy.field}${names.length ? ` { dedicated: ${names.map(quote).join(', ')} }` : ''}`);
}

/**
 * Turns on every module up to flow.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(L), at most one edit, plus one parse when no overlay is passed
 * - Cyclomatic Complexity (CC): 1 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 1.0 measured; threshold <= 10
 * - Caching: none
 */
const enableFlow = (text, overlay) => enable(text, ['style', 'deploy', 'data', 'ops', 'flow'], overlay);
/**
 * The items whose field key matches the name, ignoring case.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(n) where n = items in the list
 * - Cyclomatic Complexity (CC): 1 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 1.0 measured; threshold <= 10
 * - Caching: none
 */
const named = (list, key, name) => list.filter((x) => x[key].toLowerCase() === name.toLowerCase());

/**
 * Choreographed is what a workflow is without a line.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(L · k + w + i) where k = lines replaced, i = refs.ids, w = workflow lines
 * - Cyclomatic Complexity (CC): 2 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 2.0 measured; threshold <= 10
 * - Caching: none
 */
export function setWorkflow(text, name, style, refs, overlay) {
  const ready = enableFlow(text, overlay);
  return upsert(ready, named(overlayOf(text, ready, refs, overlay).flow.workflows, 'name', name), style === 'choreographed' ? null : `workflow ${refFor(refs, COMMAND, name)} ${style}`);
}

/**
 * by is the command that takes it back, 'none' when it is meant to stand, or null while undecided.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(L · k + u + i) where k = lines replaced, i = refs.ids, u = undo lines
 * - Cyclomatic Complexity (CC): 3 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 3.0 measured; threshold <= 10
 * - Caching: none
 */
export function setUndo(text, command, by, refs, overlay) {
  const ready = enableFlow(text, overlay);
  return upsert(ready, named(overlayOf(text, ready, refs, overlay).flow.undos, 'command', command), by && `undo ${refFor(refs, COMMAND, command)} ${by === 'none' ? by : `with ${refFor(refs, COMMAND, by)}`}`);
}

/**
 * Writes the dead-letter line, or removes it when after is null.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(L), with one parse when a module had to be turned on
 * - Cyclomatic Complexity (CC): 3 measured; target <= 8
 * - Branch Coverage: 50% measured; target >= 90%, below target
 * - CRAP Score: 4.1 measured; threshold <= 10
 * - Caching: none
 */
export function setDeadLetter(text, after, overlay) {
  const ready = enableFlow(text, overlay);
  const { deadLetter } = overlayOf(text, ready, undefined, overlay).flow;
  return upsert(ready, deadLetter ? [deadLetter] : [], after && `dead-letter after ${after}`);
}

/**
 * The load and response time of operations without one, as text; null clears a part, and the line goes with the last.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(L), with one parse when a module had to be turned on
 * - Cyclomatic Complexity (CC): 10 measured; target <= 8, over target
 * - Branch Coverage: 91.7% measured; target >= 90%
 * - CRAP Score: 10.1 measured; threshold <= 10, over threshold
 * - Caching: none
 */
function setDefault(text, change, overlay) {
  const ready = enable(text, ['style', 'deploy', 'data', 'ops'], overlay);
  const { fallback } = overlayOf(text, ready, undefined, overlay).ops;
  const { scale, slo } = { scale: fallback?.scale?.text, slo: fallback?.slo?.text, ...change };
  return upsert(ready, fallback ? [fallback] : [], scale || slo ? `default (${scale ?? ''})${slo ? ` -> ${slo}` : ''}` : null);
}
/**
 * Sets the load of the default line, keeping its response time.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(L), see setDefault
 * - Cyclomatic Complexity (CC): 1 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 1.0 measured; threshold <= 10
 * - Caching: none
 */
export const setDefaultLoad = (text, scale, overlay) => setDefault(text, { scale }, overlay);
/**
 * Sets the response time of the default line, keeping its load.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(L), see setDefault
 * - Cyclomatic Complexity (CC): 1 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 1.0 measured; threshold <= 10
 * - Caching: none
 */
export const setResponseTime = (text, slo, overlay) => setDefault(text, { slo }, overlay);

/**
 * An operation's load and consistency; null clears either. Its response time and options stay, and the line goes once
 * nothing is left on it. The first load also writes the default the other operations use, so it can be seen and edited.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(L · k + o + i) where k = lines replaced, i = refs.ids, o = operation lines, up to two parses
 * - Cyclomatic Complexity (CC): 11 measured, its callbacks at most 2; target <= 8, over target
 * - Branch Coverage: 75% measured; target >= 90%, below target
 * - CRAP Score: 12.9 measured; threshold <= 10, over threshold
 * - Caching: none
 */
export function setOperation(text, { kind, name, scale, consistency }, refs, overlay) {
  const enabled = enable(text, ['style', 'deploy', 'data', 'ops'], overlay);
  const found = overlayOf(text, enabled, refs, overlay);
  let ready = enabled;
  const { lines, fallback } = found.ops;
  const same = (l) => l.kind === kind && l.name.toLowerCase() === name.toLowerCase();
  const current = lines.find(same);
  if (!current && !scale && !consistency) return text;
  if (!lines.length && !fallback?.scale) ready = fallback ? setDefaultLoad(ready, DEFAULT_LOAD) : append(ready, `\ndefault (${DEFAULT_LOAD})`);
  const line = operationLine({ kind, ref: operationRef(refs, kind, name), scale, slo: current?.slo, consistency, optionsText: current?.optionsText });
  return upsert(ready, (ready === enabled ? found : read(ready, refs).overlay).ops.lines.filter(same), line);
}

/**
 * Null when nothing is left to say about the operation.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(i) where i = refs.ids
 * - Cyclomatic Complexity (CC): 2 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 2.0 measured; threshold <= 10
 * - Caching: none
 */
const operationRef = (refs, kind, name) => refFor(refs, kind === 'C' ? COMMAND : READ_MODEL, name);
/**
 * An operation's line from its load, response time, consistency and options, or null when none is left.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(1)
 * - Cyclomatic Complexity (CC): 9 measured; target <= 8, over target
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 9.0 measured; threshold <= 10
 * - Caching: none
 */
const operationLine = ({ kind, ref, scale, slo, consistency, optionsText }) => (scale || slo || consistency || optionsText
  ? [`${kind}: ${ref} (${scale ?? ''})`, ...(slo ? [`-> ${slo.text}`] : []), ...(consistency ? [`| ${consistency}`] : []), ...(optionsText ? [optionsText] : [])].join(' ')
  : null);

/**
 * Replaces an operation's failure options, { name, args } each, and keeps the rest of its line. It adds no default load:
 * handling failure says nothing about size.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(L · k + o + f + i) where k = lines replaced, i = refs.ids, o = operation lines, f = its options
 * - Cyclomatic Complexity (CC): 7 measured, its callbacks at most 2; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 7.0 measured; threshold <= 10
 * - Caching: none
 */
export function setFailure(text, { kind, name, options }, refs, overlay) {
  const ready = enable(text, ['style', 'deploy', 'data', 'ops'], overlay);
  const existing = named(overlayOf(text, ready, refs, overlay).ops.lines.filter((l) => l.kind === kind), 'name', name);
  const current = existing[0];
  const kept = (current?.options ?? []).filter((o) => !FAILURE_OPTIONS.includes(o.name));
  const optionsText = [...kept, ...options].map((o) => (o.args ? `${o.name}(${o.args})` : o.name)).join(' ');
  return upsert(ready, existing, operationLine({ kind, ref: operationRef(refs, kind, name), scale: current?.scale?.text, slo: current?.slo, consistency: current?.consistency, optionsText }));
}

/**
 * A unit's scale and run lines go with it, and so does the primary line of the store a grouping had.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(L · k + p · g + (s + r) · u) where k = lines removed, p = primaries, g = groupings, s = scales, r = runs, u = units
 * - Cyclomatic Complexity (CC): 4 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 4.0 measured; threshold <= 10
 * - Caching: none
 */
export function removeGrouping(text, id, overlay = parseArch(text).overlay) {
  const g = groupingsOf(overlay).find((x) => x.id === id);
  if (!g) return text;
  const key = `og:${id}`;
  const gone = [g, ...primariesFor(overlay, key), ...(g.share === 'deployment' ? [...scalesFor(overlay, key), ...runsFor(overlay, key)] : [])];
  return edit(text, gone.map((st) => replace(st, [])));
}

/**
 * Writes the fixed instance count of a unit or service, turning on the modules it needs.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(L · k + s · u + i) where k = lines replaced, i = refs.ids, s = scale lines, u = units
 * - Cyclomatic Complexity (CC): 1 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 1.0 measured; threshold <= 10
 * - Caching: none
 */
export function setScale(text, key, name, instances, refs, overlay) {
  const ready = enable(text, ['style', 'deploy'], overlay);
  const existing = scalesFor(overlayOf(text, ready, refs, overlay), key, refs?.ids);
  return upsert(ready, existing, `scale ${refFor(refs, SERVICE, name)} fixed ${instances}`);
}

/**
 * Removes the scale lines of the unit or service with this key.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(L · k + s · u) where k = lines removed, s = scale lines, u = units, plus a parse when no overlay is passed
 * - Cyclomatic Complexity (CC): 2 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 2.0 measured; threshold <= 10
 * - Caching: none
 */
export function removeScale(text, key, refs, overlay = read(text, refs).overlay) {
  return edit(text, scalesFor(overlay, key, refs?.ids).map((st) => replace(st, [])));
}

/**
 * A new model starts with none of the choices made about the last one, its target and zones included; the style and any
 * comments stay.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(L · k) where k = statements removed, plus one parse when no overlay is passed
 * - Cyclomatic Complexity (CC): 2 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 2.0 measured; threshold <= 10
 * - Caching: none
 */
export function clearDeployment(text, overlay = parseArch(text).overlay) {
  const { scales, runs, target, zones } = overlay.deploy;
  const { stores, primaries, caches, cdns, tenancy } = overlay.data;
  const { lines, fallback } = overlay.ops;
  const { workflows, undos, deadLetter } = overlay.flow;
  const single = [target, zones, tenancy, fallback, deadLetter].filter(Boolean);
  return edit(text, [...groupingsOf(overlay), ...scales, ...runs, ...stores, ...primaries, ...caches, ...cdns, ...lines, ...workflows, ...undos, ...single].map((st) => replace(st, [])));
}

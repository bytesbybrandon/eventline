// Edits made from the UI (header toggles, the Services and Data tabs) rewrite only the statements they change, so the rest of
// the text, comments included, stays as the user wrote it.
import { parseArch } from './index.js';
import { targetKey, runKey } from './modules/deploy.js';
import { primaryTarget } from './modules/data.js';
import { DEFAULT_LOAD } from '../load.js';
import { FAILURE_OPTIONS } from '../failure.js';

// A context-qualified name such as Sales.Order is written bare (spec 009 B8).
const NAME = /^[A-Za-z_][A-Za-z0-9_.-]*$/;
export const quote = (name) => (NAME.test(name) ? name : `"${String(name).replace(/["\\]/g, '\\$&')}"`);

// `refs` hold the draft's ids ({ id, kind, name }) and scoped names (see scopedOf). A line written here names an element by
// #id when the model gives it one, so a rename in eventline keeps the line, and the text is read with them so lines written
// either way are found.
const SERVICE = ['service'];
const READ_MODEL = ['read-model'];
const COMMAND = ['command'];
export const refFor = (refs, kinds, name) => {
  const found = (refs?.ids || []).find((x) => kinds.includes(x.kind) && x.name === name);
  return found ? `#${found.id}` : quote(name);
};
const read = (text, refs) => parseArch(text, refs ?? {});
const sameName = (a, b) => String(a).toLowerCase() === String(b).toLowerCase();
// The overlay of `ready`: the caller's parse of `text` when nothing had to be turned on, else a new parse, so a change
// parses its text once in the common case (#251). The decider keeps the parse of the current text as `archOverlay`.
const overlayOf = (text, ready, refs, overlay) => (overlay && ready === text ? overlay : read(ready, refs).overlay);

const styleLine = (s) => `style ${s.mode} ${s.persistence} ${s.topology}`;
const groupingLine = ({ label, share, refs }) => `${share === 'store' ? 'group' : 'unit'} ${quote(label)} { services: ${refs.join(', ')} }`;

// changes: { at: 0-based line index, remove: line count, lines: replacement }. Applied bottom-up so indexes hold.
function edit(text, changes) {
  const ls = String(text).split('\n');
  for (const c of [...changes].sort((a, b) => b.at - a.at)) ls.splice(c.at, c.remove, ...c.lines);
  return ls.join('\n');
}
const replace = (st, lines) => ({ at: st.line - 1, remove: st.endLine - st.line + 1, lines });
const append = (text, line) => {
  const t = String(text).replace(/\s+$/, '');
  return `${t}${t ? '\n' : ''}${line}\n`;
};

const groupingsOf = (overlay) => [...overlay.style.groups, ...overlay.deploy.units];
const scalesFor = (overlay, key) => overlay.deploy.scales.filter((s) => targetKey(overlay.deploy.units, s.target) === key);

export function setStyle(text, style, overlay = parseArch(text).overlay) {
  const current = overlay.style.style;
  if (current) return edit(text, [replace(current, [styleLine(style)])]);
  const after = overlay.core.uses ?? overlay.core.arch;
  return edit(text, [{ at: after ? after.endLine : 0, remove: 0, lines: [styleLine(style)] }]);
}

export const addGrouping = (text, { names, ...grouping }, refs, overlay) => append(
  enable(text, ['style', ...(grouping.share === 'deployment' ? ['deploy'] : [])], overlay),
  groupingLine({ ...grouping, refs: names.map((n) => refFor(refs, SERVICE, n)) }),
);

const runsFor = (overlay, key) => overlay.deploy.runs.filter((r) => runKey(overlay.deploy.units, r.target) === key);
const primariesFor = (overlay, key) => overlay.data.primaries.filter((p) => primaryTarget(groupingsOf(overlay), p.target) === key);

// Writes one line for something: in place of the first line it has, dropping any others, or at the end. A null line
// removes it.
function upsert(text, existing, line) {
  if (!existing.length) return line === null ? text : append(text, line);
  const [current, ...extra] = existing;
  return edit(text, [replace(current, line === null ? [] : [line]), ...extra.map((st) => replace(st, []))]);
}

// Text written before a module existed doesn't list it in `uses`, which would make its statements errors.
function enable(text, modules, overlay = parseArch(text).overlay) {
  const { core } = overlay;
  const missing = modules.filter((m) => !core.active.has(m));
  return missing.length ? edit(text, [replace(core.uses, [`uses ${[...core.active, ...missing].join(', ')}`])]) : text;
}

// The availability target in percent, and the number of zones; null removes the line.
export function setTarget(text, percent, overlay) {
  const ready = enable(text, ['style', 'deploy'], overlay);
  const { target } = overlayOf(text, ready, undefined, overlay).deploy;
  return upsert(ready, target ? [target] : [], percent && `target ${percent}%`);
}

export function setZones(text, count, overlay) {
  const ready = enable(text, ['style', 'deploy'], overlay);
  const { zones } = overlayOf(text, ready, undefined, overlay).deploy;
  return upsert(ready, zones ? [zones] : [], count && `zones ${count}`);
}

const settings = ({ kind, shard, replicas, relay }) => [
  ...(kind ? [`kind: ${kind}`] : []), ...(shard ? [`shard: ${quote(shard)}`] : []), ...(replicas ? [`replicas: ${replicas}`] : []),
  ...(relay ? [`relay: ${relay}`] : []),
];

// What a service, unit or worker runs on; null goes back to what the topology implies. A limit stays while it applies.
export function setRun(text, key, name, on, refs, overlay) {
  const ready = enable(text, ['style', 'deploy'], overlay);
  const existing = runsFor(overlayOf(text, ready, refs, overlay), key);
  const max = on === 'functions' ? existing[0]?.max : null;
  return upsert(ready, existing, on && `run ${refFor(refs, ['service', 'worker'], name)} on ${on}${max ? ` { max: ${max} }` : ''}`);
}

export function setStore(text, { id, label, names, ...rest }, refs, overlay) {
  const ready = enable(text, ['style', 'deploy', 'data'], overlay);
  const line = `store ${quote(label)} { ${[`readmodels: ${names.map((n) => refFor(refs, READ_MODEL, n)).join(', ')}`, ...settings(rest)].join('; ')} }`;
  return upsert(ready, overlayOf(text, ready, refs, overlay).data.stores.filter((s) => s.id === id), line);
}

export const removeStore = (text, id, overlay = parseArch(text).overlay) => upsert(text, overlay.data.stores.filter((s) => s.id === id), null);

// name is null for the one store of a monolith. With nothing set, the line goes away.
export function setPrimary(text, key, name, values, refs, overlay) {
  const ready = enable(text, ['style', 'deploy', 'data'], overlay);
  const parts = settings(values);
  return upsert(ready, primariesFor(overlayOf(text, ready, refs, overlay), key), parts.length ? `primary ${name === null ? '' : `${refFor(refs, SERVICE, name)} `}{ ${parts.join('; ')} }` : null);
}

// cache is { engine, ttl }, or null to follow the model's annotation.
export function setCache(text, key, name, cache, refs, overlay) {
  const ready = enable(text, ['style', 'deploy', 'data'], overlay);
  const line = cache && ['cache', refFor(refs, READ_MODEL, name), ...(cache.engine === 'cache' ? [] : [cache.engine]), ...(cache.ttl ? ['ttl', cache.ttl] : [])].join(' ');
  return upsert(ready, overlayOf(text, ready, refs, overlay).data.caches.filter((c) => sameName(c.target, name)), line);
}

// cdn is { ttl, hit }, or null for none.
export function setCdn(text, key, name, cdn, refs, overlay) {
  const ready = enable(text, ['style', 'deploy', 'data'], overlay);
  const line = cdn && ['cdn', refFor(refs, READ_MODEL, name), ...(cdn.ttl ? ['ttl', cdn.ttl] : []), ...(cdn.hit ? ['hit', `${Math.round(cdn.hit * 100)}%`] : [])].join(' ');
  return upsert(ready, overlayOf(text, ready, refs, overlay).data.cdns.filter((c) => sameName(c.target, name)), line);
}

// tenancy is { model, field, dedicated }, or null for one tenant.
export function setTenancy(text, tenancy, overlay) {
  const ready = enable(text, ['style', 'deploy', 'data'], overlay);
  const { tenancy: current } = overlayOf(text, ready, undefined, overlay).data;
  const names = tenancy?.dedicated ?? [];
  return upsert(ready, current ? [current] : [], tenancy && `tenancy ${tenancy.model} by ${tenancy.field}${names.length ? ` { dedicated: ${names.map(quote).join(', ')} }` : ''}`);
}

const enableFlow = (text, overlay) => enable(text, ['style', 'deploy', 'data', 'ops', 'flow'], overlay);
const named = (list, key, name) => list.filter((x) => x[key].toLowerCase() === name.toLowerCase());

// Choreographed is what a workflow is without a line.
export function setWorkflow(text, name, style, refs, overlay) {
  const ready = enableFlow(text, overlay);
  return upsert(ready, named(overlayOf(text, ready, refs, overlay).flow.workflows, 'name', name), style === 'choreographed' ? null : `workflow ${refFor(refs, COMMAND, name)} ${style}`);
}

// by is the command that takes it back, 'none' when it is meant to stand, or null while undecided.
export function setUndo(text, command, by, refs, overlay) {
  const ready = enableFlow(text, overlay);
  return upsert(ready, named(overlayOf(text, ready, refs, overlay).flow.undos, 'command', command), by && `undo ${refFor(refs, COMMAND, command)} ${by === 'none' ? by : `with ${refFor(refs, COMMAND, by)}`}`);
}

export function setDeadLetter(text, after, overlay) {
  const ready = enableFlow(text, overlay);
  const { deadLetter } = overlayOf(text, ready, undefined, overlay).flow;
  return upsert(ready, deadLetter ? [deadLetter] : [], after && `dead-letter after ${after}`);
}

// The load and response time of operations without one, as text; null clears a part, and the line goes with the last.
function setDefault(text, change, overlay) {
  const ready = enable(text, ['style', 'deploy', 'data', 'ops'], overlay);
  const { fallback } = overlayOf(text, ready, undefined, overlay).ops;
  const { scale, slo } = { scale: fallback?.scale?.text, slo: fallback?.slo?.text, ...change };
  return upsert(ready, fallback ? [fallback] : [], scale || slo ? `default (${scale ?? ''})${slo ? ` -> ${slo}` : ''}` : null);
}
export const setDefaultLoad = (text, scale, overlay) => setDefault(text, { scale }, overlay);
export const setResponseTime = (text, slo, overlay) => setDefault(text, { slo }, overlay);

// An operation's load and consistency; null clears either. Its response time and options stay, and the line goes once
// nothing is left on it. The first load also writes the default the other operations use, so it can be seen and edited.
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

// Null when nothing is left to say about the operation.
const operationRef = (refs, kind, name) => refFor(refs, kind === 'C' ? COMMAND : READ_MODEL, name);
const operationLine = ({ kind, ref, scale, slo, consistency, optionsText }) => (scale || slo || consistency || optionsText
  ? [`${kind}: ${ref} (${scale ?? ''})`, ...(slo ? [`-> ${slo.text}`] : []), ...(consistency ? [`| ${consistency}`] : []), ...(optionsText ? [optionsText] : [])].join(' ')
  : null);

// Replaces an operation's failure options, { name, args } each, and keeps the rest of its line. It adds no default load:
// handling failure says nothing about size.
export function setFailure(text, { kind, name, options }, refs, overlay) {
  const ready = enable(text, ['style', 'deploy', 'data', 'ops'], overlay);
  const existing = named(overlayOf(text, ready, refs, overlay).ops.lines.filter((l) => l.kind === kind), 'name', name);
  const current = existing[0];
  const kept = (current?.options ?? []).filter((o) => !FAILURE_OPTIONS.includes(o.name));
  const optionsText = [...kept, ...options].map((o) => (o.args ? `${o.name}(${o.args})` : o.name)).join(' ');
  return upsert(ready, existing, operationLine({ kind, ref: operationRef(refs, kind, name), scale: current?.scale?.text, slo: current?.slo, consistency: current?.consistency, optionsText }));
}

// A unit's scale and run lines go with it, and so does the primary line of the store a grouping had.
export function removeGrouping(text, id, overlay = parseArch(text).overlay) {
  const g = groupingsOf(overlay).find((x) => x.id === id);
  if (!g) return text;
  const key = `og:${id}`;
  const gone = [g, ...primariesFor(overlay, key), ...(g.share === 'deployment' ? [...scalesFor(overlay, key), ...runsFor(overlay, key)] : [])];
  return edit(text, gone.map((st) => replace(st, [])));
}

export function setScale(text, key, name, instances, refs, overlay) {
  const ready = enable(text, ['style', 'deploy'], overlay);
  const existing = scalesFor(overlayOf(text, ready, refs, overlay), key);
  return upsert(ready, existing, `scale ${refFor(refs, SERVICE, name)} fixed ${instances}`);
}

export function removeScale(text, key, refs, overlay = read(text, refs).overlay) {
  return edit(text, scalesFor(overlay, key).map((st) => replace(st, [])));
}

// A new model starts with none of the choices made about the last one, its target and zones included; the style and any
// comments stay.
export function clearDeployment(text, overlay = parseArch(text).overlay) {
  const { scales, runs, target, zones } = overlay.deploy;
  const { stores, primaries, caches, cdns, tenancy } = overlay.data;
  const { lines, fallback } = overlay.ops;
  const { workflows, undos, deadLetter } = overlay.flow;
  const single = [target, zones, tenancy, fallback, deadLetter].filter(Boolean);
  return edit(text, [...groupingsOf(overlay), ...scales, ...runs, ...stores, ...primaries, ...caches, ...cdns, ...lines, ...workflows, ...undos, ...single].map((st) => replace(st, [])));
}

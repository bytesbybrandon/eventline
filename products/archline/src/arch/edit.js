// Edits made from the UI (header toggles, the Services and Data tabs) rewrite only the statements they change, so the rest of
// the text, comments included, stays as the user wrote it.
import { parseArch } from './index.js';
import { targetKey, runKey } from './modules/deploy.js';
import { primaryTarget, readModelKey } from './modules/data.js';
import { DEFAULT_LOAD } from '../domain/load.js';
import { FAILURE_OPTIONS } from '../domain/failure.js';

const NAME = /^[A-Za-z_][A-Za-z0-9_-]*$/;
export const quote = (name) => (NAME.test(name) ? name : `"${String(name).replace(/["\\]/g, '\\$&')}"`);

// `ids` are the draft's ({ id, kind, name }). A line written here names an element by #id when the model gives it one, so a
// rename in eventline keeps the line, and the text is read with them so lines written either way are found.
const SERVICE = ['service'];
const READ_MODEL = ['read-model'];
const COMMAND = ['command'];
export const refFor = (ids, kinds, name) => {
  const found = (ids || []).find((x) => kinds.includes(x.kind) && x.name === name);
  return found ? `#${found.id}` : quote(name);
};
const read = (text, ids) => parseArch(text, { ids });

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

export function setStyle(text, style) {
  const { overlay } = parseArch(text);
  const current = overlay.style.style;
  if (current) return edit(text, [replace(current, [styleLine(style)])]);
  const after = overlay.core.uses ?? overlay.core.arch;
  return edit(text, [{ at: after ? after.endLine : 0, remove: 0, lines: [styleLine(style)] }]);
}

export const addGrouping = (text, { names, ...grouping }, ids) => append(
  enable(text, 'style', ...(grouping.share === 'deployment' ? ['deploy'] : [])),
  groupingLine({ ...grouping, refs: names.map((n) => refFor(ids, SERVICE, n)) }),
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
function enable(text, ...modules) {
  const { core } = parseArch(text).overlay;
  const missing = modules.filter((m) => !core.active.has(m));
  return missing.length ? edit(text, [replace(core.uses, [`uses ${[...core.active, ...missing].join(', ')}`])]) : text;
}

// The availability target in percent, and the number of zones; null removes the line.
export function setTarget(text, percent) {
  const ready = enable(text, 'style', 'deploy');
  const { target } = parseArch(ready).overlay.deploy;
  return upsert(ready, target ? [target] : [], percent && `target ${percent}%`);
}

export function setZones(text, count) {
  const ready = enable(text, 'style', 'deploy');
  const { zones } = parseArch(ready).overlay.deploy;
  return upsert(ready, zones ? [zones] : [], count && `zones ${count}`);
}

const settings = ({ kind, shard, replicas, relay }) => [
  ...(kind ? [`kind: ${kind}`] : []), ...(shard ? [`shard: ${quote(shard)}`] : []), ...(replicas ? [`replicas: ${replicas}`] : []),
  ...(relay ? [`relay: ${relay}`] : []),
];

// What a service, unit or worker runs on; null goes back to what the topology implies. A limit stays while it applies.
export function setRun(text, key, name, on, ids) {
  const ready = enable(text, 'style', 'deploy');
  const existing = runsFor(read(ready, ids).overlay, key);
  const max = on === 'functions' ? existing[0]?.max : null;
  return upsert(ready, existing, on && `run ${refFor(ids, ['service', 'worker'], name)} on ${on}${max ? ` { max: ${max} }` : ''}`);
}

export function setStore(text, { id, label, names, ...rest }, ids) {
  const ready = enable(text, 'style', 'deploy', 'data');
  const line = `store ${quote(label)} { ${[`readmodels: ${names.map((n) => refFor(ids, READ_MODEL, n)).join(', ')}`, ...settings(rest)].join('; ')} }`;
  return upsert(ready, parseArch(ready).overlay.data.stores.filter((s) => s.id === id), line);
}

export const removeStore = (text, id) => upsert(text, parseArch(text).overlay.data.stores.filter((s) => s.id === id), null);

// name is null for the one store of a monolith. With nothing set, the line goes away.
export function setPrimary(text, key, name, values, ids) {
  const ready = enable(text, 'style', 'deploy', 'data');
  const parts = settings(values);
  return upsert(ready, primariesFor(read(ready, ids).overlay, key), parts.length ? `primary ${name === null ? '' : `${refFor(ids, SERVICE, name)} `}{ ${parts.join('; ')} }` : null);
}

// cache is { engine, ttl }, or null to follow the model's annotation.
export function setCache(text, key, name, cache, ids) {
  const ready = enable(text, 'style', 'deploy', 'data');
  const line = cache && ['cache', refFor(ids, READ_MODEL, name), ...(cache.engine === 'cache' ? [] : [cache.engine]), ...(cache.ttl ? ['ttl', cache.ttl] : [])].join(' ');
  return upsert(ready, read(ready, ids).overlay.data.caches.filter((c) => readModelKey(c.target) === key), line);
}

// cdn is { ttl, hit }, or null for none.
export function setCdn(text, key, name, cdn, ids) {
  const ready = enable(text, 'style', 'deploy', 'data');
  const line = cdn && ['cdn', refFor(ids, READ_MODEL, name), ...(cdn.ttl ? ['ttl', cdn.ttl] : []), ...(cdn.hit ? ['hit', `${Math.round(cdn.hit * 100)}%`] : [])].join(' ');
  return upsert(ready, read(ready, ids).overlay.data.cdns.filter((c) => readModelKey(c.target) === key), line);
}

// tenancy is { model, field, dedicated }, or null for one tenant.
export function setTenancy(text, tenancy) {
  const ready = enable(text, 'style', 'deploy', 'data');
  const { tenancy: current } = parseArch(ready).overlay.data;
  const names = tenancy?.dedicated ?? [];
  return upsert(ready, current ? [current] : [], tenancy && `tenancy ${tenancy.model} by ${tenancy.field}${names.length ? ` { dedicated: ${names.map(quote).join(', ')} }` : ''}`);
}

const enableFlow = (text) => enable(text, 'style', 'deploy', 'data', 'ops', 'flow');
const named = (list, key, name) => list.filter((x) => x[key].toLowerCase() === name.toLowerCase());

// Choreographed is what a workflow is without a line.
export function setWorkflow(text, name, style, ids) {
  const ready = enableFlow(text);
  return upsert(ready, named(read(ready, ids).overlay.flow.workflows, 'name', name), style === 'choreographed' ? null : `workflow ${refFor(ids, COMMAND, name)} ${style}`);
}

// by is the command that takes it back, 'none' when it is meant to stand, or null while undecided.
export function setUndo(text, command, by, ids) {
  const ready = enableFlow(text);
  return upsert(ready, named(read(ready, ids).overlay.flow.undos, 'command', command), by && `undo ${refFor(ids, COMMAND, command)} ${by === 'none' ? by : `with ${refFor(ids, COMMAND, by)}`}`);
}

export function setDeadLetter(text, after) {
  const ready = enableFlow(text);
  const { deadLetter } = parseArch(ready).overlay.flow;
  return upsert(ready, deadLetter ? [deadLetter] : [], after && `dead-letter after ${after}`);
}

// The load and response time of operations without one, as text; null clears a part, and the line goes with the last.
function setDefault(text, change) {
  const ready = enable(text, 'style', 'deploy', 'data', 'ops');
  const { fallback } = parseArch(ready).overlay.ops;
  const { scale, slo } = { scale: fallback?.scale?.text, slo: fallback?.slo?.text, ...change };
  return upsert(ready, fallback ? [fallback] : [], scale || slo ? `default (${scale ?? ''})${slo ? ` -> ${slo}` : ''}` : null);
}
export const setDefaultLoad = (text, scale) => setDefault(text, { scale });
export const setResponseTime = (text, slo) => setDefault(text, { slo });

// An operation's load and consistency; null clears either. Its response time and options stay, and the line goes once
// nothing is left on it. The first load also writes the default the other operations use, so it can be seen and edited.
export function setOperation(text, { kind, name, scale, consistency }, ids) {
  let ready = enable(text, 'style', 'deploy', 'data', 'ops');
  const { lines, fallback } = read(ready, ids).overlay.ops;
  const same = (l) => l.kind === kind && l.name.toLowerCase() === name.toLowerCase();
  const current = lines.find(same);
  if (!current && !scale && !consistency) return text;
  if (!lines.length && !fallback?.scale) ready = fallback ? setDefaultLoad(ready, DEFAULT_LOAD) : append(ready, `\ndefault (${DEFAULT_LOAD})`);
  const line = operationLine({ kind, ref: operationRef(ids, kind, name), scale, slo: current?.slo, consistency, optionsText: current?.optionsText });
  return upsert(ready, read(ready, ids).overlay.ops.lines.filter(same), line);
}

// Null when nothing is left to say about the operation.
const operationRef = (ids, kind, name) => refFor(ids, kind === 'C' ? COMMAND : READ_MODEL, name);
const operationLine = ({ kind, ref, scale, slo, consistency, optionsText }) => (scale || slo || consistency || optionsText
  ? [`${kind}: ${ref} (${scale ?? ''})`, ...(slo ? [`-> ${slo.text}`] : []), ...(consistency ? [`| ${consistency}`] : []), ...(optionsText ? [optionsText] : [])].join(' ')
  : null);

// Replaces an operation's failure options, { name, args } each, and keeps the rest of its line. It adds no default load:
// handling failure says nothing about size.
export function setFailure(text, { kind, name, options }, ids) {
  const ready = enable(text, 'style', 'deploy', 'data', 'ops');
  const existing = named(read(ready, ids).overlay.ops.lines.filter((l) => l.kind === kind), 'name', name);
  const current = existing[0];
  const kept = (current?.options ?? []).filter((o) => !FAILURE_OPTIONS.includes(o.name));
  const optionsText = [...kept, ...options].map((o) => (o.args ? `${o.name}(${o.args})` : o.name)).join(' ');
  return upsert(ready, existing, operationLine({ kind, ref: operationRef(ids, kind, name), scale: current?.scale?.text, slo: current?.slo, consistency: current?.consistency, optionsText }));
}

// A unit's scale and run lines go with it, and so does the primary line of the store a grouping had.
export function removeGrouping(text, id) {
  const { overlay } = parseArch(text);
  const g = groupingsOf(overlay).find((x) => x.id === id);
  if (!g) return text;
  const key = `og:${id}`;
  const gone = [g, ...primariesFor(overlay, key), ...(g.share === 'deployment' ? [...scalesFor(overlay, key), ...runsFor(overlay, key)] : [])];
  return edit(text, gone.map((st) => replace(st, [])));
}

export function setScale(text, key, name, instances, ids) {
  const ready = enable(text, 'style', 'deploy');
  const existing = scalesFor(read(ready, ids).overlay, key);
  return upsert(ready, existing, `scale ${refFor(ids, SERVICE, name)} fixed ${instances}`);
}

export function removeScale(text, key, ids) {
  const { overlay } = read(text, ids);
  return edit(text, scalesFor(overlay, key).map((st) => replace(st, [])));
}

// A new model starts with none of the choices made about the last one, its target and zones included; the style and any
// comments stay.
export function clearDeployment(text) {
  const { overlay } = parseArch(text);
  const { scales, runs, target, zones } = overlay.deploy;
  const { stores, primaries, caches, cdns, tenancy } = overlay.data;
  const { lines, fallback } = overlay.ops;
  const { workflows, undos, deadLetter } = overlay.flow;
  const single = [target, zones, tenancy, fallback, deadLetter].filter(Boolean);
  return edit(text, [...groupingsOf(overlay), ...scales, ...runs, ...stores, ...primaries, ...caches, ...cdns, ...lines, ...workflows, ...undos, ...single].map((st) => replace(st, [])));
}

// Decider over the archline document: decide(state, command) -> Result<events>, evolve(state, event) -> state.
// Pure: ids and timestamps arrive inside the command.
//
// Version 4: the .arch text (`arch`) is the source of truth for style, groupings, fixed instance counts, runtimes,
// stores, caches and operation loads. `mode`, `persistence`, `topology`, `groupings`, `scaling`, `compute`, `stores`,
// `primaries`, `caches`, `operations`, `target`, `zones` and the rest are what that text decides, recomputed whenever it
// changes (and by the codec on load), so readers can keep using them. UI choices are written into the text as line edits.
import { ok, fail } from './result.js';
import { MODES, PERSISTENCES, TOPOLOGIES, SHARES, MAX_INSTANCES } from './graph.js';
import { STORE_KINDS, CACHE_ENGINES, MAX_REPLICAS, DURATION, RELAYS, readModelsOf } from './data.js';
import { RUNTIMES, computeKey, defaultRuntime } from './compute.js';
import { CONSISTENCIES, SCALE_HINT, TIMEOUT_HINT, LIMIT_HINT, RESPONSE_TIME_HINT, commandsOf, parseScale, parseTimeout, parseLimit, parseResponseTime } from './load.js';
import { TARGET_HINT, ZONES_HINT, isZones, parseTarget } from './availability.js';
import { TENANCIES } from './tenancy.js';
import { FALLBACKS, MAX_ATTEMPTS } from './failure.js';
import { WORKFLOW_STYLES, workflowsFor } from './flow.js';
import { parseArch, archReferences, DEFAULT_ARCH } from './arch/index.js';
import { setStyle, addGrouping, removeGrouping, setScale, removeScale, setRun, setTarget, setZones, setStore, removeStore, setPrimary, setCache, setCdn, setTenancy, setDefaultLoad, setResponseTime, setOperation, setFailure, setWorkflow, setUndo, setDeadLetter, clearDeployment } from './arch/edit.js';
import { GROUP_LABEL_MAX, slug } from './arch/groupings.js';

export { GROUP_LABEL_MAX };

export const DOC_VERSION = 7;
export const DRAFT_IMPORTED = 'architecture-draft-imported';
export const STYLE_CHANGED = 'architecture-style-changed';
export const PERSISTENCE_CHANGED = 'architecture-persistence-changed';
export const TOPOLOGY_CHANGED = 'architecture-topology-changed';
export const MODEL_UPDATED = 'architecture-model-updated';
export const SERVICES_GROUPED = 'architecture-services-grouped';
export const SERVICES_UNGROUPED = 'architecture-services-ungrouped';
export const SERVICE_SCALED = 'architecture-service-scaled';
export const SERVICE_SCALE_RESET = 'architecture-service-scale-reset';
export const RUNTIME_SET = 'architecture-runtime-set';
export const STORE_SET = 'architecture-store-set';
export const STORE_REMOVED = 'architecture-store-removed';
export const PRIMARY_SET = 'architecture-primary-set';
export const CACHE_SET = 'architecture-cache-set';
export const DEFAULT_LOAD_SET = 'architecture-default-load-set';
export const OPERATION_SET = 'architecture-operation-set';
export const CDN_SET = 'architecture-cdn-set';
export const TENANCY_SET = 'architecture-tenancy-set';
export const FAILURE_SET = 'architecture-failure-set';
export const DEAD_LETTER_SET = 'architecture-dead-letter-set';
export const WORKFLOW_SET = 'architecture-workflow-set';
export const UNDO_SET = 'architecture-undo-set';
export const TARGET_SET = 'architecture-target-set';
export const ZONES_SET = 'architecture-zones-set';
export const RESPONSE_TIME_SET = 'architecture-response-time-set';
export const ARCH_EDITED = 'architecture-text-edited';

// The state with new .arch text and the fields it decides. The draft's ids let lines name elements as #id; a caller that
// already parsed the text passes the parse to skip a second one.
export const withArch = (state, text, parsed = parseArch(text, { ids: state.draft?.ids })) => ({ ...state, arch: text, ...parsed.fields });

export function initialState() {
  return withArch({ version: DOC_VERSION, draft: null, positions: {}, history: [] }, DEFAULT_ARCH);
}

const servicesOf = (state) => state.draft?.services || [];
const idsOf = (state) => state.draft?.ids;
const serviceName = (state, key) => servicesOf(state).find((s) => s.key === key)?.label ?? key.replace(/^el:microservice:/, '');
// A scale target as the text names it: a unit by its name, otherwise the service.
const targetName = (state, key) => state.groupings.find((gr) => `og:${gr.id}` === key)?.label ?? serviceName(state, key);
const styleOf = (state) => ({ mode: state.mode, persistence: state.persistence, topology: state.topology });

// A fixed instance count is a deployment choice like a grouping. It is keyed by the service as drawn: a draft service
// key, or `og:<grouping id>` for services deployed together.
function decideScale(state, command, meta) {
  const known = new Set([
    ...servicesOf(state).map((s) => s.key),
    ...state.groupings.filter((gr) => gr.share === 'deployment').map((gr) => `og:${gr.id}`),
  ]);
  if (!known.has(command.service)) return fail('service-unknown', `the imported model has no service ${command.service}`, { service: command.service });
  const n = command.instances;
  if (!Number.isInteger(n) || n < 1 || n > MAX_INSTANCES) return fail('instances-invalid', `instances must be a whole number from 1 to ${MAX_INSTANCES}`, { instances: n });
  if (state.scaling[command.service] === n) return ok([]);
  return ok([{ ...meta, name: SERVICE_SCALED, service: command.service, instances: n }]);
}

// A grouping is a deployment choice made in archline, not a fact of the eventline model: services (by draft service
// key) that share one store, or that are deployed together as one service. Its id comes from its name.
function decideGroup(state, command, meta) {
  const known = new Set(servicesOf(state).map((s) => s.key));
  const services = Array.isArray(command.services) ? [...new Set(command.services)] : [];
  const label = typeof command.label === 'string' ? command.label.trim() : '';
  if (!SHARES.includes(command.share)) return fail('share-unknown', `unknown share: ${command.share}`, { share: command.share });
  if (!label || label.length > GROUP_LABEL_MAX || !slug(label)) return fail('grouping-label-invalid', `a grouping needs a name of 1 to ${GROUP_LABEL_MAX} characters, with at least one letter or digit`, { label: command.label });
  if (state.groupings.some((gr) => gr.id === slug(label))) return fail('grouping-label-taken', `a grouping named ${label} already exists`, { label });
  if (services.length < 2) return fail('grouping-too-small', 'a grouping needs at least two services', { services });
  const unknown = services.find((k) => !known.has(k));
  if (unknown) return fail('service-unknown', `the imported model has no service ${unknown}`, { service: unknown });
  const taken = services.find((k) => state.groupings.some((gr) => gr.services.includes(k)));
  if (taken) return fail('service-already-grouped', `service ${taken} is already in a grouping; ungroup it first`, { service: taken });
  return ok([{ ...meta, name: SERVICES_GROUPED, groupId: slug(label), label, services, share: command.share }]);
}

// What can be given a runtime, by compute key, with the name the text uses for it.
const runTargets = (state) => new Map([
  ['api', 'API'], ['core', 'Core'],
  ...servicesOf(state).map((s) => [computeKey(s.key), s.label]),
  ...(state.draft?.nodes || []).filter((n) => n.role === 'worker').map((n) => [computeKey(n.key), n.label]),
  ...state.groupings.filter((gr) => gr.share === 'deployment').map((gr) => [`og:${gr.id}`, gr.label]),
]);

function decideRuntime(state, command, meta) {
  const name = runTargets(state).get(command.target);
  if (!name) return fail('run-target-unknown', `there is no service, unit or worker ${command.target}`, { target: command.target });
  if (!RUNTIMES.includes(command.on)) return fail('runtime-unknown', `unknown runtime: ${command.on}`, { on: command.on });
  // Only exceptions are written; choosing what the topology implies removes the line.
  const fallback = defaultRuntime(state.topology);
  if ((state.compute[command.target]?.on ?? fallback) === command.on) return ok([]);
  return ok([{ ...meta, name: RUNTIME_SET, target: command.target, label: name, on: command.on === fallback ? null : command.on }]);
}

function checkSettings({ kind, shard, replicas }) {
  if (kind && !STORE_KINDS.includes(kind)) return fail('store-kind-unknown', `unknown store kind: ${kind}`, { kind });
  if (shard && !/^[A-Za-z_][\w-]*$/.test(shard)) return fail('shard-invalid', 'a shard key is the name of one field', { shard });
  if (!Number.isInteger(replicas) || replicas < 0 || replicas > MAX_REPLICAS) return fail('replicas-invalid', `replicas must be a whole number from 0 to ${MAX_REPLICAS}`, { replicas });
  return ok({ kind: kind || null, shard: shard || null, replicas });
}

// A store for read models. `storeId` names the one being changed; without it the store is new.
function decideStore(state, command, meta) {
  const label = typeof command.label === 'string' ? command.label.trim() : '';
  const id = slug(label);
  if (!id || label.length > GROUP_LABEL_MAX) return fail('store-label-invalid', `a store needs a name of 1 to ${GROUP_LABEL_MAX} characters, with at least one letter or digit`, { label: command.label });
  const current = state.stores.find((s) => s.id === command.storeId);
  if (command.storeId && !current) return fail('store-unknown', `no store ${command.storeId}`, { storeId: command.storeId });
  const others = state.stores.filter((s) => s !== current);
  if (others.some((s) => s.id === id)) return fail('store-label-taken', `a store named ${label} already exists`, { label });
  const readModels = Array.isArray(command.readModels) ? [...new Set(command.readModels)] : [];
  if (!readModels.length) return fail('store-empty', 'a store needs at least one read model');
  const labels = new Map(readModelsOf(state.draft).map((r) => [r.key, r.label]));
  // A store being changed may keep read models the model has lost.
  const unknown = readModels.find((k) => !labels.has(k) && !current?.readModels.includes(k));
  if (unknown) return fail('read-model-unknown', `the imported model has no read model ${unknown}`, { readModel: unknown });
  const taken = readModels.find((k) => others.some((s) => s.readModels.includes(k)));
  if (taken) return fail('read-model-placed', `${labels.get(taken) ?? taken} is already in another store`, { readModel: taken });
  const settings = checkSettings(command);
  if (!settings.ok) return settings;
  const names = readModels.map((k) => labels.get(k) ?? k.replace(/^el:read-model:/, ''));
  return ok([{ ...meta, name: STORE_SET, storeId: current?.id ?? id, label, names, ...settings.value }]);
}

// The store that services write to: '' is a monolith's one store, else a service key, `og:<grouping id>` or the Core's.
function decidePrimary(state, command, meta) {
  const { target } = command;
  const names = new Map([
    ['', null], ['el:microservice:core', 'Core'],
    ...servicesOf(state).map((s) => [s.key, s.label]),
    ...state.groupings.map((gr) => [`og:${gr.id}`, gr.label]),
  ]);
  if (!names.has(target)) return fail('store-unknown', `no store for ${target}`, { target });
  const settings = checkSettings(command);
  if (!settings.ok) return settings;
  const relay = command.relay ?? null;
  if (relay !== null && !RELAYS.includes(relay)) return fail('relay-unknown', `unknown outbox relay: ${relay}`, { relay });
  return ok([{ ...meta, name: PRIMARY_SET, target, label: names.get(target), ...settings.value, relay }]);
}

// engine null follows the model's annotation; 'none' turns the cache off.
function decideCache(state, command, meta) {
  const rm = readModelsOf(state.draft).find((r) => r.key === command.readModel);
  if (!rm) return fail('read-model-unknown', `the imported model has no read model ${command.readModel}`, { readModel: command.readModel });
  const engine = command.engine ?? null;
  if (engine !== null && engine !== 'none' && !CACHE_ENGINES.includes(engine)) return fail('cache-unknown', `unknown cache: ${engine}`, { engine });
  const ttl = engine === null || engine === 'none' ? null : command.ttl || null;
  if (ttl && !DURATION.test(ttl)) return fail('ttl-invalid', 'write the time to live like 60s, 5m, 24h or 7d', { ttl });
  return ok([{ ...meta, name: CACHE_SET, readModel: rm.key, label: rm.label, cache: engine && { engine, ttl } }]);
}

// on puts a read model behind the CDN; the share of requests the CDN answers stays as the text has it.
function decideCdn(state, command, meta) {
  const rm = readModelsOf(state.draft).find((r) => r.key === command.readModel);
  if (!rm) return fail('read-model-unknown', `the imported model has no read model ${command.readModel}`, { readModel: command.readModel });
  const ttl = command.ttl || null;
  if (ttl && !DURATION.test(ttl)) return fail('ttl-invalid', 'write the time to live like 60s, 5m, 24h or 7d', { ttl });
  return ok([{ ...meta, name: CDN_SET, readModel: rm.key, label: rm.label, cdn: command.on ? { ttl, hit: state.cdn[rm.key]?.hit ?? null } : null }]);
}

// model null goes back to one tenant.
function decideTenancy(command, meta) {
  if (command.model === null) return ok([{ ...meta, name: TENANCY_SET, tenancy: null }]);
  if (!TENANCIES.includes(command.model)) return fail('tenancy-unknown', `unknown tenancy: ${command.model}`, { model: command.model });
  const field = String(command.field ?? '').trim();
  if (!/^[A-Za-z_][\w-]*$/.test(field)) return fail('tenant-field-invalid', 'the tenant key is the name of one field, such as tenantId', { field });
  const names = command.model === 'hybrid' && Array.isArray(command.dedicated) ? command.dedicated.map((n) => String(n).replace(/\s+/g, ' ').trim()).filter(Boolean) : [];
  return ok([{ ...meta, name: TENANCY_SET, tenancy: { model: command.model, field, dedicated: [...new Set(names)] } }]);
}

// What an operation does when it fails. Null or empty leaves a part undecided.
function decideFailure(state, command, meta) {
  const { kind, onFailure = null } = command;
  const names = kind === 'C' ? commandsOf(state.draft).map((c) => c.name) : kind === 'Q' ? readModelsOf(state.draft).map((r) => r.label) : [];
  if (!names.includes(command.operation)) return fail('operation-unknown', `the imported model has no operation ${command.operation}`, { operation: command.operation });
  if (onFailure !== null && !FALLBACKS.includes(onFailure)) return fail('fallback-unknown', `unknown way to fail: ${onFailure}`, { onFailure });
  const read = (value) => String(value ?? '').replace(/\s+/g, ' ').trim();
  const [timeout, limit, degradesTo] = [read(command.timeout), read(command.limit), read(command.degradesTo)];
  if (timeout && !parseTimeout(timeout)) return fail('timeout-invalid', TIMEOUT_HINT, { timeout });
  if (limit && !parseLimit(limit)) return fail('limit-invalid', LIMIT_HINT, { limit });
  if (onFailure === 'degrades' && !degradesTo) return fail('degrades-empty', 'say what users get instead, such as the last known list');
  const options = [
    ...(timeout ? [{ name: 'timeout', args: timeout }] : []),
    ...(onFailure ? [{ name: onFailure, args: onFailure === 'degrades' ? `"${degradesTo.replace(/["\\]/g, '\\$&')}"` : null }] : []),
    ...(limit ? [{ name: 'limit', args: limit }] : []),
  ];
  return ok([{ ...meta, name: FAILURE_SET, kind, operation: command.operation, options }]);
}

function decideDeadLetter(command, meta) {
  const { after } = command;
  if (after !== null && (!Number.isInteger(after) || after < 1 || after > MAX_ATTEMPTS)) return fail('attempts-invalid', `the number of tries must be a whole number from 1 to ${MAX_ATTEMPTS}`, { after });
  return ok([{ ...meta, name: DEAD_LETTER_SET, after }]);
}

function decideWorkflow(state, command, meta) {
  if (!workflowsFor(state).some((f) => f.name === command.workflow)) return fail('workflow-unknown', `no workflow starts with ${command.workflow}`, { workflow: command.workflow });
  if (!WORKFLOW_STYLES.includes(command.style)) return fail('workflow-style-unknown', `unknown workflow style: ${command.style}`, { style: command.style });
  return ok([{ ...meta, name: WORKFLOW_SET, workflow: command.workflow, style: command.style }]);
}

// by: the command that takes it back, 'none' for a step that is meant to stand, or null while undecided.
function decideUndo(state, command, meta) {
  const names = commandsOf(state.draft).map((c) => c.name);
  const by = command.by ?? null;
  const unknown = [command.command, ...(by && by !== 'none' ? [by] : [])].find((n) => !names.includes(n));
  if (unknown) return fail('operation-unknown', `the imported model has no command ${unknown}`, { operation: unknown });
  if (by === command.command) return fail('undo-itself', `${by} can't undo itself`);
  return ok([{ ...meta, name: UNDO_SET, command: command.command, by }]);
}

// A typed load: empty clears it. Messages per second are for streams, which only the text can describe.
function checkLoad(text) {
  const written = typeof text === 'string' ? text.trim() : '';
  if (!written) return ok(null);
  const scale = parseScale(written);
  return scale && !scale.messages ? ok(scale.text) : fail('load-invalid', SCALE_HINT, { scale: text });
}

function decideDefaultLoad(command, meta) {
  const scale = checkLoad(command.scale);
  return scale.ok ? ok([{ ...meta, name: DEFAULT_LOAD_SET, scale: scale.value }]) : scale;
}

// The promises of the whole system. Each is empty or null for none.
function decideTarget(state, command, meta) {
  const written = String(command.target ?? '').trim();
  const target = written ? parseTarget(written) : null;
  if (written && target === null) return fail('target-invalid', TARGET_HINT, { target: command.target });
  return ok(target === state.target ? [] : [{ ...meta, name: TARGET_SET, target }]);
}

function decideZones(state, command, meta) {
  const zones = command.zones ?? null;
  if (zones !== null && !isZones(zones)) return fail('zones-invalid', ZONES_HINT, { zones });
  return ok(zones === state.zones ? [] : [{ ...meta, name: ZONES_SET, zones }]);
}

function decideResponseTime(state, command, meta) {
  const written = String(command.slo ?? '').trim();
  const slo = written ? parseResponseTime(written.startsWith('<') ? written : `<${written}`)?.text : null;
  if (slo === undefined) return fail('response-time-invalid', RESPONSE_TIME_HINT, { slo: command.slo });
  return ok(slo === (state.operations.fallback?.slo?.text ?? null) ? [] : [{ ...meta, name: RESPONSE_TIME_SET, slo }]);
}

// The load and consistency of a command (kind C) or a read model (kind Q).
function decideOperation(state, command, meta) {
  const { kind } = command;
  const names = kind === 'C' ? commandsOf(state.draft).map((c) => c.name) : kind === 'Q' ? readModelsOf(state.draft).map((r) => r.label) : [];
  if (!names.includes(command.operation)) return fail('operation-unknown', `the imported model has no operation ${command.operation}`, { operation: command.operation });
  const scale = checkLoad(command.scale);
  if (!scale.ok) return scale;
  const consistency = command.consistency ?? null;
  if (consistency && !CONSISTENCIES.includes(consistency)) return fail('consistency-unknown', `unknown consistency: ${consistency}`, { consistency });
  return ok([{ ...meta, name: OPERATION_SET, kind, operation: command.operation, scale: scale.value, consistency }]);
}

// Text typed by the user: refused while it has an error, so the document never holds text it can't read.
function decideEdit(state, command, meta) {
  if (typeof command.text !== 'string') return fail('arch-invalid', 'the architecture text must be a string');
  if (command.text === state.arch) return ok([]);
  const parsed = parseArch(command.text, archReferences(state.draft));
  const first = parsed.diagnostics.find((d) => d.severity === 'error');
  if (first) return fail('arch-invalid', first.source.line ? `line ${first.source.line}: ${first.message}` : first.message, { diagnostics: parsed.diagnostics });
  return ok([{ ...meta, name: ARCH_EDITED, text: command.text }]);
}

export function decide(state, command) {
  const meta = { id: command.id, at: command.at };
  switch (command.type) {
    case 'ImportDraft':
      return ok([{ ...meta, name: DRAFT_IMPORTED, source: command.source, draft: command.draft }]);
    case 'UpdateModel':
      // A new version of the imported model: swaps the draft, keeps positions and the .arch text.
      if (!state.draft) return fail('model-missing', 'there is no imported model to update; import one first');
      return ok([{ ...meta, name: MODEL_UPDATED, source: command.source, draft: command.draft }]);
    case 'ChangeStyle':
      if (!MODES.includes(command.mode)) return fail('mode-unknown', `unknown mode: ${command.mode}`, { mode: command.mode });
      return ok(state.mode === command.mode ? [] : [{ ...meta, name: STYLE_CHANGED, mode: command.mode }]);
    case 'ChangePersistence':
      if (!PERSISTENCES.includes(command.persistence)) return fail('persistence-unknown', `unknown persistence: ${command.persistence}`, { persistence: command.persistence });
      return ok(state.persistence === command.persistence ? [] : [{ ...meta, name: PERSISTENCE_CHANGED, persistence: command.persistence }]);
    case 'ChangeTopology':
      if (!TOPOLOGIES.includes(command.topology)) return fail('topology-unknown', `unknown topology: ${command.topology}`, { topology: command.topology });
      return ok(state.topology === command.topology ? [] : [{ ...meta, name: TOPOLOGY_CHANGED, topology: command.topology }]);
    case 'GroupServices':
      return decideGroup(state, command, meta);
    case 'UngroupServices':
      if (!state.groupings.some((gr) => gr.id === command.groupId)) return fail('grouping-unknown', `no grouping ${command.groupId}`, { groupId: command.groupId });
      return ok([{ ...meta, name: SERVICES_UNGROUPED, groupId: command.groupId }]);
    case 'ScaleService':
      return decideScale(state, command, meta);
    case 'ResetServiceScale':
      // Back to following its load; nothing to do when the service has no fixed count.
      return ok(state.scaling[command.service] === undefined ? [] : [{ ...meta, name: SERVICE_SCALE_RESET, service: command.service }]);
    case 'SetRuntime':
      return decideRuntime(state, command, meta);
    case 'SetStore':
      return decideStore(state, command, meta);
    case 'RemoveStore':
      if (!state.stores.some((s) => s.id === command.storeId)) return fail('store-unknown', `no store ${command.storeId}`, { storeId: command.storeId });
      return ok([{ ...meta, name: STORE_REMOVED, storeId: command.storeId }]);
    case 'SetPrimary':
      return decidePrimary(state, command, meta);
    case 'SetCache':
      return decideCache(state, command, meta);
    case 'SetDefaultLoad':
      return decideDefaultLoad(command, meta);
    case 'SetTarget':
      return decideTarget(state, command, meta);
    case 'SetZones':
      return decideZones(state, command, meta);
    case 'SetResponseTime':
      return decideResponseTime(state, command, meta);
    case 'SetOperation':
      return decideOperation(state, command, meta);
    case 'SetCdn':
      return decideCdn(state, command, meta);
    case 'SetTenancy':
      return decideTenancy(command, meta);
    case 'SetFailure':
      return decideFailure(state, command, meta);
    case 'SetDeadLetter':
      return decideDeadLetter(command, meta);
    case 'SetWorkflow':
      return decideWorkflow(state, command, meta);
    case 'SetUndo':
      return decideUndo(state, command, meta);
    case 'EditArch':
      return decideEdit(state, command, meta);
    default:
      return fail('command-unknown', `unknown command: ${command.type}`, { type: command.type });
  }
}

export function evolve(state, event) {
  switch (event.name) {
    case DRAFT_IMPORTED: return { ...withArch({ ...state, draft: { source: event.source, ...event.draft } }, clearDeployment(state.arch)), positions: {}, history: [] };
    // Groupings and instance counts naming services the new model no longer has stay in the text; nothing uses them.
    // The text is read again, since an #id may now name an element that was renamed.
    case MODEL_UPDATED: return withArch({ ...state, draft: { source: event.source, ...event.draft } }, state.arch);
    case STYLE_CHANGED: return withArch(state, setStyle(state.arch, { ...styleOf(state), mode: event.mode }));
    case PERSISTENCE_CHANGED: return withArch(state, setStyle(state.arch, { ...styleOf(state), persistence: event.persistence }));
    case TOPOLOGY_CHANGED: return withArch(state, setStyle(state.arch, { ...styleOf(state), topology: event.topology }));
    case SERVICES_GROUPED: return withArch(state, addGrouping(state.arch, { label: event.label, share: event.share, names: event.services.map((k) => serviceName(state, k)) }, idsOf(state)));
    case SERVICES_UNGROUPED: return withArch(state, removeGrouping(state.arch, event.groupId));
    case SERVICE_SCALED: return withArch(state, setScale(state.arch, event.service, targetName(state, event.service), event.instances, idsOf(state)));
    case SERVICE_SCALE_RESET: return withArch(state, removeScale(state.arch, event.service, idsOf(state)));
    case RUNTIME_SET: return withArch(state, setRun(state.arch, event.target, event.label, event.on, idsOf(state)));
    case STORE_SET: return withArch(state, setStore(state.arch, { id: event.storeId, label: event.label, names: event.names, kind: event.kind, shard: event.shard, replicas: event.replicas }, idsOf(state)));
    case STORE_REMOVED: return withArch(state, removeStore(state.arch, event.storeId));
    case PRIMARY_SET: return withArch(state, setPrimary(state.arch, event.target, event.label, { kind: event.kind, shard: event.shard, replicas: event.replicas, relay: event.relay }, idsOf(state)));
    case CACHE_SET: return withArch(state, setCache(state.arch, event.readModel, event.label, event.cache, idsOf(state)));
    case DEFAULT_LOAD_SET: return withArch(state, setDefaultLoad(state.arch, event.scale));
    case TARGET_SET: return withArch(state, setTarget(state.arch, event.target));
    case ZONES_SET: return withArch(state, setZones(state.arch, event.zones));
    case RESPONSE_TIME_SET: return withArch(state, setResponseTime(state.arch, event.slo));
    case OPERATION_SET: return withArch(state, setOperation(state.arch, { kind: event.kind, name: event.operation, scale: event.scale, consistency: event.consistency }, idsOf(state)));
    case CDN_SET: return withArch(state, setCdn(state.arch, event.readModel, event.label, event.cdn, idsOf(state)));
    case TENANCY_SET: return withArch(state, setTenancy(state.arch, event.tenancy));
    case FAILURE_SET: return withArch(state, setFailure(state.arch, { kind: event.kind, name: event.operation, options: event.options }, idsOf(state)));
    case DEAD_LETTER_SET: return withArch(state, setDeadLetter(state.arch, event.after));
    case WORKFLOW_SET: return withArch(state, setWorkflow(state.arch, event.workflow, event.style, idsOf(state)));
    case UNDO_SET: return withArch(state, setUndo(state.arch, event.command, event.by, idsOf(state)));
    case ARCH_EDITED: return withArch(state, event.text);
    default: return state;
  }
}

export const replay = (events, state = initialState()) => events.reduce(evolve, state);

export const decider = { initialState, decide, evolve };

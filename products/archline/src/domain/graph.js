// Architecture graph: nodes carry a role; rules find nodes by role, never by parsing ids.
// Ids are deterministic keys (same facts -> same ids) so layout positions survive replay.

import { MODES, PERSISTENCES, TOPOLOGIES, SHARES, MAX_INSTANCES, persistenceForMode } from './style.js';

export { MODES, PERSISTENCES, TOPOLOGIES, SHARES, MAX_INSTANCES, persistenceForMode };

const LABELS = {
  eda: { api: 'API Server', queue: 'Queue', worker: 'Worker' },
  'request-response': { api: 'API Server', queue: 'Job Queue', worker: 'Background Job' },
};

const STORES = {
  'event-sourced': { kind: 'event-store', label: 'Event Store' },
  state: { kind: 'database', label: 'Database' },
};

// How a draft relation reads for each persistence. Anything not listed keeps its draft label.
const RELATIONS = {
  'event-sourced': { append: 'append', project: 'project' },
  state: { append: 'write', project: 'project' },
};

export const label = (mode, role) => LABELS[mode][role];

// The label of a relation for the graph's persistence (append or write, project or read).
export const relation = (g, rel) => RELATIONS[g.persistence][rel];

export const isMicro = (g) => g.topology === 'microservices';

// The entry tier (role 'api'): the API itself in a monolith, the API gateway in microservices.
export const apiLabel = (g) => (isMicro(g) ? 'API Gateway' : label(g.mode, 'api'));

// A bus carries events between services in every microservices style; a monolith needs one only when event-driven
// over a state store (the store keeps rows, the bus carries the events).
export const usesBus = (g) => isMicro(g) || (g.mode === 'eda' && g.persistence === 'state');

export function emptyGraph(mode, persistence = persistenceForMode(mode), topology = 'monolith') {
  return { mode, persistence, topology, nodes: [], edges: [], groups: [] };
}

// The index of a graph (spec 005): its nodes by id and the ids of its live edges. g.nodes and g.edges stay the truth;
// the index is rebuilt when either array is replaced or changes length outside this file, and never enters the view.
const INDEX = new WeakMap();

/**
 * Returns the graph index, rebuilding it when an array was replaced or changed outside this file.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(1) while valid; O(N + E) to rebuild after an array is replaced
 * - Cyclomatic Complexity (CC): 6 counted; target <= 8
 * - Branch Coverage: 100% lcov; target >= 90%
 * - CRAP Score: 6.0 counted from these; threshold <= 10
 * - Caching: the index itself, per graph in a WeakMap
 */
function index(g) {
  let ix = INDEX.get(g);
  if (!ix) INDEX.set(g, (ix = { dead: new Set() }));
  if (ix.nodes !== g.nodes || ix.byId.size !== g.nodes.length) { ix.nodes = g.nodes; ix.byId = new Map(g.nodes.map((n) => [n.id, n])); }
  if (ix.edges !== g.edges || ix.edgeIds.size + ix.dead.size !== g.edges.length) { ix.edges = g.edges; ix.edgeIds = new Set(g.edges.map((e) => e.id)); ix.dead.clear(); }
  return ix;
}

// The set of each merged sourceRefs array, valid while its size matches the array's length.
const REFS = new WeakMap();

/**
 * Merges refs into a node's sourceRefs, without duplicates and without copying the list: a store collects every event
 * of a monolith, so a copy per merge would be quadratic.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(r), r = refs merged; O(s) once to rebuild the Set when sourceRefs changed outside this file
 * - Cyclomatic Complexity (CC): 5 counted; target <= 8
 * - Branch Coverage: 100% lcov; target >= 90%
 * - CRAP Score: 5.0 counted from these; threshold <= 10
 * - Caching: a Set per merged sourceRefs array
 */
function mergeRefs(ex, refs) {
  let seen = REFS.get(ex.sourceRefs);
  if (!seen || seen.size !== ex.sourceRefs.length) { seen = new Set(ex.sourceRefs); ex.sourceRefs = [...seen]; REFS.set(ex.sourceRefs, seen); }
  for (const r of refs) if (!seen.has(r)) { seen.add(r); ex.sourceRefs.push(r); }
}

/**
 * The node with this id, or undefined.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(1)
 * - Cyclomatic Complexity (CC): 1 counted; target <= 8
 * - Branch Coverage: 100% lcov; target >= 90%
 * - CRAP Score: 1.0 counted from these; threshold <= 10
 * - Caching: reads the index
 */
export const node = (g, id) => index(g).byId.get(id);

/**
 * Adds a node, or merges its sourceRefs into the node with its id and upgrades that node to a service.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(r), r = sourceRefs merged
 * - Cyclomatic Complexity (CC): 6 counted; target <= 8
 * - Branch Coverage: 71% lcov; target >= 90%
 * - CRAP Score: 6.8 counted from these; threshold <= 10
 * - Caching: the index, and mergeRefs
 */
export function addNode(g, node) {
  const ix = index(g);
  const ex = ix.byId.get(node.id);
  if (!ex) { const n = { sourceRefs: [], ...node, sourceRefs: [...(node.sourceRefs || [])] }; g.nodes.push(n); ix.byId.set(n.id, n); return; }
  mergeRefs(ex, node.sourceRefs || []);
  if (node.kind === 'service' && ex.kind !== 'service') { ex.kind = 'service'; ex.role = node.role; }
}

/**
 * Every edge points from the node that starts the interaction; `pull` marks one started by its head node (spec 004).
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(1)
 * - Cyclomatic Complexity (CC): 4 counted; target <= 8
 * - Branch Coverage: 100% lcov; target >= 90%
 * - CRAP Score: 4.0 counted from these; threshold <= 10
 * - Caching: the index
 */
export function addEdge(g, from, to, lbl, { pull = false } = {}) {
  const id = `${from}>${to}:${lbl}`;
  const ix = index(g);
  if (!ix.edgeIds.has(id)) { g.edges.push({ id, from, to, label: lbl, pull }); ix.edgeIds.add(id); }
}
export const PULL = { pull: true };

/**
 * The edges grouped by an end ('from' or 'to'), each group in edge order: one pass, for rules that look per store.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(E)
 * - Cyclomatic Complexity (CC): 3 counted; target <= 8
 * - Branch Coverage: 100% lcov; target >= 90%
 * - CRAP Score: 3.0 counted from these; threshold <= 10
 * - Caching: none
 */
export function edgesBy(g, end) {
  const m = new Map();
  for (const e of g.edges) (m.get(e[end]) || m.set(e[end], []).get(e[end])).push(e);
  return m;
}

export const byRole = (g, role) => g.nodes.filter((n) => n.role === role);
export const one = (g, role) => g.nodes.find((n) => n.role === role);
export const apis = (g) => byRole(g, 'api').sort((a, b) => a.replica - b.replica);
/**
 * Drops every edge the predicate matches, and every edge left pending by dropping.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(E)
 * - Cyclomatic Complexity (CC): 1 counted; target <= 8
 * - Branch Coverage: 100% lcov; target >= 90%
 * - CRAP Score: 1.0 counted from these; threshold <= 10
 * - Caching: keeps the index current
 */
export function dropEdges(g, pred) {
  const ix = index(g);
  g.edges = g.edges.filter((e) => {
    if (ix.dead.has(e)) return false;
    if (!pred(e)) return true;
    ix.edgeIds.delete(e.id);
    return false;
  });
  ix.edges = g.edges;
  ix.dead.clear();
}
/**
 * Drops a node and its edges.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(N + E)
 * - Cyclomatic Complexity (CC): 1 counted; target <= 8
 * - Branch Coverage: 100% lcov; target >= 90%
 * - CRAP Score: 1.0 counted from these; threshold <= 10
 * - Caching: keeps the index current
 */
export function dropNode(g, id) {
  const ix = index(g);
  g.nodes = g.nodes.filter((n) => n.id !== id);
  ix.nodes = g.nodes;
  ix.byId.delete(id);
  dropEdges(g, (e) => e.from === id || e.to === id);
}

/**
 * Drops edges one at a time, for rules that drop per store: each id is freed at once, so an edge added again goes to
 * the end as after dropEdges, and one pass at the end removes every dropped edge instead of one pass per drop.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(E + d), d = edges dropped: one pass however many drops
 * - Cyclomatic Complexity (CC): 2 counted; target <= 8
 * - Branch Coverage: 100% lcov; target >= 90%
 * - CRAP Score: 2.0 counted from these; threshold <= 10
 * - Caching: keeps the index current
 */
export function dropping(g, body) {
  const ix = index(g);
  body((e) => { if (ix.edgeIds.delete(e.id)) ix.dead.add(e); });
  if (ix.dead.size) dropEdges(g, () => false);
}

// The nodes that do the work and touch a store: the API in a monolith, each microservice otherwise.
export const backends = (g) => (isMicro(g) ? byRole(g, 'microservice') : apis(g));


// Every store (role 'store'): the one shared store in a monolith; in microservices one per service, or one per
// store-sharing grouping. A microservice store lists the services that write to it in `owners`.
export const stores = (g) => byRole(g, 'store');
export const storeOf = (g, backend) => (isMicro(g) ? stores(g).find((s) => s.owners.includes(backend.id)) : one(g, 'store'));

/**
 * Each store with the backends that write to it: the API replicas in a monolith, its owning services otherwise.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(N), stores times owners being the services
 * - Cyclomatic Complexity (CC): 8 counted; target <= 8
 * - Branch Coverage: 92% lcov; target >= 90%
 * - CRAP Score: 8.0 counted from these; threshold <= 10
 * - Caching: none
 */
export function storeOwners(g) {
  if (!isMicro(g)) return [{ store: one(g, 'store'), owners: backends(g) }];
  const all = stores(g);
  const owners = new Map(all.map((s) => [s, []]));
  const storesOf = new Map();
  for (const s of all) for (const id of s.owners) storesOf.set(id, [...(storesOf.get(id) || []), s]);
  for (const b of backends(g)) for (const s of storesOf.get(b.id) || []) owners.get(s).push(b);
  return all.map((store) => ({ store, owners: owners.get(store) }));
}

// Ids and labels for per-store infrastructure added by requirement rules: unchanged in a monolith, one per store otherwise.
export const scoped = (g, store, id, lbl) => (isMicro(g) ? { id: `${store.scope}/${id}`, label: `${store.short} ${lbl}` } : { id, label: lbl });

/**
 * Transactional outbox: with a bus, writers never publish directly (a dual write). The change and an outbox row are
 * written in one transaction, and a relay per store (polling or CDC, left open) reads the outbox and publishes.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(1) with bus given, else O(N)
 * - Cyclomatic Complexity (CC): 3 counted; target <= 8
 * - Branch Coverage: 100% lcov; target >= 90%
 * - CRAP Score: 3.0 counted from these; threshold <= 10
 * - Caching: none
 */
function addOutboxRelay(g, store, bus = one(g, 'bus')) {
  if (!bus) return;
  const relay = scoped(g, store, 'b:outbox-relay', 'Outbox Relay');
  addNode(g, { id: relay.id, role: 'outbox-relay', kind: 'relay', label: relay.label });
  addEdge(g, store.id, relay.id, 'outbox events', PULL);
  addEdge(g, relay.id, bus.id, 'publish');
}


// How many instances a microservice runs, shown as "×n" on its label.
export function setInstances(service, n) {
  service.instances = n;
  service.label = n > 1 ? `${service.baseLabel} ×${n}` : service.baseLabel;
}

/**
 * A store publishes its events to the bus: an event store directly, a state store through its outbox relay.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(1)
 * - Cyclomatic Complexity (CC): 4 counted; target <= 8
 * - Branch Coverage: 75% lcov; target >= 90%
 * - CRAP Score: 4.3 counted from these; threshold <= 10
 * - Caching: none
 */
function publish(g, store, bus) {
  if (!bus) return;
  if (g.persistence === 'state') addOutboxRelay(g, store, bus);
  else if (isMicro(g)) addEdge(g, store.id, bus.id, 'publish');
}

/**
 * A microservice behind the gateway. Its store is its own unless a store group shares one: `store` names it.
 * `instances` is a fixed count set in the document; without one the service follows traffic (see scaleApi).
 * The caller looks up `api` (the entry tier's id) and `bus` once for all the services it places.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(o + c), o = store owners, c = routes
 * - Cyclomatic Complexity (CC): 6 counted; target <= 8
 * - Branch Coverage: 100% lcov; target >= 90%
 * - CRAP Score: 6.0 counted from these; threshold <= 10
 * - Caching: none
 */
function addMicroservice(g, { id, name, routes, sourceRefs = [], store = { id: `${id}/store`, short: name, scope: id }, instances }, { api, bus }) {
  const kind = STORES[g.persistence];
  addNode(g, { id, role: 'microservice', kind: 'service', label: `${name} Service`, baseLabel: `${name} Service`, short: name, sourceRefs, fixed: instances !== undefined });
  setInstances(node(g, id), instances ?? 1);
  addNode(g, { id: store.id, role: 'store', kind: kind.kind, label: `${store.short} ${kind.label}`, short: store.short, scope: store.scope, owners: [] });
  const held = node(g, store.id);
  if (!held.owners.includes(id)) held.owners.push(id);
  addEdge(g, api, id, routes.length ? routes.join(', ') : 'route');
  addEdge(g, id, store.id, 'query');
  addEdge(g, id, store.id, RELATIONS[g.persistence].append);
  publish(g, held, bus);
}

const CORE = 'b:svc-core';

export function baseline(mode, persistence = persistenceForMode(mode), topology = 'monolith') {
  const g = emptyGraph(mode, persistence, topology);
  const store = STORES[persistence];
  const micro = isMicro(g);
  addNode(g, { id: 'b:client', role: 'client', kind: 'client', label: 'Client' });
  addNode(g, { id: 'b:api-1', role: 'api', kind: micro ? 'gateway' : 'service', label: apiLabel(g), replica: 1 });
  if (!micro) addNode(g, { id: 'b:store', role: 'store', kind: store.kind, label: store.label });
  addEdge(g, 'b:client', 'b:api-1', 'request');
  if (usesBus(g)) addNode(g, { id: 'b:bus', role: 'bus', kind: 'event-bus', label: 'Event Bus' });
  if (micro) {
    addMicroservice(g, { id: CORE, name: 'Core', routes: [] }, { api: 'b:api-1', bus: one(g, 'bus') });
  } else {
    addEdge(g, 'b:api-1', 'b:store', 'query');
    addEdge(g, 'b:api-1', 'b:store', RELATIONS[persistence].append);
    addOutboxRelay(g, one(g, 'store'));
  }
  return g;
}

// The groupings that still apply to this draft: members it no longer has are skipped, and a grouping left with fewer
// than two members does nothing (it stays in the document, so it comes back if the model regains them).
function activeGroupings(services, groupings) {
  const keys = new Set(services.map((s) => s.key));
  return groupings
    .map((gr) => ({ ...gr, services: gr.services.filter((k) => keys.has(k)) }))
    .filter((gr) => gr.services.length >= 2);
}

/**
 * Ownership (spec 002, Conventions): who owns each command, policy, recorded event and read model. Pure data, no graph.
 * In a monolith every owner is the API; in microservices it is a service, falling back to the core service.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(D + M·s log s), D = draft size, M = read models, s = owners of a read model's sources
 * - Cyclomatic Complexity (CC): 18 counted; target <= 8
 * - Branch Coverage: 90% lcov; target >= 90%
 * - CRAP Score: 18.3 counted from these; threshold <= 10
 * - Caching: owners memoized per policy
 */
function ownership(draft, micro, api) {
  const services = draft.services || [];
  let coreUsed = false;
  const core = () => { coreUsed = true; return CORE; };
  if (!micro) {
    const all = () => api;
    return { commandOwner: all, policyOwner: all, readModelOwner: all, eventOwner: () => api, coreUsed: false };
  }
  const byName = new Map(services.map((s) => [String(s.label).toLowerCase(), s.key]));
  const byCommand = new Map(services.flatMap((s) => s.commands.map((c) => [c, s.key])));
  const ofContext = (ctx) => (ctx ? byName.get(String(ctx).toLowerCase()) : undefined);
  const commandOwner = (cmd) => byCommand.get(cmd) ?? core();
  const events = new Map();
  const record = (ev, owner) => { if (!events.has(ev)) events.set(ev, owner); };
  for (const c of draft.commandRecords || []) for (const ev of c.records) record(ev, commandOwner(c.command));
  const policyOwners = new Map();
  const policyOwner = (p) => {
    if (!policyOwners.has(p.key)) {
      policyOwners.set(p.key, ofContext(p.context) ?? (p.calls.length ? commandOwner(p.calls[0]) : undefined) ?? p.records.map((ev) => events.get(ev)).find(Boolean) ?? (p.trigger && events.get(p.trigger)) ?? core());
    }
    return policyOwners.get(p.key);
  };
  for (const p of draft.policies || []) for (const ev of p.records) record(ev, policyOwner(p));
  const order = new Map(services.map((s, i) => [s.key, i]));
  const readModelOwner = (rm) => {
    const ctx = ofContext(rm.context);
    if (ctx) return ctx;
    const counts = new Map();
    for (const ev of rm.sources) { const o = events.get(ev); if (o) counts.set(o, (counts.get(o) || 0) + 1); }
    if (!counts.size) return core();
    const rank = (k) => (k === CORE ? services.length : order.get(k) ?? -1);
    return [...counts].sort((a, b) => b[1] - a[1] || rank(a[0]) - rank(b[0]))[0][0];
  };
  for (const rm of draft.readModels || []) readModelOwner(rm);
  for (const p of draft.policies || []) policyOwner(p);
  for (const c of draft.commandReads || []) commandOwner(c.command);
  return { commandOwner, policyOwner, readModelOwner, eventOwner: (ev) => events.get(ev), coreUsed: coreUsed || !services.length || (draft.unboundCommands || []).length > 0 };
}

/**
 * Microservices: one service per eventline context (else per boundary), each with its own store; a store group shares
 * one store; a unit groups services deployed together, each keeping its store. The core service stays only when
 * something falls back to it. Returns the store of each service.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(N + E + D), D = draft size
 * - Cyclomatic Complexity (CC): 14 counted; target <= 8
 * - Branch Coverage: 86% lcov; target >= 90%
 * - CRAP Score: 14.5 counted from these; threshold <= 10
 * - Caching: the store of each service in a Map
 */
function placeServices(g, draft, own, groupings, scaling) {
  const services = draft.services || [];
  const owned = new Set(services.flatMap((s) => [s.label, ...(s.boundaries || []), ...s.commands]));
  const loose = (draft.apiRefs || []).filter((r) => !owned.has(r));
  if (own.coreUsed) node(g, CORE).sourceRefs.push(...loose);
  else {
    for (const id of [`${CORE}/b:outbox-relay`, `${CORE}/store`, CORE]) dropNode(g, id);
    apis(g)[0].sourceRefs.push(...loose);
  }
  const active = activeGroupings(services, groupings);
  const api = apis(g)[0].id;
  const bus = one(g, 'bus');
  const sharing = new Map(active.filter((gr) => gr.share === 'store').flatMap((gr) => gr.services.map((k) => [k, gr])));
  for (const s of services) {
    const gr = sharing.get(s.key);
    const store = gr ? { id: `og:${gr.id}/store`, short: gr.label, scope: `og:${gr.id}` } : undefined;
    addMicroservice(g, { id: s.key, name: s.label, routes: s.commands, sourceRefs: [s.label, ...(s.boundaries || []), ...s.commands], store, instances: scaling[s.key] }, { api, bus });
  }
  if (own.coreUsed) {
    // The gateway routes to the core service only the outside commands it owns.
    const coreCommands = [...new Set(draft.edges.filter((e) => e.rel === 'command').flatMap((e) => e.label.split(', ')).filter((c) => own.commandOwner(c) === CORE))];
    dropEdges(g, (e) => e.from === api && e.to === CORE && e.label === 'route');
    if (coreCommands.length) addEdge(g, api, CORE, coreCommands.join(', '));
  }
  for (const gr of active.filter((x) => x.share === 'deployment')) g.groups.push({ id: `og:${gr.id}`, kind: 'unit', label: gr.label, members: gr.services, sourceRefs: [gr.label] });
  // The first store, in node order, that each service writes to.
  const storeOf = new Map();
  for (const s of stores(g)) for (const o of s.owners) if (!storeOf.has(o)) storeOf.set(o, s);
  return (svc) => storeOf.get(svc);
}

/**
 * The draft's own nodes and boundaries, as they are.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(n + b), n = draft nodes, b = boundaries
 * - Cyclomatic Complexity (CC): 3 counted; target <= 8
 * - Branch Coverage: 100% lcov; target >= 90%
 * - CRAP Score: 3.0 counted from these; threshold <= 10
 * - Caching: none
 */
function addDraftNodes(g, draft) {
  for (const n of draft.nodes) addNode(g, { id: n.key, role: n.role, kind: n.kind, label: n.label, sourceRefs: n.refs });
  for (const grp of draft.groups) g.groups.push({ id: grp.key, kind: 'boundary', label: grp.label, sourceRefs: [grp.label] });
}

/**
 * Monolith placement: everything lives in the one store, and the API carries the draft's entry refs.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(1) plus the refs
 * - Cyclomatic Complexity (CC): 2 counted; target <= 8
 * - Branch Coverage: 100% lcov; target >= 90%
 * - CRAP Score: 2.0 counted from these; threshold <= 10
 * - Caching: none
 */
function placeMonolith(g, draft) {
  const store = one(g, 'store');
  apis(g)[0].sourceRefs.push(...(draft.apiRefs || []));
  return () => store;
}

/**
 * Events: in microservices each recorded event lives in its owner's store and unrecorded ones on the bus; a monolith
 * keeps them in its store, or on the bus when it has one.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(V), V = events
 * - Cyclomatic Complexity (CC): 7 counted; target <= 8
 * - Branch Coverage: 100% lcov; target >= 90%
 * - CRAP Score: 7.0 counted from these; threshold <= 10
 * - Caching: none
 */
function placeEvents({ g, micro, bus, own, storeOf }, draft) {
  for (const ev of draft.events || draft.storeRefs || []) {
    if (!micro) { addNode(g, { id: (bus || storeOf()).id, sourceRefs: [ev] }); continue; }
    const owner = own.eventOwner(ev);
    addNode(g, { id: owner ? storeOf(owner).id : bus.id, sourceRefs: [ev] });
  }
}

/**
 * The core service writes its store only when it records something.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(E) when the core store is idle, else O(1)
 * - Cyclomatic Complexity (CC): 4 counted (its edge test 3); target <= 8
 * - Branch Coverage: 100% lcov; target >= 90%
 * - CRAP Score: 4.0 counted from these; threshold <= 10
 * - Caching: none
 */
function dropIdleCoreAppend({ g, micro, rel }) {
  const coreStore = micro && node(g, `${CORE}/store`);
  if (coreStore && !coreStore.sourceRefs.length) dropEdges(g, (e) => e.from === CORE && e.to === coreStore.id && e.label === rel.append);
}

/**
 * Model-stated commands from outside: issuer to the entry tier.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(E_d), E_d = draft edges
 * - Cyclomatic Complexity (CC): 3 counted; target <= 8
 * - Branch Coverage: 100% lcov; target >= 90%
 * - CRAP Score: 3.0 counted from these; threshold <= 10
 * - Caching: none
 */
function placeCommands({ g, api }, draft) {
  for (const e of draft.edges) if (e.rel === 'command') addEdge(g, e.from, api, e.label);
}

/**
 * A read model's feeds: in microservices its owner's events come from the owner's store (a shared store counts as its
 * own) and the rest from the bus; a monolith feeds it from the bus when it has one, else from the store.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(k), k = sources of the read model
 * - Cyclomatic Complexity (CC): 7 counted (its source tests 3 and 1); target <= 8
 * - Branch Coverage: 100% lcov; target >= 90%
 * - CRAP Score: 7.0 counted from these; threshold <= 10
 * - Caching: none
 */
function feedReadModel({ g, micro, bus, own, storeOf, rel }, rm, owner) {
  if (!micro) { addEdge(g, (bus || storeOf()).id, rm.key, bus ? 'project' : rel.project, PULL); return; }
  const mine = rm.sources.filter((ev) => own.eventOwner(ev) && storeOf(own.eventOwner(ev)) === storeOf(owner));
  if (mine.length || !rm.sources.length) addEdge(g, storeOf(owner).id, rm.key, rel.project, PULL);
  if (rm.sources.some((ev) => !mine.includes(ev))) addEdge(g, bus.id, rm.key, 'project', PULL);
}

/**
 * Read models: their owner queries them, and the gateway routes those queries in microservices.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(M·k), M = read models, k = sources per read model
 * - Cyclomatic Complexity (CC): 3 counted; target <= 8
 * - Branch Coverage: 100% lcov; target >= 90%
 * - CRAP Score: 3.0 counted from these; threshold <= 10
 * - Caching: none
 */
function placeReadModels(at, readModels) {
  const { g, micro, api, own } = at;
  for (const rm of readModels) {
    const owner = own.readModelOwner(rm);
    if (micro) addEdge(g, api, owner, 'query');
    addEdge(g, owner, rm.key, 'query');
    feedReadModel(at, rm, owner);
  }
}

/**
 * Returns how a reader reads a read model by name: directly when it owns it, else through its owner. The first read
 * model of a name wins; an unknown name draws nothing.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(M) to index, O(1) per read
 * - Cyclomatic Complexity (CC): 3 counted (the reader it returns 3); target <= 8
 * - Branch Coverage: 100% lcov; target >= 90%
 * - CRAP Score: 3.0 counted from these; threshold <= 10
 * - Caching: read models by name in a Map
 */
function readerOf({ g, own }, readModels) {
  const rmByName = new Map();
  for (const r of readModels) if (!rmByName.has(r.name)) rmByName.set(r.name, r);
  return (reader, rmName) => {
    const rm = rmByName.get(rmName);
    if (!rm) return;
    const owner = own.readModelOwner(rm);
    if (reader === owner) addEdge(g, reader, rm.key, 'read');
    else { addEdge(g, reader, owner, 'read'); addEdge(g, owner, rm.key, 'read'); }
  };
}

/**
 * Commands that read read models: each reads them as its owner.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(R), R = command reads
 * - Cyclomatic Complexity (CC): 4 counted; target <= 8
 * - Branch Coverage: 100% lcov; target >= 90%
 * - CRAP Score: 4.0 counted from these; threshold <= 10
 * - Caching: none
 */
function readCommands({ own }, draft, read) {
  for (const c of draft.commandReads || []) for (const r of c.reads) read(own.commandOwner(c.command), r);
}

/**
 * A worker or automation is triggered by its event: from the bus in microservices, from the bus or store in an EDA
 * monolith, and from the API otherwise.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(1)
 * - Cyclomatic Complexity (CC): 5 counted; target <= 8
 * - Branch Coverage: 100% lcov; target >= 90%
 * - CRAP Score: 5.0 counted from these; threshold <= 10
 * - Caching: none
 */
function placeTrigger({ g, micro, api, bus, storeOf }, p) {
  if (!p.trigger) return;
  const source = micro ? bus.id : g.mode === 'eda' ? (bus || storeOf()).id : api;
  addEdge(g, source, p.worker, p.trigger, { pull: source !== api });
}

/**
 * Workers and automations: triggered by their event, call commands at their owners, record into their owner's store.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(c + r), c = calls, r = reads of the policy
 * - Cyclomatic Complexity (CC): 4 counted; target <= 8
 * - Branch Coverage: 100% lcov; target >= 90%
 * - CRAP Score: 4.0 counted from these; threshold <= 10
 * - Caching: none
 */
function placePolicy(at, p, read) {
  const { g, own, storeOf, rel } = at;
  placeTrigger(at, p);
  for (const cmd of p.calls) addEdge(g, p.worker, own.commandOwner(cmd), cmd);
  if (p.records.length) addEdge(g, p.worker, storeOf(own.policyOwner(p)).id, rel.append);
  for (const r of p.reads) read(p.worker, r);
}

/**
 * Lays a style-neutral eventline draft onto the baseline (spec 002, Conventions): requests, commands, queries and
 * reads point caller to callee; events point producer to consumer. An import is what the design works with, so the
 * baseline's stand-in Client gives way to the model's own actors and services. The steps run in this order because
 * node and edge order follow it.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(N + E + D·k), D = draft size, k = sources per read model
 * - Cyclomatic Complexity (CC): 8 counted; target <= 8
 * - Branch Coverage: 100% lcov; target >= 90%
 * - CRAP Score: 8.0 counted from these; threshold <= 10
 * - Caching: none
 */
export function applyDraft(g, draft, { groupings = [], scaling = {} } = {}) {
  dropNode(g, 'b:client');
  const micro = isMicro(g);
  const api = apis(g)[0].id;
  const own = ownership(draft, micro, api);
  addDraftNodes(g, draft);
  const bus = one(g, 'bus');
  const storeOf = micro ? placeServices(g, draft, own, groupings, scaling) : placeMonolith(g, draft);
  const at = { g, micro, api, bus, own, storeOf, rel: RELATIONS[g.persistence] };
  placeEvents(at, draft);
  dropIdleCoreAppend(at);
  placeCommands(at, draft);
  const readModels = draft.readModels || [];
  placeReadModels(at, readModels);
  const read = readerOf(at, readModels);
  readCommands(at, draft, read);
  for (const p of draft.policies || []) placePolicy(at, p, read);
}

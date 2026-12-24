// Where data lives: the kind, shard key and replicas of each store, the stores read models are placed on, and their
// caches. The document's .arch text decides; what it leaves out comes from the eventline model's @arch annotations.
import { addNode, addEdge, dropEdges, apis, stores, scoped, isMicro } from './graph.js';
import { tenantShard } from './tenancy.js';
import { edgesOf } from './draft.js';

export const STORE_KINDS = ['relational', 'document', 'key-value', 'wide-column', 'search', 'in-memory', 'object'];
export const MAX_REPLICAS = 10;
// 'cache' is the generic read cache, what @arch.cache without an engine asks for.
export const CACHE_ENGINES = ['redis', 'memcache', 'bergcache', 'cache'];
export const DURATION = /^\d+(ms|s|m|h|d)$/;
// How an outbox relay finds new rows: by querying the outbox table, or by reading the database's transaction log (CDC).
export const RELAYS = ['polling', 'cdc'];
const RELAY_SHAPES = {
  polling: { edge: 'poll outbox', detail: 'relay · polls outbox' },
  cdc: { edge: 'tail log', detail: 'relay · CDC on log' },
};

const CACHE_LABELS = { redis: 'Redis', memcache: 'Memcache', bergcache: 'Bergcache', cache: 'Read Cache' };
const CORE = 'b:svc-core';

/**
 * The events the policies with an owner record, given the events commands record. As in graph.js (policyOwners in
 * applyMicroDraft), a policy has an owner when a command records one of its events or its trigger, or when there is a
 * Core Service, which splitServices keeps for commands outside every service and for calls to undeclared commands.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(model): one pass over the services' commands and one over the draft's edges and their events
 * - Cyclomatic Complexity (CC): 2 measured, plus 3 in owned and 1 to 3 in each other callback; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 2.0 measured; threshold <= 10
 * - Caching: edgesOf caches the draft's edges
 */
function ownedPolicyEvents(draft, commanded) {
  const declared = new Set([...draft.services.flatMap((s) => s.commands), ...draft.unboundCommands]);
  const hasCore = draft.unboundCommands.length > 0 || edgesOf(draft).some((e) => e.rel === 'call' && !declared.has(e.label));
  const owned = (e) => hasCore || commanded.has(e.trigger) || e.events.some((ev) => commanded.has(ev));
  return edgesOf(draft).filter((e) => e.rel === 'append' && e.from !== '@api' && owned(e)).flatMap((e) => e.events);
}

/**
 * The events feeding a read model or triggering a worker that nothing in a split model records, as { event, readModel }
 * or { event, worker } (spec 009 B12): no service's commands record them, nor the commands outside every service, which
 * the Core Service runs, nor a policy with an owner. Without a bus nothing carries them, so they reach it from nowhere.
 * A read model whose model lists no events is { readModel }.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(model): a few passes over the services, nodes and draft edges, with Set and Map lookups
 * - Cyclomatic Complexity (CC): 5 measured, plus 1 to 3 in each callback; target <= 8
 * - Branch Coverage: 83.3% measured; target >= 90%, below target (a missing draft and the defaults for drafts without unboundCommands or commandEvents have no test)
 * - CRAP Score: 5.1 measured; threshold <= 10
 * - Caching: edgesOf caches the draft's edges
 */
export function unrecordedFeeds(draft) {
  if (!draft?.services?.length) return [];
  const commanded = new Set([...draft.services.flatMap((s) => s.events), ...(draft.unboundCommands || []).flatMap((c) => draft.commandEvents?.[c] || [])]);
  const recorded = new Set([...commanded, ...ownedPolicyEvents(draft, commanded)]);
  const label = new Map(draft.nodes.map((n) => [n.key, n.label]));
  const fed = edgesOf(draft).filter((e) => e.rel === 'project').flatMap((e) => (e.events.length ? e.events.filter((ev) => !recorded.has(ev)).map((event) => ({ event, readModel: label.get(e.to) })) : [{ readModel: label.get(e.to) }]));
  const triggered = edgesOf(draft).filter((e) => e.rel === 'trigger' && e.label !== 'schedule' && !recorded.has(e.label)).map((e) => ({ event: e.label, worker: label.get(e.to) }));
  return [...fed, ...triggered];
}

/**
 * Whether a split model has a Core Service: without services, or for commands outside every service and calls to
 * commands no service declares (as splitServices in graph.js keeps it).
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(c + E) where c = commands, E = draft edges
 * - Cyclomatic Complexity (CC): 3 counted by hand, its callbacks at most 2; target <= 8
 * - Branch Coverage: 100% measured (lcov from node --test --experimental-test-coverage); target >= 90%
 * - CRAP Score: 3.0 computed from those; threshold <= 10
 * - Caching: none
 */
const hasCore = (services, unbound, edges) => {
  const declared = new Set([...services.flatMap((s) => s.commands), ...unbound]);
  return !services.length || unbound.length > 0 || edges.some((e) => e.rel === 'call' && !declared.has(e.label));
};

/**
 * Whether the Core Service of a model with services writes its store: its commands record events, or it owns a policy
 * that records events, one whose events and trigger no command records (policyOwners in graph.js).
 * shortcut: a trigger only another policy records counts as no owner here, where graph.js asks that policy's owners;
 * mirror its byPolicy if a model needs it.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(model): a pass over the services' events and one over the draft edges, with Set lookups
 * - Cyclomatic Complexity (CC): 2 counted by hand, its callbacks at most 4; target <= 8
 * - Branch Coverage: 90.9% measured (lcov from node --test --experimental-test-coverage); target >= 90% (a command missing from commandEvents has no test)
 * - CRAP Score: 2.0 computed from those; threshold <= 10
 * - Caching: none
 */
const coreWrites = (draft, services, unbound, edges) => {
  const commanded = new Set([...services.flatMap((s) => s.events), ...unbound.flatMap((c) => draft.commandEvents?.[c] || [])]);
  return unbound.some((c) => draft.commandEvents?.[c]?.length) || edges.some((e) => e.rel === 'append' && e.from !== '@api' && !commanded.has(e.trigger) && !e.events.some((ev) => commanded.has(ev)));
};

/**
 * The services of a split model whose store nothing writes, by name, Core for the Core Service (spec 009 B16, #275).
 * As in graph.js (applyMicroDraft): the gateway's commands write every service's store but the Core Service's, which
 * writes only when it records events (see coreWrites); a model whose commands write nothing writes no store.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(model): hasCore, coreWrites and a pass over the draft edges
 * - Cyclomatic Complexity (CC): 8 counted by hand, its callbacks at most 2; target <= 8
 * - Branch Coverage: 87.5% measured (lcov from node --test --experimental-test-coverage); target >= 90%, below target (the defaults for drafts without services or unboundCommands have no test)
 * - CRAP Score: 8.1 computed from those; threshold <= 10
 * - Caching: edgesOf caches the draft's edges
 */
export function unwrittenStores(draft) {
  if (!draft) return []; // the baseline keeps its relay
  const services = draft.services || [];
  const unbound = draft.unboundCommands || [];
  const edges = edgesOf(draft);
  const core = hasCore(services, unbound, edges) ? ['Core'] : [];
  if (!edges.some((e) => e.rel === 'append' && e.from === '@api')) return [...core, ...services.map((s) => s.label)];
  if (!services.length) return [];
  return coreWrites(draft, services, unbound, edges) ? [] : core;
}

/**
 * Drafts imported before read models were listed still have their nodes, without annotations.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(1), or O(d) where d = draft nodes for a draft without read models
 * - Cyclomatic Complexity (CC): 5 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 5.0 measured; threshold <= 10
 * - Caching: none
 */
export const readModelsOf = (draft) => draft?.readModels
  ?? (draft?.nodes || []).filter((n) => n.role === 'read-model').map((n) => ({ key: n.key, label: n.label, params: [], cache: null }));

/**
 * The cache a read model uses: the text's choice, else the model's annotation. 'none' in the text turns it off.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(1)
 * - Cyclomatic Complexity (CC): 4 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 4.0 measured; threshold <= 10
 * - Caching: none
 */
export function cacheOf(readModel, caches) {
  const cache = caches[readModel.key] ?? readModel.cache;
  return cache && cache.engine !== 'none' ? cache : null;
}

/**
 * How `primaries` names the store that services write to: '' for a monolith's single store.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(1)
 * - Cyclomatic Complexity (CC): 3 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 3.0 measured; threshold <= 10
 * - Caching: none
 */
export const primaryKey = (g, store) => (!isMicro(g) ? '' : store.scope === CORE ? 'el:microservice:core' : store.scope);

/**
 * A store's detail text: its kind, and its shard key when it has one.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(1)
 * - Cyclomatic Complexity (CC): 2 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 2.0 measured; threshold <= 10
 * - Caching: none
 */
const detail = (kind, shard) => [kind, shard && `by ${shard}`].filter(Boolean).join(' · ');
/**
 * The items without repeats, in first-seen order.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(n) where n = items
 * - Cyclomatic Complexity (CC): 1 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 1.0 measured; threshold <= 10
 * - Caching: none
 */
const unique = (xs) => [...new Set(xs)];

/**
 * A chosen relay names how it reads the store. Without a choice the edge stays neutral (`outbox events`).
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(N + E), a find over nodes and one over edges
 * - Cyclomatic Complexity (CC): 2 measured, its callbacks at most 2; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 2.0 measured; threshold <= 10
 * - Caching: none
 */
function shapeRelay(g, store) {
  const relay = g.nodes.find((n) => n.id === scoped(g, store, 'b:outbox-relay', '').id);
  if (!relay) return; // only event-driven designs over a state store have one
  const shape = RELAY_SHAPES[store.relay];
  relay.detail = shape.detail;
  const edge = g.edges.find((e) => e.from === store.id && e.to === relay.id);
  edge.label = shape.edge;
  edge.id = `${edge.from}>${edge.to}:${edge.label}`;
}

/**
 * Sets each store's kind, shard, replicas and relay from its primary line or the model, adding its replicas.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(N + S + P · (N + E)) where S = services, P = stores, shapeRelay finds over nodes and edges per relay
 * - Cyclomatic Complexity (CC): 25 measured, its callbacks at most 2; target <= 8, over target
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 25.0 measured; threshold <= 10, over threshold
 * - Caching: none
 */
function applyPrimaries(g, { draft, primaries, tenancy }) {
  const services = draft?.services || [];
  // A store's owning services in model order, found by key rather than by a scan per store (spec 005).
  const position = new Map();
  services.forEach((s, i) => { if (!position.has(s.key)) position.set(s.key, i); });
  for (const store of stores(g)) {
    store.primary = primaryKey(g, store);
    // A unit's primary line applies to each member's store without one of its own (spec 009 B3).
    const set = primaries[store.primary] ?? primaries[store.unit] ?? {};
    const owners = [...new Set(store.owners || [])].filter((k) => position.has(k)).sort((a, b) => position.get(a) - position.get(b)).map((k) => services[position.get(k)]);
    const annotated = unique(isMicro(g) ? owners.flatMap((s) => s.shards || []) : draft?.shards || []).join(', ') || null;
    const hint = annotated ?? tenantShard(tenancy);
    store.storeKind = set.kind ?? null;
    store.shardHint = hint;
    store.shardHintFrom = annotated ? 'model' : 'tenancy';
    store.shard = set.shard === 'none' ? null : set.shard ?? hint;
    store.shardFields = unique((isMicro(g) ? owners : services).flatMap((s) => s.params || []));
    store.replicas = set.replicas ?? 0;
    store.relay = set.relay ?? null;
    if (store.relay) shapeRelay(g, store);
    if (store.storeKind || store.shard) store.detail = detail(store.storeKind ?? (g.persistence === 'event-sourced' ? 'event store' : 'database'), store.shard);
    if (store.replicas) {
      const r = scoped(g, store, 'p:replicas', 'Store Replicas');
      addNode(g, { id: r.id, role: 'db-replica', kind: 'database', label: `${r.label} ×${store.replicas}`, count: store.replicas });
      addEdge(g, store.id, r.id, 'replicate');
    }
  }
}

/**
 * Adds each read store that holds read models of the model, with its replicas, and links its read models to it.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(D · N · m) where D = read stores, m = read models per store, a filter over nodes per store
 * - Cyclomatic Complexity (CC): 8 measured, its callbacks at most 2; target <= 8
 * - Branch Coverage: 77.8% measured; target >= 90%, below target
 * - CRAP Score: 8.7 measured; threshold <= 10
 * - Caching: none
 */
function applyReadStores(g, { stores: placed, tenancy }) {
  for (const s of placed) {
    const shard = s.shard === 'none' ? null : s.shard ?? tenantShard(tenancy);
    const members = g.nodes.filter((n) => n.role === 'read-model' && s.readModels.includes(n.id));
    if (!members.length) continue; // none of them is in the model; the line stays in case they return
    const id = `ds:${s.id}`;
    addNode(g, { id, role: 'read-store', kind: 'database', label: s.label, storeKind: s.kind, shard, replicas: s.replicas, detail: detail(s.kind ?? 'database', shard), sourceRefs: members.map((m) => m.label) });
    for (const m of members) addEdge(g, m.id, id, 'stored in');
    if (!s.replicas) continue;
    addNode(g, { id: `${id}/replicas`, role: 'read-store-replica', kind: 'database', label: `${s.label} Replicas ×${s.replicas}`, count: s.replicas });
    addEdge(g, id, `${id}/replicas`, 'replicate');
  }
}

/**
 * One node per cache engine. Queries for a cached read model are answered from it instead of from the read model.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(Q + E), plus O(N) per cached read model with no query edge (apis(g)), Q = read models
 * - Cyclomatic Complexity (CC): 10 measured, its callbacks at most 2; target <= 8, over target
 * - Branch Coverage: 91.7% measured; target >= 90%
 * - CRAP Score: 10.1 measured; threshold <= 10, over threshold
 * - Caching: none
 */
function applyCaches(g, { draft, caches }) {
  // The queries of cached read models, by the gateway or the read model's owner, go to the cache, in one pass over the
  // edges (spec 005).
  const cached = new Set(readModelsOf(draft).filter((rm) => cacheOf(rm, caches)).map((rm) => rm.key));
  const askers = new Map();
  for (const e of g.edges) if (cached.has(e.to) && e.label === 'query') askers.set(e.to, [...(askers.get(e.to) ?? []), e.from]);
  dropEdges(g, (e) => cached.has(e.to) && e.label === 'query');
  for (const rm of readModelsOf(draft)) {
    const cache = cacheOf(rm, caches);
    if (!cache) continue;
    const id = `dc:${cache.engine}`;
    addNode(g, { id, role: 'read-cache', kind: 'cache', label: CACHE_LABELS[cache.engine], sourceRefs: [rm.label] });
    addEdge(g, rm.key, id, cache.ttl ? `fill, ttl ${cache.ttl}` : 'fill');
    for (const from of askers.get(rm.key) ?? [apis(g)[0].id]) addEdge(g, from, id, 'query');
  }
}

/**
 * Applies the document's primary stores, read stores and caches to the graph.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(S + Q + E + P · (N + E) + D · N · m) where S = services, P = stores, D = read stores, m = read models each
 * - Cyclomatic Complexity (CC): 1 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 1.0 measured; threshold <= 10
 * - Caching: none
 */
export function applyData(g, doc) {
  applyPrimaries(g, doc);
  applyReadStores(g, doc);
  applyCaches(g, doc);
}

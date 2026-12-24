// Architecture graph: nodes carry a role; rules find nodes by role, never by parsing ids.
// Ids are deterministic keys (same facts -> same ids) so layout positions survive replay.

// Three independent style axes: how components talk (mode), what the store keeps (persistence),
// and how the backend is split (topology).
export const MODES = ['eda', 'request-response'];
export const PERSISTENCES = ['event-sourced', 'state'];
export const TOPOLOGIES = ['monolith', 'microservices', 'serverless'];

/**
 * The persistence a version 2 document implied by its mode (eda was always event-sourced).
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(1)
 * - Cyclomatic Complexity (CC): 2 measured; target <= 8
 * - Branch Coverage: 0% measured; target >= 90%, below target
 * - CRAP Score: 6.0 measured; threshold <= 10
 * - Caching: none
 */
export const persistenceForMode = (mode) => (mode === 'eda' ? 'event-sourced' : 'state');

const LABELS = {
  eda: { api: 'API Server', queue: 'Queue', worker: 'Worker' },
  // The entry is API Server in both modes (spec 002 Q13): a mode changes how components talk, not what they are.
  'request-response': { api: 'API Server', queue: 'Job Queue', worker: 'Background Job' },
};

const STORES = {
  'event-sourced': { kind: 'event-store', label: 'Event Store' },
  state: { kind: 'database', label: 'Database' },
};

// How a draft relation reads for each persistence. Anything not listed keeps its draft label; a read model's feed is
// project in both (spec 009 B4).
const RELATIONS = {
  'event-sourced': { append: 'append' },
  state: { append: 'write' },
};

/**
 * The label of a role in a mode, such as Job Queue for the queue of a request-response design.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(1)
 * - Cyclomatic Complexity (CC): 1 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 1.0 measured; threshold <= 10
 * - Caching: none
 */
export const label = (mode, role) => LABELS[mode][role];

/**
 * The read model a query edge asks. The API starts a query, so its edge leaves the API; drafts saved before that
 * was decided point from the read model to the API instead.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(1)
 * - Cyclomatic Complexity (CC): 2 measured; target <= 8
 * - Branch Coverage: 50% measured; target >= 90%, below target
 * - CRAP Score: 2.5 measured; threshold <= 10
 * - Caching: none
 */
const queried = (e) => (e.from === '@api' ? e.to : e.from);

/**
 * Split into services behind a gateway. Serverless is that split with functions as the default runtime (compute.js).
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(1)
 * - Cyclomatic Complexity (CC): 1 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 1.0 measured; threshold <= 10
 * - Caching: none
 */
export const isMicro = (g) => g.topology !== 'monolith';

/**
 * The entry tier (role 'api'): the API itself in a monolith, the API gateway in microservices.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(1)
 * - Cyclomatic Complexity (CC): 2 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 2.0 measured; threshold <= 10
 * - Caching: none
 */
export const apiLabel = (g) => (isMicro(g) ? 'API Gateway' : label(g.mode, 'api'));

/**
 * The bus middle ground (spec 009 FR-009): an event-driven split design always has one, so services hear each other's
 * events without reading each other's stores; a monolith needs one only over a state store, where the store keeps rows
 * and the bus carries the events. Request-response designs have none, and services call each other directly.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(1)
 * - Cyclomatic Complexity (CC): 3 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 3.0 measured; threshold <= 10
 * - Caching: none
 */
export const usesBus = (g) => g.mode === 'eda' && (isMicro(g) || g.persistence === 'state');

/**
 * A graph of a style with no nodes, edges or groups.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(1)
 * - Cyclomatic Complexity (CC): 3 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 3.0 measured; threshold <= 10
 * - Caching: none
 */
export function emptyGraph(mode, persistence = persistenceForMode(mode), topology = 'monolith') {
  return { mode, persistence, topology, nodes: [], edges: [], groups: [] };
}

// The index of a graph (spec 005): its nodes and edges by id. g.nodes and g.edges stay the truth; the index is rebuilt
// when either array is replaced or changes length outside this file, and never enters the view.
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
  if (!ix) INDEX.set(g, (ix = {}));
  if (ix.nodes !== g.nodes || ix.nodeCount !== g.nodes.length) { ix.nodes = g.nodes; ix.nodeCount = g.nodes.length; ix.nodeById = byId(g.nodes); }
  if (ix.edges !== g.edges || ix.edgeCount !== g.edges.length) { ix.edges = g.edges; ix.edgeCount = g.edges.length; ix.edgeById = byId(g.edges); }
  return ix;
}

/**
 * Items by id, the first of a repeated id winning, as a find over the array would.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(n) where n = items
 * - Cyclomatic Complexity (CC): 3 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 3.0 measured; threshold <= 10
 * - Caching: none
 */
function byId(items) {
  const m = new Map();
  for (const x of items) if (!m.has(x.id)) m.set(x.id, x);
  return m;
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
 * Adds a node, or merges its sourceRefs into the node with its id and upgrades that node to a service.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(r), r = sourceRefs merged
 * - Cyclomatic Complexity (CC): 6 counted; target <= 8
 * - Branch Coverage: 100% lcov; target >= 90%
 * - CRAP Score: 6.0 counted from these; threshold <= 10
 * - Caching: the index, and mergeRefs
 */
export function addNode(g, node) {
  const ix = index(g);
  const ex = ix.nodeById.get(node.id);
  if (!ex) { const n = { sourceRefs: [], ...node, sourceRefs: [...(node.sourceRefs || [])] }; g.nodes.push(n); ix.nodeCount++; ix.nodeById.set(n.id, n); return; }
  mergeRefs(ex, node.sourceRefs || []);
  if (node.kind === 'service' && ex.kind !== 'service') { ex.kind = 'service'; ex.role = node.role; }
}

// Every edge points the way the data moves. By default the node at the tail starts it (a push); `pull` says the node
// at the head starts it, as a relay polling a table or a consumer reading a stream.
export const PULL = true;

// `calls` names the commands an edge is for, when its label doesn't: which functions it meets once services are split.
/**
 * Adds an edge, or merges the commands it is for into the edge with its id.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(1), plus O(c) to merge c calls
 * - Cyclomatic Complexity (CC): 7 counted; target <= 8
 * - Branch Coverage: 100% lcov; target >= 90%
 * - CRAP Score: 7.0 counted from these; threshold <= 10
 * - Caching: the index
 */
export function addEdge(g, from, to, lbl, calls, pull = false) {
  const id = `${from}>${to}:${lbl}`;
  const ix = index(g);
  const ex = ix.edgeById.get(id);
  if (!ex) { const e = { id, from, to, label: lbl, ...(calls ? { calls } : {}), ...(pull ? { pull: true } : {}) }; g.edges.push(e); ix.edgeCount++; ix.edgeById.set(id, e); }
  else if (calls && ex.calls) ex.calls = [...new Set([...ex.calls, ...calls])];
}

/**
 * The node with this id, or undefined, from the index.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(1) while the index is valid, O(N + E) to rebuild it after an array was replaced
 * - Cyclomatic Complexity (CC): 1 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 1.0 measured; threshold <= 10
 * - Caching: the graph index
 */
export const nodeOf = (g, id) => index(g).nodeById.get(id);
/**
 * The nodes with a role, in graph order.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(N)
 * - Cyclomatic Complexity (CC): 1 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 1.0 measured; threshold <= 10
 * - Caching: none
 */
export const byRole = (g, role) => g.nodes.filter((n) => n.role === role);
/**
 * The first node with a role, or undefined.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(N)
 * - Cyclomatic Complexity (CC): 1 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 1.0 measured; threshold <= 10
 * - Caching: none
 */
export const one = (g, role) => g.nodes.find((n) => n.role === role);
/**
 * The entry nodes (role 'api') in replica order.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(N + a log a) where a = API replicas
 * - Cyclomatic Complexity (CC): 1 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 1.0 measured; threshold <= 10
 * - Caching: none
 */
export const apis = (g) => byRole(g, 'api').sort((a, b) => a.replica - b.replica);
/**
 * Removes the edges pred picks, keeping the index current so the next add needs no rebuild.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(E)
 * - Cyclomatic Complexity (CC): 4 counted; target <= 8
 * - Branch Coverage: 100% lcov; target >= 90%
 * - CRAP Score: 4.0 counted from these; threshold <= 10
 * - Caching: keeps the index current
 */
export function dropEdges(g, pred) {
  const ix = index(g);
  const kept = g.edges.filter((e) => !pred(e));
  if (kept.length === g.edges.length) return;
  g.edges = kept;
  Object.assign(ix, { edges: kept, edgeCount: kept.length, edgeById: byId(kept) });
}

/**
 * Removes a node and its edges, keeping the index current.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(N + E)
 * - Cyclomatic Complexity (CC): 2 counted; target <= 8
 * - Branch Coverage: 100% lcov; target >= 90%
 * - CRAP Score: 2.0 counted from these; threshold <= 10
 * - Caching: keeps the index current
 */
export function dropNode(g, id) {
  const ix = index(g);
  if (!ix.nodeById.has(id)) return;
  g.nodes = g.nodes.filter((n) => n.id !== id);
  Object.assign(ix, { nodes: g.nodes, nodeCount: g.nodes.length, nodeById: byId(g.nodes) });
  dropEdges(g, (e) => e.from === id || e.to === id);
}
/**
 * Only this file changes a graph's nodes, edges and groups (spec 005): the steps elsewhere add a group, or replace the
 * nodes and edges at once as drawing functions does.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(1)
 * - Cyclomatic Complexity (CC): 1 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 1.0 measured; threshold <= 10
 * - Caching: none
 */
export const addGroup = (g, group) => { g.groups.push(group); };
/**
 * Replaces the nodes and edges at once. The index is rebuilt on its next use.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(1)
 * - Cyclomatic Complexity (CC): 1 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 1.0 measured; threshold <= 10
 * - Caching: none
 */
export const replaceGraph = (g, nodes, edges) => { g.nodes = nodes; g.edges = edges; };

/**
 * The nodes that do the work and touch a store: the API in a monolith, each microservice otherwise.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(N + a log a) where a = API replicas
 * - Cyclomatic Complexity (CC): 2 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 2.0 measured; threshold <= 10
 * - Caching: none
 */
export const backends = (g) => (isMicro(g) ? byRole(g, 'microservice') : apis(g));

// How services can be grouped by a document override: onto one store, or into one deployable (which has one store).
export const SHARES = ['store', 'deployment'];

/**
 * Every store (role 'store'): the one shared store in a monolith; in microservices one per service, or one per
 * store-sharing grouping. A microservice store lists the services that write to it in `owners`.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(N)
 * - Cyclomatic Complexity (CC): 1 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 1.0 measured; threshold <= 10
 * - Caching: none
 */
export const stores = (g) => byRole(g, 'store');
/**
 * The store a backend writes: the one listing it as an owner in a split design, else the single store.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(N + w) where w = owners listed on the stores
 * - Cyclomatic Complexity (CC): 2 measured; target <= 8
 * - Branch Coverage: 0% measured; target >= 90%, below target
 * - CRAP Score: 6.0 measured; threshold <= 10
 * - Caching: none
 */
export const storeOf = (g, backend) => (isMicro(g) ? stores(g).find((s) => s.owners.includes(backend.id)) : one(g, 'store'));

/**
 * Each store with the backends that write to it: the API replicas in a monolith, its owning services otherwise.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(N + w + a log a) where w = owners listed on the stores, a = API replicas
 * - Cyclomatic Complexity (CC): 2 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 2.0 measured; threshold <= 10
 * - Caching: none
 */
export const storeOwners = (g) => (isMicro(g) ? microStoreOwners(g) : [{ store: one(g, 'store'), owners: backends(g) }]);

/**
 * Each store's owners in backend order, from one pass over the stores and one over the backends (spec 005).
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(N + w) where w = owners listed on the stores, an owner of k stores costs O(k²), its list copied per add
 * - Cyclomatic Complexity (CC): 7 measured; target <= 8
 * - Branch Coverage: 80% measured; target >= 90%, below target
 * - CRAP Score: 7.4 measured; threshold <= 10
 * - Caching: none
 */
function microStoreOwners(g) {
  const all = stores(g).map((store) => ({ store, owners: [] }));
  const byOwner = new Map();
  for (const s of all) for (const o of new Set(s.store.owners)) byOwner.set(o, [...(byOwner.get(o) ?? []), s]);
  for (const b of backends(g)) for (const s of byOwner.get(b.id) ?? []) s.owners.push(b);
  return all;
}

/**
 * Ids and labels for per-store infrastructure, such as replicas and queues: plain in a monolith, one per store otherwise.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(1)
 * - Cyclomatic Complexity (CC): 2 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 2.0 measured; threshold <= 10
 * - Caching: none
 */
export const scoped = (g, store, id, lbl) => (isMicro(g) ? { id: `${store.scope}/${id}`, label: `${store.short} ${lbl}` } : { id, label: lbl });

/**
 * Transactional outbox: with a bus, writers to a state store never publish directly (a dual write). The change and an
 * outbox row are written in one transaction, and a relay per store pulls the outbox rows and publishes them (an imported
 * design drops the relay of a store nothing writes, see dropUnwrittenRelays). The label
 * names no mechanism, since the relay may poll the table or tail the transaction log (CDC). An event store's log is
 * already the record of what happened, so it publishes to the bus directly (spec 009 FR-010).
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(N), a find over nodes for the bus
 * - Cyclomatic Complexity (CC): 3 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 3.0 measured; threshold <= 10
 * - Caching: none
 */
function addOutboxRelay(g, store) {
  const bus = one(g, 'bus');
  if (!bus) return;
  if (store.kind === 'event-store') return addEdge(g, store.id, bus.id, 'publish');
  const relay = scoped(g, store, 'b:outbox-relay', 'Outbox Relay');
  addNode(g, { id: relay.id, role: 'outbox-relay', kind: 'relay', label: relay.label });
  addEdge(g, store.id, relay.id, 'outbox events', undefined, PULL);
  addEdge(g, relay.id, bus.id, 'publish');
}

/**
 * A relay relays what is written: drops the outbox relay of each store no command or policy writes (spec 009 B16, #273).
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(N + E), one pass over the edges for the written stores and one filter of nodes and edges
 * - Cyclomatic Complexity (CC): 2 counted by hand, its callbacks at most 2; target <= 8
 * - Branch Coverage: 100% measured (lcov from node --test --experimental-test-coverage); target >= 90%
 * - CRAP Score: 2.0 computed from those; threshold <= 10
 * - Caching: none
 */
function dropUnwrittenRelays(g) {
  const written = new Set(g.edges.filter((e) => e.label === RELATIONS[g.persistence].append).map((e) => e.to));
  const idle = new Set(g.edges.filter((e) => e.label === 'outbox events' && !written.has(e.from)).map((e) => e.to));
  if (!idle.size) return;
  const ix = index(g);
  g.nodes = g.nodes.filter((n) => !idle.has(n.id));
  Object.assign(ix, { nodes: g.nodes, nodeCount: g.nodes.length, nodeById: byId(g.nodes) });
  dropEdges(g, (e) => idle.has(e.from) || idle.has(e.to));
}

// The most instances a service can be given by hand.
export const MAX_INSTANCES = 1000;

/**
 * How many instances a node runs, shown as "×n" on its label, or "×n–m" when bursts take it up to a ceiling.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(1)
 * - Cyclomatic Complexity (CC): 4 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 4.0 measured; threshold <= 10
 * - Caching: none
 */
export function setInstances(service, n, ceiling = n) {
  service.instances = n;
  service.ceiling = ceiling;
  service.label = ceiling > n ? `${service.baseLabel} ×${n}–${ceiling}` : n > 1 ? `${service.baseLabel} ×${n}` : service.baseLabel;
}

/**
 * A queue and worker per store, buffering the writes of one backend. `commands` limits it to some of its commands.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(c) where c = commands buffered
 * - Cyclomatic Complexity (CC): 1 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 1.0 measured; threshold <= 10
 * - Caching: none
 */
export function bufferWrites(g, store, backend, commands) {
  const queue = scoped(g, store, 'r:queue', label(g.mode, 'queue'));
  const worker = scoped(g, store, 'r:worker', label(g.mode, 'worker'));
  addNode(g, { id: queue.id, role: 'queue', kind: 'queue', label: queue.label, sourceRefs: commands });
  addNode(g, { id: worker.id, role: 'burst-worker', kind: 'worker', label: worker.label });
  addEdge(g, backend.id, queue.id, 'enqueue', commands);
  addEdge(g, queue.id, worker.id, 'dequeue', undefined, PULL);
  addEdge(g, worker.id, store.id, RELATIONS[g.persistence].append);
}

/**
 * SwipeService is already called a service; Swipe becomes "Swipe Service".
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(1)
 * - Cyclomatic Complexity (CC): 2 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 2.0 measured; threshold <= 10
 * - Caching: none
 */
const serviceLabel = (name) => (/service$/i.test(name) ? name : `${name} Service`);

/**
 * A microservice behind the gateway. Its store is its own unless a grouping shares one: `store` names it.
 * `instances` is a fixed count set in the document; without one the service follows its load (see ops.js).
 * `api` is the entry's id, which a caller adding many services looks up once (spec 009: one scan per service was quadratic).
 * `unit` names the unit it is deployed in, whose run and primary lines apply to it without its own.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(N + r) where r = the service's refs and routes, N from the bus lookup, and apis() when no api is passed
 * - Cyclomatic Complexity (CC): 8 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 8.0 measured; threshold <= 10
 * - Caching: the graph index
 */
function addMicroservice(g, { id, name, routes, sourceRefs = [], store = { id: `${id}/store`, short: name, scope: id }, instances, api = apis(g)[0].id, unit }) {
  const kind = STORES[g.persistence];
  addNode(g, { id, role: 'microservice', kind: 'service', label: serviceLabel(name), baseLabel: serviceLabel(name), short: name, commands: routes, sourceRefs, fixed: instances !== undefined, ...(unit ? { unit } : {}) });
  setInstances(nodeOf(g, id), instances ?? 1);
  addNode(g, { id: store.id, role: 'store', kind: kind.kind, label: `${store.short} ${kind.label}`, short: store.short, scope: store.scope, owners: [], ...(unit ? { unit } : {}) });
  const node = nodeOf(g, store.id);
  node.owners.push(id);
  addEdge(g, api, id, routes.length ? routes.join(', ') : 'route');
  addEdge(g, id, store.id, 'query');
  addOutboxRelay(g, node);
}

/**
 * The starting graph of a style: client, entry, the store or Core Service with its store, and the bus when the style has one.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(1)
 * - Cyclomatic Complexity (CC): 7 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 7.0 measured; threshold <= 10
 * - Caching: none
 */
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
    addMicroservice(g, { id: 'b:svc-core', name: 'Core', routes: [] });
  } else {
    // The baseline writes its store as well as reading it (spec 002 Q13).
    addEdge(g, 'b:api-1', 'b:store', RELATIONS[persistence].append);
    addEdge(g, 'b:api-1', 'b:store', 'query');
    addOutboxRelay(g, one(g, 'store'));
  }
  return g;
}

/**
 * The groupings that still apply to this draft: members it no longer has are skipped, and a grouping left with fewer
 * than two members does nothing (it stays in the document, so it comes back if the model regains them).
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(S + m) where S = services, m = members listed in the groupings
 * - Cyclomatic Complexity (CC): 1 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 1.0 measured; threshold <= 10
 * - Caching: none
 */
function activeGroupings(services, groupings) {
  const keys = new Set(services.map((s) => s.key));
  return groupings
    .map((gr) => ({ ...gr, services: gr.services.filter((k) => keys.has(k)) }))
    .filter((gr) => gr.services.length >= 2);
}

/**
 * Each service as drawn, with what it owns. A unit ('deployment' grouping) keeps each member's box and store and only
 * groups them (spec 009 B3, spec 002 FR-011).
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(S + r) where S = services, r = their boundaries and commands
 * - Cyclomatic Complexity (CC): 1 measured, its callbacks at most 2; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 1.0 measured; threshold <= 10
 * - Caching: none
 */
const ownUnits = (services) => services.map((s) => ({ key: s.key, label: s.label, refs: [s.label, ...(s.boundaries || []), ...s.commands], commands: s.commands, events: s.events }));

/**
 * Microservices: one service per eventline context (else per boundary, else per declared service that sends the
 * command), each with its own store, owning its commands and the events they record. Document groupings can put
 * services on one store or deploy them as one service.
 * Commands outside any service (and drafts imported before services existed) stay in the Core Service.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(model + E + S · N) where S = services, addOutboxRelay scans the nodes for the bus per service
 * - Cyclomatic Complexity (CC): 18 measured, its callbacks at most 3; target <= 8, over target
 * - Branch Coverage: 87.5% measured; target >= 90%, below target
 * - CRAP Score: 18.6 measured; threshold <= 10, over threshold
 * - Caching: edgesOf caches the draft's edges
 */
function splitServices(g, draft, groupings, scaling) {
  const services = draft.services || [];
  const core = 'b:svc-core';
  one(g, 'microservice').commands = draft.unboundCommands || [];
  if (!services.length) {
    one(g, 'microservice').sourceRefs.push(...draft.apiRefs);
    return { owner: () => core, recordedBy: () => [core], unitOf: () => undefined, coreRecords: true };
  }
  const owned = new Set(services.flatMap((s) => [s.label, ...(s.boundaries || []), ...s.commands]));
  const loose = draft.apiRefs.filter((r) => !owned.has(r));
  // The Core Service stays for the commands outside every service, and for a command a worker calls that no service
  // declares (spec 002 Conventions, F7).
  const declared = new Set([...services.flatMap((s) => s.commands), ...(draft.unboundCommands || [])]);
  const fallsBack = draft.unboundCommands?.length || edgesOf(draft).some((e) => e.rel === 'call' && !declared.has(e.label));
  if (fallsBack) {
    one(g, 'microservice').sourceRefs.push(...loose);
    // The gateway routes to the Core Service only the commands outside every service (spec 002 N3).
    dropEdges(g, (e) => e.to === core && e.label === 'route');
    if (draft.unboundCommands?.length) addEdge(g, apis(g)[0].id, core, draft.unboundCommands.join(', '));
  }
  else { dropNode(g, `${core}/b:outbox-relay`); dropNode(g, `${core}/store`); dropNode(g, core); apis(g)[0].sourceRefs.push(...loose); }
  const active = activeGroupings(services, groupings);
  const units = ownUnits(services);
  const sharing = new Map(active.filter((gr) => gr.share === 'store').flatMap((gr) => gr.services.map((k) => [k, gr])));
  const deployed = active.filter((gr) => gr.share === 'deployment');
  // The unit each member is deployed in: its scale, run and primary lines apply to the member without one of its own.
  const unitOf = new Map(deployed.flatMap((gr) => gr.services.map((k) => [k, `og:${gr.id}`])));
  const api = apis(g)[0].id;
  for (const u of units) {
    const gr = sharing.get(u.key);
    const store = gr ? { id: `og:${gr.id}/store`, short: gr.label, scope: `og:${gr.id}` } : undefined;
    const unit = unitOf.get(u.key);
    addMicroservice(g, { id: u.key, name: u.label, routes: u.commands, sourceRefs: u.refs, store, instances: scaling[u.key] ?? scaling[unit], api, unit });
  }
  for (const gr of deployed) addGroup(g, { id: `og:${gr.id}`, kind: 'unit', label: gr.label, members: gr.services, sourceRefs: [gr.label] });
  const byCommand = new Map(units.flatMap((u) => u.commands.map((c) => [c, u.key])));
  const byEvent = new Map();
  for (const u of units) for (const ev of u.events) byEvent.set(ev, [...(byEvent.get(ev) || []), u.key]);
  const hasCore = g.nodes.some((n) => n.id === core);
  // The service drawn for a declared service, by its name.
  const byName = new Map(services.map((s) => [s.label.toLowerCase(), s.key]));
  // The events of the commands outside every service, which the Core Service records.
  const coreEvents = new Set(hasCore ? draft.unboundCommands.flatMap((c) => draft.commandEvents?.[c] || []) : []);
  return {
    owner: (cmd) => byCommand.get(cmd) ?? (hasCore ? core : null),
    // The services that record an event, the Core Service included; none when nothing in the model records it.
    recordedBy: (ev) => byEvent.get(ev) ?? (coreEvents.has(ev) ? [core] : []),
    coreRecords: coreEvents.size > 0,
    unitOf: (name) => byName.get(String(name).toLowerCase()),
  };
}

/**
 * Each command a caller sends, to the service that owns it; its own commands need no call.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(k) where k = commands in the label
 * - Cyclomatic Complexity (CC): 4 measured; target <= 8
 * - Branch Coverage: 75% measured; target >= 90%, below target
 * - CRAP Score: 4.3 measured; threshold <= 10
 * - Caching: none
 */
function callOwners(g, from, label, { split, api }) {
  for (const cmd of label.split(', ')) {
    const owner = split.owner(cmd) ?? api;
    if (owner !== from) addEdge(g, from, owner, cmd);
  }
}

/**
 * One draft edge of a split design (spec 009 split it out of applyMicroDraft for the complexity ceiling); `m` holds what
 * applyMicroDraft worked out once: the entry, the bus, the split services, their stores and who stands for whom.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(k + v·r + S) where k = commands in its label, v = its events, r = recorders per event, S = services
 * - Cyclomatic Complexity (CC): 24 measured; target <= 8, over target
 * - Branch Coverage: 93.9% measured; target >= 90%
 * - CRAP Score: 24.1 measured; threshold <= 10, over threshold
 * - Caching: the graph index
 */
function drawMicroEdge(g, e, m) {
  const { api, bus, split, services, storeId, standsFor, at } = m;
  if (standsFor.has(e.from)) {
    callOwners(g, standsFor.get(e.from), e.label, m);
  } else if (e.rel === 'command' && nodeOf(g, e.from)?.role === 'worker') {
    // A worker that issues commands calls their owners directly, never as a client of the gateway (spec 002 F3).
    callOwners(g, e.from, e.label, m);
  } else if (e.rel === 'trigger' && e.label === 'schedule') {
    addEdge(g, api, at(e.to), e.label, e.calls);
  } else if (e.rel === 'trigger') {
    // eda: subscribers hear from the bus or from the event stores that record the event. Otherwise the recording service
    // calls, and an event nothing records triggers from no service (spec 009 B12; the event-unrecorded warning names it).
    if (g.mode === 'eda') for (const from of bus ? [bus] : split.recordedBy(e.label).map(storeId)) addEdge(g, from, at(e.to), e.label, e.calls, PULL);
    else for (const from of split.recordedBy(e.label)) if (from !== at(e.to)) addEdge(g, from, at(e.to), e.label, e.calls);
  } else if (e.rel === 'project') {
    projectMicro(g, e, m);
  } else if (e.rel === 'read') {
    readThroughOwner(g, e, m);
  } else if (e.rel === 'query') {
    // Queries go gateway, owner, read model (spec 002 Q5); a read model with no owner is queried by the gateway.
    const rm = at(queried(e));
    const owner = m.readOwner.get(rm);
    if (owner) { addEdge(g, api, owner, 'query'); addEdge(g, owner, rm, 'query'); } else addEdge(g, api, rm, 'query');
  } else if (e.rel === 'append') {
    // Each service writes only its own store; the gateway never touches a store. A policy's runner writes the events it
    // records to its owner's store.
    for (const s of e.from === '@api' ? m.writers : policyOwners(e, m)) addEdge(g, at(e.from) === api ? s : at(e.from), storeId(s), RELATIONS[g.persistence].append);
  } else if (e.rel === 'call') {
    addEdge(g, at(e.from), split.owner(e.label) ?? api, e.label);
  } else {
    addEdge(g, at(e.from), at(e.to), RELATIONS[g.persistence][e.rel] ?? e.label);
  }
}

/**
 * The owner of each read model (spec 002 Conventions, Q5): the service of its context, else the one that records the most
 * of its events, the first listed winning a tie, else the Core Service; none without either.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(model + S + V · r) where S = services, V = events fed to read models, r = services recording each
 * - Cyclomatic Complexity (CC): 11 measured, its callbacks at most 3; target <= 8, over target
 * - Branch Coverage: 81.8% measured; target >= 90%, below target
 * - CRAP Score: 11.7 measured; threshold <= 10, over threshold
 * - Caching: edgesOf caches the draft's edges
 */
function readModelOwners(draft, split, services) {
  const events = new Map(edgesOf(draft).filter((e) => e.rel === 'project').map((e) => [e.to, e.events || []]));
  const core = services.filter((s) => s === 'b:svc-core');
  // Only the services that record one of its events are compared, by their place in the model (spec 005).
  const place = new Map(services.map((s, i) => [s, i]));
  const better = (a, b, counts) => counts.get(a) > counts.get(b) || (counts.get(a) === counts.get(b) && place.get(a) < place.get(b));
  const owners = new Map();
  for (const rm of draft.readModels || []) {
    const counts = new Map();
    for (const ev of new Set(events.get(rm.key) || [])) for (const s of split.recordedBy(ev)) counts.set(s, (counts.get(s) ?? 0) + 1);
    const most = [...counts.keys()].reduce((best, s) => (best === undefined || better(s, best, counts) ? s : best), undefined);
    const owner = (rm.context && split.unitOf(rm.context)) || most || core[0];
    if (owner) owners.set(rm.key, owner);
  }
  return owners;
}

/**
 * A read model's feed in a split design. With a bus, the events in its owner's store project from that store, and every
 * other event from the bus (spec 002 Conventions, N6). Without one, each event projects from the stores of the services
 * that record it, and one nothing records from no store (spec 009 B12; the event-unrecorded warning names it).
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(v · r) where v = the edge's events, r = services recording each
 * - Cyclomatic Complexity (CC): 10 measured; target <= 8, over target
 * - Branch Coverage: 90.9% measured; target >= 90%
 * - CRAP Score: 10.1 measured; threshold <= 10, over threshold
 * - Caching: none
 */
function projectMicro(g, e, { bus, split, storeId, readOwner, at }) {
  const rm = at(e.to);
  if (!bus) {
    for (const s of new Set(e.events.flatMap(split.recordedBy))) addEdge(g, storeId(s), rm, 'project', undefined, PULL);
    return;
  }
  const own = readOwner.get(rm) && storeId(readOwner.get(rm));
  const events = e.events || [];
  const mine = events.filter((ev) => split.recordedBy(ev).some((s) => storeId(s) === own));
  if (own && (mine.length || !events.length)) addEdge(g, own, rm, 'project', undefined, PULL);
  if (!own || mine.length < events.length) addEdge(g, bus, rm, 'project', undefined, PULL);
}

/**
 * A command's from [...] read (spec 002 Q6): its owner reads the read model directly when it owns it too, else through
 * the read model's owner.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(1)
 * - Cyclomatic Complexity (CC): 4 measured; target <= 8
 * - Branch Coverage: 75% measured; target >= 90%, below target
 * - CRAP Score: 4.3 measured; threshold <= 10
 * - Caching: none
 */
function readThroughOwner(g, e, { split, api, at, readOwner }) {
  const rm = at(e.to);
  const reader = split.owner(e.command) ?? api;
  const owner = readOwner.get(rm);
  if (!owner || owner === reader) return addEdge(g, reader, rm, 'read');
  addEdge(g, reader, owner, 'read');
  addEdge(g, owner, rm, 'read');
}

/**
 * The owner of a policy that records events (spec 002 Conventions, N2): the services that record the same events, else
 * the one that records its trigger, else the Core Service.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(v · r + S) where v = the policy's events, r = services recording each, S = services
 * - Cyclomatic Complexity (CC): 4 measured; target <= 8
 * - Branch Coverage: 85.7% measured; target >= 90%, below target
 * - CRAP Score: 4.0 measured; threshold <= 10
 * - Caching: none
 */
function policyOwners(e, { split, services }) {
  const by = [...new Set(e.events.flatMap(split.recordedBy))];
  if (by.length) return by;
  const trigger = e.trigger ? split.recordedBy(e.trigger) : [];
  return trigger.length ? trigger : services.filter((s) => s === 'b:svc-core');
}

/**
 * Lays a draft onto a split design: its services and stores, its nodes, then each draft edge drawn to the services that own it.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(model · r + E + S · N + U · S) where S = services, r = recorders per event, U = events only policies record
 * - Cyclomatic Complexity (CC): 21 measured, its callbacks at most 3; target <= 8, over target
 * - Branch Coverage: 95% measured; target >= 90%
 * - CRAP Score: 21.1 measured; threshold <= 10, over threshold
 * - Caching: edgesOf caches the draft's edges
 */
function applyMicroDraft(g, draft, groupings, scaling) {
  const api = apis(g)[0].id;
  const bus = one(g, 'bus')?.id;
  const commanded = splitServices(g, draft, groupings, scaling);
  const services = backends(g).map((b) => b.id);
  // An event no command records is recorded by the owners of the policies that record it (spec 002 N2).
  const byPolicy = new Map();
  for (const e of edgesOf(draft)) if (e.rel === 'append' && e.from !== '@api') for (const ev of e.events || []) if (!commanded.recordedBy(ev).length) byPolicy.set(ev, policyOwners(e, { split: commanded, services }));
  const split = { ...commanded, recordedBy: (ev) => { const by = commanded.recordedBy(ev); return by.length ? by : byPolicy.get(ev) ?? []; } };
  // The first store a service owns, looked up once per service (spec 005).
  const storeOf = new Map();
  for (const s of stores(g)) for (const o of s.owners) if (!storeOf.has(o)) storeOf.set(o, s.id);
  const storeId = (svc) => storeOf.get(svc);
  // Each event is listed by the store of the service that records it; one nothing records, by the bus (spec 002
  // FR-009), or without a bus by no store (spec 009 B12).
  for (const ev of draft.storeRefs) {
    const by = split.recordedBy(ev);
    if (by.length) for (const s of by) addNode(g, { id: storeId(s), sourceRefs: [ev] });
    else if (bus) addNode(g, { id: bus, sourceRefs: [ev] });
  }
  // A declared service that owns commands is drawn once, as that microservice, not also as a caller of the gateway.
  const standsFor = new Map(draft.nodes.filter((n) => n.role === 'service' && split.unitOf(n.label)).map((n) => [n.key, split.unitOf(n.label)]));
  for (const n of draft.nodes) {
    if (standsFor.has(n.key)) addNode(g, { id: standsFor.get(n.key), sourceRefs: n.refs });
    else addNode(g, { id: n.key, role: n.role, kind: n.kind, label: n.label, sourceRefs: n.refs });
  }
  for (const grp of draft.groups) g.groups.push({ id: grp.key, kind: 'boundary', label: grp.label, sourceRefs: [grp.label] });
  const at = (k) => (k === '@api' ? api : standsFor.get(k) ?? k);
  // The services that write their store for the gateway's commands: the Core Service only when it records something (N3).
  const writers = services.filter((s) => s !== 'b:svc-core' || split.coreRecords);
  const m = { api, bus, split, services, storeId, standsFor, at, writers, readOwner: readModelOwners(draft, split, services) };
  for (const e of edgesOf(draft)) drawMicroEdge(g, e, m);
  dropUnwrittenRelays(g);
  // When every sender turned out to be the owner, nobody in the model calls the gateway: the stand-in Client does.
  const callers = new Set(g.nodes.filter((n) => n.role === 'actor' || n.role === 'service').map((n) => n.id));
  if (standsFor.size && !g.edges.some((e) => e.to === api && callers.has(e.from))) {
    addNode(g, { id: 'b:client', role: 'client', kind: 'client', label: 'Client' });
    addEdge(g, 'b:client', api, 'request');
  }
}

/**
 * Lays a style-neutral eventline draft onto the baseline. Service groupings and per-service instance counts
 * (`scaling`, keyed by service key) only shape microservices. An import is what the design works with, so the
 * baseline's stand-in Client gives way to the model's own actors and services.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(N + E + model) for a monolith, a split design adds the cost of applyMicroDraft
 * - Cyclomatic Complexity (CC): 19 measured, its callbacks at most 3; target <= 8, over target
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 19.0 measured; threshold <= 10, over threshold
 * - Caching: edgesOf caches the draft's edges
 */
export function applyDraft(g, draft, { groupings = [], scaling = {} } = {}) {
  dropNode(g, 'b:client');
  if (isMicro(g)) return applyMicroDraft(g, draft, groupings, scaling);
  const api = apis(g)[0].id;
  const store = one(g, 'store').id;
  const bus = one(g, 'bus')?.id;
  const at = (k) => (k === '@api' ? api : k === '@store' ? store : k);
  // Events live where they travel: the event store when event-sourced, otherwise the bus (eda) or the store.
  (bus ? one(g, 'bus') : one(g, 'store')).sourceRefs.push(...draft.storeRefs);
  apis(g)[0].sourceRefs.push(...draft.apiRefs);
  for (const n of draft.nodes) addNode(g, { id: n.key, role: n.role, kind: n.kind, label: n.label, sourceRefs: n.refs });
  for (const grp of draft.groups) g.groups.push({ id: grp.key, kind: 'boundary', label: grp.label, sourceRefs: [grp.label] });
  // In eda, events reach subscribers from the event log (event-sourced) or the bus (state).
  const eventSource = g.mode === 'eda' ? (bus || store) : null;
  for (const e of edgesOf(draft)) {
    if (e.rel === 'trigger') {
      const subscribed = eventSource && e.label !== 'schedule';
      addEdge(g, subscribed ? eventSource : api, at(e.to), e.label, undefined, subscribed);
    } else if (e.rel === 'project') {
      addEdge(g, bus ?? store, at(e.to), 'project', undefined, PULL);
    } else if (e.rel === 'query') {
      addEdge(g, api, at(queried(e)), 'query');
    } else {
      addEdge(g, at(e.from), at(e.to), RELATIONS[g.persistence][e.rel] ?? e.label);
    }
  }
}
import { edgesOf } from './draft.js';

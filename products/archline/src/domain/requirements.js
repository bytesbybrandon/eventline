// Requirement catalogue: each entry is a smart constructor for its params, a summary and a pure rule on the graph.
// The entry tier (role 'api') is the API in a monolith and the API gateway in microservices; backends(g) are the nodes
// that touch a store (the API, or each microservice). Store infrastructure (cache, replicas, burst queue) is added once
// per store and used by every backend that writes to it (storeOwners), so services sharing a store share it too.
import { ok, fail } from './result.js';
import { addNode, addEdge, apis, one, node, dropEdges, dropNode, dropping, edgesBy, label, apiLabel, byRole, storeOwners, scoped, setInstances, relation, PULL } from './graph.js';

const num = (v) => Number(v);

/**
 * Everything outside (clients, actors) now enters through the load balancer, keeping its labels.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(N + E)
 * - Cyclomatic Complexity (CC): 2 counted; target <= 8
 * - Branch Coverage: 100% lcov; target >= 90%
 * - CRAP Score: 2.0 counted from these; threshold <= 10
 * - Caching: none
 */
function ensureLoadBalancer(g) {
  addNode(g, { id: 'r:lb', role: 'lb', kind: 'lb', label: 'Load Balancer' });
  const api = new Set(apis(g).map((a) => a.id));
  const entering = g.edges.filter((e) => node(g, e.from)?.kind === 'client' && api.has(e.to));
  const gone = new Set(entering);
  dropEdges(g, (e) => gone.has(e));
  for (const e of entering) addEdge(g, e.from, 'r:lb', e.label);
}

/**
 * Sets the entry-tier replica count; replicas copy every edge of replica 1 so earlier rules stay applied.
 * In microservices every service that follows traffic runs the same number of instances, shown as "×n" on the
 * service; a service with a fixed count in the document keeps it.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(a·(N + E)), a = API replicas (at most 10)
 * - Cyclomatic Complexity (CC): 13 counted; target <= 8
 * - Branch Coverage: 93% lcov; target >= 90%
 * - CRAP Score: 13.1 counted from these; threshold <= 10
 * - Caching: none
 */
function scaleApi(g, count) {
  // Several entry instances always sit behind the load balancer (Q1).
  if (Math.max(1, count) > 1) ensureLoadBalancer(g);
  const [first, ...rest] = apis(g);
  for (const r of rest) dropNode(g, r.id);
  const n = Math.max(1, count);
  for (let i = 2; i <= n; i++) addNode(g, { ...first, id: `b:api-${i}`, replica: i });
  const base = apiLabel(g);
  for (const a of apis(g)) a.label = n > 1 ? `${base} ${a.replica}` : base;
  for (const s of byRole(g, 'microservice')) if (!s.fixed) setInstances(s, n);
  if (one(g, 'lb')) addEdge(g, 'r:lb', first.id, 'route');
  const template = g.edges.filter((e) => e.from === first.id || e.to === first.id);
  for (const a of apis(g).slice(1)) {
    for (const e of template) addEdge(g, e.from === first.id ? a.id : e.from, e.to === first.id ? a.id : e.to, e.label, { pull: e.pull });
  }
}

function ensureZones(g, zones) {
  const have = g.groups.filter((x) => x.kind === 'zone').length;
  for (let i = have + 1; i <= zones; i++) g.groups.push({ id: `r:zone-${i}`, kind: 'zone', label: `Zone ${i}` });
  if (apis(g).length < zones) scaleApi(g, zones);
  for (const { store } of storeOwners(g)) {
    const replica = scoped(g, store, 'r:db-replica', 'DB Replica');
    addNode(g, { id: replica.id, role: 'db-replica', kind: store.kind, label: replica.label });
    addEdge(g, store.id, replica.id, 'replicate');
  }
}

const at = (m, id) => m.get(id) || [];

/**
 * Each store's owner queries of a read model, in edge order, found in one pass.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(N + E)
 * - Cyclomatic Complexity (CC): 8 counted; target <= 8
 * - Branch Coverage: 100% lcov; target >= 90%
 * - CRAP Score: 8.0 counted from these; threshold <= 10
 * - Caching: stores of each owner in a Map
 */
function readModelQueries(g, owned) {
  const queriesOf = new Map(owned.map(({ store }) => [store, []]));
  const storesOf = new Map();
  for (const { store, owners } of owned) for (const o of owners) storesOf.set(o.id, [...at(storesOf, o.id), store]);
  for (const e of g.edges) if (e.label === 'query' && node(g, e.to)?.role === 'read-model') for (const s of at(storesOf, e.from)) queriesOf.get(s).push(e);
  return queriesOf;
}

const readReplica = (g, store) => scoped(g, store, 'r:read-replica', 'Read Replica');

/**
 * A read replica of the store, fed by it.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(1)
 * - Cyclomatic Complexity (CC): 1 counted; target <= 8
 * - Branch Coverage: 100% lcov; target >= 90%
 * - CRAP Score: 1.0 counted from these; threshold <= 10
 * - Caching: none
 */
function addReadReplica(g, store) {
  const replica = readReplica(g, store);
  addNode(g, { id: replica.id, role: 'read-replica', kind: store.kind, label: replica.label });
  addEdge(g, store.id, replica.id, 'replicate');
  return replica;
}

/**
 * With read models: owners query a cache that the read models fill, and when read heavy the read models project from
 * a replica instead of the store. A store none of whose read models is queried gets no cache.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(q + f + e), q = queries, f = fills, e = edges from the store
 * - Cyclomatic Complexity (CC): 7 counted; target <= 8
 * - Branch Coverage: 100% lcov; target >= 90%
 * - CRAP Score: 7.0 counted from these; threshold <= 10
 * - Caching: none
 */
function cacheReadModels({ g, drop, from, to, readHeavy }, store, queries) {
  const cache = scoped(g, store, 'r:cache', 'Cache');
  const filled = at(to, cache.id).filter((e) => e.label === 'fill');
  if (!queries.length && !filled.length) return;
  addNode(g, { id: cache.id, role: 'cache', kind: 'cache', label: cache.label });
  for (const e of queries) {
    drop(e);
    addEdge(g, e.from, cache.id, 'query');
    addEdge(g, e.to, cache.id, 'fill');
  }
  if (!readHeavy) return;
  const replica = addReadReplica(g, store);
  const rms = new Set([...queries.map((e) => e.to), ...filled.map((e) => e.from)]);
  const projections = at(from, store.id).filter((x) => rms.has(x.to));
  for (const x of projections) drop(x);
  for (const x of projections) addEdge(g, replica.id, x.to, x.label, PULL);
}

/**
 * Cache-aside for one owner of the store: it reads and fills the cache, and on a miss reads the replica when there is
 * one, else the store; its writes still go to the store. An owner that neither queries nor writes the store is left
 * alone.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(e), e = edges from the owner
 * - Cyclomatic Complexity (CC): 6 counted (its edge test 3); target <= 8
 * - Branch Coverage: 100% lcov; target >= 90%
 * - CRAP Score: 6.0 counted from these; threshold <= 10
 * - Caching: none
 */
function rewireOwner({ g, drop, write, from }, o, store, cache, replica) {
  const touched = at(from, o.id).filter((e) => e.to === store.id && ['query', write, `${write}, read on miss`].includes(e.label));
  if (!touched.length) return;
  const writes = touched.some((e) => e.label !== 'query');
  for (const e of touched) drop(e);
  addEdge(g, o.id, cache.id, 'read, fill');
  if (replica) {
    if (writes) addEdge(g, o.id, store.id, write);
    addEdge(g, o.id, replica.id, 'read on miss');
  } else addEdge(g, o.id, store.id, writes ? `${write}, read on miss` : 'read on miss');
}

/**
 * Without read models: a cache beside the store, a replica when read heavy, and every owner rewired to cache-aside.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(o·e), o = owners of the store, e = edges per owner
 * - Cyclomatic Complexity (CC): 4 counted; target <= 8
 * - Branch Coverage: 100% lcov; target >= 90%
 * - CRAP Score: 4.0 counted from these; threshold <= 10
 * - Caching: none
 */
function cacheAside(ctx, store, owners) {
  const { g, readHeavy } = ctx;
  const cache = scoped(g, store, 'r:cache', 'Cache');
  addNode(g, { id: cache.id, role: 'cache', kind: 'cache', label: cache.label });
  if (readHeavy) addReadReplica(g, store);
  const replica = readReplica(g, store);
  const present = node(g, replica.id) ? replica : undefined;
  for (const o of owners) rewireOwner(ctx, o, store, cache, present);
}

export const REQUIREMENTS = {
  'architecture-users-grown': {
    hint: 'Why: traffic outgrew one node. Adds LB + service replicas.',
    example: { from_rps: 20, to_rps: 800 },
    params(p) {
      const from = num(p.from_rps ?? 0), to = num(p.to_rps ?? 0);
      return to > 0 && from >= 0 && to >= from ? ok({ from_rps: from, to_rps: to }) : fail('requirement-params-invalid', 'to_rps >= from_rps >= 0 and to_rps > 0 required', { params: p });
    },
    summary: (p) => `Scale for traffic ${p.from_rps}->${p.to_rps} rps (load balancer + replicas).`,
    apply(g, p) {
      const to = p.to_rps;
      ensureLoadBalancer(g);
      scaleApi(g, to <= 100 ? 1 : to <= 500 ? 2 : to <= 2000 ? 3 : Math.min(10, Math.ceil(to / 700)));
    },
  },
  'architecture-latency-increased': {
    hint: 'Why: reads slow. Adds cache; optional read replica when read_heavy.',
    example: { p95_ms: 900, read_heavy: true },
    params(p) {
      const p95 = num(p.p95_ms ?? 0);
      return p95 > 0 ? ok({ p95_ms: p95, read_heavy: Boolean(p.read_heavy) }) : fail('requirement-params-invalid', 'p95_ms > 0 required', { params: p });
    },
    summary: (p) => `Cut read latency (p95 ${p.p95_ms}ms) with cache${p.read_heavy ? ' + read replica' : ''}.`,
/**
 * Cuts read latency per store with a cache, and with a read replica when read heavy.
 * Spec 004: with read models, owners query a cache the read models fill (as in the Dyad workbench); with none
 * anywhere, cache-aside: read the cache, and on a miss the store or, when read heavy, its replica.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(N + E): edges grouped once, dropped in one pass
 * - Cyclomatic Complexity (CC): 2 counted (its per-store callback 3); target <= 8
 * - Branch Coverage: 100% lcov; target >= 90%
 * - CRAP Score: 2.0 counted from these; threshold <= 10
 * - Caching: edges by from and to, queries by store
 */
    apply(g, p) {
      const anyReadModels = g.nodes.some((n) => n.role === 'read-model');
      const owned = storeOwners(g);
      const queriesOf = anyReadModels && readModelQueries(g, owned);
      const ctx = { g, write: relation(g, 'append'), from: edgesBy(g, 'from'), to: edgesBy(g, 'to'), readHeavy: p.read_heavy };
      dropping(g, (drop) => {
        for (const { store, owners } of owned) {
          if (anyReadModels) cacheReadModels({ ...ctx, drop }, store, queriesOf.get(store));
          else cacheAside({ ...ctx, drop }, store, owners);
        }
      });
    },
  },
  'architecture-faulttolerance-required': {
    hint: 'Why: survive zone loss. Adds zones + replica/failover shape.',
    example: { zones: 2 },
    params(p) {
      const zones = num(p.zones ?? 0);
      return Number.isInteger(zones) && zones >= 2 ? ok({ zones }) : fail('requirement-params-invalid', 'zones >= 2 required', { params: p });
    },
    summary: (p) => `Add fault tolerance across ${p.zones} zones.`,
    apply(g, p) {
      g.groups = g.groups.filter((x) => x.kind !== 'zone');
      ensureZones(g, p.zones);
    },
  },
  'architecture-availabilitytarget-set': {
    hint: 'Why: tighten SLO. Adds redundancy/health checks by nines.',
    example: { nines: 99.99 },
    params(p) {
      const nines = num(p.nines ?? 0);
      return [99.9, 99.99, 99.999].includes(nines) ? ok({ nines }) : fail('requirement-params-invalid', 'nines must be one of 99.9, 99.99, 99.999', { params: p });
    },
    summary: (p) => `Harden for ${p.nines}% availability.`,
    apply(g, p) {
      addNode(g, { id: 'r:health', role: 'health', kind: 'ops', label: 'Health Checks / Failover', meta: { nines: p.nines } });
      const health = one(g, 'health');
      health.meta = { ...health.meta, nines: Math.max(health.meta?.nines ?? 0, p.nines) };
      if (p.nines >= 99.99) { ensureLoadBalancer(g); scaleApi(g, Math.max(2, apis(g).length)); }
      if (p.nines >= 99.999) ensureZones(g, Math.max(2, g.groups.filter((x) => x.kind === 'zone').length));
    },
  },
  'architecture-trafficburst-detected': {
    hint: 'Why: spike protection. Adds queue + worker + autoscaling.',
    example: { multiplier: 10, duration_min: 15 },
    params(p) {
      const multiplier = num(p.multiplier ?? 0), duration = num(p.duration_min ?? 0);
      return multiplier > 1 && duration > 0 ? ok({ multiplier, duration_min: duration }) : fail('requirement-params-invalid', 'multiplier > 1 and duration_min > 0 required', { params: p });
    },
    summary: (p) => `Absorb ${p.multiplier}x burst for ${p.duration_min} min with queue + worker + autoscaling.`,
/**
 * Absorbs a burst per store with a queue and one consumer, and autoscales the entry tier and the services.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(N + E): edges grouped once, dropped in one pass
 * - Cyclomatic Complexity (CC): 3 counted (apply), 8 (its per-store body); target <= 8
 * - Branch Coverage: 83% lcov; target >= 90%
 * - CRAP Score: 3.0 (apply), 8.3 (per-store body) counted from these; threshold <= 10
 * - Caching: edges by to
 */
    apply(g, p) {
      // Per store: every writer enqueues, one consumer dequeues and writes the store, and writers stop writing it directly.
      // shortcut: queues every write; arch.ops will mark which commands may be queued (an ack SLO).
      const write = relation(g, 'append');
      const into = edgesBy(g, 'to');
      dropping(g, (drop) => {
        for (const { store } of storeOwners(g)) {
          if (!store) continue;
          const isWrite = (e) => e.label === write || e.label === `${write}, read on miss`;
          const writes = (into.get(store.id) || []).filter((e) => isWrite(e) && node(g, e.from)?.role !== 'burst-consumer');
          if (!writes.length) continue;
          const queue = scoped(g, store, 'r:queue', label(g.mode, 'queue'));
          const consumer = scoped(g, store, 'r:worker', label(g.mode, 'worker'));
          const writers = writes.map((e) => node(g, e.from));
          addNode(g, { id: queue.id, role: 'queue', kind: 'queue', label: queue.label });
          addNode(g, { id: consumer.id, role: 'burst-consumer', kind: 'worker', label: consumer.label, sourceRefs: writers.map((w) => w.baseLabel || w.label) });
          for (const e of writes) drop(e);
          for (const w of writers) addEdge(g, w.id, queue.id, 'enqueue');
          // A merged cache-aside edge keeps its read half.
          for (const e of writes.filter((x) => x.label !== write)) addEdge(g, e.from, store.id, 'read on miss');
          addEdge(g, queue.id, consumer.id, 'dequeue', PULL);
          addEdge(g, consumer.id, store.id, write);
        }
      });
      // Autoscaling acts on the entry tier and every service that follows traffic, never on a fixed count.
      const targets = [...apis(g), ...byRole(g, 'microservice').filter((s) => !s.fixed)];
      if (!targets.length) return;
      addNode(g, { id: 'r:autoscaling', role: 'autoscaling', kind: 'ops', label: 'Autoscaling', meta: { multiplier: p.multiplier, duration_min: p.duration_min } });
      for (const t of targets) addEdge(g, 'r:autoscaling', t.id, 'scale');
    },
  },
};

export const requirementNames = () => Object.keys(REQUIREMENTS);

// Requirement catalogue: each entry is a smart constructor for its params, a summary and a pure rule on the graph.
// The entry tier (role 'api') is the API in a monolith and the API gateway in microservices; backends(g) are the nodes
// that touch a store (the API, or each microservice). Store infrastructure (cache, replicas, burst queue) is added once
// per store and used by every backend that writes to it (storeOwners), so services sharing a store share it too.
import { ok, fail } from './result.js';
import { addNode, addEdge, apis, one, dropEdges, label, apiLabel, byRole, storeOwners, scoped, setInstances } from './graph.js';

const num = (v) => Number(v);

const isApi = (g, id) => apis(g).some((a) => a.id === id);
const isOutside = (g, id) => g.nodes.find((n) => n.id === id)?.kind === 'client';

// Everything outside (clients, actors) now enters through the load balancer, keeping its labels.
function ensureLoadBalancer(g) {
  addNode(g, { id: 'r:lb', role: 'lb', kind: 'lb', label: 'Load Balancer' });
  const entering = g.edges.filter((e) => isOutside(g, e.from) && isApi(g, e.to));
  dropEdges(g, (e) => entering.includes(e));
  for (const e of entering) addEdge(g, e.from, 'r:lb', e.label);
}

// Sets the entry-tier replica count; replicas copy every edge of replica 1 so earlier rules stay applied.
// In microservices every service that follows traffic runs the same number of instances, shown as "×n" on the
// service; a service with a fixed count in the document keeps it.
function scaleApi(g, count) {
  const [first, ...rest] = apis(g);
  for (const r of rest) { g.nodes = g.nodes.filter((n) => n.id !== r.id); dropEdges(g, (e) => e.from === r.id || e.to === r.id); }
  const n = Math.max(1, count);
  for (let i = 2; i <= n; i++) addNode(g, { ...first, id: `b:api-${i}`, replica: i });
  const base = apiLabel(g);
  for (const a of apis(g)) a.label = n > 1 ? `${base} ${a.replica}` : base;
  for (const s of byRole(g, 'microservice')) if (!s.fixed) setInstances(s, n);
  if (one(g, 'lb')) addEdge(g, 'r:lb', first.id, 'route');
  const template = g.edges.filter((e) => e.from === first.id || e.to === first.id);
  for (const a of apis(g).slice(1)) {
    for (const e of template) addEdge(g, e.from === first.id ? a.id : e.from, e.to === first.id ? a.id : e.to, e.label);
  }
}

function ensureZones(g, zones) {
  const have = g.groups.filter((x) => x.kind === 'zone').length;
  for (let i = have + 1; i <= zones; i++) g.groups.push({ id: `r:zone-${i}`, kind: 'zone', label: `Zone ${i}` });
  if (apis(g).length < zones) scaleApi(g, zones);
  for (const { store } of storeOwners(g)) {
    const replica = scoped(g, store, 'r:db-replica', 'DB Replica');
    addNode(g, { id: replica.id, role: 'db-replica', kind: 'database', label: replica.label });
    addEdge(g, store.id, replica.id, 'replicate');
  }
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
    apply(g, p) {
      // One cache in front of each store, read by every backend that writes to that store.
      // Per owner, in the same order as before groupings existed; addNode/addEdge skip what is already there.
      for (const { store, owners } of storeOwners(g)) {
        const cache = scoped(g, store, 'r:cache', 'Cache');
        const replica = scoped(g, store, 'r:read-replica', 'Read Replica');
        for (const a of owners) {
          addNode(g, { id: cache.id, role: 'cache', kind: 'cache', label: cache.label });
          dropEdges(g, (e) => e.from === a.id && e.to === store.id);
          addEdge(g, a.id, cache.id, 'read');
          addEdge(g, a.id, store.id, 'write');
          addEdge(g, cache.id, store.id, 'miss/fill');
          if (p.read_heavy) {
            addNode(g, { id: replica.id, role: 'read-replica', kind: 'database', label: replica.label });
            addEdge(g, store.id, replica.id, 'replicate');
            addEdge(g, cache.id, replica.id, 'read');
          }
        }
      }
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
    apply(g, p) {
      // One queue and worker per store, buffering the writes of every backend that writes to it.
      for (const { store, owners } of storeOwners(g)) {
        const queue = scoped(g, store, 'r:queue', label(g.mode, 'queue'));
        const worker = scoped(g, store, 'r:worker', label(g.mode, 'worker'));
        for (const a of owners) {
          addNode(g, { id: queue.id, role: 'queue', kind: 'queue', label: queue.label });
          addNode(g, { id: worker.id, role: 'burst-worker', kind: 'worker', label: worker.label });
          addEdge(g, a.id, queue.id, 'enqueue');
          addEdge(g, queue.id, worker.id, 'dequeue');
          addEdge(g, worker.id, store.id, 'write');
        }
      }
      addNode(g, { id: 'r:autoscaling', role: 'autoscaling', kind: 'ops', label: 'Autoscaling', meta: { multiplier: p.multiplier, duration_min: p.duration_min } });
    },
  },
};

export const requirementNames = () => Object.keys(REQUIREMENTS);

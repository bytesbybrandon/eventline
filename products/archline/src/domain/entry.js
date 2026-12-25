// How many instances take the traffic and what spreads it over them, and the copies that keep the design running when a
// zone is lost. The entry tier (role 'api') is the API in a monolith and the API gateway in split topologies.
import { addNode, addEdge, addScaled, apis, one, dropEdges, apiLabel, byRole, storeOwners, scoped, setInstances, addGroup, nodeOf } from './graph.js';

/**
 * Whether the node with this id is a client outside the system.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(1), from the index
 * - Cyclomatic Complexity (CC): 2 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 2.0 measured; threshold <= 10
 * - Caching: the graph index
 */
const isOutside = (g, id) => nodeOf(g, id)?.kind === 'client';

/**
 * A serverless gateway, or an API that runs as a function, is scaled by the platform: no replicas, no load balancer.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(N), apis(g) filters the nodes
 * - Cyclomatic Complexity (CC): 2 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 2.0 measured; threshold <= 10
 * - Caching: none
 */
export const managedEntry = (g) => g.topology === 'serverless' || apis(g)[0].compute === 'functions';

/**
 * Everything outside (clients, actors) now enters through the load balancer, keeping its labels.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(N + E)
 * - Cyclomatic Complexity (CC): 3 measured, its callbacks at most 2; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 3.0 measured; threshold <= 10
 * - Caching: none
 */
export function ensureLoadBalancer(g) {
  if (managedEntry(g)) return;
  addNode(g, { id: 'r:lb', role: 'lb', kind: 'lb', label: 'Load Balancer' });
  const entry = new Set(apis(g).map((a) => a.id));
  const entering = g.edges.filter((e) => isOutside(g, e.from) && entry.has(e.to));
  const moved = new Set(entering);
  dropEdges(g, (e) => moved.has(e));
  for (const e of entering) addEdge(g, e.from, 'r:lb', e.label);
}

/**
 * Runs at least `count` instances of the entry tier and of every service, raising only what is lower. Every tier is
 * one node that shows its count as "×n" (spec 012); one with a fixed count in the document keeps it, and functions and
 * a managed entry have no count.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(N), filters over the nodes
 * - Cyclomatic Complexity (CC): 5 measured, its callbacks at most 2; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 5.0 measured; threshold <= 10
 * - Caching: none
 */
export function scaleApi(g, count) {
  const [entry] = apis(g);
  entry.baseLabel ??= apiLabel(g);
  const scaled = [...(managedEntry(g) ? [] : [entry]), ...byRole(g, 'microservice').filter((s) => !s.fixed && s.compute !== 'functions')];
  for (const n of scaled) if ((n.instances ?? 1) < count) setInstances(n, count, Math.max(count, n.ceiling ?? 1));
  if (one(g, 'lb')) addEdge(g, 'r:lb', entry.id, 'route');
}

/**
 * A second copy of a read model, or of the store it is placed on. It has the id that sizing and `replicas:` use, so a
 * read model that already has copies gets no more.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(1)
 * - Cyclomatic Complexity (CC): 2 measured; target <= 8
 * - Branch Coverage: 50% measured; target >= 90%, below target
 * - CRAP Score: 2.5 measured; threshold <= 10
 * - Caching: the graph index
 */
function copyReadModel(g, rm, placedIn) {
  const placed = placedIn.get(rm.id);
  const holder = placed ? nodeOf(g, placed) : rm;
  const id = `${holder.id}/replicas`;
  if (nodeOf(g, id)) return;
  addScaled(g, { id, role: 'read-store-replica', kind: 'database', label: `${holder.label} Replica` }, 1);
  addEdge(g, holder.id, id, 'replicate');
}

/**
 * The zones, and a copy of all data outside the first one.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(z + N + E) where z = zones
 * - Cyclomatic Complexity (CC): 8 measured; target <= 8
 * - Branch Coverage: 77.8% measured; target >= 90%, below target
 * - CRAP Score: 8.7 measured; threshold <= 10
 * - Caching: none
 */
export function addZones(g, zones) {
  for (let i = 1; i <= zones; i++) addGroup(g, { id: `r:zone-${i}`, kind: 'zone', label: `Zone ${i}` });
  for (const { store } of storeOwners(g)) {
    if (store.replicas) continue; // the replicas its `primary` line asks for can sit in the other zones
    const replica = scoped(g, store, 'r:db-replica', 'DB Replica');
    addScaled(g, { id: replica.id, role: 'db-replica', kind: 'database', label: replica.label }, 1);
    addEdge(g, store.id, replica.id, 'replicate');
  }
  // Where each read model is stored, found in one pass (spec 005); the copies add only replicate edges.
  const placedIn = new Map();
  for (const e of g.edges) if (e.label === 'stored in' && !placedIn.has(e.from)) placedIn.set(e.from, e.to);
  for (const rm of byRole(g, 'read-model')) copyReadModel(g, rm, placedIn);
}

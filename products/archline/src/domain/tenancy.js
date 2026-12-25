// How the data of different tenants is kept apart: in shared stores, in a store per tenant, or shared with dedicated
// stores for some tenants. Sharding shared stores by tenant is data.js's; this adds what the other two need.
import { addNode, addEdge, addScaled, backends, byRole, stores } from './graph.js';

export const TENANCIES = ['shared', 'per-tenant', 'hybrid'];

/**
 * The field shared stores are sharded by unless they say otherwise; null when tenants don't share stores.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(1)
 * - Cyclomatic Complexity (CC): 3 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 3.0 measured; threshold <= 10
 * - Caching: none
 */
export const tenantShard = (tenancy) => (tenancy && tenancy.model !== 'per-tenant' ? tenancy.field : null);

const KIND_WORDS = { 'event-store': 'event store', database: 'database' };

/**
 * A dedicated copy of a store and of its replicas, connected to everything the original is.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(E + p · N) where p = the store's replicas, a find over nodes per replica
 * - Cyclomatic Complexity (CC): 7 measured, its callbacks at most 2; target <= 8
 * - Branch Coverage: 71.4% measured; target >= 90%, below target
 * - CRAP Score: 8.1 measured; threshold <= 10
 * - Caching: none
 */
function addDedicated(g, store, names) {
  const copies = new Map();
  const count = Math.max(1, names.length);
  const copy = (node, detail) => {
    const id = `${node.id}/dedicated`;
    copies.set(node.id, id);
    // One copy per dedicated tenant, labelled from the original's name so its count isn't repeated (spec 012 D6).
    addScaled(g, { ...node, id, label: `Dedicated ${node.baseLabel ?? node.label}`, detail }, (node.instances ?? 1) * count);
  };
  const replicas = g.edges.filter((e) => e.from === store.id && e.label === 'replicate').map((e) => g.nodes.find((n) => n.id === e.to));
  copy({ ...store, role: `dedicated-${store.role}` }, `dedicated · ${names.join(', ') || 'some tenants'}`);
  for (const r of replicas) copy(r, 'dedicated replica');
  for (const e of g.edges.filter((x) => copies.has(x.from) || copies.has(x.to))) {
    addEdge(g, copies.get(e.from) ?? e.from, copies.get(e.to) ?? e.to, e.label, e.calls, e.pull);
  }
}

/**
 * Runs after the zones, so dedicated stores get the replicas the shared ones were given.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(N + T · (E + p · N)) when hybrid, T = stores and read stores, p = replicas per store, O(N) otherwise
 * - Cyclomatic Complexity (CC): 8 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 8.0 measured; threshold <= 10
 * - Caching: none
 */
export function applyTenancy(g, { tenancy }) {
  if (!tenancy || tenancy.model === 'shared') return;
  const all = [...stores(g), ...byRole(g, 'read-store')];
  if (tenancy.model === 'per-tenant') for (const s of all) s.detail = `per tenant · ${s.detail ?? KIND_WORDS[s.kind]}`;
  else for (const s of all) addDedicated(g, s, tenancy.dedicated);
  // With more than one place to look, something has to say which store holds a tenant.
  addNode(g, { id: 't:catalog', role: 'tenant-catalog', kind: 'database', label: 'Tenant Catalog', detail: `${tenancy.field} → store` });
  for (const b of backends(g)) addEdge(g, b.id, 't:catalog', 'find store');
}

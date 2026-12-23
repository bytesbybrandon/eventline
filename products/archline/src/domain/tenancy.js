// How the data of different tenants is kept apart: in shared stores, in a store per tenant, or shared with dedicated
// stores for some tenants. Sharding shared stores by tenant is data.js's; this adds what the other two need.
import { addNode, addEdge, backends, byRole, stores } from './graph.js';

export const TENANCIES = ['shared', 'per-tenant', 'hybrid'];

/** The field shared stores are sharded by unless they say otherwise; null when tenants don't share stores. */
export const tenantShard = (tenancy) => (tenancy && tenancy.model !== 'per-tenant' ? tenancy.field : null);

const KIND_WORDS = { 'event-store': 'event store', database: 'database' };

// A dedicated copy of a store and of its replicas, connected to everything the original is.
function addDedicated(g, store, names) {
  const copies = new Map();
  const count = Math.max(1, names.length);
  const copy = (node, detail) => {
    const id = `${node.id}/dedicated`;
    copies.set(node.id, id);
    addNode(g, { ...node, id, label: `Dedicated ${node.label}`, detail, ...(node.count ? { count: node.count * count } : {}) });
  };
  const replicas = g.edges.filter((e) => e.from === store.id && e.label === 'replicate').map((e) => g.nodes.find((n) => n.id === e.to));
  copy({ ...store, role: `dedicated-${store.role}` }, `dedicated · ${names.join(', ') || 'some tenants'}`);
  for (const r of replicas) copy({ ...r, count: r.count ?? 1 }, 'dedicated replica');
  for (const e of g.edges.filter((x) => copies.has(x.from) || copies.has(x.to))) {
    addEdge(g, copies.get(e.from) ?? e.from, copies.get(e.to) ?? e.to, e.label, e.calls, e.pull);
  }
}

// Runs after the zones, so dedicated stores get the replicas the shared ones were given.
export function applyTenancy(g, { tenancy }) {
  if (!tenancy || tenancy.model === 'shared') return;
  const all = [...stores(g), ...byRole(g, 'read-store')];
  if (tenancy.model === 'per-tenant') for (const s of all) s.detail = `per tenant · ${s.detail ?? KIND_WORDS[s.kind]}`;
  else for (const s of all) addDedicated(g, s, tenancy.dedicated);
  // With more than one place to look, something has to say which store holds a tenant.
  addNode(g, { id: 't:catalog', role: 'tenant-catalog', kind: 'database', label: 'Tenant Catalog', detail: `${tenancy.field} → store` });
  for (const b of backends(g)) addEdge(g, b.id, 't:catalog', 'find store');
}

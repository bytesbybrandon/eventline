// Architecture graph: nodes carry a role; rules find nodes by role, never by parsing ids.
// Ids are deterministic keys (same facts -> same ids) so layout positions survive replay.

// Three independent style axes: how components talk (mode), what the store keeps (persistence),
// and how the backend is split (topology).
export const MODES = ['eda', 'request-response'];
export const PERSISTENCES = ['event-sourced', 'state'];
export const TOPOLOGIES = ['monolith', 'microservices'];

// The persistence a version 2 document implied by its mode (eda was always event-sourced).
export const persistenceForMode = (mode) => (mode === 'eda' ? 'event-sourced' : 'state');

const LABELS = {
  eda: { api: 'API Server', queue: 'Queue', worker: 'Worker' },
  'request-response': { api: 'Service API', queue: 'Job Queue', worker: 'Background Job' },
};

const STORES = {
  'event-sourced': { kind: 'event-store', label: 'Event Store' },
  state: { kind: 'database', label: 'Database' },
};

// How a draft relation reads for each persistence. Anything not listed keeps its draft label.
const RELATIONS = {
  'event-sourced': { append: 'append', project: 'project' },
  state: { append: 'write', project: 'read' },
};

export const label = (mode, role) => LABELS[mode][role];

export const isMicro = (g) => g.topology === 'microservices';

// The entry tier (role 'api'): the API itself in a monolith, the API gateway in microservices.
export const apiLabel = (g) => (isMicro(g) ? 'API Gateway' : label(g.mode, 'api'));

// Event-driven over a state store needs a broker: the store keeps rows, the bus carries the events.
export const usesBus = (g) => g.mode === 'eda' && g.persistence === 'state';

export function emptyGraph(mode, persistence = persistenceForMode(mode), topology = 'monolith') {
  return { mode, persistence, topology, nodes: [], edges: [], groups: [] };
}

export function addNode(g, node) {
  const ex = g.nodes.find((n) => n.id === node.id);
  if (!ex) { g.nodes.push({ sourceRefs: [], ...node, sourceRefs: [...(node.sourceRefs || [])] }); return; }
  ex.sourceRefs = [...new Set([...ex.sourceRefs, ...(node.sourceRefs || [])])];
  if (node.kind === 'service' && ex.kind !== 'service') { ex.kind = 'service'; ex.role = node.role; }
}

export function addEdge(g, from, to, lbl) {
  const id = `${from}>${to}:${lbl}`;
  if (!g.edges.some((e) => e.id === id)) g.edges.push({ id, from, to, label: lbl });
}

export const byRole = (g, role) => g.nodes.filter((n) => n.role === role);
export const one = (g, role) => g.nodes.find((n) => n.role === role);
export const apis = (g) => byRole(g, 'api').sort((a, b) => a.replica - b.replica);
export const dropEdges = (g, pred) => { g.edges = g.edges.filter((e) => !pred(e)); };
export const dropNode = (g, id) => { g.nodes = g.nodes.filter((n) => n.id !== id); dropEdges(g, (e) => e.from === id || e.to === id); };

// The nodes that do the work and touch a store: the API in a monolith, each microservice otherwise.
export const backends = (g) => (isMicro(g) ? byRole(g, 'microservice') : apis(g));

// How services can be grouped by a document override: onto one store, or into one deployable (which has one store).
export const SHARES = ['store', 'deployment'];

// Every store (role 'store'): the one shared store in a monolith; in microservices one per service, or one per
// store-sharing grouping. A microservice store lists the services that write to it in `owners`.
export const stores = (g) => byRole(g, 'store');
export const storeOf = (g, backend) => (isMicro(g) ? stores(g).find((s) => s.owners.includes(backend.id)) : one(g, 'store'));

// Each store with the backends that write to it: the API replicas in a monolith, its owning services otherwise.
export const storeOwners = (g) => (isMicro(g)
  ? stores(g).map((store) => ({ store, owners: backends(g).filter((b) => store.owners.includes(b.id)) }))
  : [{ store: one(g, 'store'), owners: backends(g) }]);

// Ids and labels for per-store infrastructure added by requirement rules: unchanged in a monolith, one per store otherwise.
export const scoped = (g, store, id, lbl) => (isMicro(g) ? { id: `${store.scope}/${id}`, label: `${store.short} ${lbl}` } : { id, label: lbl });

// Transactional outbox: with a bus, writers never publish directly (a dual write). The change and an outbox row are
// written in one transaction, and a relay per store (polling or CDC, left open) reads the outbox and publishes.
function addOutboxRelay(g, store) {
  const bus = one(g, 'bus');
  if (!bus) return;
  const relay = scoped(g, store, 'b:outbox-relay', 'Outbox Relay');
  addNode(g, { id: relay.id, role: 'outbox-relay', kind: 'relay', label: relay.label });
  addEdge(g, store.id, relay.id, 'read outbox');
  addEdge(g, relay.id, bus.id, 'publish');
}

// The most instances a service can be given by hand.
export const MAX_INSTANCES = 20;

// How many instances a microservice runs, shown as "×n" on its label.
export function setInstances(service, n) {
  service.instances = n;
  service.label = n > 1 ? `${service.baseLabel} ×${n}` : service.baseLabel;
}

// A microservice behind the gateway. Its store is its own unless a grouping shares one: `store` names it.
// `instances` is a fixed count set in the document; without one the service follows traffic (see scaleApi).
function addMicroservice(g, { id, name, routes, sourceRefs = [], store = { id: `${id}/store`, short: name, scope: id }, instances }) {
  const kind = STORES[g.persistence];
  addNode(g, { id, role: 'microservice', kind: 'service', label: `${name} Service`, baseLabel: `${name} Service`, short: name, sourceRefs, fixed: instances !== undefined });
  setInstances(g.nodes.find((n) => n.id === id), instances ?? 1);
  addNode(g, { id: store.id, role: 'store', kind: kind.kind, label: `${store.short} ${kind.label}`, short: store.short, scope: store.scope, owners: [] });
  const node = g.nodes.find((n) => n.id === store.id);
  node.owners.push(id);
  addEdge(g, apis(g)[0].id, id, routes.length ? routes.join(', ') : 'route');
  addEdge(g, id, store.id, 'query');
  addOutboxRelay(g, node);
}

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
    addEdge(g, 'b:api-1', 'b:store', 'query');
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

// The deployable units: each service on its own, except that a 'deployment' grouping merges its members into one
// unit (keyed `og:<grouping id>`) where its first member was.
function deployableUnits(services, groupings) {
  const into = new Map(groupings.filter((gr) => gr.share === 'deployment').flatMap((gr) => gr.services.map((k) => [k, gr])));
  const units = [];
  for (const s of services) {
    const gr = into.get(s.key);
    const own = { key: s.key, label: s.label, refs: [s.label, ...(s.boundaries || []), ...s.commands], commands: s.commands, events: s.events };
    if (!gr) { units.push(own); continue; }
    if (gr.services[0] !== s.key) continue;
    const parts = services.filter((p) => gr.services.includes(p.key));
    units.push({
      key: `og:${gr.id}`,
      label: gr.label,
      refs: parts.flatMap((p) => [p.label, ...(p.boundaries || []), ...p.commands]),
      commands: parts.flatMap((p) => p.commands),
      events: [...new Set(parts.flatMap((p) => p.events))],
    });
  }
  return units;
}

// Microservices: one service per eventline context (else per boundary), each with its own store, owning its commands
// and the events they record. Document groupings can put services on one store or deploy them as one service.
// Commands outside any service (and drafts imported before services existed) stay in the Core Service.
function splitServices(g, draft, groupings, scaling) {
  const services = draft.services || [];
  const core = 'b:svc-core';
  if (!services.length) {
    one(g, 'microservice').sourceRefs.push(...draft.apiRefs);
    return { owner: () => core, eventOwners: () => [core] };
  }
  const owned = new Set(services.flatMap((s) => [s.label, ...(s.boundaries || []), ...s.commands]));
  const loose = draft.apiRefs.filter((r) => !owned.has(r));
  if (draft.unboundCommands?.length) one(g, 'microservice').sourceRefs.push(...loose);
  else { dropNode(g, `${core}/b:outbox-relay`); dropNode(g, `${core}/store`); dropNode(g, core); apis(g)[0].sourceRefs.push(...loose); }
  const active = activeGroupings(services, groupings);
  const units = deployableUnits(services, active);
  const sharing = new Map(active.filter((gr) => gr.share === 'store').flatMap((gr) => gr.services.map((k) => [k, gr])));
  for (const u of units) {
    const gr = sharing.get(u.key);
    const store = gr ? { id: `og:${gr.id}/store`, short: gr.label, scope: `og:${gr.id}` } : undefined;
    addMicroservice(g, { id: u.key, name: u.label, routes: u.commands, sourceRefs: u.refs, store, instances: scaling[u.key] });
  }
  const byCommand = new Map(units.flatMap((u) => u.commands.map((c) => [c, u.key])));
  const byEvent = new Map();
  for (const u of units) for (const ev of u.events) byEvent.set(ev, [...(byEvent.get(ev) || []), u.key]);
  const hasCore = g.nodes.some((n) => n.id === core);
  return { owner: (cmd) => byCommand.get(cmd) ?? (hasCore ? core : null), eventOwners: (ev) => byEvent.get(ev) ?? [] };
}

function applyMicroDraft(g, draft, groupings, scaling) {
  const api = apis(g)[0].id;
  const bus = one(g, 'bus')?.id;
  const split = splitServices(g, draft, groupings, scaling);
  const services = backends(g).map((b) => b.id);
  const storeId = (svc) => stores(g).find((s) => s.owners.includes(svc)).id;
  // The services that record an event; every service when no one records it (an event the model assumes).
  const recorders = (ev) => { const o = split.eventOwners(ev); return o.length ? o : services; };
  if (bus) one(g, 'bus').sourceRefs.push(...draft.storeRefs);
  else for (const ev of draft.storeRefs) for (const s of recorders(ev)) addNode(g, { id: storeId(s), sourceRefs: [ev] });
  for (const n of draft.nodes) addNode(g, { id: n.key, role: n.role, kind: n.kind, label: n.label, sourceRefs: n.refs });
  for (const grp of draft.groups) g.groups.push({ id: grp.key, kind: 'boundary', label: grp.label, sourceRefs: [grp.label] });
  const at = (k) => (k === '@api' ? api : k);
  // A worker whose command has a known owner calls that service directly, so it needs no generic invoke via the gateway.
  const direct = new Set(draft.edges.filter((e) => e.rel === 'call' && split.owner(e.label)).map((e) => e.from));
  for (const e of draft.edges) {
    if (e.rel === 'trigger' && e.label === 'schedule') {
      addEdge(g, api, at(e.to), e.label);
    } else if (e.rel === 'trigger') {
      // eda: subscribers hear from the bus or from the event stores that record the event. Otherwise the recording service calls.
      if (g.mode === 'eda') for (const from of bus ? [bus] : recorders(e.label).map(storeId)) addEdge(g, from, at(e.to), e.label);
      else for (const from of recorders(e.label)) addEdge(g, from, at(e.to), e.label);
    } else if (e.rel === 'project') {
      if (bus) addEdge(g, bus, at(e.to), 'project');
      else {
        const from = e.events ? [...new Set(e.events.flatMap(recorders))] : services;
        for (const s of from) addEdge(g, storeId(s), at(e.to), RELATIONS[g.persistence].project);
      }
    } else if (e.rel === 'append') {
      // Each service writes only its own store; the gateway never touches a store.
      for (const s of services) addEdge(g, s, storeId(s), RELATIONS[g.persistence].append);
    } else if (e.rel === 'call') {
      addEdge(g, at(e.from), split.owner(e.label) ?? api, e.label);
    } else if (e.rel === 'invoke' && direct.has(e.from)) {
      continue;
    } else {
      addEdge(g, at(e.from), at(e.to), RELATIONS[g.persistence][e.rel] ?? e.label);
    }
  }
}

// Lays a style-neutral eventline draft onto the baseline. Service groupings and per-service instance counts
// (`scaling`, keyed by service key) only shape microservices. An import is what the design works with, so the
// baseline's stand-in Client gives way to the model's own actors and services.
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
  for (const e of draft.edges) {
    if (e.rel === 'trigger') {
      addEdge(g, eventSource && e.label !== 'schedule' ? eventSource : api, at(e.to), e.label);
    } else if (e.rel === 'project' && bus) {
      addEdge(g, bus, at(e.to), 'project');
    } else {
      addEdge(g, at(e.from), at(e.to), RELATIONS[g.persistence][e.rel] ?? e.label);
    }
  }
}

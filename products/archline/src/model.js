export const BASELINE = Object.freeze({
  version: 1,
  mode: 'eda',
  nodes: [
    { id: 'client', kind: 'client', label: 'Client', sourceRefs: [] },
    { id: 'api-server', kind: 'service', label: 'API Server', sourceRefs: [] },
    { id: 'database', kind: 'database', label: 'Database', sourceRefs: [] },
  ],
  edges: [
    { id: 'e-client-api', from: 'client', to: 'api-server', label: 'request' },
    { id: 'e-api-db', from: 'api-server', to: 'database', label: 'query' },
  ],
  groups: [],
  events: [],
  sources: [],
});

export function createBaseline() {
  return structuredClone(BASELINE);
}

function clone(state) {
  return structuredClone(state);
}

function ensureNode(state, node) {
  if (!state.nodes.find((n) => n.id === node.id)) state.nodes.push(node);
}

function ensureEdge(state, edge) {
  if (!state.edges.find((e) => e.id === edge.id)) state.edges.push(edge);
}

function removeNode(state, id) {
  state.nodes = state.nodes.filter((n) => n.id !== id);
  state.edges = state.edges.filter((e) => e.from !== id && e.to !== id);
}

function findStore(state) {
  return state.nodes.find((x) => x.id === 'database' || x.id === 'event-store' || x.kind === 'database' || x.kind === 'event-store');
}
function storeId(state) { return findStore(state)?.id || 'database'; }

function scaleService(state, { fromKind = 'service', baseId = 'api-server', count, labelPrefix = 'API Server' }) {
  const n = Math.max(1, Number(count) || 1);
  // normalize to base node
  const existing = state.nodes.filter((x) => x.kind === fromKind && x.id.startsWith(baseId));
  const template = existing[0] || state.nodes.find((x) => x.id === baseId);
  if (!template) return;
  // remove old replicas except base
  for (const node of existing) {
    if (node.id !== baseId) removeNode(state, node.id);
  }
  // ensure base
  ensureNode(state, { ...template, id: baseId, label: `${labelPrefix} 1` });
  // create replicas
  for (let i = 2; i <= n; i++) {
    ensureNode(state, { ...template, id: `${baseId}-${i}`, label: `${labelPrefix} ${i}` });
  }
  // reconnect edges from any lb/client to services, and services to db
  const targets = state.nodes.filter((x) => x.kind === fromKind && x.id.startsWith(baseId)).map((x) => x.id);
  const sources = state.nodes.filter((x) => x.kind === 'lb' || x.kind === 'client').map((x) => x.id);
  const db = findStore(state);
  // remove edges between sources/old services and services/db
  state.edges = state.edges.filter((e) => {
    const fromIsSource = sources.includes(e.from);
    const toIsService = targets.includes(e.to) || e.to.startsWith(baseId);
    const fromIsService = e.from.startsWith(baseId);
    const toIsDb = db && e.to === db.id;
    if (fromIsSource && toIsService) return false;
    if (fromIsService && toIsDb) return false;
    return true;
  });
  for (const s of sources) {
    for (const t of targets) ensureEdge(state, { id: `e-${s}-${t}`, from: s, to: t, label: 'route' });
  }
  if (db) for (const t of targets) ensureEdge(state, { id: `e-${t}-${db.id}`, from: t, to: db.id, label: 'query' });
}

function ruleUsersGrown(state, params) {
  const to = Number(params.to_rps ?? 0);
  const from = Number(params.from_rps ?? 0);
  if (!(to > 0) || !(from >= 0) || to < from) throw new Error('invalid params: to_rps >= from_rps >= 0 and to_rps > 0 required');
  const replicas = to <= 100 ? 1 : to <= 500 ? 2 : to <= 2000 ? 3 : Math.min(10, Math.ceil(to / 700));
  ensureNode(state, { id: 'load-balancer', kind: 'lb', label: 'Load Balancer', sourceRefs: [] });
  // connect client -> lb
  state.edges = state.edges.filter((e) => !(e.from === 'client' && e.to.startsWith('api-server')));
  ensureEdge(state, { id: 'e-client-lb', from: 'client', to: 'load-balancer', label: 'request' });
  scaleService(state, { count: replicas });
}

function ruleLatencyIncreased(state, params) {
  const p95 = Number(params.p95_ms ?? 0);
  if (!(p95 > 0)) throw new Error('invalid params: p95_ms > 0 required');
  ensureNode(state, { id: 'cache', kind: 'cache', label: 'Cache', sourceRefs: [] });
  const services = state.nodes.filter((n) => n.kind === 'service' && n.id.startsWith('api-server'));
  const sid = storeId(state);
  for (const svc of services) {
    state.edges = state.edges.filter((e) => !(e.from === svc.id && e.to === sid));
    ensureEdge(state, { id: `e-${svc.id}-cache`, from: svc.id, to: 'cache', label: 'read' });
    ensureEdge(state, { id: `e-${svc.id}-${sid}`, from: svc.id, to: sid, label: 'write' });
  }
  ensureEdge(state, { id: `e-cache-${sid}`, from: 'cache', to: sid, label: 'miss/fill' });
  if (params.read_heavy) {
    const sid = storeId(state);
    ensureNode(state, { id: 'read-replica', kind: 'database', label: 'Read Replica', sourceRefs: [] });
    ensureEdge(state, { id: `e-${sid}-read-replica`, from: sid, to: 'read-replica', label: 'replicate' });
    ensureEdge(state, { id: 'e-cache-read-replica', from: 'cache', to: 'read-replica', label: 'read' });
  }
}

function ruleFaultToleranceRequired(state, params) {
  const zones = Number(params.zones ?? 0);
  if (!(zones >= 2)) throw new Error('invalid params: zones >= 2 required');
  state.groups = state.groups.filter((g) => g.kind !== 'zone');
  for (let i = 1; i <= zones; i++) state.groups.push({ id: `zone-${i}`, kind: 'zone', label: `Zone ${i}` });
  // duplicate service per zone if only 1 exists
  const services = state.nodes.filter((n) => n.kind === 'service' && n.id.startsWith('api-server'));
  if (services.length < zones) scaleService(state, { count: zones });
  const sid = storeId(state);
  ensureNode(state, { id: 'db-replica', kind: 'database', label: 'DB Replica', sourceRefs: [] });
  ensureEdge(state, { id: `e-${sid}-db-replica`, from: sid, to: 'db-replica', label: 'replicate' });
}

function ruleAvailabilityTargetSet(state, params) {
  const nines = Number(params.nines ?? 0);
  const allowed = [99.9, 99.99, 99.999];
  if (!allowed.includes(nines)) throw new Error('invalid params: nines must be one of 99.9, 99.99, 99.999');
  ensureNode(state, { id: 'health-checks', kind: 'ops', label: 'Health Checks / Failover', sourceRefs: [], meta: { nines } });
  if (nines >= 99.99) {
    ensureNode(state, { id: 'load-balancer', kind: 'lb', label: 'Load Balancer', sourceRefs: [] });
    ensureEdge(state, { id: 'e-client-lb', from: 'client', to: 'load-balancer', label: 'request' });
    scaleService(state, { count: Math.max(2, state.nodes.filter((n)=>n.kind==='service'&&n.id.startsWith('api-server')).length) });
  }
  if (nines >= 99.999) {
    ruleFaultToleranceRequired(state, { zones: 2 });
  }
}

function ruleTrafficBurstDetected(state, params) {
  const multiplier = Number(params.multiplier ?? 0);
  const duration = Number(params.duration_min ?? 0);
  if (!(multiplier > 1) || !(duration > 0)) throw new Error('invalid params: multiplier > 1 and duration_min > 0 required');
  ensureNode(state, { id: 'queue', kind: 'queue', label: 'Queue', sourceRefs: [] });
  ensureNode(state, { id: 'worker', kind: 'worker', label: 'Worker', sourceRefs: [] });
  ensureNode(state, { id: 'autoscaling', kind: 'ops', label: 'Autoscaling', sourceRefs: [], meta: { multiplier, duration_min: duration } });
  const services = state.nodes.filter((n) => n.kind === 'service' && n.id.startsWith('api-server'));
  for (const svc of services) ensureEdge(state, { id: `e-${svc.id}-queue`, from: svc.id, to: 'queue', label: 'enqueue' });
  ensureEdge(state, { id: 'e-queue-worker', from: 'queue', to: 'worker', label: 'dequeue' });
  ensureEdge(state, { id: `e-worker-${storeId(state)}`, from: 'worker', to: storeId(state), label: 'write' });
}

const RULES = {
  'architecture-users-grown': ruleUsersGrown,
  'architecture-latency-increased': ruleLatencyIncreased,
  'architecture-fault-tolerance-required': ruleFaultToleranceRequired,
  'architecture-availability-target-set': ruleAvailabilityTargetSet,
  'architecture-traffic-burst-detected': ruleTrafficBurstDetected,
};

export function supportedRequirementEvents() {
  return Object.keys(RULES);
}

function summarize(name, params) {
  switch (name) {
    case 'architecture-users-grown': return `Scale for traffic ${params.from_rps}->${params.to_rps} rps (load balancer + replicas).`;
    case 'architecture-latency-increased': return `Cut read latency (p95 ${params.p95_ms}ms) with cache${params.read_heavy ? ' + read replica' : ''}.`;
    case 'architecture-fault-tolerance-required': return `Add fault tolerance across ${params.zones} zones.`;
    case 'architecture-availability-target-set': return `Harden for ${params.nines}% availability.`;
    case 'architecture-traffic-burst-detected': return `Absorb ${params.multiplier}x burst for ${params.duration_min} min with queue + worker + autoscaling.`;
    default: return `Applied ${name}.`;
  }
}

function diffState(before, after) {
  const bN = new Set(before.nodes.map((n)=>n.id)); const aN = new Set(after.nodes.map((n)=>n.id));
  const bE = new Set(before.edges.map((e)=>e.id)); const aE = new Set(after.edges.map((e)=>e.id));
  const bG = new Set((before.groups||[]).map((g)=>g.id)); const aG = new Set((after.groups||[]).map((g)=>g.id));
  return {
    nodesAdded: after.nodes.filter((n)=>!bN.has(n.id)).map((n)=>n.label),
    nodesRemoved: before.nodes.filter((n)=>!aN.has(n.id)).map((n)=>n.label),
    edgesAdded: after.edges.filter((e)=>!bE.has(e.id)).length,
    edgesRemoved: before.edges.filter((e)=>!aE.has(e.id)).length,
    groupsAdded: (after.groups||[]).filter((g)=>!bG.has(g.id)).map((g)=>g.label),
  };
}

export function metrics(state) {
  const services = state.nodes.filter((n)=>n.kind==='service' && n.id.startsWith('api-server')).length;
  const hasCache = state.nodes.some((n)=>n.kind==='cache');
  const hasQueue = state.nodes.some((n)=>n.kind==='queue');
  const zones = (state.groups||[]).filter((g)=>g.kind==='zone').length;
  const replicas = state.nodes.filter((n)=>n.kind==='database' && n.id!=='database' && n.id!=='event-store').length;
  let targetRps = 20; let p95 = null; let availability = 99.9; let burst = null;
  for (const e of state.events) {
    const p = e.event.params || {}; const n = e.event.name;
    if (n==='architecture-users-grown') targetRps = Math.max(targetRps, Number(p.to_rps||targetRps));
    if (n==='architecture-latency-increased') p95 = Number(p.p95_ms||p95);
    if (n==='architecture-availability-target-set') availability = Math.max(availability, Number(p.nines||availability));
    if (n==='architecture-fault-tolerance-required') { /* zones counted */ }
    if (n==='architecture-traffic-burst-detected') burst = `${p.multiplier}x/${p.duration_min}m`;
  }
  return { targetRps, p95BudgetMs: p95, availability, zones, services, replicas, hasCache, hasQueue, burst, components: state.nodes.length };
}

export function reduce(state, event) {
  if (!event || typeof event.name !== 'string') throw new Error('invalid event: name required');
  const rule = RULES[event.name];
  if (!rule) throw new Error(`unknown requirement event: ${event.name}`);
  const next = clone(state);
  rule(next, event.params || {});
  const rec = {
    event: {
      id: event.id || `evt-${next.events.length + 1}`,
      name: event.name,
      params: event.params || {},
      at: event.at || '1970-01-01T00:00:00.000Z',
    },
  };
  rec.summary = summarize(event.name, event.params || {});
  rec.changes = diffState(state, next);
  next.events.push(rec);
  return next;
}

export function replay(initialState, events) {
  return events.reduce((s, e) => reduce(s, e), clone(initialState));
}

export function setMode(input, mode) {
  const state = clone(input);
  state.mode = mode;
  const eda = mode === 'eda';

  // single canonical store node (database <-> event-store)
  const db = state.nodes.find((n) => n.id === 'database');
  const es = state.nodes.find((n) => n.id === 'event-store');
  if (eda) {
    if (db && !es) {
      db.id = 'event-store'; db.kind = 'event-store'; db.label = 'Event Store';
      state.edges = state.edges.map((e) => ({...e, from: e.from==='database'?'event-store':e.from, to: e.to==='database'?'event-store':e.to, id: e.id.replaceAll('database','event-store')}));
    } else if (db && es) {
      es.sourceRefs = [...new Set([...(es.sourceRefs||[]), ...(db.sourceRefs||[])])];
      state.nodes = state.nodes.filter((n) => n.id !== 'database');
      state.edges = state.edges.map((e) => ({...e, from: e.from==='database'?'event-store':e.from, to: e.to==='database'?'event-store':e.to, id: e.id.replaceAll('database','event-store')}));
    } else if (es) { es.kind='event-store'; es.label='Event Store'; }
  } else {
    if (es && !db) {
      es.id = 'database'; es.kind = 'database'; es.label = 'Database';
      state.edges = state.edges.map((e) => ({...e, from: e.from==='event-store'?'database':e.from, to: e.to==='event-store'?'database':e.to, id: e.id.replaceAll('event-store','database')}));
    } else if (es && db) {
      db.sourceRefs = [...new Set([...(db.sourceRefs||[]), ...(es.sourceRefs||[])])];
      state.nodes = state.nodes.filter((n) => n.id !== 'event-store');
      state.edges = state.edges.map((e) => ({...e, from: e.from==='event-store'?'database':e.from, to: e.to==='event-store'?'database':e.to, id: e.id.replaceAll('event-store','database')}));
    } else if (db) { db.kind='database'; db.label='Database'; }
  }
  // dedupe edges by id
  const seen = new Set(); state.edges = state.edges.filter((e)=>{ if(seen.has(e.id)) return false; seen.add(e.id); return true; });

  // relabel service/queue/worker nodes
  const remap = eda
    ? { 'Service API':'API Server', 'Job Queue':'Queue', 'Background Job':'Worker', 'Data Store':'Event Store', 'Database':'Event Store' }
    : { 'API Server':'Service API', 'Queue':'Job Queue', 'Worker':'Background Job', 'Event Store':'Database', 'Data Store':'Database' };
  state.nodes = state.nodes.map((n) => ({...n, label: remap[n.label] || n.label}));

  // mode-specific edge semantics
  if (!eda) {
    state.edges = state.edges.map((e) => {
      if (e.from === 'database' && e.label === 'project') return { ...e, label: 'read' };
      if (e.to === 'database' && e.label === 'append') return { ...e, label: 'write' };
      if (e.from === 'database' && e.to.startsWith('policy-')) return { ...e, from:'api-server', label:'schedule', id:`e-api-server-${e.to}` };
      return e;
    });
    const seen2 = new Set(); state.edges = state.edges.filter((e)=>{ if(seen2.has(e.id)) return false; seen2.add(e.id); return true; });
  } else {
    state.edges = state.edges.map((e) => {
      if (e.from === 'event-store' && e.to.startsWith('view-') && e.label === 'read') return { ...e, label: 'project' };
      if (e.to === 'event-store' && e.label === 'write') return { ...e, label: 'append' };
      if (e.from === 'api-server' && e.to.startsWith('policy-') && e.label === 'schedule') return { ...e, from:'event-store', label:(state.nodes.find(n=>n.id===e.to)?.sourceRefs?.[0]||'trigger'), id:`e-event-store-${e.to}` };
      return e;
    });
    const seen2 = new Set(); state.edges = state.edges.filter((e)=>{ if(seen2.has(e.id)) return false; seen2.add(e.id); return true; });
  }
  return state;
}

import { createBaseline } from './model.js';

function slug(s) {
  return String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'node';
}

function pushNode(state, node) {
  const ex = state.nodes.find((n) => n.id === node.id);
  if (!ex) { state.nodes.push(node); return; }
  ex.sourceRefs = [...new Set([...(ex.sourceRefs || []), ...(node.sourceRefs || [])])];
  if (node.kind === 'service' && ex.kind !== 'service') ex.kind = 'service';
  if (node.label && !ex.label) ex.label = node.label;
}
function pushEdge(state, edge) {
  if (!state.edges.find((e) => e.id === edge.id)) state.edges.push(edge);
}

function normalizeDsl(dsl) {
  // compatibility: older eventline-axi parsers accept `view` not `readmodel`
  return String(dsl).replace(/^(\s*)readmodel\b/gm, '$1view');
}

function ensureStore(state, apiId) {
  const db = state.nodes.find((n) => n.id === 'database');
  if (db) {
    state.nodes = state.nodes.filter((n) => n.id !== 'database');
    state.edges = state.edges.map((e) => ({
      ...e,
      from: e.from === 'database' ? 'event-store' : e.from,
      to: e.to === 'database' ? 'event-store' : e.to,
      id: e.id.replaceAll('database', 'event-store'),
    }));
    pushNode(state, { id: 'event-store', kind: 'event-store', label: 'Event Store', sourceRefs: [...(db.sourceRefs || [])] });
  }
  pushNode(state, { id: 'event-store', kind: 'event-store', label: 'Event Store', sourceRefs: [] });
  pushEdge(state, { id: `e-${apiId}-event-store`, from: apiId, to: 'event-store', label: 'append' });
  return state.nodes.find((n) => n.id === 'event-store');
}

export function importEventlineDsl(dsl, opts = {}) {
  if (typeof opts.parse !== 'function') throw new Error('opts.parse(dsl) required');
  const model = opts.parse(normalizeDsl(dsl));
  return importEventlineModel(model, opts);
}

export function importEventlineModel(model, opts = {}) {
  const state = opts.base ? structuredClone(opts.base) : createBaseline();
  state.sources = state.sources || [];
  state.sources.push({ kind: 'eventline', name: opts.name || model.system?.name || 'eventline-model' });
  const eda = (opts.mode || state.mode || 'eda') === 'eda';

  const apiId = 'api-server';
  pushNode(state, { id: 'client', kind: 'client', label: 'Client', sourceRefs: [] });
  pushNode(state, { id: apiId, kind: 'service', label: 'API Server', sourceRefs: [] });
  if (!eda) pushNode(state, { id: 'database', kind: 'database', label: 'Database', sourceRefs: [] });

  const declaredServices = new Set((model.services || []).map((s) => String(s.name).toLowerCase()));
  const declaredActors = new Set((model.actors || []).map((a) => String(a.name).toLowerCase()));

  function ensureParticipant(name, fallbackKind = 'client') {
    if (!name) return null;
    const k = String(name).toLowerCase();
    if (declaredServices.has(k)) {
      const id = `svc-${slug(name)}`;
      pushNode(state, { id, kind: 'service', label: name, sourceRefs: [name] });
      return id;
    }
    if (declaredActors.has(k) || fallbackKind === 'client') {
      const id = `actor-${slug(name)}`;
      pushNode(state, { id, kind: 'client', label: name, sourceRefs: [name] });
      return id;
    }
    const id = `svc-${slug(name)}`;
    pushNode(state, { id, kind: 'service', label: name, sourceRefs: [name] });
    return id;
  }

  for (const svc of model.services || []) {
    pushNode(state, { id: `svc-${slug(svc.name)}`, kind: 'service', label: svc.name, sourceRefs: [svc.name] });
  }
  for (const actor of model.actors || []) {
    const id = `actor-${slug(actor.name)}`;
    pushNode(state, { id, kind: 'client', label: actor.name, sourceRefs: [actor.name] });
    pushEdge(state, { id: `e-${id}-${apiId}`, from: id, to: apiId, label: 'command' });
  }

  for (const boundary of model.boundaries || []) {
    const id = `boundary-${slug(boundary.name)}`;
    state.groups = state.groups || [];
    if (!state.groups.find((g) => g.id === id)) state.groups.push({ id, kind: 'boundary', label: boundary.name, sourceRefs: [boundary.name] });
    const api = state.nodes.find((n) => n.id === apiId);
    if (api && !api.sourceRefs.includes(boundary.name)) api.sourceRefs.push(boundary.name);
  }

  for (const cmd of model.commands || []) {
    const api = state.nodes.find((n) => n.id === apiId);
    if (api && !api.sourceRefs.includes(cmd.name)) api.sourceRefs.push(cmd.name);
    if (cmd.actor) {
      const isSvc = declaredServices.has(String(cmd.actor).toLowerCase());
      const actorId = ensureParticipant(cmd.actor, isSvc ? 'service' : 'client');
      pushEdge(state, { id: `e-${actorId}-${apiId}`, from: actorId, to: apiId, label: cmd.name });
    }
  }

  const declaredEvents = [...(model.events?.values?.() || [])];
  if (eda && declaredEvents.length > 0) {
    const store = ensureStore(state, apiId);
    store.sourceRefs = [...new Set([...(store.sourceRefs || []), ...declaredEvents.map((e) => e.name)])];
  }

  for (const view of model.views || []) {
    const id = `view-${slug(view.name)}`;
    pushNode(state, { id, kind: 'read-model', label: view.name, sourceRefs: [view.name] });
    if (eda) {
      ensureStore(state, apiId);
      pushEdge(state, { id: `e-event-store-${id}`, from: 'event-store', to: id, label: 'project' });
    } else {
      pushEdge(state, { id: `e-database-${id}`, from: 'database', to: id, label: 'read' });
    }
    pushEdge(state, { id: `e-${id}-${apiId}`, from: id, to: apiId, label: 'query' });
  }

  for (const policy of model.policies || []) {
    const name = policy.name || policy.trigger?.event || 'policy';
    const trigger = policy.trigger?.event;
    const workers = [...new Set((policy.rules || []).map((r) => r.worker).filter(Boolean))];
    const labels = workers.length ? workers : [name];

    for (const w of labels) {
      const isSvc = declaredServices.has(String(w).toLowerCase());
      const id = isSvc ? `svc-${slug(w)}` : `policy-${slug(w)}`;
      pushNode(state, { id, kind: isSvc ? 'service' : 'worker', label: w, sourceRefs: [w, name].filter(Boolean) });
      if (eda && trigger) {
        const store = ensureStore(state, apiId);
        if (!store.sourceRefs.includes(trigger)) store.sourceRefs.push(trigger);
        pushEdge(state, { id: `e-event-store-${id}-${trigger}`, from: 'event-store', to: id, label: trigger });
      } else {
        pushEdge(state, { id: `e-${apiId}-${id}`, from: apiId, to: id, label: trigger || 'schedule' });
      }
      pushEdge(state, { id: `e-${id}-${apiId}`, from: id, to: apiId, label: 'invoke' });
      const cmd = (policy.rules || []).find((r) => r.worker === w && r.command?.name)?.command?.name;
      if (cmd) pushEdge(state, { id: `e-${id}-cmd-${slug(cmd)}`, from: id, to: apiId, label: cmd });
    }
  }

  return state;
}

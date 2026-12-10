import { createBaseline } from './model.js';

function slug(s) {
  return String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'node';
}

function pushNode(state, node) {
  if (!state.nodes.find((n) => n.id === node.id)) state.nodes.push(node);
}
function pushEdge(state, edge) {
  if (!state.edges.find((e) => e.id === edge.id)) state.edges.push(edge);
}

function normalizeDsl(dsl) {
  // compatibility: older eventline-axi parsers accept `view` not `readmodel`
  return String(dsl).replace(/^(\s*)readmodel\b/gm, '$1view');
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
  pushNode(state, { id: 'database', kind: 'database', label: 'Database', sourceRefs: [] });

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
      const actorId = `actor-${slug(cmd.actor)}`;
      pushNode(state, { id: actorId, kind: 'client', label: cmd.actor, sourceRefs: [cmd.actor] });
      pushEdge(state, { id: `e-${actorId}-${apiId}`, from: actorId, to: apiId, label: cmd.name });
    }
  }

  const declaredEvents = [...(model.events?.values?.() || [])];
  if (eda && declaredEvents.length > 0) {
    // canonical store for EDA
    const db = state.nodes.find((n) => n.id === 'database');
    if (db) { state.nodes = state.nodes.filter((n)=>n.id!=='database'); state.edges = state.edges.map((e)=> ({...e, from:e.from==='database'?'event-store':e.from, to:e.to==='database'?'event-store':e.to})); }
    pushNode(state, { id: 'event-store', kind: 'event-store', label: 'Event Store', sourceRefs: [...(db?.sourceRefs||[]), ...declaredEvents.map((e) => e.name)] });
    const es = state.nodes.find((n)=>n.id==='event-store'); es.sourceRefs=[...new Set([...(es.sourceRefs||[]),...declaredEvents.map(e=>e.name)])];
    pushEdge(state, { id: `e-${apiId}-event-store`, from: apiId, to: 'event-store', label: 'append' });
  }

  for (const view of model.views || []) {
    const id = `view-${slug(view.name)}`;
    pushNode(state, { id, kind: 'read-model', label: view.name, sourceRefs: [view.name] });
    if (eda) {
      const db = state.nodes.find((n) => n.id === 'database');
      if (db) { state.nodes = state.nodes.filter((n)=>n.id!=='database'); state.edges = state.edges.map((e)=> ({...e, from:e.from==='database'?'event-store':e.from, to:e.to==='database'?'event-store':e.to, id:e.id.replace('database','event-store')})); pushNode(state,{id:'event-store',kind:'event-store',label:'Event Store',sourceRefs:[...(db.sourceRefs||[])]}); }
      pushNode(state, { id: 'event-store', kind: 'event-store', label: 'Event Store', sourceRefs: [] });
      pushEdge(state, { id: `e-event-store-${id}`, from: 'event-store', to: id, label: 'project' });
    } else {
      pushEdge(state, { id: `e-database-${id}`, from: 'database', to: id, label: 'read' });
    }
    pushEdge(state, { id: `e-${id}-${apiId}`, from: id, to: apiId, label: 'query' });
  }

  for (const policy of model.policies || []) {
    const name = policy.name || policy.trigger?.event || 'policy';
    const id = `policy-${slug(name)}`;
    pushNode(state, { id, kind: 'worker', label: name, sourceRefs: [name] });
    const trigger = policy.trigger?.event;
    if (eda && trigger) {
      const db = state.nodes.find((n) => n.id === 'database');
      if (db) { state.nodes = state.nodes.filter((n)=>n.id!=='database'); state.edges = state.edges.map((e)=> ({...e, from:e.from==='database'?'event-store':e.from, to:e.to==='database'?'event-store':e.to, id:e.id.replace('database','event-store')})); pushNode(state,{id:'event-store',kind:'event-store',label:'Event Store',sourceRefs:[...(db.sourceRefs||[])]}); }
      pushNode(state, { id: 'event-store', kind: 'event-store', label: 'Event Store', sourceRefs: [] });
      const store = state.nodes.find((n) => n.id === 'event-store');
      if (store && !store.sourceRefs.includes(trigger)) store.sourceRefs.push(trigger);
      pushEdge(state, { id: `e-event-store-${id}`, from: 'event-store', to: id, label: trigger });
    } else if (!eda) {
      pushEdge(state, { id: `e-${apiId}-${id}`, from: apiId, to: id, label: trigger || 'schedule' });
    }
    pushEdge(state, { id: `e-${id}-${apiId}`, from: id, to: apiId, label: 'invoke' });
  }

  return state;
}

// Architecture graph: nodes carry a role; rules find nodes by role, never by parsing ids.
// Ids are deterministic keys (same facts -> same ids) so layout positions survive replay.

export const MODES = ['eda', 'request-response'];

const LABELS = {
  eda: { api: 'API Server', store: 'Event Store', queue: 'Queue', worker: 'Worker' },
  'request-response': { api: 'Service API', store: 'Database', queue: 'Job Queue', worker: 'Background Job' },
};

// How a draft relation reads in each mode. null drops the edge in that mode.
const RELATIONS = {
  eda: { append: 'append', project: 'project' },
  'request-response': { append: 'write', project: 'read' },
};

export const label = (mode, role) => LABELS[mode][role];

export function emptyGraph(mode) {
  return { mode, nodes: [], edges: [], groups: [] };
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

export function baseline(mode) {
  const g = emptyGraph(mode);
  addNode(g, { id: 'b:client', role: 'client', kind: 'client', label: 'Client' });
  addNode(g, { id: 'b:api-1', role: 'api', kind: 'service', label: label(mode, 'api'), replica: 1 });
  addNode(g, { id: 'b:store', role: 'store', kind: mode === 'eda' ? 'event-store' : 'database', label: label(mode, 'store') });
  addEdge(g, 'b:client', 'b:api-1', 'request');
  addEdge(g, 'b:api-1', 'b:store', 'query');
  return g;
}

// Lays a mode-neutral eventline draft onto the baseline.
export function applyDraft(g, draft) {
  const api = apis(g)[0].id;
  const store = one(g, 'store').id;
  const at = (k) => (k === '@api' ? api : k === '@store' ? store : k);
  one(g, 'store').sourceRefs.push(...draft.storeRefs);
  apis(g)[0].sourceRefs.push(...draft.apiRefs);
  for (const n of draft.nodes) addNode(g, { id: n.key, role: n.role, kind: n.kind, label: n.label, sourceRefs: n.refs });
  for (const grp of draft.groups) g.groups.push({ id: grp.key, kind: 'boundary', label: grp.label, sourceRefs: [grp.label] });
  for (const e of draft.edges) {
    if (e.rel === 'trigger') {
      const fromStore = g.mode === 'eda' && e.label !== 'schedule';
      addEdge(g, fromStore ? store : api, at(e.to), e.label);
    } else {
      addEdge(g, at(e.from), at(e.to), RELATIONS[g.mode][e.rel] ?? e.label);
    }
  }
}

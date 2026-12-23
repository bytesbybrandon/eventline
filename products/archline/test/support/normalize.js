// The recording of one scenario (spec 009 Appendix C): the document facts read from the state's fields, without
// `version` and the model text; the view; the metrics; the timeline without generated `id` and `at`. Keys are sorted.
const sort = (a) => [...a].sort();
const defined = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined));

export function sortKeys(value) {
  if (Array.isArray(value)) return value.map(sortKeys);
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(Object.keys(value).sort().map((k) => [k, sortKeys(value[k])]));
}

function normalizeView(view) {
  const name = new Map(view.nodes.map((n) => [n.id, `${n.kind}:${n.label}`]));
  const node = ({ role, kind, label, instances, ceiling, load, detail }) => JSON.stringify(sortKeys(defined({ role, kind, label, instances, ceiling, load, detail })));
  const edge = (e) => `${name.get(e.from) ?? '?' + e.from} -[${e.label}]${e.pull ? '~>' : '->'} ${name.get(e.to) ?? '?' + e.to}${e.calls || e.guards ? ' ' + JSON.stringify(sortKeys(defined({ calls: e.calls, guards: e.guards }))) : ''}`;
  return {
    mode: view.mode,
    persistence: view.persistence,
    topology: view.topology,
    nodes: sort(view.nodes.map(node)),
    edges: sort(view.edges.map(edge)),
    groups: sort((view.groups || []).map((g) => `${g.kind}:${g.label}`)),
  };
}

function facts(state) {
  const { source, ...draft } = state.draft ?? {};
  return { arch: state.arch, draft: state.draft && { ...draft, source: { kind: source.kind, name: source.name } }, positions: state.positions };
}

// A scenario is a state, or { failed } when its last command was turned down.
export function recordingOf(engine, state) {
  if (state.failed) return { failed: state.failed };
  return sortKeys({
    document: facts(state),
    view: normalizeView(engine.project(state)),
    metrics: engine.metrics(state),
    timeline: state.history.map(({ id, at, ...entry }) => entry),
  });
}

export const record = (engine, docs) => Object.fromEntries(Object.entries(docs).map(([k, doc]) => [k, recordingOf(engine, doc)]));

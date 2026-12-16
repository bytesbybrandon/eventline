// ID-independent view of an ArchState, so goldens survive the switch to opaque IDs.
export function normalize(state) {
  const label = new Map(state.nodes.map((n) => [n.id, `${n.kind}:${n.label}`]));
  const sort = (a) => [...a].sort();
  return {
    mode: state.mode,
    nodes: sort(state.nodes.map((n) => `${n.kind}:${n.label} refs=[${sort(n.sourceRefs || []).join(',')}]${n.meta ? ' meta=' + JSON.stringify(n.meta) : ''}`)),
    edges: sort(state.edges.map((e) => `${label.get(e.from) ?? '?' + e.from} -[${e.label}]-> ${label.get(e.to) ?? '?' + e.to}`)),
    groups: sort((state.groups || []).map((g) => `${g.kind}:${g.label}`)),
    timeline: (state.timeline || []).map((r) => ({ params: r.event.params, summary: r.summary, changes: r.changes && { ...r.changes, nodesAdded: sort(r.changes.nodesAdded), nodesRemoved: sort(r.changes.nodesRemoved) } })),
    sources: state.sources,
  };
}

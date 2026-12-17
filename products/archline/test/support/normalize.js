import { encodeDocument } from '../../src/adapters/document-codec.js';

// A recording: what a scenario produces, with generated ids and times left out. Node ids appear only through labels.
export function normalizeView(view) {
  const label = new Map(view.nodes.map((n) => [n.id, `${n.kind}:${n.label}`]));
  const sort = (a) => [...a].sort();
  return {
    mode: view.mode,
    persistence: view.persistence,
    topology: view.topology,
    nodes: sort(view.nodes.map((n) => `${n.role}/${n.kind}:${n.label} x${n.instances ?? 1} refs=[${sort(n.sourceRefs || []).join(',')}]${n.meta ? ' meta=' + JSON.stringify(n.meta) : ''}`)),
    edges: sort(view.edges.map((e) => `${label.get(e.from) ?? '?' + e.from} -[${e.label}]-> ${label.get(e.to) ?? '?' + e.to}`)),
    groups: sort((view.groups || []).map((g) => `${g.kind}:${g.label}`)),
    timeline: (view.timeline || []).map((r) => ({
      event: r.event.name, params: r.event.params, summary: r.summary,
      changes: r.changes && { ...r.changes, nodesAdded: sort(r.changes.nodesAdded), nodesRemoved: sort(r.changes.nodesRemoved) },
    })),
    sources: view.sources.map((s) => ({ kind: s.kind, name: s.name })),
  };
}

export function normalizeDocument(doc) {
  const saved = JSON.parse(encodeDocument(doc));
  return {
    ...saved,
    draft: saved.draft && { ...saved.draft, source: { kind: saved.draft.source?.kind, name: saved.draft.source?.name } },
    requirements: saved.requirements.map(({ id, at, ...r }) => r),
  };
}

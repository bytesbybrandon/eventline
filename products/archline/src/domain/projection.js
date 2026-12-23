// Read side: the architecture view is a pure fold of the document. Mode, draft and requirements in, graph out.
import { baseline, applyDraft, backends, one, byRole } from './graph.js';
import { REQUIREMENTS } from './requirements.js';

/**
 * What diff needs from the graph before a rule, instead of a deep copy: rules relabel nodes and add edges and groups
 * in place, so labels are copied and the arrays are shallow copies.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(N + E + G)
 * - Cyclomatic Complexity (CC): 1 counted; target <= 8
 * - Branch Coverage: 100% lcov; target >= 90%
 * - CRAP Score: 1.0 counted from these; threshold <= 10
 * - Caching: none
 */
const snapshot = (g) => ({ nodes: g.nodes.map(({ id, label }) => ({ id, label })), edges: [...g.edges], groups: [...g.groups] });

function diff(before, after) {
  const ids = (xs) => new Set(xs.map((x) => x.id));
  const bN = ids(before.nodes), aN = ids(after.nodes), bE = ids(before.edges), aE = ids(after.edges), bG = ids(before.groups);
  return {
    nodesAdded: after.nodes.filter((n) => !bN.has(n.id)).map((n) => n.label),
    nodesRemoved: before.nodes.filter((n) => !aN.has(n.id)).map((n) => n.label),
    edgesAdded: after.edges.filter((e) => !bE.has(e.id)).length,
    edgesRemoved: before.edges.filter((e) => !aE.has(e.id)).length,
    groupsAdded: after.groups.filter((g) => !bG.has(g.id)).map((g) => g.label),
  };
}

/**
 * Projects a document to its architecture view: the baseline, the draft, then each requirement's rule.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(D + R·(N + E)), D = draft size, R = requirements
 * - Cyclomatic Complexity (CC): 4 counted; target <= 8
 * - Branch Coverage: 100% lcov; target >= 90%
 * - CRAP Score: 4.0 counted from these; threshold <= 10
 * - Caching: none
 */
export function project(doc) {
  const g = baseline(doc.mode, doc.persistence, doc.topology);
  if (doc.draft) applyDraft(g, doc.draft, { groupings: doc.groupings, scaling: doc.scaling });
  const timeline = [];
  for (const r of doc.requirements) {
    const before = snapshot(g);
    REQUIREMENTS[r.name].apply(g, r.params);
    timeline.push({ event: r, summary: REQUIREMENTS[r.name].summary(r.params), changes: diff(before, g) });
  }
  return { ...g, timeline, sources: doc.draft ? [doc.draft.source] : [] };
}

export function metrics(doc, view = project(doc)) {
  let targetRps = 20, p95BudgetMs = null, availability = 99.9, burst = null;
  for (const { name, params: p } of doc.requirements) {
    if (name === 'architecture-users-grown') targetRps = Math.max(targetRps, p.to_rps);
    if (name === 'architecture-latency-increased') p95BudgetMs = p.p95_ms;
    if (name === 'architecture-availabilitytarget-set') availability = Math.max(availability, p.nines);
    if (name === 'architecture-trafficburst-detected') burst = `${p.multiplier}x/${p.duration_min}m`;
  }
  return {
    targetRps, p95BudgetMs, availability, burst,
    zones: view.groups.filter((g) => g.kind === 'zone').length,
    // Monolith: API replicas. Microservices: distinct services behind the gateway.
    services: backends(view).length,
    replicas: byRole(view, 'db-replica').length + byRole(view, 'read-replica').length,
    hasCache: Boolean(one(view, 'cache')),
    hasQueue: Boolean(one(view, 'queue')),
    components: view.nodes.length,
  };
}

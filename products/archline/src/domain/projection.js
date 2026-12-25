// Read side: the architecture view is a pure fold of the document. Style, draft and .arch choices in, graph out.
import { baseline, applyDraft, backends, one, byRole } from './graph.js';
import { applyData } from './data.js';
import { applyCompute, computeList, expandFunctions } from './compute.js';
import { applyOps, cachesFor } from './ops.js';
import { applyAvailability } from './availability.js';
import { applyTenancy } from './tenancy.js';
import { applyCdn } from './cdn.js';
import { applyFailure, applyDeadLetter } from './failure.js';
import { applyWorkflows, traceWorkflows } from './flow.js';
import { DEFAULT_LOAD, formatLoad, sumLoad } from './load.js';

/**
 * Projects a document to its architecture view.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(model · l + k + N + E + P · (N + E)) where l = operation lines, k = CDN choices (applyCdn, nodes found through the graph index), P = guarded operations (applyFailure)
 * - Cyclomatic Complexity (CC): 4 counted by hand; target <= 8
 * - Branch Coverage: 100% measured (lcov, 5 of 5 branches); target >= 90%
 * - CRAP Score: 4.0 from these; threshold <= 10
 * - Caching: none
 */
export function project(doc) {
  const g = baseline(doc.mode, doc.persistence, doc.topology);
  if (doc.draft) applyDraft(g, doc.draft, { groupings: doc.groupings, scaling: doc.scaling });
  const flows = applyWorkflows(g, doc);
  applyData(g, { ...doc, caches: cachesFor(doc) });
  applyCompute(g, doc.compute);
  applyOps(g, doc);
  applyAvailability(g, doc);
  // These wrap whatever the design has become, so they come after everything that sizes it.
  applyTenancy(g, doc);
  applyCdn(g, doc);
  const compute = computeList(g);
  expandFunctions(g, doc.draft?.commandEvents);
  applyFailure(g);
  applyDeadLetter(g, doc.deadLetter);
  return { ...g, compute, timeline: doc.history, workflows: traceWorkflows(g, flows), sources: doc.draft ? [doc.draft.source] : [] };
}

/**
 * The headline numbers of a design: traffic, burst, availability, response time, zones, services, replicas, caches and queues.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(N + P + Z) with a view, P = operations, Z = groups, the cost of project when it projects the document itself
 * - Cyclomatic Complexity (CC): 12 measured, its callbacks at most 2; target <= 8, over target
 * - Branch Coverage: 92.9% measured; target >= 90%
 * - CRAP Score: 12.1 measured; threshold <= 10, over threshold
 * - Caching: none
 */
export function metrics(doc, view = project(doc)) {
  const requests = view.operations.filter((o) => o.kind !== 'S');
  const peak = view.sized ? Math.max(...view.operations.map((o) => o.scale.burst)) : 1;
  return {
    burst: peak > 1 ? `up to ${peak}x` : null,
    availability: doc.target ?? 99.9,
    responseTime: doc.operations.fallback?.slo?.text ?? null,
    traffic: view.sized ? formatLoad(sumLoad(requests)) : DEFAULT_LOAD,
    zones: view.groups.filter((g) => g.kind === 'zone').length,
    // Monolith: the API's instances. Otherwise: distinct services behind the gateway, whatever they run on.
    services: view.topology === 'monolith' ? Math.max(backends(view).length, view.compute[0]?.instances ?? 1) : view.compute.filter((c) => c.type === 'service').length,
    replicas: ['db-replica', 'read-store-replica'].flatMap((r) => byRole(view, r)).reduce((n, r) => n + (r.instances ?? 1), 0),
    hasCache: ['read-cache', 'cdn'].some((r) => one(view, r)),
    hasQueue: Boolean(one(view, 'queue')),
    components: view.nodes.length,
  };
}

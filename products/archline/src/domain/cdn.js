// A CDN in front of the entry tier answers cached queries at the edge, so only its misses reach the design.
import { addNode, addEdge, dropEdges, apis, byRole } from './graph.js';
import { operationsOf, isStrict } from './load.js';

/**
 * The document's CDN choices by read model key, without queries that must return the latest data.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(model · l + k) where l = operation lines of the text, k = CDN choices, operationsOf finds a line per operation
 * - Cyclomatic Complexity (CC): 1 measured, its callbacks at most 2; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 1.0 measured; threshold <= 10
 * - Caching: none
 */
export function cdnFor(doc) {
  const strict = new Set(operationsOf(doc.draft, doc.operations).filter((o) => o.kind === 'Q' && isStrict(o)).map((o) => o.key));
  return Object.fromEntries(Object.entries(doc.cdn).filter(([key]) => !strict.has(key)));
}

/**
 * Runs once the design has its size: whatever clients reach by then, a load balancer or the API itself, is behind the CDN.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(model · l + k · N + E + F · N) where l = operation lines, k = CDN choices, F = edges into the front, a find over nodes for each
 * - Cyclomatic Complexity (CC): 6 measured, its callbacks at most 2; target <= 8
 * - Branch Coverage: 75% measured; target >= 90%, below target
 * - CRAP Score: 6.6 measured; threshold <= 10
 * - Caching: none
 */
export function applyCdn(g, doc) {
  const chosen = Object.entries(cdnFor(doc)).flatMap(([key, { ttl }]) => {
    const node = g.nodes.find((n) => n.id === key);
    return node ? [{ label: node.label, ttl }] : [];
  });
  if (!chosen.length) return;
  const front = new Set([...byRole(g, 'lb'), ...apis(g)].map((n) => n.id));
  const from = (pred) => g.edges.filter((e) => front.has(e.to) && pred(g.nodes.find((n) => n.id === e.from)));
  const clients = from((n) => n.kind === 'client');
  // A model whose only callers are other services still has them come in from outside.
  const entering = clients.length ? clients : from((n) => n.role === 'service');
  const ttls = [...new Set(chosen.map((c) => c.ttl))];
  addNode(g, { id: 'r:cdn', role: 'cdn', kind: 'cdn', label: 'CDN', detail: ttls.length === 1 && ttls[0] ? `CDN · ttl ${ttls[0]}` : 'CDN', sourceRefs: chosen.map((c) => c.label) });
  dropEdges(g, (e) => entering.includes(e));
  for (const e of entering) {
    addEdge(g, e.from, 'r:cdn', e.label);
    addEdge(g, 'r:cdn', e.to, 'misses, commands');
  }
}

// What happens when an operation fails, takes too long or is asked for too often, from the options of its C or Q line,
// and where messages go that no worker can handle.
import { addNode, addEdge, apis, isMicro } from './graph.js';

// What can happen instead of an answer. The first one an operation has is the one that counts.
export const FALLBACKS = ['degrades', 'fail-open', 'fail-closed'];
export const FAILURE_OPTIONS = ['timeout', ...FALLBACKS, 'limit'];
export const MAX_ATTEMPTS = 100;

/**
 * The args of an operation's option with this name, or null.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(o) where o = options of the operation
 * - Cyclomatic Complexity (CC): 3 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 3.0 measured; threshold <= 10
 * - Caching: none
 */
const argsOf = (op, name) => op.options.find((o) => o.name === name)?.args ?? null;
/**
 * The text without its surrounding quotes and escapes.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(t) where t = length of the text
 * - Cyclomatic Complexity (CC): 2 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 2.0 measured; threshold <= 10
 * - Caching: none
 */
const unquote = (text) => text && text.replace(/^"(.*)"$/, '$1').replace(/\\(.)/g, '$1');

/**
 * What an operation does when it fails: its fallback, what it degrades to, its timeout and its limit.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(o) where o = options of the operation
 * - Cyclomatic Complexity (CC): 2 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 2.0 measured; threshold <= 10
 * - Caching: none
 */
export const failureOf = (op) => ({
  onFailure: FALLBACKS.find((name) => op.options.some((o) => o.name === name)) ?? null,
  degradesTo: unquote(argsOf(op, 'degrades')),
  timeout: argsOf(op, 'timeout'),
  limit: argsOf(op, 'limit'),
});

/**
 * A guarded call as text, such as "Search degrades to the last list after 200ms".
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(1)
 * - Cyclomatic Complexity (CC): 3 measured; target <= 8
 * - Branch Coverage: 75% measured; target >= 90%, below target
 * - CRAP Score: 3.1 measured; threshold <= 10
 * - Caching: none
 */
function describe(op, { onFailure, degradesTo, timeout }) {
  const does = { 'fail-open': 'fails open', 'fail-closed': 'fails closed', degrades: `degrades to ${degradesTo}` }[onFailure] ?? 'times out';
  return `${op.name} ${does}${timeout ? ` after ${timeout}` : ''}`;
}

/**
 * The calls an operation makes from the entry tier: to the service or function of a command (a monolith writes itself),
 * and to whatever answers a query, or the read model's owner that asks it (spec 002 Q5).
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(N + E), plus an includes over a cache's refs or a service's commands per edge
 * - Cyclomatic Complexity (CC): 2 measured, its callbacks at most 9; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 2.0 measured; threshold <= 10
 * - Caching: none
 */
function callsOf(g, op) {
  const entry = new Set(apis(g).map((a) => a.id));
  const node = new Map(g.nodes.map((n) => [n.id, n]));
  const answers = (id) => id === op.key || (node.get(id).role === 'read-cache' && node.get(id).sourceRefs.includes(op.name));
  const owners = op.kind === 'Q' ? new Set(g.edges.filter((e) => !entry.has(e.from) && e.label.startsWith('query') && answers(e.to)).map((e) => e.from)) : new Set();
  const serves = (e) => {
    const to = node.get(e.to);
    if (op.kind === 'Q') return answers(to.id) || (owners.has(to.id) && e.label.startsWith('query'));
    if (isMicro(g)) return to.role === 'function' ? to.label === op.name : to.role === 'microservice' && to.commands.includes(op.name);
    return to.role === 'queue' || (to.role === 'store' && e.label !== 'query');
  };
  return g.edges.filter((e) => entry.has(e.from) && serves(e));
}

/**
 * Runs once functions are drawn, so each call that is guarded gets its own mark. Edge ids stay as they were.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(P · (N + E)) where P = operations, a callsOf pass over nodes and edges per guarded operation
 * - Cyclomatic Complexity (CC): 11 measured; target <= 8, over target
 * - Branch Coverage: 93.3% measured; target >= 90%
 * - CRAP Score: 11.0 measured; threshold <= 10, over threshold
 * - Caching: none
 */
export function applyFailure(g) {
  const guarded = new Map();
  for (const op of g.operations.filter((o) => o.kind !== 'S')) {
    const failure = failureOf(op);
    if (failure.limit) {
      addNode(g, { id: 'r:rate-limits', role: 'rate-limits', kind: 'cache', label: 'Rate Limits', detail: 'shared counters', sourceRefs: [op.name] });
      for (const a of apis(g)) addEdge(g, a.id, 'r:rate-limits', 'count requests');
    }
    if (!failure.onFailure && !failure.timeout) continue;
    for (const e of callsOf(g, op)) guarded.set(e, [...(guarded.get(e) || []), { op, failure }]);
  }
  for (const [edge, guards] of guarded) {
    const timeouts = [...new Set(guards.map((x) => x.failure.timeout).filter(Boolean))];
    const mark = guards.some((x) => x.failure.onFailure) ? 'breaker' : 'timeout';
    edge.label = `${edge.label} · ${mark}${timeouts.length === 1 ? ` ${timeouts[0]}` : ''}`;
    edge.guards = guards.map((x) => describe(x.op, x.failure));
  }
}

/**
 * Everything that takes messages from a queue, a bus or an event store hands on what keeps failing. Read models don't:
 * one that skipped an event would be wrong from then on.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(N + E)
 * - Cyclomatic Complexity (CC): 4 measured, its callbacks at most 3; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 4.0 measured; threshold <= 10
 * - Caching: none
 */
export function applyDeadLetter(g, deadLetter) {
  if (!deadLetter) return;
  const pulling = new Set(g.edges.filter((e) => e.pull).map((e) => e.to));
  const consumers = g.nodes.filter((n) => pulling.has(n.id) && n.role !== 'fanout' && ['worker', 'function', 'service'].includes(n.kind));
  if (!consumers.length) return;
  addNode(g, { id: 'r:dead-letters', role: 'dead-letter', kind: 'queue', label: 'Dead Letter Queue', detail: `after ${deadLetter.after} tries` });
  for (const c of consumers) addEdge(g, c.id, 'r:dead-letters', `after ${deadLetter.after} tries`);
}

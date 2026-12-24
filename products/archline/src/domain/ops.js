// Sizes the design from its operations. Commands size the service that handles them, queries size the read model that
// answers them, and the entry tier carries everything. Consistency decides where queues, caches and replicas may go.
import { addNode, addEdge, apis, apiLabel, backends, bufferWrites, isMicro, one, setInstances, storeOwners, PULL, nodeOf } from './graph.js';
import { readModelsOf } from './data.js';
import { ensureLoadBalancer, managedEntry } from './entry.js';
import { cdnFor } from './cdn.js';
import { INSTANCE_RPS, INSTANCE_CONNECTIONS, GATEWAY_CAPACITY, READ_NODE_RPS, operationsOf, hasLoad, sumLoad, nodesFor, formatLoad, isQueued, isStrict, mayLag, hasOption, afterCdn } from './load.js';

/**
 * The document's caches once consistency has had its say: none for strict reads, one where a Q line asks for it.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(model) plus operationsOf: O((C + Q) · l) where C = commands, Q = read models, l = load lines
 * - Cyclomatic Complexity (CC): 9 measured; target <= 8, over target
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 9.0 measured; threshold <= 10
 * - Caching: none
 */
export function cachesFor(doc) {
  const caches = { ...doc.caches };
  // Read models by key, built once rather than once per query (spec 005); the first of a repeated key wins, as find would.
  const readModels = new Map();
  for (const r of readModelsOf(doc.draft)) if (!readModels.has(r.key)) readModels.set(r.key, r);
  for (const op of operationsOf(doc.draft, doc.operations)) {
    if (op.kind !== 'Q') continue;
    const annotated = readModels.get(op.key).cache;
    if (isStrict(op)) caches[op.key] = { engine: 'none', ttl: null };
    else if (hasOption(op, 'cache') && !caches[op.key] && !annotated) caches[op.key] = { engine: 'cache', ttl: null };
  }
  return caches;
}

/**
 * `operations` are the requests the node shows; `carried` also counts what else takes up its capacity.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(n + m) where n = operations shown, m = operations carried
 * - Cyclomatic Complexity (CC): 5 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 5.0 measured; threshold <= 10
 * - Caching: none
 */
function size(node, operations, rpsEach, connectionsEach, carried = operations) {
  node.load = formatLoad(sumLoad(operations));
  node.detail = `${node.kind === 'gateway' ? 'API gateway' : 'service'} · ${node.load}`;
  if (node.fixed || node.compute === 'functions') return;
  const { floor, ceiling } = nodesFor(sumLoad(carried), rpsEach, connectionsEach);
  setInstances(node, floor, ceiling);
}

/**
 * Shows each read model's load, and gives a read that may lag replicas when its load needs more than one node.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(E + q) where q = queries
 * - Cyclomatic Complexity (CC): 6 measured, its callbacks at most 2; target <= 8
 * - Branch Coverage: 85.7% measured; target >= 90%, below target
 * - CRAP Score: 6.1 measured; threshold <= 10
 * - Caching: the graph index
 */
function sizeReads(g, queries) {
  // Read models stored elsewhere or behind a cache, found in one pass; the loop adds only replicas and their edges.
  const elsewhereIds = new Set(g.edges.filter((e) => e.label === 'stored in' || e.label.startsWith('fill')).map((e) => e.from));
  for (const op of queries) {
    const node = nodeOf(g, op.key);
    if (!node) continue;
    node.detail = `read model · ${formatLoad(sumLoad([op]))}`;
    // Replicas can lag, so only a read that allows it gets them. A cache takes the reads instead, and a read model
    // placed on a store uses the replicas that store was given.
    const elsewhere = elsewhereIds.has(node.id);
    const { ceiling } = nodesFor(sumLoad([op]), READ_NODE_RPS, READ_NODE_RPS);
    if (elsewhere || !mayLag(op) || ceiling < 2) continue;
    addNode(g, { id: `${node.id}/replicas`, role: 'read-store-replica', kind: 'database', label: `${node.label} Replicas ×${ceiling - 1}`, count: ceiling - 1 });
    addEdge(g, node.id, `${node.id}/replicas`, 'replicate');
  }
}

/**
 * A stream pushes to clients through the entry tier; past what one entry node can carry, a fan-out tier does the work.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(s · (N + f)) where s = streams, f = sourceRefs on stores and buses, a node scan per stream on an event
 * - Cyclomatic Complexity (CC): 7 measured, its callbacks at most 3; target <= 8
 * - Branch Coverage: 85.7% measured; target >= 90%, below target
 * - CRAP Score: 7.1 measured; threshold <= 10
 * - Caching: none
 */
function addStreams(g, streams) {
  const api = apis(g)[0].id;
  for (const op of streams) {
    const sources = op.key ? [op.key] : g.nodes.filter((n) => (n.role === 'store' || n.role === 'bus') && n.sourceRefs.includes(op.event)).map((n) => n.id);
    const load = sumLoad([op]);
    const { ceiling } = nodesFor(load, GATEWAY_CAPACITY, GATEWAY_CAPACITY);
    const push = hasOption(op, 'ephemeral') ? 'push, ephemeral' : 'push';
    if (ceiling < 2) { for (const s of sources) addEdge(g, s, api, push); continue; }
    const id = `r:fanout/${op.name.toLowerCase()}`;
    addNode(g, { id, role: 'fanout', kind: 'worker', label: `${op.name} Fan-out ×${ceiling}`, detail: `fan-out · ${formatLoad(load, 'msg/s')}`, sourceRefs: [op.name] });
    for (const s of sources) addEdge(g, s, id, 'stream', undefined, PULL);
    addEdge(g, id, api, push);
  }
}

/**
 * Sizes the design from its loads: services, the entry tier and its load balancer, burst queues, read replicas and stream fan-outs.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(N + E + C log C + (C + Q) · l + s · N), C commands, Q read models, l load lines, s streams
 * - Cyclomatic Complexity (CC): 15 measured, its callbacks at most 2; target <= 8, over target
 * - Branch Coverage: 92.9% measured; target >= 90%
 * - CRAP Score: 15.1 measured; threshold <= 10, over threshold
 * - Caching: none
 */
export function applyOps(g, doc) {
  g.operations = operationsOf(doc.draft, doc.operations);
  g.sized = hasLoad(doc.operations) && g.operations.length > 0;
  if (!g.sized) return;
  // The design is sized for what gets past the CDN; `g.operations` keeps the load as it was written.
  const cdn = cdnFor(doc);
  const arriving = g.operations.map((o) => (o.kind === 'Q' ? afterCdn(o, cdn[o.key]) : o));
  const of = (kind) => arriving.filter((o) => o.kind === kind);
  const commands = of('C');
  // A service's commands in the order of `commands`, found by name rather than by a scan per service (spec 005).
  const position = new Map(commands.map((o, i) => [o, i]));
  const byName = new Map();
  for (const o of commands) byName.set(o.name, [...(byName.get(o.name) ?? []), o]);
  const handledBy = (node) => (isMicro(g) ? [...new Set(node.commands)].flatMap((c) => byName.get(c) ?? []).sort((a, b) => position.get(a) - position.get(b)) : commands);

  const entry = apis(g)[0];
  entry.baseLabel = apiLabel(g);
  if (isMicro(g)) {
    for (const s of backends(g)) {
      const handled = handledBy(s);
      size(s, handled, INSTANCE_RPS, INSTANCE_CONNECTIONS);
      s.commandLoads = Object.fromEntries(handled.map((o) => [o.name, formatLoad(sumLoad([o]))]));
    }
  }
  const requests = [...commands, ...of('Q')];
  // A serverless gateway is scaled by its platform, so it shows its load without a count.
  const gateway = managedEntry(g) ? Infinity : GATEWAY_CAPACITY;
  if (isMicro(g)) size(entry, requests, gateway, gateway, arriving);
  else size(entry, requests, INSTANCE_RPS, INSTANCE_CONNECTIONS);
  if ((entry.ceiling ?? 1) > 1) {
    ensureLoadBalancer(g);
    if (one(g, 'lb')) addEdge(g, 'r:lb', entry.id, 'route');
  }

  for (const { store, owners } of storeOwners(g)) {
    for (const b of owners) {
      const queued = handledBy(b).filter(isQueued).map((o) => o.name);
      if (queued.length) bufferWrites(g, store, b, queued);
    }
  }
  sizeReads(g, of('Q'));
  addStreams(g, of('S'));
}

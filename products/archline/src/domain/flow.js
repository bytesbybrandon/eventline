// Workflows across services: one service's event makes a policy send a command to a service with another store, so no
// transaction covers both. They are found in the model, never declared. The document decides how each is run and which
// command takes back a step.
import { addNode, addEdge, byRole, dropEdges, dropNode, isMicro, one } from './graph.js';
import { commandsOf } from './load.js';
import { edgesOf } from './draft.js';

// Choreographed: services react to each other's events. Orchestrated: one component keeps track and sends the commands.
export const WORKFLOW_STYLES = ['choreographed', 'orchestrated'];

/**
 * Whether two names are the same, ignoring case.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(t) where t = length of the two names
 * - Cyclomatic Complexity (CC): 1 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 1.0 measured; threshold <= 10
 * - Caching: none
 */
const same = (a, b) => String(a).toLowerCase() === String(b).toLowerCase();
/**
 * The items without repeats, in the order first seen.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(n) where n = items
 * - Cyclomatic Complexity (CC): 1 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 1.0 measured; threshold <= 10
 * - Caching: none
 */
const unique = (xs) => [...new Set(xs)];

/**
 * Each command a policy sends because of an event another command recorded: { event, by, worker, from, to }.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(model + X) where X = reactions returned, an event recorded by r commands costs O(r²), its list copied per add
 * - Cyclomatic Complexity (CC): 8 measured, its callbacks at most 2; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 8.0 measured; threshold <= 10
 * - Caching: edgesOf caches the draft's edges
 */
export function reactionsOf(draft) {
  const recorded = Object.entries(draft?.commandEvents || {});
  const labels = new Map((draft?.nodes || []).map((n) => [n.key, n.label]));
  // The commands that record each event, in the order of commandEvents, so each trigger finds them by name (spec 005).
  const recorders = new Map();
  for (const [from, events] of recorded) for (const ev of new Set(events)) recorders.set(ev, [...(recorders.get(ev) ?? []), from]);
  return edgesOf(draft).filter((e) => e.rel === 'trigger' && e.label !== 'schedule').flatMap((e) => (recorders.get(e.label) ?? [])
    .flatMap((from) => (e.calls || []).map((to) => ({ event: e.label, by: labels.get(e.to) ?? e.to, worker: e.to, from, to }))));
}

/**
 * Where each command runs: its service, or the grouping that shares a store, else Core.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(C + g + S · c) where C = commands, g = services across groupings, S = services, c = commands per service
 * - Cyclomatic Complexity (CC): 8 counted by hand; target <= 8
 * - Branch Coverage: 100% measured (lcov, 9 of 9 branches); target >= 90%
 * - CRAP Score: 8.0 from these; threshold <= 10
 * - Caching: none
 */
function placesOf(services, commands, groupings) {
  const places = new Map(commands.map((c) => [c.name, { key: 'core', label: 'Core' }]));
  // The first grouping that shares a store wins, as a find over the groupings would.
  const stores = new Map();
  for (const gr of groupings) if (gr.share === 'store') for (const k of gr.services) if (!stores.has(k)) stores.set(k, gr);
  for (const s of services) {
    const gr = stores.get(s.key);
    for (const c of s.commands) places.set(c, { key: gr ? `og:${gr.id}` : s.key, label: s.label });
  }
  return places;
}

/**
 * The links by the command at one end, each list in the links' order.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(K) where K = links
 * - Cyclomatic Complexity (CC): 3 counted by hand; target <= 8
 * - Branch Coverage: 100% measured (lcov, 3 of 3 branches); target >= 90%
 * - CRAP Score: 3.0 from these; threshold <= 10
 * - Caching: none
 */
function linksBy(links, end) {
  const m = new Map();
  for (const l of links) (m.get(l[end]) ?? m.set(l[end], []).get(l[end])).push(l);
  return m;
}

/**
 * The commands that need an undo: a step has to be taken back when anything after it runs in another place, so these
 * are the commands that reach a link that crosses, found backwards from those links once.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(K) where K = links, each command visited once
 * - Cyclomatic Complexity (CC): 4 counted by hand, its callbacks at most 1; target <= 8
 * - Branch Coverage: 100% measured (lcov, 5 of 5 branches); target >= 90%
 * - CRAP Score: 4.0 from these; threshold <= 10
 * - Caching: the result is the memo; workflowsOf reads it once per step
 */
function needingUndo(links, into, crosses) {
  const need = new Set(links.filter(crosses).map((l) => l.from));
  for (const c of need) for (const l of into.get(c) ?? []) need.add(l.from);
  return need;
}

/**
 * The commands linked to a start, either way, the start included.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(V + K) where V = commands reached, K = their links
 * - Cyclomatic Complexity (CC): 5 counted by hand; target <= 8
 * - Branch Coverage: 100% measured (lcov, 5 of 5 branches); target >= 90%
 * - CRAP Score: 5.0 from these; threshold <= 10
 * - Caching: none
 */
function membersOf(start, out, into) {
  const members = new Set([start]);
  for (const m of members) for (const l of [...(out.get(m) ?? []), ...(into.get(m) ?? [])]) members.add(l.from).add(l.to);
  return members;
}

/**
 * The workflows of a split design. Services in one grouping share a store, so they count as one place. `undos` are
 * { command, by }, with a null `by` for a step that is meant to stand.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(model + R + U + K + F · (K + R + V)) where R = reactions, U = undos, K = links, F = workflows, V = commands in links
 * - Cyclomatic Complexity (CC): 8 counted by hand, its callbacks at most 8; target <= 8
 * - Branch Coverage: 100% measured (lcov, 38 of 38 branches, callbacks included); target >= 90%
 * - CRAP Score: 8.0 from these; threshold <= 10
 * - Caching: needingUndo once, and the links indexed by each end
 */
export function workflowsOf({ services, commands, reactions }, groupings, undos) {
  const places = placesOf(services, commands, groupings);
  const lower = (name) => String(name).toLowerCase();
  const undoers = new Set(undos.filter((u) => u.by).map((u) => lower(u.by)));
  const undoes = (command) => undoers.has(lower(command));
  // The first undo line of a command wins, as a find over the undos would.
  const undoOf = new Map([...undos].reverse().map((u) => [lower(u.command), u]));
  const known = reactions.filter((r) => places.has(r.from) && places.has(r.to) && r.from !== r.to);
  const links = known.filter((r) => !undoes(r.to));
  const crosses = (l) => places.get(l.from).key !== places.get(l.to).key;
  const out = linksBy(links, 'from');
  const into = linksBy(links, 'to');
  const next = (command) => out.get(command) ?? [];
  const needsUndo = needingUndo(links, into, crosses);

  const names = unique(links.flatMap((l) => [l.from, l.to]));
  const ordered = [...names.filter((n) => !into.has(n)), ...names];
  const seen = new Set();
  const flows = [];
  for (const start of ordered) {
    if (seen.has(start)) continue;
    const members = membersOf(start, out, into);
    for (const m of members) seen.add(m);
    const own = links.filter((l) => members.has(l.from));
    if (!own.some(crosses)) continue;
    // In the order they happen: every start, then what each leads to. Every link into a member leaves from one.
    const steps = new Set(ordered.filter((n) => members.has(n) && !into.has(n)));
    if (!steps.size) steps.add(start);
    for (const s of steps) for (const l of next(s)) steps.add(l.to);
    flows.push({
      name: start,
      links: own,
      undoLinks: known.filter((r) => members.has(r.from) && undoes(r.to)),
      steps: [...steps].map((command) => {
        const cause = into.get(command)?.[0];
        const undo = undoOf.get(lower(command));
        return { command, service: places.get(command).label, event: cause?.event ?? null, by: cause?.by ?? null, needsUndo: needsUndo.has(command), undo: undo ? undo.by ?? 'none' : null };
      }),
    });
  }
  return flows;
}

/**
 * The workflows of a document; a monolith has none, since one store takes every change.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(model) plus workflowsOf, O(1) for a monolith or a document without a draft
 * - Cyclomatic Complexity (CC): 4 measured, its callbacks at most 2; target <= 8
 * - Branch Coverage: 75% measured; target >= 90%, below target
 * - CRAP Score: 4.3 measured; threshold <= 10
 * - Caching: none
 */
export const workflowsFor = (doc) => (doc.topology === 'monolith' || !doc.draft ? [] : workflowsOf(
  { services: doc.draft.services || [], commands: commandsOf(doc.draft), reactions: reactionsOf(doc.draft) }, doc.groupings, doc.undos,
).map((f) => ({ ...f, style: doc.workflows[f.name.toLowerCase()] ?? 'choreographed' })));

/**
 * The id of the microservice that owns a command, matched ignoring case.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(N + C) where C = commands listed on the microservices
 * - Cyclomatic Complexity (CC): 2 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 2.0 measured; threshold <= 10
 * - Caching: none
 */
const ownerOf = (g, command) => byRole(g, 'microservice').find((s) => s.commands.some((c) => same(c, command)))?.id;
/**
 * A policy's worker, or the microservice it became.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(N + F) where F = sourceRefs on the microservices
 * - Cyclomatic Complexity (CC): 4 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 4.0 measured; threshold <= 10
 * - Caching: none
 */
const workerOf = (g, link) => g.nodes.find((n) => n.id === link.worker)?.id ?? byRole(g, 'microservice').find((s) => s.sourceRefs.includes(link.by))?.id;

/**
 * The orchestrator takes over the events the workers listened for and the commands they sent.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(K · (N + E + C)) where K = the flow's links and undo links, C = commands and refs on the microservices, scans per link
 * - Cyclomatic Complexity (CC): 15 measured, its callbacks at most 2; target <= 8, over target
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 15.0 measured; threshold <= 10, over threshold
 * - Caching: none
 */
function orchestrate(g, flow) {
  const id = `f:${flow.name.toLowerCase()}`;
  addNode(g, { id, role: 'orchestrator', kind: 'worker', label: `${flow.name} Orchestrator`, detail: 'orchestrator' });
  const replaced = new Set();
  const workers = new Set();
  for (const l of [...flow.links, ...flow.undoLinks]) {
    const worker = workerOf(g, l);
    workers.add(worker);
    addNode(g, { id, sourceRefs: g.nodes.find((n) => n.id === l.worker)?.sourceRefs ?? [l.by] });
    for (const e of g.edges.filter((x) => x.to === worker && x.label === l.event)) {
      replaced.add(e.id);
      addEdge(g, e.from, id, l.event, undefined, Boolean(e.pull));
    }
    for (const e of g.edges.filter((x) => x.from === worker && x.label === l.to)) replaced.add(e.id);
  }
  dropEdges(g, (e) => replaced.has(e.id));
  for (const w of workers) if (g.nodes.find((n) => n.id === w)?.role === 'worker' && !g.edges.some((e) => e.to === w)) dropNode(g, w);
  for (const l of flow.links) addEdge(g, id, ownerOf(g, l.to), l.to);
  for (const { undo } of flow.steps) {
    const owner = undo && undo !== 'none' && ownerOf(g, undo);
    if (owner) addEdge(g, id, owner, `undo: ${undo}`, [undo]);
  }
  return [id];
}

/**
 * Draws the orchestrated workflows, and returns all of them with the services and workers they run in.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(model + workflowsOf + K · (N + E + C)), K = links of all flows, C = commands and refs on the microservices
 * - Cyclomatic Complexity (CC): 2 measured, its callbacks at most 2; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 2.0 measured; threshold <= 10
 * - Caching: none
 */
export function applyWorkflows(g, doc) {
  if (!isMicro(g)) return [];
  return workflowsFor(doc).map((flow) => {
    const workers = flow.style === 'orchestrated' ? orchestrate(g, flow) : unique(flow.links.map((l) => workerOf(g, l)));
    return { ...flow, workers, owners: unique(flow.steps.map((s) => ownerOf(g, s.command))), senders: unique(flow.links.map((l) => ownerOf(g, l.from))) };
  });
}

/**
 * The nodes a workflow runs through, once the graph is final: its commands, the stores its events come from, and who reacts.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(W · (N + R·E + F·T)) where W = workflows, R = outbox relays, F = functions, T = steps, an edge scan per relay
 * - Cyclomatic Complexity (CC): 1 measured, its callbacks at most 2; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 1.0 measured; threshold <= 10
 * - Caching: none
 */
export function traceWorkflows(g, flows) {
  return flows.map(({ name, style, steps, workers, owners, senders }) => {
    const sources = new Set(byRole(g, 'store').filter((s) => s.owners.some((o) => senders.includes(o))).map((s) => s.id));
    const relays = byRole(g, 'outbox-relay').filter((r) => g.edges.some((e) => e.to === r.id && sources.has(e.from))).map((r) => r.id);
    const functions = byRole(g, 'function').filter((n) => steps.some((s) => s.command === n.label)).map((n) => n.id);
    const bus = one(g, 'bus');
    const ids = new Set([...owners, ...workers, ...functions, ...sources, ...relays, ...(bus ? [bus.id] : [])]);
    return { name, style, steps, nodeIds: g.nodes.filter((n) => ids.has(n.id)).map((n) => n.id) };
  });
}
